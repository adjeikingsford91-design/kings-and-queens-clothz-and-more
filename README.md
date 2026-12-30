# Kings and Queens Clothz and More (Ghana)

Professional, mobile-friendly dress shop with **animated hero dress slider**, cart, Guest or secure account checkout, **Mobile Money (Paystack)**, customer accounts with 2FA, and an admin dashboard.

## Features
- **Storefront:** animated hero carousel with changing dress photos, catalog search/filter/sort, quick view, cart
- **Checkout:** delivery across Ghana regions or free pickup (Ablekuma & UCC Campus), MTN MoMo / Telecel Cash / AirtelTigo Money
- **Secure customer accounts (`login.html`):**
  - Email + strong password hashed with **Argon2id**
  - **TOTP 2FA** (Google Authenticator / Authy) + one-time backup codes
  - **HTTP-only, Secure, SameSite session cookies** stored server-side in PostgreSQL
  - CSRF token protection, rate limiting, brute-force lockout, security event logging
  - Password reset & email verification (when SMTP is configured)
- **My Account (`account.html`):** profile, saved addresses, order history
- **Admin Dashboard (`admin.html`):** orders + payment status, dress catalog CRUD, customers
- **Server-verified payments:** Paystack transaction initialization + HMAC-signed webhook verification (only mark orders paid after Paystack confirms)

## Deploy on Render (Blueprint — recommended)
`render.yaml` defines 3 resources: the static storefront, the secure Node API (`server/`), and PostgreSQL.

1. Sign in at https://render.com and click **New → Blueprint**
2. Select repo `adjeikingsford91-design/kings-and-queens-clothz-and-more` (branch `main`, path `render.yaml`)
3. When prompted, fill in **ADMIN_PASSWORD** (12+ chars, upper/lower/number/symbol) — only this is required
4. Click **Apply** and wait for all three resources to become **Live**
5. Then in `kings-and-queens-api` → **Environment**, add (optional but recommended):
   - `PAYSTACK_SECRET_KEY` = `sk_test_...` (or `sk_live_...` when live) — **never commit this**
   - `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS` for email verification & password reset
6. Storefront: https://kings-and-queens-clothz-and-more.onrender.com
   API: https://kings-and-queens-api.onrender.com/api/health

> **Admin sign-in:** use `ADMIN_EMAIL` (`adjeikingsford91@gmail.com`) + `ADMIN_PASSWORD` on `login.html`. Enable 2FA in **Security / 2FA** immediately.

> **Render free Postgres note:** free PostgreSQL databases expire after **30 days** (with a 14-day grace period). For a lasting store, upgrade the database to a paid plan before then.

## Go live with real Mobile Money payments
1. Complete Paystack business verification in Ghana and enable **Mobile Money (GHS)**
2. In Render → `kings-and-queens-api` → **Environment**, set BOTH:
   - `PAYSTACK_PUBLIC_KEY` = `pk_live_...`
   - `PAYSTACK_SECRET_KEY` = `sk_live_...`
3. Render redeploys automatically. The storefront reads the public key from `/api/health`, so no code edit is needed.
4. Set the Paystack webhook URL to:
   `https://kings-and-queens-api.onrender.com/api/payments/webhook`

### Test payments (test mode)
- Paystack Ghana test number: `055 123 498 7` (MTN, no PIN/OTP)
- Check **Admin → Orders** and confirm status becomes `paid` after webhook verification.

## Local development
```powershell
cd server
npm install
$env:DATABASE_URL = "postgres://user:pass@localhost:5432/kings_and_queens"
$env:SESSION_SECRET = "long-random-secret"
$env:ENCRYPTION_KEY = "long-random-key"
$env:ADMIN_PASSWORD = "StrongAdminPass!2026"
npm start
```
Then open `index.html` with VS Code Live Server (or `python -m http.server 8000`).

## Customize
- **Hero slider photos & captions:** `hero-slider.js` (`SLIDES`) and `index.html` (`.hero-bg-slide` / `.hero-slide`)
- **Dresses:** edit in **Admin → Dresses**, or the `PRODUCTS` array in `app.js` / `server/seed-products.json`
- **Contact details:** `index.html` and `STORE` in `app.js`
- **Colors:** CSS variables at the top of `styles.css`

## Security notes
- Secrets (`PAYSTACK_SECRET_KEY`, `SESSION_SECRET`, `ENCRYPTION_KEY`, SMTP password) live only in Render environment variables, never in the repo.
- For production, use SMTP so email verification and password reset work, and keep the PostgreSQL database on a paid plan with backups.
