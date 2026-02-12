-- ============================================================
-- FIX: Tambah Kolom yang Hilang di Tabel warehouse_sale
-- ============================================================
-- Error: column "invoice_number" of relation "warehouse_sale" does not exist
-- Error: column "order_number" of relation "warehouse_sale" does not exist
-- 
-- Script ini menambahkan kolom-kolom yang dibutuhkan oleh endpoint
-- /api/warehouse-transaction untuk generate order_number dan invoice_number
-- ============================================================

-- 1. Tambah kolom order_number (nomor pesanan warehouse)
-- Format: D-WH-OUTLET_CODE-DDMMYY-XXXXX atau S-WH-OUTLET_CODE-DDMMYY-XXXXX
ALTER TABLE warehouse_sale 
ADD COLUMN IF NOT EXISTS order_number VARCHAR(100);

-- 2. Tambah kolom invoice_number (nomor invoice)
-- Format: INV/OUTLET_CODE/DDMMYY/XXXX
ALTER TABLE warehouse_sale 
ADD COLUMN IF NOT EXISTS invoice_number VARCHAR(100);

-- 3. Tambah index untuk performa pencarian berdasarkan order_number
CREATE INDEX IF NOT EXISTS idx_warehouse_sale_order_number 
ON warehouse_sale(order_number);

-- 4. Tambah index untuk performa pencarian berdasarkan invoice_number
CREATE INDEX IF NOT EXISTS idx_warehouse_sale_invoice_number 
ON warehouse_sale(invoice_number);

-- 5. Tambah kolom buyer_id jika belum ada (untuk relasi ke warehouse_buyer)
ALTER TABLE warehouse_sale 
ADD COLUMN IF NOT EXISTS buyer_id UUID;

-- 6. Tambah foreign key constraint untuk buyer_id (jika belum ada)
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint 
        WHERE conname = 'fk_warehouse_sale_buyer'
    ) THEN
        ALTER TABLE warehouse_sale 
        ADD CONSTRAINT fk_warehouse_sale_buyer 
        FOREIGN KEY (buyer_id) REFERENCES warehouse_buyer(id);
    END IF;
END $$;

-- ============================================================
-- Verifikasi hasil
-- ============================================================
-- Jalankan query berikut untuk memastikan semua kolom sudah ada:
-- 
-- SELECT column_name, data_type, character_maximum_length
-- FROM information_schema.columns
-- WHERE table_name = 'warehouse_sale'
-- ORDER BY ordinal_position;
-- ============================================================

-- Selesai ✅
SELECT 'Migration completed: warehouse_sale columns added successfully' AS status;
