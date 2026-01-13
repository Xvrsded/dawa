import { NextResponse } from "next/server";
import { getPool } from "@/lib/database";

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const {
      item_id,
      type,
      qty,
      note,
    }: {
      item_id?: number | string;
      type?: "in" | "out";
      qty?: number | string;
      note?: string;
    } = body || {};

    if (!item_id) {
      return NextResponse.json(
        { success: false, message: "item_id wajib diisi" },
        { status: 400 }
      );
    }

    if (type !== "in" && type !== "out") {
      return NextResponse.json(
        { success: false, message: "type harus 'in' atau 'out'" },
        { status: 400 }
      );
    }

    const numericQty = qty !== undefined && qty !== null ? Number(qty) || 0 : 0;
    if (!numericQty || numericQty <= 0) {
      return NextResponse.json(
        { success: false, message: "Qty harus lebih dari 0" },
        { status: 400 }
      );
    }

    const pool = getPool();
    const id = Number(item_id);
    if (!id) {
      return NextResponse.json(
        { success: false, message: "item_id tidak valid" },
        { status: 400 }
      );
    }

    const signedQty = type === "in" ? numericQty : -numericQty;

    const existing = await pool.query(
      `SELECT id, qty FROM stock WHERE item_id = $1 AND warehouse_id IS NULL AND outlet_id IS NULL LIMIT 1`,
      [id]
    );

    if (existing.rowCount === 0) {
      if (signedQty < 0) {
        return NextResponse.json(
          {
            success: false,
            message: "Stok tidak mencukupi untuk pengeluaran",
          },
          { status: 400 }
        );
      }

      await pool.query(
        `INSERT INTO stock (item_id, qty, created_at, updated_at) VALUES ($1, $2, NOW(), NOW())`,
        [id, signedQty]
      );
    } else {
      const currentQty = Number(existing.rows[0].qty) || 0;
      const newQty = currentQty + signedQty;
      if (newQty < 0) {
        return NextResponse.json(
          {
            success: false,
            message: "Stok tidak mencukupi untuk pengeluaran",
          },
          { status: 400 }
        );
      }

      await pool.query(
        `UPDATE stock SET qty = $1, updated_at = NOW() WHERE id = $2`,
        [newQty, existing.rows[0].id]
      );
    }

    // Catatan saat ini hanya diabaikan atau bisa dipakai nanti jika tabel riwayat sudah siap

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error("Error adjusting stock:", error);
    return NextResponse.json(
      {
        success: false,
        message: "Gagal mengubah stok barang gudang",
        error: error.message,
      },
      { status: 500 }
    );
  }
}
