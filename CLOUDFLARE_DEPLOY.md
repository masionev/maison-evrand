# Maison Évrand — Cloudflare deployment

## Architecture

- Next.js generates a static export in `out/`.
- The exported website is HTML, CSS and JavaScript. Existing React interactions and Framer Motion animations are included in the generated browser assets.
- Cloudflare Pages serves the static site.
- Cloudflare Pages Functions handle only `/api/razorpay/*`.
- Vercel is not required for the Cloudflare deployment.

## Cloudflare Pages Git settings

Connect the GitHub repository `masionev/maison-evrand` and select branch `cloudflare-migration` for preview.

- Framework preset: Next.js (Static HTML Export) or None if that preset is unavailable.
- Build command: `npm run build`
- Build output directory: `out`
- Root directory: `/`

The project includes `wrangler.toml` and `public/_routes.json`. The latter restricts Functions execution to `/api/*`, so normal static page and image requests do not invoke a Worker Function.

## Secrets

In Cloudflare Pages → Settings → Variables and Secrets, add these for both Preview and Production only when payment testing is ready:

- `RAZORPAY_KEY_ID`
- `RAZORPAY_KEY_SECRET`

Use the values from the Razorpay dashboard. Never commit secrets to GitHub or send them in chat.

## Before enabling payments

1. Confirm each product's real selling price and supplier availability.
2. Update the product price in `src/lib/store.ts` and the matching product entry in `functions/api/razorpay/order.js`.
3. Confirm Razorpay has enabled the account for the intended international customers and USD currency. Do not assume USD processing is active.
4. Confirm shipping, taxes, fulfilment costs and the account's capture settings.
5. Test with Razorpay test credentials before enabling live credentials.

The current product prices are zero, so the order Function intentionally rejects payment attempts. This is not a live-ready payment setup: there is not yet a durable order database or webhook-based reconciliation. Add those before accepting production payments at scale.

## Safe rollout

Deploy the `cloudflare-migration` branch as a Cloudflare preview first. Compare every route, image, animation, cart interaction and checkout flow against the existing Vercel preview. Do not change the production branch, Vercel production deployment or DNS until the founder explicitly approves the final switch.
