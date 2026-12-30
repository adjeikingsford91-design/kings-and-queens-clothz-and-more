# Kings and Queens Clothz and More (Ghana)

A professional, mobile-friendly fashion and dress shop website with cart + Mobile Money checkout (Ghana).

## What's included
- Modern storefront (hero, product catalog, product quick view)
- Shopping cart
- Checkout form (delivery/pickup, Ghana regions/cities)
- Mobile Money payment flow (MTN MoMo, Telecel Cash, AirtelTigo Money)
- Paystack integration hook (set your public key to accept real payments)
- Demo mode when no payment key is configured

## Run locally
Open `index.html` in a browser.

For best results (and to avoid any browser file restrictions), serve the folder:
- With VS Code: use the "Live Server" extension
- With Python (if installed): `python -m http.server 8000` then open http://localhost:8000

## Enable real Mobile Money payments (Paystack)
1. Create a Paystack account and complete merchant verification.
2. In the Paystack dashboard, enable Mobile Money for Ghana (GHS).
3. Open `app.js` and set:
   - `PAYSTACK_PUBLIC_KEY` to your Paystack public key (e.g. `pk_live_...` or `pk_test_...`)
4. Host the site (see below). For production, confirm payments on a backend/webhook before fulfilling orders.

> Important: This demo confirms payment on the client for simplicity. For a production store, add a small backend to verify transactions with Paystack's API and mark orders as paid only after verification.

## Customize
- Products: edit the `PRODUCTS` array in `app.js`
- Store name/contact: edit `STORE` in `app.js` and the header/footer in `index.html`
- Colors/branding: edit CSS variables at the top of `styles.css`

## Deploy (Render — recommended)
This project includes `render.yaml` (Render Blueprint).

1. Sign in at https://render.com (you can use GitHub login)
2. Click **New → Blueprint**
3. Connect/select repo: `adjeikingsford91-design/kings-and-queens-clothz-and-more`
4. Click **Apply** — Render will publish the site at `https://kings-and-queens-clothz-and-more.onrender.com`
5. Every push to `main` auto-deploys

Alternative (manual Static Site):
- **New → Static Site** → select the repo
- **Build Command:** `echo "Static site"` (or leave blank)
- **Publish Directory:** `.` (root)
- Click **Create Static Site**

## Deploy (GitHub Pages)
After pushing to GitHub:
1. Open the repo **Settings → Pages**
2. Under **Build and deployment**, set **Source** to **Deploy from a branch**
3. Choose branch **main** and folder **/ (root)**, then **Save**
4. Your site will be live at https://adjeikingsford91-design.github.io/kings-and-queens-clothz-and-more/

You can also deploy this static site on Netlify, Vercel (static), or any web host.
For real payments you should also deploy a small backend endpoint for verification/webhooks.
