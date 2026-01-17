import { NextRequest, NextResponse } from "next/server";
import { getPool } from "@/lib/database";
import { readAuthFromRequestPerUserAsync } from "@/lib/auth";

async function getPrimaryWarehouseIdForUser(userId: string) {
  const pool = getPool();
  const waRes = await pool.query(
    `SELECT w.id
       FROM warehouse_admin wa
       JOIN warehouse w ON w.id = wa.warehouse_id
      WHERE wa.user_id = $1
        AND COALESCE(wa.archived, FALSE) = FALSE
      ORDER BY w.created_at ASC
      LIMIT 1`,
    [userId]
  );
  return (waRes.rows[0]?.id as string | undefined) || null;
}

export async function GET(req: NextRequest) {
  try {
    // Autentikasi user warehouse (sama seperti API warehouse-item)
    const { user, error } = await readAuthFromRequestPerUserAsync(req as any);
    if (error || !user) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }

    const pool = getPool();
    const url = new URL(req.url);

    const outletId = url.searchParams.get("outlet_id");
    const opnameType = url.searchParams.get("opname_type") || "bahan_baku";
    const multiplierRaw = url.searchParams.get("multiplier_factor");
    const multiplierFactor = (() => {
      if (!multiplierRaw) return 1;
      const n = Number(multiplierRaw);
      if (!Number.isFinite(n) || n <= 0) return 1;
      return n;
    })();

    // Tentukan warehouse utama milik user ini
    const primaryWarehouseId = await getPrimaryWarehouseIdForUser(user.id);
    if (!primaryWarehouseId) {
      return NextResponse.json(
        {
          success: false,
          message:
            "User belum dikonfigurasi di warehouse_admin, sehingga tidak ada gudang yang bisa diakses.",
        },
        { status: 400 }
      );
    }

    // =========================
    // 1) DATA OUTLET (UNTUK FILTER + TOTAL OUTLET AKTIF)
    // =========================
    const outletRes = await pool.query(
      `
      SELECT 
        o.id,
        o.code,
        o.name,
        o.address,
        COALESCE(o.phone, MAX(ok.wa_number)) AS phone
      FROM outlet o
      LEFT JOIN outlet_keeper ok ON ok.outlet_id = o.id AND ok.archived = FALSE
      WHERE o.archived = FALSE
      GROUP BY o.id, o.code, o.name, o.address
      ORDER BY o.name ASC
    `
    );

    const outletList = outletRes.rows;
    const totalOutletAktif = outletList.length;

    // =========================
    // 2) DATA BAHAN BAKU PER OUTLET (outlet_stock) + usage_per_kg dari recipe_item
    //    – Setiap outlet menampilkan semua bahan baku berdasarkan outlet_stock 
    // =========================
    let outletItems: any[] = [];

    if (outletId) {
      const itemRes = await pool.query(
        `
        SELECT
          os.item_id,
          os.outlet_id,
          os.qty AS outlet_qty,
          i.name AS item_name,
          i.sku,
          i.description,
          i.image,
          COALESCE(ios.safety_stock, 0) AS safety_stock,
          COALESCE(ios.safety_stock, 0) AS safety_stock_outlet,
          u.id AS unit_id,
          u.name AS unit_name,
          ic.id AS category_id,
          ic.name AS category_name,
          i.created_at,
          i.updated_at
        FROM outlet_stock os
        LEFT JOIN item i ON i.id = os.item_id
        LEFT JOIN item_category ic ON i.item_category_id = ic.id
        LEFT JOIN unit u ON i.unit_id = u.id
        LEFT JOIN item_outlet_safety_stock ios
          ON ios.item_id = os.item_id AND ios.outlet_id = os.outlet_id
        WHERE os.outlet_id = $1
          AND COALESCE(os.archived, FALSE) = FALSE
        ORDER BY i.name ASC
      `,
        [outletId]
      );

      outletItems = itemRes.rows;
    }

    // =========================
    // 3) SISA STOK (LATEST STOCK OPNAME) UNTUK OUTLET TERPILIH
    //    – Sumber data dan query mengikuti API /api/warehouse/monitor-so-outlet
    // =========================
    let latestOpname: any = null;

    if (outletId) {
      const opnameRes = await pool.query(
        `
        WITH latest_session AS (
          SELECT sos.id AS session_id
          FROM stock_opname_session sos
          WHERE sos.so_category = 'bahan_baku'
          ORDER BY sos.opname_date DESC
          LIMIT 1
        ), latest_so AS (
          SELECT DISTINCT ON (so.opname_type)
            so.id AS stock_opname_id,
            so.opname_type,
            so.created_at,
            sos.opname_date
          FROM stock_opname so
          JOIN latest_session ls ON so.stock_opname_session_id = ls.session_id
          LEFT JOIN stock_opname_session sos ON so.stock_opname_session_id = sos.id
          WHERE so.outlet_id = $1
            AND so.status = 'success'
            AND so.opname_type = $2
          ORDER BY so.opname_type, sos.opname_date DESC, so.created_at DESC
        )
        SELECT 
          ls.stock_opname_id,
          ls.opname_type,
          ls.opname_date,
          so.note,
          o.id AS outlet_id,
          o.name AS outlet_name,
          soi.id AS item_detail_id,
          i.id AS item_id,
          i.name AS item_name,
          u.id AS unit_id,
          u.name AS unit_name,
          soi.qty
        FROM latest_so ls
        JOIN stock_opname so ON so.id = ls.stock_opname_id
        LEFT JOIN outlet o ON so.outlet_id = o.id
        LEFT JOIN stock_opname_item soi ON soi.stock_opname_id = so.id
        LEFT JOIN item i ON soi.item_id = i.id
        LEFT JOIN unit u ON soi.unit_id = u.id
        ORDER BY soi.created_at ASC;
      `,
        [outletId, opnameType]
      );

      const rows = opnameRes.rows;
      if (rows.length > 0) {
        const header = rows[0];
        latestOpname = {
          stock_opname_id: header.stock_opname_id,
          opname_type: header.opname_type,
          opname_date: header.opname_date,
          note: header.note,
          outlet_id: header.outlet_id,
          outlet_name: header.outlet_name,
          items: rows
            .filter((r) => r.item_id)
            .map((r) => ({
              id: r.item_detail_id,
              item_id: r.item_id,
              item_name: r.item_name,
              unit_id: r.unit_id,
              unit_name: r.unit_name,
              qty: r.qty,
            })),
        };
      }
    }

    // =========================
    // 4) PENGGUNAAN BAHAN BAKU DARI TRANSAKSI (7 HARI TERAKHIR)
    //    transaction, transaction_item, menu, recipe, recipe_item
    //    usage = SUM(ti.qty * ri.qty_per_kg) per item_id
    // =========================
    let itemUsageMap: Record<string, number> = {};

    if (outletId) {
      const usageRes = await pool.query(
        `
        WITH bounds AS (
          SELECT
            DATE_TRUNC('day', (NOW() AT TIME ZONE 'Asia/Jakarta')) - INTERVAL '7 days' AS from_date,
            DATE_TRUNC('day', (NOW() AT TIME ZONE 'Asia/Jakarta')) AS to_date
        )
        SELECT
          ri.item_id,
          SUM(ti.qty * ri.qty_per_kg) AS total_usage
        FROM transaction t
        JOIN transaction_item ti ON ti.transaction_id = t.id
        JOIN menu m ON m.id = ti.menu_id
        JOIN recipe r ON r.menu_id = m.id
        JOIN recipe_item ri ON ri.recipe_id = r.id
        CROSS JOIN bounds b
        WHERE t.outlet_id = $1
          AND t.status = 'success'
          AND (t.created_at AT TIME ZONE 'Asia/Jakarta') >= b.from_date
          AND (t.created_at AT TIME ZONE 'Asia/Jakarta') <  b.to_date + INTERVAL '1 day'
        GROUP BY ri.item_id
      `,
        [outletId]
      );

      itemUsageMap = usageRes.rows.reduce((acc: Record<string, number>, row: any) => {
        const key = String(row.item_id);
        const val = Number(row.total_usage) || 0;
        acc[key] = val;
        return acc;
      }, {} as Record<string, number>);
    }

    // Map sisa stok opname per item_id dari latestOpname (jika ada)
    const opnameStockMap: Record<string, number> = (latestOpname?.items || []).reduce(
      (acc: Record<string, number>, it: any) => {
        const key = String(it.item_id);
        const val = Number(it.qty) || 0;
        acc[key] = val;
        return acc;
      },
      {} as Record<string, number>
    );

    // Gabungkan ke outletItems: tambahkan usage & rekomendasi kirim per item
    const enrichedOutletItems = outletItems.map((row) => {
      const key = String(row.item_id);
      const usage = itemUsageMap[key] ?? 0;
      const sisaStok = opnameStockMap[key] ?? 0;
      const rekomendasi = usage * multiplierFactor - sisaStok;

      return {
        ...row,
        usage_qty: usage,
        opname_stock_qty: sisaStok,
        rekomendasi_kirim: rekomendasi > 0 ? rekomendasi : 0,
      };
    });

    return NextResponse.json({
      success: true,
      data: {
        outlets: {
          list: outletList,
          total_active: totalOutletAktif,
        },
        warehouse_items: enrichedOutletItems,
        latest_opname: latestOpname,
      },
    });
  } catch (err: any) {
    console.error("Error in GET /api/warehouse/forecasting:", err);
    return NextResponse.json(
      {
        success: false,
        message: "Gagal mengambil data forecasting gudang",
        error: err?.message || String(err),
      },
      { status: 500 }
    );
  }
}
