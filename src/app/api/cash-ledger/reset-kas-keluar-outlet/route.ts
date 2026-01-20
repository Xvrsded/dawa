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
      `SELECT COUNT(*)::bigint AS cnt
       FROM cash_ledger cl
       JOIN cash_ledger_category clc ON clc.id = cl.cash_ledger_category_id
       WHERE clc.type = 'out'`
    );

    const rowsRes = await pool.query(
      `SELECT
         cl.id,
         cl.outlet_id,
         o.name AS outlet_name,
         cl.cash_ledger_category_id,
         clc.name AS category_name,
         cl.amount,
         cl.description,
         cl.file_attachment,
         cl.source_type,
         cl.created_at
       FROM cash_ledger cl
       JOIN cash_ledger_category clc ON clc.id = cl.cash_ledger_category_id
       LEFT JOIN outlet o ON o.id = cl.outlet_id
       WHERE clc.type = 'out'
       ORDER BY cl.created_at DESC
       LIMIT $1`,
      [limit]
    );

    return NextResponse.json({
      data: {
        cash_ledger_out_count: Number(countRes.rows?.[0]?.cnt || 0),
        rows: rowsRes.rows,
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Failed to fetch cash ledger out count" },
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

    const beforeCount = await client.query(
      `SELECT COUNT(*)::bigint AS cnt
       FROM cash_ledger cl
       JOIN cash_ledger_category clc ON clc.id = cl.cash_ledger_category_id
       WHERE clc.type = 'out'`
    );

    await client.query(
      `DELETE FROM cash_ledger cl
       USING cash_ledger_category clc
       WHERE cl.cash_ledger_category_id = clc.id
         AND clc.type = 'out'`
    );

    await client.query("COMMIT");

    return NextResponse.json({
      success: true,
      deleted: {
        cash_ledger_out: Number(beforeCount.rows?.[0]?.cnt || 0),
      },
    });
  } catch (err: any) {
    try {
      await client.query("ROLLBACK");
    } catch {}

    return NextResponse.json(
      { error: err?.message || "Failed to reset cash ledger out" },
      { status: 500 }
    );
  } finally {
    client.release();
  }
}
