import { NextRequest, NextResponse } from "next/server";
import { getPool } from "@/lib/database";
import { readAuthFromRequestPerUserAsync } from "@/lib/auth";

export async function POST(req: NextRequest) {
  try {
    const { user, error } = await readAuthFromRequestPerUserAsync(req as any);
    if (error || !user) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const { purchase_order_id } = body as { purchase_order_id?: string };

    if (!purchase_order_id || typeof purchase_order_id !== "string") {
      return NextResponse.json(
        { success: false, message: "purchase_order_id wajib diisi" },
        { status: 400 }
      );
    }

    const pool = getPool();
    
    // Sinkronkan qty_received di purchase_order_item berdasarkan data goods_receipt_item
    // untuk purchase_order ini sebelum menghitung status.
    await pool.query(
      `UPDATE purchase_order_item poi
         SET qty_received = sub.total_received,
             updated_at = NOW()
       FROM (
         SELECT gri.purchase_order_item_id AS id,
                COALESCE(SUM(gri.qty), 0) AS total_received
           FROM goods_receipt_item gri
          WHERE gri.purchase_order_item_id IS NOT NULL
          GROUP BY gri.purchase_order_item_id
       ) AS sub
       WHERE poi.id = sub.id
         AND poi.purchase_order_id = $1`,
      [purchase_order_id]
    );

    const summaryRes = await pool.query(
      `SELECT
         COALESCE(SUM(qty_ordered), 0) AS total_ordered,
         COALESCE(SUM(COALESCE(qty_received, 0)), 0) AS total_received,
         BOOL_OR(COALESCE(qty_received, 0) > qty_ordered) AS has_over,
         BOOL_OR(COALESCE(qty_received, 0) < qty_ordered) AS has_under
       FROM purchase_order_item
       WHERE purchase_order_id = $1`,
      [purchase_order_id]
    );

    if (!Array.isArray(summaryRes.rows) || summaryRes.rows.length === 0) {
      return NextResponse.json(
        { success: false, message: "Purchase order tidak ditemukan atau tidak memiliki item" },
        { status: 404 }
      );
    }

    const row = summaryRes.rows[0] as any;
    const totalOrdered = Number(row.total_ordered || 0);
    const totalReceived = Number(row.total_received || 0);
    const hasOver = Boolean(row.has_over);
    const hasUnder = Boolean(row.has_under);

    let newStatus: string | null = null;
    if (totalOrdered > 0) {
      // Jika ada item yang lebih dan ada item yang kurang dari yang dipesan,
      // status harus partial_received terlepas dari total keseluruhan.
      if (hasOver && hasUnder) {
        newStatus = "partial_received";
      } else if (totalReceived >= totalOrdered) {
        newStatus = "received";
      } else if (totalReceived > 0 && totalReceived < totalOrdered) {
        newStatus = "partial_received";
      }
    }

    if (!newStatus) {
      return NextResponse.json({ success: true, data: null });
    }

    const updateRes = await pool.query(
      `UPDATE purchase_order
         SET status = $2,
             updated_at = NOW()
       WHERE id = $1
       RETURNING id, status, updated_at`,
      [purchase_order_id, newStatus]
    );

    if (!Array.isArray(updateRes.rows) || updateRes.rows.length === 0) {
      return NextResponse.json(
        { success: false, message: "Gagal memperbarui status purchase order" },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true, data: updateRes.rows[0] });
  } catch (err: any) {
    console.error("[warehouse/order-supplier-list][POST] Gagal memperbarui status PO:", err);
    return NextResponse.json(
      {
        success: false,
        message: "Gagal memperbarui status purchase order",
        error: err?.message || String(err),
      },
      { status: 500 }
    );
  }
}

