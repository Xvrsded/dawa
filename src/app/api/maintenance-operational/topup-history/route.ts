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
      ORDER BY m.created_at DESC
      LIMIT $1;
    `;

    const res = await pool.query(sql, [limit]);
    return NextResponse.json({ data: res.rows });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Failed to fetch top up history" },
      { status: 500 }
    );
  }
}
