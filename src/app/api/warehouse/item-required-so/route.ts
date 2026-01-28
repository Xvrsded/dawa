import { NextRequest, NextResponse } from "next/server";
import { getPool } from "@/lib/database";

// API untuk mengelola item wajib SO (item_required_so)
// - GET  /api/warehouse/item-required-so?so_category=...  (master_stock_opname_category.code)
// - POST /api/warehouse/item-required-so
//        { so_category: string, item_ids: string[] }      (so_category = master code)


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

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const rawCategory = searchParams.get("so_category") || searchParams.get("type");

    const pool = getPool();

    let result;
    if (rawCategory) {
      // so_category dianggap sebagai code di master_stock_opname_category
      const code = normalizeSoCategoryCode(String(rawCategory));
      const lowered = code.toLowerCase();

      const catRes = await pool.query(
        `SELECT id FROM master_stock_opname_category WHERE LOWER(code) = $1 AND archived = FALSE LIMIT 1`,
        [lowered]
      );

      if (catRes.rowCount === 0) {
        return NextResponse.json(
          {
            success: false,
            message: "Kategori SO tidak ditemukan untuk code tersebut",
          },
          { status: 400 }
        );
      }

      const soCategoryId = catRes.rows[0].id; // UUID

      result = await pool.query(
        `SELECT
           irs.id,
           irs.item_id,
           irs.so_category,
           i.name AS item_name,
           i.sku,
           u.name AS unit_name,
           -- Prefer kategori khusus dari category_item_required_so jika ada, fallback ke nama kategori item asli
           COALESCE(cirs.name, ic.name) AS category_label,
           irs.created_at,
           irs.updated_at
         FROM item_required_so irs
         JOIN item i ON irs.item_id = i.id
         LEFT JOIN unit u ON i.unit_id = u.id
         LEFT JOIN item_category ic ON i.item_category_id = ic.id
         LEFT JOIN category_item_required_so cirs ON cirs.item_category_id = ic.id AND cirs.archived = FALSE
         WHERE irs.so_category = $1
         ORDER BY category_label NULLS LAST, i.name ASC`,
        [soCategoryId]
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
           COALESCE(cirs.name, ic.name) AS category_label,
           irs.created_at,
           irs.updated_at
         FROM item_required_so irs
         JOIN item i ON irs.item_id = i.id
         LEFT JOIN unit u ON i.unit_id = u.id
         LEFT JOIN item_category ic ON i.item_category_id = ic.id
         LEFT JOIN category_item_required_so cirs ON cirs.item_category_id = ic.id AND cirs.archived = FALSE
         ORDER BY irs.so_category ASC, category_label NULLS LAST, i.name ASC`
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

    // so_category dianggap sebagai master_stock_opname_category.code
    const catCode = normalizeSoCategoryCode(
      typeof so_category === "string" ? so_category : ""
    );
    if (!catCode) {
      return NextResponse.json(
        { success: false, message: "so_category tidak valid" },
        { status: 400 }
      );
    }

    const itemsArray = Array.isArray(item_ids) ? item_ids.filter((id) => !!id) : [];

    const pool = getPool();

    const catRes = await pool.query(
      `SELECT id FROM master_stock_opname_category WHERE code = $1 AND archived = FALSE LIMIT 1`,
      [catCode]
    );

    if (catRes.rowCount === 0) {
      return NextResponse.json(
        {
          success: false,
          message: "Kategori SO tidak ditemukan untuk code tersebut",
        },
        { status: 400 }
      );
    }

    const soCategoryId = catRes.rows[0].id; // UUID
    await pool.query("BEGIN");

    try {
      // Hapus dulu semua item untuk kategori ini, lalu insert ulang dari item_ids
      await pool.query(`DELETE FROM item_required_so WHERE so_category = $1`, [soCategoryId]);

      if (itemsArray.length > 0) {
        // Insert item wajib SO untuk kategori ini.
        // category_item_required_so_id diisi berdasarkan item_category_id dari item.
        await pool.query(
          `INSERT INTO item_required_so (item_id, so_category, category_item_required_so_id)
           SELECT DISTINCT ON (i.id)
             i.id AS item_id,
             $2 AS so_category,
             cirs.id AS category_item_required_so_id
           FROM UNNEST($1::uuid[]) AS t(item_id)
           JOIN item i ON i.id = t.item_id
           JOIN category_item_required_so cirs
             ON cirs.item_category_id = i.item_category_id
            AND cirs.archived = FALSE
           ORDER BY i.id, cirs.created_at DESC`,
          [itemsArray, soCategoryId]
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
