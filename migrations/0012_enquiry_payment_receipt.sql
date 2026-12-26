-- Preview-only: track one payment receipt email per verified paid enquiry.
ALTER TABLE customer_enquiries ADD COLUMN payment_receipt_email_status TEXT NOT NULL DEFAULT 'pending'
  CHECK (payment_receipt_email_status IN ('pending', 'sending', 'sent', 'failed'));
ALTER TABLE customer_enquiries ADD COLUMN payment_receipt_email_sent_at TEXT;
