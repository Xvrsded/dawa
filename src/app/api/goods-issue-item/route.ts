import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/db';

interface GoodsIssueItem {
  id: string;
  goods_issue_id: string | null;
  item_id: string | null;
  qty: number | null;
  unit_cost: number | null;
  batch_number: string | null;
  created_at: string;
  updated_at: string;
  item_name?: string;
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const goods_issue_id = searchParams.get('goods_issue_id');

    const rows = await query<GoodsIssueItem[]>(`
      SELECT 
        gii.id,
        gii.goods_issue_id,
        gii.item_id,
        gii.qty,
        gii.unit_cost,
        gii.batch_number,
        gii.created_at,
        gii.updated_at,
        i.name AS item_name
      FROM goods_issue_item gii
      LEFT JOIN item i ON i.id = gii.item_id
      ${goods_issue_id ? 'WHERE gii.goods_issue_id = $1' : ''}
      ORDER BY gii.created_at DESC
    `, goods_issue_id ? [goods_issue_id] : undefined);
    return NextResponse.json(rows);
  } catch (error) {
    return NextResponse.json({ error: 'Failed to fetch goods issue items' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const { goods_issue_id, item_id, qty, unit_cost, batch_number } = await request.json();
    const rows = await query<GoodsIssueItem[]>(
      `INSERT INTO goods_issue_item (goods_issue_id, item_id, qty, unit_cost, batch_number, created_at, updated_at)
       VALUES ($1,$2,$3,$4,$5,NOW(),NOW())
       RETURNING id, goods_issue_id, item_id, qty, unit_cost, batch_number, created_at, updated_at`,
      [goods_issue_id || null, item_id || null, qty || null, unit_cost || null, batch_number || null]
    );
    return NextResponse.json(rows[0], { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to create goods issue item' }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const { id, goods_issue_id, item_id, qty, unit_cost, batch_number } = await request.json();
    if (!id) return NextResponse.json({ error: 'ID is required' }, { status: 400 });
    const rows = await query<GoodsIssueItem[]>(
      `UPDATE goods_issue_item SET goods_issue_id=$1, item_id=$2, qty=$3, unit_cost=$4, batch_number=$5, updated_at=NOW()
       WHERE id=$6
       RETURNING id, goods_issue_id, item_id, qty, unit_cost, batch_number, created_at, updated_at`,
      [goods_issue_id || null, item_id || null, qty || null, unit_cost || null, batch_number || null, id]
    );
    if (rows.length === 0) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    return NextResponse.json(rows[0]);
  } catch (error) {
    return NextResponse.json({ error: 'Failed to update goods issue item' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const { id } = await request.json();
    if (!id) return NextResponse.json({ error: 'ID is required' }, { status: 400 });
    const rows = await query<{ id: string }[]>(
      'DELETE FROM goods_issue_item WHERE id=$1 RETURNING id',
      [id]
    );
    if (rows.length === 0) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    return NextResponse.json({ success: true, id: rows[0].id });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to delete goods issue item' }, { status: 500 });
  }
}
