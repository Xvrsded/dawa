import { NextRequest, NextResponse } from 'next/server';
import pool from '@/lib/db';

// GET /api/warehouse-sale-summary?outlet_id=...&start_date=YYYY-MM-DD&end_date=YYYY-MM-DD
// Mengembalikan total pembelian bahan baku (sum total_amount) per outlet dan periode tanggal
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const outletId = searchParams.get('outlet_id');
    const startDate = searchParams.get('start_date');
    const endDate = searchParams.get('end_date');
    const debug = (searchParams.get('debug') || '').toLowerCase() === '1';

    if (!outletId || !startDate || !endDate) {
      return NextResponse.json(
        {
          success: false,
          error: 'Missing required query params: outlet_id, start_date, end_date',
        },
        { status: 400 }
      );
    }

    const query = `
      SELECT
        COALESCE((
          SELECT SUM(ws.total_amount)
          FROM warehouse_sale ws
          LEFT JOIN warehouse_buyer wb
            ON wb.id = ws.buyer_id
          WHERE COALESCE(ws.outlet_id, wb.outlet_id) = $1
            AND (ws.archived IS FALSE OR ws.archived IS NULL)
            AND (wb.archived IS FALSE OR wb.archived IS NULL OR wb.id IS NULL)
            AND DATE(COALESCE(ws.sale_date, ws.created_at)) >= $2
            AND DATE(COALESCE(ws.sale_date, ws.created_at)) <= $3
        ), 0)::numeric AS warehouse_sale_total,
        COALESCE((
          SELECT SUM(ws.shipping_cost)
          FROM warehouse_sale ws
          LEFT JOIN warehouse_buyer wb
            ON wb.id = ws.buyer_id
          WHERE COALESCE(ws.outlet_id, wb.outlet_id) = $1
            AND (ws.archived IS FALSE OR ws.archived IS NULL)
            AND (wb.archived IS FALSE OR wb.archived IS NULL OR wb.id IS NULL)
            AND DATE(COALESCE(ws.sale_date, ws.created_at)) >= $2
            AND DATE(COALESCE(ws.sale_date, ws.created_at)) <= $3
        ), 0)::numeric AS shipping_cost_total,
        COALESCE((
          SELECT SUM(wsi.total_price)
          FROM warehouse_sale ws
          LEFT JOIN warehouse_buyer wb
            ON wb.id = ws.buyer_id
          JOIN warehouse_sale_item wsi
            ON wsi.warehouse_sale_id = ws.id
          JOIN item i
            ON i.id = wsi.item_id
          JOIN item_subcategory isc
            ON isc.id = i.item_subcategory_id
          WHERE COALESCE(ws.outlet_id, wb.outlet_id) = $1
            AND (ws.archived IS FALSE OR ws.archived IS NULL)
            AND (wsi.archived IS FALSE OR wsi.archived IS NULL)
            AND (i.archived IS FALSE OR i.archived IS NULL)
            AND (isc.archived IS FALSE OR isc.archived IS NULL)
            AND (wb.archived IS FALSE OR wb.archived IS NULL OR wb.id IS NULL)
            AND DATE(COALESCE(ws.sale_date, ws.created_at)) >= $2
            AND DATE(COALESCE(ws.sale_date, ws.created_at)) <= $3
            AND LOWER(isc.name) = LOWER('Perlengkapan Dapur')
        ), 0)::numeric AS beban_perlengkapan_dapur_total,
        COALESCE((
          SELECT SUM(wsi.total_price)
          FROM warehouse_sale ws
          LEFT JOIN warehouse_buyer wb
            ON wb.id = ws.buyer_id
          JOIN warehouse_sale_item wsi
            ON wsi.warehouse_sale_id = ws.id
          JOIN item i
            ON i.id = wsi.item_id
          JOIN item_subcategory isc
            ON isc.id = i.item_subcategory_id
          WHERE COALESCE(ws.outlet_id, wb.outlet_id) = $1
            AND (ws.archived IS FALSE OR ws.archived IS NULL)
            AND (wsi.archived IS FALSE OR wsi.archived IS NULL)
            AND (i.archived IS FALSE OR i.archived IS NULL)
            AND (isc.archived IS FALSE OR isc.archived IS NULL)
            AND (wb.archived IS FALSE OR wb.archived IS NULL OR wb.id IS NULL)
            AND DATE(COALESCE(ws.sale_date, ws.created_at)) >= $2
            AND DATE(COALESCE(ws.sale_date, ws.created_at)) <= $3
            AND LOWER(isc.name) = LOWER('Perlengkapan Kasir')
        ), 0)::numeric AS beban_perlengkapan_kasir_total,
        COALESCE((
          SELECT SUM(cl.amount)
          FROM cash_ledger cl
          JOIN cash_ledger_category cc
            ON cc.id = cl.cash_ledger_category_id
          WHERE cl.outlet_id = $1
            AND (cl.archived IS FALSE OR cl.archived IS NULL)
            AND (cc.archived IS FALSE OR cc.archived IS NULL)
            AND cc.type = 'out'
            AND DATE(cl.created_at) >= $2
            AND DATE(cl.created_at) <= $3
        ), 0)::numeric AS cash_ledger_total
        ,
        COALESCE((
          SELECT SUM(cl.amount)
          FROM cash_ledger cl
          JOIN cash_ledger_category cc
            ON cc.id = cl.cash_ledger_category_id
          WHERE cl.outlet_id = $1
            AND (cl.archived IS FALSE OR cl.archived IS NULL)
            AND (cc.archived IS FALSE OR cc.archived IS NULL)
            AND LOWER(TRIM(cc.type)) = 'out'
            AND UPPER(TRIM(cc.code)) = 'OUT_IPL'
            AND DATE(cl.created_at) >= $2
            AND DATE(cl.created_at) <= $3
        ), 0)::numeric AS biaya_utilitas_total
    `;

    const result = await pool.query(query, [outletId, startDate, endDate]);
    const warehouseSaleTotal = Number(result.rows?.[0]?.warehouse_sale_total || 0);
    const shippingCostTotal = Number(result.rows?.[0]?.shipping_cost_total || 0);
    const bebanPerlengkapanDapurTotal = Number(result.rows?.[0]?.beban_perlengkapan_dapur_total || 0);
    const bebanPerlengkapanKasirTotal = Number(result.rows?.[0]?.beban_perlengkapan_kasir_total || 0);
    const cashLedgerTotal = Number(result.rows?.[0]?.cash_ledger_total || 0);
    const biayaUtilitasTotal = Number(result.rows?.[0]?.biaya_utilitas_total || 0);
    const totalAmount = warehouseSaleTotal + cashLedgerTotal;

    let debugInfo: any = null;
    if (debug) {
      const dbgRes = await pool.query(
        `SELECT
           COUNT(*)::int AS total_rows,
           MIN(COALESCE(warehouse_sale.sale_date, warehouse_sale.created_at)) AS min_date,
           MAX(COALESCE(warehouse_sale.sale_date, warehouse_sale.created_at)) AS max_date,
           COUNT(*) FILTER (
             WHERE DATE(COALESCE(warehouse_sale.sale_date, warehouse_sale.created_at)) >= $2
               AND DATE(COALESCE(warehouse_sale.sale_date, warehouse_sale.created_at)) <= $3
           )::int AS rows_in_range,
           MIN(COALESCE(warehouse_sale.sale_date, warehouse_sale.created_at)) FILTER (
             WHERE DATE(COALESCE(warehouse_sale.sale_date, warehouse_sale.created_at)) >= $2
               AND DATE(COALESCE(warehouse_sale.sale_date, warehouse_sale.created_at)) <= $3
           ) AS min_date_in_range,
           MAX(COALESCE(warehouse_sale.sale_date, warehouse_sale.created_at)) FILTER (
             WHERE DATE(COALESCE(warehouse_sale.sale_date, warehouse_sale.created_at)) >= $2
               AND DATE(COALESCE(warehouse_sale.sale_date, warehouse_sale.created_at)) <= $3
           ) AS max_date_in_range
         FROM warehouse_sale
         LEFT JOIN warehouse_buyer wb
           ON wb.id = warehouse_sale.buyer_id
         WHERE COALESCE(warehouse_sale.outlet_id, wb.outlet_id) = $1
           AND (warehouse_sale.archived IS FALSE OR warehouse_sale.archived IS NULL)
           AND (wb.archived IS FALSE OR wb.archived IS NULL OR wb.id IS NULL)`,
        [outletId, startDate, endDate]
      );
      const utilRowsRes = await pool.query(
        `SELECT
           COUNT(*)::int AS total_rows,
           COUNT(*) FILTER (
             WHERE DATE(cl.created_at) >= $2
               AND DATE(cl.created_at) <= $3
           )::int AS rows_in_range,
           MIN(cl.created_at) AS min_date,
           MAX(cl.created_at) AS max_date,
           COALESCE(SUM(cl.amount) FILTER (
             WHERE DATE(cl.created_at) >= $2
               AND DATE(cl.created_at) <= $3
           ), 0)::numeric AS amount_in_range
         FROM cash_ledger cl
        WHERE cl.outlet_id = $1
          AND (cl.archived IS FALSE OR cl.archived IS NULL)`,
        [outletId, startDate, endDate]
      );

      const utilCategoriesRes = await pool.query(
        `SELECT
           TRIM(cc.code) AS code,
           TRIM(cc.type) AS type,
           COUNT(*)::int AS rows,
           COALESCE(SUM(cl.amount), 0)::numeric AS amount
         FROM cash_ledger cl
         JOIN cash_ledger_category cc
           ON cc.id = cl.cash_ledger_category_id
        WHERE cl.outlet_id = $1
          AND (cl.archived IS FALSE OR cl.archived IS NULL)
          AND (cc.archived IS FALSE OR cc.archived IS NULL)
          AND DATE(cl.created_at) >= $2
          AND DATE(cl.created_at) <= $3
        GROUP BY TRIM(cc.code), TRIM(cc.type)
        ORDER BY rows DESC, amount DESC
        LIMIT 50`,
        [outletId, startDate, endDate]
      );

      const utilOutRes = await pool.query(
        `SELECT
           COALESCE(SUM(cl.amount), 0)::numeric AS biaya_utilitas_total
         FROM cash_ledger cl
         JOIN cash_ledger_category cc
           ON cc.id = cl.cash_ledger_category_id
        WHERE cl.outlet_id = $1
          AND (cl.archived IS FALSE OR cl.archived IS NULL)
          AND (cc.archived IS FALSE OR cc.archived IS NULL)
          AND LOWER(TRIM(cc.type)) = 'out'
          AND UPPER(TRIM(cc.code)) = 'OUT_IPL'
          AND DATE(cl.created_at) >= $2
          AND DATE(cl.created_at) <= $3`,
        [outletId, startDate, endDate]
      );

      debugInfo = {
        warehouse_sale: dbgRes.rows?.[0] || null,
        cash_ledger: {
          rows: utilRowsRes.rows?.[0] || null,
          categories_in_range: utilCategoriesRes.rows || [],
          out_total: utilOutRes.rows?.[0] || null,
        },
      };

      console.info('[warehouse-sale-summary][debug]', {
        outlet_id: outletId,
        start_date: startDate,
        end_date: endDate,
        biaya_utilitas_total: biayaUtilitasTotal,
        debug: debugInfo,
      });
    }

    return NextResponse.json({
      success: true,
      data: {
        outlet_id: outletId,
        start_date: startDate,
        end_date: endDate,
        total_amount: totalAmount,
        warehouse_sale_total: warehouseSaleTotal,
        shipping_cost_total: shippingCostTotal,
        beban_perlengkapan_dapur_total: bebanPerlengkapanDapurTotal,
        beban_perlengkapan_kasir_total: bebanPerlengkapanKasirTotal,
        cash_ledger_total: cashLedgerTotal,
        biaya_utilitas_total: biayaUtilitasTotal,
        ...(debug ? { debug: debugInfo } : {}),
      },
    });
  } catch (error) {
    console.error('Error fetching warehouse sale summary:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to fetch warehouse sale summary' },
      { status: 500 }
    );
  }
}
