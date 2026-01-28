import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/db';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const warehouseId = searchParams.get('warehouse_id');
    const supplierId = searchParams.get('supplier_id');
    const startDate = searchParams.get('start_date');
    const endDate = searchParams.get('end_date');
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '10');
    const offset = (page - 1) * limit;

    const whereClauses: string[] = [];
    const params: any[] = [];

    // Filter archived
    whereClauses.push(`(gr.archived IS FALSE OR gr.archived IS NULL)`);

    if (warehouseId) {
      params.push(warehouseId);
      whereClauses.push(`gr.warehouse_id = $${params.length}`);
    }
    if (supplierId) {
      params.push(supplierId);
      whereClauses.push(`gr.supplier_id = $${params.length}`);
    }
    if (startDate) {
      params.push(startDate);
      whereClauses.push(`DATE(gr.received_at) >= $${params.length}`);
    }
    if (endDate) {
      params.push(endDate);
      whereClauses.push(`DATE(gr.received_at) <= $${params.length}`);
    }

    const where = whereClauses.length ? `WHERE ${whereClauses.join(' AND ')}` : '';

    const dataQuery = `
      SELECT 
        gr.id,
        gr.invoice_number,
        gr.received_at,
        gr.status,
        gr.note,
        gr.created_at,
        w.name AS warehouse_name,
        s.name AS supplier_name,
        COUNT(gri.id) AS total_items,
        COALESCE(SUM(gri.qty), 0) AS total_qty,
        COALESCE(SUM(gri.qty * gri.unit_cost), 0) AS total_amount
      FROM goods_receipt gr
      LEFT JOIN warehouse w ON w.id = gr.warehouse_id
      LEFT JOIN supplier s ON s.id = gr.supplier_id
      LEFT JOIN goods_receipt_item gri ON gri.goods_receipt_id = gr.id
      ${where}
      GROUP BY gr.id, gr.invoice_number, gr.received_at, gr.status, gr.note, gr.created_at, w.name, s.name
      ORDER BY gr.received_at DESC NULLS LAST, gr.created_at DESC
      LIMIT $${params.length + 1} OFFSET $${params.length + 2}
    `;

    const data = await query(dataQuery, [...params, limit, offset]);

    const countQuery = `
      SELECT COUNT(*) AS total
      FROM goods_receipt gr
      ${where}
    `;
    const countRows = await query(countQuery, params);
    const total = parseInt(countRows[0]?.total || '0', 10);

    return NextResponse.json({
      success: true,
      data,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) }
    });
  } catch (error) {
    console.error('Error fetching WH purchase report:', error);
    return NextResponse.json({ success: false, error: 'Failed to fetch WH purchase report' }, { status: 500 });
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
      `UPDATE goods_receipt SET archived = TRUE, updated_at = NOW() WHERE id = $1`,
      [id]
    );

    return NextResponse.json({ success: true, message: 'Data berhasil dihapus (soft delete)' });
  } catch (error: any) {
    console.error('Error deleting WH purchase report:', error);
    return NextResponse.json(
      { success: false, error: 'Gagal menghapus data' },
      { status: 500 }
    );
  }
}
