/**
 * Script: migrate-outlet-keeper-bonus-rules.js
 * Membuat tabel outlet_keeper_bonus_rules dan mengisi data awal
 *
 * Usage:
 *   node scripts/migrate-outlet-keeper-bonus-rules.js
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
    await client.query('BEGIN');

    // Buat enum type (skip jika sudah ada)
    await client.query(`
      DO $$ BEGIN
        CREATE TYPE bonus_period_enum AS ENUM ('daily','monthly');
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$;
    `);
    console.log('✓ Type bonus_period_enum siap');

    // Buat tabel
    await client.query(`
      CREATE TABLE IF NOT EXISTS outlet_keeper_bonus_rules (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        bonus_period bonus_period_enum NOT NULL,
        start_omset BIGINT NOT NULL,
        omset_step BIGINT NOT NULL,
        start_bonus BIGINT NOT NULL,
        bonus_step BIGINT NOT NULL,
        created_at TIMESTAMP DEFAULT NOW(),
        updated_at TIMESTAMP DEFAULT NOW(),
        archived BOOLEAN NOT NULL DEFAULT FALSE
      );
    `);
    console.log('✓ Tabel outlet_keeper_bonus_rules siap');

    // Insert row daily (skip jika sudah ada)
    await client.query(`
      INSERT INTO outlet_keeper_bonus_rules (id, bonus_period, start_omset, omset_step, start_bonus, bonus_step)
      SELECT uuid_generate_v4(), 'daily', 300000, 100000, 5000, 5000
      WHERE NOT EXISTS (
        SELECT 1 FROM outlet_keeper_bonus_rules WHERE bonus_period = 'daily' AND archived = FALSE
      );
    `);

    // Insert row monthly (skip jika sudah ada)
    await client.query(`
      INSERT INTO outlet_keeper_bonus_rules (bonus_period, start_omset, omset_step, start_bonus, bonus_step)
      SELECT 'monthly', 9000000, 1000000, 250000, 50000
      WHERE NOT EXISTS (
        SELECT 1 FROM outlet_keeper_bonus_rules WHERE bonus_period = 'monthly' AND archived = FALSE
      );
    `);

    await client.query('COMMIT');

    // Tampilkan hasil
    const result = await client.query('SELECT id, bonus_period, start_omset, omset_step, start_bonus, bonus_step FROM outlet_keeper_bonus_rules ORDER BY bonus_period');
    console.log(`✓ Data outlet_keeper_bonus_rules (${result.rowCount} baris):`);
    result.rows.forEach(r => {
      console.log(`  [${r.bonus_period}] start_omset=${r.start_omset}, omset_step=${r.omset_step}, start_bonus=${r.start_bonus}, bonus_step=${r.bonus_step}`);
    });

    console.log('\nMigrasi selesai!');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Error:', err.message);
    process.exit(1);
  } finally {
    client.release();
    await pool.end();
  }
}

run();
