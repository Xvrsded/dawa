import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/db';

interface GoodsReceiptItem {
  id: string;
  goods_receipt_id: string | null;
  item_id: string | null;
  qty: number | null;
  unit_cost: number | null;
  batch_number: string | null;
  created_at: string;
  updated_at: string;
  item_name?: string;
  item_sku?: string | null;
  unit_name?: string | null;
  safety_stock?: number | null;
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const goods_receipt_id = searchParams.get('goods_receipt_id');

    const rows: GoodsReceiptItem[] = await query(
      `
      SELECT 
        gri.id,
        gri.goods_receipt_id,
        gri.item_id,
        gri.qty,
        gri.unit_cost,
        gri.batch_number,
        gri.created_at,
        gri.updated_at,
        i.name AS item_name,
        i.sku AS item_sku,
        0::numeric AS safety_stock,
        u.name AS unit_name
      FROM goods_receipt_item gri
      LEFT JOIN item i ON i.id = gri.item_id
      LEFT JOIN unit u ON u.id = i.unit_id
      ${goods_receipt_id ? 'WHERE gri.goods_receipt_id = $1' : ''}
      ORDER BY gri.created_at DESC
    `, goods_receipt_id ? [goods_receipt_id] : undefined);
    return NextResponse.json(rows);
  } catch (error) {
    return NextResponse.json({ error: 'Failed to fetch goods receipt items' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const { goods_receipt_id, item_id, qty, unit_cost, batch_number } = await request.json();
    const rows = await query(
      `INSERT INTO goods_receipt_item (goods_receipt_id, item_id, qty, unit_cost, batch_number, created_at, updated_at)
       VALUES ($1,$2,$3,$4,$5,NOW(),NOW())
       RETURNING id, goods_receipt_id, item_id, qty, unit_cost, batch_number, created_at, updated_at`,
      [goods_receipt_id || null, item_id || null, qty || null, unit_cost || null, batch_number || null]
    );
    return NextResponse.json(rows[0], { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to create goods receipt item' }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const { id, goods_receipt_id, item_id, qty, unit_cost, batch_number } = await request.json();
    if (!id) return NextResponse.json({ error: 'ID is required' }, { status: 400 });
    const rows = await query(
      `UPDATE goods_receipt_item SET goods_receipt_id=$1, item_id=$2, qty=$3, unit_cost=$4, batch_number=$5, updated_at=NOW()
       WHERE id=$6
       RETURNING id, goods_receipt_id, item_id, qty, unit_cost, batch_number, created_at, updated_at`,
      [goods_receipt_id || null, item_id || null, qty || null, unit_cost || null, batch_number || null, id]
    );
    if (rows.length === 0) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    return NextResponse.json(rows[0]);
  } catch (error) {
    return NextResponse.json({ error: 'Failed to update goods receipt item' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const { id } = await request.json();
    if (!id) return NextResponse.json({ error: 'ID is required' }, { status: 400 });
    const rows = await query('DELETE FROM goods_receipt_item WHERE id=$1 RETURNING id', [id]);
    if (rows.length === 0) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    return NextResponse.json({ success: true, id: rows[0].id });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to delete goods receipt item' }, { status: 500 });
  }
}

