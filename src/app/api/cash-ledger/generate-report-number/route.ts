import { NextResponse } from "next/server";
import { getPool } from "@/lib/database";

export async function POST(request: Request) {
  try {
    const { cash_ledger_category_id, outlet_id } = await request.json();

    if (!cash_ledger_category_id || !outlet_id) {
      return NextResponse.json(
        { success: false, message: "cash_ledger_category_id dan outlet_id diperlukan" },
        { status: 400 }
      );
    }

    const pool = getPool();

    // 1. Ambil data kategori untuk menentukan jenis (IN/OUT)
    const categoryResult = await pool.query(`
      SELECT type 
      FROM cash_ledger_category 
      WHERE id = $1
    `, [cash_ledger_category_id]);

    if (categoryResult.rows.length === 0) {
      return NextResponse.json(
        { success: false, message: "Kategori tidak ditemukan" },
        { status: 404 }
      );
    }

    const categoryType = categoryResult.rows[0].type;
    const jenisCode = categoryType === 'in' ? 'IN' : 'OUT';

    // 2. Ambil data outlet untuk code dan name
    const outletResult = await pool.query(`
      SELECT code, name 
      FROM outlet 
      WHERE id = $1
    `, [outlet_id]);

    if (outletResult.rows.length === 0) {
      return NextResponse.json(
        { success: false, message: "Outlet tidak ditemukan" },
        { status: 404 }
      );
    }

    const outlet = outletResult.rows[0];
    const outletCode = outlet.code || outlet.name;

    // 3. Generate format tanggal (YYYY-MM-DD)
    const today = new Date();
    const dateStr = today.toISOString().split('T')[0]; // YYYY-MM-DD

    // 4. Hitung urutan untuk hari ini
    const countResult = await pool.query(`
      SELECT COUNT(*) as count
      FROM cash_ledger
      WHERE outlet_id = $1 
        AND cash_ledger_category_id = $2
        AND DATE(created_at) = CURRENT_DATE
    `, [outlet_id, cash_ledger_category_id]);

    const currentCount = parseInt(countResult.rows[0].count);
    const sequence = String(currentCount + 1).padStart(3, '0');

    // 5. Generate report number
    const reportNumber = `CS-${jenisCode}-${outletCode}-${dateStr}-${sequence}`;

    return NextResponse.json({
      success: true,
      data: {
        report_number: reportNumber,
        jenis_code: jenisCode,
        outlet_code: outletCode,
        date: dateStr,
        sequence: sequence
      }
    });

  } catch (error: any) {
    console.error("Error generating cash ledger report number:", error);
    return NextResponse.json(
      {
        success: false,
        message: "Gagal generate nomor laporan",
        error: error.message,
      },
      { status: 500 }
    );
  }
}