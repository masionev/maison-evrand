-- Separate the payment receipt from the admin-approved order confirmation.
-- Apply to the Preview D1 database only.
ALTER TABLE orders ADD COLUMN payment_receipt_email_status TEXT NOT NULL DEFAULT 'pending'
  CHECK (payment_receipt_email_status IN ('pending', 'sending', 'sent', 'failed'));
ALTER TABLE orders ADD COLUMN payment_receipt_email_sent_at TEXT;
ALTER TABLE orders ADD COLUMN order_confirmation_email_status TEXT NOT NULL DEFAULT 'pending'
  CHECK (order_confirmation_email_status IN ('pending', 'sending', 'sent', 'failed'));
ALTER TABLE orders ADD COLUMN order_confirmation_email_sent_at TEXT;
ALTER TABLE orders ADD COLUMN admin_approved_at TEXT;
ALTER TABLE orders ADD COLUMN admin_approved_by TEXT;
ALTER TABLE orders ADD COLUMN carrier_name TEXT;
ALTER TABLE orders ADD COLUMN confirmation_due_at TEXT;
