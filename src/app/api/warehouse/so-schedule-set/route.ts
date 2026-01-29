import { NextResponse } from "next/server";
import { getPool } from "@/lib/database";

const ALLOWED_SCHEDULE_TYPES = new Set(["harian", "tanggal", "akhir_bulan"]);

function normalizeSoCategoryCode(raw: string | null): string {
  if (!raw) return "";
  const code = raw.trim();
  if (!code) return "";

  const lower = code.toLowerCase();
  if (lower === "peralatan") {
    return "peralatan_bulanan";
  }

  return code;
}

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const { so_category, active_schedule_type } = body || {};

    // so_category di-request dianggap sebagai master_stock_opname_category.code
    const soCategoryCode = normalizeSoCategoryCode(
      typeof so_category === "string" ? so_category : ""
    );
    const scheduleTypeRaw =
      typeof active_schedule_type === "string" ? active_schedule_type.trim() : "";

    if (!soCategoryCode || !scheduleTypeRaw) {
      return NextResponse.json(
        {
          success: false,
          message: "so_category dan active_schedule_type wajib diisi",
        },
        { status: 400 }
      );
    }

    const scheduleType = scheduleTypeRaw as string;
    if (!ALLOWED_SCHEDULE_TYPES.has(scheduleType)) {
      return NextResponse.json(
        {
          success: false,
          message: "active_schedule_type tidak valid",
        },
        { status: 400 }
      );
    }

    const pool = getPool();

    // Cari UUID kategori berdasarkan code
    const catRes = await pool.query(
      `SELECT id FROM master_stock_opname_category WHERE code = $1 AND archived = FALSE LIMIT 1`,
      [soCategoryCode]
    );

    if (catRes.rowCount === 0) {
      return NextResponse.json(
        {
          success: false,
          message: "Kategori SO tidak ditemukan untuk code tersebut",
        },
        { status: 400 }
      );
    }

    const soCategoryId = catRes.rows[0].id; // UUID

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
      [soCategoryId, scheduleType]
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

