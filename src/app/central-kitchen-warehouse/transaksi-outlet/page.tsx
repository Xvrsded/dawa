"use client";

import { useEffect, useRef, useState, useMemo, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { Listbox, ListboxButton, ListboxOptions, ListboxOption } from "@headlessui/react";

interface OutletSaleRow {
  id: string;
  waktu: string;
  status: string;
  statusRaw: string;
  keterangan: string;
  total: number;
  createdAt: string | null;
  outletName: string;
  outletKeeperName: string;
  buyerName: string;
  raw: any;
}

interface ComplaintRow {
  id: string;
  complaintNumber?: string | null;
  saleId: string | null;
  outletId: string;
  outletName: string;
  saleDate: string | null;
  outletKeeperId: string | null;
  outletKeeperName: string;
  items: any[];
  createdAt: string | null;
  updatedAt: string | null;
  statusRaw: string;
  status: string;
  outletCode: string;
  warehouseName: string;
}

type DatePreset = "all" | "2" | "7" | "30";

const DATE_PRESET_OPTIONS: { value: DatePreset; label: string }[] = [
  { value: "all", label: "Semua" },
  { value: "2", label: "2 hari" },
  { value: "7", label: "7 hari" },
  { value: "30", label: "30 hari" },
];

type RiwayatOutletPageProps = {
  hideImportBulkButton?: boolean;
};

export default function RiwayatOutletPage({
  hideImportBulkButton = false,
}: RiwayatOutletPageProps) {
  return (
    <Suspense fallback={null}>
      <RiwayatOutletPageInner hideImportBulkButton={hideImportBulkButton} />
    </Suspense>
  );
}

function RiwayatOutletPageInner({
  hideImportBulkButton = false,
}: RiwayatOutletPageProps) {
  const searchParams = useSearchParams();
  const initialBuyerType = (searchParams?.get("buyer_type") || "OUTLET").toUpperCase();
  const [buyerTypeFilter, setBuyerTypeFilter] = useState<"ALL" | "OUTLET" | "GENERAL">(
    hideImportBulkButton ? "ALL" : (initialBuyerType as any)
  );
  
  const buyerType = buyerTypeFilter;

  const [warehouseSales, setWarehouseSales] = useState<OutletSaleRow[]>([]);
  const [warehouseSalesLoading, setWarehouseSalesLoading] = useState(false);
  const [isInitializing, setIsInitializing] = useState(true);
  const [detailTx, setDetailTx] = useState<OutletSaleRow | null>(null);

  const [txPage, setTxPage] = useState(1);
  const [txPageSize, setTxPageSize] = useState(10);

  const [txSearchByBuyerType, setTxSearchByBuyerType] = useState<
    Record<string, string>
  >({});
  const txSearch = txSearchByBuyerType[buyerType] || "";

  const [fromDate, setFromDate] = useState<string>("");
  const [toDate, setToDate] = useState<string>("");
  const [datePreset, setDatePreset] = useState<DatePreset>("all");

  const selectedPreset = useMemo(
    () =>
      DATE_PRESET_OPTIONS.find((opt) => opt.value === datePreset) ||
      DATE_PRESET_OPTIONS[0],
    [datePreset]
  );

  const formatDateTimeID = (value?: string | Date | null) => {
    if (!value) return "-";

    const d = value instanceof Date ? value : new Date(value);
    if (isNaN(d.getTime())) return "-";

    const date = d.toLocaleDateString("id-ID", {
      timeZone: "Asia/Jakarta",
      day: "2-digit",
      month: "short",
      year: "numeric",
    });

    const time = d.toLocaleTimeString("id-ID", {
      timeZone: "Asia/Jakarta",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });

    return `${date} ${time}`;
  };

  const formatTransactionNumber = (tx: OutletSaleRow) => {
    const raw = tx.raw || {};
    const orderNumber = (raw.order_number || "").toString().trim();
    return orderNumber || "-";
  };

  const handleDownloadSuratJalan = async (tx: OutletSaleRow) => {
    const raw = tx.raw || {};
    const orderNumberRaw = (raw.order_number || "").toString().trim();
    const saleDateValue: string | null = raw.sale_date || tx.createdAt;

    if (!orderNumberRaw || !saleDateValue) {
      alert("Surat jalan belum tersedia untuk transaksi ini.");
      return;
    }

    try {
      // Samakan format dengan helper generateSuratJalanPdf:
      // selalu pakai prefix 'S' di depan No Transaksi sebelum disimpan sebagai file.
      let noTransaksi = orderNumberRaw;
      if (!noTransaksi.startsWith("S")) {
        if (noTransaksi.length > 0) {
          noTransaksi = "S" + noTransaksi.slice(1);
        } else {
          noTransaksi = "S";
        }
      }

      const safeNoTransaksi = noTransaksi.replace(/[\\/:*?"<>|]/g, "-");

      const d = new Date(saleDateValue);
      if (isNaN(d.getTime())) {
        alert("Tanggal transaksi tidak valid untuk surat jalan.");
        return;
      }

      const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; // YYYY-MM
      const fileName = `Surat_Jalan_${safeNoTransaksi}.pdf`;
      const url = `/uploads/surat-jalan/${ym}/${encodeURIComponent(fileName)}`;

      // Cek apakah file ada di server sebelum download
      try {
        const checkRes = await fetch(url, { method: "HEAD" });
        if (!checkRes.ok) {
          alert("Maaf, file Surat Jalan belum tersedia di server. Transaksi ini mungkin dibuat sebelum fitur penyimpanan PDF aktif.");
          return;
        }
      } catch (err) {
        console.error("Gagal mengecek file:", err);
        // Tetap coba download jika fetch error (misal CORS/network), siapa tahu bisa
      }

      // Paksa browser untuk mengunduh file dengan nama yang sama
      const a = document.createElement("a");
      a.href = url;
      a.download = fileName;
      a.target = "_blank";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } catch (e) {
      console.error("Gagal membuka PDF surat jalan:", e);
      alert("Gagal membuka PDF surat jalan.");
    }
  };

  const handleDownloadInvoice = async (tx: OutletSaleRow) => {
    const raw = tx.raw || {};
    const orderNumberRaw = (raw.order_number || "").toString().trim();
    const saleDateValue: string | null = raw.sale_date || tx.createdAt;

    if (!orderNumberRaw || !saleDateValue) {
      alert("Invoice belum tersedia untuk transaksi ini.");
      return;
    }

    try {
      // Samakan format dengan helper generateSuratJalanPdf:
      // selalu pakai prefix 'S' di depan No Transaksi sebelum disimpan sebagai file.
      let noTransaksi = orderNumberRaw;
      if (!noTransaksi.startsWith("S")) {
        if (noTransaksi.length > 0) {
          noTransaksi = "S" + noTransaksi.slice(1);
        } else {
          noTransaksi = "S";
        }
      }

      const safeNoTransaksi = noTransaksi.replace(/[\\/:*?"<>|]/g, "-");

      const d = new Date(saleDateValue);
      if (isNaN(d.getTime())) {
        alert("Tanggal transaksi tidak valid untuk invoice.");
        return;
      }

      const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; // YYYY-MM
      const fileName = `Invoice_${safeNoTransaksi}.pdf`;
      const url = `/uploads/surat-jalan/${ym}/${encodeURIComponent(fileName)}`;

      // Cek apakah file ada di server sebelum download
      try {
        const checkRes = await fetch(url, { method: "HEAD" });
        if (!checkRes.ok) {
          alert("Maaf, file Invoice belum tersedia di server. Transaksi ini mungkin dibuat sebelum fitur penyimpanan PDF aktif.");
          return;
        }
      } catch (err) {
        console.error("Gagal mengecek file:", err);
        // Tetap coba download jika fetch error
      }

      // Paksa browser untuk mengunduh file dengan nama yang sama
      const a = document.createElement("a");
      a.href = url;
      a.download = fileName;
      a.target = "_blank";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } catch (e) {
      console.error("Gagal membuka PDF invoice:", e);
      alert("Gagal membuka PDF invoice.");
    }
  };

  const handleDelete = async (id: string) => {
    if (
      !confirm(
        "Apakah Anda yakin ingin menghapus transaksi ini? Data akan masuk ke Recycle Bin (Approval Management)."
      )
    ) {
      return;
    }

    try {
      const res = await fetch(`/api/warehouse-transaction-history/${id}`, {
        method: "DELETE",
      });
      const json = await res.json();

      if (res.ok && json.success) {
        setWarehouseSales((prev) => prev.filter((tx) => tx.id !== id));
        alert("Transaksi berhasil dihapus ke Recycle Bin.");
      } else {
        alert(json.message || "Gagal menghapus transaksi.");
      }
    } catch (e) {
      console.error("Gagal menghapus transaksi:", e);
      alert("Terjadi kesalahan saat menghapus transaksi.");
    }
  };

  const formatComplaintNumber = (
    ws: ComplaintRow,
    relatedTx?: OutletSaleRow | null
  ) => {
    const dateValue = ws.saleDate || ws.createdAt;
    if (!dateValue) return "-";

    const d = new Date(dateValue);
    if (isNaN(d.getTime())) return "-";

    const day = String(d.getDate()).padStart(2, "0");
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const year = d.getFullYear();

    const warehouseNameSource =
      ws.warehouseName || relatedTx?.raw?.warehouse_name || "";
    const warehouseName = warehouseNameSource.toString().toLowerCase();
    const warehouseCode = warehouseName.includes("surabaya") ? "S" : "P";

    const outletCodeSource =
      ws.outletCode || relatedTx?.raw?.outlet_code || "";
    const outletCode = outletCodeSource.toString().trim();

    const idSource = ws.id;
    const numericPart = (idSource || "").replace(/\D/g, "");
    const sequence = (numericPart.slice(-6) || "0").padStart(6, "0");

    return `K-WH-${warehouseCode}-${outletCode}-${day}-${month}-${year}-${sequence}`;
  };

  // Tab state: riwayat transaksi atau komplain
  const [activeTab, setActiveTab] = useState<"transaksi" | "komplain">(
    "transaksi"
  );

  // Komplain dari outlet ke gudang
  const [complaints, setComplaints] = useState<ComplaintRow[]>([]);
  const [complaintsLoading, setComplaintsLoading] = useState(false);
  const [complaintLoading, setComplaintLoading] = useState<
    Record<string, boolean>
  >({});
  const [detailComplaint, setDetailComplaint] = useState<ComplaintRow | null>(
    null
  );
  const [pendingResolveComplaint, setPendingResolveComplaint] =
    useState<ComplaintRow | null>(null);

  // Filter outlet (berlaku untuk kedua tab) - multi select seperti forecasting
  const [selectedOutletNames, setSelectedOutletNames] = useState<string[]>([]);
  const [showOutletFilter, setShowOutletFilter] = useState(false);
  const [outletSearch, setOutletSearch] = useState("");
  const outletFilterRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setSelectedOutletNames([]);
    setShowOutletFilter(false);
    setOutletSearch("");
    if (buyerType === "GENERAL") {
      setActiveTab("transaksi");
    }
  }, [buyerType]);

  const fetchWarehouseSales = async () => {
    setWarehouseSalesLoading(true);
    try {
      const resHist = await fetch("/api/warehouse/admin-transaction-history");
      const jsonHist = await resHist.json().catch(() => ({}));

      if (resHist.ok && jsonHist.success && Array.isArray(jsonHist.data)) {
        const transformed: OutletSaleRow[] = jsonHist.data.map((ws: any) => ({
          id: ws.id,
          waktu: formatDateTimeID(ws.sale_date),
          status:
            ws.verification_status === "diverifikasi"
              ? "Terverifikasi"
              : ws.verification_status === "complain"
                ? "Complain"
                : "Pending",
          statusRaw: ws.verification_status,
          keterangan: ws.note || "-",
          total: parseFloat(ws.total_amount) || 0,
          createdAt: ws.sale_date || null,
          outletName: ws.outlet_name || ws.outlet_id || "-",
          outletKeeperName: ws.outlet_keeper_name || "-",
          buyerName: (ws.buyer_name || "-").toString(),
          raw: ws,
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

  const fetchComplaints = async () => {
    setComplaintsLoading(true);
    try {
      const res = await fetch("/api/warehouse/complaint");
      const json = await res.json().catch(() => ({}));

      if (res.ok && json.success && Array.isArray(json.data)) {
        const transformed: ComplaintRow[] = json.data.map((row: any) => {
          const rawStatus = (row.status as string | null) || "open";
          const prettyStatus =
            rawStatus === "resolve"
              ? "Resolved"
              : rawStatus === "rejected"
                ? "Rejected"
                : "Open";

          return {
            id: row.id,
            complaintNumber: row.complaint_number || null,
            saleId: row.warehouse_sale_id || null,
            outletId: row.outlet_id,
            outletName: row.outlet_name || row.outlet_id || "-",
            saleDate: row.sale_date || null,
            outletKeeperId: row.outlet_keeper_id || null,
            outletKeeperName: row.outlet_keeper_name || "-",
            items: Array.isArray(row.items) ? row.items : [],
            createdAt: row.created_at || null,
            updatedAt: row.updated_at || null,
            statusRaw: rawStatus,
            status: prettyStatus,
          };
        });

        setComplaints(transformed);
      } else {
        setComplaints([]);
      }
    } catch (error) {
      console.error("Error fetching warehouse complaints:", error);
      setComplaints([]);
    } finally {
      setComplaintsLoading(false);
    }
  };

  useEffect(() => {
    const init = async () => {
      await Promise.all([fetchWarehouseSales(), fetchComplaints()]);
      setIsInitializing(false);
    };
    init();
  }, []);

  const detailTxRef = useRef<OutletSaleRow | null>(null);
  const detailComplaintRef = useRef<ComplaintRow | null>(null);
  const pendingResolveComplaintRef = useRef<ComplaintRow | null>(null);

  useEffect(() => {
    detailTxRef.current = detailTx;
  }, [detailTx]);

  useEffect(() => {
    detailComplaintRef.current = detailComplaint;
  }, [detailComplaint]);

  useEffect(() => {
    pendingResolveComplaintRef.current = pendingResolveComplaint;
  }, [pendingResolveComplaint]);

  useEffect(() => {
    let intervalId: number | undefined;

    const tick = async () => {
      if (typeof document !== "undefined" && document.hidden) return;
      if (activeTab === "komplain") {
        if (
          pendingResolveComplaintRef.current ||
          detailComplaintRef.current
        ) {
          return;
        }
        await fetchComplaints();
        return;
      }

      if (detailTxRef.current) return;
      await fetchWarehouseSales();
    };

    intervalId = window.setInterval(() => {
      tick();
    }, 60000);

    const onVisibilityChange = () => {
      if (document.hidden) return;
      tick();
    };

    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      if (intervalId) window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [activeTab]);

  const handleUpdateComplaintStatus = async (
    id: string,
    nextStatus: "open" | "resolve" | "rejected"
  ) => {
    if (!id) return;
    setComplaintLoading((prev) => ({ ...prev, [id]: true }));
    try {
      const res = await fetch("/api/warehouse/complaint", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ id, status: nextStatus }),
      });

      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        console.error("Gagal mengupdate status komplain", json);
        return;
      }

      setComplaints((prev) =>
        prev.map((ws) => {
          if (ws.id !== id) return ws;
          const prettyStatus =
            nextStatus === "resolve"
              ? "Resolved"
              : nextStatus === "rejected"
                ? "Rejected"
                : "Open";

          // Jika komplain diselesaikan (Resolved), sinkronkan juga status item di UI
          // supaya langsung berubah tanpa perlu refresh / reload data.
          const nextItems =
            nextStatus === "resolve" && Array.isArray(ws.items)
              ? ws.items.map((it: any) => {
                const issueType = (it.issue_type as string | null) || "";
                const nextReportStatus =
                  issueType === "damaged"
                    ? "menunggu_laporan"
                    : "dilaporkan";
                return {
                  ...it,
                  report_status: nextReportStatus,
                };
              })
              : ws.items;

          return {
            ...ws,
            statusRaw: nextStatus,
            status: prettyStatus,
            updatedAt: json.data?.updated_at || ws.updatedAt,
            items: nextItems,
          };
        })
      );
    } catch (e) {
      console.error("Error updating complaint status:", e);
    } finally {
      setComplaintLoading((prev) => ({ ...prev, [id]: false }));
    }
  };

  const handleComplaintStatusSelectChange = (
    ws: ComplaintRow,
    value: "open" | "resolve" | "rejected"
  ) => {
    if (value === "resolve" && ws.statusRaw === "open") {
      setPendingResolveComplaint(ws);
      return;
    }

    handleUpdateComplaintStatus(ws.id, value);
  };

  // Helper untuk apply preset ke from/to date
  const applyDatePreset = (preset: DatePreset) => {
    setDatePreset(preset);

    if (preset === "all") {
      setFromDate("");
      setToDate("");
      return;
    }

    const today = new Date();
    const toStr = today.toISOString().slice(0, 10); // yyyy-mm-dd

    const days = preset === "2" ? 2 : preset === "7" ? 7 : 30;
    const from = new Date(today);
    from.setDate(from.getDate() - (days - 1));
    const fromStr = from.toISOString().slice(0, 10);

    setFromDate(fromStr);
    setToDate(toStr);
  };

  // Helper filter tanggal untuk transaksi & komplain
  const isWithinRange = (value: string | null) => {
    if (!fromDate && !toDate) return true;
    if (!value) return false;
    const d = new Date(value);
    if (isNaN(d.getTime())) return false;

    if (fromDate) {
      const from = new Date(fromDate + "T00:00:00");
      if (d < from) return false;
    }

    if (toDate) {
      const to = new Date(toDate + "T23:59:59");
      if (d > to) return false;
    }

    return true;
  };

  const filteredWarehouseSales = warehouseSales.filter((tx) => {
    const inferredBuyerType = (() => {
      const rawBuyerType = (tx.raw?.buyer_type || "").toString().trim();
      if (rawBuyerType) return rawBuyerType.toUpperCase();

      const outletId = (tx.raw?.outlet_id || "").toString().trim();
      return outletId ? "OUTLET" : "GENERAL";
    })();

    if (buyerType === "GENERAL") {
      if (inferredBuyerType !== "GENERAL") return false;
    } else if (buyerType === "OUTLET") {
      if (inferredBuyerType === "GENERAL") return false;
    } else if (buyerType === "ALL") {
      // Show both OUTLET and GENERAL
    }

    if (!isWithinRange(tx.createdAt)) return false;
    if (
      selectedOutletNames.length > 0 &&
      !selectedOutletNames.includes(tx.outletName)
    ) {
      return false;
    }

    const q = txSearch.trim().toLowerCase();
    if (q) {
      const orderNumber = (tx.raw?.order_number || "").toString();
      const haystack = [
        orderNumber,
        tx.outletName,
        tx.outletKeeperName,
        tx.buyerName,
        tx.status,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }

    return true;
  });

  const totalFilteredNominal = filteredWarehouseSales
    .filter(tx => tx.statusRaw !== "cancelled" && tx.statusRaw !== "failed")
    .reduce((sum, tx) => sum + (tx.total || 0), 0);
  
  const formatRp = (n: number | string | null | undefined) =>
    `Rp ${Number(n || 0).toLocaleString("id-ID", { maximumFractionDigits: 0 })}`;


  useEffect(() => {
    setTxPage(1);
  }, [buyerType, fromDate, toDate, selectedOutletNames.join("|"), activeTab, txSearch]);

  const txTotalPages = Math.max(
    1,
    Math.ceil(filteredWarehouseSales.length / Math.max(1, txPageSize))
  );
  const txCurrentPage = Math.min(Math.max(1, txPage), txTotalPages);
  const paginatedWarehouseSales = useMemo(() => {
    const start = (txCurrentPage - 1) * txPageSize;
    return filteredWarehouseSales.slice(start, start + txPageSize);
  }, [filteredWarehouseSales, txCurrentPage, txPageSize]);

  const filteredComplaints = complaints.filter((c) => {
    if (buyerType === "GENERAL") return false;
    if (!isWithinRange(c.saleDate || c.createdAt)) return false;
    if (
      selectedOutletNames.length > 0 &&
      !selectedOutletNames.includes(c.outletName)
    ) {
      return false;
    }
    return true;
  });

  const hasAnyWarehouseSales = warehouseSales.length > 0;
  const hasAnyComplaints = complaints.length > 0;

  const warehouseSaleMap = new Map<string, OutletSaleRow>();
  warehouseSales.forEach((tx) => {
    warehouseSaleMap.set(tx.id, tx);
  });

  // Kumpulkan daftar outlet unik dari transaksi & komplain untuk dropdown filter
  const outletOptions = Array.from(
    new Set([
      ...warehouseSales.map((tx) => tx.outletName).filter(Boolean),
      ...complaints.map((c) => c.outletName).filter(Boolean),
    ])
  ).sort();

  // Tutup popover filter outlet jika klik di luar
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (!showOutletFilter) return;
      if (
        outletFilterRef.current &&
        outletFilterRef.current.contains(e.target as Node)
      ) {
        return;
      }
      setShowOutletFilter(false);
    };

    document.addEventListener("click", handleClickOutside);
    return () => document.removeEventListener("click", handleClickOutside);
  }, [showOutletFilter]);

  const showFullPageLoading = isInitializing ||
    (activeTab === "transaksi" && warehouseSalesLoading) ||
    (activeTab === "komplain" && complaintsLoading);

  if (showFullPageLoading) {
    return (
      <div className="w-full flex-1 flex flex-col items-center justify-center min-h-[40vh] gap-6">
        {/* Animated spinner */}
        <div className="relative w-16 h-16 sm:w-20 sm:h-20">
          <div className="absolute inset-0 rounded-full border-4 border-gray-100" />
          <div className="absolute inset-0 rounded-full border-4 border-transparent border-t-[#1283e3] animate-spin" />
          <div className="absolute inset-2 rounded-full border-4 border-transparent border-t-[#82bdf2] animate-spin" style={{ animationDuration: '1.5s', animationDirection: 'reverse' }} />
        </div>

        {/* Pulsing dots */}
        <div className="flex items-center gap-2">
          {[0, 1, 2].map((i) => (
            <span
              key={i}
              className="w-2.5 h-2.5 rounded-full bg-[#1283e3] animate-bounce"
              style={{ animationDelay: `${i * 0.15}s` }}
            />
          ))}
        </div>

        <div className="text-center space-y-1">
          <p className="text-sm sm:text-base font-semibold text-gray-700">Memuat Data</p>
          <p className="text-xs sm:text-sm text-gray-400">Sedang memeriksa ketersediaan laporan transaksi dan komplain...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-2">
        {buyerType !== "GENERAL" && (
          <div className="relative inline-flex rounded-full bg-gray-100 p-1 text-xs xs:text-xs">
            <span
              className={`absolute inset-y-1 left-1 w-1/2 rounded-full bg-white shadow-sm transition-transform duration-200 ease-out ${activeTab === "komplain" ? "translate-x-full" : "translate-x-0"
                }`}
            />
            <button
              type="button"
              onClick={() => setActiveTab("transaksi")}
              className={`relative z-10 flex-1 px-4 py-1.5 text-center font-semibold transition-colors ${activeTab === "transaksi"
                ? "text-emerald-600"
                : "text-gray-500 hover:text-gray-700"
                }`}
            >
              Riwayat Transaksi
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("komplain")}
              className={`relative z-10 flex-1 px-4 py-1.5 text-center font-semibold transition-colors ${activeTab === "komplain"
                ? "text-emerald-600"
                : "text-gray-500 hover:text-gray-700"
                }`}
            >
              Komplain
            </button>
          </div>
        )}

        <div className="flex items-center flex-wrap gap-2 text-[11px] sm:text-xs md:text-sm text-gray-700">
          {hideImportBulkButton && (
            <select
              value={buyerTypeFilter}
              onChange={(e) => setBuyerTypeFilter(e.target.value as any)}
              className="h-9 rounded-md border border-gray-300 bg-white px-2 text-[11px] sm:text-xs md:text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
            >
              <option value="ALL">Semua Jenis Transaksi</option>
              <option value="OUTLET">Ke Outlet</option>
              <option value="GENERAL">Ke Umum</option>
            </select>
          )}

          <div className="relative">
            <input
              type="text"
              value={txSearch}
              onChange={(e) => {
                const next = e.target.value;
                setTxSearchByBuyerType((prev) => ({
                  ...prev,
                  [buyerType]: next,
                }));
              }}
              className="h-9 w-44 sm:w-56 rounded-md border border-gray-300 bg-white px-3 text-[11px] sm:text-xs md:text-sm text-gray-800 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
              placeholder={buyerType === "GENERAL" ? "Cari transaksi/pembeli..." : "Cari transaksi/outlet..."}
            />
            {txSearch.trim().length > 0 && (
              <button
                type="button"
                onClick={() =>
                  setTxSearchByBuyerType((prev) => ({
                    ...prev,
                    [buyerType]: "",
                  }))
                }
                className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                aria-label="Clear search"
                title="Clear"
              >
                ×
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 h-9 bg-white px-2 rounded-md border border-gray-300">
            <input
              type="date"
              className="bg-transparent border-none text-[11px] sm:text-xs md:text-sm text-gray-800 focus:outline-none focus:ring-0 px-0 outline-none"
              value={fromDate}
              onChange={(e) => { setFromDate(e.target.value); setDatePreset("all"); }}
              style={{ width: "95px" }}
              title="Dari Tanggal"
            />
            <span className="text-gray-400">-</span>
            <input
              type="date"
              className="bg-transparent border-none text-[11px] sm:text-xs md:text-sm text-gray-800 focus:outline-none focus:ring-0 px-0 outline-none"
              value={toDate}
              onChange={(e) => { setToDate(e.target.value); setDatePreset("all"); }}
              style={{ width: "95px" }}
              title="Sampai Tanggal"
            />
          </div>

          {!hideImportBulkButton && buyerType !== "GENERAL" && (
            <button
              onClick={() => (window.location.href = "/central-kitchen-warehouse/transaksi/import")}
              className="inline-flex items-center justify-center px-3 sm:px-4 py-1.5 h-9 rounded-md border border-[#1283e3] bg-[#1283e3] text-white text-[11px] sm:text-xs font-semibold hover:bg-blue-600 whitespace-nowrap shadow-sm transition"
            >
              <svg className="w-4 h-4 mr-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12"
                />
              </svg>
              Import Bulk
            </button>
          )}
          {/* Filter Outlet: tombol + popover seperti forecasting */}
          {buyerType !== "GENERAL" && (
            <div className="relative" ref={outletFilterRef}>
              <button
                type="button"
                onClick={() => setShowOutletFilter((prev) => !prev)}
                className="inline-flex items-center justify-center px-3 sm:px-4 py-1.5 rounded-md border border-gray-300 text-[11px] sm:text-xs font-semibold text-gray-700 bg-stone-50 hover:bg-stone-100 whitespace-nowrap"
              >
                Filter Outlet
                {selectedOutletNames.length > 0 && (
                  <span className="ml-2 inline-flex items-center justify-center px-1.5 rounded-full bg-emerald-100 text-emerald-700 text-[10px]">
                    {selectedOutletNames.length}
                  </span>
                )}
              </button>

              {showOutletFilter && (
                <div className="absolute right-0 mt-2 w-64 sm:w-72 bg-white border border-gray-200 rounded-lg shadow-xl z-40 p-3 space-y-2">
                  <div className="text-xs font-semibold text-gray-800 mb-1">
                    Pilih Outlet
                  </div>
                  <div className="relative">
                    {/* Checkbox pilih semua di dalam search bar */}
                    <input
                      type="checkbox"
                      className="h-3.5 w-3.5 rounded border-gray-300 text-emerald-500 focus:ring-emerald-500 absolute left-2 top-1/2 -translate-y-1/2"
                      checked={
                        outletOptions.length > 0 &&
                        outletOptions.every((name) =>
                          selectedOutletNames.includes(name)
                        )
                      }
                      onChange={(e) => {
                        if (e.target.checked) {
                          setSelectedOutletNames(outletOptions);
                        } else {
                          setSelectedOutletNames([]);
                        }
                      }}
                    />
                    <input
                      type="text"
                      value={outletSearch}
                      onChange={(e) => setOutletSearch(e.target.value)}
                      className="w-full pl-8 pr-3 py-1.5 border border-gray-300 rounded-md text-xs sm:text-sm text-gray-800"
                      placeholder="Cari outlet..."
                    />
                  </div>

                  <div className="border border-gray-300 rounded-md max-h-64 overflow-auto mt-2">
                    {(() => {
                      const q = outletSearch.trim().toLowerCase();
                      const filtered = q
                        ? outletOptions.filter((name) =>
                          name.toLowerCase().includes(q)
                        )
                        : outletOptions;

                      if (filtered.length === 0) {
                        return (
                          <div className="px-3 py-3 text-[11px] text-gray-500 text-center">
                            Outlet tidak ditemukan.
                          </div>
                        );
                      }

                      return (
                        <ul className="divide-y divide-gray-100">
                          {filtered.map((name) => {
                            const checked = selectedOutletNames.includes(name);

                            const toggle = () => {
                              setSelectedOutletNames((prev) =>
                                prev.includes(name)
                                  ? prev.filter((v) => v !== name)
                                  : [...prev, name]
                              );
                            };

                            return (
                              <li
                                key={name}
                                className="flex items-center justify-between gap-2 px-3 py-2 hover:bg-gray-50 cursor-pointer"
                                onClick={toggle}
                              >
                                <div className="flex items-center gap-2">
                                  <input
                                    type="checkbox"
                                    className="h-3.5 w-3.5 rounded border-gray-300 text-emerald-500 focus:ring-emerald-500"
                                    checked={checked}
                                    onChange={(e) => {
                                      e.stopPropagation();
                                      toggle();
                                    }}
                                  />
                                  <span className="text-[11px] sm:text-xs text-gray-700">
                                    {name}
                                  </span>
                                </div>
                              </li>
                            );
                          })}
                        </ul>
                      );
                    })()}
                  </div>
                </div>
              )}
            </div>
          )}
          <div className="flex items-center gap-2">
            <Listbox
              value={selectedPreset}
              onChange={(opt) => applyDatePreset(opt.value)}
            >
              <div className="relative">
                <ListboxButton
                  className="
                  flex items-center justify-between
                  w-24 h-9
                  rounded-md border border-gray-300
                  bg-white px-3
                  text-[11px] sm:text-xs md:text-sm
                  font-medium text-gray-700
                  shadow-sm
                  hover:border-gray-400
                  focus:outline-none focus:ring-2 focus:ring-blue-500/40
                "
                >
                  <span>{selectedPreset.label}</span>
                  <span>
                    <svg aria-hidden="true"
                      xmlns="http://www.w3.org/2000/svg"
                      width="16"
                      height="12"
                      viewBox="0 0 24 24"
                      fill="currentColor"
                    >
                      <path d="M18 9c.852 0 1.297 .986 .783 1.623l-.076 .084l-6 6a1 1 0 0 1 -1.32 .083l-.094 -.083l-6 -6l-.083 -.094l-.054 -.077l-.054 -.096l-.017 -.036l-.027 -.067l-.032 -.108l-.01 -.053l-.01 -.06l-.004 -.057v-.118l.005 -.058l.009 -.06l.01 -.052l.032 -.108l.027 -.067l.07 -.132l.065 -.09l.073 -.081l.094 -.083l.077 -.054l.096 -.054l.036 -.017l.067 -.027l.108 -.032l.053 -.01l.06 -.01l.057 -.004l12.059 -.002z" />
                    </svg>
                  </span>
                </ListboxButton>

                <ListboxOptions
                  className="
                    absolute right-0 mt-1 w-28
                    rounded-lg
                    border border-gray-200
                    bg-white
                    shadow-lg
                    z-50
                    overflow-hidden
                  "
                >
                  {DATE_PRESET_OPTIONS.map((opt) => (
                    <ListboxOption
                      key={opt.value}
                      value={opt}
                      className={({ active }) =>
                        `
                        cursor-pointer select-none
                        px-3 py-2 text-[11px] sm:text-xs
                        ${active ? "bg-blue-50 text-blue-700" : "text-gray-700"}
                        `
                      }
                    >
                      {({ selected }) => (
                        <span className={selected ? "font-semibold text-blue-700" : ""}>
                          {opt.label}
                        </span>
                      )}
                    </ListboxOption>
                  ))}
                </ListboxOptions>
              </div>
            </Listbox>
          </div>
        </div>
      </div>

      {activeTab === "transaksi" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
          <div className="bg-white rounded-lg border p-4 shadow-sm">
            <div className="text-sm font-medium text-gray-500">Total Transaksi Selesai</div>
            <div className="text-2xl font-bold text-gray-900 mt-1">{filteredWarehouseSales.filter(t => t.statusRaw !== "cancelled" && t.statusRaw !== "failed").length}</div>
          </div>
          <div className="bg-white rounded-lg border p-4 shadow-sm">
            <div className="text-sm font-medium text-gray-500">Total Nominal Pendapatan</div>
            <div className="text-2xl font-bold text-gray-900 mt-1">{formatRp(totalFilteredNominal)}</div>
          </div>
        </div>
      )}


      {activeTab === "transaksi" ? (
        <div className="bg-white border border-gray-200 rounded-lg shadow-sm overflow-hidden">
          {warehouseSalesLoading ? null : filteredWarehouseSales.length === 0 ? (
            <div className="px-4 sm:px-6 py-6 text-center text-gray-500 text-sm">
              {hasAnyWarehouseSales
                ? "Tidak ada transaksi pada rentang tanggal ini."
                : "Belum ada data transaksi outlet dari gudang."}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full text-xs sm:text-sm">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-4 sm:px-6 py-2 text-center font-medium text-gray-600 whitespace-nowrap">
                      No Transaksi
                    </th>
                    {buyerType === "GENERAL" ? (
                      <th className="px-4 sm:px-6 py-2 text-center font-medium text-gray-600 whitespace-nowrap">
                        Nama Pembeli
                      </th>
                    ) : (
                      <>
                        <th className="px-4 sm:px-6 py-2 text-center font-medium text-gray-600 whitespace-nowrap">
                          Nama Outlet
                        </th>
                        <th className="px-4 sm:px-6 py-2 text-center font-medium text-gray-600 whitespace-nowrap">
                          Nama Petugas
                        </th>
                      </>
                    )}
                    <th className="px-4 sm:px-6 py-2 text-center font-medium text-gray-600 whitespace-nowrap">
                      Detail
                    </th>
                    <th className="px-4 sm:px-6 py-2 text-center font-medium text-gray-600 whitespace-nowrap">
                      Status
                    </th>
                    <th className="px-4 sm:px-6 py-2 text-center font-medium text-gray-600 whitespace-nowrap">
                      Aksi
                    </th>
                    <th className="px-4 sm:px-6 py-2 text-center font-medium text-gray-600 whitespace-nowrap">
                      Tanggal
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 bg-white">
                  {paginatedWarehouseSales.map((tx) => (
                    <tr key={tx.id} className="hover:bg-gray-50">
                      <td className="px-4 sm:px-6 py-2 align-top whitespace-nowrap text-gray-800 text-center">
                        {formatTransactionNumber(tx)}
                      </td>
                      {buyerType === "GENERAL" ? (
                        <td className="px-4 sm:px-6 py-2 align-top text-center whitespace-nowrap text-gray-800">
                          {tx.buyerName}
                        </td>
                      ) : (
                        <>
                          <td className="px-4 sm:px-6 py-2 align-top text-center whitespace-nowrap text-gray-800">
                            {tx.outletName}
                          </td>
                          <td className="px-4 sm:px-6 py-2 align-top text-center whitespace-nowrap text-gray-800">
                            {tx.outletKeeperName}
                          </td>
                        </>
                      )}
                      <td className="px-4 sm:px-6 py-2 align-top text-center">
                        {(tx.raw?.items || []).length > 0 ? (
                          <button
                            type="button"
                            onClick={() => setDetailTx(tx)}
                            className="inline-flex items-center px-2 py-1 rounded-lg border border-gray-300 text-[11px] sm:text-xs font-semibold text-neutral-700 hover:bg-gray-100"
                          >
                            View
                          </button>
                        ) : (
                          <span className="text-[11px] sm:text-xs text-gray-400">-</span>
                        )}
                      </td>
                      <td className="px-4 sm:px-6 py-2 align-top whitespace-nowrap text-center">
                        <span
                          className={`inline-flex items-center px-2 py-1 rounded-full text-[11px] font-medium ${tx.statusRaw === "diverifikasi"
                            ? "bg-green-50 text-green-700 border border-green-200"
                            : tx.statusRaw === "complain"
                              ? "bg-red-50 text-red-700 border border-red-200"
                              : "bg-yellow-50 text-yellow-700 border border-yellow-200"
                            }`}
                        >
                          {tx.status}
                        </span>
                      </td>
                      <td className="px-4 sm:px-6 py-2 align-top text-center">
                        <div className="flex flex-col sm:flex-row items-center justify-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleDownloadSuratJalan(tx)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-emerald-500 text-[11px] sm:text-xs font-semibold text-emerald-600 hover:bg-emerald-50 disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
                            disabled={!tx.raw?.order_number}
                            title="Download Surat Jalan"
                          >
                            <svg
                              className="w-3.5 h-3.5"
                              fill="none"
                              stroke="currentColor"
                              viewBox="0 0 24 24"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M9 19l3 3m0 0l3-3m-3 3V10"
                              />
                            </svg>
                            Surat Jalan
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDownloadInvoice(tx)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-blue-500 text-[11px] sm:text-xs font-semibold text-blue-600 hover:bg-blue-50 disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
                            disabled={!tx.raw?.order_number}
                            title="Download Invoice"
                          >
                            <svg
                              className="w-3.5 h-3.5"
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
                            Invoice
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(tx.id)}
                            className="inline-flex items-center px-3 py-1.5 rounded-lg border border-red-500 text-[11px] sm:text-xs font-semibold text-red-600 hover:bg-red-50 whitespace-nowrap"
                          >
                            Hapus
                          </button>
                        </div>
                      </td>
                      <td className="px-4 sm:px-6 py-2 align-top whitespace-nowrap text-gray-800 text-center">
                        {tx.waktu}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="flex flex-col sm:flex-row items-center justify-between gap-2 px-4 sm:px-6 py-3 border-t border-gray-200 bg-white">
                <div className="text-[11px] sm:text-xs text-gray-600">
                  Menampilkan
                  {" "}
                  {filteredWarehouseSales.length === 0
                    ? 0
                    : (txCurrentPage - 1) * txPageSize + 1}
                  {" "}
                  -
                  {" "}
                  {Math.min(txCurrentPage * txPageSize, filteredWarehouseSales.length)}
                  {" "}
                  dari {filteredWarehouseSales.length}
                </div>

                <div className="flex items-center gap-2">
                  <select
                    value={txPageSize}
                    onChange={(e) => {
                      const next = parseInt(e.target.value, 10);
                      setTxPageSize(Number.isFinite(next) && next > 0 ? next : 10);
                      setTxPage(1);
                    }}
                    className="h-8 rounded-md border border-gray-300 bg-white px-2 text-[11px] sm:text-xs text-gray-700"
                  >
                    <option value={10}>10 / halaman</option>
                    <option value={20}>20 / halaman</option>
                    <option value={50}>50 / halaman</option>
                  </select>

                  <button
                    type="button"
                    onClick={() => setTxPage(1)}
                    disabled={txCurrentPage <= 1}
                    className="h-8 px-2 rounded-md border border-gray-300 text-[11px] sm:text-xs font-semibold text-gray-700 bg-stone-50 hover:bg-stone-100 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Pertama
                  </button>
                  <button
                    type="button"
                    onClick={() => setTxPage((p) => Math.max(1, p - 1))}
                    disabled={txCurrentPage <= 1}
                    className="h-8 px-2 rounded-md border border-gray-300 text-[11px] sm:text-xs font-semibold text-gray-700 bg-stone-50 hover:bg-stone-100 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Prev
                  </button>
                  <div className="text-[11px] sm:text-xs text-gray-700 min-w-[88px] text-center">
                    {txCurrentPage} / {txTotalPages}
                  </div>
                  <button
                    type="button"
                    onClick={() => setTxPage((p) => Math.min(txTotalPages, p + 1))}
                    disabled={txCurrentPage >= txTotalPages}
                    className="h-8 px-2 rounded-md border border-gray-300 text-[11px] sm:text-xs font-semibold text-gray-700 bg-stone-50 hover:bg-stone-100 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Next
                  </button>
                  <button
                    type="button"
                    onClick={() => setTxPage(txTotalPages)}
                    disabled={txCurrentPage >= txTotalPages}
                    className="h-8 px-2 rounded-md border border-gray-300 text-[11px] sm:text-xs font-semibold text-gray-700 bg-stone-50 hover:bg-stone-100 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Terakhir
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="bg-white rounded-lg border shadow-sm overflow-hidden">
          <div className="divide-y border-t border-gray-100">
            {/* Header komplain - selalu tampil (desktop) */}
            <div className="hidden md:grid grid-cols-7 gap-4 px-4 py-2 bg-neutral-100 text-xs font-semibold text-gray-600 text-center">
              <div>No Transaksi</div>
              <div>No Komplain</div>
              <div>Outlet</div>
              <div>Petugas</div>
              <div>Detail</div>
              <div>Status</div>
              <div>Tanggal</div>
            </div>

            {complaintsLoading ? null : filteredComplaints.length === 0 ? (
              <div className="px-4 py-8 text-center text-xs sm:text-sm text-gray-500">
                {hasAnyComplaints
                  ? "Tidak ada komplain pada rentang tanggal ini."
                  : "Komplain kosong."}
              </div>
            ) : (
              filteredComplaints.map((ws) => {
                const createdText = ws.createdAt
                  ? new Date(ws.createdAt).toLocaleString("id-ID", {
                    day: "2-digit",
                    month: "2-digit",
                    year: "numeric",
                    hour: "2-digit",
                    minute: "2-digit",
                  })
                  : "-";

                let waktuText = createdText;
                if (ws.updatedAt && ws.updatedAt !== ws.createdAt) {
                  const updatedText = new Date(ws.updatedAt).toLocaleString(
                    "id-ID",
                    {
                      day: "2-digit",
                      month: "2-digit",
                      year: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    }
                  );
                  waktuText = `${createdText} (update: ${updatedText})`;
                }

                const saleDateText = ws.saleDate
                  ? new Date(ws.saleDate).toLocaleString("id-ID", {
                    day: "2-digit",
                    month: "2-digit",
                    year: "numeric",
                    hour: "2-digit",
                    minute: "2-digit",
                  })
                  : "-";

                const relatedTx = ws.saleId
                  ? warehouseSaleMap.get(ws.saleId) || null
                  : null;

                const noTransaksi = relatedTx
                  ? formatTransactionNumber(relatedTx)
                  : "-";
                const noKomplain =
                  (ws.complaintNumber || "").toString().trim() ||
                  formatComplaintNumber(ws, relatedTx);

                return (
                  <div
                    key={ws.id}
                    className="px-4 py-3 text-xs md:text-sm text-gray-800 flex flex-col md:grid md:grid-cols-7 md:gap-4 border-b border-gray-100 last:border-b-0"
                  >
                    <div className="mb-1 md:mb-0 font-mono text-center text-[11px] md:text-xs break-all">
                      {noTransaksi}
                    </div>
                    <div className="mb-1 md:mb-0 font-mono text-center text-[11px] md:text-xs break-all">
                      {noKomplain}
                    </div>
                    <div className="mb-1 md:mb-0 font-medium text-center">
                      {ws.outletName}
                    </div>
                    <div className="mb-1 md:mb-0 text-center text-[11px] md:text-xs break-all">
                      {ws.outletKeeperName || "-"}
                    </div>
                    <div className="mb-1 md:mb-0 flex items-center justify-center">
                      {ws.items && ws.items.length > 0 ? (
                        <button
                          type="button"
                          onClick={() => setDetailComplaint(ws)}
                          className="px-2 py-1 rounded-lg border border-gray-300 text-[11px] md:text-xs font-semibold text-neutral-700 hover:bg-gray-100"
                        >
                          View
                        </button>
                      ) : (
                        <span className="text-gray-400 text-[11px] md:text-xs">-</span>
                      )}
                    </div>
                    <div className="mb-1 md:mb-0 flex items-center justify-center">
                      <select
                        value={ws.statusRaw}
                        disabled={ws.statusRaw !== "open" || !!complaintLoading[ws.id]}
                        onChange={(e) =>
                          handleComplaintStatusSelectChange(
                            ws,
                            e.target.value as "open" | "resolve" | "rejected"
                          )
                        }
                        className={`px-2 py-1 rounded-full text-[11px] md:text-xs font-semibold border focus:outline-none focus:ring-2 focus:ring-blue-500
                          ${ws.statusRaw === "resolve"
                            ? "bg-green-100 text-green-700 border-green-200"
                            : ws.statusRaw === "rejected"
                              ? "bg-red-100 text-red-700 border-red-200"
                              : "bg-yellow-100 text-yellow-700 border-yellow-200"
                          }
                        `}
                      >
                        {ws.statusRaw === "open" ? (
                          <>
                            <option value="open" disabled>
                              Open
                            </option>
                            <option value="resolve">Resolved</option>
                          </>
                        ) : (
                          <option value="resolve">Resolved</option>
                        )}
                      </select>
                    </div>
                    <div className="mb-1 md:mb-0 text-center text-[11px] md:text-xs">
                      {saleDateText}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {detailTx && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onClick={() => setDetailTx(null)}
        >
          <div
            className="w-full max-w-3xl bg-white rounded-lg shadow-lg p-4 sm:p-6 max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-3">
              <div>
                <h2 className="text-sm sm:text-base font-semibold text-gray-900">
                  Detail Transaksi
                </h2>
                {detailTx.keterangan && detailTx.keterangan !== "-" && (
                  <p className="text-xs text-gray-500 mt-1">
                    Keterangan: <span className="text-gray-700">{detailTx.keterangan}</span>
                  </p>
                )}
              </div>
            </div>

            <div className="rounded-lg overflow-hidden shadow-sm">
              <table className="min-w-full border-separate border-spacing-0 text-xs sm:text-sm text-gray-800">
                <thead className="bg-gray-300">
                  <tr>
                    <th className="px-3 py-2 border border-gray-200 text-center">Nama Barang</th>
                    <th className="px-3 py-2 border border-gray-200 text-center">Harga</th>
                    <th className="px-3 py-2 border border-gray-200 text-center">Qty</th>
                    <th className="px-3 py-2 border border-gray-200 text-center">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {(detailTx.raw?.items || []).length > 0 ? (
                    detailTx.raw.items.map((it: any, idx: number) => {
                      const isLast = idx === detailTx.raw.items.length - 1;
                      return (
                        <tr key={idx} className={idx % 2 === 0 ? "bg-white" : "bg-gray-50"}>
                          <td className={`px-3 py-2 border border-gray-200 text-center ${isLast ? "rounded-bl-lg" : ""}`}>
                            {it.item_name || "-"}
                          </td>
                          <td className="px-3 py-2 border border-gray-200 text-center">
                            {new Intl.NumberFormat("id-ID", {
                              style: "currency",
                              currency: "IDR",
                              minimumFractionDigits: 0,
                            }).format(it.unit_price || 0)}
                          </td>
                          <td className="px-3 py-2 border border-gray-200 text-center">
                            {Number(it.qty || 0)}
                          </td>
                          <td className={`px-3 py-2 border border-gray-200 text-center ${isLast ? "rounded-br-lg" : ""}`}>
                            {new Intl.NumberFormat("id-ID", {
                              style: "currency",
                              currency: "IDR",
                              minimumFractionDigits: 0,
                            }).format(it.total_price || 0)}
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td
                        colSpan={4}
                        className="px-3 py-4 border border-gray-200 text-center text-gray-500 rounded-b-lg"
                      >
                        Tidak ada detail barang untuk transaksi ini.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={() => setDetailTx(null)}
                className="px-3 py-1.5 rounded-lg border text-xs sm:text-sm font-medium text-gray-700 hover:bg-gray-100 cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {detailComplaint && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onClick={() => setDetailComplaint(null)}
        >
          <div
            className="w-full max-w-4xl bg-white rounded-lg shadow-lg p-4 sm:p-6 max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-3">
              <div>
                <h2 className="text-sm sm:text-base font-semibold text-gray-900">
                  Detail Komplain
                </h2>
                <p className="text-[11px] sm:text-xs text-gray-500 mt-1">
                  No Transaksi: <span className="font-mono">{detailComplaint.saleId || "-"}</span>
                </p>
                <p className="text-[11px] sm:text-xs text-gray-500">
                  Outlet: <span className="text-gray-700">{detailComplaint.outletName}</span>
                </p>
              </div>
            </div>

            <div className="rounded-lg overflow-hidden shadow-sm mt-3">
              <table className="min-w-full border-separate border-spacing-0 text-[11px] sm:text-xs text-gray-800">
                <thead className="bg-gray-300">
                  <tr>
                    <th className="px-3 py-2 border border-gray-200 text-center">Barang</th>
                    <th className="px-3 py-2 border border-gray-200 text-center">Masalah</th>
                    <th className="px-3 py-2 border border-gray-200 text-center">Jumlah</th>
                    <th className="px-3 py-2 border border-gray-200 text-center">Status Item</th>
                    <th className="px-3 py-2 border border-gray-200 text-center">Deskripsi</th>
                    <th className="px-3 py-2 border border-gray-200 text-center">Bukti</th>
                    <th className="px-3 py-2 border border-gray-200 text-center">Tanggal</th>
                  </tr>
                </thead>
                <tbody>
                  {detailComplaint.items && detailComplaint.items.length > 0 ? (
                    detailComplaint.items.map((it: any, idx: number) => {
                      const isLast = idx === detailComplaint.items.length - 1;
                      const issueLabel = (() => {
                        switch (it.issue_type) {
                          case "missing":
                            return "Hilang";
                          case "damaged":
                            return "Rusak";
                          case "wrong_item":
                            return "Salah Barang";
                          case "quantity_mismatch":
                            return "Kesalahan Jumlah Barang";
                          default:
                            return it.issue_type || "-";
                        }
                      })();

                      const statusItemLabel = (() => {
                        const raw = (it.report_status as string | null) || "pending";
                        if (raw === "pending") return "Pending";
                        if (raw === "menunggu_laporan") return "Menunggu Laporan";
                        if (raw === "dilaporkan") return "Dilaporkan";
                        return raw;
                      })();

                      const createdItemText = it.created_at
                        ? new Date(it.created_at).toLocaleString("id-ID", {
                          day: "2-digit",
                          month: "2-digit",
                          year: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })
                        : "-";

                      let waktuItemText = createdItemText;
                      if (it.updated_at && it.updated_at !== it.created_at) {
                        const updatedItemText = new Date(it.updated_at).toLocaleString("id-ID", {
                          day: "2-digit",
                          month: "2-digit",
                          year: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        });
                        waktuItemText = `${createdItemText} (update: ${updatedItemText})`;
                      }

                      return (
                        <tr
                          key={it.id || idx}
                          className={idx % 2 === 0 ? "bg-white" : "bg-gray-50"}
                        >
                          <td className="px-3 py-2 border border-gray-200 text-center">
                            {it.item_name || it.item_id || "-"}
                          </td>
                          <td className="px-3 py-2 border border-gray-200 text-center">
                            {issueLabel}
                          </td>
                          <td className="px-3 py-2 border border-gray-200 text-center">
                            {Number(it.qty_problem || 0)}
                          </td>
                          <td className="px-3 py-2 border border-gray-200 text-center">
                            {statusItemLabel}
                          </td>
                          <td className="px-3 py-2 border border-gray-200 text-center">
                            {it.description || "-"}
                          </td>
                          <td
                            className={`px-3 py-2 border border-gray-200 text-center ${""
                              }`}
                          >
                            {it.attachment_url ? (
                              <a
                                href={it.attachment_url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-blue-600 hover:underline"
                              >
                                Lihat
                              </a>
                            ) : (
                              <span className="text-gray-400">-</span>
                            )}
                          </td>
                          <td
                            className={`px-3 py-2 border border-gray-200 text-center ${isLast ? "rounded-br-lg" : ""
                              }`}
                          >
                            <span className="text-[10px] sm:text-[11px] whitespace-pre-line">
                              {waktuItemText}
                            </span>
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td
                        colSpan={7}
                        className="px-3 py-4 border border-gray-200 text-center text-gray-500 rounded-b-lg"
                      >
                        Tidak ada item komplain untuk transaksi ini.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={() => setDetailComplaint(null)}
                className="px-3 py-1.5 rounded-lg border text-xs sm:text-sm font-medium text-gray-700 hover:bg-gray-100 cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {pendingResolveComplaint && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onClick={() => setPendingResolveComplaint(null)}
        >
          <div
            className="w-full max-w-md bg-white rounded-lg shadow-lg p-4 sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-sm sm:text-base font-semibold text-gray-900 mb-2 text-center">
              Yakin ingin menyelesaikan komplain ini?
            </h2>
            <div className="mt-3 flex justify-between gap-2">
              <button
                type="button"
                onClick={() => setPendingResolveComplaint(null)}
                className="px-3 py-1.5 rounded-lg border text-xs sm:text-sm font-medium text-gray-700 hover:bg-gray-100"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => {
                  if (pendingResolveComplaint) {
                    handleUpdateComplaintStatus(pendingResolveComplaint.id, "resolve");
                  }
                  setPendingResolveComplaint(null);
                }}
                className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs sm:text-sm font-semibold hover:bg-blue-700"
              >
                Yakin
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}