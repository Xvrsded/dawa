"use client";

import { useEffect, useRef, useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "../../../contexts/AuthContext";
import { useCashierState } from "../../StateContext";
import {
  formatEnhancedReceipt,
  EnhancedReceiptData,
  ReceiptPrintMode,
} from "../../utils/receiptFormatter";
import { connectionService } from "../../utils/bluetoothConnectionService";
import { notifyWithVibration } from "../../utils/notificationUtils";
import { loadPrinterSettings } from "../../utils/printerUtilsUpdated";
import PrintProgressModal, {
  PrintStage,
} from "../../components/PrintProgressModal";
import SavePDFSrtukModal from "../../components/SavePDFSrtukModal";
import SaveStrukKasirAndCustomer from "../../components/SaveStrukKasirAndCustomer";
import { PieChart, Pie, Cell, ResponsiveContainer } from "recharts";

export default function TransaksiPage() {
  const router = useRouter();
  const {
    sidebarOpen
  } = useCashierState();

  // Loading state
  const [isLoading, setIsLoading] = useState(true);

  // Transaksi States
  const [transactions, setTransactions] = useState<any[]>([]);
  const [statusFilter, setStatusFilter] = useState<
    "all" | "success" | "failed" | "cancelled"
  >("all");
  const [timeFilter, setTimeFilter] = useState<"all" | "today" | "yesterday">(
    "all"
  );
  const [paymentFilter, setPaymentFilter] = useState<"all" | "CASH" | "QRIS">(
    "all"
  );
  const [orderNumberFilter, setOrderNumberFilter] = useState("");
  const [isFilterOpen, setIsFilterOpen] = useState(false);

  // Payment methods state
  const [paymentMethods, setPaymentMethods] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);

  const [bonusRules, setBonusRules] = useState<{
    daily: { omzet: number; bonus: number }[];
    monthly: { omzet: number; bonus: number }[];
  }>({ daily: [], monthly: [] });

  // Chart state
  const [pieIndex, setPieIndex] = useState<number | undefined>(undefined);

  const { user } = useAuth();
  const [showDetail, setShowDetail] = useState(false);
  const [detailTx, setDetailTx] = useState<any>(null);
  const [isClient, setIsClient] = useState(false);
  useEffect(() => setIsClient(true), []);

  const lastMonthlyBonusSyncRef = useRef<string | null>(null);

  // Fetch payment methods and products
  useEffect(() => {
    const fetchPaymentMethods = async () => {
      try {
        const res = await fetch("/api/payment-method");
        const json = await res.json();
        if (res.ok && json.success) {
          setPaymentMethods(json.data);
        }
      } catch (error) {
        console.error("Error fetching payment methods:", error);
      }
    };

    const fetchProducts = async () => {
      try {
        const res = await fetch("/api/products");
        const json = await res.json();
        if (res.ok && json.success) {
          setProducts(json.data);
        }
      } catch (error) {
        console.error("Error fetching products:", error);
      }
    };

    if (user) {
      fetchPaymentMethods();
      fetchProducts();
    }
  }, [user]);

  useEffect(() => {
    const fetchBonusRules = async () => {
      try {
        const res = await fetch("/api/outlet-keeper-bonus-rules");
        const json = await res.json().catch(() => ({}));
        if (res.ok && json?.success && json?.data) {
          const daily = Array.isArray(json.data.daily) ? json.data.daily : [];
          const monthly = Array.isArray(json.data.monthly) ? json.data.monthly : [];

          setBonusRules({
            daily: daily
              .map((r: any) => ({
                omzet: Number(r.omzet || 0),
                bonus: Number(r.bonus || 0),
              }))
              .filter((r: any) => Number.isFinite(r.omzet) && Number.isFinite(r.bonus))
              .sort((a: any, b: any) => a.omzet - b.omzet),
            monthly: monthly
              .map((r: any) => ({
                omzet: Number(r.omzet || 0),
                bonus: Number(r.bonus || 0),
              }))
              .filter((r: any) => Number.isFinite(r.omzet) && Number.isFinite(r.bonus))
              .sort((a: any, b: any) => a.omzet - b.omzet),
          });
        } else {
          setBonusRules({ daily: [], monthly: [] });
        }
      } catch (error) {
        console.error("Error fetching bonus rules:", error);
        setBonusRules({ daily: [], monthly: [] });
      }
    };

    if (user) {
      fetchBonusRules();
    }
  }, [user]);

  const [showPrintProgress, setShowPrintProgress] = useState(false);
  const [printProgress, setPrintProgress] = useState(0);
  const [printStage, setPrintStage] = useState<PrintStage>("preparing");
  const [printError, setPrintError] = useState<string | null>(null);
  const [isPrintingReceipt, setIsPrintingReceipt] = useState(false);
  const cancelPrintRef = useRef(false);

  const [showPdfOverlay, setShowPdfOverlay] = useState(false);
  const [pdfStatus, setPdfStatus] = useState<
    "idle" | "loading" | "success" | "error"
  >("idle");
  const [pdfBlob, setPdfBlob] = useState<Blob | null>(null);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [isSharingPdf, setIsSharingPdf] = useState(false);
  const [pdfContext, setPdfContext] = useState<"ereceipt" | "report">(
    "ereceipt"
  );

  // Jenis struk & overlay kontrol
  const [showReceiptTypeOverlay, setShowReceiptTypeOverlay] = useState(false);
  const [showFollowupReceiptOverlay, setShowFollowupReceiptOverlay] =
    useState(false);
  const [lastPrintedMode, setLastPrintedMode] =
    useState<ReceiptPrintMode | null>(null);

  const shortId = (id: string) => {
    if (!id) return "-";
    const s = String(id);
    return s.length > 12 ? `${s.slice(0, 12)}…` : s;
  };

  // Export laporan transaksi (berdasarkan filter aktif)
  const handleExportTransactionsPdf = async () => {
    if (filteredTransactions.length === 0) {
      await notifyWithVibration(
        "error",
        "Tidak ada transaksi yang bisa diexport. Atur filter terlebih dahulu."
      );
      return;
    }
    setPdfContext("report");
    setShowPdfOverlay(true);
    setPdfStatus("loading");
    setPdfError(null);
    setPdfBlob(null);

    try {
      const outletRes = await fetch("/api/outlet/current", { cache: "no-store" });
      const outletJson: any = await outletRes.json().catch(() => ({}));
      const outletData =
        outletJson?.data ?? outletJson?.outlet ?? outletJson ?? {};

      const fullName = (user as any)?.full_name || user?.username || "Kasir";

      const payload = {
        outlet: {
          name: outletData.name || outletData.outlet_name || "Dawa",
          address: outletData.address || outletData.alamat || "",
          phone: outletData.phone || outletData.whatsapp || "",
        },
        filters: {
          statusFilter,
          timeFilter,
          paymentFilter,
        },
        cashierName: fullName,
        transactions: filteredTransactions.map((tx: any) => ({
          order_number: tx.order_number || tx.id, // Use order_number as primary ID
          created_at: tx.createdAt || tx.raw?.created_at || "",
          payment_method: tx.raw?.payment_method_name || tx.metode || "", // Use payment_method_name from API
          status: tx.status || "",
          subtotal: Number(tx.subtotal ?? 0),
          discount: Number(tx.discount ?? 0),
          total: Number(tx.total ?? 0),
        })),
      };

      const res = await fetch("/api/transaction-report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        throw new Error("Gagal membuat laporan transaksi PDF");
      }

      const json: any = await res.json().catch(() => ({}));
      const base64: string | undefined = json?.pdfBase64 || json?.data?.pdfBase64;

      if (!base64) {
        throw new Error("File PDF tidak ditemukan pada response API");
      }

      const binary = atob(base64);
      const len = binary.length;
      const buffer = new Uint8Array(len);
      for (let i = 0; i < len; i++) {
        buffer[i] = binary.charCodeAt(i);
      }

      const blob = new Blob([buffer], { type: "application/pdf" });
      setPdfBlob(blob);
      setPdfStatus("success");

      await notifyWithVibration(
        "success",
        "Laporan transaksi berhasil dibuat dalam bentuk PDF"
      );

      // Auto download file dengan nama: Rekapan Transaksi {OutletName} {DD-MM-YYYY}.pdf
      try {
        const outletName =
          outletData.name || outletData.outlet_name || "Dawa";
        const safeOutletName = String(outletName)
          .trim()
          .replace(/[\\/:*?"<>|]/g, "-");
        const todayStr = new Date().toLocaleDateString("id-ID", {
          day: "2-digit",
          month: "2-digit",
          year: "numeric",
        });
        const fileName = `Rekapan Transaksi ${safeOutletName} ${todayStr}.pdf`;

        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = fileName;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      } catch (e) {
        console.error("Gagal auto-download laporan transaksi PDF", e);
      }
    } catch (error: any) {
      console.error("Error generate transaksi report PDF:", error);
      setPdfStatus("error");
      setPdfError(
        error?.message || "Terjadi kesalahan saat membuat laporan transaksi"
      );
      await notifyWithVibration(
        "error",
        "Laporan transaksi gagal dibuat dalam bentuk PDF"
      );
    }
  };

  const handlePrintReceiptFromDetailClick = () => {
    const canPrint = checkPrinterConnected();
    if (!canPrint) return;
    setShowReceiptTypeOverlay(true);
  };

  const formatRp = (n: any) =>
    `Rp. ${(Number(n) || 0).toLocaleString("id-ID")}`;

  const normalizeToPlus62 = (raw: string) => {
    if (!raw) return "";
    let s = (raw || "").trim();
    s = s.replace(/[^0-9+]/g, "");
    if (s.startsWith("+")) {
      const digits = s.replace(/\D/g, "");
      if (digits.startsWith("62")) return `+${digits}`;
      const cleaned = digits.replace(/^0+/, "");
      return `+62${cleaned}`;
    }
    if (s.startsWith("0")) {
      const cleaned = s.replace(/^0+/, "");
      return `+62${cleaned}`;
    }
    if (s.startsWith("62")) return `+${s}`;
    const digitsOnly = s.replace(/\D/g, "");
    return `+62${digitsOnly}`;
  };

  const checkPrinterConnected = () => {
    try {
      const settings = loadPrinterSettings();
      return !!(
        settings &&
        settings.printerEnabled &&
        settings.printerMac &&
        settings.printerName
      );
    } catch {
      return false;
    }
  };

  const printReceiptFromDetailWithMode = async (mode: ReceiptPrintMode) => {
    if (isPrintingReceipt) return;
    if (!detailTx) return;

    setIsPrintingReceipt(true);

    let printerSettings: any = null;

    try {
      cancelPrintRef.current = false;

      const { loadPrinterSettings: dynamicLoad } = await import(
        "../../utils/printerUtilsUpdated"
      );
      printerSettings = dynamicLoad();

      if (!printerSettings || !printerSettings.printerName) {
        const go = window.confirm(
          "Belum ada Printer yg di hubungkan, Cek dan atur di Pengaturan"
        );
        if (go) {
          router.push("/cashier/pengaturan");
        }
        return;
      }

      if (printerSettings.autoPrintManual) {
        const confirmPrint = await notifyWithVibration(
          "info",
          "Cetak struk pembayaran sekarang?"
        );
        if (!confirmPrint) return;
      }

      setShowPrintProgress(true);
      setPrintProgress(0);
      setPrintStage("preparing");
      setPrintError(null);

      setPrintStage("preparing");
      setPrintProgress(25);
      await new Promise((resolve) => setTimeout(resolve, 1500));
      if (cancelPrintRef.current) {
        throw new Error("__PRINT_CANCELLED__");
      }

      setPrintStage("connecting");
      setPrintProgress(50);
      await new Promise((resolve) => setTimeout(resolve, 500));
      if (cancelPrintRef.current) {
        throw new Error("__PRINT_CANCELLED__");
      }

      const connection = await connectionService.getConnectionForPrinting();

      setPrintStage("formatting");
      setPrintProgress(75);
      await new Promise((resolve) => setTimeout(resolve, 1500));
      if (cancelPrintRef.current) {
        throw new Error("__PRINT_CANCELLED__");
      }

      let outletName: string | undefined;
      let outletAddress: string | undefined;
      let outletPhone: string | undefined;
      try {
        const outletRes = await fetch("/api/outlet/current", { cache: "no-store" });
        const outletJson: any = await outletRes.json().catch(() => ({}));
        const outletData =
          outletJson?.data ?? outletJson?.outlet ?? outletJson ?? null;
        if (outletData) {
          outletName = outletData.name || outletData.outlet_name || "Dawa";
          outletAddress = outletData.address || outletData.alamat || "";
          outletPhone = outletData.phone || outletData.whatsapp || "";
        }
      } catch { }

      const fullName = (user as any)?.full_name || user?.username || "Kasir";
      const cashierFirstName = String(fullName).trim().split(" ")[0] || "Kasir";

      const itemsSource = Array.isArray(detailTx?.raw?.items)
        ? detailTx.raw.items
        : [];

      const subtotalValue = Number(
        detailTx?.subtotal ??
        detailTx?.raw?.subtotal ??
        detailTx?.raw?.total_amount ??
        detailTx?.total ??
        0
      );
      const discountValue = Number(
        detailTx?.discount ?? detailTx?.raw?.discount_amount ?? 0
      );
      const totalAfterDiscount = Math.max(0, subtotalValue - discountValue);

      const enhancedReceiptData: EnhancedReceiptData = {
        transactionId:
          detailTx.order_number || detailTx.id || `TRX-${Date.now()}`,
        orderNumber: detailTx.order_number || detailTx.id,
        date: detailTx.waktu || new Date().toLocaleString("id-ID"),
        kasir: cashierFirstName,
        buyerName: detailTx?.raw?.customer?.name,
        buyerWhatsapp: detailTx?.raw?.customer?.wa_number,
        items: itemsSource.map((it: any) => {
          const qty = Number(it.qty || it.quantity || 0);
          const unitPrice = Number(it.unit_price || it.price || 0);
          const discount = Number(it.discount || 0);
          const lineTotal = Number(it.line_total || 0);

          // Calculate unit discount for promo items
          let unitDiscount = 0;
          let calculatedPrice = unitPrice;

          if (discount > 0) {
            unitDiscount = Math.round(discount / qty);
            calculatedPrice = unitPrice - unitDiscount;
          }

          return {
            name: it.menu_name || it.name || "Unknown Item",
            qty: qty,
            price: calculatedPrice, // Use calculated price after discount
            total: lineTotal, // Ensure line_total is sent correctly
            normal_unit_price: unitPrice,
            promo_unit_price: calculatedPrice,
            order_type: it.order_type || 'DINE_IN',
            item_type: it.item_type || 'NORMAL',
            discount: discount,
            unitDiscount: unitDiscount,
            line_total: lineTotal, // Explicitly include line_total for receiptFormatter
            notes: it.notes || it.catatan,
          };
        }),
        subtotal: subtotalValue,
        // Diskon diambil dari detailTx.discount atau detailTx.raw.discount_amount
        // (sudah dihitung di discountValue) supaya baris Diskon di struk benar.
        discount: discountValue,
        total: totalAfterDiscount,
        paymentMethod: detailTx.payment_method_name || detailTx.metode,
        cashReceived: Number(detailTx?.raw?.paid_amount || detailTx?.cash_received || 0),
        // Change = kembalian yang dihitung dari cashReceived - total
        change: Number(detailTx?.raw?.paid_amount || detailTx?.cash_received || 0) - totalAfterDiscount,
        notes: detailTx.keterangan || "",
        outletName,
        outletAddress,
        outletPhone,
      };

      const logoPath = "/images/dawa-logo-1.png";
      const receiptData = await formatEnhancedReceipt(
        enhancedReceiptData,
        logoPath,
        mode
      );
      setPrintProgress(75);

      setPrintStage("sending");
      setPrintProgress(90);
      await new Promise((resolve) => setTimeout(resolve, 1500));
      if (cancelPrintRef.current) {
        throw new Error("__PRINT_CANCELLED__");
      }

      const { printUint8ArrayData } = await import(
        "../../utils/printerUtilsUpdated"
      );
      await printUint8ArrayData(receiptData, printerSettings);
      setPrintProgress(85);

      setPrintStage("printing");
      setPrintProgress(100);
      await new Promise((resolve) => setTimeout(resolve, 1500));

      setPrintStage("complete");

      await notifyWithVibration("success", "Resi berhasil dikirim ke printer!");

      setLastPrintedMode(mode);
      setShowFollowupReceiptOverlay(true);

      setTimeout(() => {
        setShowPrintProgress(false);
      }, 2000);
    } catch (error) {
      const isCancelled =
        error instanceof Error && error.message === "__PRINT_CANCELLED__";

      if (!isCancelled) {
        console.error("Error printing receipt:", error);
      }

      const errorMessage =
        error instanceof Error ? error.message : "Unknown error";

      if (!isCancelled) {
        setPrintStage("error");
        setPrintError(errorMessage);
        setPrintProgress(0);
      } else {
        setShowPrintProgress(false);
      }

      if (!isCancelled) {
        try {
          await new Promise((resolve) => setTimeout(resolve, 5000));

          if (printerSettings) {
            const { printUint8ArrayData } = await import(
              "../../utils/printerUtilsUpdated"
            );
            const feedBytes = new Uint8Array([0x0a, 0x0a, 0x0a, 0x0a]);
            await printUint8ArrayData(feedBytes, printerSettings);
          }
        } catch { }
      }
    } finally {
      setIsPrintingReceipt(false);
    }
  };

  const handleGenerateEReceiptPdfFromDetail = async () => {
    if (!detailTx) {
      await notifyWithVibration(
        "error",
        "Tidak ada transaksi yang dapat dicetak ke PDF!"
      );
      return;
    }

    setPdfContext("ereceipt");
    setShowPdfOverlay(true);
    setPdfStatus("loading");
    setPdfError(null);
    setPdfBlob(null);

    try {
      const outletRes = await fetch("/api/outlet/current", { cache: "no-store" });
      const outletJson: any = await outletRes.json().catch(() => ({}));
      const outletData =
        outletJson?.data ?? outletJson?.outlet ?? outletJson ?? {};

      const buyerName =
        detailTx?.raw?.customer?.name || "Pelanggan Setiap Dawa";
      const buyerWhatsappRaw = detailTx?.raw?.customer?.wa_number || "";

      const fullName = (user as any)?.full_name || user?.username || "Kasir";
      const cashierFirstName = String(fullName).trim().split(" ")[0] || "Kasir";

      const subtotalValue = Number(
        detailTx?.subtotal ??
        detailTx?.raw?.subtotal ??
        detailTx?.raw?.total_amount ??
        detailTx?.total ??
        0
      );
      const discountValue = Number(
        detailTx?.discount ?? detailTx?.raw?.discount_amount ?? 0
      );
      const totalAfterDiscount = Math.max(0, subtotalValue - discountValue);

      const payload = {
        hideTransactionId: true,
        transaction: {
          transactionId: detailTx.id || detailTx.order_number,
          id: detailTx.id,
          orderNumber: detailTx.order_number || detailTx.id,
          subtotal: subtotalValue,
          discount: discountValue,
          total: totalAfterDiscount,
          grand_total: totalAfterDiscount,
          paid_amount: detailTx?.raw?.paid_amount || detailTx?.cash_received || 0,
          change: detailTx?.raw?.change_amount || detailTx?.cash_change || 0,
          paymentMethod: detailTx.payment_method_name || detailTx.metode,
          metode: detailTx.payment_method_name || detailTx.metode,
          notes: detailTx.keterangan,
          keterangan: detailTx.keterangan,
          createdAt: detailTx.createdAt,
          items: Array.isArray(detailTx?.raw?.items)
            ? detailTx.raw.items.map((it: any) => {
              const qty = Number(it.qty || it.quantity || 0);
              const unitPrice = Number(it.unit_price || it.price || 0);
              const discount = Number(it.discount || 0);
              const lineTotal = Number(it.line_total || 0);

              // Calculate unit discount for promo items
              let unitDiscount = 0;
              let calculatedPrice = unitPrice;

              if (discount > 0) {
                unitDiscount = Math.round(discount / qty);
                calculatedPrice = unitPrice - unitDiscount;
              }

              return {
                name: it.menu_name || it.name || "Item",
                qty: qty,
                price: calculatedPrice, // Use calculated price after discount
                total: lineTotal,
                normal_unit_price: unitPrice,
                promo_unit_price: calculatedPrice,
                order_type: it.order_type || 'DINE_IN',
                item_type: it.item_type || 'NORMAL',
                discount: discount,
                unitDiscount: unitDiscount, // Add unit discount for PDF calculation
                unit_cost: Number(it.unit_cost || 0),
              };
            })
            : [],
        },
        outlet: {
          name: outletData.name || outletData.outlet_name || "Dawa",
          address: outletData.address || outletData.alamat || "",
          phone: outletData.phone || outletData.whatsapp || "",
          logoUrl: "/images/dawa-logo.png",
        },
        buyer: {
          name: buyerName,
          whatsapp: normalizeToPlus62(buyerWhatsappRaw || ""),
        },
        cashier: cashierFirstName,
        instagramQrUrl:
          "https://www.instagram.com/dawaminumanrempah?igsh=MTlsejF4ZTFncmVyZA==",
      };

      const res = await fetch("/api/generate-receipt", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        throw new Error("Gagal membuat E-Struk PDF");
      }

      const json: any = await res.json().catch(() => ({}));
      const base64: string | undefined = json?.pdfBase64 || json?.data?.pdfBase64;

      if (!base64) {
        throw new Error("File PDF tidak ditemukan pada response API");
      }

      const binary = atob(base64);
      const len = binary.length;
      const buffer = new Uint8Array(len);
      for (let i = 0; i < len; i++) {
        buffer[i] = binary.charCodeAt(i);
      }

      const blob = new Blob([buffer], { type: "application/pdf" });
      setPdfBlob(blob);
      setPdfStatus("success");

      await notifyWithVibration(
        "success",
        "Struk berhasil dicetak ke dalam PDF"
      );
    } catch (error: any) {
      console.error("Error generate E-Struk PDF:", error);
      setPdfStatus("error");
      setPdfError(
        error?.message || "Terjadi kesalahan saat mencetak struk ke PDF"
      );
      await notifyWithVibration(
        "error",
        "Struk gagal dicetak ke dalam PDF"
      );
    }
  };

  const buildEReceiptFileNameFromDetail = () => {
    const customerName = detailTx.order_number || "Pelanggan";
    const kode = String(customerName)
      .trim()
      .replace(/[\\/:*?"<>|]/g, "-");
    return `Struk ${kode || "Pelanggan"}.pdf`;
  };

  const handleShareEReceiptPdfFromDetail = async () => {
    if (!pdfBlob || !detailTx) return;

    try {
      setIsSharingPdf(true);

      const message =
        "Hallo Pelanggan Setia Dawa, Terima kasih atas kunjungannya hari ini, berikut struk belanja anda";

      const ua = (navigator && navigator.userAgent) || "";
      const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(ua);

      // Ambil nomor WhatsApp pelanggan
      const buyerWhatsappRaw = detailTx?.raw?.customer?.wa_number || "";
      const normalized = normalizeToPlus62(buyerWhatsappRaw || "");
      const digits = (normalized || "").replace(/\D+/g, "");
      const waNumber = digits.startsWith("62")
        ? digits
        : `62${digits.replace(/^0+/, "")}`;

      // Coba Web Share API untuk mobile (agar file bisa ter-attach)
      if (isMobile) {
        const fileName = buildEReceiptFileNameFromDetail();
        const file = new File([pdfBlob], fileName, {
          type: "application/pdf",
        });

        const anyNavigator: any = navigator;
        if (
          anyNavigator?.canShare &&
          anyNavigator.canShare({ files: [file] }) &&
          anyNavigator.share
        ) {
          await anyNavigator.share({
            files: [file],
            text: message,
            title: "E-Struk Belanja",
          });
          return;
        }
      }

      // Langsung buka WhatsApp (mobile atau desktop) tanpa pilihan
      const waUrl = isMobile
        ? `https://wa.me/${waNumber}?text=${encodeURIComponent(message)}`
        : `https://web.whatsapp.com/send?phone=${waNumber}&text=${encodeURIComponent(message)}`;

      // Auto download PDF untuk desktop agar mudah diattach
      if (!isMobile) {
        handleDownloadEReceiptPdfFromDetail();
      }

      window.open(waUrl, "_blank");

      // Notifikasi untuk desktop
      if (!isMobile) {
        await notifyWithVibration(
          "info",
          "PDF terdownload! Silakan drag & drop file PDF ke WhatsApp Web."
        );
      }

    } catch (error) {
      console.error("Error share E-Struk PDF:", error);
      await notifyWithVibration(
        "error",
        "Gagal membuka WhatsApp untuk mengirim E-Struk"
      );
    } finally {
      setIsSharingPdf(false);
    }
  };

  const handleDownloadEReceiptPdfFromDetail = () => {
    if (!pdfBlob) return;

    const fileName = buildEReceiptFileNameFromDetail();
    const url = URL.createObjectURL(pdfBlob);
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handlePreviewEReceiptPdfFromDetail = () => {
    if (!pdfBlob) return;

    const url = URL.createObjectURL(pdfBlob);
    window.open(url, "_blank");
  };

  const handlePreviewReportPdf = () => {
    if (!pdfBlob) return;

    const url = URL.createObjectURL(pdfBlob);
    window.open(url, "_blank");
  };

  // Fetch transactions from API
  useEffect(() => {
    const fetchTransactions = async () => {
      setIsLoading(true);
      try {
        const res = await fetch("/api/transaction");
        const json = await res.json();

        if (res.ok && json.success && Array.isArray(json.data)) {
          // Get transactions from localStorage for cash_received and change
          const savedTransactions = JSON.parse(
            localStorage.getItem("transactions") || "[]"
          );

          // Transform API data to match existing structure
          const transformedData = json.data.map((item: any) => {
            // Find matching transaction in localStorage by order_number or id
            const savedTx = savedTransactions.find(
              (st: any) =>
                st.order_number === item.order_number ||
                st.id === item.id ||
                st.transactionId === item.order_number
            );

            const subtotal = parseFloat(item.total_amount) || 0;
            const discount = parseFloat(item.discount_amount) || 0;
            const totalAfter = Math.max(0, subtotal - discount);

            return {
              id: item.id || item.order_number,
              order_number: item.order_number || item.id,
              waktu: new Date(item.created_at).toLocaleString("id-ID", {
                day: "2-digit",
                month: "2-digit",
                year: "numeric",
                hour: "2-digit",
                minute: "2-digit",
              }),
              kasir: (() => {
                // Get first word of full_name if available, otherwise use username
                if (item.full_name) {
                  const firstName = item.full_name.split(" ")[0];
                  return firstName || user?.username || "kasir";
                }
                return user?.username || "kasir";
              })(),
              metode: item.payment_method_name || item.payment_method || "-",
              status:
                item.status === "success" ? "Sukses" : item.status || "Sukses",
              keterangan: item.note || "-",
              subtotal,
              discount,
              total: totalAfter,
              createdAt: item.created_at,
              cash_received:
                savedTx?.cashReceived ||
                savedTx?.cash_received ||
                subtotal ||
                0,
              change: savedTx?.change || 0,
              raw: {
                ...item,
                cash_received:
                  savedTx?.cashReceived ||
                  savedTx?.cash_received ||
                  subtotal ||
                  0,
                change: savedTx?.change || 0,
                subtotal,
                discount_amount: discount,
                total_after_discount: totalAfter,
              },
            };
          });

          // Filter 2 hari terakhir (fallback di frontend jika API belum filter)
          const now = Date.now();
          const twoDaysMs = 2 * 24 * 60 * 60 * 1000;
          const filteredData = transformedData.filter((tx: any) => {
            if (!tx.createdAt) return false;
            const ts = Date.parse(tx.createdAt);
            if (isNaN(ts)) return false;
            return now - ts <= twoDaysMs;
          });

          setTransactions(filteredData);
        } else {
          // Fallback to localStorage if API fails
          const savedTransactions = JSON.parse(
            localStorage.getItem("transactions") || "[]"
          );
          setTransactions(savedTransactions);
        }
      } catch (error) {
        console.error("Error fetching transactions:", error);
        // Fallback to localStorage if API fails
        const savedTransactions = JSON.parse(
          localStorage.getItem("transactions") || "[]"
        );
        setTransactions(savedTransactions);
      } finally {
        setIsLoading(false);
      }
    };

    fetchTransactions();
  }, [user]);

  // Determine which transactions are visible to the current user
  const visibleTransactions = (() => {
    const now = Date.now();
    const twoDaysMs = 2 * 24 * 60 * 60 * 1000;
    return transactions.filter((tx: any) => {
      // Management or other roles can see all; specifically restrict 'cashier'
      if (user?.role !== "cashier") return true;

      // If transaction has explicit createdAt, use it; otherwise hide legacy entries
      if (tx.createdAt) {
        const ts = Date.parse(tx.createdAt);
        if (isNaN(ts)) return false;
        return now - ts <= twoDaysMs;
      }

      // If no createdAt, attempt to parse waktu (best-effort), else hide
      if (tx.waktu) {
        const parsed = Date.parse(tx.waktu);
        if (!isNaN(parsed)) return now - parsed <= twoDaysMs;
      }
      return false;
    });
  })();

  // Normalization helper for status mapping
  const normalizeStatus = (s: string | undefined) => {
    const v = (s || "").toString().toLowerCase();
    if (v === "success" || v === "sukses") return "success" as const;
    if (v === "failed" || v === "gagal") return "failed" as const;
    if (v === "batal" || v === "dibatalkan") return "cancelled" as const;
    return v as any;
  };

  // Helper untuk parsing tanggal transaksi (createdAt atau waktu)
  const getTransactionDate = (tx: any): Date | null => {
    if (tx.createdAt) {
      const ts = Date.parse(tx.createdAt);
      if (!isNaN(ts)) return new Date(ts);
    }
    if (tx.waktu) {
      const ts = Date.parse(tx.waktu);
      if (!isNaN(ts)) return new Date(ts);
    }
    return null;
  };

  // Apply kombinasi filter: status, waktu, metode pembayaran
  const filteredTransactions = (() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    return visibleTransactions.filter((t) => {
      const normalizedStatus = normalizeStatus(t.status);

      // Buang semua transaksi dengan status 'draft' (tidak pernah ditampilkan)
      if (normalizedStatus === "draft") {
        return false;
      }

      // Status filter (success / failed / cancelled / all)
      if (statusFilter !== "all") {
        if (normalizedStatus !== statusFilter) return false;
      }

      // Metode pembayaran filter (CASH / QRIS)
      if (paymentFilter !== "all") {
        // Use payment_method_code from raw data, fallback to metode field
        const method = (t.raw?.payment_method_code || t.metode || "").toString();
        if (method !== paymentFilter) return false;
      }

      // Order Number filter
      if (orderNumberFilter !== "") {
        // Check if transaction contains the filtered order number
        const hasOrderNumber = (
          String(t.order_number || t.id || "").toLowerCase().includes(orderNumberFilter.toLowerCase()) ||
          String(t.id || "").toLowerCase().includes(orderNumberFilter.toLowerCase())
        );
        if (!hasOrderNumber) return false;
      }

      // Waktu filter (Hari Ini / Kemarin / Semua = 2 hari terakhir)
      const d = getTransactionDate(t);
      if (!d) return false;
      d.setHours(0, 0, 0, 0);
      const time = d.getTime();
      
      if (timeFilter === "today") {
        // Hanya hari ini
        if (time !== today.getTime()) return false;
      } else if (timeFilter === "yesterday") {
        // Hanya kemarin
        if (time !== yesterday.getTime()) return false;
      } else if (timeFilter === "all") {
        // Filter "Semua" menampilkan 2 hari terakhir: hari ini ATAU kemarin saja
        const todayTime = today.getTime();
        const yesterdayTime = yesterday.getTime();
        if (time !== todayTime && time !== yesterdayTime) return false;
      }

      return true;
    });
  })();

  // Pagination (client-side)
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  useEffect(() => {
    setCurrentPage(1);
  }, [statusFilter, timeFilter, paymentFilter, orderNumberFilter]);

  const totalRows = filteredTransactions.length;
  const totalPages = Math.max(1, Math.ceil(totalRows / pageSize));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const pageStartIndex = (safePage - 1) * pageSize;
  const pageEndIndex = Math.min(pageStartIndex + pageSize, totalRows);

  const paginatedTransactions = useMemo(() => {
    return filteredTransactions.slice(pageStartIndex, pageEndIndex);
  }, [filteredTransactions, pageStartIndex, pageEndIndex]);

  // Computed values untuk statistik dan chart
  const chartData = useMemo(() => {
    const stats: Record<string, { count: number; total: number }> = {};
    filteredTransactions.forEach((t) => {
      const method = t.raw?.payment_method_code || t.metode || "Tidak Diketahui";
      if (!stats[method]) stats[method] = { count: 0, total: 0 };
      stats[method].count += 1;
      stats[method].total += Number(t.total || 0);
    });
    return Object.entries(stats)
      .map(([name, data]) => ({ name, value: data.count, total: data.total }))
      .sort((a, b) => b.value - a.value);
  }, [filteredTransactions]);

  const totalUangMasuk = useMemo(
    () => filteredTransactions
      .filter((t) => normalizeStatus(t.status) === "success")
      .reduce((s, t) => s + Number(t.total || 0), 0),
    [filteredTransactions]
  );

  const totalCash = useMemo(
    () => filteredTransactions
      .filter((t) => normalizeStatus(t.status) === "success" && (t.raw?.payment_method_code === "CASH" || t.metode === "CASH"))
      .reduce((s, t) => s + Number(t.total || 0), 0),
    [filteredTransactions]
  );

  const totalQRIS = useMemo(
    () => filteredTransactions
      .filter((t) => normalizeStatus(t.status) === "success" && (t.raw?.payment_method_code === "QRIS" || t.metode === "QRIS"))
      .reduce((s, t) => s + Number(t.total || 0), 0),
    [filteredTransactions]
  );

  const totalGoFood = useMemo(
    () => filteredTransactions
      .filter((t) => normalizeStatus(t.status) === "success" && (t.raw?.payment_method_code === "GOFOOD" || t.metode === "GOFOOD" || t.metode === "GoFood"))
      .reduce((s, t) => s + Number(t.total || 0), 0),
    [filteredTransactions]
  );

  const totalDibatalkan = useMemo(
    () => filteredTransactions.filter((t) => normalizeStatus(t.status) === "cancelled").length,
    [filteredTransactions]
  );

  const rataNilai = useMemo(
    () => {
      const successTx = filteredTransactions.filter((t) => normalizeStatus(t.status) === "success");
      if (successTx.length === 0) return 0;
      return successTx.reduce((s, t) => s + Number(t.total || 0), 0) / successTx.length;
    },
    [filteredTransactions]
  );

  const bonusTiers = useMemo(() => bonusRules.daily || [], [bonusRules.daily]);

  // State untuk bonus dari database
  const [bonusData, setBonusData] = useState<{
    daily: { revenue: number; bonus: number };
    monthly: { revenue: number; bonus: number };
  }>({ daily: { revenue: 0, bonus: 0 }, monthly: { revenue: 0, bonus: 0 } });

  // Fetch bonus dari database
  useEffect(() => {
    const fetchBonus = async () => {
      try {
        const res = await fetch("/api/outlet-keeper-bonus");
        const json = await res.json();
        if (res.ok && json?.success && json?.data) {
          setBonusData(json.data);
        }
      } catch (error) {
        console.error("Error fetching bonus data:", error);
      }
    };

    if (user) {
      fetchBonus();
      // Refresh setiap 30 detik
      const interval = setInterval(fetchBonus, 30000);
      return () => clearInterval(interval);
    }
  }, [user]);

  const omzetHariIni = useMemo(() => {
    return bonusData.daily.revenue;
  }, [bonusData.daily.revenue]);

  const bonusHariIni = useMemo(() => {
    return bonusData.daily.bonus;
  }, [bonusData.daily.bonus]);

  const nextBonusTier = useMemo(() => {
    for (const tier of bonusTiers) {
      if (omzetHariIni < tier.omzet) return tier;
    }
    return null;
  }, [bonusTiers, omzetHariIni]);

  const bonusBulananTiers = useMemo(
    () => bonusRules.monthly || [],
    [bonusRules.monthly]
  );

  const omzetBulanIni = useMemo(() => {
    return bonusData.monthly.revenue;
  }, [bonusData.monthly.revenue]);

  const bonusBulanIni = useMemo(() => {
    return bonusData.monthly.bonus;
  }, [bonusData.monthly.bonus]);

  const nextBonusBulananTier = useMemo(() => {
    for (const tier of bonusBulananTiers) {
      if (omzetBulanIni < tier.omzet) return tier;
    }
    return null;
  }, [bonusBulananTiers, omzetBulanIni]);

  useEffect(() => {
    const syncMonthlyBonus = async () => {
      try {
        if (!user) return;

        const now = new Date();
        const monthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;

        // Guard: only sync once per month key for this page session
        if (lastMonthlyBonusSyncRef.current === monthKey) return;
        lastMonthlyBonusSyncRef.current = monthKey;

        await fetch("/api/outlet-keeper-bonus", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({}),
        });
      } catch (error) {
        console.error("Error syncing monthly bonus:", error);
      }
    };

    if (user && Number.isFinite(omzetBulanIni)) {
      syncMonthlyBonus();
    }
  }, [user, omzetBulanIni]);

  const COLORS = [
    "#0ea5e9", // Sky 500
    "#10b981", // Emerald 500
    "#f59e0b", // Amber 500
    "#ef4444", // Red 500
    "#8b5cf6", // Violet 500
    "#ec4899", // Pink 500
    "#6366f1", // Indigo 500
  ];

  // Loading UI dengan skeleton
  if (isLoading) {
    return (
      <div className="min-h-screen w-full bg-gray-50 p-4 sm:p-6 space-y-4">
        {/* Header Skeleton */}
        <div className="flex items-center justify-between">
          <div className="h-6 bg-gray-200 rounded w-32 animate-pulse"></div>
        </div>

        {/* Tabs Skeleton */}
        <div className="flex items-center gap-2 overflow-x-auto">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-10 bg-gray-200 rounded-lg w-20 animate-pulse"
            ></div>
          ))}
        </div>

        {/* Table Skeleton */}
        <div className="bg-white rounded-lg border shadow-sm">
          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-4 px-4 py-3 bg-gray-50">
            {[1, 2, 3, 4, 5, 6, 7].map((i) => (
              <div
                key={i}
                className="h-4 bg-gray-200 rounded animate-pulse"
              ></div>
            ))}
          </div>
          {[1, 2, 3, 4, 5].map((i) => (
            <div
              key={i}
              className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-4 px-4 py-3 border-b border-gray-100"
            >
              {[1, 2, 3, 4, 5, 6, 7].map((j) => (
                <div
                  key={j}
                  className="h-4 bg-gray-100 rounded animate-pulse"
                ></div>
              ))}
            </div>
          ))}
        </div>

        {/* Summary Cards Skeleton */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="bg-white rounded-lg border p-4">
              <div className="h-4 bg-gray-200 rounded w-24 mb-2 animate-pulse"></div>
              <div className="h-8 bg-gray-200 rounded w-16 animate-pulse"></div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <>
      <style jsx global>{`
        .recharts-wrapper path { outline: none !important; }
        .recharts-surface:focus { outline: none !important; }
        .recharts-layer:focus { outline: none !important; }
        .custom-scrollbar::-webkit-scrollbar {
          width: 4px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: transparent;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background-color: #e2e8f0;
          border-radius: 20px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background-color: #cbd5e1;
        }
      `}</style>
      <div className="min-h-screen bg-gray-50 flex">
        <div className="flex-1 bg-white">
          <div className="p-2 sm:p-4 lg:p-6 space-y-3 sm:space-y-4">
            {/* Header */}
            <div className="flex items-center justify-between">
              <h2 className="text-lg sm:text-xl font-semibold text-gray-900">
                Transaksi Pelanggan
              </h2>
            </div>

            {/* Filter Box */}
            <div>
              <div className="bg-white border rounded-lg p-3 sm:p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 sm:gap-3">
                <div className="flex-1 min-w-0">
                  <p className="text-sm sm:text-base font-semibold text-gray-800 text-center sm:text-left">
                    Cari Transaksi
                  </p>
                  <p className="text-xs text-gray-500 hidden sm:block">
                    Pilih transaksi yang mau ditampilkan berdasarkan Status, Waktu, dan Metode Pembayaran.
                  </p>
                </div>
                <div className="flex flex-col sm:flex-row gap-2 sm:gap-3 w-full sm:w-auto justify-end">
                  <button
                    type="button"
                    onClick={() => setIsFilterOpen((prev) => !prev)}
                    className="w-full sm:w-auto flex items-center justify-center px-3 py-2 text-xs sm:text-sm font-semibold rounded-lg border border-blue-400 bg-gray-50 hover:bg-gray-100 text-gray-800 cursor-pointer"
                  >
                    {isFilterOpen ? "Tutup" : "Pilih Filter"}
                  </button>
                </div>
              </div>

              {isFilterOpen && (
                <div className="mt-2 bg-white border rounded-lg p-3 sm:p-4 space-y-4">
                  {/* Filter Status */}
                  <div>
                    <p className="text-xs sm:text-sm font-semibold text-gray-700 mb-2">
                      Status Transaksi
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {[
                        {
                          key: "all" as const,
                          name: "Semua",
                          color: "gray",
                        },
                        {
                          key: "success" as const,
                          name: "Sukses",
                          color: "green",
                        },
                        {
                          key: "failed" as const,
                          name: "Gagal",
                          color: "orange",
                        },
                        {
                          key: "cancelled" as const,
                          name: "Batal",
                          color: "red",
                        },
                      ].map((t) => (
                        <button
                          key={t.key}
                          onClick={() => setStatusFilter(t.key)}
                          className={`flex items-center justify-center px-2 sm:px-3 py-1.5 border rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${t.color === "green"
                            ? "bg-green-50 border-green-200 text-green-700 hover:bg-green-100"
                            : t.color === "red"
                              ? "bg-red-50 border-red-200 text-red-700 hover:bg-red-100"
                              : t.color === "orange"
                                ? "bg-orange-50 border-orange-200 text-orange-700 hover:bg-orange-100"
                                : "bg-gray-50 border-gray-200 text-gray-700 hover:bg-gray-100"
                            } ${statusFilter === t.key
                              ? "ring-2 ring-offset-1 ring-[#1283e3]"
                              : ""
                            } cursor-pointer`}
                        >
                          {t.name}
                        </button>
                      ))}
                    </div>
                  </div>

                  <hr className="my-3 w-full border border-gray-300" />

                  {/* Filter Waktu */}
                  <div>
                    <p className="text-xs sm:text-sm font-semibold text-gray-700 mb-2">
                      Tanggal Transaksi
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {[
                        { key: "all" as const, label: "Semua" },
                        { key: "today" as const, label: "Hari Ini" },
                        { key: "yesterday" as const, label: "Kemarin" },
                      ].map((opt) => (
                        <button
                          key={opt.key}
                          onClick={() => setTimeFilter(opt.key)}
                          className={`flex items-center justify-center px-2 sm:px-3 py-1.5 border border-blue-400 rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap bg-blue-100 hover:bg-blue-200 text-gray-700 ${timeFilter === opt.key
                            ? "ring-2 ring-offset-1 ring-[#1283e3]"
                            : ""
                            } cursor-pointer`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <hr className="my-3 w-full border border-gray-300" />

                  {/* Filter Metode Pembayaran */}
                  <div>
                    <p className="text-xs sm:text-sm font-semibold text-gray-700 mb-2">
                      Metode Pembayaran
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <button
                        key="all"
                        onClick={() => setPaymentFilter("all")}
                        className={`flex items-center justify-center px-2 sm:px-3 py-1.5 border rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap bg-blue-100 hover:bg-blue-200 text-gray-700 ${paymentFilter === "all"
                          ? "ring-2 ring-offset-1 ring-[#1283e3]"
                          : ""
                          } cursor-pointer`}
                      >
                        Semua
                      </button>
                      {paymentMethods.filter((method: any) => method.is_active).map((method: any) => (
                        <button
                          key={method.code}
                          onClick={() => setPaymentFilter(method.code)}
                          className={`flex items-center justify-center px-2 sm:px-3 py-1.5 border rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap bg-blue-100 hover:bg-blue-200 text-gray-700 ${paymentFilter === method.code
                            ? "ring-2 ring-offset-1 ring-[#1283e3]"
                            : ""
                            } cursor-pointer`}
                        >
                          {method.name}
                        </button>
                      ))}
                    </div>
                  </div>

                  <hr className="my-3 w-full border border-gray-300" />

                  {/* Filter Kode/Order Number */}
                  <div>
                    <p className="text-xs sm:text-sm font-semibold text-gray-700 mb-2">
                      Filter Kode Transaksi
                    </p>
                    <input
                      type="text"
                      value={orderNumberFilter}
                      onChange={(e) => setOrderNumberFilter(e.target.value)}
                      placeholder="Masukkan Kode Transaksi..."
                      className="w-full px-3 py-2 text-gray-700 border-2 border-gray-400 rounded-lg focus:ring-2 focus:ring-[#1283e3] focus:border-[#1283e3] outline-none text-sm"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Table - Mobile responsive */}
            <div className="bg-white rounded-lg border shadow-sm overflow-x-auto">
              {/* Desktop Table */}
              <div className="hidden lg:block">
                <table className="w-full min-w-[900px]">
                  <thead>
                    <tr className="bg-gray-50">
                      <th className="px-4 py-3 text-center text-xs font-semibold text-gray-600" style={{ width: '5%' }}>No.</th>
                      <th className="px-4 py-3 text-center text-xs font-semibold text-gray-600" style={{ width: '15%' }}>ID</th>
                      <th className="px-4 py-3 text-center text-xs font-semibold text-gray-600" style={{ width: '18%' }}>Waktu</th>
                      <th className="px-4 py-3 text-center text-xs font-semibold text-gray-600" style={{ width: '12%' }}>Kasir</th>
                      <th className="px-4 py-3 text-center text-xs font-semibold text-gray-600" style={{ width: '10%' }}>Metode</th>
                      <th className="px-4 py-3 text-center text-xs font-semibold text-gray-600" style={{ width: '8%' }}>Status</th>
                      <th className="px-4 py-3 text-center text-xs font-semibold text-gray-600" style={{ width: '20%' }}>Keterangan</th>
                      <th className="px-4 py-3 text-center text-xs font-semibold text-gray-600" style={{ width: '12%' }}>Total</th>
                      <th className="px-4 py-3 text-right text-xs font-semibold text-gray-600" style={{ width: '5%' }}>Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {paginatedTransactions.length > 0 ? (
                      paginatedTransactions.map((transaction, index) => (
                        <tr
                          key={`${transaction.id}-${index}`}
                          className={`border-b text-sm ${index % 2 === 0 ? 'bg-white' : 'bg-gray-50'
                            }`}
                        >
                          <td className="px-4 py-3 text-center font-semibold text-gray-600">{pageStartIndex + index + 1}</td>
                          <td className="px-4 py-3">
                            <div
                              className="font-medium text-gray-900 text-center overflow-hidden"
                              title={transaction.order_number || "-"}
                              style={{
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap'
                              }}
                            >
                              {transaction.order_number || "-"}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-center text-gray-600">{transaction.waktu}</td>
                          <td className="px-4 py-3 text-center text-gray-600">{transaction.kasir}</td>
                          <td className="px-4 py-3 text-center text-gray-600">
                            {transaction.payment_method_name || transaction.metode || "-"}
                          </td>
                          <td className="px-4 py-3">
                            <div
                              className={`w-16 py-1 text-center flex items-center justify-center rounded-lg text-xs font-semibold mx-auto ${transaction.status === "cancelled"
                                ? "bg-red-50 text-red-700 border border-red-200"
                                : transaction.status === "Sukses"
                                  ? "bg-green-50 text-green-700 border border-green-200"
                                  : transaction.status === "failed"
                                    ? "bg-orange-50 text-orange-700 border border-orange-200"
                                    : "bg-gray-50 text-gray-700 border border-gray-200"
                                }`}
                            >
                              {transaction.status}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <div
                              className="text-gray-600 text-[17px] text-center overflow-hidden text-ellipsis"
                              style={{
                                display: "-webkit-box",
                                WebkitLineClamp: 1,
                                WebkitBoxOrient: "vertical" as const,
                              }}
                            >
                              {transaction.keterangan || ""}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-center">
                            <div className="font-medium text-gray-900 text-[16px]">
                              {Number(transaction.discount || 0) > 0 ? (
                                <div className="flex flex-col items-center">
                                  <span className="text-xs text-gray-500 line-through">
                                    {formatRp(transaction.subtotal)}
                                  </span>
                                  <span>{formatRp(transaction.total)}</span>
                                </div>
                              ) : (
                                <span>{formatRp(transaction.total)}</span>
                              )}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <button
                              onClick={() => {
                                setDetailTx(transaction);
                                setShowDetail(true);
                              }}
                              className="px-3 py-1.5 rounded bg-blue-600 text-white text-xs hover:bg-blue-700 cursor-pointer"
                            >
                              Detail
                            </button>
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={9} className="p-6 text-center text-gray-500 text-sm">
                          Belum ada Transaksi 2 Hari Terakhir
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {/* Mobile/Tablet Cards */}
              <div className="lg:hidden">
                {paginatedTransactions.length > 0 ? (
                  paginatedTransactions.map((transaction, index) => (
                    <div
                      key={`${transaction.id}-${index}`}
                      className="p-3 sm:p-4 border-b border-gray-100 space-y-2"
                    >
                      {/* Header with ID and Status */}
                      <div className="flex items-start justify-between">
                        <div className="flex-1 min-w-0">
                          <div
                            className="font-medium text-gray-900 text-sm truncate"
                            title={transaction.order_number || "-"}
                          >
                            <span className="font-semibold">ID:</span>{" "}
                            {transaction.order_number || transaction.id}
                          </div>
                          <div className="text-sm text-gray-500 mt-1">
                            <span className="font-semibold">Waktu:</span>{" "}
                            {transaction.waktu}
                          </div>
                        </div>
                        <div
                          className={`px-2 py-1 rounded text-xs font-semibold ml-2 ${transaction.status === "cancelled"
                            ? "bg-red-50 text-red-700 border border-red-200"
                            : transaction.status === "Sukses"
                              ? "bg-green-50 text-green-700 border border-green-200"
                              : transaction.status === "failed"
                                ? "bg-orange-50 text-orange-700 border border-orange-200"
                                : "bg-gray-50 text-gray-700 border border-gray-200"
                            }`}
                        >
                          {transaction.status}
                        </div>
                      </div>

                      {/* Details Grid */}
                      <div className="grid grid-cols-2 gap-2 text-sm">
                        <div>
                          <span className="text-gray-500 font-semibold">
                            Kasir:
                          </span>
                          <div className="font-medium text-gray-900">
                            {transaction.kasir}
                          </div>
                        </div>
                        <div>
                          <span className="text-gray-500 font-semibold">
                            Metode:
                          </span>
                          <div className="font-medium text-gray-900">
                            {transaction.payment_method_name || transaction.metode || "-"}
                          </div>
                        </div>
                      </div>

                      {/* Keterangan */}
                      {transaction.keterangan && (
                        <div className="text-sm">
                          <span className="text-gray-500 font-semibold">
                            Keterangan:
                          </span>
                          <div className="text-gray-900 mt-1">
                            {transaction.keterangan}
                          </div>
                        </div>
                      )}

                      {/* Total */}
                      <div className="flex justify-end">
                        <div className="text-sm font-bold text-gray-900">
                          {Number(transaction.discount || 0) > 0 ? (
                            <div className="flex flex-col items-end">
                              <span className="text-[11px] text-gray-500 line-through">
                                {formatRp(transaction.subtotal)}
                              </span>
                              <span>{formatRp(transaction.total)}</span>
                            </div>
                          ) : (
                            <span>{formatRp(transaction.total)}</span>
                          )}
                        </div>
                      </div>
                      <div className="mt-2 text-right">
                        <button
                          onClick={() => {
                            setDetailTx(transaction);
                            setShowDetail(true);
                          }}
                          className="px-2 py-1 rounded bg-blue-600 text-white text-sm hover:bg-blue-700 cursor-pointer"
                        >
                          Detail
                        </button>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="p-6 text-center text-gray-500 text-sm">
                    Belum ada transaksi
                  </div>
                )}
              </div>
            </div>

            {/* Pagination Controls */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mt-3">
              <div className="text-xs sm:text-sm text-gray-600">
                Menampilkan <span className="font-semibold text-gray-800">{totalRows === 0 ? 0 : pageStartIndex + 1}</span>
                -<span className="font-semibold text-gray-800">{pageEndIndex}</span> dari{' '}
                <span className="font-semibold text-gray-800">{totalRows}</span> transaksi
              </div>

              <div className="flex items-center justify-between sm:justify-end gap-2">
                <select
                  value={pageSize}
                  onChange={(e) => {
                    const next = parseInt(e.target.value || '10');
                    setPageSize(Number.isFinite(next) && next > 0 ? next : 10);
                    setCurrentPage(1);
                  }}
                  className="px-2 py-1.5 text-xs sm:text-sm border border-gray-300 rounded-lg bg-white"
                >
                  {[5, 10, 20, 50].map((n) => (
                    <option key={n} value={n}>
                      {n}/hal
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={safePage <= 1}
                  className="px-3 py-1.5 rounded-lg border text-xs sm:text-sm font-semibold disabled:opacity-40 disabled:cursor-not-allowed hover:bg-gray-50"
                >
                  Sebelumnya
                </button>

                <div className="text-xs sm:text-sm text-gray-700">
                  Hal <span className="font-semibold">{safePage}</span> / <span className="font-semibold">{totalPages}</span>
                </div>

                <button
                  type="button"
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  disabled={safePage >= totalPages}
                  className="px-3 py-1.5 rounded-lg border text-xs sm:text-sm font-semibold disabled:opacity-40 disabled:cursor-not-allowed hover:bg-gray-50"
                >
                  Berikutnya
                </button>
              </div>
            </div>

            {/* Summary Cards - mengikuti hasil filter */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-4">
              {/* Pie Chart Section */}
              <div className="lg:col-span-1 bg-white rounded-xl border border-gray-200 p-5 shadow-sm flex flex-col">
                <div className="text-sm font-semibold text-gray-900 mb-4 flex items-center gap-2">
                  <span>📊</span> Distribusi Metode Bayar
                </div>

                <div className="flex flex-col sm:flex-row items-center gap-4 h-full">
                  {/* Chart Area */}
                  <div className="relative w-[200px] h-[200px] flex-shrink-0">
                    {/* Center Text */}
                    <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none z-10 transition-all duration-300">
                      <span className="text-[10px] text-gray-500 font-medium uppercase tracking-wide mb-1 px-2 text-center truncate w-full">
                        {pieIndex !== undefined && chartData[pieIndex] ? chartData[pieIndex].name : "Total"}
                      </span>

                      {/* Count */}
                      <div className="flex items-baseline gap-1">
                        <span className="text-2xl font-bold text-gray-900 transition-all duration-300 leading-none">
                          {pieIndex !== undefined && chartData[pieIndex] ? chartData[pieIndex].value : filteredTransactions.length}
                        </span>
                        <span className="text-xs text-gray-400 font-medium">Trx</span>
                      </div>

                      {/* Nominal */}
                      <span className="text-xs font-semibold text-gray-500 mt-1 transition-all duration-300">
                        {pieIndex !== undefined && chartData[pieIndex]
                          ? formatRp(chartData[pieIndex].total)
                          : formatRp(totalUangMasuk)}
                      </span>
                    </div>

                    {chartData.length > 0 ? (
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={chartData}
                            cx="50%"
                            cy="50%"
                            innerRadius={65}
                            outerRadius={85}
                            paddingAngle={4}
                            dataKey="value"
                            onMouseEnter={(_, index) => setPieIndex(index)}
                            onMouseLeave={() => setPieIndex(undefined)}
                            className="cursor-pointer outline-none focus:outline-none"
                          >
                            {chartData.map((entry, index) => (
                              <Cell
                                key={`cell-${index}`}
                                fill={COLORS[index % COLORS.length]}
                                stroke={pieIndex === index ? "#fff" : "transparent"}
                                strokeWidth={pieIndex === index ? 2 : 0}
                                style={{
                                  outline: 'none',
                                  filter: pieIndex === index ? 'drop-shadow(0px 4px 6px rgba(0,0,0,0.15))' : 'none',
                                  opacity: pieIndex !== undefined && pieIndex !== index ? 0.4 : 1,
                                  transition: 'all 0.3s ease'
                                }}
                                className="transition-all duration-300"
                              />
                            ))}
                          </Pie>
                        </PieChart>
                      </ResponsiveContainer>
                    ) : (
                      <div className="flex items-center justify-center h-full text-gray-300 text-xs italic">
                        No Data
                      </div>
                    )}
                  </div>

                  {/* Custom Legend */}
                  <div className="flex-1 w-full flex flex-col gap-2 overflow-y-auto max-h-[220px] pr-2 custom-scrollbar">
                    {chartData.map((entry, index) => (
                      <div
                        key={index}
                        className={`flex items-center justify-between p-2.5 rounded-lg cursor-pointer transition-all border border-transparent ${pieIndex === index
                          ? 'bg-blue-50 border-blue-100 shadow-sm'
                          : 'hover:bg-gray-50 border-gray-50'
                          }`}
                        onMouseEnter={() => setPieIndex(index)}
                        onMouseLeave={() => setPieIndex(undefined)}
                      >
                        <div className="flex items-center gap-3 overflow-hidden">
                          <div
                            className="w-2.5 h-2.5 rounded-full flex-shrink-0 shadow-sm"
                            style={{ backgroundColor: COLORS[index % COLORS.length] }}
                          />
                          <span className={`text-xs text-gray-700 truncate font-medium ${pieIndex === index ? 'text-blue-700' : ''}`}>
                            {entry.name}
                          </span>
                        </div>
                        <div className="flex items-center gap-3 text-xs">
                          <span className="font-bold text-gray-800">{entry.value}</span>
                          <span className="text-gray-400 w-9 text-right font-medium">
                            {((entry.value / (filteredTransactions.length || 1)) * 100).toFixed(0)}%
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Statistics Cards */}
              <div className="lg:col-span-2 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                {/* 1. Total Transaksi */}
                <div className="bg-white rounded-lg border p-3 sm:p-4">
                  <div className="text-xs text-gray-600">
                    Total Transaksi
                  </div>
                  <div className="text-lg sm:text-2xl font-bold text-gray-900">
                    {filteredTransactions.length}
                  </div>
                </div>

                {/* 2. Jumlah Uang Masuk Keseluruhan */}
                <div className="bg-white rounded-lg border p-3 sm:p-4">
                  <div className="text-xs text-gray-600">
                    Uang Masuk
                  </div>
                  <div className="text-sm sm:text-lg font-bold text-green-600">
                    {formatRp(totalUangMasuk)}
                  </div>
                </div>

                {/* BONUS HARIAN - DIKOMENTARI */}
                {/* <div className="bg-white rounded-lg border p-3 sm:p-4">
                  <div className="text-xs text-gray-600">
                    Bonus Harian
                  </div>
                  <div className="text-sm sm:text-lg font-bold text-gray-900">
                    {formatRp(bonusHariIni)}
                  </div>
                </div> */}

                {/* BONUS BULANAN - DIKOMENTARI */}
                {/* <div className="bg-white rounded-lg border p-3 sm:p-4">
                  <div className="text-xs text-gray-600">
                    Bonus Bulanan
                  </div>
                  <div className="text-sm sm:text-lg font-bold text-gray-900">
                    {formatRp(bonusBulanIni)}
                  </div>
                </div> */}

                {/* 3. Jumlah metode pembayaran Cash */}
                <div className="bg-white rounded-lg border p-3 sm:p-4">
                  <div className="text-xs text-gray-600">
                    Cash
                  </div>
                  <div className="text-sm sm:text-lg font-bold text-blue-600">
                    {formatRp(totalCash)}
                  </div>
                </div>

                {/* 4. Jumlah metode pembayaran QRIS */}
                <div className="bg-white rounded-lg border p-3 sm:p-4">
                  <div className="text-xs text-gray-600">
                    QRIS
                  </div>
                  <div className="text-sm sm:text-lg font-bold text-purple-600">
                    {formatRp(totalQRIS)}
                  </div>
                </div>

                {/* 5. Jumlah metode pembayaran GoFood */}
                <div className="bg-white rounded-lg border p-3 sm:p-4">
                  <div className="text-xs text-gray-600">
                    GoFood
                  </div>
                  <div className="text-sm sm:text-lg font-bold text-orange-600">
                    {formatRp(totalGoFood)}
                  </div>
                </div>

                {/* 6. Total Transaksi Dibatalkan */}
                <div className="bg-white rounded-lg border p-3 sm:p-4">
                  <div className="text-xs text-gray-600">
                    Dibatalkan
                  </div>
                  <div className="text-lg sm:text-2xl font-bold text-red-600">
                    {totalDibatalkan}
                  </div>
                </div>

                {/* 7. Rata-rata Nilai */}
                <div className="bg-white rounded-lg border p-3 sm:p-4 col-span-2">
                  <div className="text-xs text-gray-600">
                    Rata-rata Nilai
                  </div>
                  <div className="text-sm sm:text-lg font-bold text-gray-900">
                    {formatRp(rataNilai)}
                  </div>
                </div>
              </div>
            </div>

            {/* Keterangan Bonus Harian dan Bulanan - Full Width */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mt-4">
              {/* Bonus Harian */}
              <div className="bg-white rounded-lg border border-gray-200 p-4 sm:p-5 shadow-sm">
                <div className="border-l-4 border-blue-500 pl-4 py-2">
                  <h3 className="text-sm font-semibold text-gray-900 mb-1">Bonus Harian</h3>
                  <p className="text-sm text-gray-700">
                    Omzet hari ini <span className="font-semibold text-blue-600">{formatRp(omzetHariIni)}</span> | Bonus <span className="font-semibold text-green-600">{formatRp(bonusHariIni)}</span>
                  </p>
                </div>
              </div>

              {/* Bonus Bulanan */}
              <div className="bg-white rounded-lg border border-gray-200 p-4 sm:p-5 shadow-sm">
                <div className="border-l-4 border-purple-500 pl-4 py-2">
                  <h3 className="text-sm font-semibold text-gray-900 mb-1">Bonus Bulanan</h3>
                  <p className="text-sm text-gray-700 mb-1">
                    Estimasi bonus Bulananmu <span className="font-semibold text-purple-600">{formatRp(bonusBulanIni)}</span>
                  </p>
                  <p className="text-xs text-gray-500 italic">
                    (Nilai ini tidak FIX, angka pastinya ada pada slip gaji yang dibagikan oleh Tim Management).
                  </p>
                </div>
              </div>
            </div>

            {/* TABEL BONUS HARIAN DAN BULANAN - DIKOMENTARI */}
            {/* <div className="bg-white rounded-lg border p-4 sm:p-5 mt-4">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-3">
                    <div className="text-sm font-semibold text-gray-900">
                      Bonus Harian
                    </div>
                    <div className="text-xs text-gray-600">
                      Omset hari ini: <span className="font-semibold text-gray-900">{formatRp(omzetHariIni)}</span>
                      <span className="mx-1">|</span>
                      Bonus: <span className="font-semibold text-green-700">{formatRp(bonusHariIni)}</span>
                    </div>
                  </div>

                  <div className="text-xs text-gray-600 mb-3">
                    Bonus harian dihitung bertahap (step) berdasarkan omset: mulai dari omset awal, lalu naik setiap kelipatan omset step.
                  </div>

                  {nextBonusTier ? (
                    <div className="text-xs text-gray-600 mb-3">
                      Target berikutnya: <span className="font-semibold text-gray-900">{formatRp(nextBonusTier.omzet)}</span>
                      <span className="mx-1">(kurang</span>
                      <span className="font-semibold text-gray-900">{formatRp(Math.max(0, nextBonusTier.omzet - omzetHariIni))}</span>
                      <span className="ml-1">)</span>
                    </div>
                  ) : bonusTiers.length > 0 ? (
                    <div className="text-xs text-gray-600 mb-3">
                      Target bonus tertinggi sudah tercapai.
                    </div>
                  ) : (
                    <div className="text-xs text-gray-600 mb-3">
                      Aturan bonus harian belum tersedia.
                    </div>
                  )}

                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[360px] text-xs">
                      <thead>
                        <tr className="bg-gray-50">
                          <th className="px-3 py-2 text-left font-semibold text-gray-700 border">Omset</th>
                          <th className="px-3 py-2 text-right font-semibold text-gray-700 border">Bonus</th>
                        </tr>
                      </thead>
                      <tbody>
                        {bonusTiers.length > 0 ? (
                          bonusTiers.slice(0, 10).map((tier) => {
                            const active = omzetHariIni >= tier.omzet;
                            return (
                              <tr key={tier.omzet} className={active ? "bg-green-50" : "bg-white"}>
                                <td className="px-3 py-2 border font-medium text-gray-900">{formatRp(tier.omzet)}</td>
                                <td className="px-3 py-2 border text-right font-semibold text-gray-900">{formatRp(tier.bonus)}</td>
                              </tr>
                            );
                          })
                        ) : (
                          <tr>
                            <td colSpan={2} className="px-3 py-3 border text-center text-gray-500">
                              Aturan bonus harian belum tersedia
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>

                  {bonusTiers.length > 10 && (
                    <div className="mt-2 text-[11px] text-gray-500">
                      dan seterusnya
                    </div>
                  )}
                </div>

                <div className="lg:border-l lg:pl-4 border-gray-200">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-3">
                    <div className="text-sm font-semibold text-gray-900">
                      Bonus Bulanan
                    </div>
                    <div className="text-xs text-gray-600">
                      Omset bulan ini: <span className="font-semibold text-gray-900">{formatRp(omzetBulanIni)}</span>
                      <span className="mx-1">|</span>
                      Bonus: <span className="font-semibold text-green-700">{formatRp(bonusBulanIni)}</span>
                    </div>
                  </div>

                  <div className="text-xs text-gray-600 mb-3">
                    Bonus bulanan mengikuti aturan step berdasarkan total akumulasi omset harian dalam bulan berjalan.
                  </div>

                  {nextBonusBulananTier ? (
                    <div className="text-xs text-gray-600 mb-3">
                      Target berikutnya: <span className="font-semibold text-gray-900">{formatRp(nextBonusBulananTier.omzet)}</span>
                      <span className="mx-1">(kurang</span>
                      <span className="font-semibold text-gray-900">{formatRp(Math.max(0, nextBonusBulananTier.omzet - omzetBulanIni))}</span>
                      <span className="ml-1">)</span>
                    </div>
                  ) : (
                    <div className="text-xs text-gray-600 mb-3">
                      Target bonus tertinggi sudah tercapai.
                    </div>
                  )}

                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[360px] text-xs">
                      <thead>
                        <tr className="bg-gray-50">
                          <th className="px-3 py-2 text-left font-semibold text-gray-700 border">Omset</th>
                          <th className="px-3 py-2 text-right font-semibold text-gray-700 border">Bonus</th>
                        </tr>
                      </thead>
                      <tbody>
                        {bonusBulananTiers.length > 0 ? (
                          bonusBulananTiers.slice(0, 10).map((tier) => {
                            const active = omzetBulanIni >= tier.omzet;
                            return (
                              <tr key={tier.omzet} className={active ? "bg-green-50" : "bg-white"}>
                                <td className="px-3 py-2 border font-medium text-gray-900">{formatRp(tier.omzet)}</td>
                                <td className="px-3 py-2 border text-right font-semibold text-gray-900">{formatRp(tier.bonus)}</td>
                              </tr>
                            );
                          })
                        ) : (
                          <tr>
                            <td colSpan={2} className="px-3 py-3 border text-center text-gray-500">
                              Aturan bonus bulanan belum tersedia
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>

                  {bonusBulananTiers.length > 10 && (
                    <div className="mt-2 text-[11px] text-gray-500">
                      dan seterusnya
                    </div>
                  )}
                </div>
              </div>
            </div> */}
          </div>
        </div>
      </div>


      {showDetail && (
        <div
          className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
          onClick={() => setShowDetail(false)}
        >
          <div
            className="bg-white rounded-xl shadow-2xl border border-gray-100 w-full max-w-3xl max-h-[90vh] overflow-y-auto p-4 sm:p-6 transition-transform duration-200 ease-out"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg sm:text-xl font-semibold text-gray-900">
                Detail Transaksi
              </h3>
              <button
                onClick={() => setShowDetail(false)}
                className="text-gray-400 hover:text-red-600 text-xl cursor-pointer font-semibold transition-colors"
              >
                X
              </button>
            </div>
            <div className="space-y-2 text-gray-800 text-sm">
              <div>
                <span className="font-semibold">Id:</span>{" "}
                {detailTx?.order_number || detailTx?.id || "-"}
              </div>
              <div>
                <span className="font-semibold">Tanggal:</span>{" "}
                {detailTx?.waktu || "-"}
              </div>
              <div>
                <span className="font-semibold">Kasir:</span>{" "}
                {detailTx?.kasir || "-"}
              </div>
              <div>
                <span className="font-semibold">Status Pembayaran:</span>
                <span
                  className={`ml-2 px-2 py-0.5 rounded text-xs font-semibold shadow-sm transition-all duration-150 ${detailTx?.status === "Sukses"
                    ? "bg-green-50 text-green-700 border border-green-200"
                    : detailTx?.status === "Batal"
                      ? "bg-red-50 text-red-700 border border-red-200"
                      : "bg-orange-50 text-orange-700 border border-orange-200"
                    }`}
                >
                  {detailTx?.status || "Gagal"}
                </span>
              </div>
              <div>
                <span className="font-semibold">Metode Pembayaran:</span>{" "}
                {detailTx?.payment_method_name || detailTx?.metode || "-"}
              </div>
              <div className="pt-2">
                <span className="font-semibold">Catatan:</span>
                <div className="mt-1 px-2 py-1 bg-gray-50 rounded border border-gray-100 text-gray-700 font-medium italic">
                  {detailTx?.keterangan ||
                    "Transaksi ini Tidak Memiliki Catatan Apapun"}
                </div>
              </div>
            </div>

            <div className="mt-4 border-t border-gray-600 pt-3">
              <h4 className="font-semibold text-gray-900 mb-2">
                Informasi Pembeli:
              </h4>
              <div className="text-sm text-gray-800 bg-gray-50 rounded-lg border border-gray-100 p-3 sm:p-4 space-y-1">
                <div>
                  <span className="font-semibold">Nama:</span>{" "}
                  {detailTx?.raw?.customer?.name || "-"}
                </div>
                <div>
                  <span className="font-semibold">Nomor Whatsapp:</span>{" "}
                  {detailTx?.raw?.customer?.wa_number || "-"}
                </div>
              </div>
            </div>

            {/* Table Produk */}
            <div className="mt-4 border-t border-gray-600 pt-3">
              <h4 className="font-semibold text-gray-900 mb-2">
                Pembelian Produk:
              </h4>

              {/* Group items by order_type */}
              {(() => {
                const items = detailTx?.raw?.items || [];
                const dineInItems = items.filter((it: any) => it.order_type === 'DINE_IN');
                const takeAwayItems = items.filter((it: any) => it.order_type === 'TAKE_AWAY');

                const renderProductTable = (tableItems: any[], title: string, bgColor: string) => {
                  if (tableItems.length === 0) return null;

                  return (
                    <div className="mb-4">
                      <h5 className="font-semibold text-gray-800 mb-2 flex items-center gap-2">
                        <span className={`px-2 py-1 rounded text-xs font-semibold ${bgColor}`}>
                          {title}
                        </span>
                        <span className="text-xs text-gray-500">
                          ({tableItems.length} produk)
                        </span>
                      </h5>
                      <div className="overflow-x-auto bg-white border border-gray-100 shadow-sm">
                        <table className="w-full text-sm text-left">
                          <thead className="bg-gray-100 text-gray-700">
                            <tr>
                              <th className="p-2 border text-center">No</th>
                              <th className="p-2 border text-center">Nama Produk</th>
                              <th className="p-2 border text-center">Tipe</th>
                              <th className="p-2 border text-center">Harga Awal</th>
                              <th className="p-2 border text-center">Discount</th>
                              <th className="p-2 border text-center">Jumlah</th>
                              <th className="p-2 border text-center">Harga Total</th>
                            </tr>
                          </thead>
                          <tbody className="bg-gray-50 text-gray-700">
                            {tableItems.map((it: any, i: number) => (
                              <tr
                                key={i}
                                className="border-t hover:bg-blue-50/60 transition-colors"
                              >
                                <td className="p-2 border text-center font-semibold w-10">{i + 1}.</td>
                                <td className="p-2 border text-left">
                                  {it.menu_name || "-"}
                                </td>
                                <td className="p-2 border text-center">
                                  <span className={`px-2 py-1 rounded text-xs font-semibold ${it.item_type === 'PROMO'
                                    ? 'bg-purple-100 text-purple-700 border border-purple-200'
                                    : 'bg-blue-100 text-blue-700 border border-blue-200'
                                    }`}>
                                    {it.item_type || 'NORMAL'}
                                  </span>
                                </td>
                                <td className="p-2 border text-center">
                                  {formatRp(it.unit_price)}
                                </td>
                                <td className="p-2 border text-center">
                                  {formatRp(it.discount || 0)}
                                </td>
                                <td className="p-2 border text-center">{Number(it.qty || 0)}</td>
                                <td className="p-2 border text-center">
                                  {Number(it.discount || 0) > 0 ? (
                                    <div className="flex flex-col">
                                      <span className="text-xs text-gray-500 line-through">
                                        {formatRp(
                                          Number(it.unit_price || 0) *
                                          Number(it.qty || 0)
                                        )}
                                      </span>
                                      <span>{formatRp(it.line_total)}</span>
                                    </div>
                                  ) : (
                                    <span>{formatRp(it.line_total)}</span>
                                  )}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  );
                };

                return (
                  <>
                    {renderProductTable(dineInItems, '🍽️ Dine In', 'bg-green-100 text-green-700')}
                    {renderProductTable(takeAwayItems, '🥡 Take Away', 'bg-orange-100 text-orange-700')}

                    {dineInItems.length === 0 && takeAwayItems.length === 0 && (
                      <div className="text-center text-gray-500 py-4 bg-gray-50 rounded-lg border border-gray-100">
                        Memuat data produk...
                      </div>
                    )}
                  </>
                );
              })()}
            </div>

            {/* Summary Transaksi */}
            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="px-3 py-2 bg-gradient-to-r from-blue-50 via-indigo-50 to-purple-50 rounded-xl border border-indigo-100 flex flex-col sm:flex-row sm:items-center sm:justify-between text-sm sm:col-span-2 shadow-sm">
                <div className="flex items-center gap-2">
                  <span className="hidden sm:inline-flex items-center justify-center w-8 h-8 rounded-full bg-white shadow text-xs font-semibold text-blue-600">
                    Rp
                  </span>
                  <span className="font-semibold text-gray-700">
                    Harga Total:
                  </span>
                </div>
                <span className="mt-2 sm:mt-0 font-bold text-gray-900 text-right">
                  {(() => {
                    const subtotal =
                      Number(detailTx?.subtotal ?? detailTx?.raw?.subtotal ?? detailTx?.total ?? 0);
                    const discount =
                      Number(
                        detailTx?.discount ?? detailTx?.raw?.discount_amount ?? 0
                      );
                    const totalAfter = Math.max(0, subtotal - discount);

                    if (discount > 0) {
                      return (
                        <span className="flex flex-col items-end">
                          <span className="text-xs text-gray-500 line-through">
                            {formatRp(subtotal)}
                          </span>
                          <span>{formatRp(totalAfter)}</span>
                        </span>
                      );
                    }

                    return <span>{formatRp(totalAfter)}</span>;
                  })()}
                </span>
              </div>
              <div className="px-3 py-2 bg-gradient-to-r from-green-50 via-emerald-50 to-teal-50 rounded-xl border border-green-100 flex flex-col sm:flex-row sm:items-center sm:justify-between text-sm shadow-sm">
                <div className="flex items-center gap-2">
                  <span className="hidden sm:inline-flex items-center justify-center w-8 h-8 rounded-full bg-white shadow text-xs font-semibold text-green-600">
                    💰
                  </span>
                  <span className="font-semibold text-gray-700">
                    Uang yang Diberikan:
                  </span>
                </div>
                <span className="mt-2 sm:mt-0 font-bold text-gray-900 text-right">
                  {formatRp(detailTx?.raw?.paid_amount || detailTx?.cash_received || 0)}
                </span>
              </div>
              <div className="px-3 py-2 bg-gradient-to-r from-orange-50 via-amber-50 to-yellow-50 rounded-xl border border-orange-100 flex flex-col sm:flex-row sm:items-center sm:justify-between text-sm shadow-sm">
                <div className="flex items-center gap-2">
                  <span className="hidden sm:inline-flex items-center justify-center w-8 h-8 rounded-full bg-white shadow text-xs font-semibold text-orange-600">
                    🔄
                  </span>
                  <span className="font-semibold text-gray-700">
                    Kembalian:
                  </span>
                </div>
                <span className="mt-2 sm:mt-0 font-bold text-gray-900 text-right">
                  {formatRp(detailTx?.raw?.change_amount || detailTx?.cash_change || 0)}
                </span>
              </div>

              {/* Trigger Cetak Transaksi */}
              <div className="mt-4 flex flex-col sm:flex-row gap-3 sm:col-span-2">
                {(() => {
                  const canPrint = checkPrinterConnected();
                  return (
                    <>
                      <div className="flex-1">
                        <button
                          onClick={canPrint ? handlePrintReceiptFromDetailClick : undefined}
                          disabled={!canPrint}
                          className={`w-full text-sm sm:text-[16px] font-semibold py-2.5 px-4 rounded-lg transition-colors ${canPrint
                            ? "bg-blue-600 text-white hover:bg-blue-700 cursor-pointer"
                            : "bg-gray-300 text-gray-500 cursor-not-allowed"
                            }`}
                        >
                          🖨️ Cetak Struk
                        </button>
                        {!canPrint && (
                          <p className="mt-1 text-xs sm:text-sm text-red-600 text-center">
                            Untuk melakukan Print, koneksikan printer di halaman
                            {" "}
                            <button
                              type="button"
                              onClick={() => router.push("/cashier/pengaturan")}
                              className="underline-none font-semibold text-red-600"
                            >
                              "⚙️ Pengaturan"
                            </button>
                            .
                          </p>
                        )}
                      </div>
                      <button
                        onClick={handleGenerateEReceiptPdfFromDetail}
                        className="flex-1 bg-red-500 text-white text-sm sm:text-[16px] font-semibold py-2.5 px-4 h-11 rounded-lg hover:bg-red-600 transition-colors cursor-pointer"
                      >
                        📄 Cetak E-Struk (PDF)
                      </button>
                    </>
                  );
                })()}
              </div>
            </div>
          </div>
        </div>
      )}

      {showPrintProgress && (
        <PrintProgressModal
          show={showPrintProgress}
          progress={printProgress}
          stage={printStage}
          error={printError ?? undefined}
          onCancel={() => {
            cancelPrintRef.current = true;
            setShowPrintProgress(false);
          }}
        />
      )}

      {/* Struk Kasir & Customer Modal */}
      <SaveStrukKasirAndCustomer
        showReceiptTypeOverlay={showReceiptTypeOverlay}
        showFollowupReceiptOverlay={showFollowupReceiptOverlay}
        lastPrintedMode={lastPrintedMode}
        onCloseReceiptType={() => setShowReceiptTypeOverlay(false)}
        onCloseFollowup={() => setShowFollowupReceiptOverlay(false)}
        onSelectCustomer={() => {
          setShowReceiptTypeOverlay(false);
          printReceiptFromDetailWithMode("customer");
        }}
        onSelectKasir={() => {
          setShowReceiptTypeOverlay(false);
          printReceiptFromDetailWithMode("cashier");
        }}
        onContinue={() => {
          const nextMode: ReceiptPrintMode =
            lastPrintedMode === "customer" ? ("cashier" as ReceiptPrintMode) : ("customer" as ReceiptPrintMode);
          setShowFollowupReceiptOverlay(false);
          printReceiptFromDetailWithMode(nextMode);
        }}
      />

      {/* PDF Modal */}
      <SavePDFSrtukModal
        isOpen={showPdfOverlay}
        status={pdfStatus}
        error={pdfError}
        context={pdfContext}
        onClose={() => {
          setIsSharingPdf(false);
          setShowPdfOverlay(false);
        }}
        onRetry={pdfContext === 'ereceipt' ? handleGenerateEReceiptPdfFromDetail : handleExportTransactionsPdf}
        onShare={pdfContext === 'ereceipt' ? handleShareEReceiptPdfFromDetail : undefined}
        onPreview={undefined} // Commented out in original
        onDownload={pdfContext === 'ereceipt' ? handleDownloadEReceiptPdfFromDetail : undefined}
        isSharing={isSharingPdf}
      />
    </>
  );
}
