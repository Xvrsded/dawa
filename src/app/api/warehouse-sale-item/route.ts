import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/db';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const warehouseSaleId = searchParams.get('warehouse_sale_id');

    if (!warehouseSaleId) {
      return NextResponse.json([], { status: 200 });
    }

    const rows = await query(
      `
      SELECT
        wsi.id,
        wsi.warehouse_sale_id,
        wsi.item_id,
        i.name AS item_name,
        wsi.qty,
        -- Gunakan langsung unit_price dari warehouse_sale_item
        COALESCE(wsi.unit_price, 0) AS unit_cost,
        wsi.total_price,
        wsi.unit_id,
        u.name AS unit_name
      FROM warehouse_sale_item wsi
      LEFT JOIN item i ON i.id = wsi.item_id
      LEFT JOIN unit u ON u.id = wsi.unit_id
      WHERE wsi.warehouse_sale_id = $1
      ORDER BY wsi.created_at ASC
      `,
      [warehouseSaleId],
    );

    return NextResponse.json(rows);
  } catch (error) {
    console.error('Error fetching warehouse sale items:', error);
    return NextResponse.json(
      { error: 'Failed to fetch warehouse sale items' },
      { status: 500 },
    );
  }
}
