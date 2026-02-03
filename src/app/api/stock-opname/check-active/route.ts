import { NextResponse } from "next/server";
import { getPool } from "@/lib/database";
import {
  readAuthFromRequestPerUserAsync,
  getOutletIdForUser,
} from "@/lib/auth";

// Helper: convert Indonesian day name to JS getDay() number mapping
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

export async function GET(req: Request) {
  try {
    const pool = getPool();
    
    // Validate user
    // @ts-ignore
    const nextReq = req as any;
    const { user, error } = await readAuthFromRequestPerUserAsync(nextReq);

    if (error || !user) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }

    const outletId = await getOutletIdForUser(user.id);
    if (!outletId) {
      return NextResponse.json(
        { success: false, message: "Outlet pengguna tidak ditemukan" },
        { status: 400 }
      );
    }


    // Get tolerance setting
    const toleranceResult = await pool.query(
      `
      SELECT tolerance_days
      FROM stock_opname_tolerance_setting
      ORDER BY created_at DESC
      LIMIT 1
      `
    );

    const toleranceDays = toleranceResult.rows[0]?.tolerance_days || 0;
    const hasToleranceDays = toleranceDays > 0;


    const now = new Date();
    // Get WIB time by adding 7 hours to UTC
    const wibTime = new Date(now.getTime() + 7 * 60 * 60 * 1000);
    
    // Use WIB time for date calculations
    const today = wibTime.toISOString().split('T')[0]; // YYYY-MM-DD format in WIB
    const currentHour = wibTime.getUTCHours(); // Use UTC hours after offset
    const currentDate = wibTime.getUTCDate();
    const currentMonth = wibTime.getUTCMonth(); // 0-11 format
    const currentYear = wibTime.getUTCFullYear();
    const currentDay = wibTime.getUTCDay(); // 0 = Sunday, 1 = Monday, etc.
    
    // Get all active SO categories with monthly frequency
    const categoriesResult = await pool.query(
      `
      SELECT id, code, name, description, default_frequency
      FROM master_stock_opname_category
      WHERE is_active = TRUE 
        AND archived = FALSE 
        AND default_frequency = 'monthly'
      ORDER BY name ASC
      `
    );


    if (categoriesResult.rowCount === 0) {
      return NextResponse.json({
        success: true,
        data: [],
        message: "Tidak ada kategori SO aktif dengan frequency monthly"
      });
    }

    
    // Check if within warning time window
    let isWarningTime = false;
    let warningStartTime = new Date(wibTime);
    let warningEndTime = new Date(wibTime);
    
    // Set warning end time based on current time
    if (currentHour >= 22) { // 10 PM onwards
      isWarningTime = true;
      // Set start time to today 10 PM WIB (using UTC methods)
      warningStartTime.setUTCHours(22, 0, 0, 0);
      // Set end time to tomorrow 12 AM WIB (midnight) - no tolerance
      warningEndTime.setUTCDate(warningEndTime.getUTCDate() + 1);
      warningEndTime.setUTCHours(0, 0, 0, 0); // 12 AM midnight next day
    } else {
      // If not in warning time, set times for reference
      warningStartTime.setUTCHours(22, 0, 0, 0);
      warningEndTime.setUTCHours(22, 0, 0, 0);
    }


    const activeSOs: any[] = [];

    for (const category of categoriesResult.rows) {
      const categoryId = category.id;
      const categoryCode = category.code;
      const categoryName = category.name;


      // Get schedule setting for this category
      const settingResult = await pool.query(
        `
        SELECT active_schedule_type
        FROM stock_opname_schedule_setting
        WHERE so_category = $1
          AND archived = FALSE
        LIMIT 1
        `,
        [categoryId]
      );


      if (settingResult.rowCount === 0) {
        continue; // Skip if no schedule setting
      }

      const activeType: "harian" | "tanggal" | "akhir_bulan" = 
        settingResult.rows[0].active_schedule_type;


      // Generate dates for current month
      const currentYear = wibTime.getUTCFullYear();
      const currentMonth = wibTime.getUTCMonth(); // 0-11 format
      const lastDayOfMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
      
      
      let targetDates: { date: string; is_tolerance: boolean; related_to?: string }[] = [];

      if (activeType === "harian") {
        const hariResult = await pool.query(
          `
          SELECT id, day_of_week
          FROM stock_opname_date
          WHERE so_category = $1
            AND schedule_type = 'harian'
            AND is_active = TRUE
            AND archived = FALSE
          `,
          [categoryId]
        );


        const targetDays = new Set<number>();

        for (const row of hariResult.rows) {
          const dayName = String(row.day_of_week);
          const dayNumber = dayMap[dayName];
          if (typeof dayNumber === "number") {
            targetDays.add(dayNumber);
          }
        }


        // Generate all dates in current month that match target days
        for (let day = 1; day <= lastDayOfMonth; day++) {
          const jsDate = new Date(Date.UTC(currentYear, currentMonth, day)); // Use UTC to avoid timezone issues
          const dayOfWeek = jsDate.getUTCDay();
          
          if (targetDays.has(dayOfWeek)) {
            const dateStr = jsDate.toISOString().split('T')[0];
            targetDates.push({ date: dateStr, is_tolerance: false });
            
            // Add tolerance day only if tolerance_days > 0
            if (hasToleranceDays) {
              const nextDay = new Date(jsDate);
              nextDay.setUTCDate(nextDay.getUTCDate() + toleranceDays);
              const nextDayStr = nextDay.toISOString().split('T')[0];
              targetDates.push({ 
                date: nextDayStr, 
                is_tolerance: true, 
                related_to: dateStr 
              });
            }
          }
        }
      } else if (activeType === "tanggal") {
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
          [categoryId, lastDayOfMonth]
        );


        for (const row of tanggalResult.rows) {
          const jsDate = new Date(Date.UTC(currentYear, currentMonth, row.day_of_month)); // Use UTC to avoid timezone issues
          const dateStr = jsDate.toISOString().split('T')[0];
          targetDates.push({ date: dateStr, is_tolerance: false });
          
          // Add tolerance day only if tolerance_days > 0
          if (hasToleranceDays) {
            const nextDay = new Date(jsDate);
            nextDay.setUTCDate(nextDay.getUTCDate() + toleranceDays);
            const nextDayStr = nextDay.toISOString().split('T')[0];
            targetDates.push({ 
              date: nextDayStr, 
              is_tolerance: true, 
              related_to: dateStr 
            });
          }
        }
      } else if (activeType === "akhir_bulan") {
        const akhirBulanResult = await pool.query(
          `
          SELECT id, end_of_month_day
          FROM stock_opname_date
          WHERE so_category = $1
            AND schedule_type = 'akhir_bulan'
            AND is_active = TRUE
            AND archived = FALSE
          `,
          [categoryId]
        );


        // Choose date closest to end of month
        let chosenDay: number | null = null;
        const actualLastDay = lastDayOfMonth;
        
        for (const row of akhirBulanResult.rows) {
          const endDay = row.end_of_month_day ? Number(row.end_of_month_day) : NaN;
          if (Number.isFinite(endDay) && endDay <= actualLastDay) {
            if (chosenDay === null || Math.abs(actualLastDay - endDay) < Math.abs(actualLastDay - chosenDay)) {
              chosenDay = endDay;
            }
          }
        }

        if (chosenDay === null) {
          chosenDay = actualLastDay;
        }

        const jsDate = new Date(Date.UTC(currentYear, currentMonth, chosenDay)); // Use UTC to avoid timezone issues
        
        const dateStr = jsDate.toISOString().split('T')[0];
        targetDates.push({ date: dateStr, is_tolerance: false });
        
        // Add tolerance day only if tolerance_days > 0
        if (hasToleranceDays) {
          const nextDay = new Date(jsDate);
          nextDay.setUTCDate(nextDay.getUTCDate() + toleranceDays);
          const nextDayStr = nextDay.toISOString().split('T')[0];
          targetDates.push({ 
            date: nextDayStr, 
            is_tolerance: true, 
            related_to: dateStr 
          });
        }
      }


      // Check if today matches any target date (including tolerance)
      const todayMatch = targetDates.find(d => d.date === today);
      
      
      if (todayMatch && isWarningTime) {

        // Check if user already submitted SO for this category today
        const existingSOResult = await pool.query(
          `
          SELECT COUNT(*) as count
          FROM stock_opname
          WHERE outlet_id = $1
            AND user_id = $2
            AND created_at >= $3::timestamp
            AND created_at < ($3::timestamp + interval '1 day')
            AND so_category = $4
            AND status IN ('success', 'completed')
            AND archived = FALSE
          `,
          [outletId, user.id, today + 'T00:00:00+07:00', categoryId]
        );

        // DEBUG: Check all SO records for this user/category today
        const debugResult = await pool.query(
          `
          SELECT id, status, created_at, 
                 created_at at time zone 'Asia/Jakarta' as local_time
          FROM stock_opname
          WHERE outlet_id = $1
            AND user_id = $2
            AND so_category = $3
            AND archived = FALSE
          ORDER BY created_at DESC
          LIMIT 5
          `,
          [outletId, user.id, categoryId]
        );

        const hasSubmitted = parseInt(existingSOResult.rows[0].count) > 0;


        if (!hasSubmitted) {
          // Get the main date (if tolerance, get the related date)
          const mainDate = todayMatch.is_tolerance && todayMatch.related_to 
            ? todayMatch.related_to 
            : todayMatch.date;

          const soData = {
            id: categoryId,
            code: categoryCode,
            name: categoryName,
            description: category.description,
            mode: activeType,
            date: mainDate,
            today_date: today,
            is_tolerance: todayMatch.is_tolerance,
            related_to: todayMatch.related_to,
            url_code: categoryCode.replace(/_/g, '-'), // Convert underscores to dashes for URL
          };

          activeSOs.push(soData);
        } else {
        }
      } else {
      }
    }

    // Sort by priority (monthly first, but all are monthly here, so sort by name)
    activeSOs.sort((a, b) => a.name.localeCompare(b.name));

    // Group all target dates by SO type (only for active/unsubmitted SOs)
    const groupedSOs: Record<string, any[]> = {};
    
    // Calculate last day of month
    const lastDayOfMonth = new Date(Date.UTC(currentYear, currentMonth + 1, 0)).getUTCDate();
    
    // Only process categories that have active warnings
    const activeCategoryIds = activeSOs.map(so => so.id);
    
    for (const activeSO of activeSOs) {
      const categoryId = activeSO.id;
      const categoryCode = activeSO.code;
      const categoryName = activeSO.name;
      
      // Get schedule setting
      const scheduleResult = await pool.query(
        `
        SELECT active_schedule_type
        FROM stock_opname_schedule_setting
        WHERE so_category = $1
          AND archived = FALSE
        `,
        [categoryId]
      );

      const activeType = scheduleResult.rows[0]?.active_schedule_type || "akhir_bulan";
      
      // Generate target dates for this category
      const targetDates: Array<{date: string, is_tolerance: boolean, related_to?: string}> = [];
      
      if (activeType === "akhir_bulan") {
        const akhirBulanResult = await pool.query(
          `
          SELECT id, end_of_month_day
          FROM stock_opname_date
          WHERE so_category = $1
            AND schedule_type = 'akhir_bulan'
            AND is_active = TRUE
            AND archived = FALSE
          `,
          [categoryId]
        );

        // Choose date closest to end of month
        let chosenDay: number | null = null;
        const actualLastDay = lastDayOfMonth;
        
        for (const row of akhirBulanResult.rows) {
          const endDay = row.end_of_month_day ? Number(row.end_of_month_day) : NaN;
          if (Number.isFinite(endDay) && endDay <= actualLastDay) {
            if (chosenDay === null || Math.abs(actualLastDay - endDay) < Math.abs(actualLastDay - chosenDay)) {
              chosenDay = endDay;
            }
          }
        }

        if (chosenDay === null) {
          chosenDay = actualLastDay;
        }

        const jsDate = new Date(Date.UTC(currentYear, currentMonth, chosenDay || actualLastDay));
        const dateStr = jsDate.toISOString().split('T')[0];
        
        // Add main date
        targetDates.push({ 
          date: dateStr, 
          is_tolerance: false 
        });
        
        // Add tolerance day only if tolerance_days > 0
        if (hasToleranceDays) {
          const nextDay = new Date(jsDate);
          nextDay.setUTCDate(nextDay.getUTCDate() + toleranceDays);
          const nextDayStr = nextDay.toISOString().split('T')[0];
          targetDates.push({ 
            date: nextDayStr, 
            is_tolerance: true, 
            related_to: dateStr 
          });
        }
      }

      // Create formatted dates like stock-opname-date API
      const formattedDates = targetDates.map(target => {
        const dateObj = new Date(target.date + 'T00:00:00.000Z');
        const options: Intl.DateTimeFormatOptions = { 
          weekday: 'long', 
          year: 'numeric', 
          month: 'long', 
          day: 'numeric' 
        };
        const label = dateObj.toLocaleDateString('id-ID', options) + 
                    (target.is_tolerance ? ` (Tolerance +${toleranceDays})` : '');
        
        return {
          date: target.date,
          label: label,
          is_tolerance: target.is_tolerance,
          related_to: target.related_to
        };
      });

      // Add to grouped data
      if (!groupedSOs[categoryCode]) {
        groupedSOs[categoryCode] = [];
      }
      
      groupedSOs[categoryCode].push({
        dates: formattedDates
      });
    }

    // Check if any target dates have tolerance to determine warning end time
    let hasTolerance = hasToleranceDays;
    Object.values(groupedSOs).forEach((soType: any) => {
      if (Array.isArray(soType)) {
        soType.forEach((so: any) => {
          if (so.dates && Array.isArray(so.dates)) {
            hasTolerance = hasTolerance || so.dates.some((date: any) => date.is_tolerance);
          }
        });
      }
    });
    
    // Update warning end time based on tolerance
    if (isWarningTime && hasTolerance) {
      warningEndTime = new Date(wibTime);
      warningEndTime.setUTCDate(warningEndTime.getUTCDate() + toleranceDays);
      warningEndTime.setUTCHours(1, 0, 0, 0); // 1 AM next day with tolerance
    } else if (isWarningTime) {
      warningEndTime = new Date(wibTime);
      warningEndTime.setUTCDate(warningEndTime.getUTCDate() + 1);
      warningEndTime.setUTCHours(0, 0, 0, 0); // 12 AM midnight next day without tolerance
    }


    return NextResponse.json({
      success: true,
      data: groupedSOs,
      is_warning_time: isWarningTime,
      warning_start_time: warningStartTime.toISOString(),
      warning_end_time: warningEndTime.toISOString(),
      current_time: wibTime.toISOString()
    });

  } catch (error: any) {
    console.error("❌ Error checking active SO:", error);
    return NextResponse.json(
      {
        success: false,
        message: "Gagal mengecek SO aktif",
        error: error.message,
      },
      { status: 500 }
    );
  }
}
