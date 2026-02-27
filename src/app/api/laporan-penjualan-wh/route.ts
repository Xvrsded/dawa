import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/db';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const warehouseId = searchParams.get('warehouse_id');
    const outletId = searchParams.get('outlet_id');
    const startDate = searchParams.get('start_date');
    const endDate = searchParams.get('end_date');
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '10');
    const offset = (page - 1) * limit;

    const whereClauses: string[] = [];
    const params: any[] = [];

    // Filter archived
    whereClauses.push(`(ws.archived IS FALSE OR ws.archived IS NULL)`);

    if (warehouseId) {
      params.push(warehouseId);
      whereClauses.push(`ws.warehouse_id = $${params.length}`);
    }
    if (outletId) {
      params.push(outletId);
      // warehouse_sale tidak punya outlet_id, tapi terhubung ke warehouse_buyer
      // Jadi kita filter memakai wb.outlet_id 
      whereClauses.push(`wb.outlet_id = $${params.length}`);
    }
    if (startDate) {
      params.push(startDate);
      whereClauses.push(`DATE(ws.sale_date) >= $${params.length}`);
    }
    if (endDate) {
      params.push(endDate);
      whereClauses.push(`DATE(ws.sale_date) <= $${params.length}`);
    }

    const where = whereClauses.length ? `WHERE ${whereClauses.join(' AND ')}` : '';

    const dataQuery = `
      SELECT 
        ws.id,
        ws.sale_date AS issued_at,
        ws.verification_status AS status,
        ws.note,
        ws.created_at,
        w.name AS warehouse_name,
        COALESCE(wb.name, o.name) AS outlet_name,
        COUNT(wsi.id) AS total_items,
        COALESCE(SUM(wsi.qty), 0) AS total_qty,
        COALESCE(SUM(wsi.total_price), 0) AS total_amount
      FROM warehouse_sale ws
      LEFT JOIN warehouse w ON w.id = ws.warehouse_id
      LEFT JOIN warehouse_buyer wb ON wb.id = ws.buyer_id
      LEFT JOIN outlet o ON o.id = wb.outlet_id
      LEFT JOIN warehouse_sale_item wsi ON wsi.warehouse_sale_id = ws.id
      ${where}
      GROUP BY ws.id, ws.sale_date, ws.verification_status, ws.note, ws.created_at, w.name, wb.name, o.name
      ORDER BY ws.sale_date DESC NULLS LAST, ws.created_at DESC
      LIMIT $${params.length + 1} OFFSET $${params.length + 2}
    `;

    const data = await query(dataQuery, [...params, limit, offset]);

    const countQuery = `
      SELECT COUNT(DISTINCT ws.id) AS total
      FROM warehouse_sale ws
      LEFT JOIN warehouse_buyer wb ON wb.id = ws.buyer_id
      ${where}
    `;
    const countRows = await query(countQuery, params);
    const total = parseInt(countRows[0]?.total || '0', 10);

    return NextResponse.json({
      success: true,
      data,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Error fetching WH sales report:', error);
    return NextResponse.json({ success: false, error: 'Failed to fetch WH sales report' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ success: false, error: 'ID is required' }, { status: 400 });
    }

    // Soft delete
    await query(
      `UPDATE warehouse_sale SET archived = TRUE, updated_at = NOW() WHERE id = $1`,
      [id]
    );

    return NextResponse.json({ success: true, message: 'Data berhasil dihapus (soft delete)' });
  } catch (error: any) {
    console.error('Error deleting WH sales report:', error);
    return NextResponse.json(
      { success: false, error: 'Gagal menghapus data' },
      { status: 500 }
    );
  }
}
