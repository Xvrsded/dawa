import { NextRequest, NextResponse } from "next/server";
import path from "path";
import { readFile } from "fs/promises";
import { PDFDocument, StandardFonts, rgb, PDFPage, PDFFont } from "pdf-lib";
import QRCode from "qrcode";

type ReceiptItem = {
  name: string;
  qty: number;
  price: number;
  total?: number;
};

type ReceiptPayload = {
  transactionId?: string;
  orderNumber?: string;
  hideTransactionId?: boolean;
  cashier: string;
  customerName?: string;
  customerPhone?: string;
  subtotal: number;
  total: number;
  discount?: number;
  change?: number;
  paymentMethod: string;
  notes?: string;
  items: ReceiptItem[];
  outlet: {
    name?: string;
    address?: string;
    phone?: string;
  };
  transaction?: {
    items: ReceiptItem[];
    subtotal?: number;
    discount?: number;
    total?: number;
    paid_amount?: number;
    cashReceived?: number;
    change?: number;
    paymentMethod?: string;
  };
  timestamp?: string;
};

const INSTAGRAM_URL =
  "https://www.instagram.com/dawaminumanrempah?igsh=MTlsejF4ZTFncmVyZA==";

// Konfigurasi ukuran dasar kertas struk
const RECEIPT_WIDTH = 300;
const RECEIPT_BASE_HEIGHT = 500; // dasarnya 500

// Add 70px per product to base height
const calculateBaseHeightWithProducts = (itemsCount: number): number => {
  return RECEIPT_BASE_HEIGHT + (itemsCount * 69);
};

// Calculate receipt height based on content
const calculateReceiptHeight = (payload: ReceiptPayload): number => {
  const itemsCount = payload.transaction?.items?.length || 0;
  let height = calculateBaseHeightWithProducts(itemsCount);
  
  // Reduce height if no notes (notes section takes approximately 60-80px)
  if (!payload.notes) {
    height -= 60; // Kurangi height jika tidak ada notes
  }
  
  // Tambah Height per order_type
  const orderTypeCategories = new Set();
  if (payload.transaction?.items) {
    payload.transaction.items.forEach((item: any) => {
      const serviceType = item.order_type || 'DINE_IN';
      const normalizedType = String(serviceType).toUpperCase().trim();
      if (normalizedType === 'TAKE_AWAY') {
        orderTypeCategories.add('Take Away');
      } else if (normalizedType === 'DINE_IN') {
        orderTypeCategories.add('Dine In');
      }
    });
  }
  
  // Add 35px for each order type category
  height += orderTypeCategories.size * 35;
  
  // Tambah Height per item_category
  const itemTypeCategories = new Set();
  if (payload.transaction?.items) {
    payload.transaction.items.forEach((item: any) => {
      const serviceType = item.order_type || 'DINE_IN';
      const priceType = item.item_type || 'NORMAL';
      const normalizedServiceType = String(serviceType).toUpperCase().trim();
      const normalizedPriceType = String(priceType).toUpperCase().trim();
      
      // Create unique category key
      const categoryKey = `${normalizedServiceType}-${normalizedPriceType}`;
      itemTypeCategories.add(categoryKey);
    });
  }
  
  // Add 12px for each item type category (max 4 categories)
  height += Math.min(itemTypeCategories.size, 4) * 12;
    
  return height;
};

// ---------------------------------
// pola Produk
// ---------------------------------
// 253 - 292 = 1 produk === 41
// 292 - 329 = 2 produk === 37
// 329 - 366 = 3 produk === 37
// 366 - 403 = 4 produk === 37
// 403 - 440 = 5 produk === 37
// ---------------------------------
// Pola alamat outlet
// ---------------------------------
// 153 - 165 = 2 baris === 13
// 165 - 177 = 3 baris === 13
// 177 - 189 = 4 baris === 13
// 189 - 201 = 5 baris === 13
// 201 - 213 = 6 baris === 13
// ---------------------------------
const ensureNumber = (value: unknown, fallback = 0) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

// Membungkus teks menjadi beberapa baris berdasarkan lebar maksimum
function wrapText(
  text: string,
  font: PDFFont,
  size: number,
  maxWidth: number
): string {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    const width = font.widthOfTextAtSize(candidate, size);
    if (width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines.join("\n");
}

function drawTextBlock(
  page: PDFPage,
  text: string,
  font: PDFFont,
  size: number,
  x: number,
  y: number,
  options: { width?: number; align?: "left" | "center" } = {}
) {
  const lines = text.split("\n");
  const lineHeight = size + 2;
  lines.forEach((line: string, idx: number) => {
    let drawX = x;
    if (options.align === "center" && options.width) {
      const textWidth = font.widthOfTextAtSize(line, size);
      drawX = x + (options.width - textWidth) / 2;
    }
    page.drawText(line, {
      x: drawX,
      y: y - idx * lineHeight,
      size,
      font,
      color: rgb(0, 0, 0),
    });
  });
  return y - lines.length * lineHeight;
}

async function generateReceiptPdf(payload: ReceiptPayload) {
  const pdfDoc = await PDFDocument.create();

  // Embed font terlebih dahulu, karena akan dipakai untuk menghitung tinggi konten
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const fontItalic = await pdfDoc.embedFont(StandardFonts.HelveticaOblique);

  // Perhitungan tinggi halaman berbasis pola hasil pengukuran manual:
  // - Base height = 700 untuk 1 baris alamat + 1 produk
  // - Setiap produk mulai dari produk ke-2 menambah 37px
  // - Setiap baris alamat mulai dari baris ke-2 menambah 13px
  const baseHeight = calculateReceiptHeight(payload);

  const addressText = payload.outlet.address || "Alamat outlet tidak tersedia";
  const addressWrapped = wrapText(
    addressText,
    fontRegular,
    10,
    RECEIPT_WIDTH - 60
  );
  const addressLines = addressWrapped.split("\n").length;

  const itemsCount = Array.isArray(payload.items) ? payload.items.length : 0;

  const extraAddressLines = Math.max(addressLines - 1, 0);
  const extraAddressHeight = extraAddressLines * 13; // setiap baris tambahan +13

  // Hitung tambahan tinggi khusus untuk catatan (notes) jika panjang
  let extraNotesHeight = 0;
  if (payload.notes) {
    const notesWrappedForHeight = wrapText(
      payload.notes,
      fontItalic,
      10,
      RECEIPT_WIDTH - 40
    );
    const notesLines = notesWrappedForHeight.split("\n").length;
    const extraNotesLines = Math.max(notesLines - 1, 0);
    extraNotesHeight = extraNotesLines * 12; // setiap baris catatan tambahan +12
  }


  // Tambahan tinggi khusus untuk label '(Promo)' per produk promo
  const promoSuffixRegex = /\s*\(Promo\)\s*$/i;
  const promoItemsCount = Array.isArray(payload.items)
    ? payload.items.filter((it) =>
        promoSuffixRegex.test(String((it as any).name || ""))
      ).length
    : 0;
  const extraPromoHeight = promoItemsCount * 14; // setiap label promo +12px kira-kira

  const requiredHeight =
    baseHeight +
    extraAddressHeight +
    extraNotesHeight +
    extraPromoHeight;

  // Ukuran mendekati kertas struk thermal (lebar kecil, tinggi memanjang)
  const page = pdfDoc.addPage([RECEIPT_WIDTH, requiredHeight]);
  const { height, width } = page.getSize();

  // Mulai sedikit lebih dekat ke atas agar logo dan header naik
  let cursorY = height - 5;

  // Logo DAWA di bagian paling atas
  try {
    const logoPath = path.join(
      process.cwd(),
      "public",
      "images",
      "dawa-logo-1.png"
    );
    const logoBytes = await readFile(logoPath);
    const logoImage = await pdfDoc.embedPng(logoBytes);
    const maxLogoWidth = width - 0; // beri ruang sisi tapi izinkan logo lebih lebar
    const logoScale = Math.min(maxLogoWidth / logoImage.width, 0.8);
    const logoDims = logoImage.scale(logoScale);
    page.drawImage(logoImage, {
      x: (width - logoDims.width) / 2,
      y: cursorY - logoDims.height,
      width: logoDims.width,
      height: logoDims.height,
    });
    // Sedikit jarak di bawah logo sebelum judul
    cursorY -= logoDims.height - 1;
  } catch {}

  cursorY += 15;

  const address = addressText;
  const wrappedAddress = addressWrapped;
  cursorY = drawTextBlock(page, wrappedAddress, fontRegular, 11, 30, cursorY, {
    width: width - 60,
    align: "center",
  });
  cursorY -= 2;

  const outletPhone = payload.outlet.phone
    ? `No. Telp: ${payload.outlet.phone}`
    : "No. Telp: -";
  cursorY = drawTextBlock(page, outletPhone, fontRegular, 11, 20, cursorY, {
    width: width - 40,
    align: "center",
  });
  cursorY += 11;

  // Timestamp di bawah info telepon, format: dd/MM/yyyy, HH.mm.ss
  try {
    const baseDate = payload.timestamp
      ? new Date(payload.timestamp)
      : new Date();
    const dateObj = isNaN(baseDate.getTime()) ? new Date() : baseDate;
    const pad = (n: number) => (n < 10 ? `0${n}` : String(n));
    const ts = `${pad(dateObj.getDate())}/${pad(
      dateObj.getMonth() + 1
    )}/${dateObj.getFullYear()}, ${pad(dateObj.getHours())}.${pad(
      dateObj.getMinutes()
    )}.${pad(dateObj.getSeconds())}`;
    cursorY -= 14;
    cursorY = drawTextBlock(page, ts, fontRegular, 11, 20, cursorY, {
      width: width - 40,
      align: "center",
    });
  } catch {}

  const separator = () => {
    page.drawLine({
      start: { x: 20, y: cursorY },
      end: { x: width - 20, y: cursorY },
      thickness: 1,
      color: rgb(0, 0, 0),
    });
    cursorY -= 8;
  };

  // Sedikit jarak sebelum blok ID/Kasir/Pelanggan
  separator();
  cursorY -= 12;
  const metaLines: string[] = [];
  if (!payload.hideTransactionId) {
    metaLines.push(`ID: ${payload.transactionId || "-"}`);
  }
  metaLines.push(
    `Kasir: ${payload.cashier || "-"}`,
    `Pelanggan: ${payload.customerName || "-"}`,
    `No. telp : ${payload.customerPhone || "-"}`
  );
  cursorY = drawTextBlock(
    page,
    metaLines.join("\n"),
    fontRegular,
    11,
    20,
    cursorY
  );
  cursorY -= 0;
  separator();

  // Heading Produk dengan garis atas-bawah
  cursorY -= 10;
  cursorY = drawTextBlock(page, "Produk", fontBold, 12, 20, cursorY, {
    width: width - 40,
    align: "center",
  });
  cursorY -= -4;
  separator();
  cursorY -= 8;

  const formatter = new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
  });

  // Group items by item_type and order_type
  const groupedItems: Record<string, Record<string, ReceiptItem[]>> = {
    'Dine In': {
      'Normal': [],
      'Promo': []
    },
    'Take Away': {
      'Normal': [],
      'Promo': []
    }
  };

  // Categorize items - prioritize transaction.items over direct items
  const itemsToProcess = payload.transaction?.items || [];
  itemsToProcess.forEach((item: any, index: number) => {
    // Priority 1: Check order_type for service categorization (Dine In / Take Away)
    let serviceType = item.order_type || 'DINE_IN';
    
    // Normalize service type values - handle uppercase format
    if (serviceType) {
      const normalizedType = String(serviceType).toUpperCase().trim();
      if (normalizedType === 'TAKE_AWAY') {
        serviceType = 'Take Away';
      } else if (normalizedType === 'DINE_IN') {
        serviceType = 'Dine In';
      } else if (normalizedType.includes('TAKE') || normalizedType.includes('AWAY')) {
        serviceType = 'Take Away';
      } else if (normalizedType.includes('DINE') || normalizedType.includes('IN')) {
        serviceType = 'Dine In';
      } else {
        // Default to Dine In for DINE_IN
        serviceType = 'Dine In';
      }
    }
    
    // Priority 2: Check item_type for price categorization (Normal / Promo)
    let priceType = item.item_type || 'NORMAL';
    
    // Normalize price type values - handle uppercase format
    if (priceType) {
      const normalizedType = String(priceType).toUpperCase().trim();
      if (normalizedType === 'PROMO') {
        priceType = 'Promo';
      } else {
        priceType = 'Normal';
      }
    }
    
    // Priority 3: Detect from product name patterns (fallback)
    if (!serviceType && item.name) {
      const productName = String(item.name).toLowerCase();
      
      // Common patterns for Take Away items
      const takeAwayPatterns = [
        'takeaway', 'take away', 'bungkus', 'dibungkus',
        'dibawa', 'bawa', 'parcel', 'paket'
      ];
      
      // Common patterns for Dine In items
      const dineInPatterns = [
        'makan di tempat', 'dine in', 'makan disini',
        'eat in', 'santap', 'duduk'
      ];
      
      const isTakeAway = takeAwayPatterns.some(pattern => 
        productName.includes(pattern)
      );
      
      const isDineIn = dineInPatterns.some(pattern => 
        productName.includes(pattern)
      );
      
      if (isTakeAway) {
        serviceType = 'Take Away';
      } else if (isDineIn) {
        serviceType = 'Dine In';
      } else {
        // Alternate: First item = Dine In, second item = Take Away
        if (index === 0) {
          serviceType = 'Dine In';
        } else if (index === 1) {
          serviceType = 'Take Away';
        } else {
          // Default to Dine In for others
          serviceType = 'Dine In';
        }
      }
    }
    
    // Determine if it's a promo item based on price difference or name
    const normalUnitPrice = ensureNumber(item.normal_unit_price, ensureNumber(item.price));
    const promoUnitPrice = ensureNumber(item.promo_unit_price, ensureNumber(item.price));
    const unitDiscount = Math.max(0, normalUnitPrice - promoUnitPrice);
    const isPromo = unitDiscount > 0 || String(item.name || "").toLowerCase().includes('promo');
    
    // Override priceType if promo detected
    if (isPromo) {
      priceType = 'Promo';
    }
    
    if (groupedItems[serviceType] && groupedItems[serviceType][priceType]) {
      groupedItems[serviceType][priceType].push(item);
    }
  });

  // Render Ketanjang Belanjaan
  Object.entries(groupedItems).forEach(([serviceType, categories]) => {
    const hasItemsInCategory = Object.values(categories).some((items: ReceiptItem[]) => items.length > 0);
    
    if (hasItemsInCategory) {
      // Category header Order Type
      cursorY -= 8;
      cursorY = drawTextBlock(page, `Pesanan ${serviceType}`, fontBold, 12, 20, cursorY, {
        width: width - 40,
        align: "left",
      });
      cursorY -= 4; // Jarak setelah header

      // Render Normal items first, then Promo items
      ['Normal', 'Promo'].forEach((category: string) => {
        const items = categories[category] as ReceiptItem[];
        if (items.length > 0) {
          // Sub-category header item_type
          cursorY = drawTextBlock(page, category, fontBold, 10, 20, cursorY, {
            width: width - 40,
            align: "left",
          });
          cursorY += 2;

         // Render items in this category
          items.forEach((item: any) => {
            const qty = ensureNumber(item.qty);
            const unitPrice = ensureNumber(item.price);

            // Ambil harga normal dari payload
            const normalUnitPrice = ensureNumber(
              (item as any).normal_unit_price,
              unitPrice
            );

            // Check if this is a PROMO item type
            const isPromoItemType = String(item.item_type || '').toUpperCase() === 'PROMO';
            const posUnitDiscount = (item as any).unitDiscount;
            
            // Use unitDiscount from POS for PROMO items, 0 for NORMAL items
            const unitDiscount = isPromoItemType ? (posUnitDiscount || 0) : 0;
            
            // Calculate display price based on item_type
            let displayPrice;
            if (isPromoItemType) {
              // For PROMO: Normal Price - unitDiscount
              displayPrice = normalUnitPrice - unitDiscount;
            } else {
              // For NORMAL: Use normal price
              displayPrice = normalUnitPrice;
            }

            // total per-baris:
            // - NORMAL: qty x harga normal
            // - PROMO: qty x (harga normal - unitDiscount)
            const lineTotal = isPromoItemType 
              ? (normalUnitPrice - unitDiscount) * qty
              : normalUnitPrice * qty;

            // try {
            //   console.info("[PDF RECEIPT] item totals", {
            //     name: item.name,
            //     qty,
            //     normalPrice: normalUnitPrice,
            //     unitDiscount,
            //     displayPrice,
            //     lineTotal,
            //   });
            // } catch {}

            const lineTotalText = formatter.format(lineTotal);
            const displayPriceText = formatter.format(displayPrice);
            const unitDiscountText = formatter.format(unitDiscount);

            // Baris pertama: label/nama produk di kiri, TOTAL baris di kanan (qty x harga)
            const maxWidth = width - 40;
            const priceWidth = fontRegular.widthOfTextAtSize(lineTotalText, 11);
            const priceX = 20 + maxWidth - priceWidth;

            // Sedikit jarak sebelum baris nama produk
            cursorY -= 8;

            const rawName = String(item.name || "");
            const baseName = rawName; 
            page.drawText(baseName, {
              x: 20,
              y: cursorY,
              size: 11,
              font: fontRegular,
              color: rgb(0, 0, 0),
            });

            cursorY -= 1;

            page.drawText(lineTotalText, {
              x: priceX,
              y: cursorY,
              size: 11,
              font: fontRegular,
              color: rgb(0, 0, 0),
            });
            cursorY -= 10;

            // Baris kedua: tampilkan perhitungan harga
            let qtyLine;
            if (isPromoItemType) {
              // PROMO: qty x (harga normal - unitDiscount)
              qtyLine = `${qty} x ${displayPriceText}`;
            } else {
              // NORMAL: qty x harga normal
              qtyLine = `${qty} x ${displayPriceText}`;
            }
            cursorY = drawTextBlock(page, qtyLine, fontRegular, 10, 20, cursorY - 2);
            cursorY -= 4;
          });

          // Add spacing after category
          if (category === 'Normal' && categories['Promo'].length > 0) {
            cursorY -= 5;
          }
        }
      });

      // Add spacing after item type section
      cursorY -= 8;
    }
  });

  cursorY -= -6;

  if (payload.notes) {
    separator();
    // Heading Catatan dengan garis atas-bawah
    cursorY -= 9;
    cursorY = drawTextBlock(page, "Catatan", fontBold, 12, 20, cursorY, {
      width: width - 40,
      align: "center",
    });
    cursorY -= -3;
    separator();
    cursorY -= 7;

    // Bungkus teks catatan agar otomatis turun ke baris berikutnya jika panjang
    const notesWrapped = wrapText(payload.notes, fontItalic, 10, width - 40);
    cursorY = drawTextBlock(
      page,
      notesWrapped,
      fontItalic,
      10,
      20,
      cursorY - 2,
      { width: width - 40 }
    );
    cursorY -= 0;
  }

  // Heading Payment dengan garis di atas dan bawah (mirip Produk)
  separator();
  cursorY -= 8;
  cursorY = drawTextBlock(page, "Payment", fontBold, 12, 20, cursorY, {
    width: width - 40,
    align: "center",
  });
  cursorY -= -3;
  separator();
  cursorY -= 8;

  // Subtotal, Diskon, Dibayar, Kembalian, TOTAL dan metode pembayaran
  const paymentTextSize = 11;

  const drawPaymentLine = (label: string, value: string) => {
    const valueWidth = fontRegular.widthOfTextAtSize(value, paymentTextSize);
    const leftX = 20;
    const rightX = width - 20 - valueWidth;

    page.drawText(label, {
      x: leftX,
      y: cursorY,
      size: paymentTextSize,
      font: fontRegular,
      color: rgb(0, 0, 0),
    });
    page.drawText(value, {
      x: rightX,
      y: cursorY,
      size: paymentTextSize,
      font: fontRegular,
      color: rgb(0, 0, 0),
    });
    cursorY -= paymentTextSize + 2;
  };

  cursorY -= 2;

  // Get payment data from transaction
  const transaction = (payload.transaction || {}) as any;
  const rawSubtotal = ensureNumber(transaction.subtotal || transaction.sub_total || payload.subtotal, 0);
  const rawDiscount = ensureNumber(transaction.discount || payload.discount, 0);
  const rawTotal = ensureNumber(transaction.total || payload.total, 0);
  
  // Prioritize paid_amount which is correctly sent from POS
  const rawPaidAmount = ensureNumber(transaction.paid_amount || transaction.cashReceived || transaction.paidAmount || (payload as any).paid_amount || (payload as any).paidAmount, rawTotal);
  const rawChange = ensureNumber(transaction.change || payload.change, Math.max(0, rawPaidAmount - rawTotal));

  // Subtotal (harga sebelum diskon)
  drawPaymentLine("Subtotal:", formatter.format(rawSubtotal));

  // Diskon (opsional)
  if (rawDiscount > 0) {
  cursorY -= 1;

    drawPaymentLine("Diskon:", formatter.format(rawDiscount));
  }

  // Dibayar (jumlah yang dibayar pelanggan)
  if (rawPaidAmount > 0) {
    cursorY -= 1;
    drawPaymentLine("Dibayar:", formatter.format(rawPaidAmount));
  }

  // Kembalian (opsional)
  if (rawChange > 0 || rawPaidAmount > rawTotal) {
    cursorY -= 1;
    drawPaymentLine("Kembalian:", formatter.format(rawChange));
  }

  cursorY -= 3;

  // TOTAL dengan font reguler, nilai di baris kedua rata kiri
  const totalLabel = "TOTAL:";
  const totalValue = formatter.format(rawTotal);
  const totalLabelX = 20;
  const totalValueX = 20;

  page.drawText(totalLabel, {
    x: totalLabelX,
    y: cursorY,
    size: 10,
    font: fontRegular,
    color: rgb(0, 0, 0),
  });

  cursorY -= 3;

  page.drawText(totalValue, {
    x: totalValueX,
    y: cursorY - 16,
    size: 14,
    font: fontBold,
    color: rgb(0, 0, 0),
  });
  cursorY -= 40;

  // Metode pembayaran di bawah TOTAL: label kiri, nilai kanan
  const paymentMethodLabel = "Pembayaran:";
  const paymentMethodValue = String(transaction.paymentMethod || payload.paymentMethod || "-");
  const paymentMethodSize = 11;

  const methodValueWidth = fontRegular.widthOfTextAtSize(
    paymentMethodValue,
    paymentMethodSize
  );
  const methodLeftX = 20;
  const methodRightX = width - 20 - methodValueWidth;

  page.drawText(paymentMethodLabel, {
    x: methodLeftX,
    y: cursorY,
    size: paymentMethodSize,
    font: fontRegular,
    color: rgb(0, 0, 0),
  });

  page.drawText(paymentMethodValue, {
    x: methodRightX,
    y: cursorY,
    size: paymentMethodSize,
    font: fontRegular,
    color: rgb(0, 0, 0),
  });

  cursorY -= 10;
  separator();

  const qrDataUrl = await QRCode.toDataURL(INSTAGRAM_URL, { width: 320 });
  const qrBase64 = qrDataUrl.split(",")[1];
  const qrImage = await pdfDoc.embedPng(Buffer.from(qrBase64, "base64"));
  const qrDims = qrImage.scale(0.4);
  page.drawImage(qrImage, {
    x: (width - qrDims.width) / 2,
    y: cursorY - qrDims.height,
    width: qrDims.width,
    height: qrDims.height,
  });
  cursorY -= qrDims.height + 10;

  cursorY = drawTextBlock(
    page,
    "Scan QR ini untuk Info Menarik Seputar DAWA",
    fontRegular,
    10,
    20,
    cursorY,
    { width: width - 40, align: "center" }
  );
  cursorY -= 6;
  // Heading Payment dengan garis di atas dan bawah (mirip Produk)
  separator();
  cursorY -= 20;

  cursorY = drawTextBlock(
    page,
    "Terima Kasih Telah berbelanja\nSelamat Datang Kembali",
    fontBold,
    11,
    20,
    cursorY,
    { width: width - 40, align: "center" }
  );

  // separator();

  const pdfBytes = await pdfDoc.save();
  const pdfBase64 = Buffer.from(pdfBytes).toString("base64");
  return pdfBase64;
}

export async function POST(request: NextRequest) {
  try {
    const raw = await request.json();
    
    // Debug: Log the raw request body
    console.info("[PDF RECEIPT] Raw request body:", {
      hasTransaction: !!raw.transaction,
      hasItems: !!raw.items,
      transactionKeys: raw.transaction ? Object.keys(raw.transaction) : [],
      itemsKeys: raw.items ? Object.keys(raw.items) : [],
      fullRaw: raw
    });

    let payload: ReceiptPayload;

    // Dukungan bentuk payload lama (ReceiptPayload langsung) maupun baru dari POS (transaction + outlet + buyer)
    const hasTransactionObject = raw && raw.transaction;

    if (hasTransactionObject) {
      const t = raw.transaction || {};
      const buyer = raw.buyer || {};
      const outlet = raw.outlet || {};

      const itemsSource = Array.isArray(t.items) ? t.items : [];
      const items: ReceiptItem[] = itemsSource.map((it: any) => ({
        name: it.name || it.product_name || "Item",
        qty: Number(it.qty ?? it.quantity ?? 1) || 1,
        price: ensureNumber(it.price ?? it.unitPrice ?? it.selling_price),
        // Include additional fields for categorization
        ...(it.order_type && { order_type: it.order_type }),
        ...(it.item_type && { item_type: it.item_type }),
        ...(it.normal_unit_price && { normal_unit_price: it.normal_unit_price }),
        ...(it.promo_unit_price && { promo_unit_price: it.promo_unit_price }),
        ...(it.total && { total: it.total }),
      }));

      if (!items.length) {
        return NextResponse.json(
          { success: false, message: "Data item transaksi tidak ditemukan" },
          { status: 400 }
        );
      }

      payload = {
        transactionId:
          t.transactionId || t.id || t.transaction_id || raw.transactionId,
        orderNumber:
          t.orderNumber ||
          t.nomor_transaksi ||
          t.transactionNumber ||
          raw.orderNumber,
        hideTransactionId: Boolean(raw.hideTransactionId),
        cashier:
          raw.cashier || buyer.cashier || t.cashier || t.kasir || "Kasir",
        customerName:
          buyer.name || t.buyerName || t.customerName || raw.customerName,
        customerPhone:
          buyer.whatsapp ||
          t.buyerWhatsapp ||
          t.customerPhone ||
          raw.customerPhone,
        subtotal: ensureNumber(
          t.subtotal || t.sub_total || raw.subtotal || raw.total
        ),
        total: ensureNumber(t.total || t.grand_total || raw.total),
        discount: ensureNumber(t.discount || raw.discount, 0),
        change: ensureNumber(
          t.change || t.kembalian || t.change_amount || raw.change
        ),
        paymentMethod: t.paymentMethod || t.metode || raw.paymentMethod || "-",
        notes: t.notes || raw.notes,
        items,
        outlet: {
          name: outlet.name || outlet.outlet_name || "Dawa",
          address: outlet.address || outlet.alamat || "",
          phone: outlet.phone || outlet.whatsapp || "",
        },
        timestamp: t.createdAt || t.timestamp || raw.timestamp,
        transaction: {
          items: itemsSource, // Use original items with all fields
          // Include payment fields
          subtotal: t.subtotal || t.sub_total,
          discount: t.discount,
          total: t.total,
          paid_amount: t.paid_amount,
          cashReceived: t.cashReceived,
          change: t.change,
          paymentMethod: t.paymentMethod || t.metode
        },
      };
    } else {
      const body = raw as Partial<ReceiptPayload>;
      if (!body || !body.items || body.items.length === 0) {
        return NextResponse.json(
          { success: false, message: "Data transaksi tidak lengkap" },
          { status: 400 }
        );
      }

      const outletBody: any = body.outlet || {};

      payload = {
        transactionId: body.transactionId,
        orderNumber: body.orderNumber,
        hideTransactionId: Boolean(body.hideTransactionId),
        cashier: body.cashier || "Kasir",
        customerName: body.customerName,
        customerPhone: body.customerPhone,
        subtotal: ensureNumber(body.subtotal, body.total),
        total: ensureNumber(body.total),
        discount: ensureNumber(body.discount, 0),
        change: ensureNumber(body.change, 0),
        paymentMethod: String(body.transaction?.paymentMethod || body.paymentMethod || "-"),
        notes: body.notes,
        items: Array.isArray(body.items) ? body.items : [],
        outlet: outletBody,
        timestamp: body.timestamp,
        transaction: body.transaction, // Add transaction field
      };
    }

    const pdfBase64 = await generateReceiptPdf(payload);

    const filename =
      payload.transactionId || payload.orderNumber
        ? `estruk-${payload.transactionId || payload.orderNumber}.pdf`
        : `estruk-${Date.now()}.pdf`;

    return NextResponse.json({
      success: true,
      pdfBase64,
      filename,
    });
  } catch (error: any) {
    return NextResponse.json(
      {
        success: false,
        message: error?.message || "Terjadi kesalahan saat membuat E-Struk PDF",
      },
      { status: 500 }
    );
  }
}
