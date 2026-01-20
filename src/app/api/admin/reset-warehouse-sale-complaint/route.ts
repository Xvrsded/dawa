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

    const countComplaintRes = await pool.query(
      `SELECT COUNT(*)::bigint AS complaint_count FROM warehouse_sale_complaint`
    );
    const countItemRes = await pool.query(
      `SELECT COUNT(*)::bigint AS complaint_item_count FROM warehouse_sale_complaint_item`
    );

    const rowsRes = await pool.query(
      `
      SELECT
        wsc.id,
        wsc.warehouse_sale_id,
        wsc.outlet_id,
        o.name AS outlet_name,
        w.name AS warehouse_name,
        wsc.status,
        wsc.sale_date,
        wsc.created_at,
        wsc.updated_at
      FROM warehouse_sale_complaint wsc
      JOIN outlet o ON o.id = wsc.outlet_id
      JOIN warehouse_sale ws ON ws.id = wsc.warehouse_sale_id
      JOIN warehouse w ON w.id = ws.warehouse_id
      ORDER BY wsc.created_at DESC NULLS LAST
      LIMIT $1;
      `,
      [limit]
    );

    return NextResponse.json({
      data: {
        complaint_count: Number(countComplaintRes.rows?.[0]?.complaint_count || 0),
        complaint_item_count: Number(
          countItemRes.rows?.[0]?.complaint_item_count || 0
        ),
        rows: rowsRes.rows,
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Failed to fetch warehouse sale complaint" },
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

    const beforeComplaint = await client.query(
      `SELECT COUNT(*)::bigint AS cnt FROM warehouse_sale_complaint`
    );
    const beforeItem = await client.query(
      `SELECT COUNT(*)::bigint AS cnt FROM warehouse_sale_complaint_item`
    );

    await client.query(`DELETE FROM warehouse_sale_complaint`);

    await client.query("COMMIT");

    return NextResponse.json({
      success: true,
      deleted: {
        warehouse_sale_complaint: Number(beforeComplaint.rows?.[0]?.cnt || 0),
        warehouse_sale_complaint_item: Number(beforeItem.rows?.[0]?.cnt || 0),
      },
    });
  } catch (err: any) {
    try {
      await client.query("ROLLBACK");
    } catch {}

    return NextResponse.json(
      { error: err?.message || "Failed to reset warehouse sale complaint" },
      { status: 500 }
    );
  } finally {
    client.release();
  }
}
