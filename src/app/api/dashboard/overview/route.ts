import { NextResponse } from 'next/server';
import { getPool } from '@/lib/database';

export async function GET() {
  const pool = getPool();
  try {
    // Hitung omzet & total transaksi khusus untuk HARI INI (CURRENT_DATE)
    const omzetRes = await pool.query(
      `SELECT 
         COALESCE(SUM(total_amount), 0) AS omzet_hari_ini,
         COUNT(*) AS total_transaksi
       FROM transaction
       WHERE created_at::date = CURRENT_DATE`
    );
    const omzetRow = omzetRes.rows[0] || { omzet_hari_ini: 0, total_transaksi: 0 };

    // Hitung total semua transaksi (tanpa batas tanggal) untuk kartu Total Transaksi
    const totalTxRes = await pool.query(
      `SELECT COUNT(*)::bigint AS total_transaksi_semua FROM transaction`
    );
    const totalTxRow = totalTxRes.rows[0] || { total_transaksi_semua: 0 };

    // Ranking cabang berdasarkan total omzet dari seluruh transaksi (tertinggi -> terendah)
    const outletRes = await pool.query(
      `SELECT 
         o.id,
         COALESCE(o.name, '-') AS outlet_name,
         COALESCE(o.code, '') AS outlet_code,
         COALESCE(SUM(t.total_amount), 0) AS total_omzet
       FROM transaction t
       LEFT JOIN outlet o ON o.id = t.outlet_id
       GROUP BY o.id, o.name, o.code
       ORDER BY total_omzet DESC`
    );
    const outletRow = outletRes.rows[0] || null;

    // Menu terlaris (berdasarkan total qty dari seluruh transaksi)
    const menuRes = await pool.query(
      `SELECT 
         m.id,
         COALESCE(m.name, '-') AS menu_name,
         COALESCE(SUM(ti.qty), 0) AS total_qty
       FROM transaction_item ti
       JOIN transaction t ON t.id = ti.transaction_id
       LEFT JOIN menu m ON m.id = ti.menu_id
       GROUP BY m.id, m.name
       ORDER BY total_qty DESC`
    );
    const menuRow = menuRes.rows[0] || null;

    // Transaksi terbaru (berdasarkan item transaksi), ambil 5 paling baru tanpa batasan tanggal
    const latestRes = await pool.query(
      `SELECT 
         t.id,
         t.created_at,
         COALESCE(o.name, '-') AS outlet_name,
         COALESCE(m.name, '-') AS menu_name,
         COALESCE(ti.qty, 0) AS qty,
         COALESCE(ti.line_total, 0) AS total
       FROM transaction_item ti
       JOIN transaction t ON t.id = ti.transaction_id
       LEFT JOIN outlet o ON o.id = t.outlet_id
       LEFT JOIN menu m ON m.id = ti.menu_id
       ORDER BY t.created_at DESC
       LIMIT 5`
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

