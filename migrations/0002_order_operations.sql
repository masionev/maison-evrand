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

-- Keep every refund independently so webhook retries cannot count the same
-- refund twice and older events cannot overwrite newer refund state.
CREATE TABLE IF NOT EXISTS refund_events (
  refund_id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL,
  amount_minor INTEGER NOT NULL CHECK (amount_minor > 0),
  status TEXT NOT NULL CHECK (status IN ('pending', 'processed', 'failed')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_refund_events_order_status
  ON refund_events (order_id, status);
