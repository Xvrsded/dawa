import { NextResponse } from "next/server";
import { getPool } from "@/lib/database";

function normalizeSoCategoryCode(raw: string | null): string {
  if (!raw) return "";
  const code = raw.trim();
  if (!code) return "";

  const lower = code.toLowerCase();
  if (lower === "peralatan") {
    return "peralatan_bulanan";
  }

  return code;
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const rawCode = searchParams.get("code");
    const soCode = normalizeSoCategoryCode(rawCode);

    if (!soCode) {
      return NextResponse.json(
        {
          success: false,
          message: "Parameter 'code' diperlukan untuk menentukan jenis SO",
        },
        { status: 400 }
      );
    }

    const pool = getPool();

    // Step 1: Cek apakah ada item_required_so untuk jenis SO ini
    const checkQuery = `
      SELECT COUNT(*) as count
      FROM item_required_so irs
      JOIN master_stock_opname_category msc ON irs.so_category = msc.id
      WHERE msc.code = $1 AND COALESCE(irs.archived, FALSE) = FALSE
    `;

    const checkResult = await pool.query(checkQuery, [soCode]);
    const hasRequiredItems = parseInt(checkResult.rows[0].count) > 0;

    if (!hasRequiredItems) {
      return NextResponse.json({
        success: true,
        hasRequiredItems: false,
        message: "Tidak ada item required untuk jenis SO ini",
        data: [],
      });
    }

    // Step 2: Ambil category yang digunakan oleh jenis SO ini
    const categoryQuery = `
      SELECT DISTINCT 
        cir.id,
        cir.name,
        cir.item_category_id,
        ic.name as item_category_name
      FROM item_required_so irs
      JOIN category_item_required_so cir ON irs.category_item_required_so_id = cir.id
      LEFT JOIN item_category ic ON cir.item_category_id = ic.id
      JOIN master_stock_opname_category msc ON irs.so_category = msc.id
      WHERE msc.code = $1 
        AND COALESCE(irs.archived, FALSE) = FALSE 
        AND COALESCE(cir.archived, FALSE) = FALSE
      ORDER BY cir.name ASC
    `;

    const categoryResult = await pool.query(categoryQuery, [soCode]);

    return NextResponse.json({
      success: true,
      hasRequiredItems: true,
      code: soCode,
      message: "Data category item required SO berhasil diambil",
      total: categoryResult.rows.length,
      data: categoryResult.rows,
    });

  } catch (error: any) {
    console.error("Error fetching category-list-tem-so:", error);
    return NextResponse.json(
      {
        success: false,
        message: "Gagal mengambil data category item required SO",
        error: error.message,
      },
      { status: 500 }
    );
  }
}