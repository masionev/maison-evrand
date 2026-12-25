# Maison Évrand — checkout operations

Never commit credential values. Configure all secrets directly in Cloudflare Pages Preview.

## Secrets
- Existing: `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`.
- `RAZORPAY_WEBHOOK_SECRET`: configure a Razorpay webhook at `https://<preview-host>/api/razorpay-webhook` for `payment.captured`, `payment.failed`, `refund.processed`, and `refund.failed`.
- `ADMIN_API_SECRET`: long random secret. Use only in an Authorization Bearer header for `/api/admin/orders`. This endpoint exposes customer data and can request full refunds. Never put this secret in frontend code, GitHub Actions variables exposed to client builds, or a public repository.
- `RESEND_API_KEY` and `RESEND_FROM_EMAIL`: configure a transactional email account and a sender address verified by that provider. The existing Gmail support address is the reply-to address, not a verified sending domain.

## Operations
- GET `/api/admin/orders`: list recent orders and customer delivery details.
- PATCH `/api/admin/orders`: update a paid order's `fulfilment_status` to pending, availability_check, ordered, shipped, delivered, or cancelled. JSON: `{ "order_id": "...", "fulfilment_status": "availability_check" }`.
- POST `/api/admin/orders`: full refund request JSON `{ "order_id": "...", "action": "refund" }`; retry a failed confirmation email with `{ "order_id": "...", "action": "retry_confirmation_email" }`.

A refund request is a real financial action. Confirm the customer's request and order details first. If a request times out, check Razorpay before retrying. Refund status is reconciled from signed webhook events. Refund webhook records are stored by Razorpay refund ID so duplicate webhook deliveries do not count the same refund twice.

## Email
Order confirmation is attempted after server-side payment verification or a signed `payment.captured` webhook. An email failure does not change the captured payment status. Failed or pending delivery can be retried through the authenticated admin endpoint. Email sending is not active until the Resend sender domain/address and Preview secrets are configured and tested.

## Customer enquiries
- Apply `migrations/0004_customer_enquiries.sql` to the Preview D1 database after migrations 0001–0003.
- The public checkout enquiry form stores customer details and requested items in `customer_enquiries`; it does not create a paid order or charge a payment method.
- The private enquiry inbox is `/admin/enquiries` and uses the existing Preview-only `ADMIN_REVIEW_TOKEN` secret. It shares the token with review moderation; do not expose it publicly.
- Support notifications use the existing `RESEND_API_KEY` and `RESEND_FROM_EMAIL` secrets. If email delivery fails, the enquiry remains saved in D1 and the admin inbox displays the notification status.
- Verify stock, specifications, delivery options, taxes and duties manually before replying with a final amount or payment instructions.

## Preview deployment sequence
1. Apply `migrations/0002_order_operations.sql` once to the Preview D1 database before deploying this revision. It adds order-email fields, checkout rate limits, and the refund-event ledger.
2. Configure the secrets above in Cloudflare Pages Preview only.
3. Deploy the `cloudflare-development` branch to a Preview deployment and check `/api/` reports the database as connected.
4. Configure the Razorpay webhook using that exact Preview hostname and the same secret stored as `RAZORPAY_WEBHOOK_SECRET`.
5. Verify the admin endpoint rejects requests without the bearer secret. Do not expose customer records or the admin secret in a public page.
6. Test checkout and email delivery only after confirming the Razorpay account's permitted payment methods. Live-mode tests can charge real money; obtain explicit approval for each controlled real transaction.
7. Confirm order creation, payment capture, duplicate webhook delivery, fulfilment updates, and refund reconciliation before any Production change.

Do not apply this migration or configure Production bindings until explicitly approved. Production remains unchanged.


## Verified-shipping payment links (Preview)

- Apply `migrations/0005_verified_shipping_payment_links.sql` to the Preview D1 database after migrations 0001–0004. Do not apply migrations automatically from deployment.
- Customer checkout remains an enquiry; no payment is collected at submission.
- In `/admin/enquiries`, confirm the exact supplier variant and destination shipping, enter the verified shipping amount in USD, and deliberately click **CREATE PAYMENT LINK**.
- The endpoint is restricted to the `cloudflare-preview` Pages branch, a Razorpay TEST key (`rzp_test_`), and `PAYMENT_LINKS_ENABLED=manual-admin-only`. It cannot create live payment links.
- The API creates a full-payment USD Payment Link with `accept_partial=false`, exact enquiry `reference_id`, and `notify.email=false`, `notify.sms=false`, and `reminder_enable=false`. It never emails or texts the customer.
- After the link is stored and verified against the enquiry total, use **OPEN PAYMENT EMAIL IN GMAIL** to prepare the customer email. Review and send it yourself.
- Configure the Preview Razorpay webhook at `https://<preview-host>/api/razorpay-webhook` with the `payment_link.paid` event enabled. The signed webhook records payment only when the link reference, captured payment, amount, and USD currency match.
- The endpoint atomically locks an enquiry before calling Razorpay. If the network outcome is uncertain, it leaves the enquiry in `creating_link`; check Razorpay Payment Links using the enquiry reference before attempting recovery. Never create a second link while the first result is uncertain.
- Do not set `DIRECT_CHECKOUT_ENABLED`; the legacy direct Checkout API remains separately disabled.
- Production/live payment-link creation is not part of this release and requires separate review and explicit approval.


## Order operations and shipment tracking (Preview code)
- The direct-payment API remains gated by `PAYMENTS_ENABLED=verified-manual-approval` and `DIRECT_CHECKOUT_ENABLED=true`. Do not enable direct checkout: supplier availability, final destination shipping, PeaPrint live integration, tax/duty treatment and currency eligibility are not yet verified.
- Product-size validation in the legacy direct-order endpoint now follows supplier limits: blazer XS–5XL; standalone trousers 2XS–4XL; coordinated suit S–4XL because the PeaPrint trouser component is the limiting item.
- A private order screen is available at `/admin/orders`. It reads paid orders through the bearer-protected admin API. The `ADMIN_API_SECRET` is entered into the page at runtime and is not stored by the page.
- After a supplier confirms dispatch, an operator may enter the carrier tracking number and HTTPS tracking URL. The API updates the paid order to shipped and attempts a customer shipping email through Resend. It does not place a supplier order or invent tracking details.
- The tracking API and page require `migrations/0006_order_tracking.sql`. This migration has been committed but MUST NOT be applied to the current D1 database: Preview and Production currently share the same database ID. Create and configure a separate Preview D1 database first, then obtain explicit approval before any migration or D1 write.
- Customer payment confirmation email remains dependent on `RESEND_API_KEY` and a verified `RESEND_FROM_EMAIL`. Shipping notifications use the same sender. No email can be claimed as delivered until the sender is configured and a controlled test is approved.
- Direct checkout remains disabled; no live Razorpay order, charge, refund, supplier order, email or database write was initiated by this code update.
