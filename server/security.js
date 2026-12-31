'use strict';

const crypto = require('crypto');
const argon2 = require('argon2');
const config = require('./config');

const MAX_AGE_SECONDS = 7 * 24 * 60 * 60;

function randomToken(bytes = 32) {
  return crypto.randomBytes(bytes).toString('base64url');
}

function sha256(value) {
  return crypto.createHash('sha256').update(String(value)).digest('hex');
}

function safeEqual(a, b) {
  const bufA = Buffer.from(String(a || ''));
  const bufB = Buffer.from(String(b || ''));
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/* ---------- Argon2id password hashing (OWASP parameters) ---------- */
const ARGON_OPTS = {
  type: argon2.argon2id,
  memoryCost: 19456,
  timeCost: 2,
  parallelism: 1,
  hashLength: 32
};

function hashPassword(password) {
  return argon2.hash(password, ARGON_OPTS);
}

function verifyPassword(hash, password) {
  return argon2.verify(hash, password, ARGON_OPTS).catch(() => false);
}

function validatePassword(password) {
  if (typeof password !== 'string') return 'Password is required.';
  if (password.length < 12 || password.length > 200) return 'Password must be between 12 and 200 characters.';
  if (!/[a-z]/.test(password)) return 'Password must include a lowercase letter.';
  if (!/[A-Z]/.test(password)) return 'Password must include an uppercase letter.';
  if (!/[0-9]/.test(password)) return 'Password must include a number.';
  if (!/[^A-Za-z0-9]/.test(password)) return 'Password must include a symbol (e.g. !, @, #).';
  const lower = password.toLowerCase();
  const weak = ['password', 'qwerty', '123456', 'letmein', 'admin123', 'kingsandqueens'];
  if (weak.some((w) => lower.includes(w))) return 'Password is too common. Choose a more unique one.';
  return null;
}

/* ---------- AES-256-GCM encryption (TOTP secrets at rest) ---------- */
function encrypt(plainText) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', config.encryptionKey, iv);
  const encrypted = Buffer.concat([cipher.update(String(plainText), 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('base64url')}.${tag.toString('base64url')}.${encrypted.toString('base64url')}`;
}

function decrypt(payload) {
  const parts = String(payload || '').split('.');
  if (parts.length !== 3) throw new Error('Invalid encrypted payload');
  const [ivB64, tagB64, dataB64] = parts;
  const decipher = crypto.createDecipheriv('aes-256-gcm', config.encryptionKey, Buffer.from(ivB64, 'base64url'));
  decipher.setAuthTag(Buffer.from(tagB64, 'base64url'));
  return Buffer.concat([decipher.update(Buffer.from(dataB64, 'base64url')), decipher.final()]).toString('utf8');
}

/* ---------- Signed double-submit CSRF token ---------- */
function signCsrf(nonce, expiresAt) {
  const payload = `${nonce}.${expiresAt}`;
  const sig = crypto.createHmac('sha256', config.sessionSecret).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function createCsrfToken() {
  const nonce = randomToken(18);
  const expiresAt = String(Math.floor(Date.now() / 1000) + MAX_AGE_SECONDS);
  return signCsrf(nonce, expiresAt);
}

function verifyCsrfToken(token) {
  if (typeof token !== 'string') return false;
  const parts = token.split('.');
  if (parts.length !== 3) return false;
  const [nonce, expiresAt, sig] = parts;
  const exp = Number(expiresAt);
  if (!Number.isFinite(exp) || exp < Math.floor(Date.now() / 1000)) return false;
  return safeEqual(signCsrf(nonce, expiresAt), token);
}

/* ---------- TOTP (RFC 6238, SHA-1, 30s, 6 digits) ---------- */
const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

function base32Encode(buffer) {
  let bits = 0;
  let value = 0;
  let output = '';
  for (const byte of buffer) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  return output;
}

function base32Decode(str) {
  const clean = String(str || '').toUpperCase().replace(/=+$/, '');
  let bits = 0;
  let value = 0;
  const output = [];
  for (const ch of clean) {
    const idx = BASE32_ALPHABET.indexOf(ch);
    if (idx === -1) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      output.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(output);
}

function generateTotpSecret() {
  return base32Encode(crypto.randomBytes(20));
}

function totpCode(secretBase32, counter) {
  const key = base32Decode(secretBase32);
  const buf = Buffer.alloc(8);
  buf.writeUInt32BE(Math.floor(counter / 0x100000000), 0);
  buf.writeUInt32BE(counter >>> 0, 4);
  const hmac = crypto.createHmac('sha1', key).update(buf).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const binary = ((hmac[offset] & 0x7f) << 24) | (hmac[offset + 1] << 16) | (hmac[offset + 2] << 8) | hmac[offset + 3];
  return String(binary % 1000000).padStart(6, '0');
}

function verifyTotp(secretBase32, code, window = 1) {
  const cleaned = String(code || '').replace(/\s+/g, '');
  if (!/^\d{6}$/.test(cleaned)) return false;
  const step = Math.floor(Date.now() / 30000);
  for (let delta = -window; delta <= window; delta++) {
    if (safeEqual(totpCode(secretBase32, step + delta), cleaned)) return true;
  }
  return false;
}

function totpUri(email, secretBase32) {
  const issuer = 'Kings and Queens Clothz';
  const label = encodeURIComponent(`${issuer}:${email}`);
  return `otpauth://totp/${label}?secret=${secretBase32}&issuer=${encodeURIComponent(issuer)}&algorithm=SHA1&digits=6&period=30`;
}

function generateBackupCodes(count = 8) {
  const codes = [];
  for (let i = 0; i < count; i++) {
    codes.push(crypto.randomBytes(6).toString('hex').toUpperCase());
  }
  return codes;
}

function hashBackupCode(code, salt) {
  return crypto.createHmac('sha256', config.sessionSecret).update(`${salt}:${String(code).toUpperCase()}`).digest('hex');
}

/* ---------- Paystack webhook signature ---------- */
function verifyPaystackSignature(rawBody, signatureHeader) {
  if (!config.paystackSecretKey || !signatureHeader) return false;
  const expected = crypto
    .createHmac('sha512', config.paystackSecretKey)
    .update(rawBody)
    .digest('hex');
  return safeEqual(expected, signatureHeader);
}

/* ---------- Input helpers ---------- */
function normalizeEmail(value) {
  return String(value || '').trim().toLowerCase();
}
function isValidEmail(value) {
  return typeof value === 'string' && value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim());
}
function normalizePhone(value) {
  const raw = String(value || '').trim();
  if (!raw) return '';
  const digits = raw.replace(/[^\d+]/g, '');
  if (!digits) return '';
  // +233XXXXXXXXX
  if (digits.startsWith('+233')) {
    const rest = digits.slice(4).replace(/\D/g, '');
    return rest ? '+233' + rest : '';
  }
  // 233XXXXXXXXX
  if (digits.startsWith('233') && digits.length >= 12) {
    return '+233' + digits.slice(3, 12);
  }
  // 0XXXXXXXXX (local Ghana format)
  if (digits.startsWith('0') && digits.length === 10) {
    return '+233' + digits.slice(1);
  }
  // 9-digit local number without leading 0 (e.g. 241234567)
  if (/^[235]\d{8}$/.test(digits)) {
    return '+233' + digits;
  }
  return digits;
}
function isValidGhanaPhone(value) {
  const n = normalizePhone(value);
  if (!n) return false;
  return /^\+233[235]\d{8}$/.test(n);
}
function cleanText(value, max = 200) {
  return String(value == null ? '' : value).trim().replace(/\s+/g, ' ').slice(0, max);
}

module.exports = {
  randomToken,
  sha256,
  safeEqual,
  hashPassword,
  verifyPassword,
  validatePassword,
  encrypt,
  decrypt,
  createCsrfToken,
  verifyCsrfToken,
  generateTotpSecret,
  totpCode,
  verifyTotp,
  totpUri,
  generateBackupCodes,
  hashBackupCode,
  verifyPaystackSignature,
  normalizeEmail,
  isValidEmail,
  normalizePhone,
  isValidGhanaPhone,
  cleanText,
  MAX_AGE_SECONDS
};
