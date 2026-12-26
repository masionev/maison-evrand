-- Yoycol supplier quote history. Preview-only rollout; never used as customer checkout rates.
CREATE TABLE IF NOT EXISTS yoycol_quote_sync_runs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  provider TEXT NOT NULL,
  product_id TEXT NOT NULL,
  product_code TEXT NOT NULL,
  product_name TEXT NOT NULL,
  branch_name TEXT NOT NULL CHECK (branch_name = 'cloudflare-preview'),
  status TEXT NOT NULL,
  variant_count INTEGER NOT NULL DEFAULT 0,
  quote_row_count INTEGER NOT NULL DEFAULT 0,
  failed_variant_count INTEGER NOT NULL DEFAULT 0,
  checked_at TEXT NOT NULL,
  variants_raw_json TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_yoycol_quote_sync_runs_checked
  ON yoycol_quote_sync_runs (checked_at DESC);

CREATE TABLE IF NOT EXISTS yoycol_quote_sync_variants (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  run_id INTEGER NOT NULL REFERENCES yoycol_quote_sync_runs(id) ON DELETE CASCADE,
  sku_code TEXT NOT NULL,
  variant_size TEXT,
  variant_title TEXT,
  status TEXT NOT NULL,
  error_message TEXT,
  checked_at TEXT NOT NULL,
  raw_response_json TEXT
);
CREATE INDEX IF NOT EXISTS idx_yoycol_quote_sync_variants_run
  ON yoycol_quote_sync_variants (run_id, sku_code);

CREATE TABLE IF NOT EXISTS yoycol_shipping_quotes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  run_id INTEGER NOT NULL REFERENCES yoycol_quote_sync_runs(id) ON DELETE CASCADE,
  sku_code TEXT NOT NULL,
  variant_size TEXT,
  region_code TEXT,
  region_name TEXT,
  level_code TEXT,
  level_name TEXT,
  first_item_price REAL,
  additional_item_price REAL,
  currency_code TEXT,
  currency_status TEXT NOT NULL DEFAULT 'UNCONFIRMED',
  quote_status TEXT NOT NULL,
  checked_at TEXT NOT NULL,
  raw_level_json TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_yoycol_shipping_quotes_run
  ON yoycol_shipping_quotes (run_id, variant_size, region_name, level_name);
