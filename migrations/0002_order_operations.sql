-- Apply once to maison-evrand-orders before deploying this revision.
ALTER TABLE orders ADD COLUMN confirmation_email_status TEXT NOT NULL DEFAULT 'pending'
  CHECK (confirmation_email_status IN ('pending', 'sending', 'sent', 'failed'));
ALTER TABLE orders ADD COLUMN confirmation_email_sent_at TEXT;
ALTER TABLE orders ADD COLUMN razorpay_refund_id TEXT;
ALTER TABLE orders ADD COLUMN refunded_amount_minor INTEGER NOT NULL DEFAULT 0 CHECK (refunded_amount_minor >= 0);
CREATE TABLE IF NOT EXISTS checkout_rate_limits (
  ip_hash TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_checkout_rate_limits_ip_created
  ON checkout_rate_limits (ip_hash, created_at DESC);
