import { NextResponse } from "next/server";
import { getPool } from "@/lib/database";
import {
  readAuthFromRequestPerUserAsync,
  getOutletIdForUser,
} from "@/lib/auth";

// PUT /api/warehouse-verify
// body: { id: string }
export async function PUT(req: Request) {
  try {
    const pool = getPool();
    // @ts-ignore
    const nextReq = req as any;
    const { user, error } = await readAuthFromRequestPerUserAsync(nextReq);
    if (error || !user) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }

    const { id } = await req.json();
    if (!id) {
      return NextResponse.json(
        { success: false, message: "Missing id" },
        { status: 400 }
      );
    }

    const outletId = await getOutletIdForUser(user.id);
    if (!outletId) {
      return NextResponse.json(
        { success: false, message: "Outlet pengguna tidak ditemukan" },
        { status: 400 }
      );
    }

    // Cari outlet_keeper.id yang terkait dengan user yang login
    const keeperRes = await pool.query(
      `SELECT id FROM outlet_keeper WHERE user_id = $1 LIMIT 1`,
      [user.id]
    );
    const keeperId = keeperRes.rows[0]?.id || null;

    const { rowCount } = await pool.query(
      `UPDATE warehouse_sale
       SET verification_status = 'diverifikasi',
           verified_by = $3,
           verified_at = NOW(),
           updated_at = NOW()
       WHERE id = $1 AND outlet_id = $2`,
      [id, outletId, keeperId]
    );

    if (rowCount === 0) {
      return NextResponse.json(
        { success: false, message: "Transaksi tidak ditemukan" },
        { status: 404 }
      );
    }

    // Ubah juga kode status di depan No Transaksi menjadi 'S' (Success)
    // Format nomor: A-WH-CC-DDMMYY-XXXXX -> kita hanya ganti huruf A saja
    await pool.query(
      `UPDATE warehouse_sale
          SET order_number =
                CASE
                  WHEN order_number IS NULL OR order_number = '' THEN order_number
                  ELSE 'S' || SUBSTRING(order_number FROM 2)
                END,
              updated_at = NOW()
        WHERE id = $1 AND outlet_id = $2`,
      [id, outletId]
    );

    // Setelah status diverifikasi berhasil diupdate, ambil semua item penjualan gudang
    // dan naikkan stok outlet untuk setiap item tersebut melalui stock-outlet-system.
    try {
      // Update query untuk mengambil qty bersih (dikirim - complain)
      const itemsRes = await pool.query(
        `WITH complaint_data AS (
           SELECT 
             ci.item_id, 
             SUM(ci.qty_problem) as total_complained_qty
           FROM warehouse_sale_complaint c
           JOIN warehouse_sale_complaint_item ci ON c.id = ci.complaint_id
           WHERE c.warehouse_sale_id = $1
             AND COALESCE(c.archived, FALSE) = FALSE
             AND c.status != 'rejected'
             AND COALESCE(ci.archived, FALSE) = FALSE
           GROUP BY ci.item_id
         )
         SELECT 
           wsi.item_id, 
           wsi.qty,
           COALESCE(cd.total_complained_qty, 0) as complained_qty
         FROM warehouse_sale_item wsi
         LEFT JOIN complaint_data cd ON wsi.item_id = cd.item_id
         WHERE wsi.warehouse_sale_id = $1`,
        [id]
      );

      if (!itemsRes.rows || itemsRes.rows.length === 0) {
        console.log('[WAREHOUSE VERIFY] No items found for warehouse sale:', id);
        return NextResponse.json({ success: true });
      }

      type StockChange = { outlet_id: string; item_id: string; delta_qty: number };
      const stockChanges: StockChange[] = [];

      for (const row of itemsRes.rows || []) {
        const itemId = row.item_id as string | null;
        const sentQty = row.qty != null ? Number(row.qty) : 0;
        const complainedQty = row.complained_qty != null ? Number(row.complained_qty) : 0;

        // Hitung qty bersih yang diterima (dikirim - complain)
        // Pastikan tidak negatif (safety check)
        const netQty = Math.max(0, sentQty - complainedQty);

        if (!itemId || !sentQty) {
          console.warn('[WAREHOUSE VERIFY] Skipping invalid item:', { itemId, sentQty });
          continue;
        }

        // Hanya proses jika ada barang bagus yang diterima
        if (netQty > 0) {
          stockChanges.push({
            outlet_id: String(outletId),
            item_id: String(itemId),
            delta_qty: netQty,
          });

          if (complainedQty > 0) {
            console.log(`[WAREHOUSE VERIFY] Item ${itemId}: Sent ${sentQty}, Complained ${complainedQty}, Added to Stock ${netQty}`);
          }
        } else {
          console.log(`[WAREHOUSE VERIFY] Item ${itemId}: All items complained/damaged (Sent ${sentQty}, Complained ${complainedQty}). No stock added.`);
        }
      }

      console.log('[WAREHOUSE VERIFY] Prepared stock changes:', stockChanges);

      if (stockChanges.length > 0) {
        console.log('[WAREHOUSE VERIFY] Processing stock changes:', stockChanges);

        // Direct database manipulation instead of calling stock-outlet-system API
        const client = await pool.connect();
        try {
          await client.query("BEGIN");

          for (const change of stockChanges) {
            const { outlet_id, item_id, delta_qty } = change;

            console.log('[WAREHOUSE VERIFY] Processing item:', {
              outlet_id,
              item_id,
              delta_qty
            });

            // Cek apakah outlet_stock sudah ada untuk kombinasi outlet_id dan item_id
            const existingStockRes = await client.query(
              `SELECT id, qty, sisa_stok 
                 FROM outlet_stock 
                WHERE outlet_id = $1 AND item_id = $2 AND archived = FALSE`,
              [outlet_id, item_id]
            );

            if ((existingStockRes.rowCount ?? 0) > 0) {
              // Update existing stock
              const currentQty = Number(existingStockRes.rows[0].qty) || 0;
              const currentSisa = Number(existingStockRes.rows[0].sisa_stok) || 0;
              const newQty = currentQty + delta_qty;
              const newSisa = currentSisa + delta_qty;

              await client.query(
                `UPDATE outlet_stock 
                   SET qty = $3, sisa_stok = $4, updated_at = NOW()
                 WHERE outlet_id = $1 AND item_id = $2`,
                [outlet_id, item_id, newQty, newSisa]
              );

              console.log('[WAREHOUSE VERIFY] Updated existing stock:', {
                outlet_id,
                item_id,
                old_qty: currentQty,
                delta_qty,
                new_qty: newQty
              });

            } else {
              // Create new outlet_stock record
              await client.query(
                `INSERT INTO outlet_stock (id, outlet_id, item_id, qty, sisa_stok, created_at, updated_at)
                 VALUES (uuid_generate_v4(), $1, $2, $3, $3, NOW(), NOW())`,
                [outlet_id, item_id, delta_qty]
              );

              console.log('[WAREHOUSE VERIFY] Created new stock record:', {
                outlet_id,
                item_id,
                initial_qty: delta_qty
              });
            }
          }

          await client.query("COMMIT");
          console.log('[WAREHOUSE VERIFY] Stock changes completed successfully');
        } catch (stockErr: any) {
          await client.query("ROLLBACK");
          console.error('[WAREHOUSE VERIFY] Stock manipulation failed:', stockErr);
          throw new Error(`Failed to update stock: ${stockErr.message}`);
        } finally {
          client.release();
        }
      }
    } catch (err: any) {
      console.error(
        "[WAREHOUSE VERIFY] failed to prepare stock adjustments:",
        {
          error: err,
          message: err?.message,
          stack: err?.stack,
          warehouseSaleId: id,
          outletId
        }
      );

      // Jika terjadi error saat menyiapkan / mengirim penyesuaian stok,
      // kembalikan status transaksi ke pending agar tidak diverifikasi sepihak.
      try {
        await pool.query(
          `UPDATE warehouse_sale
             SET verification_status = 'pending',
                 verified_by = NULL,
                 verified_at = NULL,
                 updated_at = NOW()
           WHERE id = $1 AND outlet_id = $2`,
          [id, outletId]
        );
        console.log('[WAREHOUSE VERIFY] Successfully reverted transaction to pending');
      } catch (revertErr: any) {
        console.error('[WAREHOUSE VERIFY] Failed to revert transaction status:', revertErr);
      }

      return NextResponse.json(
        {
          success: false,
          message: err?.message || "Terjadi kesalahan saat menyiapkan penyesuaian stok. Status transaksi dikembalikan ke pending.",
        },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (e: any) {
    console.error("Verify warehouse transaction error:", e);
    return NextResponse.json(
      { success: false, message: e.message || "Internal error" },
      { status: 500 }
    );
  }
}
