import { NextRequest, NextResponse } from "next/server";
import { getPool } from "@/lib/database";
import { readAuthFromRequestPerUserAsync } from "@/lib/auth";

export async function GET(req: NextRequest) {
  try {
    const { user, error } = await readAuthFromRequestPerUserAsync(req);
    if (error || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const pool = getPool();
    const url = new URL(req.url);
    const limitParam = Number(url.searchParams.get("limit") || 200);
    const limit = Number.isFinite(limitParam)
      ? Math.max(1, Math.min(500, limitParam))
      : 200;

    const sql = `
      SELECT
        x.id,
        x.technician_id,
        x.technician_name,
        x.topup_id,
        x.approval_proof,
        x.topup_description,
        x.amount,
        x.mutation_type,
        x.description,
        x.created_at,
        x.topup_code
      FROM (
        SELECT DISTINCT ON (m.topup_id)
          m.id,
          m.technician_id,
          tech.full_name AS technician_name,
          m.topup_id,
          t.approval_proof,
          t.description AS topup_description,
          m.amount,
          m.mutation_type,
          m.description,
          m.created_at,
          (
            'TP' || to_char(t.requested_at, 'MMYY') || '-' ||
            lpad(
              row_number() OVER (
                PARTITION BY to_char(t.requested_at, 'MMYY')
                ORDER BY t.requested_at ASC, t.created_at ASC
              )::text,
              4,
              '0'
            )
          ) AS topup_code
        FROM maintenance_operational_balance_mutations m
        LEFT JOIN maintenance_operational_topups t ON t.id = m.topup_id
        LEFT JOIN technician tech ON tech.id = m.technician_id
        WHERE m.mutation_type = 'credit'
          AND (t.archived IS NULL OR t.archived = FALSE)
        ORDER BY m.topup_id, m.created_at DESC
      ) x
      ORDER BY x.created_at DESC
      LIMIT $1;
    `;

    const res = await pool.query(sql, [limit]);
    return NextResponse.json({ data: res.rows });
  } catch (err: any) {
    // If column archived does not exist, it might fail the SELECT?
    // Postgres usually throws 'column t.archived does not exist'
    // We can auto-migrate here too or just ignore if it fails (fail safe)
    if(err?.message?.includes('archived')) {
        // Fallback without archived filter if column missing (means no data archived yet)
        // But better to migrate.
         try {
            const pool = getPool();
            await pool.query(`ALTER TABLE maintenance_operational_topups ADD COLUMN IF NOT EXISTS archived BOOLEAN DEFAULT FALSE`);
            // Retry once
            return GET(req);
         } catch {
             // Ignore
         }
    }

    return NextResponse.json(
      { error: err?.message || "Failed to fetch top up history" },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { user, error } = await readAuthFromRequestPerUserAsync(req);
    if (error || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const { topup_id } = body;

    if (!topup_id) {
      return NextResponse.json({ error: "Topup ID required" }, { status: 400 });
    }

    const pool = getPool();

    try {
      await pool.query(`UPDATE maintenance_operational_topups SET archived = TRUE WHERE id = $1`, [topup_id]);
    } catch (err: any) {
      if (err.message.includes('column "archived" does not exist') || err.message.includes('archived')) {
        // Auto-migration
        await pool.query(`ALTER TABLE maintenance_operational_topups ADD COLUMN IF NOT EXISTS archived BOOLEAN DEFAULT FALSE`);
        // Retry
        await pool.query(`UPDATE maintenance_operational_topups SET archived = TRUE WHERE id = $1`, [topup_id]);
      } else {
        throw err;
      }
    }

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Failed to delete top up history" },
      { status: 500 }
    );
  }
}
