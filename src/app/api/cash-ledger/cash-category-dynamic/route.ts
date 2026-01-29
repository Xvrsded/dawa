import { NextResponse } from "next/server";
import { getPool } from "@/lib/database";

// GET: ambil semua data cash_ledger_category dengan filter type dinamis
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const type = searchParams.get('type'); // 'in', 'out', atau null untuk semua

    let query = `
      SELECT id, name, type, created_at, updated_at
      FROM cash_ledger_category
    `;
    
    const params: any[] = [];
    
    if (type && (type === 'in' || type === 'out')) {
      query += ` WHERE type = $1`;
      params.push(type);
    }
    
    query += ` ORDER BY created_at DESC`;

    const result = await getPool().query(query, params);

    return NextResponse.json({
      success: true,
      data: result.rows,
    });
  } catch (error: any) {
    console.error("Error fetching cash_ledger_category:", error);
    return NextResponse.json(
      {
        success: false,
        message: "Gagal mengambil data kategori transaksi",
        error: error.message,
      },
      { status: 500 }
    );
  }
}