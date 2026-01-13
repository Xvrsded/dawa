import { NextResponse } from "next/server";
import { getPool } from "@/lib/database";

// GET: ambil semua data cash_ledger_category dengan type = 'out'
export async function GET() {
  try {
    const result = await getPool().query(`
      SELECT id, name, type, created_at, updated_at
      FROM cash_ledger_category
      WHERE type = 'out'
      ORDER BY created_at DESC
    `);

    return NextResponse.json({
      success: true,
      data: result.rows,
    });
  } catch (error: any) {
    console.error("Error fetching cash_ledger_category (type='out'):", error);
    return NextResponse.json(
      {
        success: false,
        message: "Gagal mengambil data tipe transaksi keluar",
        error: error.message,
      },
      { status: 500 }
    );
  }
}
