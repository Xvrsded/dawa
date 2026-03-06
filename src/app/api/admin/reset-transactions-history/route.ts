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

    // Pagination parameters
    const pageParam = Number(url.searchParams.get("page") || 1);
    const page = Number.isFinite(pageParam) ? Math.max(1, pageParam) : 1;

    const limitParam = Number(url.searchParams.get("limit") || 10);
    const limit = Number.isFinite(limitParam)
      ? Math.max(1, Math.min(100, limitParam))
      : 10;

    const offset = (page - 1) * limit;

    const outletId = url.searchParams.get("outlet_id") || "";

    let countQuery = `SELECT COUNT(*)::bigint AS transaction_count FROM transaction`;
    let countParams: any[] = [];

    if (outletId) {
      countQuery += ` WHERE outlet_id = $1`;
      countParams.push(outletId);
    }

    const countRes = await pool.query(countQuery, countParams);

    // Fetch data with pagination
    let rowsQuery = `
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
    `;
    let rowsParams: any[] = [];

    if (outletId) {
      rowsQuery += ` WHERE t.outlet_id = $1`;
      rowsParams.push(outletId);
    }

    rowsQuery += ` ORDER BY t.created_at DESC NULLS LAST LIMIT $${rowsParams.length + 1} OFFSET $${rowsParams.length + 2}`;
    rowsParams.push(limit, offset);

    const rowsRes = await pool.query(rowsQuery, rowsParams);


    return NextResponse.json({
      data: {
        transaction_count: Number(
          countRes.rows?.[0]?.transaction_count || 0
        ),
        rows: rowsRes.rows,
        page,
        limit,
        total_pages: Math.ceil(
          Number(countRes.rows?.[0]?.transaction_count || 0) / limit
        ),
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
    const outletId = typeof body?.outlet_id === "string" ? body.outlet_id : "";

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

    let beforeCountQuery = `SELECT COUNT(*)::bigint AS cnt FROM transaction`;
    let deleteItemsQuery = `DELETE FROM transaction_item`;
    let deleteTxQuery = `DELETE FROM transaction`;
    let params: any[] = [];

    if (outletId) {
      beforeCountQuery += ` WHERE outlet_id = $1`;
      deleteItemsQuery = `DELETE FROM transaction_item WHERE transaction_id IN (SELECT id FROM transaction WHERE outlet_id = $1)`;
      deleteTxQuery += ` WHERE outlet_id = $1`;
      params.push(outletId);
    }

    const beforeCount = await client.query(beforeCountQuery, params);

    // Delete transaction items first due to foreign key constraints
    await client.query(deleteItemsQuery, params);
    // Then delete transactions
    await client.query(deleteTxQuery, params);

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
    } catch { }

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

    // Read body first (password + ids)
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

    let idsToDelete: string[] = [];

    if (typeof body?.id === "string" && body.id) {
      idsToDelete = [body.id];
    } else if (Array.isArray(body?.ids) && body.ids.length > 0) {
      idsToDelete = body.ids;
    }

    if (idsToDelete.length === 0) {
      return NextResponse.json({ error: "ID or IDs are required" }, { status: 400 });
    }

    await client.query("BEGIN");

    // Delete transaction items first due to foreign key constraints
    await client.query(`DELETE FROM transaction_item WHERE transaction_id = ANY($1)`, [idsToDelete]);

    // Then delete transactions
    const res = await client.query(`DELETE FROM transaction WHERE id = ANY($1)`, [idsToDelete]);

    if (res.rowCount === 0) {
      await client.query("ROLLBACK");
      if (idsToDelete.length === 1) {
        return NextResponse.json({ error: "Transaction not found" }, { status: 404 });
      }
    }

    await client.query("COMMIT");

    return NextResponse.json({ success: true, deleted_count: res.rowCount });
  } catch (err: any) {
    try { await client.query("ROLLBACK"); } catch { }
    return NextResponse.json(
      { error: err?.message || "Failed to delete transaction" },
      { status: 500 }
    );
  } finally {
    client.release();
  }
}
