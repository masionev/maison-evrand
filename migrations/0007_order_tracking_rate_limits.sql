-- Rate limiting for customer-facing order tracking lookups.
-- Apply only after confirming Preview uses its own D1 database.
CREATE TABLE IF NOT EXISTS order_tracking_rate_limits (
  ip_hash TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_order_tracking_rate_limits_ip_created
  ON order_tracking_rate_limits (ip_hash, created_at DESC);
