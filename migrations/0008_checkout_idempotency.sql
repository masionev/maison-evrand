-- Prevent duplicate Razorpay order creation when checkout requests are retried.
CREATE TABLE IF NOT EXISTS checkout_idempotency_requests (
  idempotency_key TEXT PRIMARY KEY,
  request_fingerprint TEXT NOT NULL,
  state TEXT NOT NULL CHECK (state IN ('processing', 'created', 'failed')),
  order_id TEXT,
  razorpay_order_id TEXT,
  amount_minor INTEGER,
  currency TEXT NOT NULL DEFAULT 'USD',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
