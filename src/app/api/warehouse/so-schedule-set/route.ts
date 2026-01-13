import { NextResponse } from "next/server";
import { getPool } from "@/lib/database";

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const { so_category, active_schedule_type } = body || {};

    const soCategory = typeof so_category === "string" ? so_category.trim() : "";
    const scheduleType =
      typeof active_schedule_type === "string" ? active_schedule_type.trim() : "";

    if (!soCategory || !scheduleType) {
      return NextResponse.json(
        {
          success: false,
          message: "so_category dan active_schedule_type wajib diisi",
        },
        { status: 400 }
      );
    }

    const pool = getPool();

    const result = await pool.query(
      `
      INSERT INTO stock_opname_schedule_setting (so_category, active_schedule_type, updated_at)
      VALUES ($1, $2, NOW())
      ON CONFLICT (so_category)
      DO UPDATE SET
        active_schedule_type = EXCLUDED.active_schedule_type,
        updated_at = NOW()
      RETURNING id, so_category, active_schedule_type, updated_at
    `,
      [soCategory, scheduleType]
    );

    return NextResponse.json({
      success: true,
      data: result.rows[0],
    });
  } catch (error: any) {
    console.error("Error saving stock_opname_schedule_setting:", error);
    return NextResponse.json(
      {
        success: false,
        message: "Gagal menyimpan pengaturan jadwal SO",
        error: error?.message || String(error),
      },
      { status: 500 }
    );
  }
}

