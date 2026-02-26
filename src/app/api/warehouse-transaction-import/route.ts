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
  buyer_type?: "OUTLET" | "GENERAL";
  buyer_name?: string | null;
  buyer_phone?: string | null;
  note?: string;
  items: WarehouseTransactionItemPayload[];
  warehouse_sale_bank_accounts_id?: string | null;
  created_at?: string;
  shipping_cost?: number;
}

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
    const {
      outlet_id,
      buyer_type: rawBuyerType,
      buyer_name,
      buyer_phone,
      note,
      items,
      warehouse_sale_bank_accounts_id,
      created_at,
      shipping_cost,
    } = body;

    // Default: transaksi ke outlet (legacy behaviour)
    const buyerType: "OUTLET" | "GENERAL" =
      rawBuyerType === "GENERAL" ? "GENERAL" : "OUTLET";

    // Normalisasi outlet_id: treat string kosong sebagai null
    const normalizedOutletId: string | null =
      outlet_id && String(outlet_id).trim() !== "" ? outlet_id : null;

    // outlet_id hanya wajib untuk transaksi buyer_type OUTLET.
    // Untuk GENERAL, izinkan outlet_id kosong/null.
    if (buyerType === "OUTLET" && !normalizedOutletId) {
      return NextResponse.json(
        {
          success: false,
          message: "outlet_id wajib diisi untuk transaksi OUTLET",
        },
        { status: 400 }
      );
    }

    // Karena kolom warehouse_sale.warehouse_sale_bank_accounts_id bertipe NOT NULL,
    // kita wajib memastikan nilai ini ada sebelum insert transaksi.
    if (!warehouse_sale_bank_accounts_id) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Rekening pembayaran wajib dipilih sebelum menyimpan transaksi gudang",
        },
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

    const txDate = created_at ? new Date(created_at).toISOString() : new Date().toISOString();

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

    if (shipping_cost && !isNaN(Number(shipping_cost))) {
      totalAmount += Number(shipping_cost);
    }

    // Status verifikasi awal default "pending".
    // Dapat diubah menjadi "diverifikasi" secara otomatis jika setting mengizinkan.
    let verificationStatus: "pending" | "diverifikasi" = "pending";

    // Check setting untuk auto-verify
    const AUTO_VERIFY_SETTING_KEY = "AUTO_VERIFIED_WAREHOUSE_SALE";
    const settingRes = await client.query(
      `SELECT "value"
         FROM setting
        WHERE "key" = $1
          AND COALESCE(archived, FALSE) = FALSE
        LIMIT 1`,
      [AUTO_VERIFY_SETTING_KEY]
    );

    if (settingRes.rows.length > 0) {
      const settingValueRaw = String(settingRes.rows[0]?.value ?? "false")
        .trim()
        .toLowerCase();

      if (settingValueRaw === "true") {
        verificationStatus = "diverifikasi";
        console.log(`[AUTO_VERIFY] Setting enabled, status set to: ${verificationStatus}`);
      } else {
        console.log(`[AUTO_VERIFY] Setting disabled, status remains: ${verificationStatus}`);
      }
    } else {
      console.log(`[AUTO_VERIFY] Setting not found, using default: ${verificationStatus}`);
    }

    // Tentukan / buat buyer di warehouse_buyer
    let buyerId: string | undefined;

    if (buyerType === "OUTLET") {
      // Cari buyer berdasarkan outlet_id
      const existingBuyerRes = await client.query(
        `SELECT id
           FROM warehouse_buyer
          WHERE buyer_type = 'OUTLET'
            AND outlet_id = $1
          LIMIT 1`,
        [outlet_id]
      );

      const existingBuyerCount = existingBuyerRes.rowCount ?? 0;

      if (existingBuyerCount > 0) {
        buyerId = existingBuyerRes.rows[0].id as string;
      } else {
        // Ambil nama outlet untuk disimpan sebagai nama buyer
        const outletResForBuyer = await client.query(
          `SELECT name FROM outlet WHERE id = $1`,
          [outlet_id]
        );
        const outletNameForBuyer: string =
          (outletResForBuyer.rows[0]?.name || "").toString().trim();

        const insertBuyerRes = await client.query(
          `INSERT INTO warehouse_buyer (
             buyer_type,
             outlet_id,
             name,
             phone,
             created_at,
             updated_at
           ) VALUES ($1, $2, $3, $4, $5, $6)
           RETURNING id`,
          [
            "OUTLET",
            outlet_id,
            outletNameForBuyer || null,
            null,
            txDate,
            txDate,
          ]
        );
        buyerId = insertBuyerRes.rows[0]?.id as string | undefined;
      }
    } else {
      // GENERAL: cari berdasarkan nama + phone jika tersedia, kalau tidak ada buat baru
      const normalizedName = (buyer_name || "").toString().trim() || null;
      const normalizedPhone = (buyer_phone || "").toString().trim() || null;

      if (!normalizedName) {
        await client.query("ROLLBACK");
        return NextResponse.json(
          {
            success: false,
            message: "Nama pembeli wajib diisi untuk transaksi GENERAL",
          },
          { status: 400 }
        );
      }

      const existingGeneralBuyerRes = await client.query(
        `SELECT id
           FROM warehouse_buyer
          WHERE buyer_type = 'GENERAL'
            AND name = $1
            AND (phone IS NOT DISTINCT FROM $2)
          LIMIT 1`,
        [normalizedName, normalizedPhone]
      );

      const existingGeneralBuyerCount = existingGeneralBuyerRes.rowCount ?? 0;

      if (existingGeneralBuyerCount > 0) {
        buyerId = existingGeneralBuyerRes.rows[0].id as string;
      } else {
        const insertGeneralBuyerRes = await client.query(
          `INSERT INTO warehouse_buyer (
             buyer_type,
             outlet_id,
             name,
             phone,
             created_at,
             updated_at
           ) VALUES ('GENERAL', NULL, $1, $2, $3, $4)
           RETURNING id`,
          [normalizedName, normalizedPhone, txDate, txDate]
        );
        buyerId = insertGeneralBuyerRes.rows[0]?.id as string | undefined;
      }
    }

    if (!buyerId) {
      await client.query("ROLLBACK");
      return NextResponse.json(
        { success: false, message: "Gagal menentukan buyer untuk transaksi" },
        { status: 500 }
      );
    }

    // PINTAR: Deteksi Duplikat Transaksi (Smart Import Protection)
    // Cegah import jika data yang sama dengan pembeli yang sama dan nominal persis sudah ada untuk "Bulk Import"
    if (note && note.includes("Bulk Import")) {
      const duplicateCheckRes = await client.query(
        `SELECT id FROM warehouse_sale 
         WHERE buyer_id = $1 
           AND total_amount = $2::numeric
           AND DATE(sale_date) = DATE($3)
           AND note = $4
         LIMIT 1`,
        [buyerId, totalAmount, txDate, note]
      );

      if ((duplicateCheckRes.rowCount ?? 0) > 0) {
        await client.query("ROLLBACK");
        return NextResponse.json(
          {
            success: false,
            errorCode: "DUPLICATE_IMPORT",
            message: "Data transaksi ini sepertinya sudah pernah diimport sebelumnya (Duplikat). Sistem menolak karena mencegah data ganda."
          },
          { status: 400 }
        );
      }
    }

    // Insert ke warehouse_sale (sumber utama tampilan transaksi)
    const saleInsert = await client.query(
      `INSERT INTO warehouse_sale (
        warehouse_id,
        buyer_id,
        total_amount,
        note,
        verification_status,
        warehouse_sale_bank_accounts_id,
        sale_date,
        created_at,
        updated_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      RETURNING id`,
      [
        warehouseId,
        buyerId,
        totalAmount,
        note || null,
        verificationStatus,
        warehouse_sale_bank_accounts_id,
        txDate,
        txDate,
        txDate,
      ]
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
    // Untuk buyer GENERAL, tidak ada outlet; gunakan kode default 'GEN'
    let outletCode = "";
    if (buyerType === "OUTLET" && normalizedOutletId) {
      const outletRes = await client.query(
        `SELECT code FROM outlet WHERE id = $1`,
        [normalizedOutletId]
      );
      outletCode = (outletRes.rows[0]?.code || "").toString().trim();
    } else {
      outletCode = "GEN";
    }

    const now = new Date(txDate);
    const day = String(now.getDate()).padStart(2, "0");
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const yearShort = String(now.getFullYear()).slice(-2);
    const datePart = `${day}${month}${yearShort}`; // DDMMYY

    // Default PENDING ('D') agar outlet bisa verify manual.
    const statusCode = "D";

    // =============================
    // Generate sequence untuk order_number per outlet + buyer_type per hari
    // OUTLET: pakai warehouse_order_sequence (ber-FK ke outlet)
    // GENERAL: hitung dari jumlah transaksi GENERAL pada hari tsb (tanpa akses sequence table)
    // =============================

    const orderDate = now.toISOString().slice(0, 10); // YYYY-MM-DD

    let orderNumber = ""; // Declare orderNumber here

    try {
      let sequenceNumberForOrder = 1;

      if (buyerType === "OUTLET") {
        const orderSeqRes = await client.query(
          `SELECT last_number
             FROM warehouse_order_sequence
            WHERE outlet_id = $1
              AND buyer_type = $2
              AND order_date = $3
            FOR UPDATE`,
          [normalizedOutletId, buyerType, orderDate]
        );

        if (orderSeqRes.rowCount === 0) {
          await client.query(
            `INSERT INTO warehouse_order_sequence (
               outlet_id,
               buyer_type,
               order_date,
               last_number,
               created_at,
               updated_at,
               archived
             ) VALUES ($1, $2, $3, $4, $5, $6, FALSE)`,
            [normalizedOutletId, buyerType, orderDate, 1, txDate, txDate]
          );
          sequenceNumberForOrder = 1;
        } else {
          const current = Number(orderSeqRes.rows[0].last_number || 0);
          sequenceNumberForOrder = current + 1;
          await client.query(
            `UPDATE warehouse_order_sequence
               SET last_number = $4,
                   updated_at = $5
             WHERE outlet_id = $1
               AND buyer_type = $2
               AND order_date = $3`,
            [normalizedOutletId, buyerType, orderDate, sequenceNumberForOrder, txDate]
          );
        }
      } else {
        // GENERAL: hitung jumlah transaksi GENERAL di warehouse & tanggal ini, lalu +1
        const countRes = await client.query(
          `SELECT COUNT(*) AS cnt
             FROM warehouse_sale ws
             JOIN warehouse_buyer wb ON wb.id = ws.buyer_id
            WHERE ws.warehouse_id = $1
              AND wb.buyer_type = 'GENERAL'
              AND DATE(ws.created_at) = $2`,
          [warehouseId, orderDate]
        );
        const current = Number(countRes.rows[0]?.cnt || 0);
        sequenceNumberForOrder = current + 1;
      }

      const sequence = String(sequenceNumberForOrder).padStart(5, "0");
      orderNumber = `${statusCode}-WH-${outletCode}-${datePart}-${sequence}`;

      await client.query(
        `UPDATE warehouse_sale
           SET order_number = $1,
               updated_at = $3
         WHERE id = $2`,
        [orderNumber, warehouseSaleId, txDate]
      );
    } catch (seqErr) {
      console.warn("Error generating order sequence (likely missing table), using fallback:", seqErr);
      // Fallback: use timestamp + random
      const fallbackSeq = Math.floor(Math.random() * 10000).toString().padStart(5, "0");
      orderNumber = `${statusCode}-WH-${outletCode}-${datePart}-${fallbackSeq}-FB`;

      await client.query(
        `UPDATE warehouse_sale
           SET order_number = $1,
               updated_at = $3
         WHERE id = $2`,
        [orderNumber, warehouseSaleId, txDate]
      );
    }

    // =============================
    // Generate invoice_number per outlet + buyer_type per hari
    // Format: INV/<outlet_code>/<DDMMYY>/<XXXX>
    // Menggunakan tabel warehouse_invoice_sequence sebagai sumber urutan
    // =============================

    const invoiceDate = now.toISOString().slice(0, 10); // YYYY-MM-DD
    let invoiceNumber = ""; // Declare invoiceNumber here

    try {
      let sequenceNumberForInvoice = 1;

      if (buyerType === "OUTLET") {
        const invoiceSeqRes = await client.query(
          `SELECT last_number
           FROM warehouse_invoice_sequence
          WHERE outlet_id = $1
            AND buyer_type = $2
            AND invoice_date = $3
          FOR UPDATE`,
          [normalizedOutletId, buyerType, invoiceDate]
        );

        if (invoiceSeqRes.rowCount === 0) {
          await client.query(
            `INSERT INTO warehouse_invoice_sequence (
             outlet_id,
             buyer_type,
             invoice_date,
             last_number,
             created_at,
             updated_at,
             archived
           ) VALUES ($1, $2, $3, $4, $5, $6, FALSE)`,
            [normalizedOutletId, buyerType, invoiceDate, 1, txDate, txDate]
          );
          sequenceNumberForInvoice = 1;
        } else {
          const current = Number(invoiceSeqRes.rows[0].last_number || 0);
          sequenceNumberForInvoice = current + 1;
          await client.query(
            `UPDATE warehouse_invoice_sequence
             SET last_number = $4,
                 updated_at = $5
           WHERE outlet_id = $1
             AND buyer_type = $2
             AND invoice_date = $3`,
            [normalizedOutletId, buyerType, invoiceDate, sequenceNumberForInvoice, txDate]
          );
        }
      } else {
        // GENERAL: hitung jumlah transaksi GENERAL di warehouse & tanggal ini, lalu +1
        const countRes = await client.query(
          `SELECT COUNT(*) AS cnt
           FROM warehouse_sale ws
           JOIN warehouse_buyer wb ON wb.id = ws.buyer_id
          WHERE ws.warehouse_id = $1
            AND wb.buyer_type = 'GENERAL'
            AND DATE(ws.created_at) = $2`,
          [warehouseId, invoiceDate]
        );
        const current = Number(countRes.rows[0]?.cnt || 0);
        sequenceNumberForInvoice = current + 1;
      }

      const sequence = String(sequenceNumberForInvoice).padStart(4, "0");
      invoiceNumber = `INV/${outletCode}/${datePart}/${sequence}`;

      await client.query(
        `UPDATE warehouse_sale
         SET invoice_number = $1,
             updated_at = $3
       WHERE id = $2`,
        [invoiceNumber, warehouseSaleId, txDate]
      );
    } catch (invSeqErr) {
      console.warn("Error generating invoice sequence (likely missing table), using fallback:", invSeqErr);
      const fallbackSeq = Math.floor(Math.random() * 10000).toString().padStart(4, "0");
      invoiceNumber = `INV/${outletCode}/${datePart}/${fallbackSeq}/FB`;

      await client.query(
        `UPDATE warehouse_sale
             SET invoice_number = $1,
                 updated_at = $3
           WHERE id = $2`,
        [invoiceNumber, warehouseSaleId, txDate]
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
         issued_at,
         created_at,
         updated_at
       ) VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING id`,
      [warehouseId, normalizedOutletId, "issued", note || null, txDate, txDate, txDate]
    );

    const goodsIssueId: string | undefined = giInsert.rows[0]?.id;

    if (!goodsIssueId) {
      await client.query("ROLLBACK");
      return NextResponse.json(
        { success: false, message: "Gagal membuat goods_issue" },
        { status: 500 }
      );
    }

    // Kumpulkan error stok per item untuk dikirim ke frontend
    const stockZeroItems: any[] = [];
    const stockInsufficientItems: any[] = [];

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
          unit_price,
          created_at,
          updated_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [
          warehouseSaleId,
          item.item_id,
          item.warehouse_item_id || null,
          item.unit_id || null,
          qty,
          price,
          txDate,
          txDate,
        ]
      );

      // Catat detail barang keluar di goods_issue_item untuk pelaporan WH
      await client.query(
        `INSERT INTO goods_issue_item (
           goods_issue_id,
           item_id,
           qty_issued,
           unit_cost,
           batch_number,
           created_at,
           updated_at
         ) VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [goodsIssueId, item.item_id, qty, price, null, txDate, txDate]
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

      // Ambil nama barang untuk ditampilkan di frontend saat error stok
      const itemNameRes = await client.query(
        `SELECT name FROM item WHERE id = $1`,
        [item.item_id]
      );
      const itemName: string = itemNameRes.rows[0]?.name || "";

      // Jika belum ada stok sama sekali ATAU stok 0 -> anggap stok 0 (barang belum tersedia di gudang).
      if (stockRes.rows.length === 0 || currentQty <= 0) {
        stockZeroItems.push({
          item_id: item.item_id,
          item_name: itemName,
          requested_qty: qty,
          current_qty: currentQty,
        });
        continue;
      }

      // Jika stok ada tetapi kurang dari qty yang diminta -> stok tidak mencukupi.
      if (qty > currentQty) {
        stockInsufficientItems.push({
          item_id: item.item_id,
          item_name: itemName,
          requested_qty: qty,
          current_qty: currentQty,
        });
        continue;
      }

      // Jika stok mencukupi, kurangi stok warehouse
      const newWarehouseQty = currentQty - qty;
      await client.query(
        `UPDATE warehouse_stock
         SET qty = $1, updated_at = $4
         WHERE warehouse_id = $2 AND item_id = $3`,
        [newWarehouseQty, warehouseId, item.item_id, txDate]
      );

      console.log(`[STOCK] Warehouse stock reduced: item=${item.item_id}, old=${currentQty}, new=${newWarehouseQty}, qty_sold=${qty}`);

      // Jika transaksi ke OUTLET, tambahkan stock di outlet
      if (buyerType === "OUTLET" && normalizedOutletId) {
        // Cek apakah outlet_stock sudah ada untuk item ini
        const outletStockRes = await client.query(
          `SELECT id, qty FROM outlet_stock
           WHERE outlet_id = $1 AND item_id = $2
           FOR UPDATE`,
          [normalizedOutletId, item.item_id]
        );

        if (outletStockRes.rows.length === 0) {
          // Belum ada stock di outlet, insert baru
          await client.query(
            `INSERT INTO outlet_stock (outlet_id, item_id, qty, created_at, updated_at, archived)
             VALUES ($1, $2, $3, $4, $5, FALSE)`,
            [normalizedOutletId, item.item_id, qty, txDate, txDate]
          );
          console.log(`[STOCK] Outlet stock created: outlet=${normalizedOutletId}, item=${item.item_id}, qty=${qty}`);
        } else {
          // Sudah ada stock, tambahkan qty
          const currentOutletQty = Number(outletStockRes.rows[0]?.qty || 0);
          const newOutletQty = currentOutletQty + qty;
          await client.query(
            `UPDATE outlet_stock
             SET qty = $1, updated_at = $4
             WHERE outlet_id = $2 AND item_id = $3`,
            [newOutletQty, normalizedOutletId, item.item_id, txDate]
          );
          console.log(`[STOCK] Outlet stock increased: outlet=${normalizedOutletId}, item=${item.item_id}, old=${currentOutletQty}, new=${newOutletQty}, qty_added=${qty}`);
        }
      } else {
        // Transaksi ke GENERAL, hanya kurangi warehouse stock (sudah dilakukan di atas)
        console.log(`[STOCK] General buyer transaction, outlet stock not affected`);
      }
    }

    // Jika ada error stok pada salah satu / beberapa item, batalkan transaksi dan kirim semua detail item error
    if (stockZeroItems.length > 0 || stockInsufficientItems.length > 0) {
      await client.query("ROLLBACK");

      const itemsError = [...stockZeroItems, ...stockInsufficientItems];
      const hasZero = stockZeroItems.length > 0;
      const hasInsufficient = stockInsufficientItems.length > 0;

      const errorCode: "STOCK_ZERO" | "STOCK_INSUFFICIENT" = hasZero
        ? "STOCK_ZERO"
        : "STOCK_INSUFFICIENT";

      const message = hasZero && hasInsufficient
        ? "Ada barang yang mempunyai stok 0 dan ada yang melebihi stok tersedia. Kurangi jumlah atau lakukan stok masuk / stock opname."
        : hasZero
          ? "Ada barang yang mempunyai stok 0. Silakan lakukan stok masuk atau stock opname terlebih dahulu."
          : "Ada barang yang melebihi stok tersedia. Kurangi jumlah atau lakukan stok masuk / stock opname.";

      return NextResponse.json(
        {
          success: false,
          errorCode,
          message,
          items: itemsError,
        },
        { status: 400 }
      );
    }

    await client.query("COMMIT");

    // Kembalikan juga order_number dan invoice_number yang baru saja digenerate
    return NextResponse.json({
      success: true,
      data: {
        id: warehouseSaleId,
        warehouse_id: warehouseId,
        outlet_id,
        order_number: orderNumber,
        invoice_number: invoiceNumber,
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
