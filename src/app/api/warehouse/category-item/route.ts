import { NextResponse } from "next/server";
import { getPool } from "@/lib/database";

export async function GET() {
  try {
    const pool = getPool();

    const result = await pool.query(
      `
      SELECT
        id,
        name,
        created_at,
        updated_at
      FROM item_category
      ORDER BY name
    `
    );

    return NextResponse.json({
      success: true,
      data: result.rows,
    });
  } catch (error: any) {
    console.error("Error fetching warehouse categories:", error);
    return NextResponse.json(
      {
        success: false,
        message: "Gagal mengambil data kategori warehouse",
        error: error.message,
      },
      { status: 500 }
    );
  }
}

