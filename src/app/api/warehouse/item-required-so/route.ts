import { NextRequest, NextResponse } from "next/server";
import { getPool } from "@/lib/database";

// API untuk mengelola item wajib SO (item_required_so)
// - GET  /api/warehouse/item-required-so?so_category=...
// - POST /api/warehouse/item-required-so
//        { so_category: string, item_ids: string[] }

const ALLOWED_SO_CATEGORIES = new Set([
  "bahan_baku",
  "peralatan",
  "besar_rutin_bahan_baku",
  "besar_rutin_peralatan",
  "besar_khusus_bahan_baku",
  "besar_khusus_peralatan",
]);

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const rawCategory = searchParams.get("so_category") || searchParams.get("type");

    const categoryMap: Record<string, string> = {
      bahan_baku: "bahan_baku",
      "bahan-baku": "bahan_baku",
      bahan: "bahan_baku",
      peralatan: "peralatan",
      alat: "peralatan",
      besar_rutin_bahan_baku: "besar_rutin_bahan_baku",
      "besar-rutin-bahan-baku": "besar_rutin_bahan_baku",
      besar_rutin_peralatan: "besar_rutin_peralatan",
      "besar-rutin-peralatan": "besar_rutin_peralatan",
      besar_khusus_bahan_baku: "besar_khusus_bahan_baku",
      "besar-khusus-bahan-baku": "besar_khusus_bahan_baku",
      besar_khusus_peralatan: "besar_khusus_peralatan",
      "besar-khusus-peralatan": "besar_khusus_peralatan",
    };

    const normalized = rawCategory ? categoryMap[rawCategory] : undefined;
    const soCategory = normalized && ALLOWED_SO_CATEGORIES.has(normalized) ? normalized : null;

    const pool = getPool();

    let result;
    if (soCategory) {
      result = await pool.query(
        `SELECT
           irs.id,
           irs.item_id,
           irs.so_category,
           i.name AS item_name,
           i.sku,
           u.name AS unit_name,
           ic.name AS category_name,
           irs.created_at,
           irs.updated_at
         FROM item_required_so irs
         JOIN item i ON irs.item_id = i.id
         LEFT JOIN unit u ON i.unit_id = u.id
         LEFT JOIN item_category ic ON i.item_category_id = ic.id
         WHERE irs.so_category = $1
         ORDER BY ic.name NULLS LAST, i.name ASC`,
        [soCategory]
      );
    } else {
      result = await pool.query(
        `SELECT
           irs.id,
           irs.item_id,
           irs.so_category,
           i.name AS item_name,
           i.sku,
           u.name AS unit_name,
           ic.name AS category_name,
           irs.created_at,
           irs.updated_at
         FROM item_required_so irs
         JOIN item i ON irs.item_id = i.id
         LEFT JOIN unit u ON i.unit_id = u.id
         LEFT JOIN item_category ic ON i.item_category_id = ic.id
         ORDER BY irs.so_category ASC, ic.name NULLS LAST, i.name ASC`
      );
    }

    return NextResponse.json({ success: true, data: result.rows });
  } catch (error: any) {
    console.error("Error fetching item_required_so:", error);
    return NextResponse.json(
      { success: false, message: "Gagal mengambil item wajib SO", error: error?.message || String(error) },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const {
      so_category,
      item_ids,
    }: {
      so_category?: string;
      item_ids?: string[];
    } = body || {};

    const cat = typeof so_category === "string" ? so_category.trim() : "";
    if (!cat || !ALLOWED_SO_CATEGORIES.has(cat)) {
      return NextResponse.json(
        { success: false, message: "so_category tidak valid" },
        { status: 400 }
      );
    }

    const itemsArray = Array.isArray(item_ids) ? item_ids.filter((id) => !!id) : [];

    const pool = getPool();
    await pool.query("BEGIN");

    try {
      // Hapus dulu semua item untuk kategori ini, lalu insert ulang dari item_ids
      await pool.query(`DELETE FROM item_required_so WHERE so_category = $1`, [cat]);

      if (itemsArray.length > 0) {
        await pool.query(
          `INSERT INTO item_required_so (item_id, so_category)
           SELECT UNNEST($1::uuid[]), $2`,
          [itemsArray, cat]
        );
      }

      await pool.query("COMMIT");

      return NextResponse.json({ success: true });
    } catch (innerErr: any) {
      try {
        await pool.query("ROLLBACK");
      } catch {}
      console.error("Error saving item_required_so:", innerErr);
      return NextResponse.json(
        {
          success: false,
          message: "Gagal menyimpan item wajib SO",
          error: innerErr?.message || String(innerErr),
        },
        { status: 500 }
      );
    }
  } catch (error: any) {
    console.error("Error in item_required_so POST:", error);
    return NextResponse.json(
      { success: false, message: "Gagal menyimpan item wajib SO", error: error?.message || String(error) },
      { status: 500 }
    );
  }
}
