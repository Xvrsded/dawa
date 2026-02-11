import { NextRequest, NextResponse } from "next/server";
import { getPool } from "@/lib/database";

// API untuk mengelola jadwal SO berbasis tabel stock_opname_date
// Catatan:
// - so_category sekarang menggunakan kode kategori (master_stock_opname_category.code)
//   misalnya: bahan_baku_harian, bahan_baku_mingguan, peralatan_bulanan, besar_rutin, besar_khusus
// - GET  /api/warehouse/so-date?so_category=<code>
// - POST /api/warehouse/so-date  (upsert per so_category code)

const ALLOWED_CATEGORIES = new Set([
  // kode lama
  "bahan_baku",
  "peralatan",
  "besar_rutin",
  "besar_khusus",
  // Kode baru yang dipakai di master-setting-so dan outlet
  "bahan_baku_harian",
  "bahan_baku_mingguan",
  "peralatan_bulanan",
]);

const ALLOWED_SCHEDULE_TYPES = new Set(["harian", "tanggal", "akhir_bulan"]);

const ALLOWED_DAY_OF_WEEK = new Set([
  "Senin",
  "Selasa",
  "Rabu",
  "Kamis",
  "Jumat",
  "Sabtu",
  "Minggu",
]);

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const rawCategory = searchParams.get("so_category") || searchParams.get("type");

    const pool = getPool();

    let result;

    if (rawCategory) {
      // Filter berdasarkan code kategori (string lookup di so_category), case-insensitive
      const code = String(rawCategory).trim().toLowerCase();
      result = await pool.query(
        `SELECT 
           d.id,
           d.so_category,
           c.code AS so_category_code,
           c.name AS so_category_name,
           d.schedule_type,
           d.day_of_week,
           d.day_of_month,
           d.end_of_month_day,
           d.is_active,
           d.created_at,
           d.updated_at
         FROM stock_opname_date d
         JOIN master_stock_opname_category c ON c.id = d.so_category
         WHERE LOWER(c.code) = $1
         ORDER BY c.code ASC, d.created_at ASC`,
        [code]
      );
    } else {
      // Tanpa filter: ambil semua jadwal
      result = await pool.query(
        `SELECT 
           d.id,
           d.so_category,
           c.code AS so_category_code,
           c.name AS so_category_name,
           d.schedule_type,
           d.day_of_week,
           d.day_of_month,
           d.end_of_month_day,
           d.is_active,
           d.created_at,
           d.updated_at
         FROM stock_opname_date d
         JOIN master_stock_opname_category c ON c.id = d.so_category
         ORDER BY c.code ASC, d.created_at ASC`
      );
    }

    return NextResponse.json({ success: true, data: result.rows });
  } catch (error: any) {
    console.error("Error fetching stock_opname_date via /api/warehouse/so-date:", error);
    return NextResponse.json(
      { success: false, message: "Gagal mengambil jadwal SO", error: error?.message || String(error) },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const {
      id,
      so_category,
      schedule_type,
      day_of_week,
      day_of_month,
      is_active,
    }: {
      id?: string;
      so_category?: string;
      schedule_type?: string;
      day_of_week?: string | null;
      day_of_month?: number | null;
      is_active?: boolean;
    } = body || {};

    // Mode 1: update hanya is_active berdasarkan id baris (per-row toggle)
    if (id && typeof is_active === "boolean" && !schedule_type) {
      const pool = getPool();
      const updateRow = await pool.query(
        `UPDATE stock_opname_date
         SET is_active = $2,
             updated_at = NOW()
         WHERE id = $1
         RETURNING id`,
        [id, is_active]
      );

      if (updateRow.rowCount === 0) {
        return NextResponse.json(
          { success: false, message: "Jadwal SO dengan id tersebut tidak ditemukan" },
          { status: 404 }
        );
      }

      return NextResponse.json({ success: true, data: updateRow.rows[0], mode: "updated_row_status" });
    }

    const cat = typeof so_category === "string" ? so_category.trim() : "";
    if (!cat || !ALLOWED_CATEGORIES.has(cat)) {
      return NextResponse.json(
        { success: false, message: "so_category tidak valid" },
        { status: 400 }
      );
    }

    const schType = typeof schedule_type === "string" ? schedule_type.trim() : "";

    // Jika schedule_type tidak dikirim dan hanya ingin ubah is_active, lakukan partial update
    if (!schType && typeof is_active === "boolean") {
      const pool = getPool();

      // Lookup category UUID from code
      const catRes = await pool.query(
        `SELECT id FROM master_stock_opname_category WHERE code = $1 LIMIT 1`,
        [cat]
      );

      if (catRes.rowCount === 0) {
        return NextResponse.json(
          { success: false, message: `Kategori '${cat}' tidak ditemukan di master_stock_opname_category` },
          { status: 400 }
        );
      }
      const catId = catRes.rows[0].id;

      const updateOnly = await pool.query(
        `UPDATE stock_opname_date
         SET is_active = $2,
             updated_at = NOW()
         WHERE so_category = $1
         RETURNING id`,
        [catId, is_active]
      );

      if (updateOnly.rowCount === 0) {
        return NextResponse.json(
          { success: false, message: "Jadwal SO untuk kategori ini tidak ditemukan" },
          { status: 404 }
        );
      }

      return NextResponse.json({ success: true, data: updateOnly.rows[0], mode: "updated_status" });
    }

    if (!schType || !ALLOWED_SCHEDULE_TYPES.has(schType)) {
      return NextResponse.json(
        { success: false, message: "schedule_type tidak valid" },
        { status: 400 }
      );
    }

    let dow: string | null = null;
    let dom: number | null = null;
    let eomDay: number | null = null;

    if (schType === "harian") {
      const rawDow = typeof day_of_week === "string" ? day_of_week.trim() : "";
      if (!rawDow || !ALLOWED_DAY_OF_WEEK.has(rawDow as any)) {
        return NextResponse.json(
          { success: false, message: "day_of_week wajib diisi dan harus salah satu hari Senin-Minggu" },
          { status: 400 }
        );
      }
      dow = rawDow;
      dom = null;
      eomDay = null;
    } else if (schType === "tanggal") {
      const rawDom =
        typeof day_of_month === "number" && Number.isFinite(day_of_month)
          ? day_of_month
          : null;
      if (!rawDom || rawDom < 1 || rawDom > 31) {
        return NextResponse.json(
          { success: false, message: "day_of_month wajib diisi antara 1-31 untuk schedule_type 'tanggal'" },
          { status: 400 }
        );
      }
      dom = rawDom;
      dow = null;
      eomDay = null;
    } else if (schType === "akhir_bulan") {
      // Untuk jadwal akhir_bulan, gunakan kolom end_of_month_day (28/29/30/31)
      const rawEom =
        typeof (body as any).end_of_month_day === "number" &&
          Number.isFinite((body as any).end_of_month_day)
          ? (body as any).end_of_month_day
          : null;

      if (!rawEom || ![28, 29, 30, 31].includes(rawEom)) {
        return NextResponse.json(
          {
            success: false,
            message:
              "end_of_month_day wajib diisi dan harus salah satu dari 28, 29, 30, atau 31 untuk schedule_type 'akhir_bulan'",
          },
          { status: 400 }
        );
      }

      dow = null;
      dom = null;
      eomDay = rawEom;
    }

    const active = typeof is_active === "boolean" ? is_active : true;

    const pool = getPool();

    // Lookup category UUID from code
    const catRes = await pool.query(
      `SELECT id FROM master_stock_opname_category WHERE code = $1 LIMIT 1`,
      [cat]
    );

    if (catRes.rowCount === 0) {
      return NextResponse.json(
        { success: false, message: `Kategori '${cat}' tidak ditemukan di master_stock_opname_category` },
        { status: 400 }
      );
    }
    const catId = catRes.rows[0].id;

    // Upsert manual per so_category (satu jadwal aktif per kategori)
    const existing = await pool.query(
      `SELECT id FROM stock_opname_date WHERE so_category = $1 ORDER BY created_at ASC LIMIT 1`,
      [catId]
    );

    if ((existing?.rowCount ?? 0) > 0) {
      const id = existing.rows[0].id;
      const updateRes = await pool.query(
        `UPDATE stock_opname_date
         SET schedule_type = $2,
             day_of_week = $3,
             day_of_month = $4,
             end_of_month_day = $5,
             is_active = $6,
             updated_at = NOW()
         WHERE id = $1
         RETURNING id`,
        [id, schType, dow, dom, eomDay, active]
      );

      return NextResponse.json({ success: true, data: updateRes.rows[0], mode: "updated" });
    }

    const insertRes = await pool.query(
      `INSERT INTO stock_opname_date (so_category, schedule_type, day_of_week, day_of_month, end_of_month_day, is_active, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, NOW(), NOW())
       RETURNING id`,
      [catId, schType, dow, dom, eomDay, active]
    );

    return NextResponse.json({ success: true, data: insertRes.rows[0], mode: "inserted" });
  } catch (error: any) {
    console.error("Error saving stock_opname_date via /api/warehouse/so-date:", error);
    return NextResponse.json(
      { success: false, message: "Gagal menyimpan jadwal SO", error: error?.message || String(error) },
      { status: 500 }
    );
  }
}
