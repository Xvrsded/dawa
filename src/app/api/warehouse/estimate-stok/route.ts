import { NextRequest, NextResponse } from "next/server";
import { getPool } from "@/lib/database";

export async function GET(req: NextRequest) {
  try {
    const pool = getPool();
    const { searchParams } = new URL(req.url);

    const outletId = searchParams.get("outlet_id");
    const from = searchParams.get("from");
    const to = searchParams.get("to");

    const values: any[] = [];
    const conditions: string[] = ["COALESCE(os.archived, FALSE) = FALSE"];

    if (outletId) {
      values.push(outletId);
      conditions.push(`os.outlet_id = $${values.length}`);
    }

    if (from) {
      values.push(from);
      const idx = values.length;
      conditions.push(
        `(DATE(os.created_at) >= $${idx} OR DATE(os.updated_at) >= $${idx})`
      );
    }

    if (to) {
      values.push(to);
      const idx = values.length;
      conditions.push(
        `(DATE(os.created_at) <= $${idx} OR DATE(os.updated_at) <= $${idx})`
      );
    }

    const whereClause =
      conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

    const query = `
      SELECT
        os.id,
        os.outlet_id,
        os.item_id,
        i.name AS item_name,
        COALESCE(os.sisa_stok, os.qty) AS remaining_stock,
        u.id AS unit_id,
        u.name AS unit_name,
        ic.name AS item_category_name,
        os.created_at,
        os.updated_at
      FROM outlet_stock os
      LEFT JOIN item i ON i.id = os.item_id
      LEFT JOIN unit u ON i.unit_id = u.id
      LEFT JOIN item_category ic ON i.item_category_id = ic.id
      ${whereClause}
      ORDER BY i.name ASC;
    `;

    const result = await pool.query(query, values);

    return NextResponse.json({
      success: true,
      data: result.rows,
    });
  } catch (error: any) {
    console.error("Error fetching estimate stock data:", error);
    return NextResponse.json(
      {
        success: false,
        message: "Gagal mengambil data estimate stok outlet",
        error: error?.message || String(error),
      },
      { status: 500 }
    );
  }
}