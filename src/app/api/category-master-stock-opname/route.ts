import { NextRequest, NextResponse } from "next/server";
import { getPool } from "@/lib/database";
import { readAuthFromRequestPerUserAsync } from "@/lib/auth";

// ======================
// 🟢 GET: Ambil data category master stock opname
// ======================
export async function GET(req: Request) {
  try {
    const pool = getPool();

    // ==============================
    // VALIDASI USER
    // ==============================
    // @ts-ignore
    const nextReq = req as any;
    const { user, error } = await readAuthFromRequestPerUserAsync(nextReq);

    if (error || !user) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }

    // ==============================
    // AMBIL DATA CATEGORY MASTER STOCK OPNAME
    // ==============================
    const query = `
      SELECT 
        id,
        code,
        name,
        description,
        created_at,
        updated_at,
        archived
      FROM category_master_stock_opname
      WHERE COALESCE(archived, FALSE) = FALSE
      ORDER BY 
        name ASC,
        created_at DESC
    `;

    const result = await pool.query(query);

    // ==============================
    // FORMAT RESPONSE
    // ==============================
    const categories = result.rows.map((row: any) => ({
      id: row.id,
      code: row.code,
      name: row.name,
      description: row.description,
      created_at: row.created_at,
      updated_at: row.updated_at,
      archived: row.archived,
    }));

    return NextResponse.json({
      success: true,
      message: "Data category master stock opname berhasil diambil",
      total: categories.length,
      data: categories,
    });

  } catch (error: any) {
    console.error("Error fetching category master stock opname:", error);
    return NextResponse.json(
      {
        success: false,
        message: "Gagal mengambil data category master stock opname",
        error: error.message,
      },
      { status: 500 }
    );
  }
}