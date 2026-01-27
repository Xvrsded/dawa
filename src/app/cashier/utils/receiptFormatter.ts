// Enhanced receipt formatter with logo and QR code
// Format receipt data for thermal printer with complete information

import QRCode from "qrcode";
import {
  convertQrToBitmap,
  createAsciiLogo,
  createQrPlaceholder,
  convertPngToBitmap,
} from "./imageConverter";
import { loadPrinterSettings } from "./printerUtilsUpdated";
import {
  ESC_POS_COMMANDS,
  combineUint8Arrays,
  stringToUint8Array,
  createQRCodeCommand,
} from "./bluetoothUtils";

export interface EnhancedReceiptData {
  transactionId: string;
  orderNumber?: string;
  date: string;
  kasir: string;
  buyerName?: string;
  buyerWhatsapp?: string;
  items: Array<{
    name: string;
    qty: number;
    price: number;
    notes?: string;
    // Order and item type for grouping
    order_type?: string;
    item_type?: string;
    // Price fields
    normal_unit_price?: number;
    promo_unit_price?: number;
    unitDiscount?: number;
    // Line total for accurate promo price calculation
    line_total?: number;
    // Legacy promo metadata (diisi dari POS untuk thermal printer)
    isPromo?: boolean;
    normalPrice?: number;
    promoUnitPrice?: number;
    promoDiscountPerUnit?: number;
  }>;
  subtotal: number;
  total: number;
  discount?: number;
  paymentMethod: string;
  cashReceived?: number;
  change?: number;
  notes?: string;
  outletName?: string;
  outletAddress?: string;
  outletPhone?: string;
}

// Format enhanced receipt with logo and QR code
export type ReceiptPrintMode = "customer" | "cashier";

export const formatEnhancedReceipt = async (
  data: EnhancedReceiptData,
  logoPath: string,
  mode: ReceiptPrintMode = "customer"
): Promise<Uint8Array> => {
  try {
    const parts: Uint8Array[] = [];

    const settings =
      typeof window !== "undefined" ? loadPrinterSettings() : null;
    const columns = settings?.receiptColumns || 32;

    // Default: ikuti setting printer untuk logo & QR
    let shouldPrintLogo = (settings as any)?.printLogo !== false;
    let shouldPrintQr = (settings as any)?.printQrCode !== false;

    // Mode kasir: paksa tanpa logo & tanpa QR (hanya teks)
    if (mode === "cashier") {
      shouldPrintLogo = false;
      shouldPrintQr = false;
    }

    const repeat = (ch: string, n: number) => ch.repeat(Math.max(n, 0));

    const formatLine = (label: string, value: string): string => {
      const width = columns;
      const l = label.length;
      const v = value.length;
      if (l + 1 + v >= width) {
        return `${label} ${value}`;
      }
      const spaces = width - l - v;
      return `${label}${" ".repeat(spaces)}${value}`;
    };

    // Initialize printer
    parts.push(ESC_POS_COMMANDS.INIT);

    // Besarkan judul "STRUK PEMBAYARAN" dengan double-size font
    const TITLE_SIZE_ON = new Uint8Array([0x1d, 0x21, 0x11]); // double width & height
    const TITLE_SIZE_OFF = new Uint8Array([0x1d, 0x21, 0x00]); // normal size

    // Penanda apakah header teks (STRUK PEMBAYARAN) dipakai,
    // untuk mengatur jarak vertikal sebelum alamat outlet.
    let usedTextHeader = false;

    // Header paling atas tergantung mode cetak
    if (mode === "customer") {
      // Versi pelanggan: gunakan logo jika diaktifkan; jika tidak ada logo,
      // ganti dengan judul besar "STRUK PEMBAYARAN" di tengah.
      if (shouldPrintLogo) {
        // Center the logo
        parts.push(ESC_POS_COMMANDS.CENTER);
        try {
          const effectiveLogoPath = logoPath || "/images/dawa-logo-2.png";
          const logoBitmap = await convertPngToBitmap(effectiveLogoPath);
          parts.push(logoBitmap);
        } catch (e) {
          // Jika logo gagal dimuat, fallback ke teks judul
          parts.push(ESC_POS_COMMANDS.BOLD_ON);
          parts.push(TITLE_SIZE_ON);
          parts.push(stringToUint8Array("STRUK PEMBAYARAN"));
          parts.push(TITLE_SIZE_OFF);
          parts.push(ESC_POS_COMMANDS.LF);
          parts.push(ESC_POS_COMMANDS.BOLD_OFF);
          usedTextHeader = true;
        }
      } else {
        // Logo dimatikan: gunakan judul teks saja
        parts.push(ESC_POS_COMMANDS.CENTER);
        parts.push(ESC_POS_COMMANDS.BOLD_ON);
        parts.push(TITLE_SIZE_ON);
        parts.push(stringToUint8Array("STRUK PEMBAYARAN"));
        parts.push(TITLE_SIZE_OFF);
        parts.push(ESC_POS_COMMANDS.LF);
        parts.push(ESC_POS_COMMANDS.BOLD_OFF);
        usedTextHeader = true;
      }
    } else if (mode === "cashier") {
      // Versi kasir: gunakan judul besar "STRUK PEMBAYARAN" di tengah
      parts.push(ESC_POS_COMMANDS.CENTER);
      parts.push(ESC_POS_COMMANDS.BOLD_ON);
      parts.push(TITLE_SIZE_ON);
      parts.push(stringToUint8Array("STRUK PEMBAYARAN"));
      parts.push(TITLE_SIZE_OFF);
      parts.push(ESC_POS_COMMANDS.LF);
      parts.push(ESC_POS_COMMANDS.BOLD_OFF);
      usedTextHeader = true;
    }

    // Header: outlet address & phone
    const outletAddress = data.outletAddress || "Alamat Tidak Tersedia";
    const outletPhone = data.outletPhone
      ? `Telp. : ${data.outletPhone}`
      : "Telp. : -";

    // Jarak antara header dan alamat outlet:
    // - Jika pakai teks "STRUK PEMBAYARAN": cukup 1 baris kosong.
    // - Jika pakai logo: tetap 2 baris kosong seperti sebelumnya.
    if (usedTextHeader) {
      parts.push(ESC_POS_COMMANDS.LF);
    } else {
      parts.push(ESC_POS_COMMANDS.LF);
      parts.push(ESC_POS_COMMANDS.LF);
    }

    // Alamat outlet (boleh multi-baris, tetap di tengah)
    parts.push(ESC_POS_COMMANDS.CENTER);
    const addressLines = String(outletAddress).split(/\r?\n/);
    for (const line of addressLines) {
      if (!line || line.trim().length === 0) continue;
      parts.push(stringToUint8Array(line));
      parts.push(ESC_POS_COMMANDS.LF);
    }

    // Telepon outlet (selalu di tengah, baik ada logo maupun tidak)
    parts.push(stringToUint8Array(outletPhone));
    parts.push(ESC_POS_COMMANDS.LF);

    // Timestamp tepat di bawah telepon outlet, format: dd/MM/yyyy, HH.mm.ss
    try {
      const baseDate = data.date ? new Date(data.date) : new Date();
      const dateObj = isNaN(baseDate.getTime()) ? new Date() : baseDate;
      const pad = (n: number) => (n < 10 ? `0${n}` : String(n));
      const ts = `${pad(dateObj.getDate())}/${pad(
        dateObj.getMonth() + 1
      )}/${dateObj.getFullYear()}, ${pad(dateObj.getHours())}.${pad(
        dateObj.getMinutes()
      )}.${pad(dateObj.getSeconds())}`;
      parts.push(ESC_POS_COMMANDS.CENTER);
      parts.push(stringToUint8Array(ts));
      parts.push(ESC_POS_COMMANDS.LF);
    } catch {}

    // Separator line
    parts.push(stringToUint8Array(repeat("=", columns)));
    parts.push(ESC_POS_COMMANDS.LF);

    // Transaction details block (Kasir, Pelanggan, No telp)
    parts.push(ESC_POS_COMMANDS.LEFT);
    parts.push(stringToUint8Array(`Kode: ${data.orderNumber || "-"}`));
    parts.push(ESC_POS_COMMANDS.LF);

    parts.push(stringToUint8Array(`Kasir: ${data.kasir}`));
    parts.push(ESC_POS_COMMANDS.LF);
    
    parts.push(
      stringToUint8Array(`Pelanggan: ${data.buyerName || "-"}`)
    );
    parts.push(ESC_POS_COMMANDS.LF);
    parts.push(
      stringToUint8Array(`No. telp : ${data.buyerWhatsapp || "-"}`)
    );
    parts.push(ESC_POS_COMMANDS.LF);

    // Separator line
    parts.push(stringToUint8Array(repeat("=", columns)));
    parts.push(ESC_POS_COMMANDS.LF);

    // Heading Produk
    parts.push(ESC_POS_COMMANDS.CENTER);
    parts.push(stringToUint8Array("Produk"));
    parts.push(ESC_POS_COMMANDS.LF);
    parts.push(stringToUint8Array(repeat("=", columns)));
    parts.push(ESC_POS_COMMANDS.LF);

    // Bagi items berdasarkan order_type dan item_type
    const dineInNormalItems = data.items.filter((it) => (it as any).order_type === 'DINE_IN' && (it as any).item_type === 'NORMAL');
    const dineInPromoItems = data.items.filter((it) => (it as any).order_type === 'DINE_IN' && (it as any).item_type === 'PROMO');
    const takeAwayNormalItems = data.items.filter((it) => (it as any).order_type === 'TAKE_AWAY' && (it as any).item_type === 'NORMAL');
    const takeAwayPromoItems = data.items.filter((it) => (it as any).order_type === 'TAKE_AWAY' && (it as any).item_type === 'PROMO');

    // Dine In Section
    if (dineInNormalItems.length > 0 || dineInPromoItems.length > 0) {
      parts.push(ESC_POS_COMMANDS.CENTER);
      parts.push(stringToUint8Array("DINE IN"));
      parts.push(ESC_POS_COMMANDS.LF);
      parts.push(ESC_POS_COMMANDS.LEFT);

      // Dine In Normal Items
      if (dineInNormalItems.length > 0) {
        parts.push(ESC_POS_COMMANDS.BOLD_ON);
        parts.push(stringToUint8Array("Normal:"));
        parts.push(ESC_POS_COMMANDS.BOLD_OFF);
        parts.push(ESC_POS_COMMANDS.LF);
        parts.push(ESC_POS_COMMANDS.LF);

        dineInNormalItems.forEach((item) => {
          const unitPrice = Number(
            (item as any).normal_unit_price ?? item.normalPrice ?? item.price ?? 0
          );
          const priceText = `Rp ${unitPrice.toLocaleString("id-ID")}`;
          const line1 = formatLine(item.name, priceText);
          parts.push(stringToUint8Array(line1));
          parts.push(ESC_POS_COMMANDS.LF);

          const qtyLine = `${item.qty} x ${priceText}`;
          parts.push(stringToUint8Array(qtyLine));
          parts.push(ESC_POS_COMMANDS.LF);

          if (item.notes) {
            parts.push(stringToUint8Array(`  Catatan: ${item.notes}`));
            parts.push(ESC_POS_COMMANDS.LF);
          }
        });
      }

      // Dine In Promo Items
      if (dineInPromoItems.length > 0) {
        parts.push(ESC_POS_COMMANDS.LF);
        parts.push(ESC_POS_COMMANDS.BOLD_ON);
        parts.push(stringToUint8Array("Promo:"));
        parts.push(ESC_POS_COMMANDS.BOLD_OFF);
        parts.push(ESC_POS_COMMANDS.LF);
        parts.push(ESC_POS_COMMANDS.LF);

        dineInPromoItems.forEach((item) => {
          const normalPrice = Number(
            (item as any).normal_unit_price ?? item.normalPrice ?? item.price ?? 0
          );
          
          // Gunakan line_total / qty untuk promo price
          const promoPrice = (() => {
            const qty = Number(item.qty || 1);
            const lineTotal = Number((item as any).line_total || 0);
            
            // Hanya gunakan line_total / qty
            if (lineTotal > 0 && qty > 0) {
              return lineTotal / qty;
            }
            
            // Fallback: gunakan normal price jika tidak ada line_total
            return normalPrice;
          })();

          // Tampilkan harga promo dari line_total / qty
          const promoPriceText = `Rp ${promoPrice.toLocaleString("id-ID")}`;

          const line1 = formatLine(item.name, promoPriceText);
          parts.push(stringToUint8Array(line1));
          parts.push(ESC_POS_COMMANDS.LF);

          // Baris kedua: harga promo x qty
          const qtyLine = `${item.qty} x ${promoPriceText}`;
          parts.push(stringToUint8Array(qtyLine));
          parts.push(ESC_POS_COMMANDS.LF);

          if (item.notes) {
            parts.push(stringToUint8Array(`  Catatan: ${item.notes}`));
            parts.push(ESC_POS_COMMANDS.LF);
          }
        });
      }
    }

    // Take Away Section
    if (takeAwayNormalItems.length > 0 || takeAwayPromoItems.length > 0) {
      parts.push(ESC_POS_COMMANDS.LF);
      parts.push(ESC_POS_COMMANDS.CENTER);
      parts.push(ESC_POS_COMMANDS.BOLD_ON);
      parts.push(stringToUint8Array("TAKE AWAY"));
      parts.push(ESC_POS_COMMANDS.BOLD_OFF);
      parts.push(ESC_POS_COMMANDS.LF);
      parts.push(ESC_POS_COMMANDS.LEFT);

      // Take Away Normal Items
      if (takeAwayNormalItems.length > 0) {
        parts.push(ESC_POS_COMMANDS.BOLD_ON);
        parts.push(stringToUint8Array("Normal:"));
        parts.push(ESC_POS_COMMANDS.BOLD_OFF);
        parts.push(ESC_POS_COMMANDS.LF);
        parts.push(ESC_POS_COMMANDS.LF);

        takeAwayNormalItems.forEach((item) => {
          const unitPrice = Number(
            (item as any).normal_unit_price ?? item.normalPrice ?? item.price ?? 0
          );
          const priceText = `Rp ${unitPrice.toLocaleString("id-ID")}`;
          const line1 = formatLine(item.name, priceText);
          parts.push(stringToUint8Array(line1));
          parts.push(ESC_POS_COMMANDS.LF);

          const qtyLine = `${item.qty} x ${priceText}`;
          parts.push(stringToUint8Array(qtyLine));
          parts.push(ESC_POS_COMMANDS.LF);

          if (item.notes) {
            parts.push(stringToUint8Array(`  Catatan: ${item.notes}`));
            parts.push(ESC_POS_COMMANDS.LF);
          }
        });
      }

      // Take Away Promo Items
      if (takeAwayPromoItems.length > 0) {
        parts.push(ESC_POS_COMMANDS.LF);
        parts.push(ESC_POS_COMMANDS.BOLD_ON);
        parts.push(stringToUint8Array("Promo:"));
        parts.push(ESC_POS_COMMANDS.BOLD_OFF);
        parts.push(ESC_POS_COMMANDS.LF);
        parts.push(ESC_POS_COMMANDS.LF);

        takeAwayPromoItems.forEach((item) => {
          const normalPrice = Number(
            (item as any).normal_unit_price ?? item.normalPrice ?? item.price ?? 0
          );
          
          // Gunakan line_total / qty untuk promo price
          const promoPrice = (() => {
            const qty = Number(item.qty || 1);
            const lineTotal = Number((item as any).line_total || 0);
            
            // Hanya gunakan line_total / qty
            if (lineTotal > 0 && qty > 0) {
              return lineTotal / qty;
            }
            
            // Fallback: gunakan normal price jika tidak ada line_total
            return normalPrice;
          })();

          // Tampilkan harga promo dari line_total / qty
          const promoPriceText = `Rp ${promoPrice.toLocaleString("id-ID")}`;

          const line1 = formatLine(item.name, promoPriceText);
          parts.push(stringToUint8Array(line1));
          parts.push(ESC_POS_COMMANDS.LF);

          // Baris kedua: harga promo x qty
          const qtyLine = `${item.qty} x ${promoPriceText}`;
          parts.push(stringToUint8Array(qtyLine));
          parts.push(ESC_POS_COMMANDS.LF);

          if (item.notes) {
            parts.push(stringToUint8Array(`  Catatan: ${item.notes}`));
            parts.push(ESC_POS_COMMANDS.LF);
          }
        });
      }
    }

    // Separator line
    parts.push(stringToUint8Array(repeat("=", columns)));
    parts.push(ESC_POS_COMMANDS.LF);

    // Heading Catatan
    parts.push(ESC_POS_COMMANDS.CENTER);
    parts.push(stringToUint8Array("Catatan"));
    parts.push(ESC_POS_COMMANDS.LF);
    parts.push(stringToUint8Array(repeat("=", columns)));
    parts.push(ESC_POS_COMMANDS.LF);

    // Isi catatan (tidak bisa italic di ESC/POS, tapi isi tetap dicetak)
    if (data.notes) {
      parts.push(ESC_POS_COMMANDS.LEFT);
      const lines = String(data.notes)
        .split(/\r?\n/)
        .filter((line) => line.trim().length > 0);
      if (lines.length === 0) {
        parts.push(stringToUint8Array(String(data.notes)));
        parts.push(ESC_POS_COMMANDS.LF);
      } else {
        for (const line of lines) {
          parts.push(stringToUint8Array(line));
          parts.push(ESC_POS_COMMANDS.LF);
        }
      }
    }

    // Separator sebelum Payment
    parts.push(stringToUint8Array(repeat("=", columns)));
    parts.push(ESC_POS_COMMANDS.LF);

    // Heading Payment
    parts.push(ESC_POS_COMMANDS.CENTER);
    parts.push(stringToUint8Array("Payment"));
    parts.push(ESC_POS_COMMANDS.LF);
    parts.push(stringToUint8Array(repeat("=", columns)));
    parts.push(ESC_POS_COMMANDS.LF);

    // Semua baris pembayaran rata kiri
    parts.push(ESC_POS_COMMANDS.LEFT);

    // Subtotal (label kiri, nilai kanan)
    const subtotalText = `Rp ${Number(data.subtotal ?? data.total ?? 0).toLocaleString("id-ID")}`;
    const subtotalLine = formatLine("Subtotal:", subtotalText);
    parts.push(stringToUint8Array(subtotalLine));
    parts.push(ESC_POS_COMMANDS.LF);

    // Diskon (opsional, hanya jika > 0)
    const rawDiscount = Number(data.discount ?? 0);
    if (rawDiscount > 0) {
      const discountText = `Rp ${rawDiscount.toLocaleString("id-ID")}`;
      const discountLine = formatLine("Diskon:", discountText);
      parts.push(stringToUint8Array(discountLine));
      parts.push(ESC_POS_COMMANDS.LF);
    }

    // Uang yang dibayarkan (opsional, hanya jika tersedia)
    if (data.cashReceived !== undefined && data.cashReceived !== null) {
      const cashText = `Rp ${Number(data.cashReceived).toLocaleString("id-ID")}`;
      const cashLine = formatLine("Bayar:", cashText);
      parts.push(stringToUint8Array(cashLine));
      parts.push(ESC_POS_COMMANDS.LF);
    }

    // Kembalian (opsional, hanya jika ada dan > 0)
    if (data.change !== undefined && data.change !== null) {
      const changeRaw = Number(data.change || 0);
      if (changeRaw > 0) {
        const changeText = `Rp ${changeRaw.toLocaleString("id-ID")}`;
        const changeLine = formatLine("Kembalian:", changeText);
        parts.push(stringToUint8Array(changeLine));
        parts.push(ESC_POS_COMMANDS.LF);
      }
    }

    // TOTAL: label kecil di baris pertama, angka besar di baris kedua (rata kiri)
    const totalValueText = `Rp ${Number(data.total ?? 0).toLocaleString("id-ID")}`;
    parts.push(stringToUint8Array("Total:"));
    parts.push(ESC_POS_COMMANDS.LF);
    parts.push(ESC_POS_COMMANDS.BOLD_ON);
    parts.push(ESC_POS_COMMANDS.DOUBLE_HEIGHT_ON);
    parts.push(stringToUint8Array(totalValueText));
    parts.push(ESC_POS_COMMANDS.LF);
    parts.push(ESC_POS_COMMANDS.DOUBLE_HEIGHT_OFF);
    parts.push(ESC_POS_COMMANDS.BOLD_OFF);

    parts.push(ESC_POS_COMMANDS.LF);

    // Metode pembayaran di bawah TOTAL (label kiri, metode di kanan)
    const paymentText = data.paymentMethod || "-";
    const paymentLine = formatLine("Pembayaran:", paymentText);
    parts.push(stringToUint8Array(paymentLine));
    parts.push(ESC_POS_COMMANDS.LF);

    // Separator line
    parts.push(stringToUint8Array(repeat("=", columns)));
    parts.push(ESC_POS_COMMANDS.LF);

    // Generate and print QR code Instagram DAWA menggunakan bitmap image
    // hanya jika opsi cetak QR diaktifkan pada pengaturan printer.
    if (shouldPrintQr) {
      try {
        const qrData =
          "https://www.instagram.com/dawaminumanrempah?igsh=MTlsejF4ZTFncmVyZA==";
        const qrDataUrl = await QRCode.toDataURL(qrData, {
          width: 160, // Sedikit lebih kecil agar tidak terlalu besar di struk
          margin: 2,
          color: {
            dark: "#000000",
            light: "#FFFFFF",
          },
          errorCorrectionLevel: "H", // High error correction
        });

        const qrBitmap = await convertQrToBitmap(qrDataUrl);
        parts.push(ESC_POS_COMMANDS.CENTER);
        parts.push(qrBitmap);
      } catch (bitmapError) {
        const qrPlaceholder = createQrPlaceholder();
        parts.push(ESC_POS_COMMANDS.CENTER);
        parts.push(qrPlaceholder);
      }
    }

    if (shouldPrintQr) {
      // Sedikit jarak sebelum teks deskripsi QR
      parts.push(ESC_POS_COMMANDS.LF);

      // QR description
      parts.push(ESC_POS_COMMANDS.CENTER);
      parts.push(
        stringToUint8Array(
          "Scan QR ini untuk Info Menarik  Seputar DAWA"
        )
      );
      parts.push(ESC_POS_COMMANDS.LF);

      // Tambahkan logo1.png di bawah QR code
      try {
        // const logo1Bitmap = await convertPngToBitmap("/images/logos/logo1.png");
        // parts.push(ESC_POS_COMMANDS.CENTER);
        // parts.push(logo1Bitmap);
        // parts.push(ESC_POS_COMMANDS.LF);
        
        // Tambahkan teks "kasira.leeasy.id" di bawah logo1.png
        // parts.push(ESC_POS_COMMANDS.CENTER);
        // parts.push(
        //   stringToUint8Array("kasira.leeasy.id")
        // );
        parts.push(ESC_POS_COMMANDS.LF);
      } catch (logoError) {
        console.error('Error loading logo1.png:', logoError);
        // Jika gagal load logo, tetap tambahkan teks
        parts.push(ESC_POS_COMMANDS.CENTER);
        parts.push(
          stringToUint8Array("kasira.leeasy.id")
        );
        parts.push(ESC_POS_COMMANDS.LF);
      }
    }

    if (shouldPrintQr) {
    // Final separator & footer
    parts.push(stringToUint8Array(repeat("=", columns)));
    parts.push(ESC_POS_COMMANDS.LF);
    }

    // Thank you footer
    parts.push(ESC_POS_COMMANDS.LF);

    parts.push(ESC_POS_COMMANDS.CENTER);
    parts.push(
      stringToUint8Array("Terima Kasih Telah berbelanja")
    );
    parts.push(ESC_POS_COMMANDS.LF);
    parts.push(stringToUint8Array("Selamat Datang Kembali"));
    // Hapus 1 LF ekstra di bawah footer untuk mengurangi ruang kosong

    // Feed sedikit (1 baris) lalu cut untuk meminimalkan ruang kosong bawah
    parts.push(ESC_POS_COMMANDS.LF);
    parts.push(ESC_POS_COMMANDS.CUT);

    const result = combineUint8Arrays(...parts);
    return result;
  } catch (error) {
    throw error;
  }
};

// Format simple receipt (fallback without logo/QR)
export const formatSimpleReceipt = (data: EnhancedReceiptData): Uint8Array => {
  const parts: Uint8Array[] = [];

  // Initialize printer
  parts.push(ESC_POS_COMMANDS.INIT);

  // Header
  parts.push(ESC_POS_COMMANDS.CENTER);
  parts.push(ESC_POS_COMMANDS.BOLD_ON);
  parts.push(stringToUint8Array("STRUK PEMBAYARAN"));
  parts.push(ESC_POS_COMMANDS.LF);
  parts.push(ESC_POS_COMMANDS.BOLD_OFF);

  // Date
  parts.push(ESC_POS_COMMANDS.LEFT);
  parts.push(stringToUint8Array(`Tanggal: ${data.date}`));
  parts.push(ESC_POS_COMMANDS.LF);

  // Separator
  parts.push(stringToUint8Array("=".repeat(32)));
  parts.push(ESC_POS_COMMANDS.LF);

  // Items
  data.items.forEach((item) => {
    parts.push(stringToUint8Array(item.name));
    parts.push(ESC_POS_COMMANDS.LF);

    const qtyPrice = `${item.qty}x Rp ${Number(item.price ?? 0).toLocaleString(
      "id-ID"
    )} = Rp ${Number(item.qty * (item.price ?? 0)).toLocaleString("id-ID")}`;
    parts.push(stringToUint8Array(qtyPrice));
    parts.push(ESC_POS_COMMANDS.LF);
  });

  // Separator
  parts.push(stringToUint8Array("-".repeat(32)));
  parts.push(ESC_POS_COMMANDS.LF);

  // Total
  parts.push(ESC_POS_COMMANDS.BOLD_ON);
  parts.push(
    stringToUint8Array(`TOTAL: Rp ${Number(data.total ?? 0).toLocaleString("id-ID")}`)
  );
  parts.push(ESC_POS_COMMANDS.LF);
  parts.push(ESC_POS_COMMANDS.BOLD_OFF);

  // Payment method
  if (data.paymentMethod) {
    parts.push(stringToUint8Array(`Pembayaran: ${data.paymentMethod}`));
    parts.push(ESC_POS_COMMANDS.LF);
  }

  // Change
  if (data.change !== undefined && data.change > 0) {
    parts.push(
      stringToUint8Array(`Kembalian: Rp ${Number(data.change ?? 0).toLocaleString("id-ID")}`)
    );
    parts.push(ESC_POS_COMMANDS.LF);
  }

  // Separator (kurangi jarak sebelum footer)
  parts.push(stringToUint8Array("=".repeat(32)));
  parts.push(ESC_POS_COMMANDS.LF);

  // Footer
  parts.push(ESC_POS_COMMANDS.CENTER);
  parts.push(stringToUint8Array("Terima kasih atas kunjungan Anda"));
  // Tidak menambah LF ekstra di sini untuk mengurangi ruang kosong bawah

  // Feed sedikit (1 baris) lalu cut untuk meminimalkan ruang kosong bawah
  parts.push(ESC_POS_COMMANDS.LF);
  parts.push(ESC_POS_COMMANDS.CUT);

  return combineUint8Arrays(...parts);
};
