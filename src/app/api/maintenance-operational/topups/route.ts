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
    const status = (url.searchParams.get("status") || "requested").toLowerCase();

    const sql = `
      SELECT
        t.id,
        t.requested_by,
        tech.full_name AS technician_name,
        t.amount,
        t.description,
        t.status,
        t.approval_proof,
        t.requested_at,
        t.approved_at,
        t.created_at,
        t.updated_at,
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
      FROM maintenance_operational_topups t
      LEFT JOIN technician tech ON tech.id = t.requested_by
      WHERE t.status = $1
      ORDER BY t.requested_at ASC, t.created_at ASC;
    `;

    const res = await pool.query(sql, [status]);
    return NextResponse.json({ data: res.rows });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Failed to fetch topups" },
      { status: 500 }
    );
  }
}
