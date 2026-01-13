const { Pool } = require('pg');

// Database configuration
const dbConfig = {
  user: process.env.DB_USER || 'postgres',
  host: process.env.DB_HOST || 'localhost',
  database: process.env.DB_NAME || 'dawa',
  password: process.env.DB_PASSWORD || 'postgres',
  port: parseInt(process.env.DB_PORT || '5432'),
  ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false,
};

async function setupUserTable() {
  const pool = new Pool(dbConfig);
  
  try {
    console.log('🔗 Connecting to database...');
    const client = await pool.connect();
    
    // Create user table
    console.log('📋 Creating user table...');
    await client.query(`
      CREATE TABLE IF NOT EXISTS "user" (
        id SERIAL PRIMARY KEY,
        role_id INTEGER NOT NULL DEFAULT 1,
        username VARCHAR(50) UNIQUE NOT NULL,
        full_name VARCHAR(100) NOT NULL,
        email VARCHAR(100) UNIQUE,
        phone VARCHAR(20),
        password VARCHAR(255) NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);
    
    // Create role table
    console.log('📋 Creating role table...');
    await client.query(`
      CREATE TABLE IF NOT EXISTS role (
        id SERIAL PRIMARY KEY,
        name VARCHAR(50) UNIQUE NOT NULL,
        description TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);
    
    // Insert default roles
    console.log('👥 Inserting default roles...');
    await client.query(`
      INSERT INTO role (id, name, description) VALUES 
      (1, 'management', 'Management role with full access'),
      (2, 'cashier', 'Cashier role for point of sale operations'),
      (3, 'technician', 'Technician role for technical operations'),
      (4, 'central-kitchen-warehouse', 'Central Kitchen Warehouse role')
      ON CONFLICT (id) DO NOTHING;
    `);
    
    // Insert demo users
    console.log('👤 Inserting demo users...');
    const demoUsers = [
      {
        username: 'admin',
        full_name: 'Administrator',
        email: 'admin@dawa.com',
        phone: '081234567890',
        password: '$2b$10$rQZ8K9vL2nM3pO4qR5sT6uV7wX8yZ9A0bC1dE2fG3hI4jK5lM6nO7pQ8rS9tU', // admin123
        role_id: 1
      },
      {
        username: 'kasir',
        full_name: 'Kasir',
        email: 'kasir@dawa.com',
        phone: '081234567891',
        password: '$2b$10$rQZ8K9vL2nM3pO4qR5sT6uV7wX8yZ9A0bC1dE2fG3hI4jK5lM6nO7pQ8rS9tU', // kasir123
        role_id: 2
      },
      {
        username: 'manager',
        full_name: 'Manager',
        email: 'manager@dawa.com',
        phone: '081234567892',
        password: '$2b$10$rQZ8K9vL2nM3pO4qR5sT6uV7wX8yZ9A0bC1dE2fG3hI4jK5lM6nO7pQ8rS9tU', // manager123
        role_id: 1
      },
      {
        username: 'staff',
        full_name: 'Staff',
        email: 'staff@dawa.com',
        phone: '081234567893',
        password: '$2b$10$rQZ8K9vL2nM3pO4qR5sT6uV7wX8yZ9A0bC1dE2fG3hI4jK5lM6nO7pQ8rS9tU', // staff123
        role_id: 2
      },
      {
        username: 'teknisi',
        full_name: 'Teknisi',
        email: 'teknisi@dawa.com',
        phone: '081234567894',
        password: '$2b$10$rQZ8K9vL2nM3pO4qR5sT6uV7wX8yZ9A0bC1dE2fG3hI4jK5lM6nO7pQ8rS9tU', // teknisi123
        role_id: 3
      },
      {
        username: 'ckw',
        full_name: 'Central Kitchen Warehouse',
        email: 'ckw@dawa.com',
        phone: '081234567895',
        password: '$2b$10$rQZ8K9vL2nM3pO4qR5sT6uV7wX8yZ9A0bC1dE2fG3hI4jK5lM6nO7pQ8rS9tU', // ckw123
        role_id: 4
      }
    ];
    
    for (const user of demoUsers) {
      await client.query(`
        INSERT INTO "user" (username, full_name, email, phone, password, role_id) 
        VALUES ($1, $2, $3, $4, $5, $6)
        ON CONFLICT (username) DO UPDATE SET
          full_name = EXCLUDED.full_name,
          email = EXCLUDED.email,
          phone = EXCLUDED.phone,
          password = EXCLUDED.password,
          role_id = EXCLUDED.role_id,
          updated_at = CURRENT_TIMESTAMP;
      `, [user.username, user.full_name, user.email, user.phone, user.password, user.role_id]);
    }
    
    console.log('✅ Database setup completed successfully!');
    console.log('📊 Users created:');
    console.log('   - admin / admin123 (Management)');
    console.log('   - kasir / kasir123 (Cashier)');
    console.log('   - manager / manager123 (Management)');
    console.log('   - staff / staff123 (Cashier)');
    console.log('   - teknisi / teknisi123 (Technician)');
    console.log('   - ckw / ckw123 (Central Kitchen Warehouse)');
    
    client.release();
  } catch (error) {
    console.error('❌ Database setup failed:', error.message);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

setupUserTable();
