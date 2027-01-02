-- Tracking details and customer shipment notification state.
-- Do not apply until a separate Preview D1 database is configured and approved.
ALTER TABLE orders ADD COLUMN tracking_number TEXT;
ALTER TABLE orders ADD COLUMN tracking_url TEXT;
ALTER TABLE orders ADD COLUMN shipping_email_status TEXT NOT NULL DEFAULT 'pending'
  CHECK (shipping_email_status IN ('pending', 'sending', 'sent', 'failed'));
ALTER TABLE orders ADD COLUMN shipping_email_sent_at TEXT;
