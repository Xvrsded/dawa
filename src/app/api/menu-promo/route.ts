import { NextResponse } from 'next/server';
import { query } from '@/lib/db';

interface MenuPromo {
  id: string;
  name: string;
  description?: string | null;
  image?: string | null;
  is_active?: boolean;
  is_promo?: boolean;
  promo_start_date?: string | null;
  promo_end_date?: string | null;
  created_at?: string;
  updated_at?: string;
}

export async function GET() {
  try {
    const rows = await query(`
      SELECT id, name, description, image, is_active, is_promo,
             promo_start_date, promo_end_date,
             created_at, updated_at
      FROM menu_promo
      ORDER BY created_at DESC NULLS LAST
    `);
    return NextResponse.json({ success: true, data: rows });
  } catch (error) {
    console.error('GET /api/menu-promo error', error);
    return NextResponse.json({ success: false, error: 'Failed to fetch menu promos' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body: Partial<MenuPromo> = await req.json();
    const { name, description, image, is_active = true, is_promo = true, promo_start_date, promo_end_date } = body;

    if (!name || !name.trim()) {
      return NextResponse.json({ success: false, error: 'Name is required' }, { status: 400 });
    }

    const rows = await query(
      `INSERT INTO menu_promo (name, description, image, is_active, is_promo, promo_start_date, promo_end_date, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, NOW(), NOW())
       RETURNING id, name, description, image, is_active, is_promo, promo_start_date, promo_end_date, created_at, updated_at`,
      [name.trim(), description || null, image || null, is_active, is_promo, promo_start_date || null, promo_end_date || null]
    );

    return NextResponse.json({ success: true, data: rows[0] }, { status: 201 });
  } catch (error) {
    console.error('POST /api/menu-promo error', error);
    return NextResponse.json({ success: false, error: 'Failed to create menu promo' }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  try {
    const body: Partial<MenuPromo> & { id?: string } = await req.json();
    const { id, name, description, image, is_active, is_promo, promo_start_date, promo_end_date } = body;
    if (!id) return NextResponse.json({ success: false, error: 'ID is required' }, { status: 400 });

    const rows = await query(
      `UPDATE menu_promo
         SET name = COALESCE($2, name),
             description = COALESCE($3, description),
             image = COALESCE($4, image),
             is_active = COALESCE($5, is_active),
             is_promo = COALESCE($6, is_promo),
             promo_start_date = $7,
             promo_end_date = $8,
             updated_at = NOW()
       WHERE id = $1
       RETURNING id, name, description, image, is_active, is_promo, promo_start_date, promo_end_date, created_at, updated_at`,
      [id, name ?? null, description ?? null, image ?? null, is_active ?? null, is_promo ?? null, promo_start_date ?? null, promo_end_date ?? null]
    );

    if (!rows.length) return NextResponse.json({ success: false, error: 'Menu promo not found' }, { status: 404 });
    return NextResponse.json({ success: true, data: rows[0] });
  } catch (error) {
    console.error('PUT /api/menu-promo error', error);
    return NextResponse.json({ success: false, error: 'Failed to update menu promo' }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const { id } = await req.json();
    if (!id) return NextResponse.json({ success: false, error: 'ID is required' }, { status: 400 });
    const rows = await query('DELETE FROM menu_promo WHERE id = $1 RETURNING id', [id]);
    if (!rows.length) return NextResponse.json({ success: false, error: 'Menu promo not found' }, { status: 404 });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('DELETE /api/menu-promo error', error);
    return NextResponse.json({ success: false, error: 'Failed to delete menu promo' }, { status: 500 });
  }
}
