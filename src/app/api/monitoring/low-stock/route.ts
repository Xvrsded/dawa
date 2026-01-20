import { NextRequest, NextResponse } from "next/server";
import { getPool } from "@/lib/database";
import { getOutletIdForUser, readAuthFromRequestPerUserAsync } from "@/lib/auth";

export async function GET(req: NextRequest) {
  try {
    const pool = getPool();
    const { searchParams } = new URL(req.url);

    const monitoringHeader = req.headers.get("x-monitoring-access");
    const monitoringGranted =
      req.cookies.get("monitoring_access_granted")?.value === "1" ||
      monitoringHeader === "1" ||
      monitoringHeader === "true";

    const auth = monitoringGranted
      ? ({ user: null as any, error: null as any } as any)
      : await readAuthFromRequestPerUserAsync(req);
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

    const userOutletId = user
      ? (user.outlet_id || (await getOutletIdForUser(user.id)))
      : null;
    const requestedOutletId = searchParams.get("outlet_id");

    const outletIdFilter = monitoringGranted
      ? requestedOutletId === null || requestedOutletId === "all" || requestedOutletId === ""
        ? null
        : requestedOutletId
      : requestedOutletId === null
      ? userOutletId
      : requestedOutletId === "all" || requestedOutletId === ""
      ? null
      : requestedOutletId;

    if (!monitoringGranted && outletIdFilter && userOutletId && outletIdFilter !== userOutletId) {
      return NextResponse.json(
        { success: false, data: [], error: "Forbidden" },
        { status: 403 }
      );
    }

    // Ensure compatibility: some environments may not yet have item.is_deleted
    try {
      await pool.query(
        `ALTER TABLE item ADD COLUMN IF NOT EXISTS is_deleted BOOLEAN DEFAULT FALSE`
      );
    } catch {}

    // Ensure compatibility: safety stock table may not yet have archived column
    try {
      await pool.query(
        `ALTER TABLE item_outlet_safety_stock ADD COLUMN IF NOT EXISTS archived BOOLEAN DEFAULT FALSE`
      );
    } catch {}

    const limitParam = searchParams.get("limit");
    const limit = Math.max(1, Math.min(200, Number(limitParam || 10) || 10));

    const result = await pool.query(
      `
      SELECT
        ioss.outlet_id AS warehouse_id,
        COALESCE(o.name, '-') AS warehouse_name,
        i.id AS item_id,
        COALESCE(i.name, '-') AS item_name,
        i.sku,
        COALESCE(ioss.safety_stock, 0) AS safety_stock,
        (COALESCE(last_opname.qty, 0) + COALESCE(shipped_sum.qty, 0)) AS qty,
        u.name AS unit_name
      FROM item_outlet_safety_stock ioss
      JOIN item i ON i.id = ioss.item_id
      LEFT JOIN outlet o ON o.id = ioss.outlet_id
      LEFT JOIN unit u ON u.id = i.unit_id
      LEFT JOIN LATERAL (
        SELECT
          COALESCE(soi.qty, 0) AS qty,
          so.created_at AS opname_created_at
        FROM stock_opname_item soi
        JOIN stock_opname so ON so.id = soi.stock_opname_id
        WHERE so.outlet_id = ioss.outlet_id
          AND soi.item_id = ioss.item_id
          AND COALESCE(so.archived, FALSE) = FALSE
          AND COALESCE(soi.archived, FALSE) = FALSE
          AND so.status = 'success'
          AND so.opname_type IN ('bahan_baku', 'besar_khusus', 'besar_rutin')
        ORDER BY so.created_at DESC
        LIMIT 1
      ) last_opname ON TRUE
      LEFT JOIN LATERAL (
        SELECT
          SUM(wsi.qty) AS qty
        FROM warehouse_sale_item wsi
        JOIN warehouse_sale ws ON ws.id = wsi.warehouse_sale_id
        WHERE ws.outlet_id = ioss.outlet_id
          AND wsi.item_id = ioss.item_id
          AND COALESCE(ws.archived, FALSE) = FALSE
          AND COALESCE(wsi.archived, FALSE) = FALSE
          AND ws.verification_status = 'diverifikasi'
          AND COALESCE(ws.verified_at, ws.created_at) > COALESCE(last_opname.opname_created_at, '1970-01-01'::timestamp)
      ) shipped_sum ON TRUE
      WHERE ($1::uuid IS NULL OR ioss.outlet_id = $1)
        AND COALESCE(ioss.archived, FALSE) = FALSE
        AND COALESCE(o.archived, FALSE) = FALSE
        AND COALESCE(i.archived, FALSE) = FALSE
        AND COALESCE(i.is_deleted, FALSE) = FALSE
        AND COALESCE(ioss.safety_stock, 0) > 0
        AND EXISTS (
          SELECT 1
          FROM stock_opname_item soi_exist
          JOIN stock_opname so_exist ON so_exist.id = soi_exist.stock_opname_id
          WHERE so_exist.outlet_id = ioss.outlet_id
            AND soi_exist.item_id = ioss.item_id
            AND COALESCE(so_exist.archived, FALSE) = FALSE
            AND COALESCE(soi_exist.archived, FALSE) = FALSE
            AND so_exist.status = 'success'
            AND so_exist.opname_type IN ('bahan_baku', 'besar_khusus', 'besar_rutin')
        )
        AND (COALESCE(last_opname.qty, 0) + COALESCE(shipped_sum.qty, 0)) < COALESCE(ioss.safety_stock, 0)
      ORDER BY (COALESCE(last_opname.qty, 0) + COALESCE(shipped_sum.qty, 0)) ASC, i.name ASC
      LIMIT $2;
      `,
      [outletIdFilter, limit]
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
  } catch (error: any) {
    console.error("/api/monitoring/low-stock error", error);
    return NextResponse.json(
      {
        success: false,
        data: [],
        error: error?.message || "Unknown error",
      },
      { status: 500 }
    );
  }
}
