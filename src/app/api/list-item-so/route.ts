import { NextResponse } from "next/server";
import { getPool } from "@/lib/database";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const soCategory = searchParams.get("so_category");

    const allowedCategories = new Set([
      "bahan_baku",
      "peralatan",
      "besar_rutin_bahan_baku",
      "besar_rutin_peralatan",
      "besar_khusus_bahan_baku",
      "besar_khusus_peralatan",
      // agregat per jenis besar
      "besar_rutin",
      "besar_khusus",
    ]);

    if (soCategory && !allowedCategories.has(soCategory)) {
      return NextResponse.json(
        {
          success: false,
          message: "so_category tidak valid",
        },
        { status: 400 }
      );
    }

    const pool = getPool();

    let query = `
      SELECT 
        i.id,
        i.name AS name,
        u.id AS unit_id,
        u.name AS unit_name,
        ir.so_category
      FROM item_required_so ir
      JOIN item i ON i.id = ir.item_id
      LEFT JOIN unit u ON i.unit_id = u.id
    `;

    const values: any[] = [];

    if (soCategory) {
      if (soCategory === "besar_rutin") {
        query += ` WHERE ir.so_category IN ($1, $2)`;
        values.push("besar_rutin_bahan_baku", "besar_rutin_peralatan");
      } else if (soCategory === "besar_khusus") {
        query += ` WHERE ir.so_category IN ($1, $2)`;
        values.push("besar_khusus_bahan_baku", "besar_khusus_peralatan");
      } else {
        query += ` WHERE ir.so_category = $1`;
        values.push(soCategory);
      }
    }

    query += ` ORDER BY i.name ASC`;

    const result = await pool.query(query, values);

    return NextResponse.json({
      success: true,
      filter: soCategory || "ALL",
      data: result.rows,
    });

  } catch (error: any) {
    console.error("Error fetching list-item-so:", error);
    return NextResponse.json(
      {
        success: false,
        message: "Gagal mengambil data item untuk Stock Opname",
        error: error.message,
      },
      { status: 500 }
    );
  }
}
