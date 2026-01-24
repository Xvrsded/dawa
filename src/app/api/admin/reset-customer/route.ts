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

    const role = normalizeRoleName(user.role);
    if (!(role === "super admin" || role === "superadmin")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const pool = getPool();
    const url = new URL(req.url);
    const limitParam = Number(url.searchParams.get("limit") || 50);
    const limit = Number.isFinite(limitParam)
      ? Math.max(1, Math.min(200, limitParam))
      : 50;

    const countRes = await pool.query(
      `SELECT COUNT(*)::bigint AS customer_count FROM customer`
    );

    const rowsRes = await pool.query(
      `
      SELECT
        c.id,
        c.full_name,
        c.wa_number,
        c.created_at,
        c.updated_at
      FROM customer c
      ORDER BY c.created_at DESC NULLS LAST
      LIMIT $1;
      `,
      [limit]
    );

    return NextResponse.json({
      data: {
        customer_count: Number(countRes.rows?.[0]?.customer_count || 0),
        rows: rowsRes.rows,
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Failed to fetch customer count" },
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

    const beforeCustomers = await client.query(
      `SELECT COUNT(*)::bigint AS cnt FROM customer`
    );

    // Detach FK references first
    const updatedTx = await client.query(
      `UPDATE transaction SET customer_id = NULL WHERE customer_id IS NOT NULL`
    );

    await client.query(`DELETE FROM customer`);

    await client.query("COMMIT");

    return NextResponse.json({
      success: true,
      deleted: {
        customer: Number(beforeCustomers.rows?.[0]?.cnt || 0),
      },
      updated: {
        transaction_customer_cleared: Number(updatedTx.rowCount || 0),
      },
    });
  } catch (err: any) {
    try {
      await client.query("ROLLBACK");
    } catch {}

    return NextResponse.json(
      { error: err?.message || "Failed to reset customer" },
      { status: 500 }
    );
  } finally {
    client.release();
  }
}
