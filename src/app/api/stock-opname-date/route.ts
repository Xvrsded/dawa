import { NextResponse } from "next/server";
import { getPool } from "@/lib/database";

// Helper: convert Indonesian day name to JS getDay() number mapping
// JS getDay(): 0 = Minggu, 1 = Senin, ... 6 = Sabtu
const dayMap: Record<string, number> = {
  Senin: 1,
  Selasa: 2,
  Rabu: 3,
  Kamis: 4,
  Jumat: 5,
  Sabtu: 6,
  Minggu: 0,
};

// Helper: format date label to human readable Indonesian format
function formatLabel(dateString: string) {
  const dateObj = new Date(dateString);
  return dateObj.toLocaleDateString("id-ID", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}

// GET: ambil jadwal SO berdasarkan so_category + setting schedule (schema baru)
export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const soCategory = url.searchParams.get("so_category");

    if (!soCategory) {
      return NextResponse.json(
        {
          success: false,
          message: "so_category wajib diisi",
        },
        { status: 400 }
      );
    }

    const pool = getPool();

    // SPECIAL CASE: For besar-rutin, only use akhir_bulan schedule type
    if (soCategory === "besar_rutin") {
      const res = await pool.query(
        `
        SELECT id, end_of_month_day
        FROM stock_opname_date
        WHERE so_category = $1
          AND schedule_type = 'akhir_bulan'
          AND is_active = TRUE
        `,
        [soCategory]
      );

      const now = new Date();
      const year = now.getUTCFullYear();
      const month = now.getUTCMonth();
      const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();

      let chosenDay: number | null = null;
      let chosenId: string | null = null;

      for (const row of res.rows || []) {
        const v = row.end_of_month_day != null ? Number(row.end_of_month_day) : NaN;
        if (!Number.isFinite(v)) continue;
        // Pilih nilai terbesar yang masih berada dalam jumlah hari bulan ini
        if (v <= lastDay && (chosenDay === null || v > chosenDay)) {
          chosenDay = v;
          chosenId = String(row.id);
        }
      }

      if (chosenDay == null) {
        return NextResponse.json({
          success: true,
          mode: "akhir_bulan",
          data: [],
        });
      }

      const jsDate = new Date(Date.UTC(year, month, chosenDay));
      const iso = jsDate.toISOString();
      const dateOnly = iso.split("T")[0];

      return NextResponse.json({
        success: true,
        mode: "akhir_bulan",
        data: [
          {
            id: chosenId,
            date: dateOnly,
            label: formatLabel(iso),
          },
        ],
      });
    }

    // Ambil active_schedule_type (harian / tanggal) dari tabel setting
    const setting = await pool.query(
      `
      SELECT active_schedule_type
      FROM stock_opname_schedule_setting
      WHERE so_category = $1
      LIMIT 1
      `,
      [soCategory]
    );

    if (setting.rowCount === 0) {
      return NextResponse.json({
        success: false,
        message: "Schedule setting tidak ditemukan",
      });
    }

    const activeType: "harian" | "tanggal" | "akhir_bulan" =
      setting.rows[0].active_schedule_type;

    // CASE 1 — HARIAN: generate semua tanggal di bulan berjalan berdasarkan
    // semua baris stock_opname_date yang aktif dengan schedule_type = 'harian'.
    if (activeType === "harian") {
      const q = await pool.query(
        `
        SELECT id, day_of_week
        FROM stock_opname_date
        WHERE so_category = $1
          AND schedule_type = 'harian'
          AND is_active = TRUE
        `,
        [soCategory]
      );

      const rows = q.rows || [];
      const days = rows
        .map((row: any) => String(row.day_of_week))
        .filter((v) => !!v);

      if (days.length === 0) {
        return NextResponse.json({
          success: true,
          mode: "harian",
          data: [],
        });
      }

      const targetDays = new Set<number>();
      const idByDay = new Map<number, string>();
      for (const row of rows) {
        const d = String(row.day_of_week);
        const mapped = dayMap[d];
        if (typeof mapped === "number") {
          targetDays.add(mapped);
          // Jika ada lebih dari satu baris untuk hari yang sama,
          // baris terakhir akan menimpa id sebelumnya (diasumsikan jarang terjadi).
          idByDay.set(mapped, String(row.id));
        }
      }

      if (targetDays.size === 0) {
        return NextResponse.json({
          success: false,
          message: "Mapping hari tidak valid untuk kategori ini",
        });
      }

      const now = new Date();
      const year = now.getUTCFullYear();
      const month = now.getUTCMonth();
      const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();

      const generated: { id: string | null; date: string; label: string }[] = [];
      for (let d = 1; d <= lastDay; d++) {
        const jsDate = new Date(Date.UTC(year, month, d));
        const day = jsDate.getUTCDay();
        if (targetDays.has(day)) {
          const dateStr = jsDate.toISOString().split("T")[0];
          generated.push({
            id: idByDay.get(day) ?? null,
            date: dateStr,
            label: formatLabel(dateStr),
          });
        }
      }

      return NextResponse.json({ success: true, mode: "harian", data: generated });
    }

    // CASE 2 — AKHIR_BULAN: gunakan konfigurasi end_of_month_day untuk menentukan
    // satu tanggal SO di akhir bulan berjalan.
    if (activeType === "akhir_bulan") {
      const res = await pool.query(
        `
        SELECT id, end_of_month_day
        FROM stock_opname_date
        WHERE so_category = $1
          AND schedule_type = 'akhir_bulan'
          AND is_active = TRUE
        `,
        [soCategory]
      );

      const now = new Date();
      const year = now.getUTCFullYear();
      const month = now.getUTCMonth();
      const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();

      let chosenDay: number | null = null;
      let chosenId: string | null = null;

      for (const row of res.rows || []) {
        const v = row.end_of_month_day != null ? Number(row.end_of_month_day) : NaN;
        if (!Number.isFinite(v)) continue;
        // Pilih nilai terbesar yang masih berada dalam jumlah hari bulan ini
        if (v <= lastDay && (chosenDay === null || v > chosenDay)) {
          chosenDay = v;
          chosenId = String(row.id);
        }
      }

      if (chosenDay == null) {
        return NextResponse.json({
          success: true,
          mode: "akhir_bulan",
          data: [],
        });
      }

      const jsDate = new Date(Date.UTC(year, month, chosenDay));
      const iso = jsDate.toISOString();
      const dateOnly = iso.split("T")[0];

      return NextResponse.json({
        success: true,
        mode: "akhir_bulan",
        data: [
          {
            id: chosenId,
            date: dateOnly,
            label: formatLabel(iso),
          },
        ],
      });
    }

    // CASE 3 — TANGGAL: ambil semua baris aktif dengan schedule_type = 'tanggal'
    const res = await pool.query(
      `
      SELECT id, day_of_month
      FROM stock_opname_date
      WHERE so_category = $1
        AND schedule_type = 'tanggal'
        AND is_active = TRUE
      ORDER BY day_of_month ASC
      `,
      [soCategory]
    );

    const now = new Date();
    const year = now.getUTCFullYear();
    const month = now.getUTCMonth();

    const formatted = res.rows.map((row: any) => {
      const jsDate = new Date(Date.UTC(year, month, row.day_of_month));
      const iso = jsDate.toISOString();
      const dateOnly = iso.split("T")[0];
      return {
        id: row.id,
        date: dateOnly,
        label: formatLabel(iso),
      };
    });

    return NextResponse.json({ success: true, mode: activeType, data: formatted });
  } catch (error: any) {
    console.error("❌ GET stock_opname_date error:", error);
    return NextResponse.json(
      { success: false, message: "Internal Server Error" },
      { status: 500 }
    );
  }
}
