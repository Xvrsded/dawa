import { NextRequest, NextResponse } from "next/server";
import { getPool } from "@/lib/database";
import { findUserById, readAuthFromRequestPerUserAsync, verifyPasswordBcrypt } from "@/lib/auth";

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
    const sql = `
      SELECT DISTINCT ON (b.technician_id)
        b.id,
        b.technician_id,
        tech.full_name AS technician_name,
        tech.wa_number AS technician_wa_number,
        b.balance,
        b.updated_at
      FROM maintenance_operational_balances b
      LEFT JOIN technician tech ON tech.id = b.technician_id
      ORDER BY b.technician_id, b.updated_at DESC NULLS LAST;
    `;

    const res = await pool.query(sql);
    return NextResponse.json({ data: res.rows });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Failed to fetch balances" },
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
    const balanceId = typeof body?.balanceId === "string" ? body.balanceId : "";
    const password = typeof body?.password === "string" ? body.password : "";

    if (!balanceId || !password) {
      return NextResponse.json(
        { error: "balanceId and password are required" },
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

    const balRes = await client.query(
      `SELECT id, technician_id, balance FROM maintenance_operational_balances WHERE id = $1 FOR UPDATE`,
      [balanceId]
    );

    if (balRes.rowCount === 0) {
      await client.query("ROLLBACK");
      return NextResponse.json({ error: "Balance not found" }, { status: 404 });
    }

    await client.query(
      `UPDATE maintenance_operational_balances SET balance = 0, updated_at = NOW() WHERE id = $1`,
      [balanceId]
    );

    await client.query("COMMIT");

    return NextResponse.json({ success: true });
  } catch (err: any) {
    try {
      await client.query("ROLLBACK");
    } catch {}

    return NextResponse.json(
      { error: err?.message || "Failed to reset balance" },
      { status: 500 }
    );
  } finally {
    client.release();
  }
}
