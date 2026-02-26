// Image converter utilities for thermal printer
// Convert PNG images to bitmap format for ESC/POS printing

import { Jimp } from 'jimp';
import path from 'path';
import { convertImageToBitmap, createRasterImageCommand } from "./bluetoothUtils";

// Simple in-memory caches to avoid reprocessing logo/QR images on every print
const pngBitmapCache: Record<string, Promise<Uint8Array> | undefined> = {};
const qrBitmapCache: Record<string, Promise<Uint8Array> | undefined> = {};

// Convert PNG to bitmap for thermal printer with improved quality
export const convertPngToBitmap = async (imagePath: string, options?: { width?: number }): Promise<Uint8Array> => {
  try {
    // Return cached bitmap command if available for this imagePath
    if (pngBitmapCache[imagePath]) {
      return await pngBitmapCache[imagePath];
    }

    // Lazily create and cache the processing promise so concurrent callers
    // share the same work instead of duplicating heavy Jimp operations.
    const processingPromise = (async () => {
      // Load image with Jimp - handle both browser and server paths
      let image;
      const isBrowser = typeof window !== 'undefined';

      if (isBrowser) {
        // Di browser: gunakan URL HTTP ke folder public Next.js (/images/..)
        const url = imagePath.startsWith('/') ? imagePath : `/${imagePath}`;
        image = await Jimp.read(url);
      } else {
        // Di server: gunakan path filesystem ke folder public
        if (imagePath.startsWith('/')) {
          const cleanPath = imagePath.replace(/^\/+/, ''); // "images/dawa-logo-1.png"
          const absolutePath = path.join(process.cwd(), 'public', cleanPath);
          image = await Jimp.read(absolutePath);
        } else {
          image = await Jimp.read(imagePath);
        }
      }

      // Bersihkan border transparan/benar-benar kosong di sekeliling logo
      // (termasuk bawah) supaya tinggi bitmap sesuai konten gambar aslinya.
      try {
        image.autocrop();
      } catch { }

      const targetW = options?.width || 360;
      let targetH = 360;
      if (options?.width && image.bitmap?.width && image.bitmap?.height) {
        // Hitung proporsi tinggi secara manual jika lebar diubah (mencegah error dari parameter AUTO / -1)
        targetH = Math.round((image.bitmap.height / image.bitmap.width) * targetW);
      }
      image.resize({ w: targetW, h: targetH });

      // Konversi ke grayscale untuk kestabilan
      image.greyscale();

      // Ambil data RGBA mentah dari Jimp dan ubah ke bitmap 1-bit
      const { data, width, height } = image.bitmap as any;
      // Threshold sedikit dinaikkan agar area abu-abu tipis tidak semua menjadi hitam,
      // sehingga data bitmap lebih ringan dan mengurangi risiko buffer penuh.
      const bitmapData = convertImageToBitmap(data, width, height, 140);

      // Bangun perintah raster image ESC/POS menggunakan utilitas bersama
      const imageCommand = createRasterImageCommand(width, height, bitmapData, "8");
      return imageCommand;
    })();

    pngBitmapCache[imagePath] = processingPromise;
    return await processingPromise;
  } catch (error) {
    throw error;
  }
};

// Convert QR code data URL to bitmap with improved quality
export const convertQrToBitmap = async (qrDataUrl: string): Promise<Uint8Array> => {
  try {
    // Return cached bitmap command if we have already processed this QR content
    if (qrBitmapCache[qrDataUrl]) {
      return await qrBitmapCache[qrDataUrl];
    }

    const processingPromise = (async () => {
      // Extract base64 data from data URL
      const base64Data = qrDataUrl.split(',')[1];
      const buffer = Buffer.from(base64Data, 'base64');

      // Load with Jimp
      const image = await Jimp.read(buffer);

      // Resize QR code to ukuran yang cukup besar agar mudah discan
      const qrSize = 200;
      image.resize({ w: qrSize, h: qrSize });

      // Konversi ke grayscale dan sedikit tingkatkan kontras
      image.greyscale();
      image.contrast(0.2);

      // Ambil data RGBA mentah dan ubah ke bitmap 1-bit yang dioptimalkan untuk QR
      const { data, width, height } = image.bitmap as any;
      const bitmapData = convertImageToBitmap(data, width, height, 120);

      // Bangun perintah raster image ESC/POS untuk QR
      const imageCommand = createRasterImageCommand(width, height, bitmapData, "8");
      return imageCommand;
    })();

    qrBitmapCache[qrDataUrl] = processingPromise;
    return await processingPromise;
  } catch (error) {
    throw error;
  }
};

// createEscPosImageCommand sudah tidak digunakan karena digantikan oleh
// createRasterImageCommand dari bluetoothUtils untuk konsistensi format.

// Create simple ASCII art logo (fallback)
export const createAsciiLogo = (): Uint8Array => {
  const logo = `
================================
         DAWA STORE          
    Telp: 0812-3456-7890    
================================
  `;

  const encoder = new TextEncoder();
  return encoder.encode(logo);
};

// Create simple text-based QR placeholder
export const createQrPlaceholder = (): Uint8Array => {
  const qrPlaceholder = `
+---------------------------+
| QR CODE PLACEHOLDER      |
| Scan untuk detail        |
| transaksi                |
+---------------------------+
  `;

  const encoder = new TextEncoder();
  return encoder.encode(qrPlaceholder);
};
