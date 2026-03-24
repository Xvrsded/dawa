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
    const code = normalizeSoCategoryCode(rawCode);
    const categoryIds = searchParams.get("category_ids");

    if (!code) {
      return NextResponse.json(
        {
          success: false,
          message: "Parameter 'code' diperlukan untuk menentukan jenis SO",
        },
        { status: 400 }
      );
    }

    const pool = getPool();

    // Step 1: Cari so_category ID berdasarkan code dari master_stock_opname_category
    const categoryQuery = `
      SELECT id, code, name
      FROM master_stock_opname_category
      WHERE code = $1 AND COALESCE(archived, FALSE) = FALSE
    `;

    const categoryResult = await pool.query(categoryQuery, [code]);

    if (categoryResult.rows.length === 0) {
      return NextResponse.json(
        {
          success: false,
          message: `Jenis SO dengan code '${code}' tidak ditemukan`,
        },
        { status: 404 }
      );
    }

    const soCategory = categoryResult.rows[0];

    // Step 2: Build query untuk item_required_so
    let query = `
      SELECT 
        i.id,
        i.name AS name,
        u.id AS unit_id,
        u.name AS unit_name,
        ir.item_id,
        ir.so_category,
        ir.category_item_required_so_id,
        cir.name as category_name
      FROM item_required_so ir
      JOIN item i ON i.id = ir.item_id
      LEFT JOIN unit u ON i.unit_id = u.id
      JOIN category_item_required_so cir ON ir.category_item_required_so_id = cir.id
      WHERE ir.so_category = $1 
        AND COALESCE(ir.archived, FALSE) = FALSE
        AND COALESCE(cir.archived, FALSE) = FALSE
    `;

    const values: any[] = [soCategory.id];

    // Step 3: Filter berdasarkan category_ids jika ada
    if (categoryIds) {
      const categoryIdArray = categoryIds.split(',').filter(id => id.trim());
      if (categoryIdArray.length > 0) {
        query += ` AND ir.category_item_required_so_id IN (${categoryIdArray.map((_, index) => `$${index + 2}`).join(', ')})`;
        values.push(...categoryIdArray);
      }
    }

    query += ` ORDER BY cir.name ASC, i.name ASC`;

    const result = await pool.query(query, values);

    // Step 4: Group response berdasarkan category
    const groupedData: Record<string, any[]> = {};
    
    result.rows.forEach((row: any) => {
      const categoryId = row.category_item_required_so_id;
      const categoryName = row.category_name;
      
      if (!groupedData[categoryId]) {
        groupedData[categoryId] = [];
      }
      
      groupedData[categoryId].push({
        id: row.id,
        name: row.name,
        unit_id: row.unit_id,
        unit_name: row.unit_name,
        so_category: row.so_category,
        category_item_required_so_id: row.category_item_required_so_id,
        category_name: row.category_name
      });
    });

    // Step 5: Format response sesuai requirement
    // Gunakan rawCode (code asli dari parameter) sebagai key di jenis_so
    const response: any = {
      success: true,
      jenis_so: {
        [rawCode || code]: groupedData
      },
      metadata: {
        so_category_id: soCategory.id,
        so_category_code: soCategory.code,
        so_category_name: soCategory.name,
        total_categories: Object.keys(groupedData).length,
        total_items: result.rows.length,
        category_ids: categoryIds || 'all'
      }
    };

    return NextResponse.json(response);

  } catch (error: any) {
    console.error("Error fetching list-item-so:", error);
    return NextResponse.json(
      {
        success: false,
        message: "Gagal mengambil data item untuk Stock Opname",
        error: error.message,
      },
      { status: 500 }
    );
  }
}
