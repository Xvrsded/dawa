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
          i.safety_stock,
          u.id AS unit_id,
          u.name AS unit_name,
          ic.id AS category_id,
          ic.name AS category_name,
          COALESCE(usage_sum.total_usage_per_kg, 0) AS usage_per_kg,
          i.created_at,
          i.updated_at
        FROM outlet_stock os
        LEFT JOIN item i ON i.id = os.item_id
        LEFT JOIN item_category ic ON i.item_category_id = ic.id
        LEFT JOIN unit u ON i.unit_id = u.id
        LEFT JOIN LATERAL (
          SELECT SUM(ri.qty) AS total_usage_per_kg
          FROM recipe_item ri
          WHERE ri.item_id = os.item_id
        ) usage_sum ON TRUE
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
        WITH latest_so AS (
          SELECT DISTINCT ON (so.opname_type)
            so.id AS stock_opname_id,
            so.opname_type,
            so.created_at,
            sos.opname_date
          FROM stock_opname so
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

    return NextResponse.json({
      success: true,
      data: {
        outlets: {
          list: outletList,
          total_active: totalOutletAktif,
        },
        warehouse_items: outletItems,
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
