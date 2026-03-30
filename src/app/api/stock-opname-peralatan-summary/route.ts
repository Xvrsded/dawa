import { NextRequest, NextResponse } from "next/server";
import { getPool } from "@/lib/database";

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
          AND LOWER(msc.code) IN ('peralatan_bulanan', 'peralatan')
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
        ), 0)::numeric AS peralatan_value
      FROM latest_opname lo
      JOIN stock_opname_item soi
        ON soi.stock_opname_id = lo.stock_opname_id
       AND (soi.archived IS FALSE OR soi.archived IS NULL)
      JOIN item i
        ON i.id = soi.item_id
       AND (i.archived IS FALSE OR i.archived IS NULL)
      LEFT JOIN LATERAL (
        SELECT MAX(COALESCE(wi.transfer_price, wi.base_cost, 0))::numeric AS price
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
      // Debug query 1: Count stock_opname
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
            AND LOWER(msc.code) IN ('peralatan_bulanan', 'peralatan')
            AND sos.opname_date::date >= $2
            AND sos.opname_date::date <= $3;
        `,
        [outletId, startDate, endDate]
      );

      // Debug query 2: Count items and check prices
      const dbgItemsRes = await pool.query(
        `
          WITH latest_opname AS (
            SELECT so.id AS stock_opname_id
            FROM stock_opname so
            JOIN stock_opname_session sos ON sos.id = so.stock_opname_session_id
            JOIN master_stock_opname_category msc ON msc.id = COALESCE(so.so_category, sos.so_category)
            WHERE so.outlet_id = $1
              AND (so.archived IS FALSE OR so.archived IS NULL)
              AND so.status = 'success'
              AND (msc.archived IS FALSE OR msc.archived IS NULL)
              AND LOWER(msc.code) IN ('peralatan_bulanan', 'peralatan')
              AND sos.opname_date::date >= $2
              AND sos.opname_date::date <= $3
            ORDER BY sos.opname_date DESC, so.created_at DESC
            LIMIT 1
          )
          SELECT 
            COUNT(soi.id)::int AS item_count,
            SUM(COALESCE(soi.qty, 0))::numeric AS total_qty,
            COUNT(wi.id)::int AS items_with_price,
            SUM(COALESCE(wi.transfer_price, wi.base_cost, 0))::numeric AS sum_prices
          FROM latest_opname lo
          JOIN stock_opname_item soi ON soi.stock_opname_id = lo.stock_opname_id
          LEFT JOIN warehouse_item wi ON wi.item_id = soi.item_id AND (wi.archived IS FALSE OR wi.archived IS NULL)
          WHERE (soi.archived IS FALSE OR soi.archived IS NULL);
        `,
        [outletId, startDate, endDate]
      );

      // Debug query 3: Sample items detail
      const dbgDetailRes = await pool.query(
        `
          WITH latest_opname AS (
            SELECT so.id AS stock_opname_id
            FROM stock_opname so
            JOIN stock_opname_session sos ON sos.id = so.stock_opname_session_id
            JOIN master_stock_opname_category msc ON msc.id = COALESCE(so.so_category, sos.so_category)
            WHERE so.outlet_id = $1
              AND (so.archived IS FALSE OR so.archived IS NULL)
              AND so.status = 'success'
              AND (msc.archived IS FALSE OR msc.archived IS NULL)
              AND LOWER(msc.code) IN ('peralatan_bulanan', 'peralatan')
              AND sos.opname_date::date >= $2
              AND sos.opname_date::date <= $3
            ORDER BY sos.opname_date DESC, so.created_at DESC
            LIMIT 1
          )
          SELECT 
            soi.item_id,
            i.name AS item_name,
            soi.qty,
            wi.transfer_price,
            wi.base_cost
          FROM latest_opname lo
          JOIN stock_opname_item soi ON soi.stock_opname_id = lo.stock_opname_id
          JOIN item i ON i.id = soi.item_id
          LEFT JOIN warehouse_item wi ON wi.item_id = soi.item_id AND (wi.archived IS FALSE OR wi.archived IS NULL)
          WHERE (soi.archived IS FALSE OR soi.archived IS NULL)
          LIMIT 5;
        `,
        [outletId, startDate, endDate]
      );

      // Debug query 4: All peralatan SO without date filter
      const dbgAllRes = await pool.query(
        `
          SELECT
            so.id AS stock_opname_id,
            so.outlet_id,
            sos.opname_date::date AS opname_date,
            msc.code AS category_code,
            so.status
          FROM stock_opname so
          JOIN stock_opname_session sos ON sos.id = so.stock_opname_session_id
          JOIN master_stock_opname_category msc ON msc.id = COALESCE(so.so_category, sos.so_category)
          WHERE so.outlet_id = $1
            AND (so.archived IS FALSE OR so.archived IS NULL)
            AND so.status = 'success'
            AND (msc.archived IS FALSE OR msc.archived IS NULL)
            AND LOWER(msc.code) IN ('peralatan_bulanan', 'peralatan')
          ORDER BY sos.opname_date DESC
          LIMIT 10;
        `,
        [outletId]
      );

      debugInfo = {
        opname_count: Number(dbgRes.rows?.[0]?.opname_count || 0),
        min_opname_date: dbgRes.rows?.[0]?.min_opname_date ?? null,
        max_opname_date: dbgRes.rows?.[0]?.max_opname_date ?? null,
        latest_opname_found: !!row?.stock_opname_id,
        items_summary: {
          item_count: Number(dbgItemsRes.rows?.[0]?.item_count || 0),
          total_qty: Number(dbgItemsRes.rows?.[0]?.total_qty || 0),
          items_with_price: Number(dbgItemsRes.rows?.[0]?.items_with_price || 0),
          sum_prices: Number(dbgItemsRes.rows?.[0]?.sum_prices || 0),
        },
        sample_items: dbgDetailRes.rows || [],
        all_peralatan_so: dbgAllRes.rows || [],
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
        peralatan_value: Number(row?.peralatan_value || 0),
      },
      ...(debug ? { debug: debugInfo } : {}),
    });
  } catch (error) {
    console.error("Error fetching stock opname peralatan summary:", error);
    return NextResponse.json(
      { success: false, error: "Failed to fetch stock opname peralatan summary" },
      { status: 500 }
    );
  }
}
