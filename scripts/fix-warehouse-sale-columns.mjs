#!/usr/bin/env node

/**
 * Fix Warehouse Sale Columns Migration Script - Simple Version
 * Menambahkan kolom order_number dan invoice_number ke tabel warehouse_sale
 */

import { Pool } from 'pg';
import dotenv from 'dotenv';

// Load environment variables
dotenv.config({ path: '.env.local' });

const dbConfig = {
  user: process.env.DB_USER || 'postgres',
  host: process.env.DB_HOST || 'localhost',
  database: process.env.DB_NAME || 'dawa-beta',
  password: process.env.DB_PASSWORD || '',
  port: parseInt(process.env.DB_PORT || '5432'),
  ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false,
};

async function runMigration() {
  const pool = new Pool(dbConfig);
  
  try {
    console.log('🔌 Connecting to PostgreSQL database...');
    console.log(`📍 Database: ${dbConfig.database}`);
    const client = await pool.connect();
    
    console.log('✅ Connected successfully!');
    console.log('');
    
    // Run migrations step by step
    console.log('📋 Running migrations...');
    console.log('');
    
    // 1. Add order_number column
    try {
      console.log('1️⃣  Adding column: order_number');
      await client.query(`
        ALTER TABLE warehouse_sale 
        ADD COLUMN IF NOT EXISTS order_number VARCHAR(100);
      `);
      console.log('   ✅ order_number added');
    } catch (e) {
      console.log('   ⚠️  order_number already exists or error:', e.message);
    }
    
    // 2. Add invoice_number column
    try {
      console.log('2️⃣  Adding column: invoice_number');
      await client.query(`
        ALTER TABLE warehouse_sale 
        ADD COLUMN IF NOT EXISTS invoice_number VARCHAR(100);
      `);
      console.log('   ✅ invoice_number added');
    } catch (e) {
      console.log('   ⚠️  invoice_number already exists or error:', e.message);
    }
    
    // 3. Add index for order_number
    try {
      console.log('3️⃣  Creating index: idx_warehouse_sale_order_number');
      await client.query(`
        CREATE INDEX IF NOT EXISTS idx_warehouse_sale_order_number 
        ON warehouse_sale(order_number);
      `);
      console.log('   ✅ index created');
    } catch (e) {
      console.log('   ⚠️  index already exists or error:', e.message);
    }
    
    // 4. Add index for invoice_number
    try {
      console.log('4️⃣  Creating index: idx_warehouse_sale_invoice_number');
      await client.query(`
        CREATE INDEX IF NOT EXISTS idx_warehouse_sale_invoice_number 
        ON warehouse_sale(invoice_number);
      `);
      console.log('   ✅ index created');
    } catch (e) {
      console.log('   ⚠️  index already exists or error:', e.message);
    }
    
    // 5. Add buyer_id column if not exists
    try {
      console.log('5️⃣  Adding column: buyer_id (if not exists)');
      await client.query(`
        ALTER TABLE warehouse_sale 
        ADD COLUMN IF NOT EXISTS buyer_id UUID;
      `);
      console.log('   ✅ buyer_id column added/checked');
    } catch (e) {
      console.log('   ⚠️  buyer_id already exists or error:', e.message);
    }
    
    console.log('');
    console.log('🔍 Verifying columns...');
    
    // Verify columns exist
    const result = await client.query(`
      SELECT column_name, data_type, character_maximum_length
      FROM information_schema.columns
      WHERE table_name = 'warehouse_sale'
        AND column_name IN ('order_number', 'invoice_number', 'buyer_id')
      ORDER BY column_name;
    `);
    
    console.log('');
    console.log('📊 Current warehouse_sale relevant columns:');
    if (result.rows.length > 0) {
      console.table(result.rows);
    } else {
      console.log('   ⚠️  No matching columns found! Please check manually.');
    }
    
    // Check all columns
    const allColsResult = await client.query(`
      SELECT column_name, data_type
      FROM information_schema.columns
      WHERE table_name = 'warehouse_sale'
      ORDER BY ordinal_position;
    `);
    
    console.log('');
    console.log('📋 All warehouse_sale columns:');
    console.table(allColsResult.rows);
    
    client.release();
    console.log('');
    console.log('🎉 Migration completed successfully!');
    console.log('');
    console.log('✨ You can now create warehouse transactions with order_number and invoice_number.');
    
  } catch (error) {
    console.error('❌ Migration failed:', error.message);
    console.error('');
    console.error('Error details:', error);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

// Run the migration
runMigration();
