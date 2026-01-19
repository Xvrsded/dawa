import { NextResponse } from "next/server";
import { promises as fs } from "fs";
import path from "path";
import { put } from "@vercel/blob";
import sharp from "sharp";

export const runtime = "nodejs";

function parseDataUrl(dataUrl: string) {
  const match = dataUrl.match(/^data:(.*?);base64,(.*)$/);
  if (!match) return null;
  const mime = match[1];
  const b64 = match[2];
  const buf = Buffer.from(b64, "base64");
  return { mime, buffer: buf };
}

function getExtensionFromMime(mime: string): string {
  const mimeMap: Record<string, string> = {
    "image/png": "png",
    "image/jpeg": "jpg",
    "image/jpg": "jpg",
    "image/webp": "webp",
    "image/gif": "gif",
    "application/pdf": "pdf",
    "application/msword": "doc",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document":
      "docx",
  };
  return mimeMap[mime] || "bin";
}

export async function POST(req: Request) {
  try {
    const { dataUrl, filename, context, cashType, outletName, itemName } = await req.json();
    if (!dataUrl)
      return NextResponse.json(
        { success: false, error: "dataUrl is required" },
        { status: 400 }
      );

    const parsed = parseDataUrl(dataUrl);
    if (!parsed)
      return NextResponse.json(
        { success: false, error: "Invalid data URL" },
        { status: 400 }
      );

    const { mime, buffer } = parsed;
    const isImage = mime.startsWith("image/");

    let workBuffer: Buffer = buffer;
    let finalMime = mime;
    let finalExt = getExtensionFromMime(mime);
    const maxBytes = 1_000_000; // ~1 MB

    // Only process images with sharp
    if (isImage) {
      try {
        let quality = 82;
        const baseImage = sharp(buffer)
          .rotate()
          .resize({ width: 1280, withoutEnlargement: true });

        workBuffer = await baseImage.webp({ quality }).toBuffer();
        while (workBuffer.length > maxBytes && quality > 50) {
          quality -= 10;
          workBuffer = await sharp(buffer)
            .rotate()
            .resize({ width: 1280, withoutEnlargement: true })
            .webp({ quality })
            .toBuffer();
        }

        finalMime = "image/webp";
        finalExt = "webp";
      } catch (err) {
        // If sharp fails, fallback ke buffer asli (tanpa jaminan < 1MB)
        console.warn("Sharp processing failed, using original image:", err);
        workBuffer = buffer;
      }
    } else {
      // Non-image (pdf, doc, dll): enforce max size 1MB
      if (workBuffer.length > maxBytes) {
        return NextResponse.json(
          {
            success: false,
            error:
              "Ukuran file terlalu besar. Maksimal 1MB untuk lampiran non-gambar (PDF/dokumen).",
          },
          { status: 400 }
        );
      }
    }

    const now = new Date();
    const dd = String(now.getDate()).padStart(2, "0");
    const mm = String(now.getMonth() + 1).padStart(2, "0");
    const yyyy = now.getFullYear();
    const monthKey = `${yyyy}-${mm}`;
    const dayKey = `${yyyy}-${mm}-${dd}`;

    let safeName = (
      filename?.replace(/[^a-zA-Z0-9-_\.]/g, "") ||
      `file-${Date.now()}.${finalExt}`
    ).toLowerCase();
    let folder = isImage ? "images" : "files";

    // Khusus konteks cash-ledger: simpan ke uploads/kas/kas masuk|kas keluar/YYYY-MM/YYYY-MM-DD
    if (context === "cash-ledger") {
      // Simpan di dalam folder default yang sudah ada: "kas masuk" dan "kas keluar"
      const typeKey = cashType === "out" ? "kas keluar" : "kas masuk";
      const safeOutlet = (outletName || "Outlet")
        .replace(/[^a-zA-Z0-9-_ ]/g, "")
        .replace(/\s+/g, "-");
      const kasTypeLabel = cashType === "out" ? "out" : "in";
      
      // Fix: Include original filename and timestamp to prevent overwriting and identifying files
      const sanitizedOriginalName = (filename || "file")
        .substring(0, 50) // Limit length
        .replace(/[^a-zA-Z0-9-_]/g, "-");
      const timestamp = Date.now();
      
      const baseName = `${safeOutlet}_${kasTypeLabel}_${dd}-${mm}-${yyyy}_${sanitizedOriginalName}_${timestamp}.${finalExt}`;
      safeName = baseName;
      folder = path.join("uploads", "kas", typeKey, monthKey, dayKey);
    } else if (context === "warehouse-complaint") {
      const safeOutlet = (outletName || "Outlet")
        .replace(/[^a-zA-Z0-9-_ ]/g, "")
        .replace(/\s+/g, "-");
      const safeItem = (itemName || "Item")
        .replace(/[^a-zA-Z0-9-_ ]/g, "")
        .replace(/\s+/g, "-");
      const baseName = `${safeItem}_${safeOutlet}_${dd}-${mm}-${yyyy}.${finalExt}`;
      safeName = baseName;
      const complaintFolderName = `${safeOutlet}_Complaint_${dayKey}`;
      // Struktur: uploads/complaint/YYYY-MM/YYYY-MM-DD/Outlet-Complaint-YYYY-MM-DD/
      folder = path.join("uploads", "complaint", monthKey, dayKey, complaintFolderName);
    }

    const isProd = !!process.env.VERCEL;
    if (isProd) {
      const uploaded = await put(`${folder}/${safeName}`, workBuffer as any, {
        access: "public",
        addRandomSuffix: true,
        contentType: finalMime,
        token: process.env.BLOB_READ_WRITE_TOKEN || "",
      } as any);
      return NextResponse.json({ success: true, path: uploaded.url });
    } else {
      const publicDir = path.join(process.cwd(), "public", folder);
      await fs.mkdir(publicDir, { recursive: true });
      const fullPath = path.join(publicDir, safeName);
      await fs.writeFile(fullPath, workBuffer);
      const publicPath = `/${folder}/${safeName}`;
      return NextResponse.json({ success: true, path: publicPath });
    }
  } catch (err: any) {
    const message = err?.message || String(err);
    console.error("Upload file error:", message);
    return NextResponse.json(
      { success: false, error: `Failed to upload file: ${message}` },
      { status: 500 }
    );
  }
}
