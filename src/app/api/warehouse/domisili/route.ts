import { NextRequest, NextResponse } from "next/server";
import { getPool } from "@/lib/database";
import { readAuthFromRequestPerUserAsync } from "@/lib/auth";
import fs from "fs";
import path from "path";

interface SetDomisiliPayload {
  outletId: string;
  domisiliName: string;
  domisiliType: "Kota" | "Kabupaten";
}

export async function GET() {
  try {
    const filePath = path.join(
      process.cwd(),
      "src",
      "app",
      "data",
      "domisili.json"
    );

    const raw = await fs.promises.readFile(filePath, "utf8");
    const data = JSON.parse(raw);

    if (!Array.isArray(data)) {
      throw new Error("Invalid domisili.json format");
    }

    return NextResponse.json({ success: true, data });
  } catch (error: any) {
    console.error("[domisili][GET] Error:", error);
    return NextResponse.json(
      {
        success: false,
        message: "Gagal mengambil daftar domisili",
        error: error?.message || String(error),
      },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const { user, error } = await readAuthFromRequestPerUserAsync(req as any);
    if (error || !user) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }

    const body = (await req.json().catch(() => ({}))) as Partial<SetDomisiliPayload>;
    const outletId = body.outletId?.trim();
    const domisiliName = body.domisiliName?.trim();
    const domisiliType = body.domisiliType;

    if (!outletId || !domisiliName || !domisiliType) {
      return NextResponse.json(
        {
          success: false,
          message:
            "outletId, domisiliName, dan domisiliType (Kota/Kabupaten) wajib diisi",
        },
        { status: 400 }
      );
    }

    if (domisiliType !== "Kota" && domisiliType !== "Kabupaten") {
      return NextResponse.json(
        { success: false, message: "domisiliType harus 'Kota' atau 'Kabupaten'" },
        { status: 400 }
      );
    }

    const pool = getPool();

    await pool.query("BEGIN");
    try {
      // Lock baris setting outlet ini, kalau ada
      const existingRes = await pool.query(
        `SELECT domisili_name, domisili_type
         FROM delivery_note_setting
         WHERE outlet_id = $1
           AND COALESCE(archived, FALSE) = FALSE
         FOR UPDATE`,
        [outletId]
      );

      if (existingRes.rows.length > 0) {
        const row = existingRes.rows[0];
        if (row.domisili_name || row.domisili_type) {
          await pool.query("ROLLBACK");
          return NextResponse.json(
            {
              success: false,
              message: "Domisili untuk outlet ini sudah ditentukan dan tidak bisa diubah.",
            },
            { status: 400 }
          );
        }

        await pool.query(
          `UPDATE delivery_note_setting
           SET domisili_name = $2,
               domisili_type = $3,
               updated_at = NOW()
           WHERE outlet_id = $1
             AND COALESCE(archived, FALSE) = FALSE`,
          [outletId, domisiliName, domisiliType]
        );
      } else {
        // Kalau belum ada setting apa pun untuk outlet ini, buat baru
        await pool.query(
          `INSERT INTO delivery_note_setting (
             outlet_id,
             header_background_color,
             header_text_color,
             domisili_name,
             domisili_type,
             created_at,
             updated_at,
             archived
           ) VALUES ($1, '#FFFFFF', '#000000', $2, $3, NOW(), NOW(), FALSE)`,
          [outletId, domisiliName, domisiliType]
        );
      }

      await pool.query("COMMIT");

      return NextResponse.json({ success: true });
    } catch (err) {
      await pool.query("ROLLBACK");
      throw err;
    }
  } catch (error: any) {
    console.error("[domisili][POST] Error:", error);
    return NextResponse.json(
      {
        success: false,
        message: "Gagal menyimpan domisili outlet",
        error: error?.message || String(error),
      },
      { status: 500 }
    );
  }
}

