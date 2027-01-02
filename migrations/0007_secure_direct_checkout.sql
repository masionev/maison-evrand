-- Secure direct checkout foundation. Apply to Preview D1 only.
ALTER TABLE orders ADD COLUMN shipping_minor INTEGER NOT NULL DEFAULT 0 CHECK (shipping_minor >= 0);
ALTER TABLE orders ADD COLUMN checkout_idempotency_key TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS idx_orders_checkout_idempotency
  ON orders (checkout_idempotency_key);

CREATE TABLE IF NOT EXISTS checkout_email_otps (
  email TEXT PRIMARY KEY,
  code_hash TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  verified_at TEXT,
  used_at TEXT,
  last_sent_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS checkout_email_otp_limits (
  email TEXT NOT NULL,
  ip_hash TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_checkout_email_otp_limits_email_created
  ON checkout_email_otp_limits (email, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_checkout_email_otp_limits_ip_created
  ON checkout_email_otp_limits (ip_hash, created_at DESC);

-- One manually verified per-item shipping amount for each country/product/size.
-- No rates are seeded: payment remains blocked until actual supplier quotes are entered.
CREATE TABLE IF NOT EXISTS checkout_shipping_rates (
  country_code TEXT NOT NULL,
  product_id TEXT NOT NULL,
  size TEXT NOT NULL,
  shipping_minor INTEGER NOT NULL CHECK (shipping_minor > 0),
  verified_at TEXT NOT NULL,
  verified_by TEXT NOT NULL,
  active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1)),
  PRIMARY KEY (country_code, product_id, size)
);
