'use strict';

const crypto = require('crypto');
const express = require('express');
const QRCode = require('qrcode');
const config = require('./config');
const db = require('./db');
const sec = require('./security');
const mw = require('./middleware');
const mailer = require('./mailer');
const payments = require('./payments');

const app = express();
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

const DELIVERY_FEES = {
  pickup: 0,
  'Greater Accra': 30,
  Ashanti: 50,
  Western: 60,
  Central: 55,
  Eastern: 55,
  Volta: 65,
  Northern: 80,
  'Upper East': 90,
  'Upper West': 90,
  Bono: 70,
  'Bono East': 75,
  Ahafo: 75,
  Savannah: 85,
  'North East': 90,
  Oti: 75,
  'Western North': 70,
  default: 60
};
const GHANA_REGIONS = new Set(Object.keys(DELIVERY_FEES).filter((k) => k !== 'pickup' && k !== 'default'));
const MOMO_NETWORKS = new Set(['mtn', 'telecel', 'airteltigo']);
const ORDER_STATUSES = new Set(['pending', 'paid', 'processing', 'shipped', 'delivered', 'cancelled', 'failed']);
const DUMMY_HASH = '$argon2id$v=19$m=19456,t=2,p=1$c2FsdHNhbHRzYWx0c2FsdA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';

/* ---------- Helpers ---------- */
function csrfCookieOptions() {
  return {
    httpOnly: false,
    secure: config.cookieSecure,
    sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
    path: '/',
    maxAge: sec.MAX_AGE_SECONDS * 1000
  };
}
async function createSession(userId, req, res, mfaCompleted = true) {
  const token = sec.randomToken(32);
  const hash = sec.sha256(token);
  await db.query(
    `INSERT INTO sessions (token_hash, user_id, mfa_completed, ip_address, user_agent, expires_at)
     VALUES ($1,$2,$3,$4,$5, NOW() + INTERVAL '7 days')`,
    [hash, userId, mfaCompleted, mw.clientIp(req), mw.userAgent(req)]
  );
  mw.setSessionCookie(res, token);
  return token;
}
function publicUser(u) {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    phone: u.phone,
    role: u.role,
    emailVerified: u.email_verified,
    twoFactorEnabled: u.two_factor_enabled
  };
}
function generateOrderId() {
  return `KQ-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}
function calcDeliveryFee(method, region) {
  if (method === 'pickup') return 0;
  return DELIVERY_FEES[region] != null ? DELIVERY_FEES[region] : DELIVERY_FEES.default;
}
function jsonProduct(r) {
  return {
    id: r.id,
    name: r.name,
    category: r.category,
    price: r.price,
    badge: r.badge,
    badgeClass: r.badge_class,
    colors: r.colors,
    sizes: r.sizes,
    image: r.image,
    description: r.description,
    active: r.active
  };
}
function validateProduct(p) {
  const name = sec.cleanText(p.name, 120);
  const id = sec.cleanText(p.id, 60).toLowerCase().replace(/[^a-z0-9-_]/g, '');
  const category = sec.cleanText(p.category, 40).toLowerCase();
  const price = Number(p.price);
  const image = sec.cleanText(p.image, 1000);
  const description = sec.cleanText(p.description, 2000);
  const badge = sec.cleanText(p.badge, 40);
  const badgeClass = sec.cleanText(p.badgeClass, 40);
  const sizes = Array.isArray(p.sizes) ? p.sizes.map((s) => sec.cleanText(s, 10)).filter(Boolean).slice(0, 12) : [];
  const colors = Array.isArray(p.colors) ? p.colors
    .map((c) => (typeof c === 'string'
      ? { name: sec.cleanText(c, 40), value: '#8a6d5b' }
      : { name: sec.cleanText(c && c.name, 40), value: /^#[0-9a-fA-F]{6}$/.test(String(c && c.value)) ? c.value : '#8a6d5b' }))
    .filter((c) => c.name).slice(0, 12) : [];
  if (!id) return { error: 'Product ID is required (letters, numbers, - or _).' };
  if (!name) return { error: 'Product name is required.' };
  if (!Number.isInteger(price) || price < 1 || price > 1000000) return { error: 'Price must be a whole GHS amount between 1 and 1,000,000.' };
  if (!['casual', 'work', 'evening', 'maxi'].includes(category)) return { error: 'Category must be casual, work, evening, or maxi.' };
  if (!/^https:\/\//.test(image)) return { error: 'Image must be an https:// URL.' };
  if (!sizes.length) return { error: 'Add at least one size.' };
  if (!colors.length) return { error: 'Add at least one color.' };
  return { product: { id, name, category, price, badge, badgeClass, sizes, colors, image, description } };
}

/* ---------- Base security & rate limits ---------- */
mw.installBaseSecurity(app);
app.use('/api', mw.apiLimiter);
app.use('/api', mw.csrfProtection);
app.use('/api', mw.loadSession);

/* ---------- Health & CSRF ---------- */
app.get('/api/health', (req, res) => {
  res.json({
    ok: true,
    service: 'kings-and-queens-api',
    paystackServerMode: payments.isConfigured,
    paystackPublicKey: config.paystackPublicKey,
    smtp: mailer.isConfigured
  });
});

app.get('/api/auth/csrf', (req, res) => {
  const token = sec.createCsrfToken();
  res.cookie(mw.CSRF_COOKIE, token, csrfCookieOptions());
  res.json({ csrfToken: token, authenticated: Boolean(req.user), user: req.user || null });
});

/* ---------- Registration ---------- */
app.post('/api/auth/register', mw.authLimiter, wrap(async (req, res) => {
  const name = sec.cleanText(req.body.name, 100);
  const email = sec.normalizeEmail(req.body.email);
  const phone = sec.normalizePhone(req.body.phone || '');
  const password = req.body.password || '';

  if (name.length < 2) return res.status(400).json({ error: 'Please enter your full name.' });
  if (!sec.isValidEmail(email)) return res.status(400).json({ error: 'Please enter a valid email address.' });
  if (phone && !sec.isValidGhanaPhone(phone)) return res.status(400).json({ error: 'Enter a valid Ghana phone number (e.g. 024 123 4567) or leave blank.' });
  const phoneToStore = sec.isValidGhanaPhone(phone) ? sec.normalizePhone(phone) : '';
  const pwErr = sec.validatePassword(password);
  if (pwErr) return res.status(400).json({ error: pwErr });

  const existing = await db.query('SELECT id FROM users WHERE email = $1', [email]);
  if (existing.rows.length) {
    await mw.logEvent('register_duplicate', req, email);
    return res.status(409).json({ error: 'An account with this email already exists. Try signing in instead.' });
  }

  const passwordHash = await sec.hashPassword(password);
  const emailVerified = !mailer.isConfigured;
  const inserted = await db.query(
    `INSERT INTO users (name, email, phone, password_hash, role, email_verified)
     VALUES ($1,$2,$3,$4,'customer',$5) RETURNING id, email, name, phone, role, email_verified, two_factor_enabled`,
    [name, email, phoneToStore, passwordHash, emailVerified]
  );
  const user = inserted.rows[0];
  await mw.logEvent('register', req, email);

  if (mailer.isConfigured) {
    const rawToken = sec.randomToken(32);
    await db.query(
      `INSERT INTO email_tokens (token_hash, user_id, purpose, expires_at) VALUES ($1,$2,'verify', NOW() + INTERVAL '24 hours')`,
      [sec.sha256(rawToken), user.id]
    );
    const link = `${config.frontendUrl}/login.html?verify=${encodeURIComponent(rawToken)}`;
    await mailer.sendMail(email, 'Verify your Kings & Queens account', `Welcome ${name}!\n\nVerify your email: ${link}\n\nThis link expires in 24 hours.`);
    return res.status(201).json({ ok: true, needsVerification: true, message: 'Account created. Check your email to verify it before signing in.' });
  }

  await createSession(user.id, req, res, true);
  return res.status(201).json({ ok: true, autoLogin: true, user: publicUser(user), message: 'Account created successfully.' });
}));

/* ---------- Login (step 1) ---------- */
app.post('/api/auth/login', mw.authLimiter, wrap(async (req, res) => {
  const email = sec.normalizeEmail(req.body.email);
  const password = String(req.body.password || '');
  if (!email || !password) return res.status(400).json({ error: 'Email and password are required.' });

  const result = await db.query('SELECT * FROM users WHERE email = $1', [email]);
  const user = result.rows[0];

  if (!user) {
    await sec.verifyPassword(DUMMY_HASH, password);
    await mw.logEvent('login_missing_user', req, email);
    return res.status(401).json({ error: 'Invalid email or password.' });
  }
  if (user.locked_until && new Date(user.locked_until) > new Date()) {
    await mw.logEvent('login_locked', req, email);
    return res.status(429).json({ error: 'Account temporarily locked due to failed sign-ins. Try again in 15 minutes.' });
  }
  if (user.role === 'customer' && !user.email_verified) {
    return res.status(403).json({ error: 'Please verify your email before signing in.' });
  }

  const ok = await sec.verifyPassword(user.password_hash, password);
  if (!ok) {
    const attempts = user.failed_login_attempts + 1;
    const lock = attempts >= 6;
    await db.query(
      `UPDATE users SET failed_login_attempts = $1, locked_until = CASE WHEN $2 THEN NOW() + INTERVAL '15 minutes' ELSE NULL END WHERE id = $3`,
      [lock ? 0 : attempts, lock, user.id]
    );
    await mw.logEvent('login_failed', req, email, `attempt=${attempts}`);
    return res.status(401).json({ error: 'Invalid email or password.' });
  }

  await db.query('UPDATE users SET failed_login_attempts = 0, locked_until = NULL WHERE id = $1', [user.id]);

  if (user.two_factor_enabled) {
    const challenge = sec.randomToken(32);
    await db.query(
      `INSERT INTO mfa_challenges (token_hash, user_id, ip_address, created_at, expires_at)
       VALUES ($1,$2,$3,NOW(), NOW() + INTERVAL '5 minutes')`,
      [sec.sha256(challenge), user.id, mw.clientIp(req)]
    );
    mw.setMfaCookie(res, challenge);
    await mw.logEvent('login_mfa_required', req, email);
    return res.json({ ok: true, mfaRequired: true, message: 'Enter your 6-digit authenticator code.' });
  }

  await createSession(user.id, req, res, true);
  await mw.logEvent('login_success', req, email);
  return res.json({ ok: true, user: publicUser(user) });
}));

/* ---------- Login (step 2: 2FA) ---------- */
app.post('/api/auth/verify-2fa', mw.authLimiter, wrap(async (req, res) => {
  const code = String(req.body.code || '').trim();
  const token = req.cookies ? req.cookies[mw.MFA_COOKIE] : '';
  if (!token) return res.status(401).json({ error: 'Two-factor session expired. Please sign in again.' });

  const challengeRes = await db.query(
    `SELECT m.token_hash, m.user_id, u.* FROM mfa_challenges m
     JOIN users u ON u.id = m.user_id
     WHERE m.token_hash = $1 AND m.expires_at > NOW()`,
    [sec.sha256(token)]
  );
  if (!challengeRes.rows.length) return res.status(401).json({ error: 'Two-factor session expired. Please sign in again.' });

  const user = challengeRes.rows[0];
  const secret = sec.decrypt(user.totp_secret_enc);
  let valid = sec.verifyTotp(secret, code);
  let usedBackup = false;

  if (!valid && /^[A-F0-9]{12}$/i.test(code)) {
    const codesRes = await db.query('SELECT id, code_hash FROM backup_codes WHERE user_id = $1 AND used_at IS NULL', [user.id]);
    for (const row of codesRes.rows) {
      if (sec.safeEqual(row.code_hash, sec.hashBackupCode(code, user.id))) {
        valid = true;
        usedBackup = true;
        await db.query('UPDATE backup_codes SET used_at = NOW() WHERE id = $1', [row.id]);
        break;
      }
    }
  }
  if (!valid) {
    await mw.logEvent('mfa_failed', req, user.email);
    return res.status(401).json({ error: 'Invalid code. Try the current 6-digit code or a backup code.' });
  }

  await db.query('DELETE FROM mfa_challenges WHERE token_hash = $1', [sec.sha256(token)]);
  mw.clearMfaCookie(res);
  await createSession(user.id, req, res, true);
  await mw.logEvent('login_success', req, user.email, usedBackup ? 'backup_code' : 'totp');
  return res.json({ ok: true, user: publicUser(user) });
}));

/* ---------- Logout ---------- */
app.post('/api/auth/logout', wrap(async (req, res) => {
  if (req.sessionTokenHash) await db.query('DELETE FROM sessions WHERE token_hash = $1', [req.sessionTokenHash]);
  mw.clearSessionCookie(res);
  mw.clearMfaCookie(res);
  return res.json({ ok: true });
}));

app.post('/api/auth/logout-all', mw.requireAuth, wrap(async (req, res) => {
  await db.query('DELETE FROM sessions WHERE user_id = $1', [req.user.id]);
  mw.clearSessionCookie(res);
  mw.clearMfaCookie(res);
  await mw.logEvent('logout_all', req, req.user.email);
  return res.json({ ok: true });
}));

/* ---------- Password reset & email verification ---------- */
app.post('/api/auth/forgot-password', mw.resetLimiter, wrap(async (req, res) => {
  const email = sec.normalizeEmail(req.body.email);
  const generic = { ok: true, message: 'If an account exists for that email, we have sent reset instructions.' };
  if (!sec.isValidEmail(email)) return res.json(generic);

  const result = await db.query('SELECT id, name, email FROM users WHERE email = $1', [email]);
  if (result.rows.length && mailer.isConfigured) {
    const user = result.rows[0];
    const rawToken = sec.randomToken(32);
    await db.query(
      `INSERT INTO email_tokens (token_hash, user_id, purpose, expires_at) VALUES ($1,$2,'reset', NOW() + INTERVAL '1 hour')`,
      [sec.sha256(rawToken), user.id]
    );
    const link = `${config.frontendUrl}/login.html?reset=${encodeURIComponent(rawToken)}`;
    await mailer.sendMail(email, 'Reset your Kings & Queens password', `Hi ${user.name},\n\nReset your password here (valid 1 hour): ${link}\n\nIf you did not request this, ignore this email.`);
    await mw.logEvent('password_reset_requested', req, email);
  }
  return res.json(generic);
}));

app.post('/api/auth/reset-password', mw.resetLimiter, wrap(async (req, res) => {
  const token = String(req.body.token || '');
  const password = String(req.body.password || '');
  if (!token) return res.status(400).json({ error: 'Reset token is missing.' });
  const pwErr = sec.validatePassword(password);
  if (pwErr) return res.status(400).json({ error: pwErr });

  const found = await db.query(
    `SELECT user_id FROM email_tokens WHERE token_hash = $1 AND purpose = 'reset' AND expires_at > NOW()`,
    [sec.sha256(token)]
  );
  if (!found.rows.length) return res.status(400).json({ error: 'Reset link is invalid or has expired.' });

  const userId = found.rows[0].user_id;
  const hash = await sec.hashPassword(password);
  await db.query('UPDATE users SET password_hash = $1, failed_login_attempts = 0, locked_until = NULL, updated_at = NOW() WHERE id = $2', [hash, userId]);
  await db.query('DELETE FROM email_tokens WHERE user_id = $1', [userId]);
  await db.query('DELETE FROM sessions WHERE user_id = $1', [userId]);
  await mw.logEvent('password_reset_completed', req, '', `user=${userId}`);
  return res.json({ ok: true, message: 'Password updated. Please sign in with your new password.' });
}));

app.get('/api/auth/verify-email', wrap(async (req, res) => {
  const token = String(req.query.token || '');
  const found = await db.query(
    `SELECT user_id FROM email_tokens WHERE token_hash = $1 AND purpose = 'verify' AND expires_at > NOW()`,
    [sec.sha256(token)]
  );
  if (!found.rows.length) return res.redirect(`${config.frontendUrl}/login.html?message=verify-failed`);
  await db.query('UPDATE users SET email_verified = TRUE WHERE id = $1', [found.rows[0].user_id]);
  await db.query('DELETE FROM email_tokens WHERE token_hash = $1', [sec.sha256(token)]);
  return res.redirect(`${config.frontendUrl}/login.html?message=verified`);
}));

/* ---------- 2FA Setup ---------- */
app.post('/api/auth/2fa/setup', mw.requireAuth, wrap(async (req, res) => {
  if (req.user.twoFactorEnabled) return res.status(400).json({ error: 'Two-factor authentication is already enabled.' });
  const secret = sec.generateTotpSecret();
  const uri = sec.totpUri(req.user.email, secret);
  await db.query('UPDATE users SET pending_totp_enc = $1 WHERE id = $2', [sec.encrypt(secret), req.user.id]);
  const qrDataUrl = await QRCode.toDataURL(uri, { width: 220, margin: 1, color: { dark: '#1e1b18', light: '#ffffff' } });
  return res.json({ ok: true, secret, uri, qrDataUrl });
}));

app.post('/api/auth/2fa/enable', mw.requireAuth, wrap(async (req, res) => {
  const code = String(req.body.code || '').trim();
  const result = await db.query('SELECT pending_totp_enc FROM users WHERE id = $1', [req.user.id]);
  const pending = result.rows[0] && result.rows[0].pending_totp_enc;
  if (!pending) return res.status(400).json({ error: 'Start 2FA setup first.' });
  const secret = sec.decrypt(pending);
  if (!sec.verifyTotp(secret, code)) return res.status(400).json({ error: 'That code is not valid. Check your authenticator app time.' });

  const codes = sec.generateBackupCodes(8);
  const codeHashes = codes.map((c) => sec.hashBackupCode(c, req.user.id));
  await db.query('BEGIN');
  try {
    await db.query(
      `UPDATE users SET totp_secret_enc = $1, pending_totp_enc = NULL, two_factor_enabled = TRUE WHERE id = $2`,
      [sec.encrypt(secret), req.user.id]
    );
    await db.query('DELETE FROM backup_codes WHERE user_id = $1', [req.user.id]);
    for (const h of codeHashes) {
      await db.query('INSERT INTO backup_codes (user_id, code_hash) VALUES ($1,$2)', [req.user.id, h]);
    }
    await db.query('COMMIT');
  } catch (err) {
    await db.query('ROLLBACK');
    throw err;
  }
  await mw.logEvent('2fa_enabled', req, req.user.email);
  return res.json({ ok: true, backupCodes: codes, message: 'Two-factor authentication enabled. Save your backup codes.' });
}));

app.post('/api/auth/2fa/disable', mw.requireAuth, wrap(async (req, res) => {
  const password = String(req.body.password || '');
  const code = String(req.body.code || '').trim();
  const result = await db.query('SELECT password_hash, totp_secret_enc FROM users WHERE id = $1', [req.user.id]);
  const u = result.rows[0];
  if (!u || !await sec.verifyPassword(u.password_hash, password)) return res.status(401).json({ error: 'Incorrect password.' });

  let valid = sec.verifyTotp(sec.decrypt(u.totp_secret_enc), code);
  if (!valid && /^[A-F0-9]{12}$/i.test(code)) {
    const codesRes = await db.query('SELECT code_hash FROM backup_codes WHERE user_id = $1 AND used_at IS NULL', [req.user.id]);
    for (const row of codesRes.rows) {
      if (sec.safeEqual(row.code_hash, sec.hashBackupCode(code, req.user.id))) { valid = true; break; }
    }
  }
  if (!valid) return res.status(400).json({ error: 'Invalid authenticator or backup code.' });
  await db.query('UPDATE users SET two_factor_enabled = FALSE, totp_secret_enc = NULL, pending_totp_enc = NULL WHERE id = $1', [req.user.id]);
  await db.query('DELETE FROM backup_codes WHERE user_id = $1', [req.user.id]);
  await mw.logEvent('2fa_disabled', req, req.user.email);
  return res.json({ ok: true });
}));

/* ---------- Account: profile, addresses, orders ---------- */
app.get('/api/account/me', mw.requireAuth, (req, res) => res.json({ user: req.user }));

app.patch('/api/account/me', mw.requireAuth, wrap(async (req, res) => {
  const name = sec.cleanText(req.body.name, 100);
  const phone = sec.normalizePhone(req.body.phone || '');
  if (name.length < 2) return res.status(400).json({ error: 'Please enter your full name.' });
  if (phone && !sec.isValidGhanaPhone(phone)) return res.status(400).json({ error: 'Enter a valid Ghana phone number.' });
  const updated = await db.query('UPDATE users SET name = $1, phone = $2, updated_at = NOW() WHERE id = $3 RETURNING id, name, email, phone, role, email_verified, two_factor_enabled', [name, phone, req.user.id]);
  return res.json({ ok: true, user: publicUser(updated.rows[0]) });
}));

app.get('/api/account/addresses', mw.requireAuth, wrap(async (req, res) => {
  const result = await db.query('SELECT * FROM addresses WHERE user_id = $1 ORDER BY is_default DESC, created_at DESC', [req.user.id]);
  return res.json({ addresses: result.rows });
}));

app.post('/api/account/addresses', mw.requireAuth, wrap(async (req, res) => {
  const count = await db.query('SELECT COUNT(*)::int AS c FROM addresses WHERE user_id = $1', [req.user.id]);
  if (count.rows[0].c >= 10) return res.status(400).json({ error: 'You can save up to 10 addresses.' });
  const label = sec.cleanText(req.body.label, 40) || 'Home';
  const recipientName = sec.cleanText(req.body.name || req.user.name, 100);
  const phone = sec.normalizePhone(req.body.phone || req.user.phone || '');
  const region = sec.cleanText(req.body.region, 60);
  const address = sec.cleanText(req.body.address, 300);
  if (recipientName.length < 2) return res.status(400).json({ error: 'Recipient name is required.' });
  if (!sec.isValidGhanaPhone(phone)) return res.status(400).json({ error: 'Enter a valid Ghana phone number.' });
  if (!GHANA_REGIONS.has(region)) return res.status(400).json({ error: 'Select a valid Ghana region.' });
  if (address.length < 4) return res.status(400).json({ error: 'Enter a delivery address or landmark.' });

  const isDefault = Boolean(req.body.isDefault) || count.rows[0].c === 0;
  await db.query('BEGIN');
  try {
    if (isDefault) await db.query('UPDATE addresses SET is_default = FALSE WHERE user_id = $1', [req.user.id]);
    const inserted = await db.query(
      `INSERT INTO addresses (user_id, label, recipient_name, phone, region, address, is_default)
       VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
      [req.user.id, label, recipientName, phone, region, address, isDefault]
    );
    await db.query('COMMIT');
    return res.status(201).json({ ok: true, address: inserted.rows[0] });
  } catch (err) {
    await db.query('ROLLBACK');
    throw err;
  }
}));

app.delete('/api/account/addresses/:id', mw.requireAuth, wrap(async (req, res) => {
  const id = req.params.id;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return res.status(400).json({ error: 'Invalid address ID.' });
  const result = await db.query('DELETE FROM addresses WHERE id = $1 AND user_id = $2 RETURNING id', [id, req.user.id]);
  if (!result.rows.length) return res.status(404).json({ error: 'Address not found.' });
  return res.json({ ok: true });
}));

app.get('/api/account/orders', mw.requireAuth, wrap(async (req, res) => {
  const orders = await db.query('SELECT * FROM orders WHERE user_id = $1 ORDER BY created_at DESC LIMIT 100', [req.user.id]);
  const ids = orders.rows.map((o) => o.id);
  let items = [];
  if (ids.length) {
    const itemsRes = await db.query('SELECT * FROM order_items WHERE order_id = ANY($1::text[])', [ids]);
    items = itemsRes.rows;
  }
  return res.json({ orders: orders.rows.map((o) => ({ ...o, items: items.filter((i) => i.order_id === o.id) })) });
}));

/* ---------- Public products (admin-managed catalog) ---------- */
app.get('/api/products', wrap(async (req, res) => {
  const result = await db.query('SELECT * FROM products WHERE active = TRUE ORDER BY created_at ASC');
  return res.json({ products: result.rows.map(jsonProduct) });
}));

/* ---------- Create order (guest or signed-in) ---------- */
app.post('/api/orders', mw.orderLimiter, wrap(async (req, res) => {
  const body = req.body || {};
  const name = sec.cleanText(body.name, 100);
  const phone = sec.normalizePhone(body.phone || '');
  const email = sec.normalizeEmail(body.email || (req.user && req.user.email) || '');
  const region = sec.cleanText(body.region, 60);
  const address = sec.cleanText(body.address, 300);
  const deliveryMethod = body.deliveryMethod === 'pickup' ? 'pickup' : 'delivery';
  const note = sec.cleanText(body.note, 500);
  const momoNetwork = String(body.momoNetwork || '').toLowerCase();
  const rawItems = Array.isArray(body.items) ? body.items : [];

  if (name.length < 2) return res.status(400).json({ error: 'Please enter your full name.' });
  if (!sec.isValidGhanaPhone(phone)) return res.status(400).json({ error: 'Enter a valid Ghana phone number.' });
  if (!sec.isValidEmail(email)) return res.status(400).json({ error: 'Please enter a valid email address.' });
  if (!GHANA_REGIONS.has(region)) return res.status(400).json({ error: 'Select a valid Ghana region.' });
  if (address.length < 4) return res.status(400).json({ error: 'Please enter your delivery address or pickup point.' });
  if (!MOMO_NETWORKS.has(momoNetwork)) return res.status(400).json({ error: 'Select a Mobile Money network.' });
  if (!rawItems.length || rawItems.length > 40) return res.status(400).json({ error: 'Your bag is empty or has too many items.' });

  // Validate items against authoritative DB catalog
  const ids = [...new Set(rawItems.map((i) => String(i && i.productId || '')))];
  const dbProducts = await db.query('SELECT * FROM products WHERE active = TRUE AND id = ANY($1::text[])', [ids]);
  const byId = new Map(dbProducts.rows.map((p) => [p.id, p]));
  const validated = [];
  let subtotal = 0;

  for (const item of rawItems) {
    const p = byId.get(String(item && item.productId || ''));
    const qty = Number(item && item.qty);
    if (!p) return res.status(400).json({ error: `Product ${item && item.productId || ''} is not available.` });
    if (!Number.isInteger(qty) || qty < 1 || qty > 20) return res.status(400).json({ error: 'Invalid quantity.' });
    const size = sec.cleanText(item.size, 12);
    const color = sec.cleanText(item.color, 40);
    if (!p.sizes.includes(size)) return res.status(400).json({ error: `Invalid size for ${p.name}.` });
    const colorNames = p.colors.map((c) => (typeof c === 'string' ? c : c.name));
    if (!colorNames.includes(color)) return res.status(400).json({ error: `Invalid color for ${p.name}.` });
    subtotal += p.price * qty;
    validated.push({ productId: p.id, name: p.name, price: p.price, qty, size, color });
  }
  const deliveryFee = calcDeliveryFee(deliveryMethod, region);
  const total = subtotal + deliveryFee;
  const orderId = generateOrderId();

  const callbackUrl = `${config.frontendUrl}/order-status.html?ref=${encodeURIComponent(orderId)}`;
  let paystackData = null;
  if (payments.isConfigured) {
    try {
      paystackData = await payments.initializeTransaction({
        email,
        amountPesewas: Math.round(total * 100),
        reference: orderId,
        callbackUrl,
        metadata: {
          order_id: orderId,
          customer_name: name,
          phone,
          delivery_method: deliveryMethod,
          region,
          address,
          momo_network: momoNetwork,
          note,
          user_id: req.user ? req.user.id : null,
          cart_items: validated
        }
      });
      if (paystackData.access_code && paystackData.authorization_url) {
        // Validated
      } else {
        throw new Error('Paystack did not return an authorization URL');
      }
    } catch (err) {
      await mw.logEvent('paystack_init_failed', req, email, err.message);
      return res.status(502).json({ error: 'Could not start Mobile Money payment. Please try again shortly.' });
    }
  }

  await db.query('BEGIN');
  try {
    await db.query(
      `INSERT INTO orders (
        id, user_id, status, currency, subtotal, delivery_fee, total,
        customer_name, customer_phone, customer_email, region, address,
        delivery_method, note, momo_network, payment_provider, payment_reference, paystack_access_code
      ) VALUES ($1,$2,$3,'GHS',$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)`,
      [
        orderId,
        req.user ? req.user.id : null,
        paystackData ? 'pending' : 'awaiting_verification',
        subtotal,
        deliveryFee,
        total,
        name,
        phone,
        email,
        region,
        address,
        deliveryMethod,
        note,
        momoNetwork,
        payments.isConfigured ? 'Paystack (server-verified)' : 'Paystack (client popup)',
        paystackData ? orderId : null,
        paystackData ? paystackData.access_code : null
      ]
    );
    for (const item of validated) {
      await db.query(
        `INSERT INTO order_items (order_id, product_id, name, price, qty, size, color) VALUES ($1,$2,$3,$4,$5,$6,$7)`,
        [orderId, item.productId, item.name, item.price, item.qty, item.size, item.color]
      );
    }
    await db.query('COMMIT');
  } catch (err) {
    await db.query('ROLLBACK');
    throw err;
  }

  await mw.logEvent('order_created', req, email, orderId);
  return res.status(201).json({
    ok: true,
    orderId,
    total,
    deliveryFee,
    mode: payments.isConfigured ? 'server_verified' : 'client_popup',
    authorizationUrl: paystackData ? paystackData.authorization_url : null
  });
}));

/* ---------- Paystack Webhook (authoritative payment confirmation) ---------- */
app.post('/api/payments/webhook', wrap(async (req, res) => {
  const rawBody = req.rawBody ? req.rawBody.toString('utf8') : JSON.stringify(req.body || {});
  const signature = req.headers['x-paystack-signature'];
  if (!sec.verifyPaystackSignature(rawBody, signature)) {
    await mw.logEvent('webhook_invalid_signature', req, '', 'paystack');
    return res.status(401).json({ error: 'Invalid signature.' });
  }
  const event = req.body || {};
  if (event.event === 'charge.success') {
    const data = event.data || {};
    const reference = String(data.reference || '');
    if (reference) {
      try {
        const verified = await payments.verifyTransaction(reference);
        const orderRes = await db.query('SELECT total, status FROM orders WHERE id = $1', [reference]);
        if (orderRes.rows.length && verified.status === 'success' && Number(verified.amount) === orderRes.rows[0].total * 100) {
          await db.query(
            `UPDATE orders SET status = 'paid', paid_at = NOW(), payment_reference = $2, updated_at = NOW()
             WHERE id = $1 AND status <> 'paid'`,
            [reference, verified.id || reference]
          );
          await mw.logEvent('payment_verified', req, verified.customer && verified.customer.email || '', reference);
        }
      } catch (err) {
        console.error('Webhook verification error:', err.message);
        return res.status(500).json({ error: 'Verification error' });
      }
    }
  }
  return res.sendStatus(200);
}));

/* ---------- Client-side callback note (only when secret key is not configured) ---------- */
app.post('/api/orders/:id/client-confirm', mw.orderLimiter, wrap(async (req, res) => {
  if (payments.isConfigured) return res.status(403).json({ error: 'Server-verified mode is active.' });
  const id = String(req.params.id || '');
  const reference = sec.cleanText(req.body.reference, 120);
  const result = await db.query(
    `UPDATE orders SET status = 'awaiting_verification', payment_reference = $2, updated_at = NOW()
     WHERE id = $1 AND status = 'awaiting_verification' RETURNING id`,
    [id, reference || id]
  );
  if (!result.rows.length) return res.status(404).json({ error: 'Order not found.' });
  return res.json({ ok: true, message: 'Order recorded. Please verify the payment in your Paystack dashboard before dispatch.' });
}));

/* ---------- Order status lookup by reference (guest friendly, limited fields) ---------- */
app.get('/api/orders/:id/status', wrap(async (req, res) => {
  const id = String(req.params.id || '');
  const result = await db.query(
    'SELECT id, status, currency, total, created_at, paid_at, payment_provider FROM orders WHERE id = $1',
    [id]
  );
  if (!result.rows.length) return res.status(404).json({ error: 'Order not found.' });
  return res.json({ order: result.rows[0] });
}));

/* ---------- Admin: orders & products ---------- */
app.get('/api/admin/orders', mw.requireAdmin, wrap(async (req, res) => {
  const status = sec.cleanText(req.query.status, 30);
  const limit = Math.min(Math.max(Number(req.query.limit) || 100, 1), 300);
  const params = [];
  let where = '';
  if (status && ORDER_STATUSES.has(status)) {
    params.push(status);
    where = `WHERE status = $${params.length}`;
  }
  params.push(limit);
  const orders = await db.query(`SELECT * FROM orders ${where} ORDER BY created_at DESC LIMIT $${params.length}`, params);
  const ids = orders.rows.map((o) => o.id);
  let items = [];
  if (ids.length) items = (await db.query('SELECT * FROM order_items WHERE order_id = ANY($1::text[])', [ids])).rows;
  return res.json({ orders: orders.rows.map((o) => ({ ...o, items: items.filter((i) => i.order_id === o.id) })) });
}));

app.patch('/api/admin/orders/:id/status', mw.requireAdmin, wrap(async (req, res) => {
  const status = sec.cleanText(req.body.status, 30);
  if (!ORDER_STATUSES.has(status)) return res.status(400).json({ error: 'Invalid status.' });
  const result = await db.query(
    'UPDATE orders SET status = $1, paid_at = CASE WHEN $1 = \'paid\' THEN COALESCE(paid_at, NOW()) ELSE paid_at END, updated_at = NOW() WHERE id = $2 RETURNING *',
    [status, String(req.params.id || '')]
  );
  if (!result.rows.length) return res.status(404).json({ error: 'Order not found.' });
  await mw.logEvent('admin_order_status', req, req.user.email, `${req.params.id} -> ${status}`);
  return res.json({ ok: true, order: result.rows[0] });
}));

app.get('/api/admin/products', mw.requireAdmin, wrap(async (req, res) => {
  const result = await db.query('SELECT * FROM products ORDER BY created_at ASC');
  return res.json({ products: result.rows.map(jsonProduct) });
}));

app.post('/api/admin/products', mw.requireAdmin, wrap(async (req, res) => {
  const v = validateProduct(req.body || {});
  if (v.error) return res.status(400).json({ error: v.error });
  const p = v.product;
  const exists = await db.query('SELECT id FROM products WHERE id = $1', [p.id]);
  if (exists.rows.length) return res.status(409).json({ error: 'A product with this ID already exists.' });
  const inserted = await db.query(
    `INSERT INTO products (id, name, category, price, badge, badge_class, sizes, colors, image, description)
     VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb,$8::jsonb,$9,$10) RETURNING *`,
    [p.id, p.name, p.category, p.price, p.badge, p.badgeClass, JSON.stringify(p.sizes), JSON.stringify(p.colors), p.image, p.description]
  );
  return res.status(201).json({ ok: true, product: jsonProduct(inserted.rows[0]) });
}));

app.put('/api/admin/products/:id', mw.requireAdmin, wrap(async (req, res) => {
  const v = validateProduct({ ...(req.body || {}), id: req.params.id });
  if (v.error) return res.status(400).json({ error: v.error });
  const p = v.product;
  const updated = await db.query(
    `UPDATE products SET name=$2, category=$3, price=$4, badge=$5, badge_class=$6, sizes=$7::jsonb,
     colors=$8::jsonb, image=$9, description=$10, active=$11 WHERE id=$1 RETURNING *`,
    [p.id, p.name, p.category, p.price, p.badge, p.badgeClass, JSON.stringify(p.sizes), JSON.stringify(p.colors), p.image, p.description,
      req.body.active === false ? false : true]
  );
  if (!updated.rows.length) return res.status(404).json({ error: 'Product not found.' });
  return res.json({ ok: true, product: jsonProduct(updated.rows[0]) });
}));

app.delete('/api/admin/products/:id', mw.requireAdmin, wrap(async (req, res) => {
  const result = await db.query('DELETE FROM products WHERE id = $1 RETURNING id', [String(req.params.id || '')]);
  if (!result.rows.length) return res.status(404).json({ error: 'Product not found.' });
  return res.json({ ok: true });
}));

app.get('/api/admin/customers', mw.requireAdmin, wrap(async (req, res) => {
  const result = await db.query('SELECT id, name, email, phone, role, email_verified, two_factor_enabled, created_at FROM users ORDER BY created_at DESC LIMIT 200');
  return res.json({ customers: result.rows });
}));

/* ---------- Admin bootstrap & default catalog seeding ---------- */
async function bootstrap() {
  await db.initDb();

  if (config.adminPassword && config.adminEmail) {
    const existing = await db.query('SELECT id, role FROM users WHERE email = $1', [config.adminEmail]);
    const hash = await sec.hashPassword(config.adminPassword);
    if (!existing.rows.length) {
      await db.query(
        `INSERT INTO users (name, email, phone, password_hash, role, email_verified)
         VALUES ('Store Admin', $1, '', $2, 'admin', TRUE)`,
        [config.adminEmail, hash]
      );
      console.log('Admin account created:', config.adminEmail);
    } else if (existing.rows[0].role !== 'admin') {
      await db.query('UPDATE users SET role = \'admin\', email_verified = TRUE, password_hash = $1 WHERE id = $2', [hash, existing.rows[0].id]);
      console.log('Existing account promoted to admin:', config.adminEmail);
    }
  }

  const seed = require('./seed-products.json');
  const count = await db.query('SELECT COUNT(*)::int AS c FROM products');
  if (count.rows[0].c === 0) {
    for (const p of seed) {
      await db.query(
        `INSERT INTO products (id, name, category, price, badge, badge_class, sizes, colors, image, description)
         VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb,$8::jsonb,$9,$10) ON CONFLICT (id) DO NOTHING`,
        [p.id, p.name, p.category, p.price, p.badge, p.badgeClass, JSON.stringify(p.sizes), JSON.stringify(p.colors), p.image, p.description]
      );
    }
    console.log(`Seeded ${seed.length} products.`);
  } else {
    // Add any missing catalog items (keeps existing/admin-edited products intact)
    for (const p of seed) {
      await db.query(
        `INSERT INTO products (id, name, category, price, badge, badge_class, sizes, colors, image, description)
         VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb,$8::jsonb,$9,$10)
         ON CONFLICT (id) DO NOTHING`,
        [p.id, p.name, p.category, p.price, p.badge, p.badgeClass, JSON.stringify(p.sizes), JSON.stringify(p.colors), p.image, p.description]
      );
    }
    // Refresh featured bedsheet items (renamed/merged catalog entries)
    for (const p of seed.filter(x => ['ad-001','ad-010'].includes(x.id))) {
      await db.query(
        `UPDATE products SET name=$2, category=$3, price=$4, badge=$5, badge_class=$6, sizes=$7::jsonb,
         colors=$8::jsonb, image=$9, description=$10
         WHERE id=$1`,
        [p.id, p.name, p.category, p.price, p.badge, p.badgeClass, JSON.stringify(p.sizes), JSON.stringify(p.colors), p.image, p.description]
      );
    }
    // Remove old bedsheet entries that were merged into the main plain bedsheets product
    await db.query(`DELETE FROM products WHERE id = ANY($1::text[])`, [['ad-009','ad-012']]);
  }

  // Periodic cleanup of expired sessions/challenges/tokens
  setInterval(() => {
    db.query('DELETE FROM sessions WHERE expires_at < NOW()').catch(() => {});
    db.query('DELETE FROM mfa_challenges WHERE expires_at < NOW()').catch(() => {});
    db.query('DELETE FROM email_tokens WHERE expires_at < NOW()').catch(() => {});
  }, 15 * 60 * 1000).unref();
}

/* ---------- Error handling ---------- */
app.use((err, req, res, next) => {
  if (err && err.type === 'entity.too.large') return res.status(413).json({ error: 'Request too large.' });
  if (err instanceof SyntaxError && err.status === 400) return res.status(400).json({ error: 'Invalid JSON.' });
  console.error('Server error:', err);
  return res.status(500).json({ error: 'Something went wrong. Please try again.' });
});

if (require.main === module) {
  bootstrap()
    .then(() => app.listen(config.port, () => console.log(`Kings & Queens API listening on port ${config.port}`)))
    .catch((err) => {
      console.error('Startup failed:', err.message);
      process.exit(1);
    });
}

module.exports = { app, bootstrap };
