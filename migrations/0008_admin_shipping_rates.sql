-- Admin-controlled shipping prices by destination and product.
-- Values are intentionally NOT seeded: only verified rates entered by the owner can be used.
CREATE TABLE IF NOT EXISTS shipping_rates (
  country_code TEXT NOT NULL,
  product_id TEXT NOT NULL CHECK (product_id IN ('blazer-001', 'trouser-001', 'suit-001')),
  shipping_minor INTEGER NOT NULL CHECK (shipping_minor >= 0 AND shipping_minor <= 1000000),
  active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1)),
  verified_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (country_code, product_id)
);
CREATE INDEX IF NOT EXISTS idx_shipping_rates_active
  ON shipping_rates (country_code, active);
