import { NextRequest, NextResponse } from "next/server";
import { getPool } from "@/lib/database";   

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const { units } = (body || {}) as {
      units?: Array<{ id?: string | null; name?: string | null; code?: string | null }>;
    };

    if (!Array.isArray(units)) {
      return NextResponse.json(
        { success: false, message: "Payload units wajib berupa array" },
        { status: 400 }
      );
    }

    const normalizedIncoming = units
      .map((u) => {
        const rawName = (u.name ?? "").toString().trim();
        if (!rawName) return null;

        const rawCode = (u.code ?? rawName).toString().trim();

        return {
          id: u.id ? u.id.toString() : null,
          name: rawName,
          code: rawCode,
          key: rawName.toLowerCase(),
        };
      })
      .filter(
        (u): u is { id: string | null; name: string; code: string; key: string } =>
          !!u
      );

    if (normalizedIncoming.length === 0) {
      return NextResponse.json(
        { success: false, message: "Tidak ada unit valid untuk disimpan" },
        { status: 400 }
      );
    }

    const pool = getPool();
    await pool.query("BEGIN");

    try {
      const existingRes = await pool.query(
        `SELECT id, name, code FROM unit ORDER BY created_at ASC`
      );
      const existingUnits: Array<{ id: string; name: string; code: string | null }> =
        existingRes.rows || [];

      const existingById = new Map<
        string,
        { id: string; name: string; code: string | null }
      >();
      const existingByKey = new Map<
        string,
        { id: string; name: string; code: string | null }
      >();
      for (const u of existingUnits) {
        existingById.set(String(u.id), u);
        existingByKey.set((u.name || "").toString().trim().toLowerCase(), u);
      }

      const keptIds = new Set<string>();

      // Upsert berdasarkan daftar baru
      for (const u of normalizedIncoming) {
        let targetId: string | null = null;

        if (u.id && existingById.has(u.id)) {
          targetId = u.id;
        } else if (existingByKey.has(u.key)) {
          targetId = existingByKey.get(u.key)!.id;
        }

        if (targetId) {
          await pool.query(
            `UPDATE unit SET name = $1, code = $2, updated_at = NOW() WHERE id = $3`,
            [u.name, u.code, targetId]
          );
          keptIds.add(targetId);
        } else {
          const ins = await pool.query(
            `INSERT INTO unit (code, name, description, created_at, updated_at)
             VALUES ($1, $2, NULL, NOW(), NOW())
             RETURNING id`,
            [u.code, u.name]
          );
          const newId = String(ins.rows[0].id);
          keptIds.add(newId);
        }
      }

      // Coba hapus unit yang tidak lagi ada di daftar, tapi hanya jika tidak dipakai di item.
      for (const existing of existingUnits) {
        const id = String(existing.id);
        if (keptIds.has(id)) continue;

        const usageRes = await pool.query(
          `SELECT 1 FROM item WHERE unit_id = $1 LIMIT 1`,
          [id]
        );

        if (usageRes.rowCount === 0) {
          await pool.query(`DELETE FROM unit WHERE id = $1`, [id]);
        }
        // Jika masih dipakai, biarkan; tetap menjadi unit valid untuk item lama.
      }

      await pool.query("COMMIT");

      return NextResponse.json({ success: true });
    } catch (innerErr: any) {
      try {
        await pool.query("ROLLBACK");
      } catch {}
      console.error("Error updating units via /api/warehouse/update-unit:", innerErr);
      return NextResponse.json(
        {
          success: false,
          message: "Gagal menyimpan daftar satuan",
          error: innerErr?.message || String(innerErr),
        },
        { status: 500 }
      );
    }
  } catch (error: any) {
    console.error("Error in update-unit POST:", error);
    return NextResponse.json(
      {
        success: false,
        message: "Gagal menyimpan daftar satuan",
        error: error?.message || String(error),
      },
      { status: 500 }
    );
  }
}

