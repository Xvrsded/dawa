import { NextResponse } from 'next/server';
import { query } from '@/lib/db';

interface MenuPromoUsageItem {
  menu_id: string;
}

interface ReplaceBody {
  menu_promo_id?: string;
  promo_start_date?: string | null;
  promo_end_date?: string | null;
  menu_ids?: string[];
}

// Ambil daftar menu yang sedang terikat ke promo aktif pada tanggal hari ini.
// Opsional: exclude_promo_id untuk mengabaikan promo tertentu (skenario edit).
export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const excludePromoId = searchParams.get('exclude_promo_id');

    const params: any[] = [];
    let where = `is_active = TRUE
      AND promo_start_date <= CURRENT_DATE
      AND promo_end_date >= CURRENT_DATE`;

    if (excludePromoId) {
      params.push(excludePromoId);
      where += ` AND menu_promo_id <> $${params.length}`;
    }

    const rows = await query(
      `SELECT DISTINCT menu_id FROM menu_promo_menu_usage WHERE ${where}`,
      params,
    );

    const menuIds = (rows || []).map((r: any) => r.menu_id).filter(Boolean);
    return NextResponse.json({ success: true, data: menuIds });
  } catch (error) {
    console.error('GET /api/menu-promo-usage error', error);
    return NextResponse.json({ success: false, error: 'Failed to fetch menu promo usage' }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  let startedTx = false;
  try {
    const body: ReplaceBody = await req.json();
    const menu_promo_id = body.menu_promo_id;
    const promo_start_date = body.promo_start_date;
    const promo_end_date = body.promo_end_date;
    const menu_ids: string[] = Array.isArray(body.menu_ids) ? body.menu_ids : [];

    if (!menu_promo_id) {
      return NextResponse.json({ success: false, error: 'menu_promo_id is required' }, { status: 400 });
    }
    if (!promo_start_date || !promo_end_date) {
      return NextResponse.json({ success: false, error: 'promo_start_date and promo_end_date are required' }, { status: 400 });
    }

    await query('BEGIN');
    startedTx = true;

    await query('DELETE FROM menu_promo_menu_usage WHERE menu_promo_id = $1', [menu_promo_id]);

    let inserted = 0;
    if (menu_ids.length > 0) {
      const cols = ['menu_id', 'menu_promo_id', 'promo_start_date', 'promo_end_date', 'is_active', 'created_at'];
      const values: string[] = [];
      const params: any[] = [];

      menu_ids.forEach((mid, idx) => {
        const baseIndex = idx * 5; // 5 parameter sebelum created_at
        values.push(`($${baseIndex + 1}, $${baseIndex + 2}, $${baseIndex + 3}, $${baseIndex + 4}, $${baseIndex + 5}, NOW())`);
        params.push(mid, menu_promo_id, promo_start_date, promo_end_date, true);
      });

      const sql = `INSERT INTO menu_promo_menu_usage (${cols.join(',')}) VALUES ${values.join(', ')} RETURNING id`;
      const rows = await query(sql, params);
      inserted = rows.length;
    }

    await query('COMMIT');
    return NextResponse.json({ success: true, data: { count: inserted } });
  } catch (error) {
    console.error('PATCH /api/menu-promo-usage error', error);
    if (startedTx) {
      try { await query('ROLLBACK'); } catch {}
    }
    return NextResponse.json({ success: false, error: 'Failed to replace menu promo usage' }, { status: 500 });
  }
}
