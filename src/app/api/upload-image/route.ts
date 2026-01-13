import { NextResponse } from 'next/server';
import { promises as fs } from 'fs';
import path from 'path';
import sharp from 'sharp';

export const runtime = 'nodejs';

function parseDataUrl(dataUrl: string) {
  const match = dataUrl.match(/^data:(.*?);base64,(.*)$/);
  if (!match) return null;
  const mime = match[1];
  const b64 = match[2];
  const buf = Buffer.from(b64, 'base64');
  return { mime, buffer: buf };
}

export async function POST(req: Request) {
  try {
    const { dataUrl, filename } = await req.json();
    if (!dataUrl) return NextResponse.json({ success: false, error: 'dataUrl is required' }, { status: 400 });

    const parsed = parseDataUrl(dataUrl);
    if (!parsed) return NextResponse.json({ success: false, error: 'Invalid data URL' }, { status: 400 });

    // Kompres / resize agar ukuran file lebih kecil
    let workBuffer: Buffer = parsed.buffer as unknown as Buffer;
    try {
      workBuffer = await sharp(parsed.buffer as unknown as Buffer)
        .rotate()
        .resize({ width: 1280, withoutEnlargement: true })
        .webp({ quality: 82 })
        .toBuffer();
    } catch {}

    const ext = 'webp';
    const safeName = (
      filename?.replace(/[^a-zA-Z0-9-_\.]/g, '') || `promo-${Date.now()}.${ext}`
    ).toLowerCase();

    // Selalu simpan ke folder public/uploads di aplikasi
    const publicDir = path.join(process.cwd(), 'public', 'uploads');
    await fs.mkdir(publicDir, { recursive: true });
    const fullPath = path.join(publicDir, safeName);
    await fs.writeFile(fullPath, workBuffer);
    const publicPath = `/uploads/${safeName}`;
    return NextResponse.json({ success: true, path: publicPath });
  } catch (err: any) {
    const message = err?.message || String(err);
    console.error('Upload image error:', message);
    return NextResponse.json({ success: false, error: `Failed to upload image: ${message}` }, { status: 500 });
  }
}
