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
- Apply `migrations/0005_verified_shipping_payment_links.sql` to the Preview D1 database after migrations 0001–0004.
- Customer checkout remains an enquiry; no payment is collected at submission.
- In `/admin/enquiries`, verify supplier availability and shipping, enter shipping in USD, then choose **CREATE & EMAIL RAZORPAY LINK**. The API creates a full-payment USD Payment Link and asks Razorpay to email it to the customer.
- The API requires the Preview secret `PAYMENTS_ENABLED=verified-manual-approval` plus the existing Razorpay key secrets. Do not set this until the Razorpay account is confirmed eligible for the target currencies and international payment methods.
- Configure the existing webhook URL `/api/razorpay-webhook` with the `payment_link.paid` event enabled. The signed webhook marks an enquiry paid only when the link and captured payment match the verified USD total.
- Do not enable `DIRECT_CHECKOUT_ENABLED`; the legacy direct Checkout API remains separately disabled.
- A payment-link creation with an uncertain provider result remains locked as `creating_link`; check Razorpay before any manual recovery to avoid duplicate links.
