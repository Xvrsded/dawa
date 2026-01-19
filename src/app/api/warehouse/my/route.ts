import { NextRequest, NextResponse } from "next/server";
import { getPool } from "@/lib/database";
import { readAuthFromRequestPerUserAsync } from "@/lib/auth";
export async function GET(req: NextRequest) {
  try {
    const pool = getPool();

    const monitoringGranted = req.cookies.get("monitoring_access_granted")?.value === "1";

    if (monitoringGranted) {
      const result = await pool.query(
        `SELECT w.id AS warehouse_id,
                w.name AS warehouse_name
           FROM warehouse w
          WHERE COALESCE(w.archived, FALSE) = FALSE
          ORDER BY w.name ASC
          LIMIT 200`,
        []
      );

      return NextResponse.json({
        success: true,
        data: result.rows.map((r: any) => ({
          warehouse_id: r.warehouse_id,
          warehouse_name: r.warehouse_name,
        })),
      });
    }

    const { user, error } = await readAuthFromRequestPerUserAsync(req as any);
    if (error || !user) {
      return NextResponse.json(
        { success: false, data: [], error: "Unauthorized" },
        { status: 401 }
      );
    }

    const result = await pool.query(
      `SELECT DISTINCT
         w.id AS warehouse_id,
         w.name AS warehouse_name
       FROM warehouse_admin wa
       JOIN warehouse w ON w.id = wa.warehouse_id
       WHERE wa.user_id = $1
         AND COALESCE(wa.archived, FALSE) = FALSE
         AND COALESCE(w.archived, FALSE) = FALSE
       ORDER BY w.name ASC`,
      [user.id]
    );

    return NextResponse.json({
      success: true,
      data: result.rows.map((r: any) => ({
        warehouse_id: r.warehouse_id,
        warehouse_name: r.warehouse_name,
      })),
    });
  } catch (err: any) {
    console.error("GET /api/warehouse/my error:", err);
    return NextResponse.json(
      { success: false, data: [], error: err?.message || "Internal error" },
      { status: 500 }
    );
  }
}
