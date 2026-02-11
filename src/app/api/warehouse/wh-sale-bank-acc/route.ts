
import { NextResponse } from "next/server";
import { getPool } from "@/lib/database";
// @ts-ignore
import { readAuthFromRequestPerUserAsync } from "@/lib/auth";

// GET /api/warehouse/wh-sale-bank-acc
// Mengambil daftar rekening bank yang bisa dipakai di halaman warehouse (POS gudang)
export async function GET(req: Request) {
  try {
    // Minimal auth: pastikan user valid (boleh warehouse admin / management admin, dll.)
    // @ts-ignore
    const nextReq = req as any;
    const { user, error } = await readAuthFromRequestPerUserAsync(nextReq);
    if (error || !user) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }

    const pool = getPool();

    const sql = `
      SELECT
        id,
        bank_name,
        account_number,
        account_name,
        created_at,
        updated_at,
        archived
      FROM warehouse_sale_bank_accounts
      WHERE COALESCE(archived, false) = false
      ORDER BY bank_name ASC, account_number ASC;
    `;

    const res = await pool.query(sql);

    return NextResponse.json({ success: true, data: res.rows });
  } catch (err: any) {
    console.error("Error fetching warehouse_sale_bank_accounts:", err);
    return NextResponse.json(
      {
        success: false,
        message: "Gagal mengambil data rekening bank warehouse",
        error: err?.message || String(err),
      },
      { status: 500 }
    );
  }
}
