import { NextResponse } from "next/server";
import { getPool } from "@/lib/database";

// GET: ambil semua data dari tabel menu_category
export async function GET() {
  try {
    const result = await getPool().query(`
      SELECT id, name, created_at, updated_at
      FROM menu_category
      ORDER BY created_at DESC
    `);

    return NextResponse.json({
      success: true,
      data: result.rows,
    });
  } catch (error: any) {
    console.error("Error fetching menu_category:", error);
    return NextResponse.json(
      { success: false, message: "Gagal mengambil data kategori menu", error: error.message },
      { status: 500 }
    );
  }
}
