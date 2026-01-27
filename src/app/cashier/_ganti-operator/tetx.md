-- ======================================
-- STOCK OPNAME CATEGORY SETTING 
-- ======================================
INSERT INTO master_stock_opname_category (code, name, default_frequency, is_active) VALUES
('bahan_baku_harian', 'Bahan Baku Harian', 'daily', TRUE),
('bahan_baku_mingguan', 'Bahan Baku Harian', 'weekly', TRUE),
('peralatan', 'Peralatan Mingguan', 'monthly', TRUE),
('besar_rutin', 'Stock Opname Besar Rutin', 'monthly', TRUE),
('besar_khusus', 'Stock Opname Besar Khusus', 'custom', TRUE);

-- ======================================
-- ITEM CATEGORY
-- ======================================
INSERT INTO item_category (id, name, created_at, updated_at)
VALUES
('8d5f469e-77a3-4ea6-bab2-15aa1f3feb6d', 'Bahan Baku', NOW(), NOW()),
('44193fe3-66d3-4d1c-afc6-f1e4171276a3', 'Peralatan', NOW(), NOW()),
('43583078-91e9-4450-a932-c869bc76f0d7', 'Kemasan', NOW(), NOW());

-- ======================================
-- ITEMS
-- ======================================

-- BAHAN BAKU KATEGORI
INSERT INTO item (id, unit_id, item_category_id, sku, name, description, created_at, updated_at) VALUES
('5e9514b8-6a2b-4c88-b868-942a9f07e6f6', 'cf9ceee0-85f9-48f6-9bea-ac82afb9ebfa', '8d5f469e-77a3-4ea6-bab2-15aa1f3feb6d', 'B-001', 'Susu Foyu 500gr', 'Deskripsi Susu Foyu 500gr', NOW(), NOW()),
('0eda542d-c8e3-4de4-bb71-02371f4aa4c2', '62ea29c4-b0fa-4a1d-b52f-323cdf141429', '8d5f469e-77a3-4ea6-bab2-15aa1f3feb6d', 'B-002', 'Madu Tava 1kg', 'Deskripsi Madu Tava 1kg', NOW(), NOW()),
('deed5909-7c2d-4fb2-8cc8-a5d229754910', '62ea29c4-b0fa-4a1d-b52f-323cdf141429', '8d5f469e-77a3-4ea6-bab2-15aa1f3feb6d', 'B-003', 'Jahe Merah', 'Deskripsi Jahe Merah', NOW(), NOW()),
('74e20747-4622-49d1-a3fe-68a8d01a47fd', '62ea29c4-b0fa-4a1d-b52f-323cdf141429', '8d5f469e-77a3-4ea6-bab2-15aa1f3feb6d', 'B-004', 'Gula Aren Cair', 'Deskripsi Gula Aren Cair', NOW(), NOW()),
('05407db2-541d-4b29-865d-47a166741d9d', 'cf9ceee0-85f9-48f6-9bea-ac82afb9ebfa', '8d5f469e-77a3-4ea6-bab2-15aa1f3feb6d', 'B-005', 'Wedang Uwuh', 'Deskripsi Wedang Uwuh', NOW(), NOW()),
('f24f133f-b69f-453a-8107-df1601ce4183', 'cf9ceee0-85f9-48f6-9bea-ac82afb9ebfa', '8d5f469e-77a3-4ea6-bab2-15aa1f3feb6d', 'B-006', 'Telur Bebek', 'Deskripsi Telur Bebek', NOW(), NOW()),
('f2f97846-dbc4-4ee5-b75d-a07a55e98b4d', 'cf9ceee0-85f9-48f6-9bea-ac82afb9ebfa', '8d5f469e-77a3-4ea6-bab2-15aa1f3feb6d', 'B-007', 'Susu Bubuk Fullcream', 'Deskripsi Susu Bubuk Fullcream', NOW(), NOW()),
('a58c438d-5598-47b4-808d-404c838c8838', 'cf9ceee0-85f9-48f6-9bea-ac82afb9ebfa', '8d5f469e-77a3-4ea6-bab2-15aa1f3feb6d', 'B-008', 'Kopi Bubuk Hitam', 'Deskripsi Kopi Bubuk Hitam', NOW(), NOW()),
('846a9532-e519-45e7-ae3b-0e3a9d666a23', 'cf9ceee0-85f9-48f6-9bea-ac82afb9ebfa', '8d5f469e-77a3-4ea6-bab2-15aa1f3feb6d', 'B-009', 'Kayu Manis', 'Deskripsi Kayu Manis', NOW(), NOW()),
('32751aef-b2a5-458f-9092-80e65a5dd2ca', 'cf9ceee0-85f9-48f6-9bea-ac82afb9ebfa', '8d5f469e-77a3-4ea6-bab2-15aa1f3feb6d', 'B-010', 'Cengkeh', 'Deskripsi Cengkeh', NOW(), NOW()),
('4960b212-c1a3-4141-ac88-58a232d96d59', 'cf9ceee0-85f9-48f6-9bea-ac82afb9ebfa', '8d5f469e-77a3-4ea6-bab2-15aa1f3feb6d', 'B-011', 'Serai', 'Deskripsi Serai', NOW(), NOW()),
('f6c10e92-0489-4125-b39e-cd57ad9913b0', 'cf9ceee0-85f9-48f6-9bea-ac82afb9ebfa', '8d5f469e-77a3-4ea6-bab2-15aa1f3feb6d', 'B-012', 'Kapulaga', 'Deskripsi Kapulaga', NOW(), NOW());

-- PERALATAN KATEGORI
INSERT INTO item (id, unit_id, item_category_id, sku, name, description, created_at, updated_at) VALUES
('db995ff4-d971-4ba8-a16e-a8f63f6961a2', 'cf9ceee0-85f9-48f6-9bea-ac82afb9ebfa', '44193fe3-66d3-4d1c-afc6-f1e4171276a3', 'A-001', 'Pisau Kecil', 'Peralatan Pisau Kecil', NOW(), NOW()),
('0f501625-931d-4bd9-8669-f3eb263cdcdb', 'cf9ceee0-85f9-48f6-9bea-ac82afb9ebfa', '44193fe3-66d3-4d1c-afc6-f1e4171276a3', 'A-002', 'Tissue', 'Peralatan Tissue', NOW(), NOW()),
('b6c8d431-90a5-47c6-b5f2-dbbef78edddc', 'cf9ceee0-85f9-48f6-9bea-ac82afb9ebfa', '44193fe3-66d3-4d1c-afc6-f1e4171276a3', 'A-003', 'Sim Card', 'Peralatan Sim Card', NOW(), NOW()),
('2e503c4a-981b-4e31-a86b-481cd38b659c', 'cf9ceee0-85f9-48f6-9bea-ac82afb9ebfa', '44193fe3-66d3-4d1c-afc6-f1e4171276a3', 'A-004', 'Lap', 'Peralatan Lap', NOW(), NOW()),
('775e979c-9805-40b0-9baf-612dcbdd6ef5', 'cf9ceee0-85f9-48f6-9bea-ac82afb9ebfa', '44193fe3-66d3-4d1c-afc6-f1e4171276a3', 'A-005', 'Cup Plastik 14 oz', 'Peralatan Cup Plastik 14 oz', NOW(), NOW());

-- KEMASAN KATEGORI
INSERT INTO item (id, unit_id, item_category_id, sku, name, description, created_at, updated_at) VALUES
('8f648e56-825e-4f3a-a982-6241147b6a88', 'cf9ceee0-85f9-48f6-9bea-ac82afb9ebfa', '43583078-91e9-4450-a932-c869bc76f0d7', 'K-001', 'Botol Plastik PET', 'Kemasan Botol Plastik PET', NOW(), NOW()),
('087091da-3c88-4e04-b1f9-b8c5dbdcb3ba', 'cf9ceee0-85f9-48f6-9bea-ac82afb9ebfa', '43583078-91e9-4450-a932-c869bc76f0d7', 'K-002', 'Cup Plastik + Lid Sealer', 'Kemasan Cup Plastik + Lid Sealer', NOW(), NOW()),
('c5f16d68-6354-4a67-97be-e5f2f56a9fbf', 'cf9ceee0-85f9-48f6-9bea-ac82afb9ebfa', '43583078-91e9-4450-a932-c869bc76f0d7', 'K-003', 'Cup Jumbo', 'Kemasan Cup Jumbo', NOW(), NOW()),
('2af8d8f2-09c6-48d4-a9e4-bde75b17ee3e', 'cf9ceee0-85f9-48f6-9bea-ac82afb9ebfa', '43583078-91e9-4450-a932-c869bc76f0d7', 'K-004', 'Cup Large', 'Kemasan Cup Large', NOW(), NOW()),
('f8a2ce3e-9aa7-428c-a396-5481e0a68658', 'cf9ceee0-85f9-48f6-9bea-ac82afb9ebfa', '43583078-91e9-4450-a932-c869bc76f0d7', 'K-005', 'Cup Small', 'Kemasan Cup Small', NOW(), NOW());

-- ======================================
-- ITEM REQUIRED TO STOCK OPNAME
-- ======================================

-- CATEGORY: BAHAN BAKU HARIAN
INSERT INTO item_required_so (id, item_id, so_category, item_category_id)
SELECT 
    uuid_generate_v4(),
    i.item_id,
    (SELECT id FROM master_stock_opname_category WHERE code = 'bahan_baku_harian'),
    i.item_category_id
FROM (VALUES
    ('5e9514b8-6a2b-4c88-b868-942a9f07e6f6'::uuid, '8d5f469e-77a3-4ea6-bab2-15aa1f3feb6d'::uuid),
    ('0eda542d-c8e3-4de4-bb71-02371f4aa4c2'::uuid, '8d5f469e-77a3-4ea6-bab2-15aa1f3feb6d'::uuid),
    ('deed5909-7c2d-4fb2-8cc8-a5d229754910'::uuid, '8d5f469e-77a3-4ea6-bab2-15aa1f3feb6d'::uuid)
) AS i(item_id, item_category_id);

-- CATEGORY: BAHAN BAKU MINGGUAN
INSERT INTO item_required_so (id, item_id, so_category, item_category_id)
SELECT 
    uuid_generate_v4(),
    i.item_id,
    (SELECT id FROM master_stock_opname_category WHERE code = 'bahan_baku_mingguan'),
    i.item_category_id
FROM (VALUES
    ('5e9514b8-6a2b-4c88-b868-942a9f07e6f6'::uuid, '8d5f469e-77a3-4ea6-bab2-15aa1f3feb6d'::uuid),
    ('0eda542d-c8e3-4de4-bb71-02371f4aa4c2'::uuid, '8d5f469e-77a3-4ea6-bab2-15aa1f3feb6d'::uuid),
    ('deed5909-7c2d-4fb2-8cc8-a5d229754910'::uuid, '8d5f469e-77a3-4ea6-bab2-15aa1f3feb6d'::uuid),
    ('74e20747-4622-49d1-a3fe-68a8d01a47fd'::uuid, '8d5f469e-77a3-4ea6-bab2-15aa1f3feb6d'::uuid),
    ('05407db2-541d-4b29-865d-47a166741d9d'::uuid, '8d5f469e-77a3-4ea6-bab2-15aa1f3feb6d'::uuid),
    ('f24f133f-b69f-453a-8107-df1601ce4183'::uuid, '8d5f469e-77a3-4ea6-bab2-15aa1f3feb6d'::uuid)
) AS i(item_id, item_category_id);

-- CATEGORY: PERALATAN
INSERT INTO item_required_so (id, item_id, so_category, item_category_id)
SELECT 
    uuid_generate_v4(),
    i.item_id,
    (SELECT id FROM master_stock_opname_category WHERE code = 'peralatan'),
    i.item_category_id
FROM (VALUES
    ('db995ff4-d971-4ba8-a16e-a8f63f6961a2'::uuid, '44193fe3-66d3-4d1c-afc6-f1e4171276a3'::uuid),
    ('0f501625-931d-4bd9-8669-f3eb263cdcdb'::uuid, '44193fe3-66d3-4d1c-afc6-f1e4171276a3'::uuid),
    ('b6c8d431-90a5-47c6-b5f2-dbbef78edddc'::uuid, '44193fe3-66d3-4d1c-afc6-f1e4171276a3'::uuid)
) AS i(item_id, item_category_id);

-- CATEGORY: BESAR RUTIN - Bahan Baku
INSERT INTO item_required_so (id, item_id, so_category, item_category_id)
SELECT 
    uuid_generate_v4(),
    i.item_id,
    (SELECT id FROM master_stock_opname_category WHERE code = 'besar_rutin'),
    i.item_category_id
FROM (VALUES
    ('74e20747-4622-49d1-a3fe-68a8d01a47fd'::uuid, '8d5f469e-77a3-4ea6-bab2-15aa1f3feb6d'::uuid),
    ('05407db2-541d-4b29-865d-47a166741d9d'::uuid, '8d5f469e-77a3-4ea6-bab2-15aa1f3feb6d'::uuid),
    ('f24f133f-b69f-453a-8107-df1601ce4183'::uuid, '8d5f469e-77a3-4ea6-bab2-15aa1f3feb6d'::uuid),
    ('f2f97846-dbc4-4ee5-b75d-a07a55e98b4d'::uuid, '8d5f469e-77a3-4ea6-bab2-15aa1f3feb6d'::uuid),
    ('a58c438d-5598-47b4-808d-404c838c8838'::uuid, '8d5f469e-77a3-4ea6-bab2-15aa1f3feb6d'::uuid)
) AS i(item_id, item_category_id);

-- CATEGORY: BESAR RUTIN - Peralatan
INSERT INTO item_required_so (id, item_id, so_category, item_category_id)
SELECT 
    uuid_generate_v4(),
    i.item_id,
    (SELECT id FROM master_stock_opname_category WHERE code = 'besar_rutin'),
    i.item_category_id
FROM (VALUES
    ('2e503c4a-981b-4e31-a86b-481cd38b659c'::uuid, '44193fe3-66d3-4d1c-afc6-f1e4171276a3'::uuid),
    ('775e979c-9805-40b0-9baf-612dcbdd6ef5'::uuid, '44193fe3-66d3-4d1c-afc6-f1e4171276a3'::uuid),
    ('0f501625-931d-4bd9-8669-f3eb263cdcdb'::uuid, '44193fe3-66d3-4d1c-afc6-f1e4171276a3'::uuid),
    ('b6c8d431-90a5-47c6-b5f2-dbbef78edddc'::uuid, '44193fe3-66d3-4d1c-afc6-f1e4171276a3'::uuid),
    ('db995ff4-d971-4ba8-a16e-a8f63f6961a2'::uuid, '44193fe3-66d3-4d1c-afc6-f1e4171276a3'::uuid)
) AS i(item_id, item_category_id);

-- CATEGORY: BESAR KHUSUS - Bahan Baku
INSERT INTO item_required_so (id, item_id, so_category, item_category_id)
SELECT 
    uuid_generate_v4(),
    i.item_id,
    (SELECT id FROM master_stock_opname_category WHERE code = 'besar_khusus'),
    i.item_category_id
FROM (VALUES
    ('846a9532-e519-45e7-ae3b-0e3a9d666a23'::uuid, '8d5f469e-77a3-4ea6-bab2-15aa1f3feb6d'::uuid),
    ('32751aef-b2a5-458f-9092-80e65a5dd2ca'::uuid, '8d5f469e-77a3-4ea6-bab2-15aa1f3feb6d'::uuid),
    ('4960b212-c1a3-4141-ac88-58a232d96d59'::uuid, '8d5f469e-77a3-4ea6-bab2-15aa1f3feb6d'::uuid),
    ('f6c10e92-0489-4125-b39e-cd57ad9913b0'::uuid, '8d5f469e-77a3-4ea6-bab2-15aa1f3feb6d'::uuid),
    ('5e9514b8-6a2b-4c88-b868-942a9f07e6f6'::uuid, '8d5f469e-77a3-4ea6-bab2-15aa1f3feb6d'::uuid)
) AS i(item_id, item_category_id);

-- CATEGORY: BESAR KHUSUS - Peralatan
INSERT INTO item_required_so (id, item_id, so_category, item_category_id)
SELECT 
    uuid_generate_v4(),
    i.item_id,
    (SELECT id FROM master_stock_opname_category WHERE code = 'besar_khusus'),
    i.item_category_id
FROM (VALUES
    ('0f501625-931d-4bd9-8669-f3eb263cdcdb'::uuid, '44193fe3-66d3-4d1c-afc6-f1e4171276a3'::uuid),
    ('b6c8d431-90a5-47c6-b5f2-dbbef78edddc'::uuid, '44193fe3-66d3-4d1c-afc6-f1e4171276a3'::uuid),
    ('2e503c4a-981b-4e31-a86b-481cd38b659c'::uuid, '44193fe3-66d3-4d1c-afc6-f1e4171276a3'::uuid),
    ('775e979c-9805-40b0-9baf-612dcbdd6ef5'::uuid, '44193fe3-66d3-4d1c-afc6-f1e4171276a3'::uuid),
    ('db995ff4-d971-4ba8-a16e-a8f63f6961a2'::uuid, '44193fe3-66d3-4d1c-afc6-f1e4171276a3'::uuid)
) AS i(item_id, item_category_id);