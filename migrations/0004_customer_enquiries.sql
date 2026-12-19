-- Customer product/order enquiries. Apply to Preview D1 before testing the new enquiry form.
CREATE TABLE IF NOT EXISTS customer_enquiries (
  id TEXT PRIMARY KEY,
  customer_name TEXT NOT NULL,
  customer_email TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  address_line1 TEXT NOT NULL,
  address_line2 TEXT,
  city TEXT NOT NULL,
  state_region TEXT,
  postal_code TEXT NOT NULL,
  country_code TEXT NOT NULL,
  items_json TEXT NOT NULL,
  item_subtotal_minor INTEGER NOT NULL CHECK (item_subtotal_minor > 0),
  currency TEXT NOT NULL DEFAULT 'USD' CHECK (currency = 'USD'),
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'reviewing', 'replied', 'closed')),
  support_email_status TEXT NOT NULL DEFAULT 'pending' CHECK (support_email_status IN ('pending', 'sent', 'failed')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_customer_enquiries_created_at
  ON customer_enquiries (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_customer_enquiries_status_created
  ON customer_enquiries (status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_customer_enquiries_email
  ON customer_enquiries (customer_email);
CREATE TABLE IF NOT EXISTS customer_enquiry_rate_limits (
  ip_hash TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_customer_enquiry_rate_limits_ip_created
  ON customer_enquiry_rate_limits (ip_hash, created_at DESC);
