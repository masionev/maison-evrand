# Immediate checkout — Cloudflare Preview only

This release prepares the Maison Évrand customer checkout and payment lifecycle. It is not a Production release and must not be merged into the Production branch without the founder's separate approval.

## Included

- Checkout collects customer and delivery details.
- Checkout asks the server for a destination + product + size-specific shipping quote.
- The server recalculates all product prices and shipping; browser-submitted totals are never trusted.
- Missing or unverified rates block payment.
- Razorpay order creation is restricted to the `cloudflare-preview` branch and requires explicit environment flags plus a Live-mode key prefix.
- Payment confirmation is verified server-side against Razorpay, including the order, amount, currency and signature.
- The existing webhook records captured/failed payments and sends one confirmation email after payment is verified.
- The email includes item subtotal, delivery and total when the order breakdown is present.
- No supplier order is automatically placed. Fulfilment remains pending until a team member confirms the supplier order and updates tracking.

## Preview database migration

Before using the shipping quote page, apply:

`migrations/0009_size_specific_shipping_matrix.sql`

to the **Cloudflare Preview D1 database only**: `maison-evrand-preview`.

Do not apply this migration to Production. The existing `shipping_rates` table is intentionally not used as a fallback because it does not distinguish size, first-item and additional-item costs.

## Entering shipping rates

Open `/admin/shipping-matrix` on the Cloudflare Preview site. Enter one record for every supported destination, product and size that can be fulfilled.

- Enter the first-item and additional-item amounts in USD.
- For the Signature Tailored Suit, the amount must include both the Yoycol jacket and PeaPrint trousers shipments.
- Record the supplier, date, exact destination and proof that the quoted currency is USD.
- Only check the verification confirmation after independently confirming the quote.
- Do not use Yoycol values whose currency is unspecified, and do not convert a non-USD amount without a verified exchange rate.

Rates are not seeded. Missing records block checkout.

## Payment activation remains off

The endpoint intentionally returns a locked response until all of these are deliberately set in **Cloudflare Preview**:

- `PAYMENTS_ENABLED=immediate-checkout-enabled`
- `DIRECT_CHECKOUT_ENABLED=true`
- `RAZORPAY_KEY_ID` is a Live-mode `rzp_live_` key
- `RAZORPAY_KEY_SECRET` is the matching Live secret

Do not add Live credentials or enable these flags merely to preview the layout. Enabling them would permit real customer charges on the Preview site. The founder requested no payment tests; none are part of this release. Keep activation disabled until the owner explicitly asks to accept real payments from the Preview storefront.

The Razorpay webhook must also be configured with the existing `RAZORPAY_WEBHOOK_SECRET` and the `payment.captured` and `payment.failed` events. The existing Resend environment values must be present if automatic order confirmation email is desired.

## Exclusions / safeguards

- No Production environment variables, D1 database, webhook, domain, or deployment was changed.
- No payment was created or captured by this implementation.
- No supplier order is automatically placed; Yoycol integration currently provides read-only catalog/shipping lookups, and the PeaPrint flow remains manual.
- Taxes, duties, inventory availability, and delivery promises are not invented or included in the payable amount.
