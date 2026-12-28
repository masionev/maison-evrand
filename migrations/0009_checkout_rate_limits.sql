-- Required by functions/api/create-order.js for checkout abuse protection.
-- Apply this migration to the Preview D1 database before testing checkout.
CREATE TABLE IF NOT EXISTS checkout_rate_limits (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ip_hash TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_checkout_rate_limits_ip_created
  ON checkout_rate_limits (ip_hash, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_checkout_rate_limits_created
  ON checkout_rate_limits (created_at DESC);
