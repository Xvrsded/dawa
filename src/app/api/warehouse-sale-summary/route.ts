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
      SELECT COALESCE(SUM(total_amount), 0) AS total_amount
      FROM warehouse_sale
      WHERE outlet_id = $1
        AND DATE(created_at) >= $2
        AND DATE(created_at) <= $3
    `;

    const result = await pool.query(query, [outletId, startDate, endDate]);
    const totalAmount = Number(result.rows?.[0]?.total_amount || 0);

    return NextResponse.json({
      success: true,
      data: {
        outlet_id: outletId,
        start_date: startDate,
        end_date: endDate,
        total_amount: totalAmount,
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
