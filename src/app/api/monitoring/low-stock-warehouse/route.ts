import { NextRequest, NextResponse } from "next/server";
import { getPool } from "@/lib/database";
import { readAuthFromRequestPerUserAsync } from "@/lib/auth";

async function getPrimaryWarehouseIdForUser(userId: string) {
  const pool = getPool();
  const waRes = await pool.query(
    `SELECT w.id
       FROM warehouse_admin wa
       JOIN warehouse w ON w.id = wa.warehouse_id
      WHERE wa.user_id = $1
        AND COALESCE(wa.archived, FALSE) = FALSE
      ORDER BY w.created_at ASC
      LIMIT 1`,
    [userId]
  );
  return (waRes.rows[0]?.id as string | undefined) || null;
}

export async function GET(req: NextRequest) {
  try {
    const pool = getPool();
    const { searchParams } = new URL(req.url);

    const { user, error } = await readAuthFromRequestPerUserAsync(req);
    if (error || !user) {
      return NextResponse.json(
        { success: false, data: [], error: "Unauthorized" },
        { status: 401 }
      );
    }

    // Ensure item.is_deleted exists (compat)
    try {
      await pool.query(
        `ALTER TABLE item ADD COLUMN IF NOT EXISTS is_deleted BOOLEAN DEFAULT FALSE`
      );
    } catch {}

    // Ensure compatibility: warehouse safety stock table may not yet have archived column
    try {
      await pool.query(
        `ALTER TABLE item_warehouse_safety_stock ADD COLUMN IF NOT EXISTS archived BOOLEAN DEFAULT FALSE`
      );
    } catch {}

    const warehouseId = await getPrimaryWarehouseIdForUser(user.id);

    const limitParam = searchParams.get("limit");
    const limit = Math.max(1, Math.min(50, Number(limitParam || 10) || 10));

    const result = await pool.query(
      `
      SELECT
        wi.warehouse_id,
        COALESCE(w.name, '-') AS warehouse_name,
        i.id AS item_id,
        COALESCE(i.name, '-') AS item_name,
        i.sku,
        COALESCE(iwss.safety_stock, 0) AS safety_stock,
        COALESCE(stock_sum.qty, 0) AS qty,
        u.name AS unit_name
      FROM warehouse_item wi
      JOIN item i ON i.id = wi.item_id
      LEFT JOIN warehouse w ON w.id = wi.warehouse_id
      LEFT JOIN item_warehouse_safety_stock iwss
        ON iwss.warehouse_id = wi.warehouse_id
       AND iwss.item_id = wi.item_id
       AND COALESCE(iwss.archived, FALSE) = FALSE
      LEFT JOIN unit u ON u.id = i.unit_id
      LEFT JOIN LATERAL (
        SELECT SUM(ws2.qty) AS qty
        FROM warehouse_stock ws2
        WHERE ws2.warehouse_id = wi.warehouse_id
          AND ws2.item_id = wi.item_id
          AND COALESCE(ws2.archived, FALSE) = FALSE
      ) stock_sum ON TRUE
      WHERE ($1::uuid IS NULL OR wi.warehouse_id = $1)
        AND COALESCE(wi.archived, FALSE) = FALSE
        AND COALESCE(w.archived, FALSE) = FALSE
        AND COALESCE(i.archived, FALSE) = FALSE
        AND COALESCE(i.is_deleted, FALSE) = FALSE
        AND COALESCE(iwss.safety_stock, 0) > 0
        AND COALESCE(stock_sum.qty, 0) < COALESCE(iwss.safety_stock, 0)
      GROUP BY wi.warehouse_id, w.name, i.id, i.name, i.sku, iwss.safety_stock, stock_sum.qty, u.name
      ORDER BY COALESCE(stock_sum.qty, 0) ASC, i.name ASC
      LIMIT $2;
      `,
      [warehouseId, limit]
    );

    return NextResponse.json({
      success: true,
      data: result.rows.map((r: any) => ({
        warehouse_id: r.warehouse_id,
        warehouse_name: r.warehouse_name,
        item_id: r.item_id,
        item_name: r.item_name,
        sku: r.sku,
        safety_stock: Number(r.safety_stock || 0),
        qty: Number(r.qty || 0),
        unit_name: r.unit_name || null,
      })),
    });
  } catch (err: any) {
    console.error("/api/monitoring/low-stock-warehouse error", err);
    return NextResponse.json(
      {
        success: false,
        data: [],
        error: err?.message || "Unknown error",
      },
      { status: 500 }
    );
  }
}
