import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import { getPool } from "@/lib/database";
import { readAuthFromRequestPerUserAsync } from "@/lib/auth";

interface SaveSuratJalanPayload {
  warehouseSaleId: string;
  orderNumber: string; // sudah dipaksa prefix 'S' dari frontend helper
  pdfData: string; // data URL atau base64
  pdfType?: "surat_jalan" | "invoice"; // Jenis PDF
}

export async function GET(req: NextRequest) {
  try {
    const { user, error } = await readAuthFromRequestPerUserAsync(req as any);
    if (error || !user) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }

    const pool = getPool();
    const result = await pool.query(
      `SELECT
         o.id,
         o.name,
         o.code,
         o.address AS domicile,
         COALESCE(dns.header_background_color, '#FFFFFF') AS header_background_color,
         COALESCE(dns.header_text_color, '#000000') AS header_text_color,
         dns.domisili_name,
         dns.domisili_type
       FROM outlet o
       LEFT JOIN delivery_note_setting dns
              ON dns.outlet_id = o.id
             AND COALESCE(dns.archived, FALSE) = FALSE
       WHERE COALESCE(o.archived, FALSE) = FALSE
       ORDER BY o.name ASC`
    );

    return NextResponse.json({ success: true, data: result.rows });
  } catch (error: any) {
    console.error("[surat-jalan][GET] Error:", error);
    return NextResponse.json(
      {
        success: false,
        message: "Gagal mengambil pengaturan Surat Jalan",
        error: error?.message || String(error),
      },
      { status: 500 }
    );
  }
}

interface DeliveryNoteSettingInput {
  outletId: string;
  headerBackgroundColor: string;
  headerTextColor: string;
}

interface SaveDeliveryNoteSettingsPayload {
  settings: DeliveryNoteSettingInput[];
}

export async function PUT(req: NextRequest) {
  try {
    const { user, error } = await readAuthFromRequestPerUserAsync(req as any);
    if (error || !user) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }

    const body = (await req.json().catch(() => ({}))) as SaveDeliveryNoteSettingsPayload;
    const { settings } = body || ({} as SaveDeliveryNoteSettingsPayload);

    if (!Array.isArray(settings) || settings.length === 0) {
      return NextResponse.json(
        { success: false, message: "Tidak ada data pengaturan yang dikirim" },
        { status: 400 }
      );
    }

    const pool = getPool();

    await pool.query("BEGIN");

    for (const s of settings) {
      if (!s.outletId) {
        continue;
      }

      const bg = (s.headerBackgroundColor || "#FFFFFF").trim();
      const fg = (s.headerTextColor || "#000000").trim();

      await pool.query(
        `INSERT INTO delivery_note_setting (
           outlet_id,
           header_background_color,
           header_text_color,
           created_at,
           updated_at,
           archived
         ) VALUES ($1, $2, $3, NOW(), NOW(), FALSE)
         ON CONFLICT (outlet_id)
         DO UPDATE SET
           header_background_color = EXCLUDED.header_background_color,
           header_text_color = EXCLUDED.header_text_color,
           updated_at = NOW(),
           archived = FALSE`,
        [s.outletId, bg, fg]
      );
    }

    await pool.query("COMMIT");

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error("[surat-jalan][PUT] Error:", error);
    try {
      const pool = getPool();
      await pool.query("ROLLBACK");
    } catch (e) {
      console.error("[surat-jalan][PUT] Rollback error:", e);
    }

    return NextResponse.json(
      {
        success: false,
        message: "Gagal menyimpan pengaturan Surat Jalan",
        error: error?.message || String(error),
      },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as SaveSuratJalanPayload;
    const { warehouseSaleId, orderNumber, pdfData, pdfType } = body;

    if (!warehouseSaleId || !orderNumber || !pdfData) {
      return NextResponse.json(
        { success: false, message: "warehouseSaleId, orderNumber, dan pdfData wajib diisi" },
        { status: 400 }
      );
    }

    // Tentukan folder bulan berjalan: YYYY-MM
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const ym = `${year}-${month}`;

    const baseDir = path.join(process.cwd(), "public", "uploads", "surat-jalan");
    const currentMonthDir = path.join(baseDir, ym);

    // Pastikan base dir ada
    if (!fs.existsSync(baseDir)) {
      fs.mkdirSync(baseDir, { recursive: true });
    }

    // Hapus semua folder bulan lain selain bulan sekarang -- DIBATALKAN AGAR HISTORY TIDAK HILANG
    // const entries = fs.readdirSync(baseDir, { withFileTypes: true });
    // for (const entry of entries) {
    //   if (!entry.isDirectory()) continue;
    //   const dirName = entry.name;
    //   if (dirName !== ym) {
    //     const dirPath = path.join(baseDir, dirName);
    //     try {
    //       fs.rmSync(dirPath, { recursive: true, force: true });
    //     } catch (e) {
    //       console.error("Gagal menghapus folder surat jalan lama:", dirPath, e);
    //     }
    //   }
    // }

    // Pastikan folder bulan sekarang ada
    if (!fs.existsSync(currentMonthDir)) {
      fs.mkdirSync(currentMonthDir, { recursive: true });
    }

    // Tentukan nama file berdasarkan pdfType
    let safeNoTransaksi = orderNumber.toString().trim();
    if (!safeNoTransaksi) {
      safeNoTransaksi = warehouseSaleId;
    }
    safeNoTransaksi = safeNoTransaksi.replace(/[\\/:*?"<>|]/g, "-");

    // Gunakan underscore untuk konsistensi dengan frontend
    let fileName: string;
    if (pdfType === "invoice") {
      fileName = `Invoice_${safeNoTransaksi}.pdf`;
    } else {
      // Default ke surat_jalan jika tidak ada pdfType
      fileName = `Surat_Jalan_${safeNoTransaksi}.pdf`;
    }

    const filePath = path.join(currentMonthDir, fileName);

    // Decode pdfData: bisa data URL atau base64 mentah
    let base64Data = pdfData.trim();
    const dataUrlPrefix = "data:application/pdf;base64,";
    if (base64Data.startsWith(dataUrlPrefix)) {
      base64Data = base64Data.slice(dataUrlPrefix.length);
    } else if (base64Data.startsWith("data:")) {
      // Generic data URL lainnya
      const commaIndex = base64Data.indexOf(",");
      if (commaIndex !== -1) {
        base64Data = base64Data.slice(commaIndex + 1);
      }
    }

    const buffer = Buffer.from(base64Data, "base64");
    fs.writeFileSync(filePath, buffer);

    const publicUrl = `/uploads/surat-jalan/${ym}/${encodeURIComponent(fileName)}`;

    return NextResponse.json({
      success: true,
      data: {
        url: publicUrl,
        pdfType: pdfType || "surat_jalan",
      },
    });
  } catch (error: any) {
    console.error("[surat-jalan][POST] Error:", error);
    return NextResponse.json(
      {
        success: false,
        message: "Gagal menyimpan PDF",
        error: error?.message || String(error),
      },
      { status: 500 }
    );
  }
}
