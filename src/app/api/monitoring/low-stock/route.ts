import { NextRequest, NextResponse } from "next/server";
import { getPool } from "@/lib/database";

export async function GET(req: NextRequest) {
  try {
    const pool = getPool();
    const { searchParams } = new URL(req.url);

    // Ensure compatibility: some environments may not yet have item.is_deleted
    try {
      await pool.query(
        `ALTER TABLE item ADD COLUMN IF NOT EXISTS is_deleted BOOLEAN DEFAULT FALSE`
      );
    } catch {}

    const limitParam = searchParams.get("limit");
    const limit = Math.max(1, Math.min(50, Number(limitParam || 10) || 10));

    const result = await pool.query(
      `
      SELECT
        ws.warehouse_id,
        COALESCE(w.name, '-') AS warehouse_name,
        i.id AS item_id,
        COALESCE(i.name, '-') AS item_name,
        i.sku,
        COALESCE(i.safety_stock, 0) AS safety_stock,
        COALESCE(ws.qty, 0) AS qty,
        u.name AS unit_name
      FROM warehouse_stock ws
      LEFT JOIN warehouse w ON w.id = ws.warehouse_id
      LEFT JOIN item i ON i.id = ws.item_id
      LEFT JOIN unit u ON u.id = i.unit_id
      WHERE COALESCE(ws.archived, FALSE) = FALSE
        AND COALESCE(w.archived, FALSE) = FALSE
        AND COALESCE(i.archived, FALSE) = FALSE
        AND COALESCE(i.is_deleted, FALSE) = FALSE
        AND COALESCE(i.safety_stock, 0) > 0
        AND COALESCE(ws.qty, 0) < COALESCE(i.safety_stock, 0)
      ORDER BY COALESCE(ws.qty, 0) ASC, i.name ASC
      LIMIT $1;
      `,
      [limit]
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
