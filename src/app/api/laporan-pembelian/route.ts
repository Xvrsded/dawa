import { NextRequest, NextResponse } from 'next/server';
import pool from '@/lib/db';

// Laporan pembelian outlet berbasis agregasi cash_ledger per outlet + tanggal.
// Untuk menghindari error di environment yang belum punya cash_ledger_category
// yang lengkap/konsisten, query ini hanya menggunakan tabel cash_ledger dan outlet.
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const outletId = searchParams.get('outlet_id');
    const startDate = searchParams.get('start_date');
    const endDate = searchParams.get('end_date');
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '10');
    const offset = (page - 1) * limit;

    const whereConditions: string[] = [];
    const queryParams: any[] = [];
    let paramIndex = 1;

    // Filter archived
    whereConditions.push(`(cl.archived IS FALSE OR cl.archived IS NULL)`);

    if (outletId) {
      whereConditions.push(`cl.outlet_id = $${paramIndex}`);
      queryParams.push(outletId);
      paramIndex++;
    }

    if (startDate) {
      whereConditions.push(`DATE(cl.created_at) >= $${paramIndex}`);
      queryParams.push(startDate);
      paramIndex++;
    }

    if (endDate) {
      whereConditions.push(`DATE(cl.created_at) <= $${paramIndex}`);
      queryParams.push(endDate);
      paramIndex++;
    }

    const whereClause = whereConditions.length > 0 ? `WHERE ${whereConditions.join(' AND ')}` : '';

    const dataQuery = `
      SELECT
        MIN(cl.id::text) AS id,
        cl.outlet_id,
        DATE(cl.created_at) AS purchase_date,
        SUM(cl.amount) AS total_amount,
        NULL::text AS note,
        MIN(cl.created_at) AS created_at,
        o.name AS outlet_name,
        o.code AS outlet_code,
        COUNT(*) AS total_items,
        COUNT(*) AS total_qty
      FROM cash_ledger cl
      LEFT JOIN outlet o ON cl.outlet_id = o.id
      ${whereClause}
      GROUP BY cl.outlet_id, DATE(cl.created_at), o.name, o.code
      ORDER BY purchase_date DESC, created_at DESC
      LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
    `;

    queryParams.push(limit, offset);

    const result = await pool.query(dataQuery, queryParams);

    const countQuery = `
      SELECT COUNT(*) as total FROM (
        SELECT cl.outlet_id, DATE(cl.created_at) AS purchase_date
        FROM cash_ledger cl
        ${whereClause}
        GROUP BY cl.outlet_id, DATE(cl.created_at)
      ) AS sub
    `;

    const countResult = await pool.query(countQuery, queryParams.slice(0, -2));
    const total = parseInt(countResult.rows[0]?.total || '0', 10);

    return NextResponse.json({
      success: true,
      data: result.rows,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error: any) {
    console.error('Error fetching purchase reports:', error);
    return NextResponse.json(
      {
        success: false,
        error: 'Failed to fetch purchase reports',
        detail: error?.message || String(error),
      },
      { status: 500 },
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const outlet_id = searchParams.get('outlet_id');
    const date = searchParams.get('date');

    if (!outlet_id || !date) {
      return NextResponse.json({ success: false, error: 'outlet_id and date are required' }, { status: 400 });
    }

    // Soft delete all cash_ledger entries for this outlet on this date
    // Note: This matches the grouping used in GET
    const query = `
      UPDATE cash_ledger 
      SET archived = TRUE, updated_at = NOW() 
      WHERE outlet_id = $1 AND DATE(created_at) = $2
    `;

    await pool.query(query, [outlet_id, date]);

    return NextResponse.json({ success: true, message: 'Laporan berhasil dihapus (soft delete)' });
  } catch (error: any) {
    console.error('Error deleting purchase report:', error);
    return NextResponse.json(
      { success: false, error: 'Gagal menghapus data' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { outlet_id, purchase_date, total_amount, note, items } = body;

    // Validate required fields
    if (!outlet_id || !purchase_date || !total_amount || !items || items.length === 0) {
      return NextResponse.json(
        { success: false, error: 'Missing required fields' },
        { status: 400 }
      );
    }

    // Start transaction
    await pool.query('BEGIN');

    try {
      // Insert outlet_purchase
      const purchaseQuery = `
        INSERT INTO outlet_purchase (outlet_id, purchase_date, total_amount, note, created_at, updated_at)
        VALUES ($1, $2, $3, $4, NOW(), NOW())
        RETURNING id
      `;
      
      const purchaseResult = await pool.query(purchaseQuery, [
        outlet_id,
        purchase_date,
        total_amount,
        note
      ]);

      const purchaseId = purchaseResult.rows[0].id;

      // Insert outlet_purchase_items
      for (const item of items) {
        const itemQuery = `
          INSERT INTO outlet_purchase_item (
            outlet_purchase_id, unit_id, item_name, qty, unit_price, total_price, created_at, updated_at
          )
          VALUES ($1, $2, $3, $4, $5, $6, NOW(), NOW())
        `;
        
        await pool.query(itemQuery, [
          purchaseId,
          item.unit_id,
          item.item_name,
          item.qty,
          item.unit_price,
          item.total_price
        ]);
      }

      await pool.query('COMMIT');

      return NextResponse.json({
        success: true,
        data: { id: purchaseId },
        message: 'Purchase report created successfully'
      });

    } catch (error) {
      await pool.query('ROLLBACK');
      throw error;
    }

  } catch (error) {
    console.error('Error creating purchase report:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to create purchase report' },
      { status: 500 }
    );
  }
}
