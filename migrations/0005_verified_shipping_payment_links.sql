-- Verified-shipping payment links for customer enquiries. Apply to Preview D1 only.
ALTER TABLE customer_enquiries ADD COLUMN shipping_minor INTEGER;
ALTER TABLE customer_enquiries ADD COLUMN final_total_minor INTEGER;
ALTER TABLE customer_enquiries ADD COLUMN razorpay_payment_link_id TEXT;
ALTER TABLE customer_enquiries ADD COLUMN payment_link_url TEXT;
ALTER TABLE customer_enquiries ADD COLUMN payment_status TEXT NOT NULL DEFAULT 'unpaid'
  CHECK (payment_status IN ('unpaid', 'creating_link', 'link_created', 'paid'));
ALTER TABLE customer_enquiries ADD COLUMN razorpay_payment_id TEXT;
ALTER TABLE customer_enquiries ADD COLUMN paid_at TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS idx_customer_enquiries_payment_link
  ON customer_enquiries (razorpay_payment_link_id);
