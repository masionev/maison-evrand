-- Customer-enquiry payment and shipment email automation. Apply to the isolated Preview D1 first.
ALTER TABLE customer_enquiries ADD COLUMN payment_confirmation_email_status TEXT NOT NULL DEFAULT 'pending'
  CHECK (payment_confirmation_email_status IN ('pending', 'sending', 'sent', 'failed'));
ALTER TABLE customer_enquiries ADD COLUMN payment_confirmation_email_sent_at TEXT;
ALTER TABLE customer_enquiries ADD COLUMN tracking_number TEXT;
ALTER TABLE customer_enquiries ADD COLUMN tracking_url TEXT;
ALTER TABLE customer_enquiries ADD COLUMN shipping_email_status TEXT NOT NULL DEFAULT 'pending'
  CHECK (shipping_email_status IN ('pending', 'sending', 'sent', 'failed'));
ALTER TABLE customer_enquiries ADD COLUMN shipping_email_sent_at TEXT;
