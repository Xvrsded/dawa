import { NextRequest, NextResponse } from "next/server";
import { getPool } from "@/lib/database";
import {
  findUserById,
  readAuthFromRequestPerUserAsync,
  verifyPasswordBcrypt,
} from "@/lib/auth";

export const runtime = "nodejs";

function normalizeRoleName(name: string | null | undefined): string {
  return String(name || "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

export async function GET(req: NextRequest) {
  try {
    const { user, error } = await readAuthFromRequestPerUserAsync(req);
    if (error || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const pool = getPool();
    const url = new URL(req.url);
    const limitParam = Number(url.searchParams.get("limit") || 50);
    const limit = Number.isFinite(limitParam)
      ? Math.max(1, Math.min(200, limitParam))
      : 50;

    const countRes = await pool.query(
      `SELECT COUNT(*)::bigint AS maintenance_operational_topups_count FROM maintenance_operational_topups`
    );

    const rowsRes = await pool.query(
      `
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
        t.updated_at
      FROM maintenance_operational_topups t
      LEFT JOIN technician tech ON tech.id = t.requested_by
      ORDER BY t.created_at DESC NULLS LAST
      LIMIT $1;
      `,
      [limit]
    );

    return NextResponse.json({
      data: {
        maintenance_operational_topups_count: Number(
          countRes.rows?.[0]?.maintenance_operational_topups_count || 0
        ),
        rows: rowsRes.rows,
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Failed to fetch topups count" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const client = await getPool().connect();
  try {
    const { user, error } = await readAuthFromRequestPerUserAsync(req);
    if (error || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const role = normalizeRoleName(user.role);
    if (!(role === "super admin" || role === "superadmin")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await req.json().catch(() => ({}));
    const password = typeof body?.password === "string" ? body.password : "";

    if (!password) {
      return NextResponse.json(
        { error: "password is required" },
        { status: 400 }
      );
    }

    const dbUser = await findUserById(user.id);
    if (!dbUser) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const ok = await verifyPasswordBcrypt(password, dbUser.password);
    if (!ok) {
      return NextResponse.json({ error: "Password salah" }, { status: 401 });
    }

    await client.query("BEGIN");

    const beforeTopups = await client.query(
      `SELECT COUNT(*)::bigint AS cnt FROM maintenance_operational_topups`
    );

    await client.query(`DELETE FROM maintenance_operational_balance_mutations`);
    await client.query(`DELETE FROM maintenance_operational_topups`);
    await client.query(`UPDATE maintenance_operational_balances SET balance = 0, updated_at = NOW()`);

    await client.query("COMMIT");

    return NextResponse.json({
      success: true,
      deleted: {
        maintenance_operational_topups: Number(beforeTopups.rows?.[0]?.cnt || 0),
      },
    });
  } catch (err: any) {
    try {
      await client.query("ROLLBACK");
    } catch {}

    return NextResponse.json(
      { error: err?.message || "Failed to reset topups" },
      { status: 500 }
    );
  } finally {
    client.release();
  }
}
