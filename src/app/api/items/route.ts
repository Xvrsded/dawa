import { NextResponse } from 'next/server';
import { query } from '@/lib/db';

export async function GET() {
  try {
    const rows = await query(
      `SELECT i.id, i.name, i.sku, i.unit_id, i.item_category_id, i.safety_stock, 
              i.description, i.image, i.created_at, i.updated_at,
              u.name as unit_name, ic.name as category_name
       FROM item i
       LEFT JOIN unit u ON i.unit_id = u.id AND COALESCE(u.archived, FALSE) = FALSE
       LEFT JOIN item_category ic ON i.item_category_id = ic.id AND COALESCE(ic.archived, FALSE) = FALSE
       WHERE COALESCE(i.archived, FALSE) = FALSE
       ORDER BY i.name ASC`
    );

    return NextResponse.json(rows);
  } catch (error) {
    console.error('Error fetching items:', error);
    return NextResponse.json(
      { error: 'Failed to fetch items' },
      { status: 500 }
    );
  }
}
