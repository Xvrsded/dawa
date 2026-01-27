-- =========================================================
-- DAWA 1.0 Database Schema (PostgreSQL)
-- =========================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- =========================
-- AUTHENTICATION & AUTHORIZATION
-- =========================

CREATE TABLE role (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(100) NOT NULL UNIQUE,
    level INT NOT NULL,                   
    created_at TIMESTAMP DEFAULT NOW(),
    archived BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE permission (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(100) UNIQUE NOT NULL,     -- contoh: view_users, create_user, delete_user
    description TEXT,
    created_at TIMESTAMP DEFAULT NOW(),
    archived BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE role_permission (
    role_id UUID REFERENCES role(id) ON DELETE CASCADE,
    permission_id UUID REFERENCES permission(id) ON DELETE CASCADE,
    is_active BOOLEAN DEFAULT TRUE,
    PRIMARY KEY (role_id, permission_id)
);

CREATE TABLE "user" (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    role_id UUID NULL REFERENCES role(id),
    username VARCHAR(100) NOT NULL,
    full_name VARCHAR(150),
    email VARCHAR(150),
    phone VARCHAR(50),
    password TEXT NOT NULL,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT NOW(),
    archived BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMP DEFAULT NOW()
);

-- =========================
-- MASTER DATA
-- =========================

CREATE TABLE supplier (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(150) NOT NULL,
    phone VARCHAR(50),
    email VARCHAR(150),
    address TEXT,
    created_at TIMESTAMP DEFAULT NOW(),
    archived BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE warehouse (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(150) NOT NULL,
    address TEXT,
    created_at TIMESTAMP DEFAULT NOW(),
    archived BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE customer (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    full_name VARCHAR(150) NOT NULL,
    wa_number VARCHAR(50),
    created_at TIMESTAMP DEFAULT NOW(),
    archived BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE technician (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NULL REFERENCES "user"(id),
    full_name VARCHAR(150) NOT NULL,
    wa_number VARCHAR(50),
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT NOW(),
    archived BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE field_technician (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    full_name VARCHAR(150) NOT NULL,
    wa_number VARCHAR(50),
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT NOW(),
    archived BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE outlet (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    technician_pic_id UUID NULL REFERENCES field_technician(id),
    code VARCHAR(50),
    name VARCHAR(150),
    address TEXT,
    phone VARCHAR(50),
    mess_adress TEXT,
    latitude DECIMAL(10, 8),        -- Koordinat latitude outlet
    longitude DECIMAL(11, 8),       -- Koordinat longitude outlet
    schedule_in TIME,                      -- Jadwal masuk
    schedule_out TIME,                     -- Jadwal pulang
    gps_tolerance_meters INT DEFAULT 250, -- Batas toleransi jarak GPS (dalam meter)
    created_at TIMESTAMP DEFAULT NOW(),
    archived BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE outlet_owner (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    outlet_id UUID NULL REFERENCES outlet(id),
    owner_name VARCHAR(150),
    wa_number VARCHAR(50),
    created_at TIMESTAMP DEFAULT NOW(),
    archived BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE menu_category (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(150) NOT NULL,
    created_at TIMESTAMP DEFAULT NOW(),
    archived BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE item_category (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(150) NOT NULL,
    created_at TIMESTAMP DEFAULT NOW(),
    archived BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE unit (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    code VARCHAR(50),
    name VARCHAR(100) NOT NULL,
    description TEXT,
    created_at TIMESTAMP DEFAULT NOW(),
    archived BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE item (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    unit_id UUID NULL REFERENCES unit(id),
    item_category_id UUID NULL REFERENCES item_category(id),
    sku VARCHAR(100),
    name VARCHAR(150),
    description TEXT,
    image TEXT,
    created_at TIMESTAMP DEFAULT NOW(),
    archived BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE menu (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    unit_id UUID NULL REFERENCES unit(id),
    menu_category_id UUID NULL REFERENCES menu_category(id),
    name VARCHAR(150),
    description TEXT,
    image TEXT,
    created_at TIMESTAMP DEFAULT NOW(),
    archived BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE outlet_keeper (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    outlet_id UUID NULL REFERENCES outlet(id),
    user_id UUID NULL REFERENCES "user"(id),
    full_name VARCHAR(150),
    wa_number VARCHAR(50),
    created_at TIMESTAMP DEFAULT NOW(),
    archived BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE maintenance_priority (
    id UUID PRIMARY KEY,
    code VARCHAR(20) NOT NULL CHECK (code IN ('RINGAN', 'SEDANG', 'TINGGI')),
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    archived BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE maintenance_asset (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(100) NOT NULL,
    maintenance_priority_id UUID NULL REFERENCES maintenance_priority(id),
    created_at TIMESTAMP DEFAULT NOW(),
    archived BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE setting (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),

    key VARCHAR(100) NOT NULL UNIQUE,   -- contoh: MAINTENANCE_AUTO_ASSIGN
    value TEXT NOT NULL,                -- nilai mentah (string / json)
    type VARCHAR(20) NOT NULL
        CHECK (type IN ('STRING', 'BOOLEAN', 'NUMBER', 'JSON')),

    description TEXT,

    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    archived BOOLEAN NOT NULL DEFAULT FALSE
);

-- =========================
-- PAYMENT METHOD (MASTER)
-- =========================

CREATE TABLE payment_method_category (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),

    code VARCHAR(30) NOT NULL UNIQUE,     -- UPPERCASE
    name VARCHAR(100) NOT NULL,          
    description TEXT,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    archived BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE payment_method (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),

    code VARCHAR(50) NOT NULL UNIQUE,     -- UPPERCASE
    name VARCHAR(100) NOT NULL,

    category_id UUID NOT NULL
        REFERENCES payment_method_category(id),

    provider VARCHAR(100) NULL,           -- Xendit, Midtrans, GoFood
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    archived BOOLEAN NOT NULL DEFAULT FALSE
);

-- =========================
-- ADMIN
-- =========================

CREATE TABLE management_admin (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NULL REFERENCES "user"(id),
    full_name VARCHAR(150),
    wa_number VARCHAR(50),
    created_at TIMESTAMP DEFAULT NOW(),
    archived BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE warehouse_admin (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NULL REFERENCES "user"(id),
    warehouse_id UUID NULL REFERENCES warehouse(id),
    full_name VARCHAR(150),
    wa_number VARCHAR(50),
    created_at TIMESTAMP DEFAULT NOW(),
    archived BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMP DEFAULT NOW()
);

 CREATE TABLE dawa_le_kring_admin (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    phone_number VARCHAR(20) NOT NULL UNIQUE,    -- nomor WA
    name VARCHAR(100),                           -- nama / keterangan pemilik nomor
    is_active BOOLEAN DEFAULT TRUE,              -- status akses
    created_at TIMESTAMP DEFAULT NOW(),
    archived BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMP DEFAULT NOW()
  );

-- =========================
-- MARKETING & CAMPAIGN
-- =========================

CREATE TABLE campaign (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(150),
    message_template TEXT,
    created_at TIMESTAMP DEFAULT NOW(),
    archived BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMP DEFAULT NOW()
);

-- =========================
-- OPERATION
-- =========================

CREATE TABLE cash_ledger_category (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(150),
    type VARCHAR(50),
    created_at TIMESTAMP DEFAULT NOW(),
    archived BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE cash_ledger (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    report_number VARCHAR(100),
    outlet_id UUID NULL REFERENCES outlet(id),
    cash_ledger_category_id UUID,
    amount NUMERIC(20),
    description TEXT,
    file_attachment TEXT,
    source_type TEXT,
    created_at TIMESTAMP DEFAULT NOW(),
    archived BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE expense (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    description TEXT,
    amount NUMERIC(20),
    incurred_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT NOW(),
    archived BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMP DEFAULT NOW()
);

-- CREATE TABLE expense_category (
--     id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
--     expense_id UUID NULL REFERENCES expense(id),
--     name VARCHAR(150),
--     created_at TIMESTAMP DEFAULT NOW(),
--archived BOOLEAN NOT NULL DEFAULT FALSE,
--     updated_at TIMESTAMP DEFAULT NOW()
-- );

CREATE TABLE outlet_purchase (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    outlet_id UUID NULL REFERENCES outlet(id),
    purchase_date DATE,
    total_amount NUMERIC(20),
    note TEXT,
    created_at TIMESTAMP DEFAULT NOW(),
    archived BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE outlet_purchase_item (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    outlet_purchase_id UUID NULL REFERENCES outlet_purchase(id),
    unit_id UUID NULL REFERENCES unit(id),
    item_name VARCHAR(150),
    qty NUMERIC(10),
    unit_price NUMERIC(20),
    total_price NUMERIC(20),
    created_at TIMESTAMP DEFAULT NOW(),
    archived BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE profit_loss_report (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    outlet_id UUID NULL REFERENCES outlet(id),
    report_month INT,
    report_year INT,
    total_revenue NUMERIC(20),
    total_expense NUMERIC(20),
    gross_profit NUMERIC(20),
    net_profit NUMERIC(20),
    generated_excel_url TEXT,
    created_at TIMESTAMP DEFAULT NOW(),
    archived BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE profit_loss_variable (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    profit_loss_report_id UUID NULL REFERENCES profit_loss_report(id),
    variable_name VARCHAR(150),
    variable_type VARCHAR(100),
    amount NUMERIC(20),
    created_at TIMESTAMP DEFAULT NOW(),
    archived BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE menu_promo (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(150) NOT NULL,           -- nama promo, contoh: "Paket Hemat 1"
    description TEXT,
    image TEXT,
    is_active BOOLEAN DEFAULT TRUE,
    is_promo BOOLEAN DEFAULT FALSE,       -- TRUE jika paket sedang promo
    promo_start_date DATE NULL,           -- tanggal mulai promo
    promo_end_date DATE NULL,             -- tanggal akhir promo
    created_at TIMESTAMP DEFAULT NOW(),
    archived BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE menu_promo_item (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    menu_promo_id UUID REFERENCES menu_promo(id) ON DELETE CASCADE,
    menu_id UUID REFERENCES menu(id) ON DELETE CASCADE,
    qty NUMERIC(10) DEFAULT 1,
    used_qty NUMERIC(10) DEFAULT 0,
    promo_price NUMERIC(20) NULL,       -- harga promo
    is_active BOOLEAN DEFAULT TRUE,
    note TEXT,
    expired_at TIMESTAMP DEFAULT NULL,
    created_at TIMESTAMP DEFAULT NOW(),
    archived BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE menu_promo_menu_usage (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),

    menu_id UUID NOT NULL REFERENCES menu(id) ON DELETE CASCADE,
    menu_promo_id UUID NOT NULL REFERENCES menu_promo(id) ON DELETE CASCADE,

    promo_start_date DATE NOT NULL,   -- periode mulai promo
    promo_end_date DATE NOT NULL,     -- periode akhir promo
    
    is_active BOOLEAN DEFAULT TRUE,   
    created_at TIMESTAMP DEFAULT NOW(),
    archived BOOLEAN NOT NULL DEFAULT FALSE
    );

-- =========================
-- RECIPE MANAGEMENT
-- =========================

CREATE TABLE recipe (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    menu_id UUID NULL REFERENCES menu(id),
    name VARCHAR(150),
    total_cost NUMERIC(20),   -- > jumlah kolom cost_basic_per_qty pada recipe_item
    selling_price NUMERIC(20),   -- > Harga Jual
    head_cost NUMERIC(20),  -- > total_cost x 10%
    modal_plus_head NUMERIC(20),   -- > total_cost + head_cost
    hpp_percent NUMERIC(5,2),   -- > modal_head_cost : selling_price
    created_at TIMESTAMP DEFAULT NOW(),
    archived BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMP DEFAULT NOW()
);


CREATE TABLE recipe_item (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    recipe_id UUID REFERENCES recipe(id),
    item_id UUID REFERENCES item(id),
  
    item_type VARCHAR(30) NOT NULL DEFAULT 'RAW_MATERIAL'
        CHECK (item_type IN ('RAW_MATERIAL', 'PACKAGING')),

    -- apakah item opsional
    is_optional BOOLEAN NOT NULL DEFAULT FALSE,

    -- dependency ke item parent jika optional
    parent_item_id UUID NULL
        REFERENCES recipe_item(id),

    -- part dasar
    unit_basic_id UUID REFERENCES unit(id),
    qty_basic NUMERIC(10,2) NOT NULL,
    cost_basic_per_qty NUMERIC(20),       

    -- part konversi     
    unit_convert UUID REFERENCES unit(id),
    qty_convert NUMERIC(10,3),
    cost_per_qty_convert NUMERIC(20), 

    note TEXT,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    archived BOOLEAN NOT NULL DEFAULT FALSE
);


CREATE TABLE recipe_item_category (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    item_category_id UUID NOT NULL REFERENCES item_category(id) ON DELETE CASCADE,
    allow_for_recipe BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT NOW(),
    archived BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMP DEFAULT NOW()
);

-- =========================
-- TRANSACTION & SALES
-- =========================

CREATE TABLE transaction (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),

    outlet_id UUID NULL REFERENCES outlet(id),
    customer_id UUID NULL REFERENCES customer(id),
    order_number VARCHAR(100),
    total_amount NUMERIC(20),
    total_cost NUMERIC(20),
    discount_amount NUMERIC(20),
    paid_amount NUMERIC(20),
    change_amount NUMERIC(20),

    -- payment
    payment_method_id UUID
        REFERENCES payment_method(id),

    reciept_url TEXT,
    note TEXT,

    status VARCHAR(20) NOT NULL DEFAULT 'draft'
        CHECK (status IN ('draft', 'success', 'failed', 'cancelled')),

    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    archived BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE transaction_item (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    transaction_id UUID NOT NULL
        REFERENCES transaction(id)
        ON DELETE CASCADE,

    menu_id UUID NULL REFERENCES menu(id),

    order_type VARCHAR(20) NOT NULL DEFAULT 'DINE_IN'
        CHECK (order_type IN ('DINE_IN', 'TAKE_AWAY')),

    item_type VARCHAR(20) NOT NULL DEFAULT 'NORMAL'
        CHECK (item_type IN ('NORMAL', 'PROMO')),

    qty NUMERIC(20) NOT NULL,
    unit_price NUMERIC(20),
    discount NUMERIC(20),
    unit_cost NUMERIC(20),
    line_total NUMERIC(20),
    note TEXT,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    archived BOOLEAN NOT NULL DEFAULT FALSE
);

-- =========================
-- INVENTORY
-- =========================

CREATE TABLE warehouse_item (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    warehouse_id UUID NULL REFERENCES warehouse(id),
    item_id UUID NULL REFERENCES item(id),
    base_cost NUMERIC(20),
    transfer_price NUMERIC(20),
    markup_percent NUMERIC(5,2),
    created_at TIMESTAMP DEFAULT NOW(),
    archived BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMP DEFAULT NOW()
);  

CREATE TABLE goods_receipt (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    warehouse_id UUID NULL REFERENCES warehouse(id),
    supplier_id UUID NULL REFERENCES supplier(id),
    invoice_number VARCHAR(100),
    received_at TIMESTAMP,
    status VARCHAR(50),
    note TEXT,
    created_at TIMESTAMP DEFAULT NOW(),
    archived BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE goods_receipt_item (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    goods_receipt_id UUID NULL REFERENCES goods_receipt(id),
    item_id UUID NULL REFERENCES item(id),
    qty NUMERIC(20),
    unit_cost NUMERIC(20),
    batch_number VARCHAR(100),
    created_at TIMESTAMP DEFAULT NOW(),
    archived BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE goods_issue (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    warehouse_id UUID NULL REFERENCES warehouse(id),
    outlet_id UUID NULL REFERENCES outlet(id),
    status VARCHAR(50),
    note TEXT,
    issued_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT NOW(),
    archived BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE goods_issue_item (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    goods_issue_id UUID NULL REFERENCES goods_issue(id),
    item_id UUID NULL REFERENCES item(id),
    qty_issued NUMERIC(20),
    unit_cost NUMERIC(20),
    batch_number VARCHAR(100),
    created_at TIMESTAMP DEFAULT NOW(),
    archived BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE warehouse_stock (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    warehouse_id UUID NULL REFERENCES warehouse(id),
    item_id UUID NULL REFERENCES item(id),
    qty NUMERIC(20),
    created_at TIMESTAMP DEFAULT NOW(),
    archived BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMP DEFAULT NOW(),
    UNIQUE (warehouse_id, item_id)
);

CREATE TABLE item_warehouse_safety_stock (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    item_id UUID NOT NULL REFERENCES item(id) ON DELETE CASCADE,
    warehouse_id UUID NOT NULL REFERENCES warehouse(id) ON DELETE CASCADE,
    safety_stock NUMERIC(14,2) NOT NULL DEFAULT 0,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    UNIQUE (item_id, warehouse_id)
);

CREATE TABLE outlet_stock (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    outlet_id UUID NULL REFERENCES outlet(id),
    item_id UUID NULL REFERENCES item(id),
    qty NUMERIC(20),
    created_at TIMESTAMP DEFAULT NOW(),
    archived BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMP DEFAULT NOW(),
    UNIQUE (outlet_id, item_id)
);

CREATE TABLE item_outlet_safety_stock (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    item_id UUID NOT NULL REFERENCES item(id) ON DELETE CASCADE,
    outlet_id UUID NOT NULL REFERENCES outlet(id) ON DELETE CASCADE,
    safety_stock NUMERIC(14,2) NOT NULL DEFAULT 0,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    UNIQUE (item_id, outlet_id)
);

CREATE TABLE stock_batch (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    warehouse_id UUID NULL REFERENCES warehouse(id),
    item_id UUID NULL REFERENCES item(id),
    batch_number VARCHAR(100),
    received_at TIMESTAMP,
    qty_remaining NUMERIC(20),
    unit_cost NUMERIC(20),
    created_at TIMESTAMP DEFAULT NOW(),
    archived BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMP DEFAULT NOW()
);

-- =========================
-- MASTER SETTING STOCK OPNAME OUTLET
-- =========================

CREATE TABLE master_stock_opname_category (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    
    code VARCHAR(50) NOT NULL,
    name VARCHAR(150) NOT NULL,
    description TEXT,
    
    -- Pengaturan frekuensi default
    default_frequency VARCHAR(50) NOT NULL 
        CHECK (default_frequency IN ('daily', 'weekly', 'monthly', 'custom')),
    
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    
    created_at TIMESTAMP DEFAULT NOW(),
    archived BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMP DEFAULT NOW(),
    
    -- Unique constraints
    UNIQUE(code, name, default_frequency)
);

CREATE TABLE stock_opname_tolerance_setting (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tolerance_days INTEGER NOT NULL DEFAULT 0, -- allow late SO x days
    note TEXT,
    created_at TIMESTAMP DEFAULT NOW(),
    archived BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE stock_opname_date (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),

    so_category UUID NOT NULL REFERENCES master_stock_opname_category(id) ON DELETE CASCADE,
	
    schedule_type VARCHAR(50) NOT NULL
        CHECK (
            schedule_type IN ('harian', 'tanggal','akhir_bulan')
        ),

    day_of_week VARCHAR(15)
        CHECK (
            day_of_week IN (
                'Senin','Selasa','Rabu','Kamis',
                'Jumat','Sabtu','Minggu'
            )
        ),

    day_of_month INTEGER CHECK (day_of_month BETWEEN 1 AND 31),

    end_of_month_day INTEGER CHECK (end_of_month_day IN (28, 29, 30, 31)),

    is_active BOOLEAN DEFAULT TRUE, -- Flag aktif/nonaktif

    created_at TIMESTAMP DEFAULT NOW(),
    archived BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE stock_opname_schedule_setting (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),

    so_category UUID NOT NULL REFERENCES master_stock_opname_category(id) ON DELETE CASCADE,

    active_schedule_type VARCHAR(50) NOT NULL
        CHECK (
            active_schedule_type IN (
                'harian',
                'tanggal',
                'akhir_bulan'
            )
        ),

    created_at TIMESTAMP DEFAULT NOW(),
    archived BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMP DEFAULT NOW(),

    UNIQUE (so_category)
);

-- =========================
-- ITEM REQUIRED STOCK OPNAME
-- =========================

CREATE TABLE item_required_so (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),

    item_id UUID NOT NULL REFERENCES item(id),  -- relasi ke master item

    -- kategori item untuk SO
    so_category UUID NOT NULL REFERENCES master_stock_opname_category(id) ON DELETE CASCADE,

    item_category_id UUID NOT NULL REFERENCES item_category(id) ON DELETE CASCADE,

    created_at TIMESTAMP DEFAULT NOW(),
    archived BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMP DEFAULT NOW(),

    UNIQUE (so_category, item_id, item_category_id)
);

CREATE TABLE category_item_required_so (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    item_category_id UUID NOT NULL REFERENCES item_category(id) ON DELETE CASCADE,
    name VARCHAR(150) NOT NULL,
    created_at TIMESTAMP DEFAULT NOW(),
    archived BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMP DEFAULT NOW()
);

-- =========================
-- SAVE STOCK OPNAME OUTLET
-- =========================

CREATE TABLE stock_opname_session (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),

    -- tanggal stock opname dilakukan
    opname_date DATE NOT NULL,

    -- kategori stock opname untuk sesi ini
    so_category UUID NOT NULL REFERENCES master_stock_opname_category(id) ON DELETE CASCADE,

    -- opsional, jadwal default yang memicu SO ini
    stock_opname_date_id UUID NULL REFERENCES stock_opname_date(id),

    note TEXT,

    created_at TIMESTAMP DEFAULT NOW(),
    archived BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE stock_opname_special_category (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    code VARCHAR(50) NOT NULL UNIQUE, 
    name VARCHAR(150) NOT NULL,
    description TEXT,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,

    archived BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE stock_opname (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    report_number VARCHAR(100),
    stock_opname_session_id UUID REFERENCES stock_opname_session(id),

    warehouse_id UUID NULL REFERENCES warehouse(id),
    outlet_id UUID NULL REFERENCES outlet(id),
    user_id UUID NULL REFERENCES "user"(id),
    outlet_keeper_id UUID  NULL REFERENCES outlet_keeper(id),
    warehouse_admin_id UUID  NULL REFERENCES warehouse_admin(id),

    so_category UUID NOT NULL REFERENCES master_stock_opname_category(id) ON DELETE CASCADE,
   
    status VARCHAR(20) NOT NULL DEFAULT 'draft'
         CHECK (status IN ('draft', 'success', 'failed')), 

    special_category_id UUID NULL REFERENCES stock_opname_special_category(id),

    note TEXT,
    created_at TIMESTAMP DEFAULT NOW(),
    archived BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE stock_opname_item (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    stock_opname_id UUID NULL REFERENCES stock_opname(id),
    item_id UUID NULL REFERENCES item(id),
    unit_id UUID NULL REFERENCES unit(id),
    qty NUMERIC(20),
    damaged NUMERIC(20),
    description TEXT,
    created_at TIMESTAMP DEFAULT NOW(),
    archived BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMP DEFAULT NOW()
);

-- =========================
-- STOCK OPNAME WAREHOUSE
-- =========================

CREATE TABLE stock_opname_warehouse (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    report_number VARCHAR(100),
    warehouse_id UUID NULL REFERENCES warehouse(id),
    user_id UUID NULL REFERENCES "user"(id),
    so_number VARCHAR(100),
    warehouse_admin_id UUID  NULL REFERENCES warehouse_admin(id),
    period DATE NOT NULL, 
    note TEXT,
    created_at TIMESTAMP DEFAULT NOW(),
    archived BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE stock_opname_warehouse_item (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    stock_opname_warehouse_id UUID NULL REFERENCES stock_opname_warehouse(id),
    warehouse_item_id UUID NULL REFERENCES warehouse_item(id),
    qty NUMERIC(20),
    damaged NUMERIC(20),
    created_at TIMESTAMP DEFAULT NOW(),
    archived BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE stock_audit (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    warehouse_id UUID NULL REFERENCES warehouse(id),
    item_id UUID NULL REFERENCES item(id),
    outlet_id UUID NULL REFERENCES outlet(id),
    delta NUMERIC(20),
    reason TEXT,
    created_at TIMESTAMP DEFAULT NOW(),
    archived BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE stock_monthly_summary (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    
    outlet_id UUID NOT NULL REFERENCES outlet(id),
    item_id UUID NOT NULL REFERENCES item(id),
                   
    year INT NOT NULL,
    month INT NOT NULL,

    opening_stock DECIMAL(20,2) DEFAULT 0,   -- stok awal bulan
    goods_in DECIMAL(20,2) DEFAULT 0,        -- barang masuk (pengiriman)
    goods_out DECIMAL(20,2) DEFAULT 0,       -- barang keluar (penjualan menu / waste)
    closing_stock DECIMAL(20,2) DEFAULT 0,   -- stok akhir bulan dari opname

    usage_amount DECIMAL(20,2) GENERATED ALWAYS AS 
        (opening_stock + goods_in - closing_stock) STORED,

    note TEXT,
    created_at TIMESTAMP DEFAULT NOW(),
    archived BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMP DEFAULT NOW(),

    UNIQUE(outlet_id, item_id, year, month) -- 1 record per item per outlet per bulan
);

CREATE TABLE stock_summary (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    item_id UUID REFERENCES item(id),
    warehouse_id UUID REFERENCES warehouse(id),
    start_date DATE NOT NULL,      -- awal periode rekap
    end_date DATE NOT NULL,        -- akhir periode rekap
    opening_stock DECIMAL(14,2) DEFAULT 0,  -- stok awal
    goods_in DECIMAL(14,2) DEFAULT 0,       -- total barang masuk dalam periode
    goods_out DECIMAL(14,2) DEFAULT 0,      -- total barang keluar dalam periode
    closing_stock DECIMAL(14,2) DEFAULT 0,  -- stok akhir = stok awal + masuk - keluar
    safety_stock DECIMAL(14,2) DEFAULT 0,   -- stok aman dari tabel stock
    reorder BOOLEAN DEFAULT FALSE,          -- apakah perlu reorder
    created_at TIMESTAMP DEFAULT NOW(),
    archived BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE transfer_request (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    from_warehouse_id UUID NULL REFERENCES warehouse(id),
    to_outlet_id UUID NULL REFERENCES outlet(id),
    created_by UUID,
    status VARCHAR(50),
    note TEXT,
    created_at TIMESTAMP DEFAULT NOW(),
    archived BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE transfer_request_item (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    transfer_request_id UUID NULL REFERENCES transfer_request(id),
    item_id UUID NULL REFERENCES item(id),
    qty NUMERIC(20),
    created_at TIMESTAMP DEFAULT NOW(),
    archived BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE warehouse_transfer (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),

    transfer_code VARCHAR(50) UNIQUE NOT NULL,

    warehouse_from_id UUID NOT NULL REFERENCES warehouse(id),
    warehouse_to_id   UUID NOT NULL REFERENCES warehouse(id),

    delivery_note_file TEXT NOT NULL,

    transfer_date TIMESTAMP NOT NULL DEFAULT NOW(),

    status VARCHAR(20) NOT NULL DEFAULT 'draft'
        CHECK (status IN (
            'draft',
            'sent',
            'received',
            'cancelled'
        )),

    notes TEXT,

    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP NOT NULL DEFAULT NOW(),

    CHECK (warehouse_from_id <> warehouse_to_id)
);

CREATE TABLE warehouse_transfer_item (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),

    warehouse_transfer_id UUID NOT NULL
        REFERENCES warehouse_transfer(id)
        ON DELETE CASCADE,

    warehouse_item_id UUID NOT NULL
        REFERENCES warehouse_item(id),

    qty NUMERIC(12,2) NOT NULL CHECK (qty > 0),
    notes TEXT,
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

-- =========================
-- MAINTENANCE
-- =========================

CREATE TABLE maintenance_job (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    outlet_id UUID NULL REFERENCES outlet(id),
    code VARCHAR(100),
    requested_at TIMESTAMP,
    title VARCHAR(150),
    description TEXT,
    priority VARCHAR(50),
    status VARCHAR(50),
    assigned_at TIMESTAMP,
    completed_at TIMESTAMP,
    resolution_note TEXT,
    service_cost NUMERIC(20) DEFAULT 0,
    warehouse_asset_cost NUMERIC(20) DEFAULT 0,
    transport_cost NUMERIC(20) DEFAULT 0,     
    maintenance_item_cost NUMERIC(20) DEFAULT 0,       
    total_cost NUMERIC(20) DEFAULT 0,
    rejection_reason TEXT,
    updated_by UUID NULL REFERENCES technician(id),
    created_at TIMESTAMP DEFAULT NOW(),
    archived BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE maintenance_job_asset (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    maintenance_job_id UUID NOT NULL REFERENCES maintenance_job(id),
    maintenance_asset_id UUID NOT NULL REFERENCES maintenance_asset(id),
    note TEXT,
    created_at TIMESTAMP DEFAULT NOW(),
    archived BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE maintenance_job_photo (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    maintenance_job_id UUID NOT NULL REFERENCES maintenance_job(id),
    file_path TEXT NOT NULL,           -- Path ke file gambar di server
    description TEXT,         -- Optional, deskripsi gambar
    created_at TIMESTAMP DEFAULT NOW(),
    archived BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE maintenance_job_receipt (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    maintenance_job_id UUID NOT NULL REFERENCES maintenance_job(id),
    file_path TEXT NOT NULL,      -- path/URL gambar bon
    description TEXT,             -- Optional: catatan bon
    created_at TIMESTAMP DEFAULT NOW(),
    archived BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE maintenance_job_item (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    maintenance_job_id UUID NULL REFERENCES maintenance_job(id),
    name VARCHAR(150),
    qty NUMERIC(20),
    description TEXT,
    cost NUMERIC(20),
    total_cost NUMERIC(20),
    created_at TIMESTAMP DEFAULT NOW(),
    archived BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE maintenance_job_technician (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    maintenance_job_id UUID NULL REFERENCES maintenance_job(id),
    technician_id UUID NULL REFERENCES field_technician(id),
    created_at TIMESTAMP DEFAULT NOW(),
    archived BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMP DEFAULT NOW()
);


-- =========================
-- MAINTENANCE OPERATIONAL
-- =========================

CREATE TABLE maintenance_operational_bank_accounts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),

    bank_name VARCHAR(100) NOT NULL,          -- BCA, Mandiri, BRI, dll
    account_number VARCHAR(50) NOT NULL,      -- nomor rekening
    account_name VARCHAR(150) NOT NULL,       -- nama pemilik rekening

    created_at TIMESTAMP NOT NULL DEFAULT now(),
    updated_at TIMESTAMP NOT NULL DEFAULT now(),
    archived BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE maintenance_operational_topups (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),

    requested_by UUID NULL REFERENCES technician(id),  -- teknisi
    approved_by  UUID NULL REFERENCES management_admin(id),            -- finance / admin
    bank_account_id UUID NULL
        REFERENCES maintenance_operational_bank_accounts(id),

    amount NUMERIC(15,2) NOT NULL CHECK (amount > 0),
    description TEXT,

    status VARCHAR(20) NOT NULL DEFAULT 'requested'
        CHECK (status IN ('requested', 'approved', 'rejected', 'cancelled')),

    approval_proof TEXT,          -- bukti transfer / pembayaran

    requested_at TIMESTAMP NOT NULL DEFAULT now(),
    approved_at  TIMESTAMP,

    created_at TIMESTAMP NOT NULL DEFAULT now(),
    updated_at TIMESTAMP NOT NULL DEFAULT now(),

    -- bukti WAJIB jika approved
    CHECK (
        status <> 'approved'
        OR approval_proof IS NOT NULL
    )
);

CREATE TABLE maintenance_operational_balance_mutations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),

    technician_id UUID NULL REFERENCES technician(id),

    topup_id UUID
        REFERENCES maintenance_operational_topups(id)
        ON DELETE SET NULL,

    amount NUMERIC(15,2) NOT NULL CHECK (amount > 0),

    mutation_type VARCHAR(10) NOT NULL
        CHECK (mutation_type IN ('credit', 'debit')),

    description TEXT,

    created_at TIMESTAMP NOT NULL DEFAULT now(),

    -- aturan relasi credit & debit
    CHECK (
        (mutation_type = 'credit' AND topup_id IS NOT NULL)
        OR
        (mutation_type = 'debit' AND topup_id IS NULL)
    )
);

CREATE TABLE maintenance_operational_balances (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    technician_id UUID NULL REFERENCES technician(id),

    balance NUMERIC(15,2) NOT NULL DEFAULT 0,
    updated_at TIMESTAMP NOT NULL DEFAULT now()
);

-- =========================
-- ATTENDANCE
-- =========================


CREATE TABLE outlet_attendance (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),

    outlet_id UUID NOT NULL REFERENCES outlet(id),
    outlet_keeper_id UUID NOT NULL REFERENCES outlet_keeper(id),
    user_id UUID NULL REFERENCES "user"(id),

    -- ABSEN MASUK
    check_in_time TIMESTAMP,
    check_in_photo TEXT,                  -- Foto absen masuk (URL)
    check_in_latitude DECIMAL(10, 8),     -- Lokasi masuk lat
    check_in_longitude DECIMAL(11, 8),    -- Lokasi masuk long

    -- ABSEN PULANG
    check_out_time TIMESTAMP,
    check_out_photo TEXT,                 -- Foto absen pulang (URL)
    check_out_latitude DECIMAL(10, 8),    -- Lokasi pulang lat
    check_out_longitude DECIMAL(11, 8),   -- Lokasi pulang long

    -- STATUS
    status VARCHAR(20),  -- present, late, outside_area, absent
    note TEXT,

    created_at TIMESTAMP DEFAULT NOW(),
    archived BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMP DEFAULT NOW()
);

-- =========================
--  WAREHOUSE SALE
-- =========================

CREATE TABLE warehouse_sale (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    order_number VARCHAR(100),
    warehouse_id UUID NOT NULL REFERENCES warehouse(id),
    outlet_id UUID NOT NULL REFERENCES outlet(id),
    sale_date TIMESTAMP DEFAULT NOW(),
    total_amount NUMERIC(20,2) DEFAULT 0,
    note TEXT,
    verification_status VARCHAR(20) DEFAULT 'pending',   -- Enum-like status: pending, diverifikasi, complain
    verified_by UUID NULL REFERENCES outlet_keeper(id),
    verified_at TIMESTAMP NULL,
    created_at TIMESTAMP DEFAULT NOW(),
    archived BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE warehouse_sale_bank_accounts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),

    bank_name VARCHAR(100) NOT NULL,          -- BCA, Mandiri, BRI, dll
    account_number VARCHAR(50) NOT NULL,      -- nomor rekening
    account_name VARCHAR(150) NOT NULL,       -- nama pemilik rekening

    created_at TIMESTAMP NOT NULL DEFAULT now(),
    updated_at TIMESTAMP NOT NULL DEFAULT now(),
    archived BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE warehouse_sale_item (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    warehouse_sale_id UUID NOT NULL REFERENCES warehouse_sale(id) ON DELETE CASCADE,
    item_id UUID NOT NULL REFERENCES item(id),
    warehouse_item_id UUID NULL REFERENCES warehouse_item(id),
    unit_id UUID NULL REFERENCES unit(id),
    qty NUMERIC(14,2) NOT NULL,
    unit_price NUMERIC(20,2) NOT NULL,  -- ambil dari warehouse_item.transfer_price
    total_price NUMERIC(20,2) GENERATED ALWAYS AS (qty * unit_price) STORED,
    created_at TIMESTAMP DEFAULT NOW(),
    archived BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE warehouse_sale_complaint (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    complaint_number VARCHAR(100),
    warehouse_sale_id UUID NOT NULL REFERENCES warehouse_sale(id) ON DELETE CASCADE,
    outlet_id UUID NOT NULL REFERENCES outlet(id),
    sale_date TIMESTAMP DEFAULT NOW(),
    outlet_keeper_id UUID NOT NULL REFERENCES outlet_keeper(id),
    status VARCHAR(20) DEFAULT 'open',    -- open, resolved
    created_at TIMESTAMP DEFAULT NOW(),
    archived BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE warehouse_sale_complaint_item (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),

    complaint_id UUID NOT NULL
        REFERENCES warehouse_sale_complaint(id)
        ON DELETE CASCADE,

    item_id UUID NOT NULL
        REFERENCES item(id),

    -- jenis masalah item
    issue_type VARCHAR(50) NOT NULL
        CHECK (
            issue_type IN (
                'missing',
                'damaged',
                'wrong_item',
                'quantity_mismatch'
            )
        ),

    -- jumlah barang bermasalah
    qty_problem NUMERIC(20,2) NOT NULL
        CHECK (qty_problem > 0),

    -- status laporan per item
    report_status VARCHAR(30) NOT NULL DEFAULT 'pending'
        CHECK (
            report_status IN (
                'pending',            -- default
                'menunggu_laporan',   -- complaint sudah resolved
                'dilaporkan',          -- laporan sudah dibuat
                'rejected'            -- batal
            )
        ),

    description TEXT,
    attachment_url TEXT,

    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    archived BOOLEAN NOT NULL DEFAULT FALSE,

    -- mencegah 1 item dobel dalam 1 complaint
    CONSTRAINT uq_complaint_item UNIQUE (complaint_id, item_id)
);

CREATE TABLE warehouse_sale_attachment (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),

    warehouse_sale_id UUID NULL
        REFERENCES warehouse_sale(id)
        ON DELETE CASCADE,

    warehouse_sale_item_id UUID NULL
        REFERENCES warehouse_sale_item(id)
        ON DELETE CASCADE,

    file_url TEXT NOT NULL,
    file_name VARCHAR(255),
    note TEXT,

    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    archived BOOLEAN NOT NULL DEFAULT FALSE,

    -- VALIDASI: harus nempel ke salah satu
    CONSTRAINT chk_attachment_parent
        CHECK (
            warehouse_sale_id IS NOT NULL
            OR warehouse_sale_item_id IS NOT NULL
        )
);

CREATE TABLE delivery_note_setting (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  outlet_id UUID NOT NULL REFERENCES outlet(id),
  header_background_color VARCHAR(7) NOT NULL DEFAULT '#FFFFFF',
  header_text_color VARCHAR(7) NOT NULL DEFAULT '#000000',
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW(),
  archived BOOLEAN NOT NULL DEFAULT FALSE,

  CONSTRAINT fk_delivery_note_outlet
    FOREIGN KEY (outlet_id)
    REFERENCES outlet(id)
    ON DELETE RESTRICT,

  CONSTRAINT uq_delivery_note_outlet
    UNIQUE (outlet_id)
);



-- =========================================================
-- FUNCTION GENERATE CODE (PostgreSQL)
-- =========================================================

CREATE OR REPLACE FUNCTION generate_transaction_code(
    p_status VARCHAR,          -- success / cancelled / draft
    p_outlet_id UUID,          -- outlet id
    p_date DATE DEFAULT NULL   -- tanggal opsional
)
RETURNS TEXT
LANGUAGE plpgsql
AS $$
DECLARE
    v_status_code CHAR(1);
    v_outlet_code VARCHAR(10);
    v_use_date DATE;
    v_year TEXT;
    v_month TEXT;
    v_day TEXT;
    v_count INTEGER;
    v_count_str TEXT;
BEGIN
    -- 1️⃣ Tentukan tanggal
    v_use_date := COALESCE(p_date, CURRENT_DATE);

    -- 2️⃣ Validasi status (INI PENTING)
    IF LOWER(p_status) NOT IN ('success', 'cancelled', 'draft') THEN
        RAISE EXCEPTION 'Invalid status: %', p_status;
    END IF;

    -- 3️⃣ Mapping status
    v_status_code := CASE LOWER(p_status)
        WHEN 'success'   THEN 'S'
        WHEN 'cancelled' THEN 'C'
        WHEN 'draft'     THEN 'D'
    END;

    -- 4️⃣ Ambil outlet code
    SELECT code
    INTO v_outlet_code
    FROM outlet
    WHERE id = p_outlet_id;

    IF v_outlet_code IS NULL THEN
        RAISE EXCEPTION 'Outlet not found: %', p_outlet_id;
    END IF;

    -- 5️⃣ Tahun / Bulan / Tanggal
    v_year  := TO_CHAR(v_use_date, 'YYYY');
    v_month := TO_CHAR(v_use_date, 'MM');
    v_day   := TO_CHAR(v_use_date, 'DD');

    -- 6️⃣ Hitung transaksi (FILTER SESUAI RULE BARU)
    SELECT COUNT(*) + 1
    INTO v_count
    FROM transaction
    WHERE status = p_status
      AND outlet_id = p_outlet_id
      AND DATE(created_at) = v_use_date;

    -- 7️⃣ Counter 5 digit
    v_count_str := LPAD(v_count::TEXT, 5, '0');

    -- 8️⃣ Final code15:34 26/01/2026
    RETURN
        v_status_code || '-' ||
        v_outlet_code || '-' ||
        v_year || '-' ||
        v_month || '-' ||
        v_day || '-' ||
        v_count_str;
END;
$$;
