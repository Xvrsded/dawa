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

// GET /api/warehouse/tf-stock
// Mengembalikan daftar transfer stok untuk gudang utama user, termasuk item di dalamnya
export async function GET(req: NextRequest) {
  try {
    const { user, error } = await readAuthFromRequestPerUserAsync(req);
    if (error || !user) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }

    const pool = getPool();
    const warehouseId = await getPrimaryWarehouseIdForUser(user.id);

    if (!warehouseId) {
      return NextResponse.json(
        {
          success: false,
          message:
            "User belum dikonfigurasi di warehouse_admin, sehingga tidak ada gudang yang bisa diakses.",
        },
        { status: 400 }
      );
    }

    const result = await pool.query(
      `
      SELECT
        wt.id,
        wt.transfer_code,
        wt.transfer_date,
        wt.status,
        wt.notes,
        wt.delivery_note_file,
        wt.warehouse_from_id,
        wt.warehouse_to_id,
        CASE
          WHEN wt.warehouse_from_id = $1 THEN 'from'
          ELSE 'to'
        END AS user_role,
        w_from.name AS warehouse_from_name,
        w_to.name   AS warehouse_to_name,
        COALESCE(
          json_agg(
            json_build_object(
              'item_name', i.name,
              'qty', wti.qty,
              'item_note', wti.notes
            )
          ) FILTER (WHERE wti.id IS NOT NULL),
          '[]'::json
        ) AS items
      FROM warehouse_transfer wt
      JOIN warehouse w_from ON w_from.id = wt.warehouse_from_id
      JOIN warehouse w_to   ON w_to.id = wt.warehouse_to_id
      LEFT JOIN warehouse_transfer_item wti
        ON wti.warehouse_transfer_id = wt.id
      LEFT JOIN warehouse_item wi
        ON wi.id = wti.warehouse_item_id
      LEFT JOIN item i
        ON i.id = wi.item_id
      WHERE wt.warehouse_from_id = $1
         OR wt.warehouse_to_id = $1
      GROUP BY
        wt.id,
        w_from.name,
        w_to.name
      ORDER BY wt.transfer_date DESC
    `,
      [warehouseId]
    );

    return NextResponse.json({ success: true, data: result.rows });
  } catch (err: any) {
    console.error("[tf-stock][GET] Error:", err);
    return NextResponse.json(
      {
        success: false,
        message: "Gagal mengambil data transfer stok",
        error: err?.message || String(err),
      },
      { status: 500 }
    );
  }
}

// PATCH /api/warehouse/tf-stock
// Mengubah status transfer stok dengan aturan per gudang
export async function PATCH(req: NextRequest) {
  try {
    const { user, error } = await readAuthFromRequestPerUserAsync(req);
    if (error || !user) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }

    const body = await req.json().catch(() => null);
    const { id, next_status }: { id?: string; next_status?: string } = body || {};

    if (!id || !next_status) {
      return NextResponse.json(
        { success: false, message: "Field 'id' dan 'next_status' wajib diisi" },
        { status: 400 }
      );
    }

    const allowedStatuses = ["draft", "sent", "cancelled", "received"];
    if (!allowedStatuses.includes(next_status)) {
      return NextResponse.json(
        { success: false, message: "Status tidak valid" },
        { status: 400 }
      );
    }

    const pool = getPool();
    const warehouseId = await getPrimaryWarehouseIdForUser(user.id);

    if (!warehouseId) {
      return NextResponse.json(
        {
          success: false,
          message:
            "User belum dikonfigurasi di warehouse_admin, sehingga tidak ada gudang yang bisa diakses.",
        },
        { status: 400 }
      );
    }

    const client = await pool.connect();

    try {
      await client.query("BEGIN");

      const tfRes = await client.query(
        `SELECT
           wt.id,
           wt.status,
           wt.warehouse_from_id,
           wt.warehouse_to_id
         FROM warehouse_transfer wt
        WHERE wt.id = $1
        FOR UPDATE`,
        [id]
      );

      if (tfRes.rowCount === 0) {
        await client.query("ROLLBACK");
        return NextResponse.json(
          { success: false, message: "Transfer stok tidak ditemukan" },
          { status: 404 }
        );
      }

      const row = tfRes.rows[0] as {
        id: string;
        status: string;
        warehouse_from_id: string;
        warehouse_to_id: string;
      };

      const isFrom = row.warehouse_from_id === warehouseId;
      const isTo = row.warehouse_to_id === warehouseId;

      if (!isFrom && !isTo) {
        await client.query("ROLLBACK");
        return NextResponse.json(
          {
            success: false,
            message: "User tidak memiliki akses ke transfer stok ini",
          },
          { status: 403 }
        );
      }

      const currentStatus = row.status as string;

      // Larang perubahan setelah received
      if (currentStatus === "received") {
        await client.query("ROLLBACK");
        return NextResponse.json(
          { success: false, message: "Status sudah 'received' dan tidak bisa diubah lagi" },
          { status: 400 }
        );
      }

      // Aturan perubahan status untuk gudang asal
      if (isFrom) {
        if (currentStatus === "draft") {
          if (next_status === "sent") {
            // draft -> sent: cek & kurangi stok gudang asal
            const itemsRes = await client.query(
              `SELECT
                 wti.warehouse_item_id,
                 wti.qty,
                 wi.item_id
               FROM warehouse_transfer_item wti
               JOIN warehouse_item wi ON wi.id = wti.warehouse_item_id
              WHERE wti.warehouse_transfer_id = $1`,
              [id]
            );

            // Kumpulkan kebutuhan stok per item
            const requiredMap = new Map<string, number>(); // key: item_id, value: total qty
            for (const it of itemsRes.rows as any[]) {
              const itemId = String(it.item_id);
              const qty = Number(it.qty) || 0;
              requiredMap.set(itemId, (requiredMap.get(itemId) || 0) + qty);
            }

            if (requiredMap.size === 0) {
              await client.query("ROLLBACK");
              return NextResponse.json(
                {
                  success: false,
                  message: "Tidak ada item pada transfer, tidak bisa dikirim",
                },
                { status: 400 }
              );
            }

            // Cek stok cukup
            for (const [itemId, needed] of requiredMap.entries()) {
              const stockRes = await client.query(
                `SELECT qty FROM warehouse_stock
                  WHERE warehouse_id = $1 AND item_id = $2
                  FOR UPDATE`,
                [row.warehouse_from_id, itemId]
              );

              const currentQty = Number(stockRes.rows[0]?.qty || 0);
              if (currentQty < needed) {
                await client.query("ROLLBACK");
                return NextResponse.json(
                  {
                    success: false,
                    message: "Stok gudang asal tidak cukup untuk mengirim barang",
                  },
                  { status: 400 }
                );
              }
            }

            // Kurangi stok
            for (const [itemId, needed] of requiredMap.entries()) {
              await client.query(
                `UPDATE warehouse_stock
                    SET qty = qty - $1, updated_at = NOW()
                  WHERE warehouse_id = $2 AND item_id = $3`,
                [needed, row.warehouse_from_id, itemId]
              );
            }

            await client.query(
              `UPDATE warehouse_transfer SET status = 'sent', updated_at = NOW()
                 WHERE id = $1`,
              [id]
            );
          } else if (next_status === "cancelled") {
            // draft -> cancelled
            await client.query(
              `UPDATE warehouse_transfer SET status = 'cancelled', updated_at = NOW()
                 WHERE id = $1`,
              [id]
            );
          } else {
            await client.query("ROLLBACK");
            return NextResponse.json(
              { success: false, message: "Perubahan status tidak diizinkan" },
              { status: 400 }
            );
          }
        } else if (currentStatus === "sent" || currentStatus === "cancelled") {
          // Setelah sent/cancelled, gudang asal tidak boleh ubah lagi
          await client.query("ROLLBACK");
          return NextResponse.json(
            {
              success: false,
              message: "Status tidak dapat diubah lagi dari gudang asal",
            },
            { status: 400 }
          );
        }
      } else if (isTo) {
        // Aturan gudang tujuan
        if (currentStatus === "sent" && next_status === "received") {
          // Tambah stok di gudang penerima
          const itemsRes = await client.query(
            `SELECT
               wti.warehouse_item_id,
               wti.qty,
               wi.item_id
             FROM warehouse_transfer_item wti
             JOIN warehouse_item wi ON wi.id = wti.warehouse_item_id
            WHERE wti.warehouse_transfer_id = $1`,
            [id]
          );

          const addMap = new Map<string, number>();
          for (const it of itemsRes.rows as any[]) {
            const itemId = String(it.item_id);
            const qty = Number(it.qty) || 0;
            addMap.set(itemId, (addMap.get(itemId) || 0) + qty);
          }

          for (const [itemId, addQty] of addMap.entries()) {
            // Upsert ke warehouse_stock tujuan
            await client.query(
              `INSERT INTO warehouse_stock (warehouse_id, item_id, qty, created_at, updated_at)
                 VALUES ($1, $2, $3, NOW(), NOW())
                 ON CONFLICT (warehouse_id, item_id)
                 DO UPDATE SET qty = warehouse_stock.qty + EXCLUDED.qty, updated_at = NOW()`,
              [row.warehouse_to_id, itemId, addQty]
            );
          }

          await client.query(
            `UPDATE warehouse_transfer SET status = 'received', updated_at = NOW()
               WHERE id = $1`,
            [id]
          );
        } else {
          await client.query("ROLLBACK");
          return NextResponse.json(
            { success: false, message: "Perubahan status tidak diizinkan" },
            { status: 400 }
          );
        }
      }

      await client.query("COMMIT");

      return NextResponse.json({ success: true });
    } catch (err: any) {
      await client.query("ROLLBACK");
      console.error("[tf-stock][PATCH] Error:", err);
      return NextResponse.json(
        {
          success: false,
          message: "Gagal mengubah status transfer stok",
          error: err?.message || String(err),
        },
        { status: 500 }
      );
    } finally {
      client.release();
    }
  } catch (err: any) {
    console.error("[tf-stock][PATCH] Outer Error:", err);
    return NextResponse.json(
      {
        success: false,
        message: "Gagal mengubah status transfer stok",
        error: err?.message || String(err),
      },
      { status: 500 }
    );
  }
}

// POST /api/warehouse/tf-stock
// Membuat transfer stok baru (header + items)
export async function POST(req: NextRequest) {
  try {
    const { user, error } = await readAuthFromRequestPerUserAsync(req);
    if (error || !user) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }

    const body = await req.json().catch(() => null);
    const {
      warehouse_to_id,
      notes,
      items,
    }: {
      warehouse_to_id?: string;
      notes?: string | null;
      items?: Array<{ warehouse_item_id: string; qty: number; notes?: string | null }>;
    } = body || {};

    if (!warehouse_to_id) {
      return NextResponse.json(
        { success: false, message: "Field 'warehouse_to_id' wajib diisi" },
        { status: 400 }
      );
    }

    const validItems = Array.isArray(items)
      ? items.filter(
          (it) =>
            it &&
            typeof it.warehouse_item_id === "string" &&
            it.warehouse_item_id.trim().length > 0 &&
            !Number.isNaN(Number(it.qty)) &&
            Number(it.qty) > 0
        )
      : [];

    if (validItems.length === 0) {
      return NextResponse.json(
        { success: false, message: "Minimal satu item barang dengan qty > 0 wajib diisi" },
        { status: 400 }
      );
    }

    const pool = getPool();
    const warehouseFromId = await getPrimaryWarehouseIdForUser(user.id);

    if (!warehouseFromId) {
      return NextResponse.json(
        {
          success: false,
          message:
            "User belum dikonfigurasi di warehouse_admin, sehingga tidak ada gudang asal yang bisa digunakan.",
        },
        { status: 400 }
      );
    }

    const client = await pool.connect();
    try {
      await client.query("BEGIN");

      // Buat transfer_code sederhana: TF-YYYYMMDD-HHMMSS-random
      const now = new Date();
      const pad = (n: number) => (n < 10 ? `0${n}` : String(n));
      const code = `TF-${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(
        now.getDate()
      )}-${pad(now.getHours())}${pad(now.getMinutes())}${pad(
        now.getSeconds()
      )}`;

      const headerRes = await client.query(
        `INSERT INTO warehouse_transfer
          (transfer_code, warehouse_from_id, warehouse_to_id, transfer_date, status, notes, delivery_note_file)
         VALUES ($1, $2, $3, NOW(), 'draft', $4, $5)
         RETURNING id, transfer_code`,
        [code, warehouseFromId, warehouse_to_id, notes || null, ""]
      );

      const transferId = headerRes.rows[0]?.id as string | undefined;
      if (!transferId) {
        throw new Error("Gagal membuat header transfer stok");
      }

      for (const it of validItems) {
        await client.query(
          `INSERT INTO warehouse_transfer_item
            (warehouse_transfer_id, warehouse_item_id, qty, notes)
           VALUES ($1, $2, $3, $4)`,
          [
            transferId,
            it.warehouse_item_id,
            Number(it.qty),
            it.notes ?? null,
          ]
        );
      }

      await client.query("COMMIT");

      return NextResponse.json({
        success: true,
        data: {
          id: transferId,
          transfer_code: code,
        },
      });
    } catch (err: any) {
      await client.query("ROLLBACK");
      console.error("[tf-stock][POST] Error:", err);
      return NextResponse.json(
        {
          success: false,
          message: "Gagal membuat transfer stok",
          error: err?.message || String(err),
        },
        { status: 500 }
      );
    } finally {
      client.release();
    }
  } catch (err: any) {
    console.error("[tf-stock][POST] Outer Error:", err);
    return NextResponse.json(
      {
        success: false,
        message: "Gagal membuat transfer stok",
        error: err?.message || String(err),
      },
      { status: 500 }
    );
  }
}

