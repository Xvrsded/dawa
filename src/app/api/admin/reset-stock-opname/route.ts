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
    const scopeParam = String(url.searchParams.get("scope") || "all")
      .toLowerCase()
      .trim();
    const scope =
      scopeParam === "outlet" || scopeParam === "warehouse" || scopeParam === "all"
        ? scopeParam
        : "all";
    const limit = Number.isFinite(limitParam)
      ? Math.max(1, Math.min(200, limitParam))
      : 50;

    const countsRes = await pool.query(
      `
      SELECT
        (SELECT COUNT(*)::bigint FROM stock_opname_session) AS stock_opname_session_count,
        (SELECT COUNT(*)::bigint FROM stock_opname) AS stock_opname_count,
        (SELECT COUNT(*)::bigint FROM stock_opname_item) AS stock_opname_item_count,
        (SELECT COUNT(*)::bigint FROM stock_opname_warehouse) AS stock_opname_warehouse_count,
        (SELECT COUNT(*)::bigint FROM stock_opname_warehouse_item) AS stock_opname_warehouse_item_count
      `
    );

    const outletRowsSql = `
      SELECT
        'outlet'::text AS scope,
        so.id,
        so.outlet_id,
        o.name AS outlet_name,
        NULL::uuid AS warehouse_id,
        NULL::text AS warehouse_name,
        so.opname_type,
        so.status,
        sos.opname_date,
        NULL::date AS period,
        so.note,
        so.created_at
      FROM stock_opname so
      LEFT JOIN outlet o ON o.id = so.outlet_id
      LEFT JOIN stock_opname_session sos ON sos.id = so.stock_opname_session_id
    `;

    const warehouseRowsSql = `
      SELECT
        'warehouse'::text AS scope,
        sow.id,
        NULL::uuid AS outlet_id,
        NULL::text AS outlet_name,
        sow.warehouse_id,
        w.name AS warehouse_name,
        NULL::text AS opname_type,
        NULL::text AS status,
        NULL::date AS opname_date,
        sow.period,
        sow.note,
        sow.created_at
      FROM stock_opname_warehouse sow
      LEFT JOIN warehouse w ON w.id = sow.warehouse_id
    `;

    let rowsSql = "";
    if (scope === "outlet") {
      rowsSql = `SELECT * FROM (${outletRowsSql}) x ORDER BY x.created_at DESC NULLS LAST LIMIT $1;`;
    } else if (scope === "warehouse") {
      rowsSql = `SELECT * FROM (${warehouseRowsSql}) x ORDER BY x.created_at DESC NULLS LAST LIMIT $1;`;
    } else {
      rowsSql = `
        SELECT * FROM (
          ${outletRowsSql}
          UNION ALL
          ${warehouseRowsSql}
        ) x
        ORDER BY x.created_at DESC NULLS LAST
        LIMIT $1;
      `;
    }

    const rowsRes = await pool.query(rowsSql, [limit]);

    return NextResponse.json({
      data: {
        counts: {
          stock_opname_session_count: Number(
            countsRes.rows?.[0]?.stock_opname_session_count || 0
          ),
          stock_opname_count: Number(countsRes.rows?.[0]?.stock_opname_count || 0),
          stock_opname_item_count: Number(
            countsRes.rows?.[0]?.stock_opname_item_count || 0
          ),
          stock_opname_warehouse_count: Number(
            countsRes.rows?.[0]?.stock_opname_warehouse_count || 0
          ),
          stock_opname_warehouse_item_count: Number(
            countsRes.rows?.[0]?.stock_opname_warehouse_item_count || 0
          ),
        },
        rows: rowsRes.rows,
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Failed to fetch stock opname counts" },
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
    const idParam = typeof body?.id === "string" ? body.id : null;
    const idsParam = Array.isArray(body?.ids) ? body.ids : null;
    const scopeParam = String(body?.scope || "all").toLowerCase().trim();
    const scope =
      scopeParam === "outlet" || scopeParam === "warehouse" || scopeParam === "all"
        ? scopeParam
        : "all";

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

    const beforeCounts = await client.query(
      `
      SELECT
        (SELECT COUNT(*)::bigint FROM stock_opname_session) AS stock_opname_session_count,
        (SELECT COUNT(*)::bigint FROM stock_opname) AS stock_opname_count,
        (SELECT COUNT(*)::bigint FROM stock_opname_item) AS stock_opname_item_count,
        (SELECT COUNT(*)::bigint FROM stock_opname_warehouse) AS stock_opname_warehouse_count,
        (SELECT COUNT(*)::bigint FROM stock_opname_warehouse_item) AS stock_opname_warehouse_item_count
      `
    );

    if (idsParam && idsParam.length > 0) {
      await client.query(`DELETE FROM stock_opname_item WHERE stock_opname_id = ANY($1)`, [idsParam]);
      await client.query(`DELETE FROM stock_opname WHERE id = ANY($1)`, [idsParam]);
      await client.query(`DELETE FROM stock_opname_warehouse_item WHERE stock_opname_warehouse_id = ANY($1)`, [idsParam]);
      await client.query(`DELETE FROM stock_opname_warehouse WHERE id = ANY($1)`, [idsParam]);
      await client.query(`DELETE FROM stock_opname_session WHERE id NOT IN (SELECT stock_opname_session_id FROM stock_opname)`);
    } else if (idParam) {
      if (scope === "outlet") {
        await client.query(`DELETE FROM stock_opname_item WHERE stock_opname_id = $1`, [idParam]);
        await client.query(`DELETE FROM stock_opname WHERE id = $1`, [idParam]);
        // Clean up orphaned session if any
        await client.query(`DELETE FROM stock_opname_session WHERE id NOT IN (SELECT stock_opname_session_id FROM stock_opname)`);
      } else if (scope === "warehouse") {
        await client.query(`DELETE FROM stock_opname_warehouse_item WHERE stock_opname_warehouse_id = $1`, [idParam]);
        await client.query(`DELETE FROM stock_opname_warehouse WHERE id = $1`, [idParam]);
      } else {
        // try both
        await client.query(`DELETE FROM stock_opname_item WHERE stock_opname_id = $1`, [idParam]);
        await client.query(`DELETE FROM stock_opname WHERE id = $1`, [idParam]);
        await client.query(`DELETE FROM stock_opname_warehouse_item WHERE stock_opname_warehouse_id = $1`, [idParam]);
        await client.query(`DELETE FROM stock_opname_warehouse WHERE id = $1`, [idParam]);
        await client.query(`DELETE FROM stock_opname_session WHERE id NOT IN (SELECT stock_opname_session_id FROM stock_opname)`);
      }
    } else {
      if (scope === "outlet" || scope === "all") {
        await client.query(`DELETE FROM stock_opname_item`);
        await client.query(`DELETE FROM stock_opname`);
        await client.query(`DELETE FROM stock_opname_session`);
      }

      if (scope === "warehouse" || scope === "all") {
        await client.query(`DELETE FROM stock_opname_warehouse_item`);
        await client.query(`DELETE FROM stock_opname_warehouse`);
      }
    }

    await client.query("COMMIT");

    return NextResponse.json({
      success: true,
      deleted: {
        stock_opname_session:
          scope === "warehouse"
            ? 0
            : Number(beforeCounts.rows?.[0]?.stock_opname_session_count || 0),
        stock_opname:
          scope === "warehouse"
            ? 0
            : Number(beforeCounts.rows?.[0]?.stock_opname_count || 0),
        stock_opname_item:
          scope === "warehouse"
            ? 0
            : Number(beforeCounts.rows?.[0]?.stock_opname_item_count || 0),
        stock_opname_warehouse:
          scope === "outlet"
            ? 0
            : Number(beforeCounts.rows?.[0]?.stock_opname_warehouse_count || 0),
        stock_opname_warehouse_item:
          scope === "outlet"
            ? 0
            : Number(beforeCounts.rows?.[0]?.stock_opname_warehouse_item_count || 0),
      },
    });
  } catch (err: any) {
    try {
      await client.query("ROLLBACK");
    } catch {}

    return NextResponse.json(
      { error: err?.message || "Failed to reset stock opname" },
      { status: 500 }
    );
  } finally {
    client.release();
  }
}
