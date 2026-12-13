# Maison Évrand — checkout operations

Never commit credential values. Configure all secrets directly in Cloudflare Pages Preview.

## Secrets
- Existing: `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`.
- `RAZORPAY_WEBHOOK_SECRET`: configure a Razorpay webhook at `https://<preview-host>/api/razorpay-webhook` for `payment.captured`, `payment.failed`, `refund.processed`, and `refund.failed`.
- `ADMIN_API_SECRET`: long random secret. Use only in an Authorization Bearer header for `/api/admin/orders`. This endpoint exposes customer data and can request full refunds.
- `RESEND_API_KEY` and `RESEND_FROM_EMAIL`: configure a transactional email account and a sender address verified by that provider. The existing Gmail support address is the reply-to address, not a verified sending domain.

## Operations
- GET `/api/admin/orders`: list recent orders and customer delivery details.
- PATCH `/api/admin/orders`: update a paid order's `fulfilment_status` to pending, availability_check, ordered, shipped, delivered, or cancelled. JSON: `{ "order_id": "...", "fulfilment_status": "availability_check" }`.
- POST `/api/admin/orders`: full refund request JSON `{ "order_id": "...", "action": "refund" }`; retry a failed confirmation email with `{ "order_id": "...", "action": "retry_confirmation_email" }`.

A refund request is a real financial action. Confirm the customer's request and order details first. If a request times out, check Razorpay before retrying. Refund status is reconciled from signed webhook events.

## Email
Order confirmation is attempted after server-side payment verification or a signed `payment.captured` webhook. An email failure does not change the captured payment status. Failed or pending delivery can be retried through the authenticated admin endpoint.

## Migration
Apply `migrations/0002_order_operations.sql` to the Preview D1 database before deploying this revision. Do not apply it to Production until explicitly approved.
