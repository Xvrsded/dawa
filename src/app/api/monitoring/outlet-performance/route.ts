import { NextRequest, NextResponse } from "next/server";
import { getPool } from "@/lib/database";

export async function GET(request: NextRequest) {
  try {
    const pool = getPool();
    const { searchParams } = new URL(request.url);

    const month = searchParams.get("month");
    const limitParam = searchParams.get("limit");

    const limit = Math.max(1, Math.min(50, Number(limitParam || 10) || 10));

    const query = `
      WITH month_range AS (
        SELECT
          CASE
            WHEN $1::text IS NOT NULL AND $1::text <> '' THEN date_trunc('month', $1::date)
            ELSE date_trunc('month', CURRENT_DATE)
          END AS start_at,
          CASE
            WHEN $1::text IS NOT NULL AND $1::text <> '' THEN (date_trunc('month', $1::date) + INTERVAL '1 month')
            ELSE (date_trunc('month', CURRENT_DATE) + INTERVAL '1 month')
          END AS end_at
      )
      SELECT
        t.outlet_id,
        COALESCE(o.name, '-') AS outlet_name,
        COALESCE(SUM(COALESCE(t.total_amount, 0)), 0) AS omzet
      FROM transaction t
      LEFT JOIN outlet o ON o.id = t.outlet_id
      CROSS JOIN month_range mr
      WHERE t.status <> 'draft'
        AND COALESCE(t.archived, FALSE) = FALSE
        AND t.created_at >= mr.start_at
        AND t.created_at < mr.end_at
      GROUP BY t.outlet_id, o.name
      ORDER BY omzet DESC
      LIMIT $2;
    `;

    const result = await pool.query(query, [month, limit]);

    return NextResponse.json({
      success: true,
      data: result.rows.map((r: any) => ({
        outlet_id: r.outlet_id,
        outlet_name: r.outlet_name,
        omzet: Number(r.omzet || 0),
      })),
    });
  } catch (error: any) {
    console.error("/api/monitoring/outlet-performance error", error);
    return NextResponse.json(
      {
        success: false,
        data: [],
        error: error?.message || "Unknown error",
      },
      { status: 500 }
    );
  }
}
