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

    const monitoringHeader = req.headers.get("x-monitoring-access");
    const monitoringGranted =
      req.cookies.get("monitoring_access_granted")?.value === "1" ||
      monitoringHeader === "1" ||
      monitoringHeader === "true";

    const auth = monitoringGranted ? { user: null as any, error: null as any } : await readAuthFromRequestPerUserAsync(req);
    const user = auth.user;
    const error = auth.error;
    if (!monitoringGranted && (error || !user)) {
      return NextResponse.json(
        {
          success: false,
          data: [],
          error: "Unauthorized",
          debug: {
            hasCookie: !!req.cookies.get("monitoring_access_granted")?.value,
            header: monitoringHeader,
          },
        },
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

    const userIdForFilter = user?.id ? String(user.id) : null;
    const primaryWarehouseId = userIdForFilter ? await getPrimaryWarehouseIdForUser(userIdForFilter) : null;
    const requestedWarehouseId = searchParams.get("warehouse_id");

    const warehouseIdFilter =
      requestedWarehouseId === null
        ? primaryWarehouseId
        : requestedWarehouseId === "all" || requestedWarehouseId === ""
        ? null
        : requestedWarehouseId;

    if (!monitoringGranted && warehouseIdFilter && userIdForFilter) {
      const access = await pool.query(
        `SELECT 1
           FROM warehouse_admin wa
          WHERE wa.user_id = $1
            AND wa.warehouse_id = $2
            AND COALESCE(wa.archived, FALSE) = FALSE
          LIMIT 1`,
        [userIdForFilter, warehouseIdFilter]
      );
      if (!access.rows[0]) {
        return NextResponse.json(
          { success: false, data: [], error: "Forbidden" },
          { status: 403 }
        );
      }
    }

    const limitParam = searchParams.get("limit");
    const limit = Math.max(1, Math.min(200, Number(limitParam || 10) || 10));

    const result = await pool.query(
      `
      SELECT
        iwss.warehouse_id,
        COALESCE(w.name, '-') AS warehouse_name,
        i.id AS item_id,
        COALESCE(i.name, '-') AS item_name,
        i.sku,
        COALESCE(iwss.safety_stock, 0) AS safety_stock,
        COALESCE(stock_sum.qty, 0) AS qty,
        u.name AS unit_name
      FROM item_warehouse_safety_stock iwss
      JOIN item i ON i.id = iwss.item_id
      LEFT JOIN warehouse w ON w.id = iwss.warehouse_id
      LEFT JOIN unit u ON u.id = i.unit_id
      LEFT JOIN LATERAL (
        SELECT SUM(ws2.qty) AS qty
        FROM warehouse_stock ws2
        WHERE ws2.warehouse_id = iwss.warehouse_id
          AND ws2.item_id = iwss.item_id
          AND COALESCE(ws2.archived, FALSE) = FALSE
      ) stock_sum ON TRUE
      WHERE ($1::uuid IS NULL OR iwss.warehouse_id = $1)
        AND ($3::uuid IS NULL OR iwss.warehouse_id IN (
          SELECT wa2.warehouse_id
          FROM warehouse_admin wa2
          WHERE wa2.user_id = $3
            AND COALESCE(wa2.archived, FALSE) = FALSE
        ))
        AND COALESCE(iwss.archived, FALSE) = FALSE
        AND COALESCE(w.archived, FALSE) = FALSE
        AND COALESCE(i.archived, FALSE) = FALSE
        AND COALESCE(i.is_deleted, FALSE) = FALSE
        AND COALESCE(iwss.safety_stock, 0) > 0
        AND EXISTS (
          SELECT 1
          FROM warehouse_stock ws_exist
          WHERE ws_exist.warehouse_id = iwss.warehouse_id
            AND ws_exist.item_id = iwss.item_id
            AND COALESCE(ws_exist.archived, FALSE) = FALSE
        )
        AND COALESCE(stock_sum.qty, 0) < COALESCE(iwss.safety_stock, 0)
      ORDER BY COALESCE(stock_sum.qty, 0) ASC, i.name ASC
      LIMIT $2;
      `,
      [warehouseIdFilter, limit, userIdForFilter]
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
