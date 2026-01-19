import { NextRequest, NextResponse } from "next/server";
import { getPool } from "@/lib/database";
import { getOutletIdForUser, readAuthFromRequestPerUserAsync } from "@/lib/auth";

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

    const outletId = user.outlet_id || (await getOutletIdForUser(user.id));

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
    const limit = Math.max(1, Math.min(50, Number(limitParam || 10) || 10));

    const result = await pool.query(
      `
      SELECT
        os.outlet_id AS warehouse_id,
        COALESCE(o.name, '-') AS warehouse_name,
        i.id AS item_id,
        COALESCE(i.name, '-') AS item_name,
        i.sku,
        COALESCE(ioss.safety_stock, 0) AS safety_stock,
        COALESCE(os.qty, 0) AS qty,
        u.name AS unit_name
      FROM outlet_stock os
      LEFT JOIN outlet o ON o.id = os.outlet_id
      LEFT JOIN item i ON i.id = os.item_id
      LEFT JOIN item_outlet_safety_stock ioss
        ON ioss.outlet_id = os.outlet_id
       AND ioss.item_id = os.item_id
       AND COALESCE(ioss.archived, FALSE) = FALSE
      LEFT JOIN unit u ON u.id = i.unit_id
      WHERE ($1::uuid IS NULL OR os.outlet_id = $1)
        AND COALESCE(os.archived, FALSE) = FALSE
        AND COALESCE(o.archived, FALSE) = FALSE
        AND COALESCE(i.archived, FALSE) = FALSE
        AND COALESCE(i.is_deleted, FALSE) = FALSE
        AND COALESCE(ioss.safety_stock, 0) > 0
        AND COALESCE(os.qty, 0) < COALESCE(ioss.safety_stock, 0)
      ORDER BY COALESCE(os.qty, 0) ASC, i.name ASC
      LIMIT $2;
      `,
      [outletId, limit]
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
