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
function formatLabel(dateString: string, isTolerance: boolean = false, toleranceDays: number = 0) {
  const dateObj = new Date(dateString);
  const baseLabel = dateObj.toLocaleDateString("id-ID", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric",
  });

  if (isTolerance) {
    return `${baseLabel} (Tolerance +${toleranceDays})`;
  }

  return baseLabel;
}

// GET: ambil jadwal SO berdasarkan code dari master_stock_opname_category

// function normalizeSoCategoryCode(raw: string | null): string {
//   if (!raw) return "";
//   const trimmed = raw.trim();
//   if (!trimmed) return "";
//
//   const lower = trimmed.toLowerCase();
//
//   // Mapping to match DB string values
//   if (lower === "bahan_baku_harian") {
//     return "bahan_baku";
//   }
//   if (lower === "peralatan_bulanan") {
//     return "peralatan";
//   }
//   // If user sends "bahan_baku" or "peralatan", keep it.
//
//   return trimmed; // Return original casing or lower? DB has 'bahan_baku' (lowercase) usually.
// }

function normalizeSoCategoryCode(raw: string | null): string {
  if (!raw) return "";
  const trimmed = raw.trim();
  if (!trimmed) return "";

  const lower = trimmed.toLowerCase();

  // Canonical codes are the "new" ones in master_stock_opname_category.
  // Keep new codes as-is, but map legacy codes to the new ones.
  if (lower === "bahan_baku") return "bahan_baku_harian";
  if (lower === "peralatan") return "peralatan_bulanan";

  return lower;
}

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    // Dukungan param lama: beberapa frontend masih kirim so_category / type
    const rawCode =
      url.searchParams.get("code") ||
      url.searchParams.get("so_category") ||
      url.searchParams.get("type");

    const code = normalizeSoCategoryCode(rawCode);

    if (!code) {
      return NextResponse.json(
        {
          success: false,
          message: "code stock opname wajib diisi",
        },
        { status: 400 }
      );
    }

    const pool = getPool();

    // Lookup category UUID from master table, because schedule tables store UUID.
    const catRes = await pool.query(
      `SELECT id FROM master_stock_opname_category WHERE LOWER(code) = $1 AND archived = FALSE LIMIT 1`,
      [code]
    );

    if (catRes.rowCount === 0) {
      return NextResponse.json(
        {
          success: false,
          message: `Kategori '${code}' tidak ditemukan di master_stock_opname_category`,
        },
        { status: 400 }
      );
    }

    const soCategory = String(catRes.rows[0].id);

    // Step 2: Ambil schedule setting untuk kategori ini
    let settingResult;
    try {
      settingResult = await pool.query(
        `
        SELECT active_schedule_type
        FROM stock_opname_schedule_setting
        WHERE so_category = $1
          AND archived = FALSE
        LIMIT 1
        `,
        [soCategory]
      );
    } catch (err: any) {
      console.warn("Table stock_opname_schedule_setting likely missing:", err.message);
      return NextResponse.json({
        success: false,
        message: "Schedule setting table not found or empty",
      });
    }

    if (settingResult.rowCount === 0) {
      return NextResponse.json({
        success: false,
        message: "Schedule setting tidak ditemukan untuk kategori ini",
      });
    }

    const activeType: "harian" | "tanggal" | "akhir_bulan" =
      settingResult.rows[0].active_schedule_type;

    // Step 3: Generate tanggal berdasarkan schedule type untuk 2 bulan (bulan ini & bulan depan)
    const now = new Date();
    const currentYear = now.getUTCFullYear();
    const currentMonth = now.getUTCMonth();

    // Generate untuk 2 bulan: bulan ini dan bulan depan
    let generatedDates: { id: string; date: string; label: string; is_tolerance: boolean; related_to?: string }[] = [];

    // Helper function untuk generate dates per bulan
    const generateDatesForMonth = async (year: number, month: number, isSecondMonth: boolean = false) => {
      const targetYear = year;
      const targetMonth = month;
      const lastDayOfMonth = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate();
      const monthDates: { id: string; date: string; label: string; is_tolerance: boolean; related_to?: string }[] = [];


      if (activeType === "harian") {
        try {
          // Query untuk schedule_type = 'harian'
          const hariResult = await pool.query(
            `
            SELECT id, day_of_week
            FROM stock_opname_date
            WHERE so_category = $1
              AND schedule_type = 'harian'
              AND is_active = TRUE
              AND archived = FALSE
            `,
            [soCategory]
          );

          const targetDays = new Set<number>();
          const idByDay = new Map<number, string>();

          for (const row of hariResult.rows) {
            const dayName = String(row.day_of_week);
            const dayNumber = dayMap[dayName];
            if (typeof dayNumber === "number") {
              targetDays.add(dayNumber);
              idByDay.set(dayNumber, String(row.id));
            }
          }

          // Generate semua tanggal dalam bulan yang sesuai dengan hari yang ditentukan
          for (let day = 1; day <= lastDayOfMonth; day++) {
            const jsDate = new Date(Date.UTC(targetYear, targetMonth, day));
            const dayOfWeek = jsDate.getUTCDay();

            if (targetDays.has(dayOfWeek)) {
              const dateStr = jsDate.toISOString().split("T")[0];
              const id = idByDay.get(dayOfWeek) || "";
              monthDates.push({
                id: id,
                date: dateStr,
                label: formatLabel(dateStr),
                is_tolerance: false,
              });
            }
          }
        } catch (err: any) {
          console.warn("Error fetching stock_opname_date (harian):", err.message);
        }
      } else if (activeType === "tanggal") {
        try {
          // Query untuk schedule_type = 'tanggal'
          const tanggalResult = await pool.query(
            `
            SELECT id, day_of_month
            FROM stock_opname_date
            WHERE so_category = $1
              AND schedule_type = 'tanggal'
              AND is_active = TRUE
              AND archived = FALSE
              AND day_of_month <= $2
            ORDER BY day_of_month ASC
            `,
            [soCategory, lastDayOfMonth]
          );

          for (const row of tanggalResult.rows) {
            const jsDate = new Date(Date.UTC(targetYear, targetMonth, row.day_of_month));
            const dateStr = jsDate.toISOString().split("T")[0];
            monthDates.push({
              id: String(row.id),
              date: dateStr,
              label: formatLabel(dateStr),
              is_tolerance: false,
            });
          }
        } catch (err: any) {
          console.warn("Error fetching stock_opname_date (tanggal):", err.message);
        }
      } else if (activeType === "akhir_bulan") {
        try {
          // Query untuk schedule_type = 'akhir_bulan'
          const akhirBulanResult = await pool.query(
            `
            SELECT id, end_of_month_day
            FROM stock_opname_date
            WHERE so_category = $1
              AND schedule_type = 'akhir_bulan'
              AND is_active = TRUE
              AND archived = FALSE
            `,
            [soCategory]
          );

          // Pilih tanggal AKHIR BULAN yang benar-benar terakhir
          let chosenDay: number | null = null;
          let chosenId: string | null = null;

          // Prioritaskan tanggal yang paling mendekati akhir bulan
          const actualLastDay = lastDayOfMonth;

          for (const row of akhirBulanResult.rows) {
            const endDay = row.end_of_month_day ? Number(row.end_of_month_day) : NaN;
            if (Number.isFinite(endDay) && endDay <= actualLastDay) {
              // Pilih tanggal yang paling dekat dengan akhir bulan
              if (chosenDay === null || Math.abs(actualLastDay - endDay) < Math.abs(actualLastDay - chosenDay)) {
                chosenDay = endDay;
                chosenId = String(row.id);
              }
            }
          }

          // Jika tidak ada setting yang cocok, gunakan tanggal terakhir bulan
          if (chosenDay === null) {
            chosenDay = actualLastDay;
            chosenId = akhirBulanResult.rows[0]?.id || "default-akhir-bulan";
          }

          // Hanya tambahkan jika ada data yang valid untuk bulan ini
          if (chosenDay !== null && chosenId !== null) {
            const jsDate = new Date(Date.UTC(targetYear, targetMonth, chosenDay));
            const dateStr = jsDate.toISOString().split("T")[0];
            monthDates.push({
              id: chosenId,
              date: dateStr,
              label: formatLabel(dateStr),
              is_tolerance: false,
            });
          }
        } catch (err: any) {
          console.warn("Error fetching stock_opname_date (akhir_bulan):", err.message);
        }
      }

      return monthDates;
    };

    // Generate untuk bulan ini
    const currentMonthDates = await generateDatesForMonth(currentYear, currentMonth, false);
    generatedDates = [...generatedDates, ...currentMonthDates];

    // Generate untuk bulan depan
    const nextYear = currentMonth === 11 ? currentYear + 1 : currentYear;
    const nextMonth = currentMonth === 11 ? 0 : currentMonth + 1;
    const nextMonthDates = await generateDatesForMonth(nextYear, nextMonth, true);
    generatedDates = [...generatedDates, ...nextMonthDates];

    // Step 5: Fetch tolerance settings untuk menambahkan tanggal tambahan
    let toleranceDays = 0;
    try {
      const toleranceResult = await pool.query(
        `
        SELECT tolerance_days
        FROM stock_opname_tolerance_setting
        WHERE archived = FALSE
        ORDER BY tolerance_days ASC
        LIMIT 1
        `
      );

      if (toleranceResult.rows.length > 0) {
        toleranceDays = Number(toleranceResult.rows[0].tolerance_days) || 0;
      }

      // Debug log untuk troubleshooting
      console.log(`Tolerance days fetched: ${toleranceDays}`);
      console.log(`Generated dates count: ${generatedDates.length}`);

    } catch (error) {
      // console.warn("Warning: Failed to fetch tolerance settings:", error);
      toleranceDays = 0;
    }

    // Step 5: Generate tolerance dates untuk kedua bulan
    if (toleranceDays > 0 && generatedDates.length > 0) {
      const toleranceDates: Array<{ id: string, date: string, label: string, is_tolerance: boolean, related_to: string }> = [];
      const nonToleranceDates = generatedDates.filter(d => !d.is_tolerance);

      for (let i = 1; i <= toleranceDays; i++) {
        for (const baseDate of nonToleranceDates) {
          const baseDateObj = new Date(baseDate.date);
          const toleranceDate = new Date(baseDateObj);
          toleranceDate.setDate(toleranceDate.getDate() + i);

          const toleranceDateStr = toleranceDate.toISOString().split("T")[0];

          // Cek apakah tolerance date bentrok dengan existing dates (termasuk tolerance yang sudah dibuat)
          const isConflict = generatedDates.some(d => d.date === toleranceDateStr) ||
            toleranceDates.some(d => d.date === toleranceDateStr);

          // Jika tidak bentrok, tambahkan sebagai tanggal tolerance
          if (!isConflict) {
            toleranceDates.push({
              id: baseDate.id, // ID terkait dengan date utama
              date: toleranceDateStr,
              label: formatLabel(toleranceDateStr, true, i),
              is_tolerance: true,
              related_to: baseDate.date, // Relasi ke tanggal utama
            });
          }
        }
      }

      // Gabungkan tanggal utama dengan tanggal tolerance
      generatedDates = [...generatedDates, ...toleranceDates];
    }

    // Sort semua tanggal
    generatedDates.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

    return NextResponse.json({
      success: true,
      mode: activeType,
      data: generatedDates,
    });

  } catch (error: any) {
    console.error("❌ GET stock_opname_date error:", error);
    return NextResponse.json(
      { success: false, message: "Internal Server Error" },
      { status: 500 }
    );
  }
}
