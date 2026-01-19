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

    // Coba hard delete dulu. Jika belum terpakai di transaksi mana pun, akan berhasil.
    const client = await pool.connect();
    try {
      await client.query("BEGIN");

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

      await client.query("ROLLBACK");
      return NextResponse.json(
        {
          success: false,
          message: "Barang tidak ditemukan",
        },
        { status: 404 }
      );
    } catch (err: any) {
      // Jika gagal karena foreign key (item sudah dipakai di transaksi), fallback ke soft delete via kolom archived
      if (err && err.code === "23503") {
        try {
          await client.query("ROLLBACK");
        } catch {}

        const softRes = await pool.query(
          `UPDATE item
             SET archived = TRUE,
                 updated_at = NOW()
           WHERE id = $1
             AND COALESCE(archived, FALSE) = FALSE
           RETURNING id, name, sku, archived, updated_at`,
          [body.id]
        );

        if (softRes.rowCount === 0) {
          return NextResponse.json(
            {
              success: false,
              message: "Barang tidak ditemukan atau sudah diarsipkan",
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
      console.error("Error deleting item:", err);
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

