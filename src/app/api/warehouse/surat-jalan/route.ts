import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";

interface SaveSuratJalanPayload {
  warehouseSaleId: string;
  orderNumber: string; // sudah dipaksa prefix 'S' dari frontend helper
  pdfData: string; // data URL atau base64
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as SaveSuratJalanPayload;
    const { warehouseSaleId, orderNumber, pdfData } = body;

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

    // Hapus semua folder bulan lain selain bulan sekarang
    const entries = fs.readdirSync(baseDir, { withFileTypes: true });
    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      const dirName = entry.name;
      if (dirName !== ym) {
        const dirPath = path.join(baseDir, dirName);
        try {
          fs.rmSync(dirPath, { recursive: true, force: true });
        } catch (e) {
          console.error("Gagal menghapus folder surat jalan lama:", dirPath, e);
        }
      }
    }

    // Pastikan folder bulan sekarang ada
    if (!fs.existsSync(currentMonthDir)) {
      fs.mkdirSync(currentMonthDir, { recursive: true });
    }

    // Nama file mengikuti helper di frontend: "Surat Jalan <NoTransaksi>.pdf"
    let safeNoTransaksi = orderNumber.toString().trim();
    if (!safeNoTransaksi) {
      safeNoTransaksi = warehouseSaleId;
    }
    safeNoTransaksi = safeNoTransaksi.replace(/[\\/:*?"<>|]/g, "-");

    const fileName = `Surat Jalan ${safeNoTransaksi}.pdf`;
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
      },
    });
  } catch (error: any) {
    console.error("[surat-jalan][POST] Error:", error);
    return NextResponse.json(
      {
        success: false,
        message: "Gagal menyimpan Surat Jalan",
        error: error?.message || String(error),
      },
      { status: 500 }
    );
  }
}
