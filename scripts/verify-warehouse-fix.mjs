#!/usr/bin/env node

/**
 * Verify Warehouse Sale Fix
 * Memverifikasi bahwa semua kolom dan tabel yang dibutuhkan sudah ada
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

async function verify() {
  const pool = new Pool(dbConfig);
  
  try {
    console.log('🔌 Connecting to database...');
    const client = await pool.connect();
    console.log('✅ Connected!');
    console.log('');
    
    console.log('═══════════════════════════════════════════════════════════');
    console.log('  WAREHOUSE TRANSACTION FIX VERIFICATION');
    console.log('═══════════════════════════════════════════════════════════');
    console.log('');
    
    // 1. Check warehouse_sale columns
    console.log('📋 1. Checking warehouse_sale required columns:');
    const requiredColumns = ['id', 'warehouse_id', 'buyer_id', 'total_amount', 
                             'order_number', 'invoice_number', 
                             'warehouse_sale_bank_accounts_id', 'verification_status'];
    
    const columnsResult = await client.query(`
      SELECT column_name, data_type, is_nullable
      FROM information_schema.columns
      WHERE table_name = 'warehouse_sale'
        AND column_name = ANY($1)
      ORDER BY column_name;
    `, [requiredColumns]);
    
    console.table(columnsResult.rows);
    
    const foundColumns = columnsResult.rows.map(r => r.column_name);
    const missingColumns = requiredColumns.filter(c => !foundColumns.includes(c));
    
    if (missingColumns.length > 0) {
      console.log('❌ Missing columns:', missingColumns.join(', '));
    } else {
      console.log('✅ All required columns are present!');
    }
    console.log('');
    
    // 2. Check required tables
    console.log('📋 2. Checking required tables:');
    const requiredTables = [
      'warehouse_sale',
      'warehouse_sale_item', 
      'warehouse_buyer',
      'warehouse_order_sequence',
      'warehouse_invoice_sequence',
      'goods_issue',
      'goods_issue_item',
      'warehouse_stock'
    ];
    
    const tablesResult = await client.query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public' 
        AND table_name = ANY($1)
      ORDER BY table_name;
    `, [requiredTables]);
    
    console.table(tablesResult.rows);
    
    const foundTables = tablesResult.rows.map(r => r.table_name);
    const missingTables = requiredTables.filter(t => !foundTables.includes(t));
    
    if (missingTables.length > 0) {
      console.log('❌ Missing tables:', missingTables.join(', '));
    } else {
      console.log('✅ All required tables are present!');
    }
    console.log('');
    
    // 3. Check indexes
    console.log('📋 3. Checking indexes:');
    const indexesResult = await client.query(`
      SELECT 
        indexname, 
        tablename,
        indexdef
      FROM pg_indexes 
      WHERE tablename = 'warehouse_sale'
        AND indexname LIKE '%order_number%' 
        OR indexname LIKE '%invoice_number%'
      ORDER BY indexname;
    `);
    
    if (indexesResult.rows.length > 0) {
      console.table(indexesResult.rows);
      console.log('✅ Relevant indexes found!');
    } else {
      console.log('⚠️  No specific indexes found (this is OK, not critical)');
    }
    console.log('');
    
    // 4. Summary
    console.log('═══════════════════════════════════════════════════════════');
    console.log('  VERIFICATION SUMMARY');
    console.log('═══════════════════════════════════════════════════════════');
    
    const allGood = missingColumns.length === 0 && missingTables.length === 0;
    
    if (allGood) {
      console.log('');
      console.log('🎉 ✅ ALL CHECKS PASSED!');
      console.log('');
      console.log('Your warehouse transaction endpoint should now work properly.');
      console.log('The following features are now enabled:');
      console.log('  ✓ order_number generation (format: D-WH-CODE-DDMMYY-XXXXX)');
      console.log('  ✓ invoice_number generation (format: INV/CODE/DDMMYY/XXXX)');
      console.log('  ✓ buyer management (OUTLET and GENERAL types)');
      console.log('  ✓ sequence tracking per outlet per day');
      console.log('');
      console.log('You can now test creating a warehouse transaction! 🚀');
    } else {
      console.log('');
      console.log('❌ SOME CHECKS FAILED');
      console.log('');
      console.log('Please review the missing items above and run the fix scripts.');
    }
    
    console.log('═══════════════════════════════════════════════════════════');
    
    client.release();
    
  } catch (error) {
    console.error('❌ Verification failed:', error.message);
    console.error('');
    console.error('Error details:', error);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

// Run verification
verify();
