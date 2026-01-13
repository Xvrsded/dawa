import { NextRequest, NextResponse } from "next/server";
import { getPool } from "@/lib/database";

// GET /api/warehouse/admin
// Mengembalikan daftar seluruh warehouse_admin beserta warehouse-nya.
export async function GET(req: NextRequest) {
  try {
    const pool = getPool();

    const result = await pool.query(
      `SELECT
         wa.id AS warehouse_admin_id,
         wa.user_id,
         wa.full_name,
         wa.wa_number,
         wa.created_at AS wa_created_at,
         wa.updated_at AS wa_updated_at,
         w.id AS warehouse_id,
         w.name AS warehouse_name,
         w.address AS warehouse_address,
         w.created_at AS warehouse_created_at,
         w.updated_at AS warehouse_updated_at
       FROM warehouse_admin wa
       JOIN warehouse w ON w.id = wa.warehouse_id
       WHERE COALESCE(wa.archived, FALSE) = FALSE
       ORDER BY w.name ASC`,
      []
    );

    return NextResponse.json(
      {
        success: true,
        data: result.rows,
      },
      { status: 200 }
    );
  } catch (err: any) {
    console.error("GET /api/warehouse/admin error:", err);
    return NextResponse.json(
      {
        success: false,
        message: err?.message || "Internal error",
      },
      { status: 500 }
    );
  }
}

