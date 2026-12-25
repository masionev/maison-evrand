-- Size- and destination-specific supplier shipping matrix for immediate checkout.
-- Only rates explicitly verified by the owner may be used to calculate a payable total.
CREATE TABLE IF NOT EXISTS shipping_rate_matrix (
  country_code TEXT NOT NULL,
  product_id TEXT NOT NULL CHECK (product_id IN ('blazer-001', 'trouser-001', 'suit-001')),
  size TEXT NOT NULL,
  first_item_minor INTEGER NOT NULL CHECK (first_item_minor >= 0 AND first_item_minor <= 1000000),
  additional_item_minor INTEGER NOT NULL CHECK (additional_item_minor >= 0 AND additional_item_minor <= 1000000),
  currency TEXT NOT NULL DEFAULT 'USD' CHECK (currency = 'USD'),
  verified INTEGER NOT NULL DEFAULT 0 CHECK (verified IN (0, 1)),
  active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1)),
  verification_note TEXT NOT NULL,
  verified_at TEXT,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (country_code, product_id, size)
);
CREATE INDEX IF NOT EXISTS idx_shipping_rate_matrix_lookup
  ON shipping_rate_matrix (country_code, product_id, size, active, verified);
