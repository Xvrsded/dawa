import { NextRequest, NextResponse } from "next/server";
import { getPool } from "@/lib/database";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => null)) as
      | { id?: string }
      | null;

    if (!body || !body.id) {
      return NextResponse.json(
        {
          success: false,
          message: "ID barang wajib diisi",
        },
        { status: 400 }
      );
    }

    const pool = getPool();

    // Gunakan transaksi supaya aman
    const client = await pool.connect();
    try {
      await client.query("BEGIN");

      // 1) Coba hard delete langsung. Jika item belum dipakai di mana pun, ini akan berhasil.
      const hardDel = await client.query(
        `DELETE FROM item WHERE id = $1 RETURNING id, name, sku`,
        [body.id]
      );

      const affected = hardDel.rowCount ?? 0;
      if (affected > 0) {
        await client.query("COMMIT");
        return NextResponse.json({
          success: true,
          data: { ...hardDel.rows[0], hard_deleted: true },
        });
      }

      // Jika tidak ada row yang terhapus, anggap item tidak ditemukan
      await client.query("ROLLBACK");
      return NextResponse.json(
        {
          success: false,
          message: "Barang tidak ditemukan",
        },
        { status: 404 }
      );
    } catch (err: any) {
      // Jika gagal karena foreign key (item sudah dipakai di transaksi), fallback ke soft delete
      if (err && err.code === "23503") {
        try {
          await client.query("ROLLBACK");
        } catch {}

        // Pastikan kolom is_deleted ada
        try {
          await pool.query(
            `ALTER TABLE item ADD COLUMN IF NOT EXISTS is_deleted BOOLEAN DEFAULT FALSE`
          );
        } catch {}

        const softRes = await pool.query(
          `UPDATE item
             SET is_deleted = TRUE,
                 updated_at = NOW()
           WHERE id = $1
           RETURNING id, name, sku, is_deleted, updated_at`,
          [body.id]
        );

        if (softRes.rowCount === 0) {
          return NextResponse.json(
            {
              success: false,
              message: "Barang tidak ditemukan",
            },
            { status: 404 }
          );
        }

        return NextResponse.json({
          success: true,
          data: { ...softRes.rows[0], hard_deleted: false },
        });
      }

      // Error lain: balas 500
      console.error("Error hard deleting item:", err);
      try {
        await client.query("ROLLBACK");
      } catch {}
      throw err;
    } finally {
      client.release();
    }
  } catch (e: any) {
    console.error("Error soft deleting warehouse item:", e);
    return NextResponse.json(
      {
        success: false,
        message: e?.message || "Internal error",
      },
      { status: 500 }
    );
  }
}

