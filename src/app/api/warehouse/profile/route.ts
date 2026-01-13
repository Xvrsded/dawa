import { NextRequest, NextResponse } from "next/server";
import { getPool } from "@/lib/database";
import { readAuthFromRequestPerUserAsync } from "@/lib/auth";

// GET /api/warehouse/profile
// Mengembalikan informasi gudang utama untuk user yang sedang login
// Berdasarkan relasi di tabel warehouse_admin
export async function GET(req: NextRequest) {
  try {
    const { user, error } = await readAuthFromRequestPerUserAsync(req as any);
    if (error || !user) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }

    const pool = getPool();

    const result = await pool.query(
      `SELECT
         w.id      AS warehouse_id,
         w.name    AS warehouse_name,
         w.address AS warehouse_address
       FROM warehouse_admin wa
       JOIN warehouse w ON w.id = wa.warehouse_id
       WHERE wa.user_id = $1
         AND COALESCE(wa.archived, FALSE) = FALSE
       ORDER BY w.created_at ASC
       LIMIT 1`,
      [user.id]
    );

    if (!result.rows[0]) {
      return NextResponse.json(
        {
          success: false,
          message:
            "User belum dikonfigurasi di warehouse_admin sehingga tidak memiliki gudang utama.",
        },
        { status: 404 }
      );
    }

    const row = result.rows[0];

    return NextResponse.json({
      success: true,
      data: {
        warehouse_id: row.warehouse_id as string,
        warehouse_name: row.warehouse_name as string,
        warehouse_address: (row.warehouse_address as string) || null,
      },
    });
  } catch (err: any) {
    console.error("GET /api/warehouse/profile error:", err);
    return NextResponse.json(
      {
        success: false,
        message: err?.message || "Internal error",
      },
      { status: 500 }
    );
  }
}

