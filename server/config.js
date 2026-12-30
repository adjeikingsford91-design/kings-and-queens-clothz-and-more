'use strict';

require('dotenv').config();

const crypto = require('crypto');

function required(name, fallback) {
  const value = process.env[name] || fallback;
  if (!value) throw new Error(`Missing required environment variable: ${name}`);
  return value;
}

const nodeEnv = process.env.NODE_ENV || 'development';
const isProd = nodeEnv === 'production';

// In production these MUST be explicitly set. In development we generate ephemeral values.
const sessionSecret = required(
  'SESSION_SECRET',
  isProd ? '' : crypto.randomBytes(32).toString('hex')
);
const encryptionKeyRaw = required(
  'ENCRYPTION_KEY',
  isProd ? '' : crypto.randomBytes(32).toString('hex')
);
// Accept either 64 hex chars OR any high-entropy string (Render generates random values).
const encryptionKey = /^[0-9a-fA-F]{64}$/.test(encryptionKeyRaw)
  ? Buffer.from(encryptionKeyRaw, 'hex')
  : crypto.createHash('sha256').update(encryptionKeyRaw).digest();

const config = {
  nodeEnv,
  isProd,
  port: Number(process.env.PORT || 4000),
  databaseUrl: required('DATABASE_URL', ''),
  sessionSecret,
  encryptionKey,
  frontendUrl: (process.env.FRONTEND_URL || 'https://kings-and-queens-clothz-and-more.onrender.com').replace(/\/$/, ''),
  paystackSecretKey: process.env.PAYSTACK_SECRET_KEY || '',
  paystackPublicKey: process.env.PAYSTACK_PUBLIC_KEY || 'pk_test_d7ff20353d4a334cd5cb4abfe3cf3fb9de0563d1',
  paystackBaseUrl: 'https://api.paystack.co',
  adminEmail: (process.env.ADMIN_EMAIL || 'adjeikingsford91@gmail.com').trim().toLowerCase(),
  adminPassword: process.env.ADMIN_PASSWORD || '',
  smtp: {
    host: process.env.SMTP_HOST || '',
    port: Number(process.env.SMTP_PORT || 587),
    secure: process.env.SMTP_SECURE === 'true',
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    from: process.env.SMTP_FROM || 'Kings and Queens Clothz and More <no-reply@kingsandqueensclothz.com>'
  },
  cookieSecure: process.env.COOKIE_SECURE === 'true' || isProd,
  sessionTtlMs: 7 * 24 * 60 * 60 * 1000
};

module.exports = config;
