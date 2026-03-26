import { NextRequest, NextResponse } from 'next/server';
import { getPool } from '@/lib/database';

function isValidISODate(value: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}

export async function GET(req: NextRequest) {
  const pool = getPool();
  try {
    const url = new URL(req.url);
    const startDate = url.searchParams.get('start_date');
    const endDate = url.searchParams.get('end_date');

    // Default: hari ini (Asia/Jakarta)
    const start = startDate && isValidISODate(startDate) ? startDate : null;
    const end = endDate && isValidISODate(endDate) ? endDate : null;
    if ((startDate && !start) || (endDate && !end)) {
      return NextResponse.json(
        { success: false, error: 'Invalid start_date/end_date (expected YYYY-MM-DD)' },
        { status: 400 }
      );
    }

    const omzetRes = await pool.query(
      `WITH bounds AS (
         SELECT
           COALESCE($1::date, (NOW() AT TIME ZONE 'Asia/Jakarta')::date) AS start_date,
           COALESCE($2::date, (NOW() AT TIME ZONE 'Asia/Jakarta')::date) AS end_date
       )
       SELECT 
         COALESCE(SUM(t.total_amount), 0) AS omzet_hari_ini,
         COUNT(*) AS total_transaksi
       FROM transaction t
       CROSS JOIN bounds b
       WHERE t.status = 'success'
         AND COALESCE(t.archived, FALSE) = FALSE
         AND (t.created_at AT TIME ZONE 'Asia/Jakarta') >= b.start_date
         AND (t.created_at AT TIME ZONE 'Asia/Jakarta') <  (b.end_date + INTERVAL '1 day')`,
      [start, end]
    );
    const omzetRow = omzetRes.rows[0] || { omzet_hari_ini: 0, total_transaksi: 0 };

    // Total transaksi (mengikuti periode ringkasan)
    const totalTxRes = await pool.query(
      `WITH bounds AS (
         SELECT
           COALESCE($1::date, (NOW() AT TIME ZONE 'Asia/Jakarta')::date) AS start_date,
           COALESCE($2::date, (NOW() AT TIME ZONE 'Asia/Jakarta')::date) AS end_date
       )
       SELECT COUNT(*)::bigint AS total_transaksi_semua
       FROM transaction t
       CROSS JOIN bounds b
       WHERE t.status = 'success'
         AND COALESCE(t.archived, FALSE) = FALSE
         AND (t.created_at AT TIME ZONE 'Asia/Jakarta') >= b.start_date
         AND (t.created_at AT TIME ZONE 'Asia/Jakarta') <  (b.end_date + INTERVAL '1 day')`,
      [start, end]
    );
    const totalTxRow = totalTxRes.rows[0] || { total_transaksi_semua: 0 };

    // Ranking cabang berdasarkan total omzet pada periode terpilih
    const outletRes = await pool.query(
      `WITH bounds AS (
         SELECT
           COALESCE($1::date, (NOW() AT TIME ZONE 'Asia/Jakarta')::date) AS start_date,
           COALESCE($2::date, (NOW() AT TIME ZONE 'Asia/Jakarta')::date) AS end_date
       )
       SELECT 
         o.id,
         COALESCE(o.name, '-') AS outlet_name,
         COALESCE(o.code, '') AS outlet_code,
         COALESCE(SUM(t.total_amount), 0) AS total_omzet
       FROM transaction t
       CROSS JOIN bounds b
       LEFT JOIN outlet o ON o.id = t.outlet_id
       WHERE t.status = 'success'
         AND COALESCE(t.archived, FALSE) = FALSE
         AND (t.created_at AT TIME ZONE 'Asia/Jakarta') >= b.start_date
         AND (t.created_at AT TIME ZONE 'Asia/Jakarta') <  (b.end_date + INTERVAL '1 day')
       GROUP BY o.id, o.name, o.code
       ORDER BY total_omzet DESC`,
      [start, end]
    );
    const outletRow = outletRes.rows[0] || null;

    // Menu terlaris (berdasarkan total qty pada periode terpilih)
    const menuRes = await pool.query(
      `WITH bounds AS (
         SELECT
           COALESCE($1::date, (NOW() AT TIME ZONE 'Asia/Jakarta')::date) AS start_date,
           COALESCE($2::date, (NOW() AT TIME ZONE 'Asia/Jakarta')::date) AS end_date
       )
       SELECT 
         m.id,
         COALESCE(m.name, '-') AS menu_name,
         COALESCE(SUM(ti.qty), 0) AS total_qty
       FROM transaction_item ti
       JOIN transaction t ON t.id = ti.transaction_id
       CROSS JOIN bounds b
       LEFT JOIN menu m ON m.id = ti.menu_id
       LEFT JOIN menu_category mc ON m.menu_category_id = mc.id
       WHERE t.status = 'success'
         AND COALESCE(t.archived, FALSE) = FALSE
         AND COALESCE(ti.archived, FALSE) = FALSE
         AND (t.created_at AT TIME ZONE 'Asia/Jakarta') >= b.start_date
         AND (t.created_at AT TIME ZONE 'Asia/Jakarta') <  (b.end_date + INTERVAL '1 day')
         AND (mc.name ILIKE '%makanan%' OR mc.name ILIKE '%minuman%')
       GROUP BY m.id, m.name
       ORDER BY total_qty DESC`,
      [start, end]
    );
    const menuRow = menuRes.rows[0] || null;

    // Transaksi terbaru (berdasarkan item transaksi), ambil 5 paling baru pada periode
    const latestRes = await pool.query(
      `WITH bounds AS (
         SELECT
           COALESCE($1::date, (NOW() AT TIME ZONE 'Asia/Jakarta')::date) AS start_date,
           COALESCE($2::date, (NOW() AT TIME ZONE 'Asia/Jakarta')::date) AS end_date
       )
       SELECT 
         t.id,
         t.created_at,
         COALESCE(o.name, '-') AS outlet_name,
         COALESCE(m.name, '-') AS menu_name,
         COALESCE(ti.qty, 0) AS qty,
         COALESCE(ti.line_total, 0) AS total
       FROM transaction_item ti
       JOIN transaction t ON t.id = ti.transaction_id
       CROSS JOIN bounds b
       LEFT JOIN outlet o ON o.id = t.outlet_id
       LEFT JOIN menu m ON m.id = ti.menu_id
       WHERE t.status = 'success'
         AND COALESCE(t.archived, FALSE) = FALSE
         AND COALESCE(ti.archived, FALSE) = FALSE
         AND (t.created_at AT TIME ZONE 'Asia/Jakarta') >= b.start_date
         AND (t.created_at AT TIME ZONE 'Asia/Jakarta') <  (b.end_date + INTERVAL '1 day')
       ORDER BY t.created_at DESC
       LIMIT 5`,
      [start, end]
    );

    const overview = {
      omzetHariIni: Number(omzetRow.omzet_hari_ini || 0),
      totalTransaksiHariIni: Number(omzetRow.total_transaksi || 0),
      totalTransaksiSemua: Number(totalTxRow.total_transaksi_semua || 0),
      cabangTeramai: outletRow
        ? {
            id: outletRow.id,
            name: outletRow.outlet_name,
            code: outletRow.outlet_code,
            omzet: Number(outletRow.total_omzet || 0),
          }
        : null,
      outletRanking: outletRes.rows.map((r) => ({
        id: r.id as string,
        name: r.outlet_name as string,
        code: r.outlet_code as string | null,
        omzet: Number(r.total_omzet || 0),
      })),
      menuTerlaris: menuRow
        ? {
            id: menuRow.id,
            name: menuRow.menu_name,
            totalQty: Number(menuRow.total_qty || 0),
          }
        : null,
      menuRanking: (menuRes.rows || []).map((r) => ({
        id: r.id as string,
        name: r.menu_name as string,
        totalQty: Number(r.total_qty || 0),
      })),
      latestTransactions: latestRes.rows.map((r) => ({
        id: r.id as string,
        created_at: r.created_at,
        outlet: r.outlet_name as string,
        menu: r.menu_name as string,
        qty: Number(r.qty || 0),
        total: Number(r.total || 0),
      })),
    };

    return NextResponse.json({ success: true, data: overview });
  } catch (error) {
    console.error('Error fetching dashboard overview:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to fetch dashboard data' },
      { status: 500 }
    );
  }
}

