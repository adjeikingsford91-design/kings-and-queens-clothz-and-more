'use strict';

const express = require('express');
const cookieParser = require('cookie-parser');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const config = require('./config');
const db = require('./db');
const sec = require('./security');

const SESSION_COOKIE = config.isProd ? '__Host-kq_session' : 'kq_session';
const MFA_COOKIE = config.isProd ? '__Host-kq_mfa' : 'kq_mfa';
const CSRF_COOKIE = 'kq_csrf';

// Storefront and API live on different Render subdomains (separate sites due to the
// Public Suffix List), so production cookies must be SameSite=None; Secure.
const COOKIE_SAME_SITE = config.isProd ? 'none' : 'lax';

function cookieOptions(maxAgeMs) {
  return {
    httpOnly: true,
    secure: config.cookieSecure,
    sameSite: COOKIE_SAME_SITE,
    path: '/',
    maxAge: maxAgeMs
  };
}

function setSessionCookie(res, token) {
  res.cookie(SESSION_COOKIE, token, cookieOptions(config.sessionTtlMs));
}
function clearSessionCookie(res) {
  res.clearCookie(SESSION_COOKIE, { path: '/', secure: config.cookieSecure, sameSite: COOKIE_SAME_SITE, httpOnly: true });
}
function setMfaCookie(res, token) {
  res.cookie(MFA_COOKIE, token, cookieOptions(5 * 60 * 1000));
}
function clearMfaCookie(res) {
  res.clearCookie(MFA_COOKIE, { path: '/', secure: config.cookieSecure, sameSite: COOKIE_SAME_SITE, httpOnly: true });
}

function clientIp(req) {
  return String(req.ip || req.socket.remoteAddress || '').slice(0, 100);
}
function userAgent(req) {
  return String(req.headers['user-agent'] || '').slice(0, 300);
}

async function logEvent(event, req, email = '', detail = '') {
  try {
    await db.query(
      'INSERT INTO security_events (event, email, ip_address, user_agent, detail) VALUES ($1,$2,$3,$4,$5)',
      [event, sec.normalizeEmail(email), clientIp(req), userAgent(req), cleanDetail(detail)]
    );
  } catch (err) {
    console.error('Failed to log security event:', err.message);
  }
}
function cleanDetail(detail) {
  return String(detail || '').slice(0, 500);
}

function installBaseSecurity(app) {
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // Allow the storefront (and local dev) to call the API with cookies + CSRF header
  const allowedOrigins = new Set([
    config.frontendUrl,
    'http://localhost:8000',
    'http://127.0.0.1:8000'
  ]);
  app.use((req, res, next) => {
    const origin = req.headers.origin;
    if (origin && allowedOrigins.has(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Access-Control-Allow-Credentials', 'true');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-CSRF-Token, Accept');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
      res.setHeader('Vary', 'Origin');
      if (req.method === 'OPTIONS') return res.status(204).end();
    }
    next();
  });

  app.use(helmet({
    contentSecurityPolicy: false, // Set explicitly per page via CSP meta tags
    crossOriginEmbedderPolicy: false,
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
    frameguard: { action: 'deny' },
    hsts: config.isProd ? { maxAge: 31536000, includeSubDomains: true, preload: true } : false
  }));

  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Permissions-Policy', 'geolocation=(), microphone=(), camera=()');
    res.setHeader('Cache-Control', req.path.startsWith('/api') ? 'no-store' : 'public, max-age=300');
    next();
  });

  app.use(cookieParser());
  app.use(express.json({
    limit: '64kb',
    verify: (req, res, buf) => { req.rawBody = buf; }
  }));
  app.use(express.urlencoded({ extended: false, limit: '64kb' }));
}

function csrfProtection(req, res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();

  // Webhook is authenticated by HMAC signature, not cookies.
  if (req.path === '/api/payments/webhook') return next();

  const cookieToken = req.cookies ? req.cookies[CSRF_COOKIE] : '';
  const headerToken = req.headers['x-csrf-token'] || (req.body && req.body._csrf);
  if (!sec.verifyCsrfToken(cookieToken) || !sec.verifyCsrfToken(headerToken) || !sec.safeEqual(cookieToken, headerToken)) {
    return res.status(403).json({ error: 'Security token missing or expired. Please refresh the page and try again.' });
  }

  // Defense in depth: verify Origin for browser requests
  const origin = req.headers.origin;
  if (origin) {
    const allowed = new Set([
      config.frontendUrl,
      config.frontendUrl.replace(/^https:\/\//, 'http://'),
      ...(process.env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean)
    ]);
    let originOk = allowed.has(origin);
    if (!originOk && config.isProd) {
      // Render preview deployments
      try {
        const parsed = new URL(origin);
        originOk = parsed.hostname.endsWith('.onrender.com');
      } catch (_) { originOk = false; }
    }
    if (!originOk) return res.status(403).json({ error: 'Request origin not allowed.' });
  }
  next();
}

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 400,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Too many requests. Please try again in a few minutes.' }
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 12,
  skipSuccessfulRequests: false,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Too many sign-in attempts. Please wait 15 minutes and try again.' }
});

const resetLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Too many reset requests. Please try again in an hour.' }
});

const orderLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 25,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Too many orders placed. Please try again later.' }
});

async function loadSession(req, res, next) {
  req.user = null;
  req.sessionTokenHash = null;
  const token = req.cookies ? req.cookies[SESSION_COOKIE] : '';
  if (!token) return next();
  try {
    const hash = sec.sha256(token);
    const result = await db.query(
      `SELECT s.token_hash, s.expires_at, s.mfa_completed, u.id, u.email, u.name, u.phone, u.role,
              u.email_verified, u.two_factor_enabled, u.created_at
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = $1 AND s.expires_at > NOW()`,
      [hash]
    );
    if (result.rows.length && result.rows[0].mfa_completed) {
      const r = result.rows[0];
      req.user = {
        id: r.id,
        email: r.email,
        name: r.name,
        phone: r.phone,
        role: r.role,
        emailVerified: r.email_verified,
        twoFactorEnabled: r.two_factor_enabled,
        createdAt: r.created_at
      };
      req.sessionTokenHash = r.token_hash;
    }
  } catch (err) {
    console.error('Session lookup error:', err.message);
  }
  next();
}

function requireAuth(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'Please sign in to continue.' });
  next();
}
function requireAdmin(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'Please sign in to continue.' });
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Administrator access required.' });
  next();
}

module.exports = {
  SESSION_COOKIE,
  MFA_COOKIE,
  CSRF_COOKIE,
  cookieOptions,
  setSessionCookie,
  clearSessionCookie,
  setMfaCookie,
  clearMfaCookie,
  clientIp,
  userAgent,
  logEvent,
  installBaseSecurity,
  csrfProtection,
  apiLimiter,
  authLimiter,
  resetLimiter,
  orderLimiter,
  loadSession,
  requireAuth,
  requireAdmin
};
