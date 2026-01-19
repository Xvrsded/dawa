import { NextResponse } from "next/server";
import { getPool } from "@/lib/database";

// GET /api/warehouse/stock
// Optional query: ?warehouse_id=UUID
export async function GET(req: Request) {
  try {
    const pool = getPool();

    const { searchParams } = new URL(req.url);
    const warehouseId = searchParams.get("warehouse_id");

    const values: any[] = [];
    let whereClause = "";

    if (warehouseId) {
      whereClause = "WHERE ws.warehouse_id = $1";
      values.push(warehouseId);
    }

    const query = `
      SELECT
        ws.id,
        ws.warehouse_id,
        w.name AS warehouse_name,
        NULL::uuid AS outlet_id,
        ws.item_id,
        i.name AS item_name,
        i.sku,
        i.image,
        COALESCE(iws.safety_stock, 0) AS safety_stock,
        i.item_category_id,
        ic.name AS category_name,
        ws.qty AS current_stock,
        u.id AS unit_id,
        u.name AS unit_name,
        ws.created_at,
        ws.updated_at
      FROM warehouse_stock ws
      LEFT JOIN warehouse w ON w.id = ws.warehouse_id
      LEFT JOIN item i ON i.id = ws.item_id
      LEFT JOIN unit u ON i.unit_id = u.id
      LEFT JOIN item_category ic ON i.item_category_id = ic.id
      LEFT JOIN item_warehouse_safety_stock iws
        ON iws.item_id = i.id AND iws.warehouse_id = ws.warehouse_id
      ${whereClause}
      ORDER BY ic.name NULLS LAST, i.name;
    `;

    const result = await pool.query(query, values);

    return NextResponse.json({
      success: true,
      data: result.rows,
    });
  } catch (error: any) {
    console.error("Error fetching warehouse stock data:", error);
    return NextResponse.json(
      {
        success: false,
        message: "Gagal mengambil data stok warehouse",
        error: error.message,
      },
      { status: 500 }
    );
  }
}
