import { NextRequest, NextResponse } from "next/server";
import { query } from "@/lib/db";
import { readAuthFromRequestPerUserAsync } from "@/lib/auth";

// GET /api/warehouse/so-warehouse
// - Tanpa query ?id= : kembalikan list header stock_opname_warehouse
// - Dengan ?id= : kembalikan satu header + daftar item-nya
// Data akan difilter berdasarkan warehouse milik user (relasi warehouse_admin)
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");

    // Baca user & resolve warehouse yang aktif
    const { user, error: authError } = await readAuthFromRequestPerUserAsync(req);
    if (authError || !user) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 }
      );
    }

    const waList = await query(
      `SELECT wa.id AS warehouse_admin_id,
              wa.warehouse_id
         FROM warehouse_admin wa
        WHERE wa.user_id = $1
          AND COALESCE(wa.archived, FALSE) = FALSE
        ORDER BY wa.created_at ASC NULLS LAST
        LIMIT 1`,
      [user.id]
    );

    const role = String((user as any)?.role || "")
      .toLowerCase()
      .replace(/\s+/g, " ")
      .trim();

    // Default behavior: gunakan mapping warehouse_admin jika ada.
    // Fallback: untuk kebutuhan halaman riwayat (read-only) di dashboard,
    // izinkan user non-outlet tanpa mapping untuk melihat riwayat gudang default.
    let resolvedWarehouseId = "";
    if (Array.isArray(waList) && waList.length > 0) {
      const waRow = waList[0] as any;
      resolvedWarehouseId = String(waRow.warehouse_id);
    } else {
      const isOutletUser = role.includes("outlet") || role.includes("penjaga");
      if (isOutletUser) {
        return NextResponse.json(
          {
            success: false,
            error:
              "User belum dikonfigurasi di warehouse_admin, sehingga tidak ada gudang yang bisa digunakan untuk stock opname.",
          },
          { status: 400 }
        );
      }

      const wh = await query(
        `SELECT id
           FROM warehouse
          WHERE COALESCE(archived, FALSE) = FALSE
          ORDER BY created_at ASC NULLS LAST, id ASC
          LIMIT 1`
      );

      if (!Array.isArray(wh) || wh.length === 0 || !(wh[0] as any).id) {
        return NextResponse.json(
          { success: false, error: "Gudang belum tersedia." },
          { status: 400 }
        );
      }

      resolvedWarehouseId = String((wh[0] as any).id);
    }

    if (id) {
      const headers = await query(
        `SELECT sow.id,
                sow.warehouse_id,
                sow.user_id,
                sow.so_number,
                sow.warehouse_admin_id,
                sow.period,
                sow.note,
                sow.created_at,
                sow.updated_at,
                w.name AS warehouse_name
         FROM stock_opname_warehouse sow
         LEFT JOIN warehouse w ON w.id = sow.warehouse_id
         WHERE sow.id = $1
           AND sow.warehouse_id = $2`,
        [id, resolvedWarehouseId]
      );

      if (!Array.isArray(headers) || headers.length === 0) {
        return NextResponse.json(
          { success: false, error: "Stock opname warehouse tidak ditemukan" },
          { status: 404 }
        );
      }

      const header = headers[0] as any;

      const items = await query(
        `SELECT sowi.id,
                sowi.qty,
                sowi.damaged,
                sowi.warehouse_item_id,
                wi.item_id,
                i.name AS item_name,
                i.unit_id,
                u.name AS unit_name
         FROM stock_opname_warehouse_item sowi
         LEFT JOIN warehouse_item wi ON wi.id = sowi.warehouse_item_id
         LEFT JOIN item i ON i.id = wi.item_id
         LEFT JOIN unit u ON u.id = i.unit_id
         WHERE sowi.stock_opname_warehouse_id = $1
         ORDER BY i.name ASC NULLS LAST`,
        [id]
      );

      return NextResponse.json({ success: true, data: { header, items } });
    }

    const list = await query(
      `SELECT sow.id,
              sow.warehouse_id,
              sow.user_id,
              sow.so_number,
              sow.warehouse_admin_id,
              sow.period,
              sow.note,
              sow.created_at,
              sow.updated_at,
              w.name AS warehouse_name
       FROM stock_opname_warehouse sow
       LEFT JOIN warehouse w ON w.id = sow.warehouse_id
       WHERE sow.warehouse_id = $1
       ORDER BY sow.created_at DESC, sow.period DESC`,
      [resolvedWarehouseId]
    );

    return NextResponse.json({ success: true, data: list });
  } catch (error: any) {
    console.error("[so-warehouse][GET] Error:", error);
    return NextResponse.json(
      {
        success: false,
        error:
          "Gagal mengambil data stock opname warehouse: " +
          (error?.message || String(error)),
      },
      { status: 500 }
    );
  }
}

// POST /api/warehouse/so-warehouse
// Body: {
//   period: string (YYYY-MM-DD),
//   note?: string | null,
//   items: Array<{ warehouse_item_id: string; qty: number }>
// }
// Catatan: warehouse_id, user_id, dan warehouse_admin_id akan diisi otomatis
// berdasarkan user yang sedang login dan mapping di tabel warehouse_admin.
export async function POST(req: NextRequest) {
  try {
    // Baca user dari auth cookie
    const { user, error: authError } = await readAuthFromRequestPerUserAsync(req);
    if (authError || !user) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 }
      );
    }

    const body = await req.json();
    const { period, note, items } = body || {};

    if (!period) {
      return NextResponse.json(
        { success: false, error: "Field 'period' (tanggal SO) wajib diisi" },
        { status: 400 }
      );
    }

    if (!Array.isArray(items) || items.length === 0) {
      return NextResponse.json(
        { success: false, error: "Minimal harus ada 1 barang dalam stock opname" },
        { status: 400 }
      );
    }

    // Cari warehouse utama dan warehouse_admin_id untuk user ini
    const waList = await query(
      `SELECT wa.id AS warehouse_admin_id,
              wa.warehouse_id
         FROM warehouse_admin wa
        WHERE wa.user_id = $1
          AND COALESCE(wa.archived, FALSE) = FALSE
        ORDER BY wa.created_at ASC NULLS LAST
        LIMIT 1`,
      [user.id]
    );

    if (!Array.isArray(waList) || waList.length === 0) {
      return NextResponse.json(
        {
          success: false,
          error:
            "User belum dikonfigurasi di warehouse_admin, sehingga tidak ada gudang yang bisa digunakan untuk stock opname.",
        },
        { status: 400 }
      );
    }

    const waRow = waList[0] as any;
    const resolvedWarehouseId = String(waRow.warehouse_id);
    const resolvedWarehouseAdminId = String(waRow.warehouse_admin_id);

    // Tentukan kode gudang (BB) dalam format WH01, WH02, dst
    const whIndexResult = await query(
      `SELECT idx FROM (
         SELECT id, ROW_NUMBER() OVER (ORDER BY created_at, id) AS idx
         FROM warehouse
       ) w
       WHERE w.id = $1`,
      [resolvedWarehouseId]
    );
    let warehouseCode = "WH01";
    if (Array.isArray(whIndexResult) && whIndexResult.length > 0) {
      const idx = Number((whIndexResult[0] as any).idx || 1) || 1;
      warehouseCode = `WH${String(idx).padStart(2, "0")}`;
    }

    // DDMMYY dari period (tanggal SO) hanya untuk bagian tanggal di SO number
    const periodDate = new Date(String(period));
    const day = String(periodDate.getDate()).padStart(2, "0");
    const month = String(periodDate.getMonth() + 1).padStart(2, "0");
    const yearShort = String(periodDate.getFullYear()).slice(-2);
    const datePart = `${day}${month}${yearShort}`;

    // Cari so_number terakhir untuk gudang ini (4 digit terakhir tidak reset per hari)
    const seqResult = await query(
      `SELECT so_number
         FROM stock_opname_warehouse
        WHERE warehouse_id = $1
          AND so_number IS NOT NULL
          AND so_number <> ''
        ORDER BY split_part(so_number, '-', 4)::int DESC
        LIMIT 1`,
      [resolvedWarehouseId]
    );

    let nextSeq = 1;
    if (Array.isArray(seqResult) && seqResult.length > 0) {
      const lastSo: string = String((seqResult[0] as any).so_number || "");
      const lastPart = lastSo.split("-").pop() || "0";
      const parsed = parseInt(lastPart, 10);
      if (Number.isFinite(parsed) && parsed > 0) {
        nextSeq = parsed + 1;
      }
    }

    const sequence = String(nextSeq).padStart(4, "0");
    const soNumber = `SO-${warehouseCode}-${datePart}-${sequence}`;

    const headerResult = await query(
      `INSERT INTO stock_opname_warehouse
         (warehouse_id, user_id, so_number, warehouse_admin_id, period, note, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, NOW(), NOW())
       RETURNING id`,
      [
        resolvedWarehouseId,
        user.id,
        soNumber,
        resolvedWarehouseAdminId,
        period,
        note || null,
      ]
    );

    const header = Array.isArray(headerResult) ? (headerResult[0] as any) : null;
    if (!header?.id) {
      throw new Error("Gagal membuat header stock_opname_warehouse");
    }

    const sowId = header.id as string;

    for (const item of items as Array<any>) {
      if (!item || !item.warehouse_item_id) continue;
      const qtyNumber = Number(item.qty ?? 0) || 0;
      const damagedNumber = Number(item.damaged ?? 0) || 0;

      await query(
        `INSERT INTO stock_opname_warehouse_item
           (stock_opname_warehouse_id, warehouse_item_id, qty, damaged, created_at, updated_at)
         VALUES ($1, $2, $3, $4, NOW(), NOW())`,
        [sowId, item.warehouse_item_id, qtyNumber, damagedNumber]
      );
    }

    // Override total stok gudang di warehouse_stock **hanya untuk item yang ikut SO ini**.
    // Rumus: qty_warehouse_stock(item) = SUM(qty - damaged) untuk item tsb (tidak boleh negatif).
    // Item yang tidak ikut SO kali ini dibiarkan menggunakan stok lama.

    // Agregasi hasil opname untuk sowId ini per (warehouse_id, item_id)
    const aggResult = await query(
      `SELECT
         sow.warehouse_id AS warehouse_id,
         wi.item_id       AS item_id,
         GREATEST(SUM(sowi.qty - sowi.damaged), 0) AS qty
       FROM stock_opname_warehouse_item sowi
       JOIN stock_opname_warehouse sow
         ON sow.id = sowi.stock_opname_warehouse_id
       JOIN warehouse_item wi
         ON wi.id = sowi.warehouse_item_id
       WHERE sow.id = $1
       GROUP BY sow.warehouse_id, wi.item_id`,
      [sowId]
    );

    if (Array.isArray(aggResult) && aggResult.length > 0) {
      for (const row of aggResult as any[]) {
        const whId = row.warehouse_id as string;
        const itemId = row.item_id as string;
        const newQty = Number(row.qty) || 0;

        // Cek apakah sudah ada record di warehouse_stock
        const existing = await query(
          `SELECT id FROM warehouse_stock WHERE warehouse_id = $1 AND item_id = $2 LIMIT 1`,
          [whId, itemId]
        );

        if (Array.isArray(existing) && existing.length > 0) {
          const wsId = (existing[0] as any).id as string;
          await query(
            `UPDATE warehouse_stock
               SET qty = $1,
                   updated_at = NOW()
             WHERE id = $2`,
            [newQty, wsId]
          );
        } else {
          await query(
            `INSERT INTO warehouse_stock (warehouse_id, item_id, qty, created_at, updated_at)
             VALUES ($1, $2, $3, NOW(), NOW())`,
            [whId, itemId, newQty]
          );
        }
      }
    }

    return NextResponse.json({ success: true, data: { id: sowId } });
  } catch (error: any) {
    console.error("[so-warehouse][POST] Error:", error);
    return NextResponse.json(
      {
        success: false,
        error:
          "Gagal menyimpan stock opname warehouse: " +
          (error?.message || String(error)),
      },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json(
        { success: false, error: "Parameter id wajib diisi" },
        { status: 400 }
      );
    }

    const { user, error: authError } = await readAuthFromRequestPerUserAsync(req);
    if (authError || !user) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 }
      );
    }

    await query(
      `UPDATE stock_opname_warehouse 
       SET archived = TRUE, updated_at = NOW() 
       WHERE id = $1`,
      [id]
    );

    return NextResponse.json({ success: true, message: "Berhasil memindahkan laporan SO Warehouse ke Recycle Bin" });
  } catch (error: any) {
    console.error("[so-warehouse][DELETE] Error:", error);
    return NextResponse.json(
      {
        success: false,
        error: "Gagal menghapus stok opname warehouse: " + (error?.message || String(error)),
      },
      { status: 500 }
    );
  }
}
