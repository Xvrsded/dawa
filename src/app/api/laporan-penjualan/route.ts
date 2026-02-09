import { NextRequest, NextResponse } from 'next/server';
import pool from '@/lib/db';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const outletId = searchParams.get('outlet_id');
    const customerId = searchParams.get('customer_id');
    const startDate = searchParams.get('start_date');
    const endDate = searchParams.get('end_date');
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '10');
    const offset = (page - 1) * limit;

    // Build query conditions
    let whereConditions = [];
    let queryParams = [];
    let paramIndex = 1;

    // Filter out archived records
    whereConditions.push(`(t.archived IS FALSE OR t.archived IS NULL)`);

    if (outletId) {
      whereConditions.push(`t.outlet_id = $${paramIndex}`);
      queryParams.push(outletId);
      paramIndex++;
    }

    if (customerId) {
      whereConditions.push(`t.customer_id = $${paramIndex}`);
      queryParams.push(customerId);
      paramIndex++;
    }

    if (startDate) {
      whereConditions.push(`DATE(t.created_at) >= $${paramIndex}`);
      queryParams.push(startDate);
      paramIndex++;
    }

    if (endDate) {
      whereConditions.push(`DATE(t.created_at) <= $${paramIndex}`);
      queryParams.push(endDate);
      paramIndex++;
    }

    const whereClause = whereConditions.length > 0 ? `WHERE ${whereConditions.join(' AND ')}` : '';

    // Query untuk mendapatkan data laporan penjualan
    const query = `
      SELECT 
        t.id,
        t.order_number,
        t.total_amount,
        t.total_cost,
        t.discount_amount,
        t.payment_method_id,
        t.note,
        t.created_at,
        o.name as outlet_name,
        o.code as outlet_code,
        c.full_name as customer_name,
        c.wa_number as customer_wa,
        COUNT(ti.id) as total_items,
        SUM(ti.qty) as total_qty
      FROM transaction t
      LEFT JOIN outlet o ON t.outlet_id = o.id
      LEFT JOIN customer c ON t.customer_id = c.id
      LEFT JOIN transaction_item ti ON t.id = ti.transaction_id
      ${whereClause}
      GROUP BY t.id, t.order_number, t.total_amount, t.total_cost, t.discount_amount, 
               t.payment_method_id, t.note, t.created_at, o.name, o.code, c.full_name, c.wa_number
      ORDER BY t.created_at DESC
      LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
    `;

    queryParams.push(limit, offset);

    const result = await pool.query(query, queryParams);

    // Query untuk mendapatkan total count
    const countQuery = `
      SELECT COUNT(DISTINCT t.id) as total
      FROM transaction t
      LEFT JOIN outlet o ON t.outlet_id = o.id
      LEFT JOIN customer c ON t.customer_id = c.id
      ${whereClause}
    `;

    const countResult = await pool.query(countQuery, queryParams.slice(0, -2));
    const total = parseInt(countResult.rows[0]?.total || '0');

    return NextResponse.json({
      success: true,
      data: result.rows,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit)
      }
    });

  } catch (error) {
    console.error('Error fetching sales reports:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to fetch sales reports' },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ success: false, error: 'ID is required' }, { status: 400 });
    }

    // Soft delete transaction
    await pool.query(
      `UPDATE transaction SET archived = TRUE, updated_at = NOW() WHERE id = $1`,
      [id]
    );

    return NextResponse.json({ success: true, message: 'Data berhasil dihapus (soft delete)' });
  } catch (error: any) {
    console.error('Error deleting sales report:', error);
    return NextResponse.json(
      { success: false, error: 'Gagal menghapus data' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { 
      outlet_id, 
      customer_id, 
      order_number, 
      total_amount, 
      total_cost, 
      discount_amount, 
      payment_method, 
      note, 
      items 
    } = body;

    // Validate required fields
    if (!outlet_id || !total_amount || !items || items.length === 0) {
      return NextResponse.json(
        { success: false, error: 'Missing required fields' },
        { status: 400 }
      );
    }

    // Start transaction
    await pool.query('BEGIN');

    try {
      // Insert transaction
      const transactionQuery = `
        INSERT INTO transaction (
          outlet_id, customer_id, order_number, total_amount, total_cost, 
          discount_amount, payment_method, note, created_at, updated_at
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW(), NOW())
        RETURNING id
      `;
      
      const transactionResult = await pool.query(transactionQuery, [
        outlet_id,
        customer_id,
        order_number,
        total_amount,
        total_cost,
        discount_amount,
        payment_method,
        note
      ]);

      const transactionId = transactionResult.rows[0].id;

      // Insert transaction_items
      for (const item of items) {
        const itemQuery = `
          INSERT INTO transaction_item (
            transaction_id, menu_id, qty, unit_price, discount, 
            unit_cost, line_total, note, created_at, updated_at
          )
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW(), NOW())
        `;
        
        await pool.query(itemQuery, [
          transactionId,
          item.menu_id,
          item.qty,
          item.unit_price,
          item.discount,
          item.unit_cost,
          item.line_total,
          item.note
        ]);
      }

      await pool.query('COMMIT');

      return NextResponse.json({
        success: true,
        data: { id: transactionId },
        message: 'Sales report created successfully'
      });

    } catch (error) {
      await pool.query('ROLLBACK');
      throw error;
    }

  } catch (error) {
    console.error('Error creating sales report:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to create sales report' },
      { status: 500 }
    );
  }
}
