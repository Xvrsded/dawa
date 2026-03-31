/**
 * Script: migrate-outlet-keeper-salary.js
 * Membuat tabel outlet_keeper_salary dan mengisi data awal dari outlet_keeper
 *
 * Usage:
 *   node scripts/migrate-outlet-keeper-salary.js
 */

const { Pool } = require('pg');
require('dotenv').config({ path: '.env.local' });

const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5432'),
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || 'postgres',
  database: process.env.DB_NAME || 'dawa',
});

async function run() {
  const client = await pool.connect();
  try {
    console.log('Menghubungkan ke database...');

    await client.query('BEGIN');

    // 1. Buat tabel (skip jika sudah ada)
    console.log('Membuat tabel outlet_keeper_salary...');
    await client.query(`
      CREATE TABLE IF NOT EXISTS outlet_keeper_salary (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        outlet_id UUID NULL REFERENCES outlet(id),
        outlet_keeper_id UUID NULL REFERENCES outlet_keeper(id),
        base_salary NUMERIC(20),
        salary_type VARCHAR(20) NOT NULL DEFAULT 'daily'
          CHECK (salary_type IN ('daily','weekly','monthly')),
        created_at TIMESTAMP DEFAULT NOW(),
        archived BOOLEAN NOT NULL DEFAULT FALSE,
        updated_at TIMESTAMP DEFAULT NOW()
      )
    `);
    console.log('✓ Tabel berhasil dibuat (atau sudah ada)');

    // 2. Insert data dari outlet_keeper yang belum punya salary record
    console.log('Mengisi data awal dari outlet_keeper...');
    const insert = await client.query(`
      INSERT INTO outlet_keeper_salary (outlet_id, outlet_keeper_id, base_salary, salary_type)
      SELECT
        ok.outlet_id,
        ok.id,
        50000,
        'daily'
      FROM outlet_keeper ok
      WHERE COALESCE(ok.archived, FALSE) = FALSE
        AND NOT EXISTS (
          SELECT 1 FROM outlet_keeper_salary oks
          WHERE oks.outlet_keeper_id = ok.id
        )
    `);
    console.log(`✓ ${insert.rowCount} baris data berhasil diinsert`);

    await client.query('COMMIT');
    console.log('\n✅ Migrasi selesai!');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('\n❌ Error:', err.message);
    process.exit(1);
  } finally {
    client.release();
    await pool.end();
  }
}

run();
