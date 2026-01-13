import { NextRequest, NextResponse } from "next/server";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import path from "path";
import { readFile } from "fs/promises";

type ReportTransaction = {
  order_number: string;
  created_at: string;
  payment_method: string;
  status: string;
  subtotal: number;
  discount: number;
  total: number;
};

type ReportFilters = {
  statusFilter: string;
  timeFilter: string;
  paymentFilter: string;
};

type ReportPayload = {
  outlet?: {
    name?: string;
    address?: string;
    phone?: string;
  };
  filters: ReportFilters;
  transactions: ReportTransaction[];
  cashierName?: string;
};

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as ReportPayload;

    if (!body || !Array.isArray(body.transactions)) {
      return NextResponse.json(
        { success: false, message: "Payload laporan tidak valid" },
        { status: 400 }
      );
    }

    const pdfBytes = await generateReportPdf(body);
    const base64 = Buffer.from(pdfBytes).toString("base64");

    return NextResponse.json({ success: true, pdfBase64: base64 });
  } catch (err: any) {
    console.error("transaction-report error:", err);
    return NextResponse.json(
      {
        success: false,
        message: err?.message || "Gagal membuat laporan transaksi",
      },
      { status: 500 }
    );
  }
}

async function generateReportPdf(payload: ReportPayload): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  let page = pdfDoc.addPage([595.28, 841.89]); // A4 portrait (points)

  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  // Mulai cukup tinggi agar logo dan judul berada dekat bagian atas
  let cursorY = 830;

  const pageWidth = page.getWidth();

  const drawText = (
    text: string,
    x: number,
    size: number,
    opts?: { bold?: boolean }
  ) => {
    const font = opts?.bold ? fontBold : fontRegular;
    page.drawText(text, {
      x,
      y: cursorY,
      size,
      font,
      color: rgb(0, 0, 0),
    });
    cursorY -= size + 4;
  };

  const drawSeparator = () => {
    page.drawLine({
      start: { x: 40, y: cursorY },
      end: { x: pageWidth - 40, y: cursorY },
      thickness: 1,
      color: rgb(0, 0, 0),
    });
    cursorY -= 12;
  };

  // Logo DAWA di bagian paling atas, ditengah
  try {
    const logoPath = path.join(
      process.cwd(),
      "public",
      "images",
      "dawa-logo-1.png"
    );
    const logoBytes = await readFile(logoPath);
    const logoImage = await pdfDoc.embedPng(logoBytes);
    // Perkecil logo supaya lebih proporsional dengan header laporan
    const maxLogoWidth = pageWidth - 200; // margin lebih besar
    const logoScale = Math.min(maxLogoWidth / logoImage.width, 0.45);
    const logoDims = logoImage.scale(logoScale);
    page.drawImage(logoImage, {
      x: (pageWidth - logoDims.width) / 2,
      y: cursorY - logoDims.height,
      width: logoDims.width,
      height: logoDims.height,
    });
    // Kurangi jarak setelah logo supaya judul sedikit lebih naik
    cursorY -= logoDims.height - 8;
  } catch {}

  const outletName =
    payload.outlet?.name && payload.outlet.name.trim().length > 0
      ? payload.outlet.name
      : "Dawa";

  // ===== Judul utama di tengah: "Rekapan Transaksi" =====
  const mainTitle = "Rekapan Transaksi";
  const mainTitleSize = 17;
  const titleWidth = fontBold.widthOfTextAtSize(mainTitle, mainTitleSize);
  const baseX = (pageWidth - titleWidth) / 2;
  const baseY = cursorY;

  // Gambar dua kali dengan offset kecil untuk efek lebih tebal (tanpa membesarkan ukuran)
  page.drawText(mainTitle, {
    x: baseX,
    y: baseY,
    size: mainTitleSize,
    font: fontBold,
    color: rgb(0, 0, 0),
  });
  page.drawText(mainTitle, {
    x: baseX + 0.3,
    y: baseY,
    size: mainTitleSize,
    font: fontBold,
    color: rgb(0, 0, 0),
  });

  cursorY -= mainTitleSize + 12;

  // ===== Blok info di kiri: Outlet, Penjaga, Tanggal, Rekapan =====

  // Hitung rentang tanggal dari transaksi
  let minDate: Date | null = null;
  let maxDate: Date | null = null;
  for (const tx of payload.transactions) {
    const d = new Date(tx.created_at);
    if (isNaN(d.getTime())) continue;
    if (!minDate || d.getTime() < minDate.getTime()) minDate = d;
    if (!maxDate || d.getTime() > maxDate.getTime()) maxDate = d;
  }

  const formatDateOnly = (d: Date) =>
    d.toLocaleDateString("id-ID", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });

  let tanggalLabel = "-";
  if (minDate && maxDate) {
    const sameDay =
      minDate.getFullYear() === maxDate.getFullYear() &&
      minDate.getMonth() === maxDate.getMonth() &&
      minDate.getDate() === maxDate.getDate();
    if (sameDay) {
      tanggalLabel = formatDateOnly(maxDate);
    } else {
      tanggalLabel = `${formatDateOnly(minDate)} - ${formatDateOnly(maxDate)}`;
    }
  }

  // Bangun deskripsi rekapan berdasarkan filter
  const recapParts: string[] = [];
  const { statusFilter, timeFilter, paymentFilter } = payload.filters;

  const allFiltersOff =
    (!statusFilter || statusFilter === "all") &&
    (!timeFilter || timeFilter === "all") &&
    (!paymentFilter || paymentFilter === "all");

  if (allFiltersOff) {
    recapParts.push("Semua");
  } else {
    if (paymentFilter && paymentFilter !== "all") {
      recapParts.push(`Metode Pembayaran ${paymentFilter}`);
    }

    if (statusFilter && statusFilter !== "all") {
      let statusLabel = statusFilter;
      const v = statusFilter.toLowerCase();
      if (v === "success") statusLabel = "Sukses";
      else if (v === "failed") statusLabel = "Gagal";
      else if (v === "cancelled") statusLabel = "Batal";
      recapParts.push(`Status ${statusLabel}`);
    }

    if (timeFilter && timeFilter !== "all") {
      let waktuLabel = timeFilter;
      if (timeFilter === "today") waktuLabel = "Hari Ini";
      else if (timeFilter === "yesterday") waktuLabel = "Kemarin";
      recapParts.push(`Waktu ${waktuLabel}`);
    }
  }

  const recapLabel = recapParts.length > 0 ? recapParts.join(" | ") : "Semua";

  const penjagaName =
    payload.cashierName && payload.cashierName.trim().length > 0
      ? payload.cashierName
      : "-";
  // Blok info kiri dengan label tebal dan titik dua sejajar
  const infoLabels = ["Outlet", "Penjaga", "Tanggal", "Rekapan"];
  const infoValues = [outletName, penjagaName, tanggalLabel, recapLabel];
  const infoFontSize = 11;

  // Hitung lebar maksimum label untuk menyelaraskan titik dua
  let maxLabelWidth = 0;
  infoLabels.forEach((lbl) => {
    const w = fontBold.widthOfTextAtSize(lbl, infoFontSize);
    if (w > maxLabelWidth) maxLabelWidth = w;
  });

  const infoStartX = 40;
  const colonX = infoStartX + maxLabelWidth + 4; // posisi titik dua
  const valueX = colonX + 6; // sedikit jarak setelah titik dua

  infoLabels.forEach((lbl, idx) => {
    const val = infoValues[idx] ?? "-";

    // Label tebal
    page.drawText(lbl, {
      x: infoStartX,
      y: cursorY,
      size: infoFontSize,
      font: fontBold,
      color: rgb(0, 0, 0),
    });

    // Titik dua rata kolom
    page.drawText(":", {
      x: colonX,
      y: cursorY,
      size: infoFontSize,
      font: fontRegular,
      color: rgb(0, 0, 0),
    });

    // Nilai
    page.drawText(String(val), {
      x: valueX,
      y: cursorY,
      size: infoFontSize,
      font: fontRegular,
      color: rgb(0, 0, 0),
    });

    cursorY -= infoFontSize + 5;
  });

  // Sedikit jarak dan heading "Hasil:" sebelum tabel
  cursorY -= 6;
  page.drawText("Hasil:", {
    x: infoStartX,
    y: cursorY,
    size: 11,
    font: fontBold,
    color: rgb(0, 0, 0),
  });
  // Sedikit jarak ekstra antara label "Hasil:" dan header tabel
  // Diset agar garis atas header berada dekat dengan teks "Hasil:"
  cursorY -= 12;

  // Setelah label "Hasil:", langsung lanjut ke tabel

  // Table header
  const startX = 40;
  // Lebar kolom disesuaikan agar teks tidak saling menimpa
  // Urutan kolom: No, ID Transaksi, Tanggal, Metode, Status, Subtotal
  // Total lebar tabel dibuat sama dengan lebar antara margin (pageWidth - 80)
  // Metode dipersempit, ID Transaksi diperlebar agar simetris kiri-kanan
  const colWidths = [30, 200, 90, 50, 70, 75]; // 30+200+90+50+70+75 = 515
  const tableWidth = colWidths.reduce((a, b) => a + b, 0);
  const headers = [
    "No",
    "ID Transaksi",
    "Tanggal",
    "Metode",
    "Status",
    "Subtotal",
  ];

  // Hitung posisi batas kolom (untuk garis vertikal)
  const columnXs: number[] = [startX];
  for (let i = 0; i < colWidths.length; i++) {
    const prev = columnXs[columnXs.length - 1];
    columnXs.push(prev + colWidths[i]);
  }

  // Background tipis untuk header tabel dengan lebar pas tabel
  const headerRectHeight = 24;
  // Kotak header dimulai sedikit di bawah cursorY dan berakhir tepat di cursorY
  // sehingga garis paling atas header sejajar dengan area setelah teks "Hasil:"
  const headerRectY = cursorY - headerRectHeight;
  page.drawRectangle({
    x: startX,
    y: headerRectY,
    width: tableWidth,
    height: headerRectHeight,
    color: rgb(0.95, 0.95, 0.95),
  });

  // Teks header - rata tengah di dalam kolom (horizontal & vertical)
  let headerX = startX;
  headers.forEach((h, idx) => {
    const font = fontBold;
    const cellWidth = colWidths[idx];
    const textWidth = font.widthOfTextAtSize(h, 10);
    const centeredX = headerX + (cellWidth - textWidth) / 2;
    const headerTextY = headerRectY + (headerRectHeight - 10) / 2; // 10 = font size
    page.drawText(h, {
      x: centeredX,
      y: headerTextY,
      size: 10,
      font,
      color: rgb(0, 0, 0),
    });
    headerX += colWidths[idx];
  });

  // Garis vertikal pada header
  columnXs.forEach((xPos) => {
    page.drawLine({
      start: { x: xPos, y: headerRectY },
      end: { x: xPos, y: headerRectY + headerRectHeight },
      thickness: 0.5,
      color: rgb(0, 0, 0),
    });
  });

  // Garis horizontal di atas header, selebar tabel (menyatu dengan area di bawah "Hasil:")
  const headerTopY = headerRectY + headerRectHeight;
  page.drawLine({
    start: { x: startX, y: headerTopY },
    end: { x: startX + tableWidth, y: headerTopY },
    thickness: 1,
    color: rgb(0, 0, 0),
  });

  // Pindahkan cursor tepat ke bawah header
  cursorY = headerRectY;
  // Garis horizontal di bawah header, selebar tabel
  page.drawLine({
    start: { x: startX, y: cursorY },
    end: { x: startX + tableWidth, y: cursorY },
    thickness: 1,
    color: rgb(0, 0, 0),
  });
  // Jangan beri jarak ekstra; body akan mulai tepat di bawah garis ini

  const formatter = new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
  });

  // Data transaksi yang akan dirender di tabel
  // NOTE: Sebelumnya sempat digandakan 50x untuk testing pagination.
  //       Sekarang dikembalikan ke data asli tanpa pelipatan.
  const rows = payload.transactions ?? [];

  // Untuk keperluan testing: gandakan data transaksi 50x
  // const baseRows = payload.transactions ?? [];
  // const rows = Array.from({ length: 50 }, () => baseRows).flat();

  // Pagination:
  // - Halaman pertama: maksimal 21 baris data
  // - Halaman ke-2 dan seterusnya: maksimal 33 baris data
  const maxRowsFirstPage = 21;
  const maxRowsOtherPages = 33;
  let currentMaxRowsPerPage = maxRowsFirstPage;
  let rowsOnCurrentPage = 0;
  let isFirstPageForTable = true;

  rows.forEach((tx, index) => {
    if (rowsOnCurrentPage >= currentMaxRowsPerPage) {
      // Halaman baru untuk sisa data: tanpa logo & info, hanya header tabel
      page = pdfDoc.addPage([595.28, 841.89]);
      cursorY = 800;

      // Gambar kembali header tabel di halaman baru
      const headerRectHeight2 = 24;
      const headerRectY2 = cursorY - headerRectHeight2;
      page.drawRectangle({
        x: startX,
        y: headerRectY2,
        width: tableWidth,
        height: headerRectHeight2,
        color: rgb(0.95, 0.95, 0.95),
      });

      // Teks header rata tengah
      let headerX2 = startX;
      headers.forEach((h, idx) => {
        const cellWidth = colWidths[idx];
        const textWidth = fontBold.widthOfTextAtSize(h, 10);
        const centeredX = headerX2 + (cellWidth - textWidth) / 2;
        const headerTextY2 = headerRectY2 + (headerRectHeight2 - 10) / 2;
        page.drawText(h, {
          x: centeredX,
          y: headerTextY2,
          size: 10,
          font: fontBold,
          color: rgb(0, 0, 0),
        });
        headerX2 += colWidths[idx];
      });

      // Garis vertikal header
      columnXs.forEach((xPos) => {
        page.drawLine({
          start: { x: xPos, y: headerRectY2 },
          end: { x: xPos, y: headerRectY2 + headerRectHeight2 },
          thickness: 0.5,
          color: rgb(0, 0, 0),
        });
      });

      // Garis horizontal atas dan bawah header
      const headerTopY2 = headerRectY2 + headerRectHeight2;
      page.drawLine({
        start: { x: startX, y: headerTopY2 },
        end: { x: startX + tableWidth, y: headerTopY2 },
        thickness: 1,
        color: rgb(0, 0, 0),
      });

      cursorY = headerRectY2;
      page.drawLine({
        start: { x: startX, y: cursorY },
        end: { x: startX + tableWidth, y: cursorY },
        thickness: 1,
        color: rgb(0, 0, 0),
      });

      rowsOnCurrentPage = 0;
      isFirstPageForTable = false;
      currentMaxRowsPerPage = maxRowsOtherPages;
    }

    const date = new Date(tx.created_at);
    const tanggal = isNaN(date.getTime())
      ? "-"
      : date.toLocaleString("id-ID", {
          day: "2-digit",
          month: "2-digit",
          year: "numeric",
          hour: "2-digit",
          minute: "2-digit",
        });

    const cells = [
      String(index + 1),
      tx.order_number || "-", // No. Transaksi
      tanggal, // Tanggal
      tx.payment_method || "-",
      tx.status || "-",
      formatter.format(tx.total ?? 0),
    ];

    // Definisikan tinggi baris yang konsisten
    const rowHeight = 22;
    // Garis atas baris tepat di posisi cursorY (yang sudah berada di bawah header)
    const rowTopY = cursorY; // garis atas baris ini
    const rowBottomY = rowTopY - rowHeight; // garis bawah baris ini

    // Posisi teks di tengah tinggi baris (baseline di tengah secara visual)
    // rowBottomY adalah garis bawah baris; tinggi font ~9
    const textBaselineY = rowBottomY + (rowHeight - 9) / 2;

    let colX = startX;
    cells.forEach((val, idx) => {
      const font = fontRegular;
      const cellWidth = colWidths[idx];
      const text = String(val);
      const textWidth = font.widthOfTextAtSize(text, 9);
      const centeredX = colX + (cellWidth - textWidth) / 2;

      page.drawText(text, {
        x: centeredX,
        y: textBaselineY,
        size: 9,
        font,
        color: rgb(0, 0, 0),
      });

      colX += cellWidth;
    });

    // Garis vertikal untuk baris ini (dari garis atas sampai garis bawah baris)
    columnXs.forEach((xPos) => {
      page.drawLine({
        start: { x: xPos, y: rowBottomY },
        end: { x: xPos, y: rowTopY },
        thickness: 0.5,
        color: rgb(0, 0, 0),
      });
    });

    // Garis horizontal di bawah baris, selebar tabel
    page.drawLine({
      start: { x: startX, y: rowBottomY },
      end: { x: startX + tableWidth, y: rowBottomY },
      thickness: 0.8,
      color: rgb(0, 0, 0),
    });

    // Pindahkan cursor ke bawah untuk baris selanjutnya
    cursorY = rowBottomY;
    rowsOnCurrentPage += 1;
  });

  // Baris ringkasan total & rata-rata di bawah data terakhir (hanya di halaman terakhir)
  if (rows.length > 0) {
    const grandTotal = rows.reduce((sum, tx) => sum + (tx.total ?? 0), 0);
    const count = rows.length;
    const average = count > 0 ? grandTotal / count : 0;
    const rowHeight = 22;
    const font = fontBold;

    // ----- Baris TOTAL -----
    let summaryTopY = cursorY; // tepat di bawah baris terakhir
    let summaryBottomY = summaryTopY - rowHeight;

    // Lebar gabungan 5 kolom pertama (No sampai Status)
    const mergedWidth = columnXs[5] - startX;
    const totalLabel = "Total";
    const totalLabelWidth = font.widthOfTextAtSize(totalLabel, 10);
    const totalLabelX = startX + (mergedWidth - totalLabelWidth) / 2;
    let textBaselineY = summaryBottomY + (rowHeight - 10) / 2;

    // Teks label "Total" di tengah 5 kolom pertama
    page.drawText(totalLabel, {
      x: totalLabelX,
      y: textBaselineY,
      size: 10,
      font,
      color: rgb(0, 0, 0),
    });

    // Teks grand total di kolom terakhir (Subtotal)
    const lastColX = columnXs[5];
    const lastColWidth = colWidths[5];
    const totalText = formatter.format(grandTotal);
    const totalTextWidth = font.widthOfTextAtSize(totalText, 10);
    let totalTextX = lastColX + (lastColWidth - totalTextWidth) / 2;

    page.drawText(totalText, {
      x: totalTextX,
      y: textBaselineY,
      size: 10,
      font,
      color: rgb(0, 0, 0),
    });

    // Garis vertikal untuk baris TOTAL
    [startX, columnXs[5], columnXs[columnXs.length - 1]].forEach((xPos) => {
      page.drawLine({
        start: { x: xPos, y: summaryBottomY },
        end: { x: xPos, y: summaryTopY },
        thickness: 0.5,
        color: rgb(0, 0, 0),
      });
    });

    // Garis horizontal atas & bawah untuk baris TOTAL
    page.drawLine({
      start: { x: startX, y: summaryTopY },
      end: { x: startX + tableWidth, y: summaryTopY },
      thickness: 0.8,
      color: rgb(0, 0, 0),
    });

    page.drawLine({
      start: { x: startX, y: summaryBottomY },
      end: { x: startX + tableWidth, y: summaryBottomY },
      thickness: 0.8,
      color: rgb(0, 0, 0),
    });

    // ----- Baris RATA-RATA -----
    const avgTopY = summaryBottomY;
    const avgBottomY = avgTopY - rowHeight;
    textBaselineY = avgBottomY + (rowHeight - 10) / 2;

    const avgLabel = "Rata-rata";
    const avgLabelWidth = font.widthOfTextAtSize(avgLabel, 10);
    const avgLabelX = startX + (mergedWidth - avgLabelWidth) / 2;

    page.drawText(avgLabel, {
      x: avgLabelX,
      y: textBaselineY,
      size: 10,
      font,
      color: rgb(0, 0, 0),
    });

    const avgText = formatter.format(average);
    const avgTextWidth = font.widthOfTextAtSize(avgText, 10);
    const avgTextX = lastColX + (lastColWidth - avgTextWidth) / 2;

    page.drawText(avgText, {
      x: avgTextX,
      y: textBaselineY,
      size: 10,
      font,
      color: rgb(0, 0, 0),
    });

    // Garis vertikal untuk baris RATA-RATA
    [startX, columnXs[5], columnXs[columnXs.length - 1]].forEach((xPos) => {
      page.drawLine({
        start: { x: xPos, y: avgBottomY },
        end: { x: xPos, y: avgTopY },
        thickness: 0.5,
        color: rgb(0, 0, 0),
      });
    });

    // Garis horizontal atas & bawah untuk baris RATA-RATA
    page.drawLine({
      start: { x: startX, y: avgTopY },
      end: { x: startX + tableWidth, y: avgTopY },
      thickness: 0.8,
      color: rgb(0, 0, 0),
    });

    page.drawLine({
      start: { x: startX, y: avgBottomY },
      end: { x: startX + tableWidth, y: avgBottomY },
      thickness: 0.8,
      color: rgb(0, 0, 0),
    });

    cursorY = avgBottomY;
  }

  // Nomor halaman dinamis di pojok kanan bawah untuk setiap halaman
  const allPages = pdfDoc.getPages();
  const pageNumberSize = 10;
  allPages.forEach((p, idx) => {
    const numText = String(idx + 1);
    const numWidth = fontRegular.widthOfTextAtSize(numText, pageNumberSize);
    const pw = p.getWidth();
    const pageNumberX = pw - 40 - numWidth; // margin kanan 40
    const pageNumberY = 30; // sedikit di atas margin bawah

    p.drawText(numText, {
      x: pageNumberX,
      y: pageNumberY,
      size: pageNumberSize,
      font: fontRegular,
      color: rgb(0, 0, 0),
    });
  });

  return pdfDoc.save();
}
