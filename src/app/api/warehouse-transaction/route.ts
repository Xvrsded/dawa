import { NextResponse } from "next/server";
import { getPool } from "@/lib/database";
import { readAuthFromRequestPerUserAsync } from "@/lib/auth";

interface WarehouseTransactionItemPayload {
  item_id: string;
  qty: number;
  unit_price: number;
  unit_id?: string | null;
  warehouse_item_id?: string | null;
}

interface WarehouseTransactionPayload {
  outlet_id: string;
  note?: string;
  items: WarehouseTransactionItemPayload[];
}

// POST /api/warehouse-transaction
// Body: { outlet_id, note?, items: [{ item_id, qty, unit_price, unit_id?, warehouse_item_id? }] }
export async function POST(req: Request) {
  const client = await getPool().connect();

  try {
    // Auth user (minimal check saja, outlet_id diambil dari body karena ini transaksi gudang -> outlet)
    // @ts-ignore
    const nextReq = req as any;
    const { user, error } = await readAuthFromRequestPerUserAsync(nextReq);
    if (error || !user) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }

    const body = (await req.json()) as WarehouseTransactionPayload;
    const { outlet_id, note, items } = body;

    if (!outlet_id) {
      return NextResponse.json(
        { success: false, message: "outlet_id wajib diisi" },
        { status: 400 }
      );
    }

    if (!Array.isArray(items) || items.length === 0) {
      return NextResponse.json(
        { success: false, message: "Daftar item tidak boleh kosong" },
        { status: 400 }
      );
    }

    await client.query("BEGIN");

    // Ambil warehouse_id berdasarkan user yang login melalui relasi warehouse_admin,
    // sama seperti pola yang dipakai di endpoint /api/warehouse/profile.
    const whRes = await client.query(
      `SELECT w.id
         FROM warehouse_admin wa
         JOIN warehouse w ON w.id = wa.warehouse_id
        WHERE wa.user_id = $1
          AND COALESCE(wa.archived, FALSE) = FALSE
        ORDER BY w.created_at ASC
        LIMIT 1`,
      [user.id]
    );
    const warehouseId: string | undefined = whRes.rows[0]?.id;

    if (!warehouseId) {
      await client.query("ROLLBACK");
      return NextResponse.json(
        { success: false, message: "Warehouse tidak ditemukan di database" },
        { status: 400 }
      );
    }

    // Hitung total_amount dari items
    let totalAmount = 0;
    for (const item of items) {
      const qty = Number(item.qty || 0);
      const price = Number(item.unit_price || 0);
      totalAmount += qty * price;
    }

    // Insert ke warehouse_sale (sumber utama tampilan transaksi ke outlet)
    const saleInsert = await client.query(
      `INSERT INTO warehouse_sale (
        warehouse_id,
        outlet_id,
        total_amount,
        note
      ) VALUES ($1, $2, $3, $4)
      RETURNING id`,
      [warehouseId, outlet_id, totalAmount, note || null]
    );

    const warehouseSaleId: string | undefined = saleInsert.rows[0]?.id;

    if (!warehouseSaleId) {
      await client.query("ROLLBACK");
      return NextResponse.json(
        { success: false, message: "Gagal membuat warehouse_sale" },
        { status: 500 }
      );
    }

    // Buat juga catatan goods_issue sebagai tracking internal perpindahan stok
    // (tidak dipakai langsung sebagai sumber tampilan untuk halaman transaksi outlet)
    const giInsert = await client.query(
      `INSERT INTO goods_issue (
         warehouse_id,
         outlet_id,
         status,
         note,
         issued_at
       ) VALUES ($1, $2, $3, $4, NOW())
       RETURNING id`,
      [warehouseId, outlet_id, "issued", note || null]
    );

    const goodsIssueId: string | undefined = giInsert.rows[0]?.id;

    if (!goodsIssueId) {
      await client.query("ROLLBACK");
      return NextResponse.json(
        { success: false, message: "Gagal membuat goods_issue" },
        { status: 500 }
      );
    }

    // Insert ke warehouse_sale_item
    for (const item of items) {
      const qty = Number(item.qty || 0);
      const price = Number(item.unit_price || 0);
      if (!item.item_id || qty <= 0 || price < 0) continue;

      await client.query(
        `INSERT INTO warehouse_sale_item (
          warehouse_sale_id,
          item_id,
          warehouse_item_id,
          unit_id,
          qty,
          unit_price
        ) VALUES ($1, $2, $3, $4, $5, $6)`,
        [
          warehouseSaleId,
          item.item_id,
          item.warehouse_item_id || null,
          item.unit_id || null,
          qty,
          price,
        ]
      );

      // Catat detail barang keluar di goods_issue_item untuk pelaporan WH
      await client.query(
        `INSERT INTO goods_issue_item (
           goods_issue_id,
           item_id,
           qty_issued,
           unit_cost,
           batch_number
         ) VALUES ($1, $2, $3, $4, $5)`,
        [goodsIssueId, item.item_id, qty, price, null]
      );

      // Kurangi stok gudang untuk item ini
      const stockRes = await client.query(
        `SELECT id, qty FROM warehouse_stock
         WHERE warehouse_id = $1
           AND item_id = $2
         FOR UPDATE`,
        [warehouseId, item.item_id]
      );

      const currentQty = Number(stockRes.rows[0]?.qty || 0);
      const newQtyRaw = currentQty - qty;
      const newQty = newQtyRaw < 0 ? 0 : newQtyRaw;

      if (stockRes.rows.length > 0) {
        await client.query(
          `UPDATE warehouse_stock
           SET qty = $1, updated_at = NOW()
           WHERE id = $2`,
          [newQty, stockRes.rows[0].id]
        );
      } else {
        await client.query(
          `INSERT INTO warehouse_stock (
             warehouse_id,
             item_id,
             qty
           ) VALUES ($1, $2, $3)`,
          [warehouseId, item.item_id, newQty]
        );
      }

      // Catat pergerakan stok di stock_audit (delta negatif = barang keluar)
      await client.query(
        `INSERT INTO stock_audit (
           warehouse_id,
           item_id,
           outlet_id,
           delta,
           reason
         ) VALUES ($1, $2, NULL, $3, $4)`,
        [warehouseId, item.item_id, -qty, "warehouse_sale"]
      );
    }

    await client.query("COMMIT");

    return NextResponse.json({
      success: true,
      data: { id: warehouseSaleId, warehouse_id: warehouseId, outlet_id },
    });
  } catch (e: any) {
    await client.query("ROLLBACK");
    console.error("Error creating warehouse transaction:", e);
    return NextResponse.json(
      {
        success: false,
        message: "Gagal menyimpan transaksi gudang",
        error: e?.message || String(e),
      },
      { status: 500 }
    );
  } finally {
    client.release();
  }
}

