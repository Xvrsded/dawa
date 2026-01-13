import { NextResponse } from 'next/server';
import { query } from '@/lib/db';

export async function GET() {
  try {
    const rows = await query(
      `SELECT r.id, r.name, r.menu_id, m.name as menu_name
       FROM recipe r
       LEFT JOIN menu m ON r.menu_id = m.id AND COALESCE(m.archived, FALSE) = FALSE
       WHERE COALESCE(r.archived, FALSE) = FALSE AND
             (r.name IS NULL OR r.name = '' OR r.name = 'undefined') AND
             (r.total_cost IS NULL OR r.total_cost = 0) AND
             (r.head_cost IS NULL OR r.head_cost = 0) AND
             (r.hpp_percent IS NULL OR r.hpp_percent = 0)
       ORDER BY COALESCE(m.name, r.name) ASC NULLS LAST`
    );

    const data = rows.map((r: any) => ({
      id: r.id,
      name: r.menu_name || r.name || '',
      menu_id: r.menu_id
    }));

    return NextResponse.json(data);
  } catch (error) {
    console.error('Error fetching recipe options:', error);
    return NextResponse.json(
      { error: 'Failed to fetch recipe options' },
      { status: 500 }
    );
  }
}
