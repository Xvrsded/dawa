import { NextResponse } from "next/server";
import { getPool } from "@/lib/database";
import { readAuthFromRequestPerUserAsync } from "@/lib/auth";

export const dynamic = "force-dynamic";
export const revalidate = 0;

// GET /api/warehouse/admin-transaction-history
// Ambil riwayat transaksi gudang ke outlet langsung dari tabel warehouse_sale
// tanpa filter per-outlet / warehouse_admin, khusus untuk tampilan admin.
export async function GET(req: Request) {
  try {
    const pool = getPool();

    // Minimal auth: hanya user yang sudah login yang boleh akses.
    // @ts-ignore
    const nextReq = req as any;
    const { user, error } = await readAuthFromRequestPerUserAsync(nextReq);
    if (error || !user) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }

    const url = new URL(req.url);
    const warehouseId = url.searchParams.get("warehouse_id");

    let whereClause = "";
    const params: any[] = [];

    if (warehouseId) {
      whereClause = "WHERE ws.warehouse_id = $1";
      params.push(warehouseId);
    }

    const query = `
      SELECT 
        ws.id AS warehouse_sale_id,
        ws.warehouse_id,
        wb.outlet_id,
        wb.buyer_type,
        wb.name AS buyer_name,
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
        COALESCE(ok.full_name, u_keeper.full_name, '') AS outlet_keeper_name,

        i.id AS item_id,
        i.name AS item_name,
        wsi.qty,
        wsi.unit_price,
        wsi.total_price,
        i.unit_id AS unit_id,
        u.name AS unit_name,
        wsi.warehouse_item_id,

        wi.transfer_price

      FROM warehouse_sale ws
      LEFT JOIN warehouse w ON w.id = ws.warehouse_id
      LEFT JOIN warehouse_buyer wb ON wb.id = ws.buyer_id
      LEFT JOIN outlet o ON o.id = wb.outlet_id
      LEFT JOIN outlet_keeper ok ON ok.outlet_id = wb.outlet_id AND COALESCE(ok.archived, FALSE) = FALSE
      LEFT JOIN "user" u_keeper ON u_keeper.id = ok.user_id
      LEFT JOIN warehouse_sale_item wsi ON wsi.warehouse_sale_id = ws.id
      LEFT JOIN item i ON i.id = wsi.item_id
      LEFT JOIN unit u ON u.id = i.unit_id
      LEFT JOIN warehouse_item wi ON wi.id = wsi.warehouse_item_id
      ${whereClause}
      ORDER BY ws.sale_date DESC, wsi.created_at ASC;
    `;

    const result = await pool.query(query, params);

    const saleMap: Record<string, any> = {};

    for (const row of result.rows) {
      if (!saleMap[row.warehouse_sale_id]) {
        saleMap[row.warehouse_sale_id] = {
          id: row.warehouse_sale_id,
          warehouse_id: row.warehouse_id,
          warehouse_name: row.warehouse_name,
          outlet_id: row.outlet_id,
          outlet_name: row.outlet_name,
          buyer_type: row.buyer_type,
          buyer_name: row.buyer_name,
          order_number: row.order_number,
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
        };
      }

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
    }

    return NextResponse.json({
      success: true,
      total: Object.keys(saleMap).length,
      data: Object.values(saleMap),
    });
  } catch (error: any) {
    console.error("Error fetching admin warehouse sale data:", error);
    return NextResponse.json(
      {
        success: false,
        message: "Gagal mengambil data warehouse sale (admin)",
        error: error.message,
      },
      { status: 500 }
    );
  }
}
