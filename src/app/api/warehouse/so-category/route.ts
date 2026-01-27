import { NextResponse } from "next/server";
import { getPool } from "@/lib/database";

// GET /api/warehouse/so-category
// Mengambil daftar master_stock_opname_category
export async function GET() {
  try {
    const pool = getPool();
    const result = await pool.query(
      `SELECT 
         id,
         code,
         name,
         description,
         default_frequency,
         is_active,
         created_at,
         updated_at
       FROM master_stock_opname_category
       WHERE archived = FALSE
       ORDER BY name ASC`
    );

    return NextResponse.json({ success: true, data: result.rows });
  } catch (error: any) {
    console.error("Error fetching master_stock_opname_category:", error);
    return NextResponse.json(
      {
        success: false,
        message: "Gagal mengambil kategori stock opname",
        error: error?.message || String(error),
      },
      { status: 500 }
    );
  }
}
