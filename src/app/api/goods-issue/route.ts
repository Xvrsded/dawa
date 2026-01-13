import { NextRequest, NextResponse } from 'next/server';
import pool, { query } from '@/lib/db';

interface GoodsIssue {
  id: string;
  warehouse_id: string | null;
  outlet_id: string | null;
  status: string | null;
  note: string | null;
  issued_at: string | null;
  created_at: string;
  updated_at: string;
  warehouse_name?: string;
  outlet_name?: string;
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const from = searchParams.get('from');
    const to = searchParams.get('to');

    const rows = await query(`
      SELECT 
        gi.id,
        gi.warehouse_id,
        gi.outlet_id,
        gi.status,
        gi.note,
        gi.issued_at,
        gi.created_at,
        gi.updated_at,
        w.name AS warehouse_name,
        o.name AS outlet_name
      FROM goods_issue gi
      LEFT JOIN warehouse w ON gi.warehouse_id = w.id
      LEFT JOIN outlet o ON gi.outlet_id = o.id
      ${from && to ? `WHERE gi.issued_at BETWEEN $1 AND $2` : ''}
      ORDER BY gi.created_at DESC
    `, from && to ? [from, to] : undefined);
    return NextResponse.json(rows);
  } catch (error) {
    return NextResponse.json({ error: 'Failed to fetch goods issues' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const { warehouse_id, outlet_id, status, note, issued_at } = await request.json();
    const rows = await query(
      `INSERT INTO goods_issue (warehouse_id, outlet_id, status, note, issued_at, created_at, updated_at)
       VALUES ($1,$2,$3,$4,$5,NOW(),NOW())
       RETURNING id, warehouse_id, outlet_id, status, note, issued_at, created_at, updated_at`,
      [warehouse_id || null, outlet_id || null, status || null, note || null, issued_at || null]
    );
    return NextResponse.json(rows[0], { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to create goods issue' }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const { id, warehouse_id, outlet_id, status, note, issued_at } = await request.json();
    if (!id) return NextResponse.json({ error: 'ID is required' }, { status: 400 });
    const rows = await query(
      `UPDATE goods_issue SET warehouse_id=$1, outlet_id=$2, status=$3, note=$4, issued_at=$5, updated_at=NOW()
       WHERE id=$6
       RETURNING id, warehouse_id, outlet_id, status, note, issued_at, created_at, updated_at`,
      [warehouse_id || null, outlet_id || null, status || null, note || null, issued_at || null, id]
    );
    if (rows.length === 0) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    return NextResponse.json(rows[0]);
  } catch (error) {
    return NextResponse.json({ error: 'Failed to update goods issue' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const { id } = await request.json();
    if (!id) return NextResponse.json({ error: 'ID is required' }, { status: 400 });
    const rows = await query('DELETE FROM goods_issue WHERE id=$1 RETURNING id', [id]);
    if (rows.length === 0) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    return NextResponse.json({ success: true, id: rows[0].id });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to delete goods issue' }, { status: 500 });
  }
}

