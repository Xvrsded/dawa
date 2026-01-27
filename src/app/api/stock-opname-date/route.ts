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

// GET: ambil jadwal SO berdasarkan code dari master_stock_opname_category
export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const code = url.searchParams.get("code");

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

    // Step 1: Cari ID dari master_stock_opname_category berdasarkan code
    const categoryResult = await pool.query(
      `
      SELECT id, code
      FROM master_stock_opname_category
      WHERE code = $1
        AND is_active = TRUE
        AND archived = FALSE
      `,
      [code]
    );

    if (categoryResult.rowCount === 0) {
      return NextResponse.json(
        {
          success: false,
          message: "Kategori dengan code tersebut tidak ditemukan atau tidak aktif",
        },
        { status: 404 }
      );
    }

    const soCategory = categoryResult.rows[0].id;

    // Step 2: Ambil schedule setting untuk kategori ini
    const settingResult = await pool.query(
      `
      SELECT active_schedule_type
      FROM stock_opname_schedule_setting
      WHERE so_category = $1
        AND archived = FALSE
      LIMIT 1
      `,
      [soCategory]
    );

    if (settingResult.rowCount === 0) {
      return NextResponse.json({
        success: false,
        message: "Schedule setting tidak ditemukan untuk kategori ini",
      });
    }

    const activeType: "harian" | "tanggal" | "akhir_bulan" =
      settingResult.rows[0].active_schedule_type;

    // Step 3: Generate tanggal berdasarkan schedule type
    const now = new Date();
    const currentYear = now.getUTCFullYear();
    const currentMonth = now.getUTCMonth();
    
    // Generate hanya untuk bulan ini (untuk akhir_bulan hanya butuh 1 data)
    let generatedDates: { id: string; date: string; label: string }[] = [];
    
    const targetYear = currentYear;
    const targetMonth = currentMonth;
    const lastDayOfMonth = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate();

    if (activeType === "harian") {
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
          generatedDates.push({
            id: idByDay.get(dayOfWeek) || "",
            date: dateStr,
            label: formatLabel(dateStr),
          });
        }
      }
    } else if (activeType === "tanggal") {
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
        generatedDates.push({
          id: String(row.id),
          date: dateStr,
          label: formatLabel(dateStr),
        });
      }
    } else if (activeType === "akhir_bulan") {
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

        // Pilih tanggal paling terakhir yang masih valid dalam bulan ini
        let chosenDay: number | null = null;
        let chosenId: string | null = null;

        for (const row of akhirBulanResult.rows) {
          const endDay = row.end_of_month_day ? Number(row.end_of_month_day) : NaN;
          if (Number.isFinite(endDay) && endDay <= lastDayOfMonth) {
            if (chosenDay === null || endDay > chosenDay) {
              chosenDay = endDay;
              chosenId = String(row.id);
            }
          }
        }

        // Hanya tambahkan jika ada data yang valid untuk bulan ini
        if (chosenDay !== null && chosenId !== null) {
          const jsDate = new Date(Date.UTC(targetYear, targetMonth, chosenDay));
          const dateStr = jsDate.toISOString().split("T")[0];
          generatedDates.push({
            id: chosenId,
            date: dateStr,
            label: formatLabel(dateStr),
          });
        }
    }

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

    // Step 6: Cek apakah semua tanggal utama sudah lengkap
    let shouldGenerateTolerance = true;
    if (generatedDates.length > 0) {
      if (activeType === "akhir_bulan") {
        // Untuk akhir_bulan, selalu generate tolerance +1
        console.log(`Akhir bulan schedule type, tolerance will always be generated`);
      } else if (activeType === "tanggal") {
        // Untuk tanggal, cek apakah sudah mencapai tanggal terakhir bulan
        const lastGeneratedDate = new Date(generatedDates[generatedDates.length - 1].date);
        const lastDayOfMonth = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate();
        
        if (lastGeneratedDate.getUTCDate() === lastDayOfMonth) {
          shouldGenerateTolerance = false;
          console.log(`All main dates are complete (last day: ${lastDayOfMonth}), skipping tolerance`);
        } else {
          console.log(`Tanggal not complete (generated: ${lastGeneratedDate.getUTCDate()}, last day: ${lastDayOfMonth}), tolerance will be generated`);
        }
      } else if (activeType === "harian") {
        // Untuk harian, selalu generate tolerance karena tidak ada "lengkap" yang pasti
        console.log(`Harian schedule type, tolerance will be generated`);
      }
    }

    // Step 7: Generate tanggal tambahan berdasarkan tolerance
    if (toleranceDays > 0 && generatedDates.length > 0 && shouldGenerateTolerance) {
      const additionalDates: Array<{id: string, date: string, label: string}> = [];
      
      // console.log(`Generating tolerance dates for ${generatedDates.length} base dates`);
      
      for (let i = 1; i <= toleranceDays; i++) {
        for (const baseDate of generatedDates) {
          const baseDateObj = new Date(baseDate.date);
          const toleranceDate = new Date(baseDateObj);
          toleranceDate.setDate(toleranceDate.getDate() + i);
          
          // Cek apakah tolerance date bentrok dengan existing dates
          const toleranceDateStr = toleranceDate.toISOString().split("T")[0];
          const isConflict = generatedDates.some(d => d.date === toleranceDateStr) ||
                            additionalDates.some(d => d.date === toleranceDateStr);
          
          // console.log(`Checking tolerance +${i} from ${baseDate.date}: ${toleranceDateStr}, conflict: ${isConflict}`);
          
          // Jika tidak bentrok, tambahkan sebagai tanggal tambahan
          if (!isConflict) {
            additionalDates.push({
              id: `${baseDate.id}`, // ID terkait dengan date utama
              date: toleranceDateStr,
              label: `${formatLabel(toleranceDateStr)} (Tolerance +${i})`,
            });
            // console.log(`Added tolerance date: ${toleranceDateStr}`);
          }
        }
      }
      
      // Gabungkan tanggal utama dengan tanggal tambahan
      generatedDates = [...generatedDates, ...additionalDates];
      // console.log(`Final dates count: ${generatedDates.length}`);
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
