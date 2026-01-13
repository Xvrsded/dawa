import { NextResponse } from "next/server";
import { getPool } from "@/lib/database";

export async function GET(_req: Request) {
  try {
    const pool = getPool();

    const query = `
      SELECT id, code, name, description, is_active, created_at, updated_at
      FROM stock_opname_special_category
      WHERE is_active = TRUE
      ORDER BY name ASC
    `;

    const { rows } = await pool.query(query);

    return NextResponse.json({
      success: true,
      data: rows,
    });
  } catch (error: any) {
    console.error("Error fetching special categories:", error);
    return NextResponse.json(
      {
        success: false,
        message: "Failed to fetch special categories",
        error: error?.message ?? "Unknown error",
      },
      { status: 500 }
    );
  }
}
