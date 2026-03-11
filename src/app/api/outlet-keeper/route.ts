import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/db';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const outletId = searchParams.get('outlet_id');
    const q = searchParams.get('q');

    const params: any[] = [];
    const where: string[] = [];

    where.push('COALESCE(ok.archived, FALSE) = FALSE');

    if (outletId) {
      params.push(outletId);
      where.push(`ok.outlet_id = $${params.length}`);
    }

    if (q) {
      params.push(`%${q.toLowerCase()}%`);
      where.push(`LOWER(ok.full_name) LIKE $${params.length}`);
    }

    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

    const sql = `
      SELECT
        ok.id,
        ok.outlet_id,
        ok.full_name,
        ok.wa_number
      FROM outlet_keeper ok
      ${whereSql}
      ORDER BY ok.full_name ASC
      LIMIT 2000
    `;

    const rows = await query(sql, params);
    return NextResponse.json({ ok: true, data: rows });
  } catch (error: any) {
    console.error('/api/outlet-keeper GET error', error);
    return NextResponse.json(
      { ok: false, error: error?.message || 'Failed to fetch outlet keepers' },
      { status: 500 }
    );
  }
}
