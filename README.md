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

## Deploy
You can deploy this static site on Netlify, Vercel (static), GitHub Pages, or any web host.
For real payments you should also deploy a small backend endpoint for verification/webhooks.
