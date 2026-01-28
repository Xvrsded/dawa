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
      `SELECT COUNT(*)::bigint AS transaction_count FROM transaction`
    );

    // Fetch sample data for preview, ensuring we join correctly to get names
    const rowsRes = await pool.query(
      `
      SELECT
        t.id,
        t.order_number,
        o.name AS outlet_name,
        t.total_amount,
        t.status,
        t.created_at,
        t.payment_method_id,
        pm.name AS payment_method_name
      FROM transaction t
      LEFT JOIN outlet o ON o.id = t.outlet_id
      LEFT JOIN payment_method pm ON pm.id = t.payment_method_id
      ORDER BY t.created_at DESC NULLS LAST
      LIMIT $1;
      `,
      [limit]
    );

    return NextResponse.json({
      data: {
        transaction_count: Number(
          countRes.rows?.[0]?.transaction_count || 0
        ),
        rows: rowsRes.rows,
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Failed to fetch transaction count" },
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
      `SELECT COUNT(*)::bigint AS cnt FROM transaction`
    );

    // Delete transaction items first due to foreign key constraints
    await client.query(`DELETE FROM transaction_item`);
    // Then delete transactions
    await client.query(`DELETE FROM transaction`);

    await client.query("COMMIT");

    return NextResponse.json({
      success: true,
      deleted: {
        transactions: Number(beforeCount.rows?.[0]?.cnt || 0),
      },
    });
  } catch (err: any) {
    try {
      await client.query("ROLLBACK");
    } catch {}

    return NextResponse.json(
      { error: err?.message || "Failed to reset transactions" },
      { status: 500 }
    );
  } finally {
    client.release();
  }
}

export async function DELETE(req: NextRequest) {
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

    const url = new URL(req.url);
    const id = url.searchParams.get("id");

    if (!id) {
        return NextResponse.json({ error: "ID is required" }, { status: 400 });
    }

    await client.query("BEGIN");
    // Delete transaction items items first
    await client.query(`DELETE FROM transaction_item WHERE transaction_id = $1`, [id]);
    // Then delete transaction
    const res = await client.query(`DELETE FROM transaction WHERE id = $1`, [id]);
    
    if (res.rowCount === 0) {
        await client.query("ROLLBACK");
        return NextResponse.json({ error: "Transaction not found" }, { status: 404 });
    }

    await client.query("COMMIT");

    return NextResponse.json({ success: true });
  } catch (err: any) {
    try { await client.query("ROLLBACK"); } catch {}
    return NextResponse.json(
      { error: err?.message || "Failed to delete transaction" },
      { status: 500 }
    );
  } finally {
    client.release();
  }
}
