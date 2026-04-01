import { NextRequest, NextResponse } from "next/server";
import { getPool } from "@/lib/database";

// GET /api/stock-opname-closing-summary?outlet_id=...&start_date=YYYY-MM-DD&end_date=YYYY-MM-DD
// Mengembalikan nilai stok akhir (B) berdasarkan stock opname kategori 'besar_rutin' (status success)
// pada periode yang diminta, khusus item kategori 'Bahan Baku'.
// Nilai dihitung: SUM(qty * warehouse_item.transfer_price) (fallback ke base_cost bila transfer_price null).
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const outletId = searchParams.get("outlet_id");
    const startDate = searchParams.get("start_date");
    const endDate = searchParams.get("end_date");
    const debug = (searchParams.get("debug") || "").toLowerCase() === "1";

    if (!outletId || !startDate || !endDate) {
      return NextResponse.json(
        {
          success: false,
          error: "Missing required query params: outlet_id, start_date, end_date",
        },
        { status: 400 }
      );
    }

    const query = `
      WITH latest_opname AS (
        SELECT
          so.id AS stock_opname_id,
          sos.opname_date::date AS opname_date
        FROM stock_opname so
        JOIN stock_opname_session sos
          ON sos.id = so.stock_opname_session_id
        JOIN master_stock_opname_category msc
          ON msc.id = COALESCE(so.so_category, sos.so_category)
        WHERE so.outlet_id = $1
          AND (so.archived IS FALSE OR so.archived IS NULL)
          AND so.status = 'success'
          AND (msc.archived IS FALSE OR msc.archived IS NULL)
          AND LOWER(TRIM(msc.code)) = 'besar_rutin'
          AND sos.opname_date::date >= $2
          AND sos.opname_date::date <= $3
        ORDER BY sos.opname_date DESC, so.created_at DESC
        LIMIT 1
      )
      SELECT
        lo.stock_opname_id,
        lo.opname_date,
        COALESCE(SUM(
          COALESCE(soi.qty, 0) * COALESCE(price.price, 0)
        ), 0)::numeric AS closing_value
      FROM latest_opname lo
      JOIN stock_opname_item soi
        ON soi.stock_opname_id = lo.stock_opname_id
       AND (soi.archived IS FALSE OR soi.archived IS NULL)
      JOIN item i
        ON i.id = soi.item_id
       AND (i.archived IS FALSE OR i.archived IS NULL)
      JOIN item_category ic
        ON ic.id = i.item_category_id
       AND (ic.archived IS FALSE OR ic.archived IS NULL)
       AND LOWER(TRIM(ic.name)) = 'bahan baku'
      LEFT JOIN LATERAL (
        SELECT COALESCE(MAX(wi.transfer_price), MAX(wi.base_cost), 0)::numeric AS price
        FROM warehouse_item wi
        WHERE wi.item_id = i.id
          AND (wi.archived IS FALSE OR wi.archived IS NULL)
      ) price ON TRUE
      GROUP BY lo.stock_opname_id, lo.opname_date;
    `;

    const pool = getPool();
    const res = await pool.query(query, [outletId, startDate, endDate]);
    const row = res.rows?.[0] || null;

    let debugInfo: any = undefined;
    if (debug) {
      const dbgRes = await pool.query(
        `
          SELECT
            COUNT(*)::int AS opname_count,
            MIN(sos.opname_date::date) AS min_opname_date,
            MAX(sos.opname_date::date) AS max_opname_date
          FROM stock_opname so
          JOIN stock_opname_session sos
            ON sos.id = so.stock_opname_session_id
          JOIN master_stock_opname_category msc
            ON msc.id = COALESCE(so.so_category, sos.so_category)
          WHERE so.outlet_id = $1
            AND (so.archived IS FALSE OR so.archived IS NULL)
            AND so.status = 'success'
            AND (msc.archived IS FALSE OR msc.archived IS NULL)
            AND LOWER(TRIM(msc.code)) = 'besar_rutin'
            AND sos.opname_date::date >= $2
            AND sos.opname_date::date <= $3;
        `,
        [outletId, startDate, endDate]
      );

      // Check item categories available
      const categoriesRes = await pool.query(
        `
          SELECT DISTINCT LOWER(TRIM(ic.name)) AS category_name, COUNT(*)::int AS item_count
          FROM stock_opname so
          JOIN stock_opname_session sos ON sos.id = so.stock_opname_session_id
          JOIN master_stock_opname_category msc ON msc.id = COALESCE(so.so_category, sos.so_category)
          JOIN stock_opname_item soi ON soi.stock_opname_id = so.id
          JOIN item i ON i.id = soi.item_id
          JOIN item_category ic ON ic.id = i.item_category_id
          WHERE so.outlet_id = $1
            AND (so.archived IS FALSE OR so.archived IS NULL)
            AND so.status = 'success'
            AND (msc.archived IS FALSE OR msc.archived IS NULL)
            AND LOWER(TRIM(msc.code)) = 'besar_rutin'
            AND sos.opname_date::date >= $2
            AND sos.opname_date::date <= $3
          GROUP BY LOWER(TRIM(ic.name))
          ORDER BY item_count DESC;
        `,
        [outletId, startDate, endDate]
      );

      // Check if items have prices
      const pricesRes = await pool.query(
        `
          SELECT 
            COUNT(DISTINCT soi.item_id)::int AS total_items,
            COUNT(DISTINCT CASE WHEN wi.id IS NOT NULL THEN soi.item_id END)::int AS items_with_warehouse_price,
            SUM(soi.qty * COALESCE(wi.transfer_price, wi.base_cost, 0))::numeric AS total_value
          FROM stock_opname so
          JOIN stock_opname_session sos ON sos.id = so.stock_opname_session_id
          JOIN master_stock_opname_category msc ON msc.id = COALESCE(so.so_category, sos.so_category)
          JOIN stock_opname_item soi ON soi.stock_opname_id = so.id
          JOIN item i ON i.id = soi.item_id
          JOIN item_category ic ON ic.id = i.item_category_id
          LEFT JOIN warehouse_item wi ON wi.item_id = i.id AND (wi.archived IS FALSE OR wi.archived IS NULL)
          WHERE so.outlet_id = $1
            AND (so.archived IS FALSE OR so.archived IS NULL)
            AND so.status = 'success'
            AND (msc.archived IS FALSE OR msc.archived IS NULL)
            AND LOWER(TRIM(msc.code)) = 'besar_rutin'
            AND LOWER(TRIM(ic.name)) = 'bahan baku'
            AND sos.opname_date::date >= $2
            AND sos.opname_date::date <= $3;
        `,
        [outletId, startDate, endDate]
      );

      debugInfo = {
        opname_count: Number(dbgRes.rows?.[0]?.opname_count || 0),
        min_opname_date: dbgRes.rows?.[0]?.min_opname_date ?? null,
        max_opname_date: dbgRes.rows?.[0]?.max_opname_date ?? null,
        latest_opname_found: !!row?.stock_opname_id,
        available_categories: categoriesRes.rows || [],
        price_info: pricesRes.rows?.[0] || null,
      };
    }

    return NextResponse.json({
      success: true,
      data: {
        outlet_id: outletId,
        start_date: startDate,
        end_date: endDate,
        stock_opname_id: row?.stock_opname_id ?? null,
        opname_date: row?.opname_date ?? null,
        closing_value: Number(row?.closing_value || 0),
      },
      ...(debug ? { debug: debugInfo } : {}),
    });
  } catch (error) {
    console.error("Error fetching stock opname closing summary:", error);
    return NextResponse.json(
      { success: false, error: "Failed to fetch stock opname closing summary" },
      { status: 500 }
    );
  }
}
