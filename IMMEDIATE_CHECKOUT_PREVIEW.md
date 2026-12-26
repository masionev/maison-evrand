# Immediate checkout — Cloudflare Preview only

This release prepares the Maison Évrand customer checkout and payment lifecycle. It is not a Production release and must not be merged into the Production branch without the founder's separate approval.

## Included

- Checkout collects customer and delivery details.
- Checkout asks the server for a destination + product + size-specific shipping quote.
- The server recalculates all product prices and shipping; browser-submitted totals are never trusted.
- Missing or unverified rates block payment.
- Razorpay order creation is restricted to the `cloudflare-preview` branch and requires explicit environment flags plus a Live-mode key prefix.
- Payment confirmation is verified server-side against Razorpay, including the order, amount, currency and signature.
- The existing webhook records captured/failed payments and sends one payment-received email after payment is verified; the separate order-confirmation email requires explicit HQ approval.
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


## Payment receipt, approval and dispatch email lifecycle

Apply `migrations/0010_order_approval_and_email_lifecycle.sql` to the Preview D1 database after the earlier order migrations and migration 0009.

- A verified captured payment sends a payment-received email once. The email states that supplier availability is under review and that the order confirmation will follow within 24–48 hours.
- Checkout records a 48-hour confirmation target in `confirmation_due_at`.
- The order appears in HQ. The owner reviews supplier availability and explicitly selects **Approve & Email Customer**.
- Only after that approval is recorded does the system send the separate order-confirmation email.
- When the supplier dispatches, the owner enters the real carrier name, tracking number and HTTPS tracking URL. The customer receives one shipping email.
- HQ displays customer contact/address details, Razorpay Order ID, Payment ID, payment receipt email status, approval status, confirmation email status and tracking details.
- Unsent payment receipt and order confirmation emails can be retried from HQ. Email sending uses database status claims and Resend idempotency keys to guard against duplicate messages.

Razorpay order notes include the Maison Évrand order reference, customer contact details, delivery address, item summary, subtotal, delivery charge and total. The complete order/address record remains in D1/HQ; Razorpay notes are a concise payment-side reference, not the only order database.

The approval workflow does not automatically place supplier orders. The owner must verify supplier availability and coordinate Yoycol/PeaPrint fulfilment before approving.
