import { NextRequest, NextResponse } from 'next/server';
import pool from '@/lib/db';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const outletId = searchParams.get('outlet_id');

    if (!outletId) {
      return NextResponse.json(
        { success: false, error: 'Missing required query param: outlet_id' },
        { status: 400 }
      );
    }

    const query = `
      SELECT
        MIN(DATE(t.created_at)) AS start_date,
        MAX(DATE(t.created_at)) AS end_date,
        COALESCE(SUM(t.total_amount), 0) AS total_amount
      FROM transaction t
      WHERE (t.archived IS FALSE OR t.archived IS NULL)
        AND t.outlet_id = $1
    `;

    const result = await pool.query(query, [outletId]);
    const row = result.rows?.[0] || {};

    return NextResponse.json({
      success: true,
      data: {
        outlet_id: outletId,
        start_date: row.start_date || null,
        end_date: row.end_date || null,
        total_amount: Number(row.total_amount || 0),
      },
    });
  } catch (error) {
    console.error('Error fetching sales date range:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to fetch sales date range' },
      { status: 500 }
    );
  }
}
