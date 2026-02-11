-- Run this script in your production database to create potentially missing tables

-- 1. Table stock_opname_date (for /api/warehouse/so-date)
CREATE TABLE IF NOT EXISTS stock_opname_date (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  so_category VARCHAR(100) NOT NULL UNIQUE, -- e.g. 'bahan_baku_harian'
  schedule_type VARCHAR(50), -- 'harian', 'tanggal', 'akhir_bulan'
  day_of_week VARCHAR(20), -- 'Senin', 'Selasa', etc.
  day_of_month INT, -- 1-31
  end_of_month_day INT, -- 28, 29, 30, 31
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 2. Table warehouse_order_sequence (for warehouse transactions)
CREATE TABLE IF NOT EXISTS warehouse_order_sequence (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  outlet_id UUID NOT NULL,
  buyer_type VARCHAR(50) NOT NULL, -- 'OUTLET', 'GENERAL'
  order_date DATE NOT NULL,
  last_number INT DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  archived BOOLEAN DEFAULT FALSE
);

-- Index for performance checks
CREATE INDEX IF NOT EXISTS idx_wh_order_seq_check ON warehouse_order_sequence(outlet_id, buyer_type, order_date);

-- 3. Table warehouse_invoice_sequence (for warehouse invoices)
CREATE TABLE IF NOT EXISTS warehouse_invoice_sequence (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  outlet_id UUID NOT NULL,
  buyer_type VARCHAR(50) NOT NULL, -- 'OUTLET', 'GENERAL'
  invoice_date DATE NOT NULL,
  last_number INT DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  archived BOOLEAN DEFAULT FALSE
);

-- Index for performance checks
CREATE INDEX IF NOT EXISTS idx_wh_inv_seq_check ON warehouse_invoice_sequence(outlet_id, buyer_type, invoice_date);

-- 4. Table warehouse_buyer (if missing)
CREATE TABLE IF NOT EXISTS warehouse_buyer (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  buyer_type VARCHAR(50) NOT NULL, -- 'OUTLET', 'GENERAL'
  outlet_id UUID, -- NULL if GENERAL
  name VARCHAR(255),
  phone VARCHAR(50),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 5. Ensure warehouse_sale exists (partial definition)
-- CREATE TABLE IF NOT EXISTS warehouse_sale ( ... ); -- Assuming this exists as user mentioned it before

-- 6. Ensure related columns exist in warehouse_sale
ALTER TABLE warehouse_sale ADD COLUMN IF NOT EXISTS order_number VARCHAR(100);
ALTER TABLE warehouse_sale ADD COLUMN IF NOT EXISTS delivery_note_number VARCHAR(100);
ALTER TABLE warehouse_sale ADD COLUMN IF NOT EXISTS warehouse_sale_bank_accounts_id UUID;
ALTER TABLE warehouse_sale ADD COLUMN IF NOT EXISTS outlet_id UUID;
ALTER TABLE warehouse_sale ADD COLUMN IF NOT EXISTS created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW();
ALTER TABLE warehouse_sale ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW();

-- 7. Ensure warehouse_sale_item columns
-- ALTER TABLE warehouse_sale_item ADD COLUMN ...

-- 8. Ensure goods_issue columns
ALTER TABLE goods_issue ADD COLUMN IF NOT EXISTS created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW();
ALTER TABLE goods_issue ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW();

-- 9. Ensure goods_issue_item columns
ALTER TABLE goods_issue_item ADD COLUMN IF NOT EXISTS created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW();
ALTER TABLE goods_issue_item ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW();
