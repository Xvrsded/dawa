#!/usr/bin/env node

/**
 * Database Setup Script
 * This script helps set up the initial database structure for Le kasira POS system
 */

import { Pool } from 'pg';
import dotenv from 'dotenv';

// Load environment variables
dotenv.config({ path: '.env.local' });

const dbConfig = {
  user: process.env.DB_USER || 'postgres',
  host: process.env.DB_HOST || 'localhost',
  database: process.env.DB_NAME || 'dawa',
  password: process.env.DB_PASSWORD || '',
  port: parseInt(process.env.DB_PORT || '5432'),
  ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false,
};

async function setupDatabase() {
  const pool = new Pool(dbConfig);
  
  try {
    console.log('🔌 Connecting to PostgreSQL database...');
    const client = await pool.connect();
    
    console.log('✅ Database connection successful!');
    
    // Test basic query
    const result = await client.query('SELECT NOW() as current_time, version() as db_version');
    console.log('📅 Server Time:', result.rows[0].current_time);
    console.log('🔧 PostgreSQL Version:', result.rows[0].db_version);
    
    // Create basic tables if they don't exist
    console.log('📋 Creating basic tables...');
    
    // Users table
    await client.query(`
      CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        username VARCHAR(50) UNIQUE NOT NULL,
        password_hash VARCHAR(255) NOT NULL,
        role VARCHAR(50) NOT NULL CHECK (role IN ('management', 'cashier', 'technician', 'central-kitchen-warehouse')),
        full_name VARCHAR(100),
        email VARCHAR(100),
        phone VARCHAR(20),
        is_active BOOLEAN DEFAULT true,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);
    
    // Products table
    await client.query(`
      CREATE TABLE IF NOT EXISTS products (
        id SERIAL PRIMARY KEY,
        name VARCHAR(200) NOT NULL,
        barcode VARCHAR(50) UNIQUE,
        price DECIMAL(10,2) NOT NULL,
        cost DECIMAL(10,2),
        stock INTEGER DEFAULT 0,
        category VARCHAR(100),
        brand VARCHAR(100),
        description TEXT,
        is_active BOOLEAN DEFAULT true,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);
    
    // Transactions table
    await client.query(`
      CREATE TABLE IF NOT EXISTS transactions (
        id SERIAL PRIMARY KEY,
        transaction_number VARCHAR(50) UNIQUE NOT NULL,
        user_id INTEGER REFERENCES users(id),
        total_amount DECIMAL(10,2) NOT NULL,
        payment_method VARCHAR(50),
        payment_status VARCHAR(50) DEFAULT 'pending',
        notes TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);
    
    // Transaction items table
    await client.query(`
      CREATE TABLE IF NOT EXISTS transaction_items (
        id SERIAL PRIMARY KEY,
        transaction_id INTEGER REFERENCES transactions(id) ON DELETE CASCADE,
        product_id INTEGER REFERENCES products(id),
        quantity INTEGER NOT NULL,
        unit_price DECIMAL(10,2) NOT NULL,
        total_price DECIMAL(10,2) NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);
    
    console.log('✅ Basic tables created successfully!');
    
    // Insert demo users
    console.log('👥 Inserting demo users...');
    
    const demoUsers = [
      { username: 'admin', password_hash: 'admin123', role: 'management', full_name: 'Administrator' },
      { username: 'kasir', password_hash: 'kasir123', role: 'cashier', full_name: 'Kasir' },
      { username: 'teknisi', password_hash: 'teknisi123', role: 'technician', full_name: 'Teknisi' },
      { username: 'ckw', password_hash: 'ckw123', role: 'central-kitchen-warehouse', full_name: 'Central Kitchen Warehouse' }
    ];
    
    for (const user of demoUsers) {
      await client.query(`
        INSERT INTO users (username, password_hash, role, full_name)
        VALUES ($1, $2, $3, $4)
        ON CONFLICT (username) DO NOTHING
      `, [user.username, user.password_hash, user.role, user.full_name]);
    }
    
    console.log('✅ Demo users inserted successfully!');
    
    // Insert demo products
    console.log('📦 Inserting demo products...');
    
    const demoProducts = [
      { name: 'Nasi Goreng', barcode: '001', price: 15000, cost: 8000, stock: 50, category: 'Makanan' },
      { name: 'Ayam Bakar', barcode: '002', price: 25000, cost: 15000, stock: 30, category: 'Makanan' },
      { name: 'Es Teh Manis', barcode: '003', price: 5000, cost: 2000, stock: 100, category: 'Minuman' },
      { name: 'Jus Jeruk', barcode: '004', price: 8000, cost: 4000, stock: 75, category: 'Minuman' }
    ];
    
    for (const product of demoProducts) {
      await client.query(`
        INSERT INTO products (name, barcode, price, cost, stock, category)
        VALUES ($1, $2, $3, $4, $5, $6)
        ON CONFLICT (barcode) DO NOTHING
      `, [product.name, product.barcode, product.price, product.cost, product.stock, product.category]);
    }
    
    console.log('✅ Demo products inserted successfully!');
    
    client.release();
    console.log('🎉 Database setup completed successfully!');
    
  } catch (error: any) {
    console.error('❌ Database setup failed:', error.message);
    console.error('Error details:', error);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

// Run the setup
setupDatabase();
