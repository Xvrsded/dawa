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

    if (id) {
      const headers = await query(
        `SELECT sow.id,
                sow.warehouse_id,
                sow.user_id,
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

    const headerResult = await query(
      `INSERT INTO stock_opname_warehouse
         (warehouse_id, user_id, warehouse_admin_id, period, note, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, NOW(), NOW())
       RETURNING id`,
      [
        resolvedWarehouseId,
        user.id,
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

