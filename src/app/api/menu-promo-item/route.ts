import { NextResponse } from 'next/server';
import { query } from '@/lib/db';

interface MenuPromoItem {
  id: string;
  menu_promo_id: string;
  menu_id?: string | null;
  qty?: number | null;
  promo_price?: number | null;
  note?: string | null;
}

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const promoId = searchParams.get('menu_promo_id');
    const rows = await query(
      `SELECT * FROM menu_promo_item ${promoId ? 'WHERE menu_promo_id = $1' : ''} ORDER BY created_at DESC NULLS LAST`,
      promoId ? [promoId] : []
    );
    return NextResponse.json({ success: true, data: rows });
  } catch (error) {
    console.error('GET /api/menu-promo-item error', error);
    return NextResponse.json({ success: false, error: 'Failed to fetch promo items' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body: Partial<MenuPromoItem> = await req.json();
    const { menu_promo_id, menu_id = null, qty = 1, promo_price = null, note = null } = body;

    if (!menu_promo_id) return NextResponse.json({ success: false, error: 'menu_promo_id is required' }, { status: 400 });

    const rows = await query(
      `INSERT INTO menu_promo_item (
         menu_promo_id, menu_id, qty, promo_price, note, created_at, updated_at
       ) VALUES ($1,$2,$3,$4,$5,NOW(),NOW())
       RETURNING *`,
      [menu_promo_id, menu_id, qty, promo_price, note]
    );

    return NextResponse.json({ success: true, data: rows[0] }, { status: 201 });
  } catch (error) {
    console.error('POST /api/menu-promo-item error', error);
    return NextResponse.json({ success: false, error: 'Failed to create promo item' }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  try {
    const body: Partial<MenuPromoItem> & { id?: string } = await req.json();
    const { id, menu_id = null, qty = null, promo_price = null, note = null } = body;
    if (!id) return NextResponse.json({ success: false, error: 'ID is required' }, { status: 400 });

    const rows = await query(
      `UPDATE menu_promo_item SET
         menu_id = $2,
         qty = COALESCE($3, qty),
         promo_price = $4,
         note = $5,
         updated_at = NOW()
       WHERE id = $1
       RETURNING *`,
      [id, menu_id, qty, promo_price, note]
    );

    if (!rows.length) return NextResponse.json({ success: false, error: 'Promo item not found' }, { status: 404 });
    return NextResponse.json({ success: true, data: rows[0] });
  } catch (error) {
    console.error('PUT /api/menu-promo-item error', error);
    return NextResponse.json({ success: false, error: 'Failed to update promo item' }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const { id } = await req.json();
    if (!id) return NextResponse.json({ success: false, error: 'ID is required' }, { status: 400 });
    const rows = await query('DELETE FROM menu_promo_item WHERE id = $1 RETURNING id', [id]);
    if (!rows.length) return NextResponse.json({ success: false, error: 'Promo item not found' }, { status: 404 });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('DELETE /api/menu-promo-item error', error);
    return NextResponse.json({ success: false, error: 'Failed to delete promo item' }, { status: 500 });
  }
}

// Replace all items for a promo in one request
export async function PATCH(req: Request) {
  let startedTx = false;
  try {
    const body = await req.json();
    const menu_promo_id: string | undefined = body?.menu_promo_id;
    const items: Array<{ menu_id: string; qty?: number | null; promo_price?: number | null; note?: string | null }>
      = Array.isArray(body?.items) ? body.items : [];

    if (!menu_promo_id) {
      return NextResponse.json({ success: false, error: 'menu_promo_id is required' }, { status: 400 });
    }

    // begin transaction
    await query('BEGIN');
    startedTx = true;

    // delete existing
    await query('DELETE FROM menu_promo_item WHERE menu_promo_id = $1', [menu_promo_id]);

    let inserted = 0;
    if (items.length > 0) {
      // build bulk insert
      const cols = ['menu_promo_id', 'menu_id', 'qty', 'promo_price', 'note', 'created_at', 'updated_at'];
      const values: string[] = [];
      const params: any[] = [];
      items.forEach((it, idx) => {
        const baseIndex = idx * 5; // we will push 5 params per row before timestamps
        values.push(`($${baseIndex + 1}, $${baseIndex + 2}, $${baseIndex + 3}, $${baseIndex + 4}, $${baseIndex + 5}, NOW(), NOW())`);
        params.push(menu_promo_id, it.menu_id ?? null, (it.qty ?? 1), (it.promo_price ?? null), (it.note ?? null));
      });

      const sql = `INSERT INTO menu_promo_item (${cols.join(',')}) VALUES ${values.join(',')} RETURNING id`;
      const rows = await query(sql, params);
      inserted = rows.length;
    }

    await query('COMMIT');
    return NextResponse.json({ success: true, data: { deleted_then_inserted: inserted, count: inserted } });
  } catch (error) {
    console.error('PATCH /api/menu-promo-item error', error);
    if (startedTx) {
      try { await query('ROLLBACK'); } catch {}
    }
    return NextResponse.json({ success: false, error: 'Failed to replace promo items' }, { status: 500 });
  }
}
