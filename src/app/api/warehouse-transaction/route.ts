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

const AUTO_VERIFY_SETTING_KEY = "AUTO_VERIFIED_WAREHOUSE_SALE";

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

    // Tentukan status verifikasi awal berdasarkan setting
    // - true  => diverifikasi
    // - false => pending (default)
    let verificationStatus: "pending" | "diverifikasi" = "pending";
    const settingRes = await client.query(
      `SELECT "value"
         FROM setting
        WHERE "key" = $1
          AND COALESCE(archived, FALSE) = FALSE
        LIMIT 1`,
      [AUTO_VERIFY_SETTING_KEY]
    );
    const settingValueRaw = String(settingRes.rows[0]?.value ?? "false")
      .trim()
      .toLowerCase();
    if (settingValueRaw === "true") {
      verificationStatus = "diverifikasi";
    }

    // Insert ke warehouse_sale (sumber utama tampilan transaksi ke outlet)
    const saleInsert = await client.query(
      `INSERT INTO warehouse_sale (
        warehouse_id,
        outlet_id,
        total_amount,
        note,
        verification_status
      ) VALUES ($1, $2, $3, $4, $5)
      RETURNING id`,
      [warehouseId, outlet_id, totalAmount, note || null, verificationStatus]
    );

    const warehouseSaleId: string | undefined = saleInsert.rows[0]?.id;

    if (!warehouseSaleId) {
      await client.query("ROLLBACK");
      return NextResponse.json(
        { success: false, message: "Gagal membuat warehouse_sale" },
        { status: 500 }
      );
    }

    // Generate dan set order_number untuk warehouse_sale yang baru dibuat
    // Format awal mengikuti TICKET ID WH: A-WH-CC-DDMMYY-XXXXX
    // Di sini status awal kita set sebagai Draft (D); bisa diubah ke S/C saat proses verifikasi nanti.
    const outletRes = await client.query(
      `SELECT code FROM outlet WHERE id = $1`,
      [outlet_id]
    );
    const outletCode: string = (outletRes.rows[0]?.code || "").toString().trim();

    const now = new Date();
    const day = String(now.getDate()).padStart(2, "0");
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const yearShort = String(now.getFullYear()).slice(-2);
    const datePart = `${day}${month}${yearShort}`;

    const statusCode = "D"; // awalnya draft/pending

    // Generate sequence 5 digit terakhir secara berurutan per outlet (tidak reset per hari)
    // Cari order_number terakhir untuk outlet ini, urut berdasarkan angka suffix
    const seqRes = await client.query(
      `SELECT order_number
         FROM warehouse_sale
        WHERE outlet_id = $1
          AND order_number IS NOT NULL
          AND order_number <> ''
        ORDER BY split_part(order_number, '-', 6)::int DESC
        LIMIT 1`,
      [outlet_id]
    );

    let nextSeqNumber = 1;
    const lastOrder: string | undefined = seqRes.rows[0]?.order_number;

    if (lastOrder) {
      const lastPart = (lastOrder as string).split("-").pop() || "0";
      const parsed = parseInt(lastPart, 10);
      if (Number.isFinite(parsed) && parsed > 0) {
        nextSeqNumber = parsed + 1;
      }
    }

    const sequence = String(nextSeqNumber).padStart(5, "0");

    const orderNumber = `${statusCode}-WH-${outletCode}-${datePart}-${sequence}`;

    await client.query(
      `UPDATE warehouse_sale
         SET order_number = $1,
             updated_at = NOW()
       WHERE id = $2`,
      [orderNumber, warehouseSaleId]
    );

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

      // Jika belum ada stok sama sekali ATAU stok 0 -> anggap stok 0 (barang belum tersedia di gudang).
      if (stockRes.rows.length === 0 || currentQty <= 0) {
        await client.query("ROLLBACK");
        return NextResponse.json(
          {
            success: false,
            errorCode: "STOCK_ZERO",
            message:
              "Ada barang yang mempunyai stok 0. Silakan lakukan stok masuk atau stock opname terlebih dahulu.",
          },
          { status: 400 }
        );
      }

      // Jika stok ada tetapi kurang dari qty yang diminta -> stok tidak mencukupi.
      if (qty > currentQty) {
        await client.query("ROLLBACK");
        return NextResponse.json(
          {
            success: false,
            errorCode: "STOCK_INSUFFICIENT",
            message:
              "Ada barang yang melebihi stok tersedia. Kurangi jumlah atau lakukan stok masuk / stock opname.",
          },
          { status: 400 }
        );
      }

    }

    await client.query("COMMIT");

    // Kembalikan juga order_number yang baru saja digenerate
    return NextResponse.json({
      success: true,
      data: {
        id: warehouseSaleId,
        warehouse_id: warehouseId,
        outlet_id,
        order_number: orderNumber,
      },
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

