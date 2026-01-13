import { NextResponse } from 'next/server';
import { getPool } from '@/lib/database';

export async function GET() {
  try {
    const pool = getPool();

    const result = await pool.query(
      `
      SELECT
        i.id AS item_id,
        i.name AS item_name,
        i.sku,
        i.safety_stock,
        u.id AS unit_id,
        u.name AS unit_name,
        COALESCE(SUM(s.qty), 0) AS qty
      FROM item i
      LEFT JOIN unit u ON i.unit_id = u.id
      LEFT JOIN stock s ON s.item_id = i.id AND s.outlet_id IS NULL
      WHERE COALESCE(i.is_deleted, FALSE) = FALSE
      GROUP BY i.id, i.name, i.sku, i.safety_stock, u.id, u.name
      HAVING COALESCE(SUM(s.qty), 0) <= COALESCE(i.safety_stock, 0)
      ORDER BY i.name
      `
    );

    return NextResponse.json({
      success: true,
      data: result.rows,
    });
  } catch (error: any) {
    console.error('Error fetching low stock data:', error);
    return NextResponse.json(
      {
        success: false,
        error: error?.message || 'Failed to fetch stocks',
      },
      { status: 500 },
    );
  }
}
