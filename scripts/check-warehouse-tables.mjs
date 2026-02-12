#!/usr/bin/env node

/**
 * Check and Create Missing Warehouse Tables
 * Memastikan semua tabel yang dibutuhkan untuk warehouse transaction sudah ada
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

async function checkAndCreateTables() {
  const pool = new Pool(dbConfig);
  
  try {
    console.log('🔌 Connecting to PostgreSQL database...');
    const client = await pool.connect();
    console.log('✅ Connected successfully!');
    console.log('');
    
    // Check warehouse_buyer table
    console.log('1️⃣  Checking table: warehouse_buyer');
    const buyerTableCheck = await client.query(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables 
        WHERE table_name = 'warehouse_buyer'
      );
    `);
    
    if (buyerTableCheck.rows[0].exists) {
      console.log('   ✅ warehouse_buyer already exists');
    } else {
      console.log('   ⚠️  warehouse_buyer does not exist, creating...');
      await client.query(`
        CREATE TABLE warehouse_buyer (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          buyer_type VARCHAR(50) NOT NULL,
          outlet_id UUID,
          name VARCHAR(255),
          phone VARCHAR(50),
          created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
          updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
        );
      `);
      console.log('   ✅ warehouse_buyer created');
    }
    
    // Check warehouse_order_sequence table
    console.log('2️⃣  Checking table: warehouse_order_sequence');
    const orderSeqCheck = await client.query(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables 
        WHERE table_name = 'warehouse_order_sequence'
      );
    `);
    
    if (orderSeqCheck.rows[0].exists) {
      console.log('   ✅ warehouse_order_sequence already exists');
    } else {
      console.log('   ⚠️  warehouse_order_sequence does not exist, creating...');
      await client.query(`
        CREATE TABLE warehouse_order_sequence (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          outlet_id UUID NOT NULL,
          buyer_type VARCHAR(50) NOT NULL,
          order_date DATE NOT NULL,
          last_number INT DEFAULT 0,
          created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
          updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
          archived BOOLEAN DEFAULT FALSE
        );
        CREATE INDEX idx_wh_order_seq_check ON warehouse_order_sequence(outlet_id, buyer_type, order_date);
      `);
      console.log('   ✅ warehouse_order_sequence created');
    }
    
    // Check warehouse_invoice_sequence table
    console.log('3️⃣  Checking table: warehouse_invoice_sequence');
    const invoiceSeqCheck = await client.query(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables 
        WHERE table_name = 'warehouse_invoice_sequence'
      );
    `);
    
    if (invoiceSeqCheck.rows[0].exists) {
      console.log('   ✅ warehouse_invoice_sequence already exists');
    } else {
      console.log('   ⚠️  warehouse_invoice_sequence does not exist, creating...');
      await client.query(`
        CREATE TABLE warehouse_invoice_sequence (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          outlet_id UUID NOT NULL,
          buyer_type VARCHAR(50) NOT NULL,
          invoice_date DATE NOT NULL,
          last_number INT DEFAULT 0,
          created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
          updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
          archived BOOLEAN DEFAULT FALSE
        );
        CREATE INDEX idx_wh_inv_seq_check ON warehouse_invoice_sequence(outlet_id, buyer_type, invoice_date);
      `);
      console.log('   ✅ warehouse_invoice_sequence created');
    }
    
    console.log('');
    console.log('🔍 Listing all warehouse-related tables:');
    const tablesResult = await client.query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public' 
        AND table_name LIKE 'warehouse%'
      ORDER BY table_name;
    `);
    console.table(tablesResult.rows);
    
    client.release();
    console.log('');
    console.log('🎉 All required warehouse tables are ready!');
    
  } catch (error) {
    console.error('❌ Error:', error.message);
    console.error('');
    console.error('Error details:', error);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

// Run the check
checkAndCreateTables();
