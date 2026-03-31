"use client";

import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "../../contexts/AuthContext";
import { useCashierState } from "../StateContext";
import { notifyWithVibration } from "../utils/notificationUtils";
import { generateTransactionNumber } from "../utils/transactionGenerator";
import SaveTransactionLoadingProgressModal from "../components/SaveTransactionLoadingProgressModal";
import { loadPrinterSettings } from "../utils/printerUtilsUpdated";
import SuratJalanSuccessModal from "../components/SuratJalanSuccessModal";
import { Combobox, ComboboxButton, ComboboxInput, ComboboxOption, ComboboxOptions, Transition } from "@headlessui/react";
import { Check, ChevronDown, ChevronsUpDown } from "lucide-react";
import { Fragment } from "react";

interface ReceiptData {
  header: string;
  date: string;
  items: Array<{ name: string; qty: number; price: number }>;
  total: number;
  footer: string;
  paymentMethod?: string;
  change?: number;
}

// Helper konversi HEX -> RGB untuk jsPDF
const hexToRgb = (hex?: string): [number, number, number] | null => {
  if (!hex) return null;
  let value = hex.trim();
  if (value.startsWith("#")) value = value.slice(1);
  if (value.length === 3) {
    value = value
      .split("")
      .map((c) => c + c)
      .join("");
  }
  if (value.length !== 6) return null;
  const r = parseInt(value.slice(0, 2), 16);
  const g = parseInt(value.slice(2, 4), 16);
  const b = parseInt(value.slice(4, 6), 16);
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return null;
  return [r, g, b];
};

// Helper untuk generate Surat Jalan + Invoice PDF (warehouse -> outlet)
const generateSuratJalanPdf = async (opts: {
  warehouseSaleId: string;
  outletName: string;
  items: {
    sku?: string;
    code?: string;
    name: string;
    unit: string;
    qty: number;
    price?: number;
  }[];
  saleDate?: string; // ISO
  transactionNumber?: string; // No Transaksi untuk nama file
  headerBgColorHex?: string;
  headerTextColorHex?: string;
  shippingVia?: string;
  shippingCost?: number;
  invoiceNumber?: string;
  paymentBankName?: string;
  paymentAccountNumber?: string;
  paymentAccountName?: string;
  buyerPhone?: string;
}) => {
  const {
    warehouseSaleId,
    outletName,
    items,
    saleDate,
    transactionNumber,
    headerBgColorHex,
    headerTextColorHex,
    shippingVia,
    shippingCost,
    invoiceNumber,
    paymentBankName,
    paymentAccountNumber,
    paymentAccountName,
    buyerPhone,
  } = opts;

  const doc = new jsPDF("p", "mm", "a4");
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  // Logo kiri atas
  let logoDataUrl: string | null = null;
  try {
    const res = await fetch("/images/dawa-logo-1.png");
    if (res.ok) {
      const blob = await res.blob();
      logoDataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result as string);
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(blob);
      });
    }
  } catch {
    // jika gagal load logo, abaikan saja
  }

  const tanggal = saleDate
    ? new Date(saleDate).toLocaleDateString("id-ID", {
      day: "2-digit",
      month: "long",
      year: "numeric",
    })
    : new Date().toLocaleDateString("id-ID", {
      day: "2-digit",
      month: "long",
      year: "numeric",
    });

  // Tentukan No Transaksi untuk nama file, pakai transactionNumber dari frontend
  // dan pastikan prefix-nya 'S'
  let noTransaksiRaw = (transactionNumber || "").toString().trim();

  if (!noTransaksiRaw) {
    // fallback kalau tidak ada: gunakan warehouseSaleId saja
    noTransaksiRaw = warehouseSaleId;
  }

  let noTransaksi = noTransaksiRaw;
  if (!noTransaksi.startsWith("S")) {
    // Kalau format sebelumnya misalnya D-... atau C-..., ganti huruf depan menjadi S
    if (noTransaksi.length > 0) {
      noTransaksi = "S" + noTransaksi.slice(1);
    } else {
      noTransaksi = "S";
    }
  }

  // Bersihkan karakter yang tidak valid untuk nama file
  const safeNoTransaksi = noTransaksi.replace(/[\\/:*?"<>|]/g, "-");

  // --- PDF 1: SURAT JALAN ---
  const docSurat = new jsPDF("p", "mm", "a4");
  // --- PDF 2: INVOICE ---
  const docInvoice = new jsPDF("p", "mm", "a4");

  // Define shared constants and variables first
  const headerBgRgb = hexToRgb(headerBgColorHex || "#0070c0") || [0, 112, 192];
  const headerTextRgb = hexToRgb(headerTextColorHex || "#ffffff") || [255, 255, 255];

  const rowsPerPage = 30;

  // Calculate derived values
  const totalItems = Array.isArray(items) ? items.length : 0;

  // shippingCost cleanup
  const shippingCostNumber = shippingCost != null
    ? (() => {
      const digits = shippingCost.toString().replace(/[^0-9]/g, "");
      if (!digits) return 0;
      const parsed = Number(digits);
      return Number.isFinite(parsed) ? parsed : 0;
    })()
    : 0;

  // Calculate totals
  const totalItemsAmount = Array.isArray(items)
    ? items.reduce((sum, it) => {
      const qty = it?.qty != null ? Number(it.qty) : 0;
      const price = it?.price != null ? Number(it.price) : 0;
      return sum + qty * price;
    }, 0)
    : 0;

  const hasShippingRow = !!shippingCostNumber || (shippingVia && shippingVia.trim().length > 0);
  const hasTotalRow = totalItemsAmount > 0 || !!shippingCostNumber;

  const shippingRowGlobalIndex = hasShippingRow ? totalItems : null;
  const totalRowGlobalIndex = hasTotalRow ? totalItems + (hasShippingRow ? 1 : 0) : null;
  const totalLogicalRows = totalItems + (hasShippingRow ? 1 : 0) + (hasTotalRow ? 1 : 0);

  // Footer Constants
  const colWidth = pageWidth / 3;
  const signGap = 25;
  const lineHalfWidth = 20;
  const minBottomPadding = 15;


  // Set fungsi drawHeader context-aware untuk docSurat
  const drawHeaderSurat = (d: jsPDF) => {
    // Logo di kiri
    const logoX = 15;
    const logoY = 20;
    const logoW = 40;
    const logoH = 35;
    if (logoDataUrl) {
      d.addImage(logoDataUrl, "PNG", logoX, logoY, logoW, logoH);
    }

    // Background header di kanan logo (band warna)
    const headerBandX = logoX + logoW + 5;
    const headerBandY = 18;
    const headerBandW = pageWidth - headerBandX - 21;
    const headerBandH = 36;
    d.setFillColor(headerBgRgb[0], headerBgRgb[1], headerBgRgb[2]);
    d.rect(headerBandX, headerBandY, headerBandW, headerBandH, "F");

    d.setFont("helvetica", "bold");
    d.setTextColor(headerTextRgb[0], headerTextRgb[1], headerTextRgb[2]);

    d.setFontSize(16);
    d.text("SURAT JALAN", pageWidth / 2, 30, { align: "center" });

    d.setFontSize(12);
    d.text("DAWA MINUMAN REMPAH", pageWidth / 2, 37, { align: "center" });

    // Header baris bawah:
    // - Jika ada outletName & buyerPhone ->
    //     baris 1: outletName (mis. "Pembeli: BUDI")
    //     baris 2: No. Telp
    //     baris 3: tanggal
    // - Jika hanya outletName -> nama + tanggal
    // - Jika tidak ada outletName -> hanya tanggal sedikit dinaikkan
    if (outletName) {
      d.setFontSize(11);
      d.text(outletName, pageWidth / 2, 42, { align: "center" });

      let currentY = 47;
      d.setFont("helvetica", "normal");
      d.setFontSize(9.5);

      if (buyerPhone) {
        const phoneLine = `No. Telp: ${buyerPhone}`;
        d.text(phoneLine, pageWidth / 2, currentY, { align: "center" });
        currentY += 5;
      }

      d.setFontSize(10);
      d.text(tanggal, pageWidth / 2, currentY, { align: "center" });
    } else {
      // Jika tidak ada outletName, tanggal digeser sedikit naik agar proporsional
      d.setFont("helvetica", "normal");
      d.setFontSize(10);
      d.text(tanggal, pageWidth / 2, 45, { align: "center" });
    }
  };



  // Halaman Surat Jalan hanya tergantung jumlah item
  const totalSuratPages = Math.max(1, Math.ceil(totalItems / rowsPerPage));

  const renderTablePageSurat = (pageIndex: number) => {
    const start = pageIndex * rowsPerPage;
    const chunk = items.slice(start, start + rowsPerPage);

    drawHeaderSurat(docSurat);

    const body = chunk.map((it, idx) => [
      String(start + idx + 1),
      it?.sku || it?.code || "",
      it?.name || "",
      it?.unit || "",
      it?.qty != null ? String(it.qty) : "",
      "",
      "",
    ]);

    (autoTable as any)(docSurat, {
      head: [["No", "Kode Barang", "Nama Barang", "Satuan", "QTY", "CEK", "CEK"]],
      body,
      startY: 54,
      styles: {
        fontSize: 8,
        cellPadding: 1.2,
        lineColor: [0, 0, 0],
        lineWidth: 0.1,
      },
      headStyles: {
        // Header kolom selalu biru dengan teks putih
        fillColor: [0, 112, 192],
        textColor: [255, 255, 255],
        halign: "center",
      },
      columnStyles: {
        0: { halign: "center", cellWidth: 10 },
        1: { halign: "left", cellWidth: 30 },
        2: { halign: "left", cellWidth: 70 },
        3: { halign: "center", cellWidth: 20 },
        4: { halign: "center", cellWidth: 15 },
        5: { halign: "center", cellWidth: 15 },
        6: { halign: "center", cellWidth: 15 },
      },
      theme: 'grid',
    });
  };

  for (let pageIndex = 0; pageIndex < totalSuratPages; pageIndex++) {
    if (pageIndex > 0) docSurat.addPage();
    renderTablePageSurat(pageIndex);
  }

  // Footer tanda tangan untuk lembar Surat Jalan
  const lastYSurat = (docSurat as any).lastAutoTable?.finalY || 54;


  let footerYSurat = lastYSurat + 20;
  if (footerYSurat + signGap + minBottomPadding > pageHeight) {
    docSurat.addPage();
    footerYSurat = 40;
  }

  docSurat.setFontSize(9);
  docSurat.setTextColor(0, 0, 0);
  docSurat.text("Penerima", colWidth * 0.5, footerYSurat, { align: "center" });
  docSurat.text("Bagian Pengiriman", colWidth * 1.5, footerYSurat, {
    align: "center",
  });
  docSurat.text("Petugas Gudang", colWidth * 2.5, footerYSurat, {
    align: "center",
  });

  let lineOffsetYSurat = footerYSurat + signGap;
  docSurat.line(
    colWidth * 0.5 - lineHalfWidth,
    lineOffsetYSurat,
    colWidth * 0.5 + lineHalfWidth,
    lineOffsetYSurat
  );
  docSurat.line(
    colWidth * 1.5 - lineHalfWidth,
    lineOffsetYSurat,
    colWidth * 1.5 + lineHalfWidth,
    lineOffsetYSurat
  );
  docSurat.line(
    colWidth * 2.5 - lineHalfWidth,
    lineOffsetYSurat,
    colWidth * 2.5 + lineHalfWidth,
    lineOffsetYSurat
  );

  // =========================
  // LEMBAR INVOICE (setelah semua Surat Jalan)
  // =========================

  const drawInvoiceHeader = () => {
    // Logo di kiri
    const logoX = 15;
    const logoY = 20;
    const logoW = 40;
    const logoH = 35;
    if (logoDataUrl) {
      docInvoice.addImage(logoDataUrl, "PNG", logoX, logoY, logoW, logoH);
    }

    // Background header di kanan logo (band warna)
    const headerBandX = logoX + logoW + 5;
    const headerBandY = 18;
    const headerBandW = pageWidth - headerBandX - 23;
    const headerBandH = 36;
    docInvoice.setFillColor(headerBgColorHex ? hexToRgb(headerBgColorHex)![0] : 0, headerBgColorHex ? hexToRgb(headerBgColorHex)![1] : 112, headerBgColorHex ? hexToRgb(headerBgColorHex)![2] : 192);
    docInvoice.rect(headerBandX, headerBandY, headerBandW, headerBandH, "F");

    docInvoice.setFont("helvetica", "bold");
    docInvoice.setTextColor(headerTextColorHex ? hexToRgb(headerTextColorHex)![0] : 255, headerTextColorHex ? hexToRgb(headerTextColorHex)![1] : 255, headerTextColorHex ? hexToRgb(headerTextColorHex)![2] : 255);

    docInvoice.setFontSize(16);
    docInvoice.text("INVOICE", pageWidth / 2, 30, { align: "center" });

    docInvoice.setFontSize(12);
    docInvoice.text("DAWA MINUMAN REMPAH", pageWidth / 2, 37, { align: "center" });

    // Pola sama seperti Surat Jalan: outletName + optional No. Telp + tanggal
    if (outletName) {
      docInvoice.setFontSize(11);
      docInvoice.text(outletName, pageWidth / 2, 42, { align: "center" });

      let currentY = 47;
      docInvoice.setFont("helvetica", "normal");
      docInvoice.setFontSize(9.5);

      if (buyerPhone) {
        const phoneLine = `No. Telp: ${buyerPhone}`;
        docInvoice.text(phoneLine, pageWidth / 2, currentY, { align: "center" });
        currentY += 5;
      }

      docInvoice.setFontSize(10);
      docInvoice.text(tanggal, pageWidth / 2, currentY, { align: "center" });
    } else {
      docInvoice.setFont("helvetica", "normal");
      docInvoice.setFontSize(10);
      docInvoice.text(tanggal, pageWidth / 2, 45, { align: "center" });
    }
  };

  const totalInvoicePages = Math.max(1, Math.ceil(totalLogicalRows / rowsPerPage));

  const renderInvoicePage = (pageIndex: number) => {
    const pageRowStart = pageIndex * rowsPerPage;
    const pageRowEnd = Math.min(
      totalLogicalRows - 1,
      pageRowStart + rowsPerPage - 1
    );

    drawInvoiceHeader();

    const body: any[] = [];

    for (let rowIndex = pageRowStart; rowIndex <= pageRowEnd; rowIndex++) {
      // Baris item biasa
      if (rowIndex < totalItems) {
        const it = items[rowIndex];
        const qty = it?.qty != null ? Number(it.qty) : 0;
        const price = it?.price != null ? Number(it.price) : 0;
        const total = qty * price;

        body.push([
          String(rowIndex + 1),
          it?.sku || it?.code || "",
          it?.name || "",
          it?.unit || "",
          qty ? String(qty) : "",
          price ? `Rp ${price.toLocaleString("id-ID")}` : "",
          total ? `Rp ${total.toLocaleString("id-ID")}` : "",
        ]);
        continue;
      }

      // Baris biaya pengiriman tepat setelah item terakhir secara global
      if (
        hasShippingRow &&
        shippingRowGlobalIndex !== null &&
        rowIndex === shippingRowGlobalIndex
      ) {
        body.push([
          {
            content: "",
            colSpan: 5,
            styles: { lineWidth: 0, fillColor: undefined }, // area kiri tanpa border & tanpa background
          },
          { content: "Biaya Pengiriman", styles: { fillColor: undefined } },
          shippingCostNumber
            ? {
              content: `Rp ${shippingCostNumber.toLocaleString("id-ID")}`,
              styles: { fillColor: undefined },
            }
            : "",
        ] as any);
        continue;
      }

      // Baris Total Invoice di bawah biaya pengiriman (atau tepat setelah item jika tidak ada biaya pengiriman)
      if (
        hasTotalRow &&
        totalRowGlobalIndex !== null &&
        rowIndex === totalRowGlobalIndex
      ) {
        const grandTotal = totalItemsAmount + shippingCostNumber;
        body.push([
          {
            content: "",
            colSpan: 5,
            styles: { lineWidth: 0, fillColor: undefined }, // area kiri kosong tanpa border & background
          },
          { content: "Total Invoice", styles: { fillColor: undefined } },
          grandTotal
            ? {
              content: `Rp ${grandTotal.toLocaleString("id-ID")}`,
              styles: { fillColor: undefined },
            }
            : "",
        ] as any);
        continue;
      }
    }

    (autoTable as any)(docInvoice, {
      head: [
        [
          "No",
          "Kode Barang",
          "Nama Barang",
          "Satuan",
          "Qty",
          "Harga Satuan",
          "Harga Total",
        ],
      ],
      body,
      startY: 54,
      styles: {
        fontSize: 8,
        cellPadding: 1.2,
        lineColor: [0, 0, 0],
        lineWidth: 0.1,
      },
      headStyles: {
        // Header kolom invoice selalu biru dengan teks putih (konstan)
        fillColor: [0, 112, 192],
        textColor: [255, 255, 255],
        halign: "center",
      },
      columnStyles: {
        0: { halign: "center", cellWidth: 10 },
        1: { halign: "left", cellWidth: 25 },
        2: { halign: "left", cellWidth: 55 },
        3: { halign: "center", cellWidth: 18 },
        4: { halign: "center", cellWidth: 15 },
        5: { halign: "right", cellWidth: 25 },
        6: { halign: "right", cellWidth: 25 },
      },
      theme: 'grid',
    });
  };

  for (let pageIndex = 0; pageIndex < totalInvoicePages; pageIndex++) {
    if (pageIndex > 0) docInvoice.addPage();
    renderInvoicePage(pageIndex);
  }

  // Posisi dasar setelah tabel invoice terakhir
  let lastTableYInvoice = (docInvoice as any).lastAutoTable?.finalY || 54;
  let lastContentYInvoice = lastTableYInvoice;

  // =========================
  // Blok PEMBAYARAN (hanya jika ada info bank)
  // =========================

  const hasPaymentInfo =
    !!(paymentBankName && paymentBankName.trim()) ||
    !!(paymentAccountNumber && paymentAccountNumber.trim()) ||
    !!(paymentAccountName && paymentAccountName.trim());

  if (hasPaymentInfo) {
    const lastInvoiceTable: any = (docInvoice as any).lastAutoTable;
    const tableObj = lastInvoiceTable?.table;

    let payBoxX: number;
    let payBoxW: number;

    // Kotak pembayaran disejajarkan dengan kolom kiri: No, Kode Barang, Nama Barang
    if (tableObj && tableObj.columns?.[0] && tableObj.columns?.[2]) {
      const colNo = tableObj.columns[0]; // No
      const colNamaBarang = tableObj.columns[2]; // Nama Barang
      payBoxX = colNo.x;
      payBoxW = colNamaBarang.x + colNamaBarang.width - colNo.x;
    } else {
      // fallback bila struktur kolom berubah: pakai sisi kanan halaman
      payBoxW = pageWidth * 0.45;
      payBoxX = pageWidth - payBoxW - 15;
    }

    const headerHeight = 6;
    const lineHeight = 5;
    const boxPaddingY = 2;
    const linesCount = 3; // Nama Bank, No. Rek, Nama
    const payBoxH =
      headerHeight + boxPaddingY + linesCount * lineHeight + boxPaddingY;

    let payBoxY = lastTableYInvoice + 6;

    if (payBoxY + payBoxH > pageHeight - minBottomPadding) {
      docInvoice.addPage();
      payBoxY = 40;
    }

    // Gambar border luar
    docInvoice.setDrawColor(0, 0, 0);
    docInvoice.rect(payBoxX, payBoxY, payBoxW, payBoxH);

    // Header biru "PEMBAYARAN"
    docInvoice.setFillColor(0, 112, 192);
    docInvoice.rect(payBoxX, payBoxY, payBoxW, headerHeight, "F");

    docInvoice.setFont("helvetica", "bold");
    docInvoice.setFontSize(9);
    docInvoice.setTextColor(0, 0, 0);
    docInvoice.text("PEMBAYARAN", payBoxX + 2, payBoxY + headerHeight - 1.5);

    // Isi detail pembayaran (tebal)
    docInvoice.setFont("helvetica", "bold");
    docInvoice.setFontSize(8);

    const contentStartY = payBoxY + headerHeight + boxPaddingY + 1;
    let lineY = contentStartY;

    const bankNameLine = `NAMA BANK : ${(paymentBankName || "-").toString().trim() || "-"
      }`;
    const accountNumberLine = `NO. REK : ${(paymentAccountNumber || "-").toString().trim() || "-"
      }`;
    const accountNameLine = `NAMA : ${(paymentAccountName || "-").toString().trim() || "-"
      }`;

    docInvoice.text(bankNameLine, payBoxX + 2, lineY);
    lineY += lineHeight;
    docInvoice.text(accountNumberLine, payBoxX + 2, lineY);
    lineY += lineHeight;
    docInvoice.text(accountNameLine, payBoxX + 2, lineY);

    // Update posisi konten terakhir supaya No Invoice, Via, dan footer di bawah kotak ini
    lastContentYInvoice = payBoxY + payBoxH;
  }

  // Tambahkan No Invoice dan teks Via Pengiriman di bawah tabel invoice terakhir (bukan bagian tabel)
  const invoiceNoText =
    invoiceNumber && invoiceNumber.trim().length > 0
      ? `No Invoice: ${invoiceNumber.trim()}`
      : "";

  if (invoiceNoText) {
    let invY = lastContentYInvoice + 6;
    if (invY + 4 > pageHeight - minBottomPadding) {
      docInvoice.addPage();
      invY = 40;
    }
    docInvoice.setFont("helvetica", "bold");
    docInvoice.setFontSize(11);
    docInvoice.setTextColor(0, 0, 0);
    docInvoice.text(invoiceNoText, 15, invY);
    lastContentYInvoice = invY;
  }

  const viaText =
    shippingVia && shippingVia.trim().length > 0
      ? `Via Pengiriman: ${shippingVia.trim()}`
      : "";

  if (viaText) {
    let viaY = lastContentYInvoice + 4;
    if (viaY + 4 > pageHeight - minBottomPadding) {
      // Kalau terlalu dekat dengan bawah halaman, pindahkan ke halaman baru
      docInvoice.addPage();
      viaY = 40;
    }
    docInvoice.setFont("helvetica", "bold");
    docInvoice.setFontSize(11);
    docInvoice.setTextColor(0, 0, 0);
    docInvoice.text(viaText, 15, viaY);
    lastContentYInvoice = viaY;
  }


  const lastYInvoice = lastContentYInvoice;
  let footerYInvoice = lastYInvoice + 20;

  if (footerYInvoice + signGap + minBottomPadding > pageHeight) {
    docInvoice.addPage();
    footerYInvoice = 40;
  }

  docInvoice.setFontSize(9);
  docInvoice.text("Penerima", colWidth * 0.5, footerYInvoice, { align: "center" });
  docInvoice.text("Bagian Keuangan", colWidth * 1.5, footerYInvoice, { align: "center" });
  docInvoice.text("Petugas Gudang", colWidth * 2.5, footerYInvoice, { align: "center" });

  const lineOffsetYInvoice = footerYInvoice + signGap;
  docInvoice.line(colWidth * 0.5 - lineHalfWidth, lineOffsetYInvoice, colWidth * 0.5 + lineHalfWidth, lineOffsetYInvoice);
  docInvoice.line(colWidth * 1.5 - lineHalfWidth, lineOffsetYInvoice, colWidth * 1.5 + lineHalfWidth, lineOffsetYInvoice);
  docInvoice.line(colWidth * 2.5 - lineHalfWidth, lineOffsetYInvoice, colWidth * 2.5 + lineHalfWidth, lineOffsetYInvoice);

  // --- SAVE FILES ---

  // Generate data URL untuk kedua PDF dan kirim ke backend
  try {
    const suratJalanDataUrl = docSurat.output("datauristring");
    const invoiceDataUrl = docInvoice.output("datauristring");

    // Kirim Surat Jalan
    fetch("/api/warehouse/surat-jalan", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        warehouseSaleId,
        orderNumber: noTransaksi,
        pdfData: suratJalanDataUrl,
        pdfType: "surat_jalan", // Tambahkan tipe
      }),
    }).catch((err) => {
      console.error("Gagal mengirim Surat Jalan ke server:", err);
    });

    // Kirim Invoice
    fetch("/api/warehouse/surat-jalan", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        warehouseSaleId,
        orderNumber: noTransaksi,
        pdfData: invoiceDataUrl,
        pdfType: "invoice", // Tambahkan tipe
      }),
    }).catch((err) => {
      console.error("Gagal mengirim Invoice ke server:", err);
    });
  } catch (err) {
    console.error("Gagal menyiapkan data URL PDF:", err);
  }

  // Download 2 separate files
  docSurat.save(`Surat_Jalan_${safeNoTransaksi}.pdf`);
  docInvoice.save(`Invoice_${safeNoTransaksi}.pdf`);
};

export default function POSPage() {
  const router = useRouter();
  const [showPrinterWarning, setShowPrinterWarning] = useState(false);
  const { hasEverConnected } = useCashierState();
  const [sessionHasEverConnected, setSessionHasEverConnected] = useState<boolean>(false);
  const [showSuratJalanSuccess, setShowSuratJalanSuccess] = useState(false);
  const [suratJalanOutletName, setSuratJalanOutletName] = useState<string>("Outlet");
  const [suratJalanId, setSuratJalanId] = useState<string | null>(null);

  const fileToDataUrl = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        resolve(reader.result as string);
      };
      reader.onerror = () => {
        reject(reader.error || new Error("Gagal membaca file"));
      };
      reader.readAsDataURL(file);
    });
  };

  const checkPrinterConnected = () => {
    try {
      const settings = loadPrinterSettings();
      return !!(settings && settings.printerEnabled && settings.printerMac);
    } catch {
      return false;
    }
  };

  const guardPrintOrGoToSettings = (onContinue?: () => void) => {
    if (!checkPrinterConnected()) {
      const go = window.confirm(
        "Anda belum menghubungkan Printer!! pergi ke Pengaturan dan Setting printer nya"
      );
      if (go) {
        router.push("/central-kitchen-warehouse/settings");
      }
      return false;
    }
    if (onContinue) onContinue();
    return true;
  };
  // Loading state
  const [isLoading, setIsLoading] = useState(true);

  // POS States - semua state yang terkait POS
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [sortOption, setSortOption] = useState<
    "none" | "price_desc" | "price_asc" | "name_asc" | "name_desc"
  >("none");
  const [productViewMode, setProductViewMode] = useState<"grid" | "list">(
    "grid"
  );
  const [cartTotal, setCartTotal] = useState(0);
  const [cartItems, setCartItems] = useState<any[]>([]);
  const [showCartPage, setShowCartPage] = useState(false);
  // Barcode & Custom features removed
  const [showDraftModal, setShowDraftModal] = useState(false);
  const [showProductModal, setShowProductModal] = useState(false);
  // Validation error states
  const [cancelNoteError, setCancelNoteError] = useState("");
  const [payerNameError, setPayerNameError] = useState("");
  const [payerWhatsappError, setPayerWhatsappError] = useState("");
  const [outletError, setOutletError] = useState("");
  const [cancelNote, setCancelNote] = useState("");
  const [productNotes, setProductNotes] = useState("");
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<any>(null);
  const [productQuantity, setProductQuantity] = useState(0);
  const [products, setProducts] = useState<any[]>([]);
  const [categories, setCategories] = useState<{ id: string; name: string }[]>([]);
  const [productsLoading, setProductsLoading] = useState(true);
  const [categoriesLoading, setCategoriesLoading] = useState(true);
  const [warehouseSales, setWarehouseSales] = useState<any[]>([]);
  const [warehouseSalesLoading, setWarehouseSalesLoading] = useState(false);
  const [outlets, setOutlets] = useState<any[]>([]);
  const [outletsLoading, setOutletsLoading] = useState(false);
  const [selectedOutletId, setSelectedOutletId] = useState<string>("");
  const [outletQuery, setOutletQuery] = useState("");

  const filteredOutlets =
    outletQuery === ""
      ? outlets
      : outlets.filter((o) =>
        o.name
          .toLowerCase()
          .replace(/\s+/g, "")
          .includes(outletQuery.toLowerCase().replace(/\s+/g, ""))
      );
  const [orderNotes, setOrderNotes] = useState("");
  const [shippingVia, setShippingVia] = useState("");
  const [shippingCost, setShippingCost] = useState("");
  // Info pembayaran
  const [showPaymentInfoModal, setShowPaymentInfoModal] = useState(false);
  const [bankAccounts, setBankAccounts] = useState<any[]>([]);
  const [bankAccountsLoading, setBankAccountsLoading] = useState(false);
  const [selectedBankAccountId, setSelectedBankAccountId] = useState<string>("");
  const [selectedBankAccount, setSelectedBankAccount] = useState<any | null>(null);
  const [paymentInfoText, setPaymentInfoText] = useState<string>("");
  const [paymentInfoError, setPaymentInfoError] = useState<string>("");

  const [transactionDestinationType, setTransactionDestinationType] =
    useState<"outlet" | "umum">("outlet");

  const [showDestinationModal, setShowDestinationModal] = useState(false);

  const handleShippingCostChange = (rawValue: string) => {
    const digitsOnly = rawValue.replace(/[^0-9]/g, "");

    // Boleh kosong (hapus semua karakter)
    if (!digitsOnly) {
      setShippingCost("");
      return;
    }

    let parsed = parseInt(digitsOnly, 10);
    if (!Number.isFinite(parsed) || parsed < 0) {
      parsed = 0;
    }

    setShippingCost(parsed.toLocaleString("id-ID"));
  };

  const [showOutletModal, setShowOutletModal] = useState(false);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState("");
  const [showCashPayment, setShowCashPayment] = useState(false);
  const [cashAmount, setCashAmount] = useState("");
  const [cashInput, setCashInput] = useState("");
  const [showPaymentSuccess, setShowPaymentSuccess] = useState(false);
  const [successTransaction, setSuccessTransaction] = useState<any>(null);
  const [emailReceipt, setEmailReceipt] = useState("");
  const [whatsappReceipt, setWhatsappReceipt] = useState("");
  const [showPrePaymentForm, setShowPrePaymentForm] = useState(false);
  const [payerName, setPayerName] = useState("");
  const [payerWhatsapp, setPayerWhatsapp] = useState("");
  const [showAutoSaveNotification, setShowAutoSaveNotification] =
    useState(false);
  // Network state tracking
  const [isOnline, setIsOnline] = useState(true);
  const [networkError, setNetworkError] = useState(false);
  // Custom item success notification removed

  // Active draft tracking - prevents multiple drafts for single payment process
  const [activeDraftId, setActiveDraftId] = useState<string | null>(null);
  // Draft visibility management - controls which drafts appear in Draft Page UI
  const [draftVisibility, setDraftVisibility] = useState<{
    [key: string]: boolean;
  }>({});

  // Print progress modal states
  const [showPrintProgress, setShowPrintProgress] = useState(false);
  const [printProgress, setPrintProgress] = useState(0);
  const [printError, setPrintError] = useState<string | null>(null);
  // Save transaction overlay
  const [showSaveTxModal, setShowSaveTxModal] = useState(false);
  const [saveTxStatus, setSaveTxStatus] = useState<
    "loading" | "success" | "error"
  >("loading");
  const [saveTxError, setSaveTxError] = useState<string | undefined>();
  // Lock modal state when API indicates outlet is locked
  const [showLockModal, setShowLockModal] = useState(false);
  const [lockMessage, setLockMessage] = useState<string | undefined>(undefined);
  const [lockPayload, setLockPayload] = useState<any>(null);
  const [isClient, setIsClient] = useState(false);
  const [showStockErrorModal, setShowStockErrorModal] = useState(false);
  const [stockErrorType, setStockErrorType] = useState<
    "STOCK_ZERO" | "STOCK_INSUFFICIENT" | null
  >(null);
  const [stockErrorItems, setStockErrorItems] = useState<any[]>([]);

  const ensureBankAccountsLoaded = async () => {
    if (bankAccountsLoading || bankAccounts.length > 0) return;
    setBankAccountsLoading(true);
    try {
      const res = await fetch("/api/warehouse/wh-sale-bank-acc");
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.success && Array.isArray(json.data)) {
        setBankAccounts(json.data);
      } else {
        setBankAccounts([]);
      }
    } catch (err) {
      console.error("Gagal memuat data rekening bank warehouse:", err);
      setBankAccounts([]);
    } finally {
      setBankAccountsLoading(false);
    }
  };

  const handleImageSelect = (itemId: string, file: File | null) => {
    setCartItems((prev) =>
      prev.map((it) => {
        if (it.id !== itemId) return it;

        if (!file) {
          if (it.imagePreview) {
            URL.revokeObjectURL(it.imagePreview);
          }
          return {
            ...it,
            imageProof: null,
            imagePreview: null,
          };
        }

        const allowedMimeSubtypes = ["jpeg", "jpg", "png", "webp"];
        const type = file.type || ""; // contoh: image/jpeg
        const [mainType, subType] = type.split("/");

        let isAllowed = false;
        if (mainType === "image" && allowedMimeSubtypes.includes(subType)) {
          isAllowed = true;
        } else {
          const nameLower = file.name.toLowerCase();
          if (
            nameLower.endsWith(".jpeg") ||
            nameLower.endsWith(".jpg") ||
            nameLower.endsWith(".png") ||
            nameLower.endsWith(".webp")
          ) {
            isAllowed = true;
          }
        }

        if (!isAllowed) {
          if (typeof window !== "undefined") {
            window.alert(
              "Format file tidak didukung. Hanya gambar JPEG, JPG, PNG, atau WEBP yang diperbolehkan."
            );
          }
          return it;
        }

        if (it.imagePreview) {
          URL.revokeObjectURL(it.imagePreview);
        }

        return {
          ...it,
          imageProof: file,
          imagePreview: URL.createObjectURL(file),
        };
      })
    );
  };

  // State dari Context
  const {
    sidebarOpen,
    activeTab,
    setActiveTab,
    drafts,
    setDrafts,
    showDraftPage,
    setShowDraftPage,
    selectedDrafts,
    setSelectedDrafts,
    showMergeModal,
    setShowMergeModal,
  } = useCashierState();

  const { user } = useAuth();

  // Helper: format rupiah dengan 2 desimal
  const formatRupiah = (amount: number): string => {
    return amount.toLocaleString("id-ID", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  };

  // Helper: normalisasi nomor WA ke format +62
  const normalizeToPlus62 = (raw: string) => {
    if (!raw) return "";
    // hapus semua karakter non-digit dan non-plus
    let s = (raw || "").trim();
    // Jika mulai dengan +, keep it, else remove non-digits
    s = s.replace(/[^0-9+]/g, "");

    // Jika dimulai dengan +, ubah +62xxx sesuai kebutuhan
    if (s.startsWith("+")) {
      // jika +62 sudah ada, return
      if (s.startsWith("+62")) return s;
      // jika +0x atau +8x coba ambil angka setelah + dan normalisasi
      // fallback: ubah +xxx menjadi +62 + digits (but prefer to try replace leading +0 or +8)
      const digits = s.replace(/\D/g, "");
      if (digits.startsWith("62")) return `+${digits}`;
      // jika tidak bisa dipastikan, return +62 + digits terakhir (abaikan leading 0)
      const cleaned = digits.replace(/^0+/, "");
      return `+62${cleaned}`;
    }

    // Jika mulai dengan 0 (contoh: 0812...), ganti leading 0 -> +62
    if (s.startsWith("0")) {
      const cleaned = s.replace(/^0+/, "");
      return `+62${cleaned}`;
    }

    // Jika angka lainnya (mis. 812...), tambahkan +62 di depan
    const digitsOnly = s.replace(/\D/g, "");
    return `+62${digitsOnly}`;
  };

  // Function to make active draft visible when errors occur
  const makeDraftVisible = () => {
    if (activeDraftId) {
      const existingDrafts = JSON.parse(
        localStorage.getItem("posDrafts") || "[]"
      );
      const draftIndex = existingDrafts.findIndex(
        (d: any) => d.id === activeDraftId
      );
      if (draftIndex >= 0) {
        existingDrafts[draftIndex].isVisible = true;
        localStorage.setItem("posDrafts", JSON.stringify(existingDrafts));
        // Update drafts state to show the newly visible draft
        const visibleDrafts = existingDrafts.filter(
          (d: any) => d.isVisible !== false
        );
        setDrafts(visibleDrafts);
        console.log("Draft made visible:", existingDrafts[draftIndex]);
      }
    }
  };

  // Function to hide active draft during payment process
  const hideActiveDraft = () => {
    if (activeDraftId) {
      const existingDrafts = JSON.parse(
        localStorage.getItem("posDrafts") || "[]"
      );
      const draftIndex = existingDrafts.findIndex(
        (d: any) => d.id === activeDraftId
      );
      if (draftIndex >= 0) {
        existingDrafts[draftIndex].isVisible = false;
        localStorage.setItem("posDrafts", JSON.stringify(existingDrafts));
        // Update drafts state to hide the draft
        const visibleDrafts = existingDrafts.filter(
          (d: any) => d.isVisible !== false
        );
        setDrafts(visibleDrafts);
        console.log("Draft hidden:", existingDrafts[draftIndex]);
      }
    }
  };

  // Draft Management Functions
  const saveDraft = () => {
    // Don't create draft if cart is empty or total is zero
    if (cartItems.length === 0 || cartTotal === 0) return;

    const existingDrafts = JSON.parse(
      localStorage.getItem("posDrafts") || "[]"
    );

    // Determine draft ID - use existing or create new
    const draftId = activeDraftId || Date.now().toString();
    const draftData = {
      id: draftId,
      timestamp: activeDraftId
        ? existingDrafts.find((d: any) => d.id === draftId)?.timestamp ||
        new Date().toISOString()
        : new Date().toISOString(),
      isVisible: false, // Draft is transparent during payment process
      cartItems: [...cartItems],
      cartTotal,
      payerName,
      payerWhatsapp,
      orderNotes,
      paymentStep: getCurrentPaymentStep(),
    };

    // Check for existing draft with same ID to update
    const existingDraftIndex = existingDrafts.findIndex(
      (d: any) => d.id === draftId
    );
    if (existingDraftIndex >= 0) {
      // Update existing draft (same payment process)
      existingDrafts[existingDraftIndex] = draftData;
    } else {
      // Create new draft (new payment process)
      existingDrafts.unshift(draftData);
      setActiveDraftId(draftId); // Set as active draft
    }

    localStorage.setItem("posDrafts", JSON.stringify(existingDrafts));
    // Update drafts state to hide invisible drafts
    const visibleDrafts = existingDrafts.filter(
      (d: any) => d.isVisible !== false
    );
    setDrafts(visibleDrafts);

    // Show notification only for new drafts, not updates
    if (!activeDraftId) {
      setShowAutoSaveNotification(true);
      setTimeout(() => setShowAutoSaveNotification(false), 3000);
    }
  };

  const getCurrentPaymentStep = () => {
    if (showCashPayment) return "cash-payment";
    if (showPaymentModal) return "payment-method";
    if (showPrePaymentForm) return "pre-payment";
    return "items";
  };

  const loadDraft = (draftId: string) => {
    const existingDrafts = JSON.parse(
      localStorage.getItem("posDrafts") || "[]"
    );
    const draft = existingDrafts.find((d: any) => d.id === draftId);

    if (!draft) return false;

    // Check if there's already a payment in progress
    if (
      cartItems.length > 0 ||
      showPrePaymentForm ||
      showPaymentModal ||
      showCashPayment
    ) {
      const confirm = window.confirm(
        "Selesaikan Proses Pembayaran yang sedang anda lakukan Baru lanjut ke Proses Pembayaran Ini!"
      );
      if (!confirm) return false;
    }

    // Load draft data
    setCartItems(draft.cartItems || []);
    setCartTotal(draft.cartTotal || 0);
    setPayerName(draft.payerName || "");
    setPayerWhatsapp(draft.payerWhatsapp || "");
    setOrderNotes(draft.orderNotes || "");

    // Restore to the correct payment step
    const step = draft.paymentStep || "items";
    setShowPrePaymentForm(step === "pre-payment");
    setShowPaymentModal(step === "payment-method");
    setShowCashPayment(step === "cash-payment");

    // Set this as active draft - will update instead of creating new
    setActiveDraftId(draftId);

    // Remove draft from storage (since it's being loaded/edited)
    const updatedDrafts = existingDrafts.filter((d: any) => d.id !== draftId);
    localStorage.setItem("posDrafts", JSON.stringify(updatedDrafts));
    // Update drafts state to hide the loaded draft
    const visibleDrafts = updatedDrafts.filter(
      (d: any) => d.isVisible !== false
    );
    setDrafts(visibleDrafts);

    return true;
  };

  const deleteDraft = (draftId: string) => {
    const existingDrafts = JSON.parse(
      localStorage.getItem("posDrafts") || "[]"
    );
    const updatedDrafts = existingDrafts.filter(
      (d: any) => d.id !== draftId
    );
    localStorage.setItem("posDrafts", JSON.stringify(updatedDrafts));
    // Update drafts state to show only visible drafts
    const visibleDrafts = updatedDrafts.filter(
      (d: any) => d.isVisible !== false
    );
    setDrafts(visibleDrafts);
  };

  // Load drafts on component mount
  useEffect(() => {
    const savedDrafts = JSON.parse(localStorage.getItem("posDrafts") || "[]");
    // Check if a draft was made visible after page reload
    const draftMadeVisible = localStorage.getItem("draftMadeVisible");
    const lastVisibleDraftId = localStorage.getItem("lastVisibleDraftId");
    if (draftMadeVisible === "true" && lastVisibleDraftId) {
      // Find and ensure the draft is visible
      const draftIndex = savedDrafts.findIndex(
        (d: any) => d.id === lastVisibleDraftId
      );
      if (draftIndex >= 0) {
        savedDrafts[draftIndex].isVisible = true;
        localStorage.setItem("posDrafts", JSON.stringify(savedDrafts));
        // Update drafts state to show the newly visible draft
        const visibleDrafts = savedDrafts.filter(
          (d: any) => d.isVisible !== false
        );
        setDrafts(visibleDrafts);
        console.log("Draft made visible:", savedDrafts[draftIndex]);
      }
      // Clear the flags
      localStorage.removeItem("draftMadeVisible");
      localStorage.removeItem("lastVisibleDraftId");
    }
    // After page refresh, ensure all valid drafts are visible
    // This fixes the issue where drafts stay hidden after refresh
    let hasChanges = false;
    savedDrafts.forEach((draft: any) => {
      if (
        draft &&
        draft.id &&
        draft.timestamp &&
        Array.isArray(draft.cartItems) &&
        draft.cartItems.length > 0 &&
        typeof draft.cartTotal === "number" &&
        draft.cartTotal > 0
      ) {
        if (draft.isVisible === false) {
          draft.isVisible = true;
          hasChanges = true;
        }
      }
    });
    if (hasChanges) {
      localStorage.setItem("posDrafts", JSON.stringify(savedDrafts));
    }
    // Filter out corrupted drafts, empty drafts
    const validDrafts = savedDrafts.filter((draft: any) => {
      // Check all required fields exist
      if (!draft || !draft.id || !draft.timestamp) return false;
      // Check cartItems exists and is not empty
      if (!Array.isArray(draft.cartItems) || draft.cartItems.length === 0)
        return false;
      // Check cartTotal exists and is greater than 0
      if (typeof draft.cartTotal !== "number" || draft.cartTotal <= 0)
        return false;
      return true;
    });
    // Update state with all valid drafts (they're all visible now)
    setDrafts(validDrafts);

    // Always save the cleaned version to prevent empty drafts from persisting
    localStorage.setItem("posDrafts", JSON.stringify(savedDrafts));
    // Also clean the old "drafts" key if it exists
    const oldDrafts = JSON.parse(localStorage.getItem("drafts") || "[]");
    const validOldDrafts = oldDrafts.filter(
      (draft: any) =>
        draft &&
        draft.items &&
        Array.isArray(draft.items) &&
        draft.items.length > 0 &&
        draft.total > 0
    );
    if (validOldDrafts.length !== oldDrafts.length) {
      localStorage.setItem("drafts", JSON.stringify(validOldDrafts));
    }
  }, []);

  // Payment state persistence
  const savePaymentState = () => {
    if (
      cartItems.length > 0 &&
      (showCartPage ||
        showPrePaymentForm ||
        showPaymentModal ||
        showCashPayment)
    ) {
      const state = {
        cartItems,
        cartTotal,
        payerName,
        payerWhatsapp,
        orderNotes,
        currentStep: getCurrentPaymentStep(),
        timestamp: new Date().toISOString(),
      };
      localStorage.setItem("activePayment", JSON.stringify(state));
    }
  };

  const restorePaymentState = () => {
    // Don't restore after refresh, clear it to prevent payment continuation
    localStorage.removeItem("activePayment");
  };

  // Cart state persistence (agar isi keranjang tidak hilang saat pindah halaman)
  useEffect(() => {
    try {
      const raw = typeof window !== "undefined"
        ? localStorage.getItem("warehouseActiveCart")
        : null;
      if (!raw) return;

      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed.cartItems) && parsed.cartItems.length > 0) {
        setCartItems(parsed.cartItems);
        if (typeof parsed.orderNotes === "string") {
          setOrderNotes(parsed.orderNotes);
        }
      }
    } catch (error) {
      console.error("Error restoring active cart from localStorage:", error);
    }
  }, []);

  useEffect(() => {
    try {
      if (!cartItems || cartItems.length === 0) {
        if (typeof window !== "undefined") {
          localStorage.removeItem("warehouseActiveCart");
        }
        return;
      }

      const payload = {
        cartItems,
        cartTotal,
        orderNotes,
      };

      if (typeof window !== "undefined") {
        localStorage.setItem("warehouseActiveCart", JSON.stringify(payload));
      }
    } catch (error) {
      console.error("Error saving active cart to localStorage:", error);
    }
  }, [cartItems, cartTotal, orderNotes]);

  // Fetch products + realtime stock (menggunakan API safety-stock untuk stok aman)
  useEffect(() => {
    const fetchProducts = async () => {
      try {
        const [itemsRes, stockRes] = await Promise.all([
          fetch("/api/warehouse/safety-stock", { cache: "no-store" }),
          fetch("/api/warehouse/stock-rt", { cache: "no-store" }),
        ]);

        if (itemsRes.status === 401) {
          console.error("Warehouse items request unauthorized (401) - kemungkinan sesi login sudah berakhir.");
          setNetworkError(true);
          setProducts([]);
          return;
        }

        if (!itemsRes.ok) throw new Error("Failed to fetch warehouse items");

        const itemsJson = await itemsRes.json();

        let stockMap = new Map<string, number>();
        if (stockRes.ok) {
          const stockJson = await stockRes.json();
          if (stockJson && Array.isArray(stockJson.data)) {
            for (const row of stockJson.data as any[]) {
              if (!row.item_id) continue;
              const key = String(row.item_id);
              const prev = stockMap.get(key) ?? 0;
              const qty = Number(row.current_stock ?? row.qty ?? 0);
              stockMap.set(key, prev + qty);
            }
          }
        }

        if (itemsJson.success && Array.isArray(itemsJson.data)) {
          const mappedProducts = itemsJson.data.map((item: any) => {
            const key = String(item.item_id);
            const realtimeStock = stockMap.has(key)
              ? stockMap.get(key)!
              : Number(item.qty ?? 0);

            const imageSrc =
              typeof item.image === "string" && item.image.trim().length > 0
                ? item.image
                : "/api/placeholder/150/150";

            return {
              id: item.item_id,
              name: item.item_name,
              price: Number(item.cost_per_qty || 0),
              image: imageSrc,
              category: item.category_name || "Uncategorized",
              categoryId: item.category_id || null,
              unit: item.unit_name || null,
              unit_cost: Number(item.cost_per_qty || 0),
              stock: Number(realtimeStock ?? 0),
              safety_stock: Number(item.safety_stock ?? 0) || 0,
              sku:
                (item as any).item_sku ??
                (item as any).sku ??
                null,
            };
          });

          setProducts(mappedProducts);
        }
      } catch (error) {
        console.error("Error fetching warehouse items:", error);
        makeDraftVisible();
        setProducts([]);
      } finally {
        setProductsLoading(false);
      }
    };

    fetchProducts();
  }, []);

  // Fetch categories from Warehouse Category API (item_category)
  useEffect(() => {
    const fetchCategories = async () => {
      try {
        const response = await fetch("/api/warehouse/category-item");
        if (!response.ok) throw new Error("Failed to fetch warehouse categories");
        const data = await response.json();

        if (data.success && Array.isArray(data.data)) {
          const mappedCategories = data.data.map((cat: any) => ({
            id: cat.id,
            name: cat.name,
          }));

          setCategories(mappedCategories);
        }
      } catch (error) {
        console.error("Error fetching warehouse categories:", error);
        setCategories([]);
      } finally {
        setCategoriesLoading(false);
      }
    };

    fetchCategories();
  }, []);

  // Fetch available outlets for warehouse -> outlet checkout
  useEffect(() => {
    const fetchOutlets = async () => {
      try {
        setOutletsLoading(true);
        const res = await fetch("/api/outlet?page=1&limit=200");
        if (!res.ok) throw new Error("Failed to fetch outlets");
        const json = await res.json().catch(() => null);
        if (json?.success && Array.isArray(json.data)) {
          setOutlets(json.data);
        } else if (Array.isArray(json)) {
          setOutlets(json);
        } else {
          setOutlets([]);
        }
      } catch (error) {
        console.error("Error fetching outlets for warehouse dashboard:", error);
        setOutlets([]);
      } finally {
        setOutletsLoading(false);
      }
    };

    fetchOutlets();
  }, []);

  // Fetch warehouse transaction history for this outlet
  useEffect(() => {
    const fetchWarehouseSales = async () => {
      setWarehouseSalesLoading(true);
      try {
        const [resHist, resOutlet] = await Promise.all([
          fetch("/api/warehouse-transaction-history"),
          fetch("/api/outlet/current"),
        ]);

        const [jsonHist, jsonOutlet] = await Promise.all([
          resHist.json(),
          resOutlet.json().catch(() => ({})),
        ]);

        if (resHist.ok && jsonHist.success && Array.isArray(jsonHist.data)) {
          const outletName = jsonOutlet?.data?.name || jsonOutlet?.name || "-";

          const transformed = jsonHist.data.map((ws: any) => ({
            id: ws.id,
            waktu: ws.sale_date
              ? new Date(ws.sale_date).toLocaleString("id-ID", {
                day: "2-digit",
                month: "2-digit",
                year: "numeric",
                hour: "2-digit",
                minute: "2-digit",
              })
              : "-",
            outletName,
            status:
              ws.verification_status === "diverifikasi"
                ? "Terverifikasi"
                : ws.verification_status === "complain"
                  ? "Complain"
                  : "Pending",
            statusRaw: ws.verification_status,
            keterangan: ws.note || "-",
            total: parseFloat(ws.total_amount) || 0,
            createdAt: ws.sale_date,
          }));

          setWarehouseSales(transformed);
        } else {
          setWarehouseSales([]);
        }
      } catch (error) {
        console.error("Error fetching warehouse sales:", error);
        setWarehouseSales([]);
      } finally {
        setWarehouseSalesLoading(false);
      }
    };

    fetchWarehouseSales();
  }, []);

  // Network state detection
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      setNetworkError(false);
    };

    const handleOffline = () => {
      setIsOnline(false);
      setNetworkError(true);
      // Make draft visible when going offline during payment process
      makeDraftVisible();
    };

    // Set initial state
    setIsOnline(navigator.onLine);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  // Smart auto-save draft - only save under specific conditions
  useEffect(() => {
    // Conditions for auto-save:
    // 1. Payment process active (steps 2-5)
    // 2. Network issues OR multi-step form (wizard)
    const inPaymentProcess =
      (showCartPage ||
        showPrePaymentForm ||
        showPaymentModal ||
        showCashPayment) &&
      cartItems.length > 0 &&
      cartTotal > 0 &&
      !showPaymentSuccess;

    if (inPaymentProcess) {
      // Check if we should auto-save based on conditions
      const shouldAutoSave =
        networkError || // 1. Network issues
        !isOnline || // 1. Offline mode
        inPaymentProcess; // 6. Multi-step form (always for payment process)

      if (shouldAutoSave) {
        // Save draft every 30 seconds during payment process under specific conditions
        const autoSaveInterval = setInterval(() => {
          saveDraft();
        }, 30000);

        // Save immediately
        saveDraft();

        return () => clearInterval(autoSaveInterval);
      }
    }
  }, [
    showCartPage,
    showPrePaymentForm,
    showPaymentModal,
    showCashPayment,
    cartItems,
    cartTotal,
    payerName,
    payerWhatsapp,
    orderNotes,
    showPaymentSuccess,
    networkError,
    isOnline,
  ]);

  // Restore payment state on mount
  useEffect(() => {
    restorePaymentState();
  }, []);

  // Auto-save payment state on changes
  useEffect(() => {
    savePaymentState();
  }, [
    cartItems,
    cartTotal,
    payerName,
    payerWhatsapp,
    orderNotes,
    showCartPage,
    showPrePaymentForm,
    showPaymentModal,
    showCashPayment,
  ]);

  // Handle beforeunload to show confirmation dialog on refresh/close
  useEffect(() => {
    // Capture current state values
    const stateSnapshot = {
      cartItems,
      cartTotal,
      payerName,
      payerWhatsapp,
      orderNotes,
      showCartPage,
      showPrePaymentForm,
      showPaymentModal,
      showCashPayment,
      activeDraftId,
    };

    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      // Condition 1: Regular page (not in payment process 2-5)
      const hasItemsButNotInPayment =
        stateSnapshot.cartItems.length > 0 &&
        !stateSnapshot.showCartPage &&
        !stateSnapshot.showPrePaymentForm &&
        !stateSnapshot.showPaymentModal &&
        !stateSnapshot.showCashPayment;
      // Condition 2: In payment process (steps 2-5)
      const inPaymentProcess =
        stateSnapshot.cartItems.length > 0 &&
        stateSnapshot.cartTotal > 0 &&
        (stateSnapshot.showCartPage ||
          stateSnapshot.showPrePaymentForm ||
          stateSnapshot.showPaymentModal ||
          stateSnapshot.showCashPayment);
      if (hasItemsButNotInPayment) {
        // Regular page with items - show standard confirmation
        e.preventDefault();
        e.returnValue = ""; // Browser's default message
      } else if (inPaymentProcess) {
        // Payment process - show custom confirmation
        e.preventDefault();
        e.returnValue = "Changes you made may not be saved.";
      }
      // If neither condition, allow normal refresh without confirmation
    };

    // Handle page unload to save draft
    const handleUnload = () => {
      const inPaymentProcess =
        stateSnapshot.cartItems.length > 0 &&
        stateSnapshot.cartTotal > 0 &&
        (stateSnapshot.showCartPage ||
          stateSnapshot.showPrePaymentForm ||
          stateSnapshot.showPaymentModal ||
          stateSnapshot.showCashPayment);
      if (inPaymentProcess) {
        try {
          const existingDrafts = JSON.parse(
            localStorage.getItem("posDrafts") || "[]"
          );

          // Determine draft ID - use existing or create new
          const draftId = stateSnapshot.activeDraftId || Date.now().toString();
          const draftData = {
            id: draftId,
            timestamp: stateSnapshot.activeDraftId
              ? existingDrafts.find((d: any) => d.id === draftId)?.timestamp ||
              new Date().toISOString()
              : new Date().toISOString(),
            isVisible: true, // Make draft visible in Draft Page after unload
            cartItems: [...stateSnapshot.cartItems],
            cartTotal: stateSnapshot.cartTotal,
            payerName: stateSnapshot.payerName,
            payerWhatsapp: stateSnapshot.payerWhatsapp,
            orderNotes: stateSnapshot.orderNotes,
            paymentStep: getCurrentPaymentStep(),
          };

          const existingDraftIndex = existingDrafts.findIndex(
            (d: any) => d.id === draftId
          );
          if (existingDraftIndex >= 0) {
            // Update existing draft (same payment process)
            existingDrafts[existingDraftIndex] = draftData;
          } else {
            // Create new draft
            existingDrafts.unshift(draftData);
          }
          // Save to localStorage with synchronous method
          localStorage.setItem("posDrafts", JSON.stringify(existingDrafts));
          // Also save a backup flag to ensure draft is visible after reload
          localStorage.setItem("draftMadeVisible", "true");
          localStorage.setItem("lastVisibleDraftId", draftId);
          console.log("Draft saved on unload:", draftData);
        } catch (error) {
          console.error("Error saving draft on unload:", error);
        }
      }
    };

    window.addEventListener("beforeunload", handleBeforeUnload);
    window.addEventListener("unload", handleUnload);
    window.addEventListener("pagehide", handleUnload); // Use pagehide for better reliability
    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
      window.removeEventListener("unload", handleUnload);
      window.removeEventListener("pagehide", handleUnload);
    };
  }, [
    cartItems,
    cartTotal,
    payerName,
    payerWhatsapp,
    orderNotes,
    showCartPage,
    showPrePaymentForm,
    showPaymentModal,
    showCashPayment,
    activeDraftId,
  ]);

  // Simulate loading
  useEffect(() => {
    const timer = setTimeout(() => {
      setIsLoading(false);
    }, 1000);
    return () => clearTimeout(timer);
  }, []);
  useEffect(() => {
    setIsClient(true);
  }, []);

  // Lock background scroll when modals/pages are open
  useEffect(() => {
    if (showDraftPage || showMergeModal || showProductModal) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [showDraftPage, showMergeModal, showProductModal]);

  // Auto-save to draft when user exits page (except logout)
  useEffect(() => {
    const handlePopState = (event: PopStateEvent) => {
      // Save to draft when user uses browser back button, only if cart has items
      if (cartItems.length > 0) {
        saveToDraft(true);
      }
    };

    // Add event listeners
    window.addEventListener("popstate", handlePopState);

    // Cleanup
    return () => {
      window.removeEventListener("popstate", handlePopState);
    };
  }, [cartItems]);

  // Show auto-save notification
  const showAutoSaveToast = () => {
    setShowAutoSaveNotification(true);
    setTimeout(() => {
      setShowAutoSaveNotification(false);
    }, 3000);
  };

  const saveToDraft = (isAutoSave = false) => {
    // Don't save empty drafts
    if (cartItems.length === 0 || cartTotal === 0) return;

    const draft = {
      id: Date.now().toString(),
      items: [...cartItems],
      total: cartTotal,
      notes: orderNotes,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const updatedDrafts = [...drafts, draft];
    setDrafts(updatedDrafts);
    localStorage.setItem("drafts", JSON.stringify(updatedDrafts));
    // Also update posDrafts state to show only visible drafts
    const existingPosDrafts = JSON.parse(
      localStorage.getItem("posDrafts") || "[]"
    );
    const visiblePosDrafts = existingPosDrafts.filter(
      (d: any) => d.isVisible !== false
    );
    setDrafts(visiblePosDrafts);

    // Show notification for auto-save
    if (isAutoSave) {
      showAutoSaveToast();
    }

    // Reset cart setelah disimpan ke draft
    setCartItems([]);
    setCartTotal(0);
    setOrderNotes("");
    setShowCartPage(false);

  };

  const addToCart = (product: any) => {
    const existingItem = cartItems.find((item) => item.id === product.id);
    if (existingItem) {
      setCartItems(
        cartItems.map((item) =>
          item.id === product.id
            ? {
              ...item,
              quantity: item.quantity + 1,
              totalPrice: item.price * (item.quantity + 1),
            }
            : item
        )
      );
    } else {
      const newItem = {
        ...product,
        quantity: 1,
        notes: "",
        totalPrice: product.price,
        isCustom: false,
      };
      setCartItems([...cartItems, newItem]);
    }
  };

  const handleProductClick = (product: any) => {
    const existingItem = cartItems.find((item) => item.id === product.id);

    if (existingItem) {
      // Jika produk sudah ada di keranjang, langsung tambah quantity
      addToCart(product);
    } else {
      // Jika produk belum ada di keranjang, buka modal untuk konfigurasi
      openProductModal(product);
    }
  };

  const openProductModal = (product: any) => {
    // Block hanya jika ada modal lain yang benar-benar mengganggu
    if (showDraftModal || showCancelModal) {
      return;
    }

    // Kalau ada payment modal yang statusnya masih true tapi tidak terlihat, paksa tutup
    if (showPaymentModal) {
      setShowPaymentModal(false);
    }
    if (showCartPage) {
      setShowCartPage(false);
    }

    setSelectedProduct(product);
    setProductQuantity(0);
    setProductNotes("");
    setShowProductModal(true);
  };

  const closeProductModal = () => {
    setShowProductModal(false);
    setSelectedProduct(null);
    setProductQuantity(0);
    setProductNotes("");
    // Update drafts state to show only visible drafts
    const existingDrafts = JSON.parse(
      localStorage.getItem("posDrafts") || "[]"
    );
    const visibleDrafts = existingDrafts.filter(
      (d: any) => d.isVisible !== false
    );
    setDrafts(visibleDrafts);
  };

  // Removed: addCustomItemToCart (Custom item feature deprecated)

  const saveProductToCart = () => {
    if (selectedProduct && productQuantity > 0) {
      const baseTotal = selectedProduct.price * productQuantity;

      const itemToAdd = {
        ...selectedProduct,
        quantity: productQuantity,
        notes: productNotes,
        totalPrice: baseTotal,
      };

      const existingItem = cartItems.find(
        (item) => item.id === selectedProduct.id
      );
      if (existingItem) {
        setCartItems(
          cartItems.map((item) =>
            item.id === selectedProduct.id
              ? {
                ...item,
                quantity: item.quantity + productQuantity,
                totalPrice: item.price * (item.quantity + productQuantity),
                notes: productNotes,
              }
              : item
          )
        );
      } else {
        setCartItems((prevItems) => [...prevItems, itemToAdd]);
      }
    }
    closeProductModal();
  };

  const filteredProducts = products.filter((product) => {
    const matchesSearch = product.name
      .toLowerCase()
      .includes(searchQuery.toLowerCase());

    // Cocokkan berdasarkan NAMA kategori, bukan ID, untuk menghindari mismatch tabel
    const productCategoryName = (product.category || "").toString();

    const matchesCategory =
      selectedCategory === "all" ||
      (productCategoryName !== "" && productCategoryName === selectedCategory);

    return matchesSearch && matchesCategory;
  });

  const sortedProducts = [...filteredProducts].sort((a, b) => {
    switch (sortOption) {
      case "price_desc":
        return (b.price || 0) - (a.price || 0);
      case "price_asc":
        return (a.price || 0) - (b.price || 0);
      case "name_asc":
        return a.name.localeCompare(b.name, "id-ID");
      case "name_desc":
        return b.name.localeCompare(a.name, "id-ID");
      default:
        return 0;
    }
  });

  // Calculate total quantity of all items in cart
  const totalCartQuantity = cartItems.reduce(
    (total, item) => total + item.quantity,
    0
  );

  // Update cart total whenever cart items change
  useEffect(() => {
    const newTotal = cartItems.reduce(
      (total, item) => total + (item.totalPrice || item.price * item.quantity),
      0
    );
    setCartTotal(newTotal);
  }, [cartItems]);

  const openCartPage = () => {
    setShowCartPage(true);
  };

  const closeCartPage = () => {
    // Tutup keranjang tanpa konfirmasi browser dan reset seluruh proses pembayaran
    resetPaymentProcess();
  };

  const resetPaymentProcess = () => {
    // Reset all payment process states
    setCartItems([]);
    setCartTotal(0);
    setOrderNotes("");
    setCashInput("");
    setShowCashPayment(false);
    setShowPaymentModal(false);
    setShowPrePaymentForm(false);

    // Reset WhatsApp and payer input
    setPayerWhatsapp("");
    setPayerName("");
    setWhatsappReceipt("");
    setEmailReceipt("");

    // Reset validation errors
    setCancelNoteError("");
    setPayerNameError("");
    setPayerWhatsappError("");

    // Delete active draft
    if (activeDraftId) {
      const existingDrafts = JSON.parse(
        localStorage.getItem("posDrafts") || "[]"
      );
      const updatedDrafts = existingDrafts.filter(
        (d: any) => d.id !== activeDraftId
      );
      localStorage.setItem("posDrafts", JSON.stringify(updatedDrafts));

      // Update drafts state to show only visible drafts
      const visibleDrafts = updatedDrafts.filter(
        (d: any) => d.isVisible !== false
      );
      setDrafts(visibleDrafts);
    }

    setActiveDraftId(null);
    setShowCartPage(false);

    // Clear payment state from localStorage
    localStorage.removeItem("activePayment");
  };

  const openCancelModal = () => {
    resetPaymentProcess();
  };

  const closeCancelModal = () => {
    setShowCancelModal(false);
    setCancelNote("");
    setCancelNoteError("");

    // Update drafts state to show only visible drafts
    const existingDrafts = JSON.parse(
      localStorage.getItem("posDrafts") || "[]"
    );
    const visibleDrafts = existingDrafts.filter(
      (d: any) => d.isVisible !== false
    );
    setDrafts(visibleDrafts);
  };

  const confirmCancelOrder = async () => {
    // Validate cancel note
    if (!(cancelNote || "").trim()) {
      setCancelNoteError("Alasan harus diisi, tidak boleh kosong");
      await notifyWithVibration("error", "Catatan pembatalan wajib diisi!");
      return;
    }

    setCancelNoteError("");

    // Simpan transaksi yang dibatalkan
    const cancelledTransaction = {
      id: Date.now().toString(),
      waktu: new Date().toLocaleString("id-ID"),
      kasir: user?.username || "nissa",
      createdAt: new Date().toISOString(),
      status: "Dibatalkan",
      total: cartTotal,
      metode: "-",
      keterangan: cancelNote,
      items: cartItems
        .map((item) => `${item.quantity}x ${item.name}`)
        .join(", "),
    };

    // Kirim juga ke API sebagai transaksi berstatus batal
    try {
      setShowSaveTxModal(true);
      setSaveTxStatus("loading");
      setSaveTxError(undefined);

      const payload = {
        customer_name: "",
        wa_number: "",
        order_number: `CANCEL-${Date.now()}`,
        total_amount: cartTotal,
        payment_method: "-",
        reciept_url: null,
        note: cancelNote,
        status: "cancelled",
        items: cartItems.map((item) => ({
          menu_id: item.id,
          qty: item.quantity,
          unit_price: item.price,
          unit_cost: Number(
            (products.find((p) => p.id === item.id)?.unit_cost as number) || 0
          ),
        })),
      };
      const resp = await fetch("/api/transaction", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      let json: any = {};
      try {
        json = await resp.json();
      } catch { }
      if (resp.status === 423) {
        // service reports lock - show retry modal
        setShowSaveTxModal(false);
        setLockPayload(payload);
        setLockMessage(json?.message || "Transaksi sedang diproses");
        setShowLockModal(true);
        return;
      }

      if (!resp.ok) {
        throw new Error(
          json?.message || json?.error || "Gagal menyimpan pembatalan"
        );
      }
      setSaveTxStatus("success");
      await new Promise((r) => setTimeout(r, 900));
      setShowSaveTxModal(false);
    } catch (e: any) {
      setSaveTxStatus("error");
      setSaveTxError(String(e?.message || e));
    }

    // Simpan ke localStorage (simulasi database)
    const existingTransactions = JSON.parse(
      localStorage.getItem("transactions") || "[]"
    );
    existingTransactions.unshift(cancelledTransaction);
    localStorage.setItem("transactions", JSON.stringify(existingTransactions));

    // Reset cart
    setCartItems([]);
    setCartTotal(0);
    closeCartPage();
    closeCancelModal();

    // Clear payment state from localStorage
    localStorage.removeItem("activePayment");

    // Update drafts state to show only visible drafts
    const existingDrafts = JSON.parse(
      localStorage.getItem("posDrafts") || "[]"
    );
    const visibleDrafts = existingDrafts.filter(
      (d: any) => d.isVisible !== false
    );
    setDrafts(visibleDrafts);

    await notifyWithVibration("success", "Pesanan berhasil dibatalkan!");
  };

  const openPaymentModal = async () => {
    // Pastikan outlet tujuan sudah dipilih hanya untuk mode gudang -> outlet
    if (transactionDestinationType === "outlet" && !selectedOutletId) {
      await notifyWithVibration(
        "error",
        "Pilih outlet tujuan terlebih dahulu sebelum melakukan transaksi"
      );
      return;
    }

    // Create new draft when starting payment process (keep for autosave/rollback)
    if (!activeDraftId) {
      const newDraftId = Date.now().toString();
      setActiveDraftId(newDraftId);

      const existingDrafts = JSON.parse(
        localStorage.getItem("posDrafts") || "[]"
      );

      const initialDraft = {
        id: newDraftId,
        timestamp: new Date().toISOString(),
        isVisible: false,
        cartItems: [...cartItems],
        cartTotal,
        payerName,
        payerWhatsapp,
        orderNotes,
        paymentStep: "items",
      };

      existingDrafts.unshift(initialDraft);
      localStorage.setItem("posDrafts", JSON.stringify(existingDrafts));

      const visibleDrafts = existingDrafts.filter(
        (d: any) => d.isVisible !== false
      );
      setDrafts(visibleDrafts);
    }

    // Langsung proses pembayaran tanpa membuka modal informasi pembeli / metode
    processPayment("CASH");
  };

  const closePaymentModal = () => {
    setShowPaymentModal(false);
    setSelectedPaymentMethod("");

    // Update drafts state to show only visible drafts
    const existingDrafts = JSON.parse(
      localStorage.getItem("posDrafts") || "[]"
    );
    const visibleDrafts = existingDrafts.filter(
      (d: any) => d.isVisible !== false
    );
    setDrafts(visibleDrafts);
  };

  const closePrePaymentForm = () => {
    setShowPrePaymentForm(false);

    // Update drafts state to show only visible drafts
    const existingDrafts = JSON.parse(
      localStorage.getItem("posDrafts") || "[]"
    );
    const visibleDrafts = existingDrafts.filter(
      (d: any) => d.isVisible !== false
    );
    setDrafts(visibleDrafts);

    // Don't reset data - preserve for next time
  };

  const handlePrePaymentNext = async () => {
    // Clear previous errors
    setPayerNameError("");
    setPayerWhatsappError("");

    let hasError = false;

    // Validate name
    if (!(payerName || "").trim()) {
      setPayerNameError("Nama lengkap wajib diisi");
      hasError = true;
    }

    // Validate whatsapp
    const whatsappValue = (payerWhatsapp || "").trim();
    if (!whatsappValue) {
      setPayerWhatsappError("Nomor WhatsApp wajib diisi");
      hasError = true;
    } else {
      // Check if it starts with 62 or 0
      const digits = whatsappValue.replace(/\D/g, "");
      if (!digits.startsWith("62") && !digits.startsWith("0")) {
        setPayerWhatsappError(
          "Nomor WhatsApp harus diawali dengan 62 atau 0 dan hanya berisi angka"
        );
        hasError = true;
      } else if (digits.length < 10) {
        setPayerWhatsappError("Nomor WhatsApp minimal 10 digit");
        hasError = true;
      }
    }

    if (hasError) {
      await notifyWithVibration("error", "Lengkapi semua data dengan benar");
      return;
    }
    // save whatsapp to receipt input and proceed to payment methods
    setWhatsappReceipt(whatsappValue);

    // Sequential modal transitions: Close pre-payment, wait, then open payment methods
    setShowPrePaymentForm(false);
    // Wait for animation to complete
    await new Promise((resolve) => setTimeout(resolve, 150));
    setShowPaymentModal(true);
  };

  const selectPaymentMethod = async (method: string) => {
    setSelectedPaymentMethod(method);

    if (method === "CASH") {
      // Sequential modal transitions: Close payment modal, wait, then open cash payment
      setShowPaymentModal(false);
      // Wait for animation to complete
      await new Promise((resolve) => setTimeout(resolve, 150));
      setShowCashPayment(true);
      setCashAmount(cartTotal.toString());
      setCashInput("");
    } else {
      // Proses pembayaran langsung untuk metode lain
      processPayment(method);
    }
  };

  const processPayment = async (method: string) => {
    try {
      // Validasi outlet hanya untuk transaksi gudang -> outlet
      if (
        transactionDestinationType === "outlet" &&
        !selectedOutletId
      ) {
        await notifyWithVibration(
          "error",
          "Pilih outlet tujuan terlebih dahulu sebelum melakukan transaksi"
        );
        return;
      }

      // Generate unique transaction number (tetap dipakai untuk struk lokal)
      const transactionId = await generateTransactionNumber();

      // Create transaction data (single source of truth untuk UI/struk)
      const transaction = {
        id: `CF${Date.now()}`,
        transactionId,
        createdAt: new Date().toISOString(),
        date: new Date().toLocaleString("id-ID"),
        kasir: user?.username || "nissa",
        buyerName: payerName?.trim() || "",
        buyerWhatsapp: normalizeToPlus62(
          payerWhatsapp || whatsappReceipt || ""
        ),
        items: cartItems.map((item) => ({
          name: item.name,
          qty: item.quantity,
          price: item.price,
          notes: item.notes,
        })),
        subtotal: cartTotal,
        total: cartTotal,
        paymentMethod: method,
        cashReceived: method === "CASH" ? parseInt(cashInput) || 0 : cartTotal,
        change:
          method === "CASH"
            ? Math.max(0, (parseInt(cashInput) || 0) - cartTotal)
            : 0,
        notes: orderNotes,
        status: "Sukses",
        metode: method,
        waktu: new Date().toLocaleString("id-ID"),
        keterangan: orderNotes || "-",
      };

      // Payload ke API transaksi gudang (OUTLET / GENERAL)
      const payload = {
        outlet_id: selectedOutletId,
        buyer_type:
          transactionDestinationType === "umum" ? "GENERAL" : "OUTLET",
        buyer_name:
          transactionDestinationType === "umum"
            ? (payerName || "").trim() || undefined
            : undefined,
        buyer_phone:
          transactionDestinationType === "umum"
            ? normalizeToPlus62(payerWhatsapp || whatsappReceipt || "")
            : undefined,
        note: orderNotes || undefined,
        items: cartItems.map((item) => ({
          item_id: item.id,
          qty: item.quantity,
          unit_price: item.price,
          unit_id: (item as any).unit_id ?? null,
          warehouse_item_id: (item as any).warehouse_item_id ?? null,
        })),
        warehouse_sale_bank_accounts_id: selectedBankAccountId || undefined,
        shipping_cost: shippingCost ? parseInt(shippingCost.replace(/[^0-9]/g, ""), 10) : 0,
        shipping_method: shippingVia || undefined,
      };

      setShowSaveTxModal(true);
      setSaveTxStatus("loading");
      setSaveTxError(undefined);

      const saveRes = await fetch("/api/warehouse-transaction", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      let saveJson: any = {};
      try {
        saveJson = await saveRes.json();
      } catch { }

      if (!saveRes.ok || !saveJson.success) {
        const errorCode = (saveJson as any)?.errorCode as
          | "STOCK_ZERO"
          | "STOCK_INSUFFICIENT"
          | undefined;

        // Tangani khusus error stok untuk menampilkan popup navigasi stok
        if (errorCode === "STOCK_ZERO" || errorCode === "STOCK_INSUFFICIENT") {
          setShowSaveTxModal(false);
          setSaveTxStatus("error");
          setSaveTxError(undefined);
          setStockErrorType(errorCode);
          const rawItems = (saveJson as any)?.items;
          setStockErrorItems(Array.isArray(rawItems) ? rawItems : []);
          setShowStockErrorModal(true);
          // Pastikan draft tetap terlihat agar user bisa lanjutkan nanti
          makeDraftVisible();
          return;
        }

        const errMsg =
          saveJson.message || saveJson.error || "Gagal menyimpan transaksi";
        setSaveTxStatus("error");
        setSaveTxError(String(errMsg));
        throw new Error(errMsg);
      }

      // Transaksi berhasil disimpan di backend
      setShowSaveTxModal(false);
      setSaveTxStatus("success");
      setStockErrorItems([]);
      setStockErrorType(null);

      await notifyWithVibration("success", "Pembayaran berhasil diproses!");
      // Tampilkan popup "Transaksi berhasil"
      setShowPaymentSuccess(true);
      setSuccessTransaction(transaction);
      // ID & No Transaksi (order_number) hasil penyimpanan transaksi
      const warehouseSaleId: string | undefined = saveJson?.data?.id;
      const orderNumberFromBackend: string | undefined =
        (saveJson?.data?.order_number || "") as string;
      const invoiceNumberFromBackend: string | undefined =
        (saveJson?.data?.invoice_number || "") as string;

      if (warehouseSaleId) {
        (async () => {
          let suratJalanStatus: "idle" | "success" | "error" = "idle";

          // 1) Generate Surat Jalan + Invoice
          try {
            const outletDataForSuratJalan =
              outlets.find((o: any) => o.id === selectedOutletId) || ({} as any);

            // Nama yang muncul di header Surat Jalan & Invoice:
            // - Transaksi ke outlet  -> nama outlet
            // - Transaksi Umum       -> "Pembeli: {NAMA_PEMBELI}" (uppercase)
            let outletNameForSuratJalan: string;
            if (transactionDestinationType === "umum") {
              const buyerNameUpper = (payerName || "UMUM")
                .toString()
                .trim()
                .toUpperCase();
              outletNameForSuratJalan = `Pembeli: ${buyerNameUpper}`;
            } else {
              outletNameForSuratJalan =
                (outletDataForSuratJalan.name as string) || "Outlet";
            }

            // Ambil setting surat jalan untuk outlet ini (background & text color)
            let headerBgColorHex: string | undefined;
            let headerTextColorHex: string | undefined;
            try {
              const resSetting = await fetch("/api/warehouse/surat-jalan", {
                method: "GET",
              });
              if (resSetting.ok) {
                const jsonSetting = await resSetting.json().catch(() => null);
                if (
                  jsonSetting &&
                  jsonSetting.success &&
                  Array.isArray(jsonSetting.data)
                ) {
                  const found = jsonSetting.data.find(
                    (r: any) => r.id === selectedOutletId
                  );
                  if (found) {
                    headerBgColorHex = found.header_background_color;
                    headerTextColorHex = found.header_text_color;
                  }
                }
              }
            } catch (err) {
              console.error("Gagal mengambil setting Surat Jalan:", err);
            }

            await generateSuratJalanPdf({
              warehouseSaleId,
              outletName: outletNameForSuratJalan,
              buyerPhone:
                transactionDestinationType === "umum"
                  ? normalizeToPlus62(payerWhatsapp || whatsappReceipt || "")
                  : undefined,

              items: cartItems.map((item) => ({
                sku: (item as any).sku || (item as any).code || String(item.id),
                code: String(item.id),
                name: item.name,
                unit: (item as any).unit || (item as any).unit_name || "",
                qty: item.quantity,
                price: item.price,
              })),
              saleDate: new Date().toISOString(),
              // Untuk Surat Jalan, pakai order_number dari backend (TICKET ID WH)
              // lalu di dalam helper akan dipaksa prefix 'S'
              transactionNumber: orderNumberFromBackend,
              headerBgColorHex,
              headerTextColorHex,
              shippingVia: shippingVia || undefined,
              shippingCost:
                shippingCost && shippingCost.toString().trim() !== ""
                  ? Number(shippingCost.toString().replace(/[^0-9]/g, "")) || 0
                  : 0,
              invoiceNumber: invoiceNumberFromBackend,
              paymentBankName: selectedBankAccount?.bank_name,
              paymentAccountNumber: selectedBankAccount?.account_number,
              paymentAccountName: selectedBankAccount?.account_name,
            });

            suratJalanStatus = "success";
          } catch (e) {
            console.error("Gagal generate Surat Jalan:", e);
            suratJalanStatus = "error";
          }

          // 2) Ambil daftar warehouse_sale_item untuk mapping per-item
          let saleItems: any[] = [];
          try {
            const itemsRes = await fetch(
              `/api/warehouse-sale-item?warehouse_sale_id=${encodeURIComponent(
                warehouseSaleId
              )}`
            );
            if (itemsRes.ok) {
              saleItems = await itemsRes.json();
            }
          } catch (e) {
            console.error(
              "Gagal mengambil warehouse_sale_item untuk attachment:",
              e
            );
          }

          // 3) Simpan attachment gambar + catatan per item (jika ada)
          try {
            const itemsWithAttachment = cartItems.filter(
              (item) => item.imageProof instanceof File
            );

            for (const cartItem of itemsWithAttachment) {
              const file: File = cartItem.imageProof as File;

              const matchedSaleItem = saleItems.find(
                (si) => String(si.item_id) === String(cartItem.id)
              );

              try {
                const dataUrl = await fileToDataUrl(file);

                await fetch("/api/warehouse/sale-attachment", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    warehouse_sale_id: warehouseSaleId,
                    warehouse_sale_item_id: matchedSaleItem?.id || null,
                    file_url: dataUrl,
                    file_name: file.name,
                    note: cartItem.note || undefined,
                  }),
                });
              } catch (attachErr) {
                console.error(
                  "Gagal menyimpan attachment untuk item",
                  cartItem,
                  attachErr
                );
                await notifyWithVibration(
                  "error",
                  `Gagal menyimpan gambar untuk item "${cartItem.name}"`
                );
              }
            }
          } catch (outerAttachErr) {
            console.error(
              "Kesalahan umum saat memproses attachment gambar:",
              outerAttachErr
            );
            await notifyWithVibration(
              "error",
              "Beberapa gambar gagal disimpan, tetapi transaksi berhasil"
            );
          }

          // Notifikasi tambahan status pembuatan Surat Jalan
          if (suratJalanStatus === "success") {
            await notifyWithVibration("success", "Surat Jalan berhasil dibuat");
          } else if (suratJalanStatus === "error") {
            await notifyWithVibration("error", "Surat Jalan gagal dibuat");
          }
        })().catch((err) => {
          console.error(
            "Error background task Surat Jalan / attachment transaksi gudang:",
            err
          );
        });
      }
    } catch (error) {
      console.error("Error processing payment:", error);
      setShowSaveTxModal(false);
      makeDraftVisible();
      await notifyWithVibration("error", "Gagal memproses pembayaran");
    }
  };

  const handleNumberInput = (number: string) => {
    if (number === "C") {
      setCashInput("");
    } else if (number === "00") {
      setCashInput((prev) => prev + "00");
    } else {
      setCashInput((prev) => prev + number);
    }
  };

  const handleQuickDenomination = (amount: string) => {
    setCashInput(amount);
  };

  const processCashPayment = async () => {
    const cashReceived = parseInt(cashInput) || 0;
    const total = cartTotal;

    if (cashReceived < total) {
      await notifyWithVibration(
        "error",
        `Uang tidak cukup! Kekurangan: Rp ${(total - cashReceived).toLocaleString(
          "id-ID"
        )}`
      );
      return;
    }

    // Sequential modal transitions: Close cash payment, wait, then process payment
    setShowCashPayment(false);
    // Wait for animation to complete
    await new Promise((resolve) => setTimeout(resolve, 150));

    // Proses pembayaran tunai
    processPayment("CASH");
  };

  const closePaymentSuccess = () => {
    setShowPaymentSuccess(false);
    setSuccessTransaction(null);
    setEmailReceipt("");

    // Update drafts state to show only visible drafts
    const existingDrafts = JSON.parse(
      localStorage.getItem("posDrafts") || "[]"
    );
    const visibleDrafts = existingDrafts.filter(
      (d: any) => d.isVisible !== false
    );
    setDrafts(visibleDrafts);
    startNewTransaction();
  };

  const startNewTransaction = () => {
    // Reset cart dan tutup semua overlay
    setCartItems([]);
    setCartTotal(0);
    setOrderNotes("");
    setShippingVia("");
    setShippingCost("");
    setPaymentInfoText("");
    setSelectedBankAccountId("");
    setSelectedBankAccount(null);
    setCashInput("");

    setShowPaymentSuccess(false);
    setSuccessTransaction(null);
    setShowCashPayment(false);
    setShowPaymentModal(false);
    setShowPrePaymentForm(false);

    // Reset WhatsApp and payer input after successful payment
    setPayerWhatsapp("");
    setPayerName("");
    setWhatsappReceipt("");
    setEmailReceipt("");

    // Reset validation errors
    setCancelNoteError("");
    setPayerNameError("");
    setPayerWhatsappError("");

    // Clear active draft ID - start fresh
    setActiveDraftId(null);

    // Update drafts state to show only visible drafts
    const existingDrafts = JSON.parse(
      localStorage.getItem("posDrafts") || "[]"
    );
    const visibleDrafts = existingDrafts.filter(
      (d: any) => d.isVisible !== false
    );
    setDrafts(visibleDrafts);

    // Kembali ke halaman utama warehouse (tanpa halaman pesanan aktif)
    setShowCartPage(false);

    // Clear payment state from localStorage
    localStorage.removeItem("activePayment");
  };

  // Helper function untuk mengkonversi items dengan aman
  const convertItemsToArray = (
    items: any
  ): Array<{ name: string; qty: number; price: number }> => {
    if (!items) return [];

    if (Array.isArray(items)) {
      return items.map((item: any) => ({
        name: item.name || "Unknown Item",
        qty: item.quantity || item.qty || 1,
        price: item.price || 0,
      }));
    }

    if (typeof items === "object") {
      return Object.values(items).map((item: any) => ({
        name: item.name || "Unknown Item",
        qty: item.quantity || item.qty || 1,
        price: item.price || 0,
      }));
    }

    return [];
  };

  const printReceipt = async () => {
    try {
      // Load printer settings to check auto/manual mode
      const { loadPrinterSettings } = await import(
        "../utils/printerUtilsUpdated"
      );
      const printerSettings = loadPrinterSettings();

      if (!printerSettings || !printerSettings.printerName) {
        const go = window.confirm(
          "Belum ada Printer yg di hubungkan, Cek dan atur di Pengaturan"
        );
        if (go) {
          router.push("/central-kitchen-warehouse/settings");
        }
        return;
      }

      // Check auto/manual mode
      if (printerSettings.autoPrintManual) {
        const confirmPrint = await notifyWithVibration(
          "info",
          "Cetak struk pembayaran sekarang?"
        );
        if (!confirmPrint) return;
      }

      if (!successTransaction) {
        await notifyWithVibration(
          "error",
          "Tidak ada transaksi untuk dicetak!"
        );
        return;
      }

      // Show progress modal
      setShowPrintProgress(true);
      setPrintProgress(0);
      setPrintError(null);

      // Stage 1: Preparing (0-25%) with 0.5s delay
      setPrintProgress(25);
      await new Promise((resolve) => setTimeout(resolve, 1500));

      // Stage 2: Connecting (25-50%) with 0.5s delay
      setPrintProgress(50);
      await new Promise((resolve) => setTimeout(resolve, 500));

      // Stage 3: Formatting (50-75%) with 0.5s delay
      setPrintProgress(75);
      await new Promise((resolve) => setTimeout(resolve, 1500));

      // Format enhanced receipt with logo
      const logoPath = "/images/logos/logo1.png";

      setPrintProgress(75);

      // Stage 4: Sending (75-90%) with 0.5s delay
      setPrintProgress(90);
      await new Promise((resolve) => setTimeout(resolve, 1500));


      // Stage 5: Printing (90-100%) with 0.5s delay
      setPrintProgress(100);
      await new Promise((resolve) => setTimeout(resolve, 1500));

      // Stage 6: Complete

      await notifyWithVibration("success", "Resi berhasil dikirim ke printer!");

      // Close progress modal after 2 seconds
      setTimeout(() => {
        setShowPrintProgress(false);
      }, 2000);
    } catch (error) {
      console.error("Error printing receipt:", error);
      const errorMessage =
        error instanceof Error ? error.message : "Unknown error";

      setPrintError(errorMessage);
      setPrintProgress(0);

      // Make draft visible when print fails
      makeDraftVisible();

      await notifyWithVibration(
        "error",
        "Error saat mencetak resi: " + errorMessage
      );
    }
  };

  const sendEmailReceipt = async () => {
    if (!emailReceipt.trim()) {
      await notifyWithVibration("error", "Email harus diisi!");
      return;
    }
    await notifyWithVibration(
      "success",
      `Resi akan dikirim ke: ${emailReceipt}`
    );
  };

  const sendWhatsappReceipt = async () => {
    if (!whatsappReceipt.trim()) {
      await notifyWithVibration("error", "Nomor WhatsApp harus diisi!");
      return;
    }

    if (!successTransaction) {
      await notifyWithVibration("error", "Tidak ada transaksi untuk dikirim!");
      return;
    }

    // Format receipt text
    const receiptText = formatWhatsAppReceipt(successTransaction);

    // Normalize phone number
    const phoneNumber = normalizeToPlus62(whatsappReceipt);

    // Create WhatsApp Web URL
    const whatsappUrl = `https://wa.me/${phoneNumber.replace(
      /[^0-9]/g,
      ""
    )}?text=${encodeURIComponent(receiptText)}`;

    // Open WhatsApp Web
    window.open(whatsappUrl, "_blank");

    await notifyWithVibration(
      "success",
      `Resi akan dikirim ke WhatsApp: ${whatsappReceipt}`
    );
  };

  const formatWhatsAppReceipt = (transaction: any) => {
    const date = new Date(
      transaction.createdAt || transaction.timestamp
    ).toLocaleString("id-ID");

    let receipt = `=== KASIRA - POS ===\n`;
    receipt += `Tanggal: ${date}\n`;
    receipt += `No. Transaksi: ${transaction.id}\n\n`;

    receipt += `--- ITEMS ---\n`;
    convertItemsToArray(transaction.items).forEach((item, index) => {
      receipt += `${item.qty}x ${item.name}     Rp ${(
        item.price || 0
      ).toLocaleString("id-ID")}\n`;
    });

    receipt += `\nSubtotal: Rp ${(transaction.subtotal || 0).toLocaleString(
      "id-ID"
    )}\n`;
    receipt += `TOTAL: Rp ${(transaction.total || 0).toLocaleString(
      "id-ID"
    )}\n\n`;

    receipt += `Metode: ${transaction.paymentMethod}\n`;
    if (transaction.cashReceived) {
      receipt += `Bayar: Rp ${(transaction.cashReceived || 0).toLocaleString(
        "id-ID"
      )}\n`;
    }
    if ((transaction.change || 0) > 0) {
      receipt += `Kembali: Rp ${(transaction.change || 0).toLocaleString(
        "id-ID"
      )}\n`;
    }

    receipt += `\nTerima kasih!`;

    return receipt;
  };

  // Loading UI
  if (isLoading || productsLoading) {
    return (
      <div className="min-h-screen bg-gray-100 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Memuat Tampilan Warehouse...</p>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="flex-1 bg-white w-full">
        {/* Sections - render by activeTab */}
        <>
          {/* POS Content */}
          {activeTab === "produk" && (
            <>
              <div className="border-b border-gray-200">
                <div className="px-4 py-3 space-y-2">
                  <div className="flex items-center gap-2">
                    {/* Search Input */}
                    <div className="flex-1 relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                        <svg
                          className="h-4 w-4 text-gray-400"
                          fill="currentColor"
                          viewBox="0 0 20 20"
                        >
                          <path
                            fillRule="evenodd"
                            d="M8 4a4 4 0 100 8 4 4 0 000-8zM2 8a6 6 0 1110.89 3.476l4.817 4.817a1 1 0 01-1.414 1.414l-4.816-4.816A6 6 0 012 8z"
                            clipRule="evenodd"
                          />
                        </svg>
                      </div>
                      <input
                        type="text"
                        placeholder="Cari produk..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-full pl-9 sm:pl-10 pr-3 py-2.5 sm:py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#1283e3] focus:border-[#1283e3] outline-none text-sm sm:text-base text-gray-900 placeholder-gray-500 bg-white"
                      />
                    </div>

                    {/* Category Filter */}
                    <div className="flex gap-2">
                      <div className="relative hidden sm:block">
                        <select
                          value={selectedCategory}
                          onChange={(e) => setSelectedCategory(e.target.value)}
                          className="w-full min-w-0 flex-shrink text-sm sm:text-base appearance-none bg-white border border-gray-300 rounded-lg px-3 sm:px-4 py-2.5 sm:py-3 pr-7 sm:pr-8 focus:ring-2 focus:ring-[#1283e3] focus:border-[#1283e3] outline-none text-gray-700"
                        >
                          <option value="all">Semua Kategori</option>
                          {categories.map((category) => (
                            <option key={category.id} value={category.name}>
                              {category.name}
                            </option>
                          ))}
                        </select>
                        <div className="absolute inset-y-0 right-0 flex items-center pr-2 pointer-events-none">
                          <svg
                            className="h-4 w-4 sm:h-5 sm:w-5 text-gray-400"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={2}
                              d="M19 9l-7 7-7-7"
                            />
                          </svg>
                        </div>
                      </div>

                      {/* Sort + View Filter */}
                      <div className="hidden sm:flex gap-2">
                        {/* Urutkan */}
                        <div className="relative">
                          <select
                            value={sortOption}
                            onChange={(e) =>
                              setSortOption(e.target.value as any)
                            }
                            className="w-full appearance-none bg-white border border-gray-300 rounded-lg px-3 sm:px-4 py-2.5 sm:py-3 pr-7 sm:pr-8 focus:ring-2 focus:ring-[#1283e3] focus:border-[#1283e3] outline-none text-sm sm:text-base text-gray-700"
                          >
                            <option value="none">Urutkan</option>
                            <option value="price_desc">Harga Tertinggi</option>
                            <option value="price_asc">Harga Terendah</option>
                            <option value="name_asc">Nama A - Z</option>
                            <option value="name_desc">Nama Z - A</option>
                          </select>
                          <div className="absolute inset-y-0 right-0 flex items-center pr-2 pointer-events-none">
                            <svg
                              className="h-4 w-4 sm:h-5 sm:w-5 text-gray-400"
                              fill="none"
                              stroke="currentColor"
                              viewBox="0 0 24 24"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M19 9l-7 7-7-7"
                              />
                            </svg>
                          </div>
                        </div>

                        {/* Tampilan: Grid / List (mobile only, single toggle button) */}
                        <div className="sm:hidden">
                          <button
                            type="button"
                            onClick={() =>
                              setProductViewMode((prev) =>
                                prev === "grid" ? "list" : "grid"
                              )
                            }
                            className="w-11 h-10.5 flex items-center justify-center rounded-lg border text-gray-700 bg-white border-gray-300"
                            aria-label={
                              productViewMode === "grid"
                                ? "Tampilan grid"
                                : "Tampilan list"
                            }
                          >
                            {productViewMode === "grid" ? (
                              <svg
                                className="w-4 h-4"
                                viewBox="0 0 20 20"
                                fill="currentColor"
                              >
                                <rect x="3" y="3" width="6" height="6" rx="1.5" />
                                <rect x="11" y="3" width="6" height="6" rx="1.5" />
                                <rect x="3" y="11" width="6" height="6" rx="1.5" />
                                <rect x="11" y="11" width="6" height="6" rx="1.5" />
                              </svg>
                            ) : (
                              <svg
                                className="w-4 h-4"
                                viewBox="0 0 20 20"
                                fill="currentColor"
                              >
                                <circle cx="4" cy="5" r="1.5" />
                                <circle cx="4" cy="10" r="1.5" />
                                <circle cx="4" cy="15" r="1.5" />
                                <rect x="7" y="4" width="10" height="2" rx="1" />
                                <rect x="7" y="9" width="10" height="2" rx="1" />
                                <rect x="7" y="14" width="10" height="2" rx="1" />
                              </svg>
                            )}
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Products Grid */}
              <div className="p-4 sm:p-6 relative">

                {productsLoading ? (
                  <div className="absolute inset-0 flex items-center justify-center bg-white/80 z-10">
                    <div className="flex flex-col items-center gap-3">
                      <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#1283e3]"></div>
                      <p className="text-gray-600 font-medium">
                        Memuat produk...
                      </p>
                    </div>
                  </div>
                ) : products.length === 0 ? (
                  <div className="flex items-center justify-center py-24">
                    <div className="text-center">
                      <div className="text-6xl mb-4">📦</div>
                      <p className="text-gray-600 font-semibold text-lg">
                        Tidak ada Data Produk
                      </p>
                    </div>
                  </div>
                ) : sortedProducts.length === 0 ? (
                  <div className="flex items-center justify-center py-24">
                    <div className="text-center">
                      <div className="text-6xl mb-4">🔍</div>
                      <p className="text-gray-600 font-semibold text-lg">
                        {searchQuery
                          ? "Tidak ada Data yang Sesuai dengan Pencarian"
                          : `Tidak ada Data Produk yang sesuai dengan Kategori ${selectedCategory}`}
                      </p>
                    </div>
                  </div>
                ) : productViewMode === "grid" ? (
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3 sm:gap-4">
                    {sortedProducts.map((product, index) => (
                      <div
                        key={`${product.id}-${index}`}
                        onClick={() => handleProductClick(product)}
                        className="bg-white border border-gray-200 rounded-lg p-3 sm:p-4 cursor-pointer group transform transition-transform transition-shadow duration-200 ease-out hover:scale-105 hover:shadow-lg active:scale-95"
                      >
                        <div className="aspect-square bg-gray-100 rounded-lg mb-2 sm:mb-3 flex items-center justify-center overflow-hidden">
                          <img
                            src={product.image}
                            alt={product.name}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                            onError={(e) => {
                              const target = e.target as HTMLImageElement;
                              target.src = `data:image/svg+xml;base64,${btoa(`
                              <svg width="150" height="150" xmlns="http://www.w3.org/2000/svg">
                                <rect width="150" height="150" fill="#6B7280"/>
                                <text x="75" y="75" text-anchor="middle" dy=".3em" fill="white" font-family="Arial, sans-serif" font-size="12">${product.name}</text>
                              </svg>
                            `)}`;
                            }}
                          />
                        </div>
                        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-1 sm:gap-2 mb-1">
                          <h3 className="text-xs sm:text-sm font-medium text-gray-900 line-clamp-2">
                            {product.name}
                          </h3>
                          <span className="text-[10px] sm:text-xs text-gray-500">
                            Stok: {product.stock ?? 0}
                          </span>
                        </div>
                        <div className="flex flex-col gap-0.5">
                          <p className="text-xs sm:text-sm font-bold text-[#1283e3] tabular-nums break-all">
                            Rp{formatRupiah(product.price)}
                          </p>
                          <p className="text-[10px] sm:text-xs text-gray-500">
                            Satuan: {product.unit || "-"}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className=" sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3 sm:gap-4">
                    {sortedProducts.map((product, index) => (
                      <div
                        key={`${product.id}-${index}`}
                        onClick={() => handleProductClick(product)}
                        className="bg-white border border-gray-200 rounded-lg p-3 sm:p-4 cursor-pointer group transform transition-transform transition-shadow duration-200 ease-out hover:scale-105 hover:shadow-lg active:scale-95"
                      >
                        <div className="flex items-start justify-between gap-2 mb-1">
                          <h3 className="text-[14px] sm:text-sm font-medium text-gray-900">
                            {product.name}
                          </h3>
                          <span className="text-[10px] sm:text-xs text-gray-500 whitespace-nowrap ml-2">
                            Stok: {product.stock ?? 0}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-xs sm:text-sm font-bold text-[#1283e3]">
                            Rp{formatRupiah(product.price)}
                          </p>
                          <p className="text-[10px] sm:text-xs text-gray-500">
                            Satuan: {product.unit || "-"}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </>
      </div>

      {/* Bottom Cart Bar */}
      <div
        className={`fixed bottom-0 right-0 bg-green-600 text-white shadow-lg z-50 transition-all duration-300 ${sidebarOpen ? "left-80" : "sm:left-16 left-0"
          }`}
      >
        <div className="flex items-center justify-between px-4 py-3 sm:px-6 sm:py-4">
          <div className="flex items-center space-x-3">
            {/* Cart Icon */}
            <div className="relative">
              <svg
                className="w-10 h-10 sm:w-11 sm:h-11"
                fill="currentColor"
                viewBox="0 0 20 20"
              >
                <path d="M3 1a1 1 0 000 2h1.22l.305 1.222a.997.997 0 00.01.042l1.358 5.43-.893.892C3.74 11.846 4.632 14 6.414 14H15a1 1 0 000-2H6.414l1-1H14a1 1 0 00.894-.553l3-6A1 1 0 0017 3H6.28l-.31-1.243A1 1 0 005 1H3zM16 16.5a1.5 1.5 0 11-3 0 1.5 1.5 0 013 0zM6.5 18a1.5 1.5 0 100-3 1.5 1.5 0 000 3z" />
              </svg>
            </div>
            <div>
              <p className="text-sm sm:text-base font-medium">
                Rp{formatRupiah(cartTotal)}
              </p>
              <p className="text-sm text-green-100">{totalCartQuantity} item</p>
            </div>
          </div>
          <div className="relative">
            {totalCartQuantity > 0 && (
              <span className="absolute -top-2 -right-2 bg-red-500 text-white text-xs rounded-full h-5 w-5 sm:h-6 sm:w-6 flex items-center justify-center font-bold">
                {totalCartQuantity}
              </span>
            )}
            <button
              onClick={openCartPage}
              className="bg-white text-green-600 px-4 py-2 rounded-lg font-medium hover:bg-green-50 transition-colors text-sm sm:text-base cursor-pointer"
            >
              Lihat Keranjang
            </button>
          </div>
        </div>
      </div>


      {/* Add bottom padding to account for fixed cart bar */}
      <div className="h-12 sm:h-16"></div>

      {/* PAYMENT FLOW */}



      {/* 1. Product Modal */}
      {showProductModal && selectedProduct && (
        <div
          className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
          onClick={closeProductModal}
        >
          <div
            className="bg-white rounded-lg max-w-md w-full max-h-[90vh] overflow-y-auto modal-zoom-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-gray-900">
                  {selectedProduct.name}
                </h3>

                <button
                  onClick={closeProductModal}
                  className="text-gray-400 hover:text-red-600 cursor-pointer"
                >
                  <svg
                    className="w-6 h-6"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M6 18L18 6M6 6l12 12"
                    />
                  </svg>
                </button>
              </div>

              <div className="aspect-square bg-gray-100 rounded-lg mb-4 flex items-center justify-center">
                <img
                  src={selectedProduct.image}
                  alt={selectedProduct.name}
                  className="w-full h-full object-cover rounded-lg"
                  onError={(e) => {
                    const target = e.target as HTMLImageElement;
                    target.src = `data:image/svg+xml;base64,${btoa(`
                      <svg width="150" height="150" xmlns="http://www.w3.org/2000/svg">
                        <rect width="150" height="150" fill="#6B7280"/>
                        <text x="75" y="75" text-anchor="middle" dy=".3em" fill="white" font-family="Arial, sans-serif" font-size="12">${selectedProduct.name}</text>
                      </svg>
                    `)}`;
                  }}
                />
              </div>

              <div className="space-y-4">
                <div>
                  <div className="flex items-center gap-3 w-full">
                    <label className="block text-[16px] font-semibold text-gray-700 mb-1">
                      Jumlah:
                    </label>
                    <input
                      type="number"
                      min={0}
                      placeholder="0"
                      value={productQuantity === 0 ? "" : productQuantity}
                      onChange={(e) => {
                        const raw = e.target.value;
                        if (raw === "") {
                          setProductQuantity(0);
                          return;
                        }
                        const parsed = parseInt(raw, 10);
                        if (!Number.isNaN(parsed) && parsed >= 0) {
                          setProductQuantity(parsed);
                        }
                      }}
                      className="w-24 text-center border border-gray-300 rounded-md py-1 px-2 text-lg text-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-400 focus:border-blue-400"
                    />
                    <span className="text-sm font-medium text-gray-600 ml-auto text-right">
                      Satuan: {selectedProduct?.unit || "-"}
                    </span>
                  </div>
                </div>

                <div className="border-t border-gray-400 pt-4">
                  <div className="flex justify-between text-lg font-bold">
                    <span className="text-gray-900">Total</span>
                    <span className="text-[#1283e3]">
                      Rp{" "}
                      {(selectedProduct.price * productQuantity).toLocaleString(
                        "id-ID"
                      )}
                    </span>
                  </div>
                </div>

                <button
                  onClick={saveProductToCart}
                  disabled={productQuantity <= 0}
                  className={`w-full py-3 px-4 rounded-lg font-medium transition-colors ${productQuantity > 0
                    ? "bg-[#1283e3] text-white hover:bg-[#0f6bb8]"
                    : "bg-gray-300 text-gray-500 cursor-not-allowed"
                    }`}
                >
                  Tambah ke Keranjang
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 2. Cart Page */}
      {showCartPage &&
        !showCancelModal &&
        !showPrePaymentForm &&
        !showPaymentModal &&
        !showCashPayment && (
          <div
            className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4 transition-opacity duration-200"
            onClick={() => setShowCartPage(false)}
          >
            <div
              className="bg-white rounded-lg max-w-2xl w-full max-h-[90vh] overflow-y-auto modal-enter"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="p-6">
                <div className="flex items-center justify-between mb-6">
                  <h3 className="text-xl font-semibold text-gray-900">
                    Keranjang Belanja
                  </h3>

                  {/* Close Modal Button */}
                  <button
                    onClick={() => setShowCartPage(false)}
                    className="text-gray-400 hover:text-red-600"
                  >
                    <svg
                      className="w-6 h-6"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M6 18L18 6M6 6l12 12"
                      />
                    </svg>
                  </button>
                </div>

                {cartItems.length > 0 ? (
                  <div className="space-y-3 mb-6 bg-gray-50 border border-gray-100 p-4 rounded-lg">
                    {cartItems.map((item, index) => (
                      <div
                        key={index}
                        className="flex items-center space-x-4 p-4 border border-gray-200 bg-white rounded-lg"
                      >
                        <div className="flex-1">
                          <h4 className="text-md font-semibold text-gray-900">
                            {item.name}
                          </h4>
                          <p className="text-[14px] text-gray-600">
                            Rp{formatRupiah(item.price)} x {item.quantity}
                          </p>
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            id={`upload-${item.id}`}
                            onChange={(e) => {
                              const file = e.target.files?.[0] || null;
                              handleImageSelect(item.id, file);
                            }}
                          />
                          {!item.imagePreview && (
                            <label
                              htmlFor={`upload-${item.id}`}
                              onDragOver={(e) => e.preventDefault()}
                              onDrop={(e) => {
                                e.preventDefault();
                                const file = e.dataTransfer.files?.[0] || null;
                                handleImageSelect(item.id, file);
                              }}
                              className="flex flex-col items-center justify-center w-1/2 h-20 border-2 border-dashed border-gray-300 rounded-md cursor-pointer text-xs text-gray-500 hover:border-blue-500 hover:text-blue-500"
                            >
                              <span>Drag gambar ke sini</span>
                              <span className="text-[10px] text-gray-400">atau klik untuk upload</span>
                            </label>
                          )}
                          {item.imagePreview && (
                            <div className="relative w-24 mt-1 h-24 rounded-md overflow-hidden border">
                              <img
                                src={item.imagePreview}
                                alt="Preview"
                                className="w-full h-full object-cover"
                              />

                              {/* Tombol cancel */}
                              <button
                                type="button"
                                className="absolute top-1 right-1 bg-black/60 text-white text-xs rounded-full w-5 h-5 flex items-center justify-center hover:bg-black"
                                onClick={() => handleImageSelect(item.id, null)}
                              >
                                ✕
                              </button>
                            </div>
                          )}
                          <textarea
                            placeholder="Catatan item (opsional)"
                            rows={2}
                            className="w-3/4 mt-2 rounded-md border border-gray-300 px-2 py-2 text-xs text-black resize-none focus:outline-none focus:ring-1 focus:ring-blue-500"
                            value={item.note || ""}
                            onChange={(e) => {
                              setCartItems((prev) =>
                                prev.map((it) =>
                                  it.id === item.id ? { ...it, note: e.target.value } : it
                                )
                              );
                            }}
                          />
                        </div>

                        <div className="col-span-3 text-center px-2">
                          <div className="flex items-center justify-center space-x-1 text-gray-600 font-semibold">
                            <input
                              type="number"
                              min={1}
                              value={item.quantity}
                              onChange={(e) => {
                                const raw = e.target.value;
                                if (raw === "") return;
                                const parsed = parseInt(raw, 10);
                                if (Number.isNaN(parsed)) return;
                                if (parsed <= 0) {
                                  setCartItems(
                                    cartItems.filter(
                                      (cartItem) => cartItem !== item
                                    )
                                  );
                                } else {
                                  setCartItems(
                                    cartItems.map((cartItem) =>
                                      cartItem === item
                                        ? {
                                          ...cartItem,
                                          quantity: parsed,
                                          totalPrice:
                                            cartItem.price * parsed,
                                        }
                                        : cartItem
                                    )
                                  );
                                }
                              }}
                              className="w-16 text-center border border-gray-300 rounded-md py-1 px-2 text-xs focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500"
                            />
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="font-medium text-gray-900">
                            Rp
                            {formatRupiah(
                              item.totalPrice || item.price * item.quantity
                            )}
                          </p>
                          <button
                            onClick={() => {
                              setCartItems((prev) =>
                                prev.filter((cartItem) => cartItem !== item)
                              );
                            }}
                            className="text-red-600 hover:text-red-800 text-sm font-semibold"
                          >
                            Hapus
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-8 font-semibold">
                    <p className="text-gray-500">Keranjang kosong</p>
                  </div>
                )}

                {cartItems.length > 0 && (
                  <div className="border-t border-gray-600 pt-6 space-y-4">
                    <div className="flex justify-between items-center mb-2">
                      <span className="text-lg text-gray-700 font-semibold">
                        Total:
                      </span>
                      <span className="text-xl font-bold text-[#1283e3]">
                        Rp{formatRupiah(cartTotal)}
                      </span>
                    </div>

                    <div className="flex space-x-3">
                      <button
                        onClick={openCancelModal}
                        className="flex-1 bg-red-200 text-red-700 font-semibold py-2 px-4 rounded-lg hover:bg-red-300 transition-colors cursor-pointer"
                      >
                        Batal
                      </button>
                      <button
                        onClick={() => {
                          // Tutup modal keranjang terlebih dahulu, lalu buka pilihan tujuan transaksi
                          setShowCartPage(false);
                          setShowDestinationModal(true);
                        }}
                        className="flex-1 bg-[#1283e3] text-white py-2 px-4 font-semibold rounded-lg hover:bg-[#0f6bb8] transition-colors cursor-pointer"
                      >
                        Bayar
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

      {/* 2.0 Tujuan Transaksi Modal */}
      {showDestinationModal && (
        <div
          className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4 transition-opacity duration-200"
          onClick={() => setShowDestinationModal(false)}
        >
          <div
            className="bg-white rounded-lg max-w-sm w-full modal-enter"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-5 space-y-4">
              <div className="flex items-center justify-between mb-1">
                <h3 className="text-base sm:text-lg font-semibold text-gray-900">
                  Tujuan Transaksi
                </h3>
                <button
                  type="button"
                  onClick={() => setShowDestinationModal(false)}
                  className="text-gray-400 hover:text-red-600"
                >
                  {/* icon X sama seperti modal lain */}
                </button>
              </div>

              <p className="text-xs sm:text-sm text-gray-600">
                Pilih tujuan transaksi sebelum melanjutkan proses pengiriman dan pembayaran.
              </p>

              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => setTransactionDestinationType("outlet")}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-lg border text-xs sm:text-sm font-semibold transition-colors ${transactionDestinationType === "outlet"
                    ? "border-emerald-500 bg-emerald-50 text-emerald-700"
                    : "border-gray-300 bg-white text-gray-800 hover:border-gray-400"
                    }`}
                >
                  <span>Outlet</span>
                  {transactionDestinationType === "outlet" && (
                    <span className="text-[11px] px-2 py-0.5 rounded-full bg-emerald-500 text-white">
                      Dipilih
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setTransactionDestinationType("umum")}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-lg border text-xs sm:text-sm font-semibold transition-colors ${transactionDestinationType === "umum"
                    ? "border-emerald-500 bg-emerald-50 text-emerald-700"
                    : "border-gray-300 bg-white text-gray-800 hover:border-gray-400"
                    }`}
                >
                  <span>Umum</span>
                  {transactionDestinationType === "umum" && (
                    <span className="text-[11px] px-2 py-0.5 rounded-full bg-emerald-500 text-white">
                      Dipilih
                    </span>
                  )}
                </button>
              </div>

              <div className="flex space-x-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowDestinationModal(false)}
                  className="flex-1 bg-gray-200 text-gray-700 font-semibold py-2 px-4 rounded-lg hover:bg-gray-300 transition-colors cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowDestinationModal(false);
                    setShowOutletModal(true);
                  }}
                  className="flex-1 bg-[#1283e3] text-white font-semibold py-2 px-4 rounded-lg hover:bg-[#0f6bb8] transition-colors cursor-pointer"
                >
                  Lanjut
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 2.1 Outlet & Note Modal (Gudang -> Outlet / Umum) */}
      {showOutletModal && (
        <div
          className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4 transition-opacity duration-200"
          onClick={() => setShowOutletModal(false)}
        >
          <div
            className="bg-white rounded-lg max-w-lg w-full max-h-[90vh] overflow-y-auto modal-enter"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6 space-y-5">
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-lg font-semibold text-gray-900">
                  Informasi Pengiriman
                </h3>
                <button
                  type="button"
                  onClick={() => setShowOutletModal(false)}
                  className="text-gray-400 hover:text-red-600"
                >
                  {/* icon X */}
                </button>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1">
                    {transactionDestinationType === "outlet"
                      ? "Outlet Tujuan"
                      : "Nama Pembeli"}
                  </label>
                  {transactionDestinationType === "outlet" ? (
                    <>
                      <Combobox value={selectedOutletId} onChange={(val) => {
                        setSelectedOutletId(val || "");
                        setOutletError("");
                      }}>
                        <div className="relative mt-1">
                          <div className="relative w-full cursor-default overflow-hidden rounded-lg bg-white text-left shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-white/75 focus-visible:ring-offset-2 focus-visible:ring-offset-teal-300 sm:text-sm border border-gray-300">
                            <ComboboxInput
                              className="w-full border-none py-2 pl-3 pr-10 text-sm leading-5 text-gray-900 focus:ring-0 outline-none"
                              displayValue={(id: any) => {
                                const found = outlets.find(o => o.id === id);
                                return found ? found.name : "";
                              }}
                              onChange={(event) => setOutletQuery(event.target.value)}
                              placeholder="Ketik nama outlet..."
                            />
                            <ComboboxButton className="absolute inset-y-0 right-0 flex items-center pr-2">
                              <ChevronsUpDown
                                className="h-5 w-5 text-gray-400"
                                aria-hidden="true"
                              />
                            </ComboboxButton>
                          </div>
                          <Transition
                            as={Fragment}
                            leave="transition ease-in duration-100"
                            leaveFrom="opacity-100"
                            leaveTo="opacity-0"
                            afterLeave={() => setOutletQuery("")}
                          >
                            <ComboboxOptions className="absolute mt-1 max-h-60 w-full overflow-auto rounded-md bg-white py-1 text-base shadow-lg ring-1 ring-black/5 focus:outline-none sm:text-sm z-50">
                              {filteredOutlets.length === 0 && outletQuery !== "" ? (
                                <div className="relative cursor-default select-none px-4 py-2 text-gray-700">
                                  Outlet tidak ditemukan.
                                </div>
                              ) : (
                                filteredOutlets.map((o) => (
                                  <ComboboxOption
                                    key={o.id}
                                    className={({ active }) =>
                                      `relative cursor-default select-none py-2 pl-10 pr-4 ${active ? "bg-[#1283e3] text-white" : "text-gray-900"
                                      }`
                                    }
                                    value={o.id}
                                  >
                                    {({ selected, active }) => (
                                      <>
                                        <span
                                          className={`block truncate ${selected ? "font-medium" : "font-normal"
                                            }`}
                                        >
                                          {o.name}
                                        </span>
                                        {selected ? (
                                          <span
                                            className={`absolute inset-y-0 left-0 flex items-center pl-3 ${active ? "text-white" : "text-[#1283e3]"
                                              }`}
                                          >
                                            <Check className="h-5 w-5" aria-hidden="true" />
                                          </span>
                                        ) : null}
                                      </>
                                    )}
                                  </ComboboxOption>
                                ))
                              )}
                            </ComboboxOptions>
                          </Transition>
                        </div>
                      </Combobox>
                      {outletError && (
                        <p className="mt-1 text-xs text-red-600 animate-pulse">
                          {outletError}
                        </p>
                      )}
                    </>
                  ) : (
                    <input
                      type="text"
                      value={payerName}
                      onChange={(e) => {
                        setPayerName(e.target.value);
                        setPayerNameError("");
                      }}
                      className="w-full px-3 py-2 border border-gray-300 text-black rounded-lg text-sm focus:ring-2 focus:ring-[#1283e3] focus:border-[#1283e3] outline-none"
                      placeholder="Nama pembeli"
                    />
                  )}
                  {payerNameError && transactionDestinationType === "umum" && (
                    <p className="mt-1 text-xs text-red-600 animate-pulse">
                      {payerNameError}
                    </p>
                  )}
                </div>

                {transactionDestinationType === "umum" && (
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-1">
                      No. Telp
                    </label>
                    <input
                      type="tel"
                      value={payerWhatsapp}
                      onChange={(e) => {
                        // Hanya izinkan angka
                        const digitsOnly = e.target.value.replace(/[^0-9]/g, "");
                        setPayerWhatsapp(digitsOnly);
                      }}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-[#1283e3] focus:border-[#1283e3] outline-none"
                      placeholder="Contoh: 0812..., 62812..."
                    />
                  </div>
                )}

                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1">
                    Via Pengiriman
                  </label>
                  <input
                    type="text"
                    value={shippingVia}
                    onChange={(e) => setShippingVia(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 text-black rounded-lg text-sm focus:ring-2 focus:ring-[#1283e3] focus:border-[#1283e3] outline-none"
                    placeholder="Contoh: Kurir internal, Ekspedisi, dll"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1">
                    Biaya Pengiriman
                  </label>
                  <input
                    type="text"
                    value={shippingCost}
                    onChange={(e) => handleShippingCostChange(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 text-black rounded-lg text-sm focus:ring-2 focus:ring-[#1283e3] focus:border-[#1283e3] outline-none"
                    placeholder="Contoh: 150.000"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1">
                    Info Pembayaran
                  </label>
                  {paymentInfoText ? (
                    <div className="flex flex-col gap-1">
                      <div className="flex items-center justify-between px-3 py-2 border border-gray-300 rounded-lg bg-gray-50 text-sm text-gray-800">
                        <span className="truncate mr-3">{paymentInfoText}</span>
                        <button
                          type="button"
                          onClick={() => {
                            setPaymentInfoText("");
                            setSelectedBankAccountId("");
                            setSelectedBankAccount(null);
                            setPaymentInfoError("");
                          }}
                          className="text-red-600 hover:text-red-800 text-xs font-semibold"
                        >
                          Hapus
                        </button>
                      </div>
                      {paymentInfoError && (
                        <p className="text-xs text-red-600 animate-pulse">
                          {paymentInfoError}
                        </p>
                      )}
                    </div>
                  ) : (
                    <div className="flex flex-col gap-1">
                      <button
                        type="button"
                        onClick={async () => {
                          await ensureBankAccountsLoaded();
                          setShowPaymentInfoModal(true);
                        }}
                        className="inline-flex items-center px-3 py-2 border border-dashed border-[#1283e3] text-[#1283e3] rounded-lg text-sm font-semibold hover:bg-[#1283e3]/5 transition-colors cursor-pointer"
                      >
                        Tambahkan
                      </button>
                      {paymentInfoError && (
                        <p className="text-xs text-red-600 animate-pulse">
                          {paymentInfoError}
                        </p>
                      )}
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1">
                    Catatan (Opsional)
                  </label>
                  <textarea
                    value={orderNotes}
                    onChange={(e) => setOrderNotes(e.target.value)}
                    placeholder=""
                    rows={3}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm text-gray-700 focus:ring-2 focus:ring-[#1283e3] focus:border-[#1283e3] outline-none resize-none"
                  />
                </div>

                <div className="flex justify-between items-center pt-2 border-t border-gray-200 mt-2">
                  <span className="text-sm text-gray-600">Total Barang</span>
                  <span className="text-base font-semibold text-[#1283e3]">
                    Rp{formatRupiah(cartTotal)}
                  </span>
                </div>
              </div>

              <div className="flex space-x-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowOutletModal(false);
                    setShippingVia("");
                    setShippingCost("");
                    setPaymentInfoText("");
                    setSelectedBankAccountId("");
                    setSelectedBankAccount(null);
                    setPaymentInfoError("");
                  }}
                  className="flex-1 bg-gray-200 text-gray-700 font-semibold py-2 px-4 rounded-lg hover:bg-gray-300 transition-colors cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    if (transactionDestinationType === "outlet") {
                      if (!selectedOutletId) {
                        setOutletError("Pilih outlet terlebih dahulu");
                        await notifyWithVibration(
                          "error",
                          "Pilih outlet tujuan terlebih dahulu"
                        );
                        return;
                      }

                      if (!selectedBankAccountId || !paymentInfoText) {
                        setPaymentInfoError(
                          "Rekening pembayaran wajib dipilih"
                        );
                        await notifyWithVibration(
                          "error",
                          "Rekening pembayaran wajib dipilih"
                        );
                        return;
                      }
                    } else {
                      if (!(payerName || "").trim()) {
                        setPayerNameError("Nama pembeli wajib diisi");
                        await notifyWithVibration(
                          "error",
                          "Nama pembeli wajib diisi"
                        );
                        return;
                      }

                      if (!selectedBankAccountId || !paymentInfoText) {
                        setPaymentInfoError("Info pembayaran wajib dipilih");
                        await notifyWithVibration(
                          "error",
                          "Info pembayaran wajib dipilih"
                        );
                        return;
                      }
                    }

                    setPaymentInfoError("");
                    setShowOutletModal(false);
                    openPaymentModal();
                  }}
                  className="flex-1 bg-[#1283e3] text-white font-semibold py-2 px-4 rounded-lg hover:bg-[#0f6bb8] transition-colors cursor-pointer"
                >
                  Konfirmasi & Proses
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showPaymentInfoModal && (
        <div
          className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
          onClick={() => setShowPaymentInfoModal(false)}
        >
          <div
            className="bg-white rounded-lg max-w-md w-full max-h-[90vh] overflow-y-auto modal-enter"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6 space-y-5">
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-lg font-semibold text-gray-900">
                  Info Pembayaran
                </h3>
                <button
                  type="button"
                  className="text-gray-400 hover:text-red-600"
                  onClick={() => setShowPaymentInfoModal(false)}
                >
                  {/* icon X sama seperti modal lain */}
                </button>
              </div>

              {/* No Rekening + tombol Pilih */}
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1">
                  No Rekening
                </label>
                <div className="flex items-center gap-2">
                  <select
                    value={selectedBankAccountId}
                    onChange={(e) => {
                      const val = e.target.value;
                      setSelectedBankAccountId(val);
                      // Reset detail & error; detail baru akan diisi saat tombol "Pilih" ditekan
                      setSelectedBankAccount(null);
                      setPaymentInfoError("");
                    }}
                    className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm text-black focus:ring-2 focus:ring-[#1283e3] focus:border-[#1283e3] outline-none"
                    disabled={bankAccountsLoading}
                  >
                    <option value="">
                      {bankAccountsLoading
                        ? "Memuat daftar rekening..."
                        : "Pilih No Rekening"}
                    </option>
                    {bankAccounts.map((acc: any) => (
                      <option key={acc.id} value={acc.id}>
                        {acc.account_number}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => {
                      if (!selectedBankAccountId) return;
                      const found = bankAccounts.find(
                        (acc: any) => acc.id === selectedBankAccountId
                      );
                      if (found) {
                        setSelectedBankAccount(found);
                        setPaymentInfoError("");
                      }
                    }}
                    className="px-3 py-2 bg-[#1283e3] text-white text-sm font-semibold rounded-lg hover:bg-[#0f6bb8]"
                  >
                    Pilih
                  </button>
                </div>
              </div>

              {/* Nama Pemilik + Nama Bank (read-only) */}
              {selectedBankAccount && (
                <>
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-1">
                      Nama Pemilik Rekening
                    </label>
                    <div className="w-full px-3 py-2 border border-gray-200 rounded-lg bg-gray-50 text-sm text-gray-800">
                      {selectedBankAccount.account_name || "-"}
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-1">
                      Nama Bank
                    </label>
                    <div className="w-full px-3 py-2 border border-gray-200 rounded-lg bg-gray-50 text-sm text-gray-800">
                      {selectedBankAccount.bank_name || "-"}
                    </div>
                  </div>
                </>
              )}

              {/* Footer tombol */}
              <div className="flex justify-between items-center pt-4 border-t border-gray-200 mt-2">
                <button
                  type="button"
                  onClick={() => setShowPaymentInfoModal(false)}
                  className="px-4 py-2 rounded-lg bg-gray-200 text-gray-700 text-sm font-semibold hover:bg-gray-300"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={!selectedBankAccount}
                  onClick={async () => {
                    if (!selectedBankAccount) {
                      await notifyWithVibration(
                        "error",
                        "Pilih rekening dan tekan tombol Pilih terlebih dahulu"
                      );
                      return;
                    }
                    const found = selectedBankAccount;
                    const info = `${(found.bank_name || "").trim()}/${(
                      found.account_number || ""
                    ).trim()}/${(found.account_name || "").trim()}`;
                    setPaymentInfoText(info);
                    setShowPaymentInfoModal(false);
                  }}
                  className={`px-4 py-2 rounded-lg text-sm font-semibold ${selectedBankAccount
                    ? "bg-[#1283e3] text-white hover:bg-[#0f6bb8]"
                    : "bg-gray-300 text-gray-500 cursor-not-allowed"
                    }`}
                >
                  Simpan
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showCancelModal && (
        <div
          className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4 transition-opacity duration-200"
          onClick={closeCancelModal}
        >
          <div
            className="bg-white rounded-lg max-w-2xl w-full max-h-[90vh] modal-enter"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6">
              <h3 className="text-xl font-semibold text-gray-900 mb-8">
                Batalkan Pesanan
              </h3>
              <div className="mb-4">
                <label className="block text-[16px] font-semibold text-gray-700 mb-3">
                  Alasan Pembatalan:
                </label>
                <textarea
                  value={cancelNote}
                  onChange={(e) => {
                    setCancelNote(e.target.value);
                    setCancelNoteError(""); // Clear error on change
                  }}
                  placeholder="Masukkan alasan pembatalan..."
                  rows={3}
                  className={`text-gray-700 w-full px-3 py-2 border-2 ${cancelNoteError ? "border-red-500" : "border-gray-400"
                    } rounded-lg focus:ring-2 focus:ring-[#1283e3] focus:border-[#1283e3] outline-none resize-none`}
                />
                {cancelNoteError && (
                  <p className="text-red-600 text-sm mt-1">{cancelNoteError}</p>
                )}
              </div>
              <div className="flex space-x-3">
                <button
                  onClick={closeCancelModal}
                  className="flex-1 bg-gray-300 text-gray-700 font-semibold py-2 px-4 rounded-lg hover:bg-gray-400 transition-colors"
                >
                  Batal
                </button>
                <button
                  onClick={confirmCancelOrder}
                  className="flex-1 bg-red-600 text-white font-semibold py-2 px-4 rounded-lg hover:bg-red-700 transition-colors"
                >
                  Konfirmasi
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 4. Payment Method Modal (disabled in warehouse dashboard) */}
      {false && showPaymentModal && (
        <div
          className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4 transition-opacity duration-200"
          onClick={() => setShowPaymentModal(false)}
        >
          <div
            className="bg-white rounded-lg max-w-md w-full modal-enter"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">
                Pilih Metode Pembayaran
              </h3>
              <div className="space-y-3">
                {[
                  "CASH",
                  "QRIS",
                  "GOFOOD",
                  "Dual Pembayaran",
                  "DANA",
                  "Go-Pay",
                ].map((method) => {
                  const isEnabled = method === "CASH" || method === "QRIS";
                  return (
                    <button
                      key={method}
                      disabled={!isEnabled}
                      onClick={() => selectPaymentMethod(method)}
                      className={`w-full p-4 border-2 rounded-lg text-left ${isEnabled
                        ? "border-gray-300 hover:bg-gray-50 cursor-pointer"
                        : "border-gray-200 bg-gray-100 cursor-not-allowed opacity-50"
                        } transition-colors`}
                    >
                      <div className="flex items-center justify-between">
                        <span
                          className={`font-semibold ${isEnabled ? "text-gray-700" : "text-gray-400"
                            }`}
                        >
                          {method}
                        </span>
                        <svg
                          className={`w-5 h-5 font-semibold ${isEnabled ? "text-gray-700" : "text-gray-400"
                            }`}
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M9 5l7 7-7 7"
                          />
                        </svg>
                      </div>
                    </button>
                  );
                })}
              </div>
              <div className="mt-6">
                <button
                  onClick={() => {
                    setShowPaymentModal(false);
                    setShowPrePaymentForm(true);
                  }}
                  className="w-full bg-gray-200 text-gray-700 font-semibold py-2 px-4 rounded-lg hover:bg-gray-300 transition-colors cursor-pointer"
                >
                  Kembali
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 5. Cash Payment Method Page (Opsional) */}
      {showCashPayment && (
        <div
          className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4 transition-opacity duration-200"
          onClick={() => setShowCashPayment(false)}
        >
          <div
            className="bg-white rounded-lg max-w-md w-full modal-enter"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6">
              <h3 className="text-xl font-semibold text-gray-900 mb-4">
                Pembayaran Tunai
              </h3>
              <div className="space-y-3">
                <div>
                  <label className="block text-[15px] font-semibold text-gray-700 mb-1">
                    Total Pembayaran:
                  </label>
                  <div className="text-2xl font-bold text-gray-900">
                    Rp{formatRupiah(cartTotal)}
                  </div>
                </div>
                <div>
                  <label className="block text-[15px] font-semibold text-gray-700 mb-1">
                    Uang Diterima:
                  </label>
                  <div className="text-xl font-semibold text-gray-900 mb-4">
                    Rp{" "}
                    {cashInput
                      ? parseInt(cashInput).toLocaleString("id-ID")
                      : "0"}
                  </div>
                  <div className="grid grid-cols-3 gap-2 mb-6">
                    {[
                      "1",
                      "2",
                      "3",
                      "4",
                      "5",
                      "6",
                      "7",
                      "8",
                      "9",
                      "00",
                      "0",
                      "C",
                    ].map((num) => (
                      <button
                        key={num}
                        onClick={() => handleNumberInput(num)}
                        className="p-3 border-2 border-gray-400 text-black rounded-lg hover:bg-gray-50 transition-colors font-semibold cursor-pointer"
                      >
                        {num}
                      </button>
                    ))}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {["50000", "100000"].map((amount) => (
                      <button
                        key={amount}
                        onClick={() => handleQuickDenomination(amount)}
                        className="p-2 bg-blue-100 text-blue-700 rounded-lg hover:bg-blue-200 transition-colors text-sm font-semibold cursor-pointer"
                      >
                        Rp {parseInt(amount).toLocaleString("id-ID")}
                      </button>
                    ))}
                  </div>
                </div>
                {parseInt(cashInput) >= cartTotal && (
                  <div className="bg-green-100 p-3 rounded-lg text-green-700 flex flex-row justify-start items-center text-[15px]">
                    <div className="font-semibold mr-2">Kembalian:</div>
                    <div className="text-green-700">
                      Rp{formatRupiah(parseInt(cashInput) - cartTotal)}
                    </div>
                  </div>
                )}
              </div>
              <div className="flex space-x-3 mt-6">
                <button
                  onClick={() => {
                    setShowCashPayment(false);
                    setShowPaymentModal(true);
                  }}
                  className="flex-1 bg-gray-200 text-gray-700 py-2 px-4 rounded-lg hover:bg-gray-300 transition-colors cursor-pointer"
                >
                  Kembali
                </button>
                <button
                  onClick={processCashPayment}
                  className="flex-1 bg-[#1283e3] text-white py-2 px-4 rounded-lg hover:bg-[#0f6bb8] transition-colors cursor-pointer"
                >
                  Bayar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 6. Payment Success Page */}
      {showPaymentSuccess && successTransaction && (
        <div
          className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
          onClick={closePaymentSuccess}
        >
          <div
            className="bg-white rounded-lg max-w-2xl w-full max-h-[90vh] overflow-y-auto modal-enter"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6">
              <div className="relative min-h-[220px]">
                <div className="text-center pt-6">
                  <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                    <svg
                      className="w-8 h-8 text-green-600"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M5 13l4 4L19 7"
                      />
                    </svg>
                  </div>
                  <h3 className="text-2xl font-bold text-gray-900">
                    Transaksi dan surat jalan berhasil dibuat
                  </h3>
                </div>

                <div className="absolute bottom-0 right-0">
                  <button
                    onClick={closePaymentSuccess}
                    className="bg-gray-200 text-gray-800 font-semibold py-2 px-6 rounded-lg hover:bg-gray-300 transition-colors"
                  >
                    Tutup
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {showSaveTxModal && saveTxStatus === "loading" && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[70] p-4">
          <div className="bg-white rounded-lg w-full max-w-md p-6 shadow-xl">
            <div className="flex flex-col items-center gap-3">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#1283e3]"></div>
              <p className="text-gray-700 font-semibold">Memproses transaksi...</p>
              <p className="text-gray-500 text-sm">Mohon tunggu sebentar</p>
            </div>
          </div>
        </div>
      )}

      {showStockErrorModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[80] p-4">
          <div className="bg-white rounded-lg w-full max-w-md p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-base sm:text-lg font-semibold text-red-600 text-center mb-3">
              <span className="inline-flex items-center justify-center gap-2">
                <svg
                  aria-hidden="true"
                  xmlns="http://www.w3.org/2000/svg"
                  width="32"
                  height="32"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  className="text-red-600"
                >
                  <path d="M12 1.67c.955 0 1.845 .467 2.39 1.247l.105 .16l8.114 13.548a2.914 2.914 0 0 1 -2.307 4.363l-.195 .008h-16.225a2.914 2.914 0 0 1 -2.582 -4.2l.099 -.185l8.11 -13.538a2.914 2.914 0 0 1 2.491 -1.403zm.01 13.33l-.127 .007a1 1 0 0 0 0 1.986l.117 .007l.127 -.007a1 1 0 0 0 0 -1.986l-.117 -.007zm-.01 -7a1 1 0 0 0 -.993 .883l-.007 .117v4l.007 .117a1 1 0 0 0 1.986 0l.007 -.117v-4l-.007 -.117a1 1 0 0 0 -.993 -.883z" />
                </svg>
                <span>Warning</span>
              </span>
            </h2>
            <p className="text-xs sm:text-sm text-gray-700 text-center mb-3">
              {(() => {
                const hasZero = stockErrorItems.some(
                  (it) => Number(it.current_qty || 0) <= 0
                );
                const hasInsufficient = stockErrorItems.some((it) => {
                  const current = Number(it.current_qty || 0);
                  const requested = Number(it.requested_qty || 0);
                  return current > 0 && requested > current;
                });

                if (hasZero && hasInsufficient) {
                  return "Transaksi mengandung barang dengan stok 0 dan melebihi persediaan";
                }

                if (stockErrorType === "STOCK_ZERO" || hasZero) {
                  return "Ada barang yang mempunyai stok 0";
                }

                return "Ada barang yang melebihi stok tersedia";
              })()}
            </p>
            {stockErrorItems.length > 0 && (
              <div className="mb-4 max-h-64 overflow-y-auto overflow-x-auto border border-gray-200 rounded-lg">
                <table className="min-w-full text-xs">
                  <thead className="bg-gray-300 text-black sticky top-0 z-10">

                    <tr>
                      <th className="px-2 py-1 border-b text-left">Nama Barang</th>
                      <th className="px-2 py-1 border-b text-center">Stok Saat Ini</th>
                      <th className="px-2 py-1 border-b text-center">Yang Diminta</th>
                    </tr>
                  </thead>
                  <tbody>
                    {stockErrorItems.map((it, idx) => (
                      <tr
                        key={idx}
                        className={idx % 2 === 0 ? "bg-white" : "bg-gray-50"}
                      >
                        <td className="px-2 py-1 border-b text-left text-black">
                          {it.item_name || "-"}
                        </td>
                        <td className="px-2 py-1 border-b text-center text-black">
                          {Number(it.current_qty || 0).toLocaleString("id-ID")}
                        </td>
                        <td className="px-2 py-1 border-b text-center text-black">
                          {Number(it.requested_qty || 0).toLocaleString("id-ID")}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <div className="flex flex-col sm:flex-row gap-2 justify-between mt-2">
              <button
                type="button"
                className="flex-1 px-3 py-1.5 bg-green-300 rounded-lg text-xs sm:text-sm font-medium text-gray-700 hover:bg-green-400"
                onClick={() => {
                  setShowStockErrorModal(false);
                  setStockErrorItems([]);
                  router.push("/central-kitchen-warehouse/inventory/stok-masuk");
                }}
              >
                Pergi ke Stok Masuk
              </button>
              <button
                type="button"
                className="flex-1 px-3 py-1.5 rounded-lg border text-xs sm:text-sm font-medium text-gray-700 hover:bg-gray-50"
                onClick={() => {
                  setShowStockErrorModal(false);
                  setStockErrorItems([]);
                }}
              >
                Batal
              </button>
              <button
                type="button"
                className="flex-1 px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs sm:text-sm font-medium hover:bg-blue-700"
                onClick={() => {
                  setShowStockErrorModal(false);
                  setStockErrorItems([]);
                  router.push("/central-kitchen-warehouse/inventory/laporan-so");
                }}
              >
                Pergi ke Stok Opname
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Lock / retry modal when outlet is busy */}
      <SaveTransactionLoadingProgressModal
        show={showLockModal}
        message={lockMessage}

        onClose={() => setShowLockModal(false)}
      />

      {/* Draft Page */}
      {showDraftPage && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg max-w-4xl w-full max-h-[90vh] overflow-y-auto modal-enter">
            <div className="p-6">
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-xl font-semibold text-gray-900">
                  Draft Pesanan
                </h3>
                <button
                  onClick={() => setShowDraftPage(false)}
                  className="text-gray-400 hover:text-red-600"
                >
                  <svg
                    className="w-6 h-6"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M6 18L18 6M6 6l12 12"
                    />
                  </svg>
                </button>
              </div>

              {drafts.length === 0 ? (
                <div className="text-center py-8">
                  <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
                    <svg
                      className="w-8 h-8 text-gray-400"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                      />
                    </svg>
                  </div>
                  <p className="text-gray-500">Tidak ada draft pesanan</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {drafts.map((draft) => (
                    <div
                      key={draft.id}
                      className="border border-gray-200 rounded-lg p-4 hover:bg-gray-50 transition-colors"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex-1">
                          <div className="flex items-center space-x-4 mb-2">
                            <div>
                              <p className="text-sm text-gray-500">
                                {new Date(draft.timestamp).toLocaleString(
                                  "id-ID"
                                )}
                              </p>
                              <p className="font-semibold text-gray-900">
                                {(draft.cartItems || []).length} item
                              </p>
                            </div>
                            <div>
                              <p className="text-sm text-gray-500">Total</p>
                              <p className="font-semibold text-gray-900">
                                Rp{" "}
                                {(draft.cartTotal || 0).toLocaleString("id-ID")}
                              </p>
                            </div>
                            <div>
                              <p className="text-sm text-gray-500">Status</p>
                              <p className="text-sm font-medium text-blue-600">
                                {draft.paymentStep === "items" &&
                                  "Menambah Item"}
                                {draft.paymentStep === "cart" && "Keranjang"}
                                {draft.paymentStep === "pre-payment" &&
                                  "Informasi Pembeli"}
                                {draft.paymentStep === "payment-method" &&
                                  "Metode Pembayaran"}
                                {draft.paymentStep === "cash-payment" &&
                                  "Pembayaran Tunai"}
                              </p>
                            </div>
                          </div>
                          <div className="text-sm text-gray-600">
                            {(draft.cartItems || [])
                              .slice(0, 2)
                              .map((item: any, index: number) => (
                                <span key={index}>
                                  {item.quantity}x {item.name}
                                  {index <
                                    Math.min(
                                      (draft.cartItems || []).length,
                                      2
                                    ) -
                                    1 && ", "}
                                </span>
                              ))}
                            {(draft.cartItems || []).length > 2 && (
                              <span>
                                {" "}
                                dan {(draft.cartItems || []).length - 2} item
                                lainnya
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center space-x-2">
                          <button
                            onClick={() => {
                              if (loadDraft(draft.id)) {
                                setShowDraftPage(false);
                              }
                            }}
                            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm font-medium"
                          >
                            Edit
                          </button>
                          <button
                            onClick={() => {
                              if (window.confirm("Hapus draft ini?")) {
                                deleteDraft(draft.id);
                              }
                            }}
                            className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors text-sm font-medium"
                          >
                            Hapus
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}