import { NextRequest, NextResponse } from "next/server";
import { getPool } from "@/lib/database";

export async function POST(req: NextRequest) {
  try {
    const pool = getPool();

    let payload: any = {};
    try {
      payload = await req.json();
    } catch {
      payload = {};
    }

    const rawTolerance = payload?.tolerance_days;
    const hasTolerance = rawTolerance !== undefined && rawTolerance !== null;

    // Jika tidak kirim tolerance_days yang valid, hanya baca setting yang ada.
    if (!hasTolerance || Number.isNaN(Number(rawTolerance))) {
      const existing = await pool.query(
        `SELECT id, tolerance_days, note, created_at, updated_at
         FROM stock_opname_tolerance_setting
         ORDER BY created_at ASC
         LIMIT 1`
      );

      if (existing.rowCount === 0) {
        return NextResponse.json({
          success: true,
          data: null,
        });
      }

      return NextResponse.json({
        success: true,
        data: existing.rows[0],
      });
    }

    const toleranceDays = Number(rawTolerance);

    if (!Number.isInteger(toleranceDays) || toleranceDays < 0) {
      return NextResponse.json(
        {
          success: false,
          message: "tolerance_days harus bilangan bulat >= 0",
        },
        { status: 400 }
      );
    }

    const note: string | null =
      typeof payload?.note === "string" && payload.note.trim().length > 0
        ? payload.note.trim()
        : null;

    // Upsert satu baris global di stock_opname_tolerance_setting
    const existing = await pool.query(
      `SELECT id FROM stock_opname_tolerance_setting ORDER BY created_at ASC LIMIT 1`
    );

    let saved;
    if (existing.rowCount === 0) {
      saved = await pool.query(
        `INSERT INTO stock_opname_tolerance_setting (tolerance_days, note)
         VALUES ($1, $2)
         RETURNING id, tolerance_days, note, created_at, updated_at`,
        [toleranceDays, note]
      );
    } else {
      const id = existing.rows[0].id;
      saved = await pool.query(
        `UPDATE stock_opname_tolerance_setting
         SET tolerance_days = $1,
             note = $2,
             updated_at = NOW()
         WHERE id = $3
         RETURNING id, tolerance_days, note, created_at, updated_at`,
        [toleranceDays, note, id]
      );
    }

    return NextResponse.json({
      success: true,
      data: saved.rows[0],
    });
  } catch (error: any) {
    console.error("❌ POST /api/warehouse/so-tolerance error:", error);
    return NextResponse.json(
      {
        success: false,
        message: "Internal Server Error",
      },
      { status: 500 }
    );
  }
}

