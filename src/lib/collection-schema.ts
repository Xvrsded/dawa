import type { Pool, PoolClient } from "pg";
import pool from "@/lib/db";

type Queryable = Pool | PoolClient;

async function exec(client: Queryable, sql: string) {
  await client.query(sql);
}

export async function ensureCollectionSchema(clientArg?: Queryable) {
  const client = clientArg ?? pool;

  await exec(
    client,
    `
    CREATE TABLE IF NOT EXISTS collection_ar_profile (
      id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      user_id UUID NULL REFERENCES "user"(id) ON DELETE SET NULL,
      full_name VARCHAR(120) NOT NULL,
      nik VARCHAR(32) NOT NULL UNIQUE,
      phone VARCHAR(30) NOT NULL,
      whatsapp VARCHAR(30) NOT NULL,
      address TEXT NULL,
      ktp_attachment TEXT NULL,
      kk_attachment TEXT NULL,
      is_active BOOLEAN NOT NULL DEFAULT TRUE,
      archived BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TIMESTAMP NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMP NOT NULL DEFAULT NOW()
    )
  `
  );

  await exec(
    client,
    `
    CREATE TABLE IF NOT EXISTS collection_ar_outlet_assignment (
      id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      outlet_id UUID NOT NULL REFERENCES outlet(id) ON DELETE CASCADE,
      ar_profile_id UUID NOT NULL REFERENCES collection_ar_profile(id) ON DELETE CASCADE,
      requested_by_user_id UUID NULL REFERENCES "user"(id) ON DELETE SET NULL,
      status VARCHAR(20) NOT NULL DEFAULT 'requested'
        CHECK (status IN ('requested', 'approved', 'rejected', 'revoked')),
      note TEXT NULL,
      requested_at TIMESTAMP NOT NULL DEFAULT NOW(),
      approved_by_user_id UUID NULL REFERENCES "user"(id) ON DELETE SET NULL,
      approved_at TIMESTAMP NULL,
      archived BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TIMESTAMP NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMP NOT NULL DEFAULT NOW()
    )
  `
  );

  await exec(
    client,
    `
    CREATE TABLE IF NOT EXISTS collection_deposit (
      id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      ticket_number VARCHAR(100) UNIQUE NOT NULL,
      outlet_id UUID NOT NULL REFERENCES outlet(id),
      collector_id UUID NULL REFERENCES collection_ar_profile(id) ON DELETE SET NULL,
      deposit_datetime TIMESTAMP NOT NULL DEFAULT NOW(),
      revenue_snapshot NUMERIC(20,2) NOT NULL DEFAULT 0,
      expense_snapshot NUMERIC(20,2) NOT NULL DEFAULT 0,
      expected_amount_snapshot NUMERIC(20,2) NOT NULL DEFAULT 0,
      amount NUMERIC(20,2) NOT NULL,
      note TEXT NULL,
      collection_method VARCHAR(30) NOT NULL DEFAULT 'visit'
        CHECK (collection_method IN ('visit', 'call', 'direct_transfer')),
      is_v1_verified BOOLEAN NOT NULL DEFAULT FALSE,
      v1_verified_at TIMESTAMP NULL,
      is_v2_verified BOOLEAN NOT NULL DEFAULT FALSE,
      v2_verified_at TIMESTAMP NULL,
      is_v3_verified BOOLEAN NOT NULL DEFAULT FALSE,
      v3_verified_at TIMESTAMP NULL,
      v3_verified_by UUID NULL REFERENCES "user"(id),
      status VARCHAR(30) NOT NULL DEFAULT 'pending_v1'
        CHECK (status IN ('pending_v1', 'pending_v2', 'pending_v3', 'completed', 'rejected')),
      created_at TIMESTAMP NOT NULL DEFAULT NOW(),
      archived BOOLEAN NOT NULL DEFAULT FALSE,
      updated_at TIMESTAMP NOT NULL DEFAULT NOW()
    )
  `
  );

  await exec(
    client,
    `
    CREATE TABLE IF NOT EXISTS collection_deposit_proof (
      id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      collection_deposit_id UUID NOT NULL REFERENCES collection_deposit(id) ON DELETE CASCADE,
      file_url TEXT NOT NULL,
      file_name VARCHAR(255) NULL,
      proof_type VARCHAR(20) NOT NULL DEFAULT 'v1_outlet'
        CHECK (proof_type IN ('v1_outlet', 'v2_transfer')),
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    )
  `
  );

  await exec(
    client,
    `
    CREATE INDEX IF NOT EXISTS idx_collection_deposit_outlet_datetime
      ON collection_deposit (outlet_id, deposit_datetime DESC)
  `
  );

  await exec(
    client,
    `
    CREATE INDEX IF NOT EXISTS idx_collection_deposit_status
      ON collection_deposit (status, is_v1_verified, is_v2_verified, is_v3_verified)
  `
  );

  await exec(
    client,
    `
    CREATE INDEX IF NOT EXISTS idx_collection_deposit_collector
      ON collection_deposit (collector_id, archived)
  `
  );

  await exec(
    client,
    `
    CREATE INDEX IF NOT EXISTS idx_collection_deposit_proof_deposit
      ON collection_deposit_proof (collection_deposit_id, proof_type, created_at DESC)
  `
  );

  await exec(
    client,
    `
    CREATE TABLE IF NOT EXISTS collection_ticket (
      id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      ticket_number VARCHAR(40) NOT NULL UNIQUE,
      outlet_id UUID NOT NULL REFERENCES outlet(id) ON DELETE CASCADE,
      outlet_keeper_name VARCHAR(150) NULL,
      ar_profile_id UUID NULL REFERENCES collection_ar_profile(id) ON DELETE SET NULL,
      trx_date DATE NOT NULL,
      omzet_total NUMERIC(20,2) NOT NULL DEFAULT 0,
      omzet_qris NUMERIC(20,2) NOT NULL DEFAULT 0,
      omzet_cash NUMERIC(20,2) NOT NULL DEFAULT 0,
      kas_keluar NUMERIC(20,2) NOT NULL DEFAULT 0,
      cash_should_settle NUMERIC(20,2) NOT NULL DEFAULT 0,
      setoran_harian NUMERIC(20,2) NOT NULL DEFAULT 0,
      outstanding_harian NUMERIC(20,2) NOT NULL DEFAULT 0,
      omzet_akumulasi NUMERIC(20,2) NOT NULL DEFAULT 0,
      setoran_akumulasi NUMERIC(20,2) NOT NULL DEFAULT 0,
      outstanding_akumulasi NUMERIC(20,2) NOT NULL DEFAULT 0,
      status_input VARCHAR(20) NOT NULL DEFAULT 'pending'
        CHECK (status_input IN ('visit', 'by_call', 'pending')),
      verif1_status VARCHAR(20) NOT NULL DEFAULT 'pending'
        CHECK (verif1_status IN ('pending', 'verified', 'rejected')),
      verif2_status VARCHAR(20) NOT NULL DEFAULT 'pending'
        CHECK (verif2_status IN ('pending', 'verified', 'rejected')),
      verif3_status VARCHAR(20) NOT NULL DEFAULT 'pending'
        CHECK (verif3_status IN ('pending', 'verified', 'rejected')),
      pending_v2_days INTEGER NOT NULL DEFAULT 0,
      outlet_submitted_at TIMESTAMP NULL,
      ar_received_at TIMESTAMP NULL,
      ar_transferred_at TIMESTAMP NULL,
      finance_received_at TIMESTAMP NULL,
      outlet_proof_attachment TEXT NULL,
      ar_transfer_attachment TEXT NULL,
      verification_3_note TEXT NULL,
      archived BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TIMESTAMP NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMP NOT NULL DEFAULT NOW()
    )
  `
  );

  await exec(
    client,
    `
    CREATE TABLE IF NOT EXISTS collection_verification_log (
      id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      collection_ticket_id UUID NOT NULL REFERENCES collection_ticket(id) ON DELETE CASCADE,
      verify_step SMALLINT NOT NULL CHECK (verify_step IN (1, 2, 3)),
      actor_user_id UUID NULL REFERENCES "user"(id) ON DELETE SET NULL,
      actor_role VARCHAR(30) NULL,
      action VARCHAR(20) NOT NULL CHECK (action IN ('verify', 'reject', 'problem', 'acc')),
      amount_received NUMERIC(20,2) NULL,
      note TEXT NULL,
      proof_attachment TEXT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    )
  `
  );

  await exec(
    client,
    `
    CREATE TABLE IF NOT EXISTS collection_qris_verification (
      id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      outlet_id UUID NOT NULL REFERENCES outlet(id) ON DELETE CASCADE,
      trx_code VARCHAR(50) NULL,
      trx_date TIMESTAMP NOT NULL DEFAULT NOW(),
      amount NUMERIC(20,2) NOT NULL DEFAULT 0,
      system_status VARCHAR(20) NOT NULL DEFAULT 'pending',
      finance_status VARCHAR(20) NOT NULL DEFAULT 'pending'
        CHECK (finance_status IN ('pending', 'acc', 'problem', 'reject')),
      finance_user_id UUID NULL REFERENCES "user"(id) ON DELETE SET NULL,
      finance_note TEXT NULL,
      archived BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TIMESTAMP NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMP NOT NULL DEFAULT NOW()
    )
  `
  );

  await exec(
    client,
    `
    CREATE UNIQUE INDEX IF NOT EXISTS uq_collection_assignment_one_active_per_outlet
      ON collection_ar_outlet_assignment (outlet_id)
      WHERE status = 'approved' AND archived = FALSE
  `
  );

  await exec(
    client,
    `
    CREATE INDEX IF NOT EXISTS idx_collection_assignment_ar_status
      ON collection_ar_outlet_assignment (ar_profile_id, status)
  `
  );

  await exec(
    client,
    `
    CREATE INDEX IF NOT EXISTS idx_collection_ticket_outlet_date
      ON collection_ticket (outlet_id, trx_date)
  `
  );

  await exec(
    client,
    `
    CREATE INDEX IF NOT EXISTS idx_collection_ticket_status
      ON collection_ticket (verif1_status, verif2_status, verif3_status)
  `
  );

  await exec(
    client,
    `
    CREATE INDEX IF NOT EXISTS idx_collection_qris_outlet_date
      ON collection_qris_verification (outlet_id, trx_date)
  `
  );
}

export function formatCollectionTicketNumber(
  outletCode: string,
  trxDate: Date,
  sequence: number
) {
  const digits = (outletCode || "").replace(/\D/g, "");
  const outletPart = (digits || "0").padStart(3, "0").slice(-3);

  const day = String(trxDate.getDate()).padStart(2, "0");
  const month = String(trxDate.getMonth() + 1).padStart(2, "0");
  const year2 = String(trxDate.getFullYear()).slice(-2);
  const seq = String(sequence).padStart(6, "0");

  return `C-CB-${outletPart}-${day}-${month}-${year2}-${seq}`;
}
