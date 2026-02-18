import { NextRequest, NextResponse } from "next/server";
import { getPool } from "@/lib/database";
import { readAuthFromRequestPerUserAsync } from "@/lib/auth";

// Mengembalikan daftar menu beserta total qty terjual dalam 7 hari terakhir per outlet.
// Nilai total_qty di sini diperlakukan sebagai "usage mingguan" untuk forecasting.
export async function GET(req: NextRequest) {
  try {
    const { user, error } = await readAuthFromRequestPerUserAsync(req as any);
    if (error || !user) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }

    const url = new URL(req.url);
    const outletId = url.searchParams.get("outlet_id");

    if (!outletId) {
      return NextResponse.json(
        { success: false, message: "Parameter outlet_id wajib diisi" },
        { status: 400 }
      );
    }

    const startDateParam = url.searchParams.get("start_date");
    const endDateParam = url.searchParams.get("end_date");

    const pool = getPool();

    const queryParams: any[] = [outletId];
    let boundsCte = "";

    console.log(`[Forecasting] Outlet: ${outletId}, Start: ${startDateParam}, End: ${endDateParam}`);

    if (startDateParam && endDateParam) {
      // Jika ada parameter tanggal, gunakan tanggal tersebut (inklusif di awal, eksklusif di akhir untuk range)
      // Namun biasanya filter tanggal UI adalah inclusive start & end.
      // Kita asumsikan input 'YYYY-MM-DD'.
      // Start: YYYY-MM-DD 00:00:00
      // End: YYYY-MM-DD 23:59:59 (atau next day 00:00:00)

      // Kita setup supaya end date mencakup hari tersebut sepenuhnya.
      boundsCte = `
        bounds AS (
          SELECT
            $2::timestamp AS week_start,
            ($3::date + INTERVAL '1 day')::timestamp AS week_end
        )
      `;
      queryParams.push(startDateParam, endDateParam);
    } else {
      // Default: Current Week (Monday to next Monday)
      boundsCte = `
        bounds AS (
          SELECT
            DATE_TRUNC('week', (NOW() AT TIME ZONE 'Asia/Jakarta')) AS week_start,
            DATE_TRUNC('week', (NOW() AT TIME ZONE 'Asia/Jakarta')) + INTERVAL '7 days' AS week_end
        )
      `;
    }

    const result = await pool.query(
      `
      WITH ${boundsCte}
      SELECT
        ti.menu_id,
        SUM(ti.qty) AS total_qty
      FROM transaction t
      JOIN transaction_item ti ON ti.transaction_id = t.id
      CROSS JOIN bounds b
      WHERE t.outlet_id = $1
        AND t.status = 'success'
        AND (t.created_at AT TIME ZONE 'Asia/Jakarta') >= b.week_start
        AND (t.created_at AT TIME ZONE 'Asia/Jakarta') <  b.week_end
        AND ti.menu_id IS NOT NULL
      GROUP BY ti.menu_id
      ORDER BY ti.menu_id
      `,
      queryParams
    );

    console.log(`[Forecasting] Result rows: ${result.rowCount}`);

    const menus = (result.rows || []).map((row) => ({
      menu_id: String(row.menu_id),
      // total penjualan 7 hari terakhir; diperlakukan sebagai usage mingguan
      qty: Number(row.total_qty) || 0,
    }));

    return NextResponse.json({
      success: true,
      data: { menus },
    });
  } catch (err: any) {
    console.error("Error in GET /api/warehouse/forecasting-menus-last-week:", err);
    return NextResponse.json(
      {
        success: false,
        message: "Gagal mengambil rata-rata penjualan minggu lalu",
        error: err?.message || String(err),
      },
      { status: 500 }
    );
  }
}
