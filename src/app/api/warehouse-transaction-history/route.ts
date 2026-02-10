import { NextResponse } from "next/server";
import { getPool } from "@/lib/database";
import {
  readAuthFromRequestPerUserAsync,
  getOutletIdForUser,
} from "@/lib/auth";

// Tambahan: Memaksa API untuk selalu bersifat dinamis dan tidak melakukan caching
export const dynamic = "force-dynamic";
export const revalidate = 0;

// ======================
// 🟢 GET: Ambil data penjualan gudang lengkap
// ======================
export async function GET(req: Request) {
  try {
    const pool = getPool();

    // ==============================
    // VALIDASI USER DAN OUTLET
    // ==============================
    // @ts-ignore
    const nextReq = req as any;
    const { user, error } = await readAuthFromRequestPerUserAsync(nextReq);

    if (error || !user) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }

    const OUTLET_ID = await getOutletIdForUser(user.id);

    // ==============================
    // TENTUKAN FILTER BERDASARKAN PERAN
    // ==============================
    // Jika OUTLET_ID ada (user outlet), filter per-outlet.
    // Jika tidak ada (user warehouse / tanpa outlet), filter per-warehouse
    // berdasarkan relasi warehouse_admin (gudang aktif user).
    let whereClause = "";
    let params: any[] = [];

    if (OUTLET_ID) {
      // Filter transaksi berdasarkan outlet melalui relasi warehouse_buyer
      whereClause =
        "WHERE wb.outlet_id = $1 AND COALESCE(ws.archived, FALSE) = FALSE";
      params = [OUTLET_ID];
    } else {
      const whRes = await pool.query(
        `SELECT wa.warehouse_id as id
           FROM warehouse_admin wa
           JOIN warehouse w ON w.id = wa.warehouse_id
          WHERE wa.user_id = $1
            AND COALESCE(wa.archived, FALSE) = FALSE
          ORDER BY w.created_at ASC
          LIMIT 1`,
        [user.id]
      );
      const warehouseId: string | undefined = whRes.rows[0]?.id;
      
      if (warehouseId) {
        whereClause = "WHERE ws.warehouse_id = $1 AND COALESCE(ws.archived, FALSE) = FALSE";
        params = [warehouseId];
      } else {
        /**
         * PERBAIKAN: Guard Clause
         * Jika user bukan outlet dan tidak terdaftar di warehouse_admin manapun,
         * langsung kembalikan data kosong. Jangan biarkan query berjalan tanpa WHERE clause
         * karena akan menyebabkan seluruh data transaksi dari semua user muncul.
         */
        return NextResponse.json({
          success: true,
          total: 0,
          data: [],
        });
      }
    }

    // Double-check: Jika karena alasan teknis whereClause tetap kosong, paksa filter yang mustahil
    if (!whereClause) {
      whereClause = "WHERE 1=0";
    }

    const query = `
      SELECT 
        ws.id AS warehouse_sale_id,
        ws.warehouse_id,
        wb.outlet_id,
        ws.order_number,
        ws.sale_date,
        ws.total_amount,
        ws.note,
        ws.verification_status,
        ws.verified_by,
        ws.verified_at,
        ws.created_at,
        ws.updated_at,

        w.name AS warehouse_name,
        o.name AS outlet_name,
        o.code AS outlet_code,
        COALESCE(ok.full_name, u_keeper.full_name, '') AS outlet_keeper_name,

        i.id AS item_id,
        i.name AS item_name,
        wsi.qty,
        wsi.unit_price,
        wsi.total_price,
        i.unit_id AS unit_id,
        u.name AS unit_name,
        wsi.warehouse_item_id,

        wi.transfer_price,

        -- Attachment data
        wsa.id AS attachment_id,
        wsa.warehouse_sale_id AS attachment_warehouse_sale_id,
        wsa.warehouse_sale_item_id AS attachment_warehouse_sale_item_id,
        wsa.file_url AS attachment_file_url,
        wsa.file_name AS attachment_file_name,
        wsa.note AS attachment_note,
        wsa.created_at AS attachment_created_at,
        wsa.updated_at AS attachment_updated_at

      FROM warehouse_sale ws
      LEFT JOIN warehouse w ON w.id = ws.warehouse_id
      LEFT JOIN warehouse_buyer wb ON wb.id = ws.buyer_id
      LEFT JOIN outlet o ON o.id = wb.outlet_id
      LEFT JOIN outlet_keeper ok ON ok.outlet_id = o.id AND COALESCE(ok.archived, FALSE) = FALSE
      LEFT JOIN "user" u_keeper ON u_keeper.id = ok.user_id
      LEFT JOIN warehouse_sale_item wsi ON wsi.warehouse_sale_id = ws.id
      LEFT JOIN item i ON i.id = wsi.item_id
      -- Ambil satuan dari master item (i.unit_id), bukan dari wsi.unit_id
      LEFT JOIN unit u ON u.id = i.unit_id
      LEFT JOIN warehouse_item wi ON wi.id = wsi.warehouse_item_id
      -- Join dengan attachment table untuk warehouse_sale
      LEFT JOIN warehouse_sale_attachment wsa ON wsa.warehouse_sale_id = ws.id AND COALESCE(wsa.archived, FALSE) = FALSE
      ${whereClause}
      ORDER BY ws.sale_date DESC, wsi.created_at ASC, wsa.created_at ASC;
    `;

    const result = await pool.query(query, params);

    // ==============================
    // BENTUKKAN DATA TERSTRUKTUR
    // ==============================
    const saleMap: Record<string, any> = {};

    for (const row of result.rows) {
      if (!saleMap[row.warehouse_sale_id]) {
        saleMap[row.warehouse_sale_id] = {
          id: row.warehouse_sale_id,
          warehouse_id: row.warehouse_id,
          warehouse_name: row.warehouse_name,
          outlet_id: row.outlet_id,
          outlet_name: row.outlet_name,
          order_number: row.order_number,
          outlet_code: row.outlet_code,
          outlet_keeper_name: row.outlet_keeper_name,
          sale_date: row.sale_date,
          total_amount: row.total_amount,
          note: row.note,
          verification_status: row.verification_status,
          verified_by: row.verified_by,
          verified_at: row.verified_at,
          created_at: row.created_at,
          updated_at: row.updated_at,
          items: [],
          attachments: [], // Add attachments array
        };
      }

      // Add item data
      if (row.item_id) {
        saleMap[row.warehouse_sale_id].items.push({
          item_id: row.item_id,
          item_name: row.item_name,
          qty: row.qty,
          unit_id: row.unit_id,
          unit_name: row.unit_name,
          unit_price: row.unit_price,
          total_price: row.total_price,
          warehouse_item_id: row.warehouse_item_id,
          transfer_price: row.transfer_price,
        });
      }

      // Add attachment data
      if (row.attachment_id) {
        saleMap[row.warehouse_sale_id].attachments.push({
          id: row.attachment_id,
          warehouse_sale_id: row.attachment_warehouse_sale_id,
          warehouse_sale_item_id: row.attachment_warehouse_sale_item_id,
          file_url: row.attachment_file_url,
          file_name: row.attachment_file_name,
          note: row.attachment_note,
          created_at: row.attachment_created_at,
          updated_at: row.attachment_updated_at,
        });
      }
    }

    return NextResponse.json({
      success: true,
      total: Object.keys(saleMap).length,
      data: Object.values(saleMap),
    });
  } catch (error: any) {
    console.error("Error fetching warehouse sale data:", error);
    return NextResponse.json(
      {
        success: false,
        message: "Gagal mengambil data warehouse sale",
        error: error.message,
      },
      { status: 500 }
    );
  }
}

