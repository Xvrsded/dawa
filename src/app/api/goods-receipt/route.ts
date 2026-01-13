import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/db';

interface GoodsReceipt {
  id: string;
  warehouse_id: string | null;
  supplier_id: string | null;
  invoice_number: string | null;
  received_at: string | null;
  status: string | null;
  note: string | null;
  created_at: string;
  updated_at: string;
  warehouse_name?: string;
  supplier_name?: string;
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const from = searchParams.get('from');
    const to = searchParams.get('to');

    console.log('Fetching goods receipts from database...', { from, to });
    const result = await query(`
      SELECT 
        gr.id,
        gr.warehouse_id,
        gr.supplier_id,
        gr.invoice_number,
        gr.received_at,
        gr.status,
        gr.note,
        gr.created_at,
        gr.updated_at,
        w.name as warehouse_name,
        s.name as supplier_name
      FROM goods_receipt gr
      LEFT JOIN warehouse w ON gr.warehouse_id = w.id
      LEFT JOIN supplier s ON gr.supplier_id = s.id
      ${from && to ? `WHERE gr.received_at BETWEEN $1 AND $2` : ''}
      ORDER BY gr.created_at DESC
    `, from && to ? [from, to] : undefined);
    console.log('Successfully fetched', result.length, 'goods receipts');
    return NextResponse.json(result);
  } catch (error) {
    console.error('Error fetching goods receipts:', error);
    return NextResponse.json({ error: 'Failed to fetch goods receipts' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const { warehouse_id, supplier_id, invoice_number, received_at, status, note } = await request.json();
    console.log('Creating goods receipt:', invoice_number);

    const result = await query(
      'INSERT INTO goods_receipt (warehouse_id, supplier_id, invoice_number, received_at, status, note, created_at, updated_at) VALUES ($1, $2, $3, $4, $5, $6, NOW(), NOW()) RETURNING id, warehouse_id, supplier_id, invoice_number, received_at, status, note, created_at, updated_at',
      [warehouse_id || null, supplier_id || null, invoice_number || null, received_at || null, status || null, note || null]
    );
    
    console.log('Goods receipt created successfully:', result[0]);
    return NextResponse.json(result[0], { status: 201 });
  } catch (error) {
    console.error('Error creating goods receipt:', error);
    return NextResponse.json({ 
      error: `Failed to create goods receipt: ${error instanceof Error ? error.message : 'Unknown error'}` 
    }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const { id, warehouse_id, supplier_id, invoice_number, received_at, status, note } = await request.json();
    console.log('Updating goods receipt:', id);

    if (!id) {
      return NextResponse.json({ error: 'ID is required' }, { status: 400 });
    }

    const result = await query(
      'UPDATE goods_receipt SET warehouse_id = $1, supplier_id = $2, invoice_number = $3, received_at = $4, status = $5, note = $6, updated_at = NOW() WHERE id = $7 RETURNING id, warehouse_id, supplier_id, invoice_number, received_at, status, note, created_at, updated_at',
      [warehouse_id || null, supplier_id || null, invoice_number || null, received_at || null, status || null, note || null, id]
    );
    
    if (result.length === 0) {
      return NextResponse.json({ error: 'Goods receipt not found' }, { status: 404 });
    }
    
    console.log('Goods receipt updated successfully:', result[0]);
    return NextResponse.json(result[0]);
  } catch (error) {
    console.error('Error updating goods receipt:', error);
    return NextResponse.json({ 
      error: `Failed to update goods receipt: ${error instanceof Error ? error.message : 'Unknown error'}` 
    }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const { id } = await request.json();
    console.log('Deleting goods receipt:', id);

    if (!id) {
      return NextResponse.json({ error: 'ID is required' }, { status: 400 });
    }

    const result = await query(
      'DELETE FROM goods_receipt WHERE id = $1 RETURNING id',
      [id]
    );
    
    if (result.length === 0) {
      return NextResponse.json({ error: 'Goods receipt not found' }, { status: 404 });
    }
    
    console.log('Goods receipt deleted successfully:', result[0]);
    return NextResponse.json({ message: 'Goods receipt deleted successfully', id: result[0].id });
  } catch (error) {
    console.error('Error deleting goods receipt:', error);
    return NextResponse.json({ 
      error: `Failed to delete goods receipt: ${error instanceof Error ? error.message : 'Unknown error'}` 
    }, { status: 500 });
  }
}