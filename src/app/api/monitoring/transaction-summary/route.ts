import { NextResponse } from "next/server";
import { getPool } from "@/lib/database";

export async function GET() {
  try {
    const pool = getPool();

    const query = `
      SELECT
        COUNT(*) FILTER (
          WHERE t.created_at::date = CURRENT_DATE
            AND t.status <> 'draft'
        ) AS today_count,
        COUNT(*) FILTER (
          WHERE t.created_at::date = CURRENT_DATE - INTERVAL '1 day'
            AND t.status <> 'draft'
        ) AS yesterday_count
      FROM transaction t;
    `;

    const result = await pool.query(query);
    const row = result.rows[0] || { today_count: 0, yesterday_count: 0 };

    const today = Number(row.today_count || 0);
    const yesterday = Number(row.yesterday_count || 0);

    return NextResponse.json({
      success: true,
      today,
      yesterday,
    });
  } catch (error: any) {
    console.error("/api/monitoring/transaction-summary error", error);
    return NextResponse.json(
      {
        success: false,
        today: 0,
        yesterday: 0,
        error: error?.message || "Unknown error",
      },
      { status: 500 }
    );
  }
}
