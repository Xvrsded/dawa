import { NextResponse } from "next/server";
import { getPool } from "@/lib/database";

export async function GET(_req: Request) {
  try {
    const pool = getPool();

    const query = `
      SELECT id, tolerance_days, note, created_at, updated_at
      FROM stock_opname_tolerance_setting
      ORDER BY tolerance_days ASC
    `;

    const { rows } = await pool.query(query);

    return NextResponse.json({
      success: true,
      data: rows,
    });
  } catch (error: any) {
    console.error("Error fetching tolerance settings:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to fetch tolerance settings",
        error: error?.message ?? "Unknown error",
      },
      { status: 500 }
    );
  }
}
