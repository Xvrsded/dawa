-- Sample data untuk testing
-- Jalankan script ini di database PostgreSQL

-- Insert sample outlets
INSERT INTO outlet (id, code, name, address, phone, mess_adress, created_at, updated_at) VALUES
('550e8400-e29b-41d4-a716-446655440001', 'OUT001', 'Dawa Jahe Cabang 1', 'Jl. Merdeka No. 123, Jakarta', '021-1234567', 'Jl. Merdeka No. 123, Jakarta', NOW(), NOW()),
('550e8400-e29b-41d4-a716-446655440002', 'OUT002', 'Dawa Jahe Cabang 2', 'Jl. Sudirman No. 456, Jakarta', '021-2345678', 'Jl. Sudirman No. 456, Jakarta', NOW(), NOW()),
('550e8400-e29b-41d4-a716-446655440003', 'OUT003', 'Dawa Jahe Cabang 3', 'Jl. Thamrin No. 789, Jakarta', '021-3456789', 'Jl. Thamrin No. 789, Jakarta', NOW(), NOW());

-- Insert sample customers
INSERT INTO customer (id, full_name, wa_number, created_at, updated_at) VALUES
('650e8400-e29b-41d4-a716-446655440001', 'Ahmad Suryadi', '081234567890', NOW(), NOW()),
('650e8400-e29b-41d4-a716-446655440002', 'Siti Nurhaliza', '081234567891', NOW(), NOW()),
('650e8400-e29b-41d4-a716-446655440003', 'Budi Santoso', '081234567892', NOW(), NOW()),
('650e8400-e29b-41d4-a716-446655440004', 'Sari Indah', '081234567893', NOW(), NOW());

-- Insert sample suppliers
INSERT INTO supplier (id, name, phone, email, address, created_at, updated_at) VALUES
('750e8400-e29b-41d4-a716-446655440001', 'PT Bahan Baku Indonesia', '021-1111111', 'info@bahanbaku.com', 'Jl. Industri No. 1, Jakarta', NOW(), NOW()),
('750e8400-e29b-41d4-a716-446655440002', 'CV Suplai Terpercaya', '021-2222222', 'contact@suplai.com', 'Jl. Raya No. 2, Jakarta', NOW(), NOW()),
('750e8400-e29b-41d4-a716-446655440003', 'UD Jaya Makmur', '021-3333333', 'sales@jayamakmur.com', 'Jl. Perdagangan No. 3, Jakarta', NOW(), NOW());

-- Insert sample outlet purchases
INSERT INTO outlet_purchase (id, outlet_id, purchase_date, total_amount, note, created_at, updated_at) VALUES
('850e8400-e29b-41d4-a716-446655440001', '550e8400-e29b-41d4-a716-446655440001', '2025-01-15', 2500000, 'Pembelian bahan baku mingguan', NOW(), NOW()),
('850e8400-e29b-41d4-a716-446655440002', '550e8400-e29b-41d4-a716-446655440002', '2025-01-14', 1800000, 'Pembelian perlengkapan dapur', NOW(), NOW()),
('850e8400-e29b-41d4-a716-446655440003', '550e8400-e29b-41d4-a716-446655440001', '2025-01-13', 3200000, 'Pembelian stok bulanan', NOW(), NOW()),
('850e8400-e29b-41d4-a716-446655440004', '550e8400-e29b-41d4-a716-446655440003', '2025-01-12', 1500000, 'Pembelian bahan tambahan', NOW(), NOW());

-- Insert sample outlet purchase items
INSERT INTO outlet_purchase_item (id, outlet_purchase_id, item_name, qty, unit_price, total_price, created_at, updated_at) VALUES
('950e8400-e29b-41d4-a716-446655440001', '850e8400-e29b-41d4-a716-446655440001', 'Jahe Merah', 50, 25000, 1250000, NOW(), NOW()),
('950e8400-e29b-41d4-a716-446655440002', '850e8400-e29b-41d4-a716-446655440001', 'Gula Merah', 30, 20000, 600000, NOW(), NOW()),
('950e8400-e29b-41d4-a716-446655440003', '850e8400-e29b-41d4-a716-446655440001', 'Kayu Manis', 20, 35000, 700000, NOW(), NOW()),
('950e8400-e29b-41d4-a716-446655440004', '850e8400-e29b-41d4-a716-446655440002', 'Kapulaga', 25, 30000, 750000, NOW(), NOW()),
('950e8400-e29b-41d4-a716-446655440005', '850e8400-e29b-41d4-a716-446655440002', 'Cengkeh', 15, 40000, 600000, NOW(), NOW()),
('950e8400-e29b-41d4-a716-446655440006', '850e8400-e29b-41d4-a716-446655440002', 'Pala', 10, 45000, 450000, NOW(), NOW()),
('950e8400-e29b-41d4-a716-446655440007', '850e8400-e29b-41d4-a716-446655440003', 'Jahe Merah', 80, 25000, 2000000, NOW(), NOW()),
('950e8400-e29b-41d4-a716-446655440008', '850e8400-e29b-41d4-a716-446655440003', 'Gula Merah', 40, 20000, 800000, NOW(), NOW()),
('950e8400-e29b-41d4-a716-446655440009', '850e8400-e29b-41d4-a716-446655440003', 'Kayu Manis', 10, 35000, 350000, NOW(), NOW()),
('950e8400-e29b-41d4-a716-446655440010', '850e8400-e29b-41d4-a716-446655440004', 'Kapulaga', 20, 30000, 600000, NOW(), NOW()),
('950e8400-e29b-41d4-a716-446655440011', '850e8400-e29b-41d4-a716-446655440004', 'Cengkeh', 15, 40000, 600000, NOW(), NOW()),
('950e8400-e29b-41d4-a716-446655440012', '850e8400-e29b-41d4-a716-446655440004', 'Pala', 10, 45000, 450000, NOW(), NOW());

-- Insert sample transactions
INSERT INTO transaction (id, outlet_id, customer_id, order_number, total_amount, total_cost, discount_amount, payment_method, note, created_at, updated_at) VALUES
('a50e8400-e29b-41d4-a716-446655440001', '550e8400-e29b-41d4-a716-446655440001', '650e8400-e29b-41d4-a716-446655440001', 'ORD-001', 3500000, 2000000, 0, 'Cash', 'Pembelian jahe merah', NOW(), NOW()),
('a50e8400-e29b-41d4-a716-446655440002', '550e8400-e29b-41d4-a716-446655440002', '650e8400-e29b-41d4-a716-446655440002', 'ORD-002', 2800000, 1500000, 100000, 'Transfer', 'Pembelian rempah-rempah', NOW(), NOW()),
('a50e8400-e29b-41d4-a716-446655440003', '550e8400-e29b-41d4-a716-446655440001', '650e8400-e29b-41d4-a716-446655440003', 'ORD-003', 4200000, 2500000, 0, 'Cash', 'Pembelian paket lengkap', NOW(), NOW()),
('a50e8400-e29b-41d4-a716-446655440004', '550e8400-e29b-41d4-a716-446655440003', '650e8400-e29b-41d4-a716-446655440004', 'ORD-004', 1500000, 800000, 50000, 'QRIS', 'Pembelian jahe bubuk', NOW(), NOW());

-- Insert sample transaction items
INSERT INTO transaction_item (id, transaction_id, qty, unit_price, discount, unit_cost, line_total, note, created_at, updated_at) VALUES
('b50e8400-e29b-41d4-a716-446655440001', 'a50e8400-e29b-41d4-a716-446655440001', 10, 350000, 0, 200000, 3500000, 'Jahe Merah Premium', NOW(), NOW()),
('b50e8400-e29b-41d4-a716-446655440002', 'a50e8400-e29b-41d4-a716-446655440002', 8, 350000, 100000, 187500, 2800000, 'Rempah Campuran', NOW(), NOW()),
('b50e8400-e29b-41d4-a716-446655440003', 'a50e8400-e29b-41d4-a716-446655440003', 12, 350000, 0, 208333, 4200000, 'Paket Lengkap', NOW(), NOW()),
('b50e8400-e29b-41d4-a716-446655440004', 'a50e8400-e29b-41d4-a716-446655440004', 5, 300000, 50000, 160000, 1500000, 'Jahe Bubuk', NOW(), NOW());

-- Insert sample profit loss reports
INSERT INTO profit_loss_report (id, outlet_id, report_month, report_year, total_revenue, total_expense, gross_profit, net_profit, generated_excel_url, created_at, updated_at) VALUES
('c50e8400-e29b-41d4-a716-446655440001', '550e8400-e29b-41d4-a716-446655440001', 1, 2025, 12000000, 8000000, 4000000, 2500000, '/reports/lr_jan_2025_outlet1.xlsx', NOW(), NOW()),
('c50e8400-e29b-41d4-a716-446655440002', '550e8400-e29b-41d4-a716-446655440002', 1, 2025, 9500000, 6500000, 3000000, 1800000, '/reports/lr_jan_2025_outlet2.xlsx', NOW(), NOW()),
('c50e8400-e29b-41d4-a716-446655440003', '550e8400-e29b-41d4-a716-446655440003', 1, 2025, 7500000, 5000000, 2500000, 1200000, '/reports/lr_jan_2025_outlet3.xlsx', NOW(), NOW()),
('c50e8400-e29b-41d4-a716-446655440004', '550e8400-e29b-41d4-a716-446655440001', 12, 2024, 15000000, 10000000, 5000000, 3500000, '/reports/lr_dec_2024_outlet1.xlsx', NOW(), NOW());

-- Insert sample profit loss variables
INSERT INTO profit_loss_variable (id, profit_loss_report_id, variable_name, variable_type, amount, created_at, updated_at) VALUES
('d50e8400-e29b-41d4-a716-446655440001', 'c50e8400-e29b-41d4-a716-446655440001', 'Penjualan', 'revenue', 12000000, NOW(), NOW()),
('d50e8400-e29b-41d4-a716-446655440002', 'c50e8400-e29b-41d4-a716-446655440001', 'Beban Pokok Penjualan', 'cost', 8000000, NOW(), NOW()),
('d50e8400-e29b-41d4-a716-446655440003', 'c50e8400-e29b-41d4-a716-446655440001', 'Beban Operasional', 'expense', 1500000, NOW(), NOW()),
('d50e8400-e29b-41d4-a716-446655440004', 'c50e8400-e29b-41d4-a716-446655440002', 'Penjualan', 'revenue', 9500000, NOW(), NOW()),
('d50e8400-e29b-41d4-a716-446655440005', 'c50e8400-e29b-41d4-a716-446655440002', 'Beban Pokok Penjualan', 'cost', 6500000, NOW(), NOW()),
('d50e8400-e29b-41d4-a716-446655440006', 'c50e8400-e29b-41d4-a716-446655440002', 'Beban Operasional', 'expense', 1200000, NOW(), NOW());
