"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "../../../contexts/AuthContext";
import SaveVerifikasiTransactionProgressModal from "../../components/SaveVerifikasiTransactionProgressModal";
import SaveComplainTransactionProgressModal from "../../components/SaveComplainTransactionProgressModal";
import { useCashierState } from "../../StateContext";

export default function TransaksiPage() {
  // Cashier State
  const { sidebarOpen } = useCashierState();

  // Loading state
  const [isLoading, setIsLoading] = useState(true);

  // Transaksi States
  const [transactions, setTransactions] = useState<any[]>([]);
  const [selectedDate, setSelectedDate] = useState(
    new Date().toISOString().split("T")[0]
  );
  const [showDatePicker, setShowDatePicker] = useState(false);

  const { user } = useAuth();
  const [showDetail, setShowDetail] = useState(false);
  const [detailTx, setDetailTx] = useState<any>(null);
  const [isClient, setIsClient] = useState(false);
  useEffect(() => setIsClient(true), []);

  // Complaint history for current detail transaction, grouped by item_id
  const [complaintHistoryByItem, setComplaintHistoryByItem] = useState<
    Record<string, any[]>
  >({});
  const [expandedItemId, setExpandedItemId] = useState<string | null>(null);
  const [complaintNumber, setComplaintNumber] = useState<string | null>(null);
  const [complaintLoading, setComplaintLoading] = useState(false);

  // Status complaint per transaksi (warehouse_sale)
  const [complaintStatusMap, setComplaintStatusMap] = useState<
    Record<string, "open" | "resolved" | "rejected" | "none">
  >({});
  const [complaintStatusLoading, setComplaintStatusLoading] = useState<
    Record<string, boolean>
  >({});

  // Verify & Complain UI states
  const [showVerifyConfirm, setShowVerifyConfirm] = useState(false);
  const [showComplainForm, setShowComplainForm] = useState(false);
  // Photo modal states
  const [showPhotoModal, setShowPhotoModal] = useState(false);
  const [selectedPhoto, setSelectedPhoto] = useState<any>(null);
  // Map per item_id untuk form complaint
  const [complainItems, setComplainItems] = useState<Record<
    string,
    {
      selected: boolean;
      issue_type: string;
      description: string;
      qty_problem: string; // disimpan string, divalidasi saat submit
      file: File | null;
      attachment_url?: string | null;
    }
  >>({});
  const [complainDirty, setComplainDirty] = useState(false);
  const [showDiscardConfirm, setShowDiscardConfirm] = useState(false);

  const [showVerifyProgress, setShowVerifyProgress] = useState(false);
  const [verifyStatus, setVerifyStatus] = useState<
    "loading" | "success" | "error"
  >("loading");

  const [showComplainProgress, setShowComplainProgress] = useState(false);
  const [complainStatus, setComplainStatus] = useState<
    "loading" | "success" | "error"
  >("loading");

  const resetComplainForm = () => {
    setComplainItems({});
    setComplainDirty(false);
  };

  const shortId = (id: string) => {
    if (!id) return "-";
    const s = String(id);
    return s.length > 12 ? `${s.slice(0, 12)}…` : s;
  };
  const formatRp = (n: any) =>
    `Rp. ${(Number(n) || 0).toLocaleString("id-ID")}`;

  const hasAnyComplaints = useMemo(
    () => Object.keys(complaintHistoryByItem).length > 0,
    [complaintHistoryByItem]
  );

  const getIssueLabel = (issueType: string) => {
    switch (issueType) {
      case "missing":
        return "Hilang";
      case "damaged":
        return "Rusak";
      case "wrong_item":
        return "Salah Barang";
      case "quantity_mismatch":
        return "Kesalahan Jumlah Barang";
      default:
        return issueType || "-";
    }
  };

  const getDisplayStatusInfo = (t: any) => {
    // Default mapping dari verification_status
    if (t.statusRaw === "diverifikasi") {
      return {
        label: "Terverifikasi",
        colorClass:
          "bg-green-50 text-green-700 border border-green-200" as const,
      };
    }
    if (t.statusRaw === "pending") {
      return {
        label: "Pending",
        colorClass:
          "bg-orange-50 text-orange-700 border border-orange-200" as const,
      };
    }

    if (t.statusRaw === "complain") {
      const id = t.id ? String(t.id) : "";
      const isLoading = id && complaintStatusLoading[id];
      const status = id ? complaintStatusMap[id] : undefined;

      if (isLoading && !status) {
        return {
          label: "Memuat...",
          colorClass:
            "bg-gray-50 text-gray-600 border border-gray-200" as const,
        };
      }

      if (status === "resolved") {
        return {
          label: "Resolve",
          colorClass:
            "bg-green-50 text-green-700 border border-green-200" as const,
        };
      }

      if (status === "rejected") {
        return {
          label: "Rejected",
          colorClass:
            "bg-gray-50 text-gray-700 border border-gray-300" as const,
        };
      }

      // default masih complain / open / none
      return {
        label: "Complain",
        colorClass:
          "bg-red-50 text-red-700 border border-red-200" as const,
      };
    }

    // Fallback
    return {
      label: t.status || "Pending",
      colorClass:
        "bg-orange-50 text-orange-700 border border-orange-200" as const,
    };
  };

  // Fetch transactions from API
  useEffect(() => {
    const fetchTransactions = async () => {
      setIsLoading(true);
      try {
        // Fetch warehouse transaction history and outlet info for name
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

          const transformedData = jsonHist.data.map((ws: any) => ({
            id: ws.id,
            order_number: ws.order_number, // Tambahkan mapping order_number
            warehouseName: ws.warehouse_name, // Tambahkan mapping warehouse_name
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
            statusRaw: ws.verification_status, // pending | diverifikasi | complain
            keterangan: ws.note || "-",
            total: parseFloat(ws.total_amount) || 0,
            createdAt: ws.sale_date,
            raw: {
              ...ws,
              items: Array.isArray(ws.items) ? ws.items : [],
            },
          }));

          setTransactions(transformedData);
        } else {
          setTransactions([]);
        }
      } catch (error) {
        console.error("Error fetching transactions:", error);
        setTransactions([]);
      } finally {
        setIsLoading(false);
      }
    };

    // Initial fetch
    fetchTransactions();

    // Set up auto-fetch every 1 minute (60000 milliseconds)
    const intervalId = setInterval(fetchTransactions, 60000);

    // Cleanup interval on component unmount
    return () => clearInterval(intervalId);
  }, [user]);

  // Fetch status complaint per transaksi yang berstatus complain
  useEffect(() => {
    const loadComplaintStatusForTransactions = async () => {
      const complainTx = transactions.filter(
        (t) => t.statusRaw === "complain" && t.id
      );

      if (!complainTx.length) return;

      for (const t of complainTx) {
        const id = String(t.id);
        if (complaintStatusMap[id] || complaintStatusLoading[id]) continue;

        try {
          setComplaintStatusLoading((prev) => ({ ...prev, [id]: true }));
          const res = await fetch(
            `/api/warehouse-complaint?warehouse_sale_id=${id}`
          );
          const json = await res.json().catch(() => ({}));

          let computedStatus: "open" | "resolved" | "rejected" | "none" = "none";
          if (res.ok && json.success && Array.isArray(json.data)) {
            const rows = json.data as any[];
            if (rows.length > 0) {
              const hasOpen = rows.some(
                (r) => (r.complaint_status || "").toLowerCase() === "open"
              );
              const hasResolved = rows.some(
                (r) => (r.complaint_status || "").toLowerCase() === "resolved"
              );
              const hasRejected = rows.some(
                (r) => (r.complaint_status || "").toLowerCase() === "rejected"
              );
              if (hasOpen) computedStatus = "open";
              else if (hasResolved) computedStatus = "resolved";
              else if (hasRejected) computedStatus = "rejected";
              else computedStatus = "none";
            }
          }

          setComplaintStatusMap((prev) => ({ ...prev, [id]: computedStatus }));
        } catch (e) {
          console.error("Failed to load complaint status for transaction", id, e);
        } finally {
          setComplaintStatusLoading((prev) => ({ ...prev, [id]: false }));
        }
      }
    };

    loadComplaintStatusForTransactions();
  }, [transactions, complaintStatusMap, complaintStatusLoading]);

  // Tampilkan hanya transaksi 1 bulan terakhir berdasarkan createdAt/sale_date
  const visibleTransactions = useMemo(() => {
    const now = new Date();
    const oneMonthAgo = new Date(now);
    oneMonthAgo.setMonth(oneMonthAgo.getMonth() - 1);

    return transactions.filter((t: any) => {
      const date = t.createdAt ? new Date(t.createdAt) : null;
      if (!date || isNaN(date.getTime())) return false;
      return date >= oneMonthAgo && date <= now;
    });
  }, [transactions]);

  const [activeTab, setActiveTab] = useState<
    "Semua" | "Pending" | "Terverifikasi" | "Complain"
  >("Semua");

  const filteredTransactions = visibleTransactions.filter((t: any) => {
    if (activeTab === "Semua") return true;
    if (activeTab === "Pending") return t.statusRaw === "pending";
    if (activeTab === "Terverifikasi") return t.statusRaw === "diverifikasi";
    if (activeTab === "Complain") return t.statusRaw === "complain";
    return true;
  });

  // Actions visibility and handlers (outside effects)
  const canShowActions = useMemo(
    () => !!(detailTx && detailTx.statusRaw === "pending"),
    [detailTx]
  );

  const handleVerify = () => {
    setShowComplainForm(false);
    setShowVerifyConfirm(true);
  };

  const doVerify = async () => {
    if (!detailTx?.id) return;
    setShowVerifyConfirm(false);
    setShowVerifyProgress(true);
    setVerifyStatus("loading");
    try {
      const res = await fetch("/api/warehouse-verify", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: detailTx.id }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success)
        throw new Error(json.message || "Gagal verifikasi");
      setTransactions((prev) =>
        prev.map((t: any) =>
          t.id === detailTx.id
            ? { ...t, statusRaw: "diverifikasi", status: "Terverifikasi" }
            : t
        )
      );
      setDetailTx((prev: any) =>
        prev
          ? { ...prev, statusRaw: "diverifikasi", status: "Terverifikasi" }
          : prev
      );
      setVerifyStatus("success");
    } catch (e) {
      setVerifyStatus("error");
    }
  };

  const handleComplain = () => {
    setShowVerifyConfirm(false);

    // Inisialisasi state complainItems berdasarkan detailTx.raw.items
    if (detailTx?.raw?.items && Array.isArray(detailTx.raw.items)) {
      const initial: Record<string, any> = {};
      for (const it of detailTx.raw.items) {
        const itemId = String(it.item_id);
        if (!itemId) continue;
        initial[itemId] = {
          selected: false,
          issue_type: "",
          description: "",
          qty_problem: "",
          file: null,
          attachment_url: null,
        };
      }
      setComplainItems(initial);
    } else {
      setComplainItems({});
    }

    setShowComplainForm(true);
  };

  const pickComplainFileForItem = (itemId: string) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/*,.pdf,.doc,.docx";
    input.onchange = (e) => {
      const f = (e.target as HTMLInputElement).files?.[0] || null;
      setComplainItems((prev) => ({
        ...prev,
        [itemId]: {
          ...(prev[itemId] || {
            selected: true,
            issue_type: "",
            description: "",
            qty_problem: "",
            file: null,
            attachment_url: null,
          }),
          file: f,
        },
      }));
      setComplainDirty(true);
    };
    input.click();
  };

  const submitComplain = async () => {
    if (!detailTx?.id) return;

    // Kumpulkan semua item yang dipilih
    const selectedEntries = Object.entries(complainItems).filter(
      ([, v]) => v?.selected
    );

    if (selectedEntries.length === 0) {
      alert("Pilih minimal satu bahan baku yang ingin di-complain.");
      return;
    }

    // Validasi form per item: semua field wajib diisi
    for (const [itemId, v] of selectedEntries) {
      if (!v.issue_type) {
        alert("Semua item yang dipilih wajib memilih jenis masalah.");
        return;
      }
      if (!v.description.trim()) {
        alert("Semua item yang dipilih wajib mengisi deskripsi.");
        return;
      }
      const qtyNum = Number(v.qty_problem);
      if (!Number.isFinite(qtyNum) || qtyNum <= 0) {
        alert(
          "Semua item yang dipilih wajib mengisi jumlah bermasalah (qty) dengan angka lebih dari 0."
        );
        return;
      }
      if (!v.file) {
        alert("Semua item yang dipilih wajib mengunggah bukti (file/foto).");
        return;
      }
    }

    setShowComplainForm(false);
    setShowComplainProgress(true);
    setComplainStatus("loading");

    try {
      // Generate complaint number terlebih dahulu
      const complaintNumberRes = await fetch("/api/warehouse-complaint/generate-complaint-number", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          warehouse_sale_id: detailTx.id,
          warehouse_id: detailTx.raw?.warehouse_id, // Kirim warehouse_id dari data transaksi
        }),
      });

      const complaintNumberJson = await complaintNumberRes.json().catch(() => ({}));
      if (!complaintNumberRes.ok || !complaintNumberJson.success) {
        throw new Error(complaintNumberJson.message || "Gagal generate nomor complaint");
      }

      const complaintNumber = complaintNumberJson.data.complaint_number;

      // Upload semua file terlebih dahulu dan isi attachment_url per item
      const updatedItems: typeof complainItems = { ...complainItems };

      for (const [itemId, v] of selectedEntries) {
        let attachmentUrl: string | null = v.attachment_url || null;
        if (v.file && !attachmentUrl) {
          try {
            const item =
              detailTx?.raw?.items.find(
                (it: any) => String(it.item_id) === itemId
              ) || null;
            const itemName = item?.item_name || "Item";
            const outletName = detailTx?.outletName || "-";
            const reader = new FileReader();
            const dataUrl = await new Promise<string>((resolve, reject) => {
              reader.onload = () => resolve(reader.result as string);
              reader.onerror = reject;
              reader.readAsDataURL(v.file as File);
            });

            const uploadRes = await fetch("/api/upload-file", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                dataUrl,
                filename: v.file.name,
                context: "warehouse-complaint",
                outletName,
                itemName,
              }),
            });

            const uploadJson = await uploadRes.json().catch(() => ({}));
            if (uploadRes.ok && uploadJson.success && uploadJson.path) {
              attachmentUrl = uploadJson.path;
            } else {
              throw new Error("Upload bukti gagal untuk salah satu item");
            }
          } catch (err) {
            console.error("Error uploading file for item", itemId, err);
            setComplainStatus("error");
            return;
          }
        }

        updatedItems[itemId] = {
          ...v,
          attachment_url: attachmentUrl,
        };
      }

      // Susun payload items untuk API
      const payloadItems = selectedEntries.map(([itemId, v]) => {
        const merged = updatedItems[itemId];
        return {
          item_id: itemId,
          issue_type: merged.issue_type,
          qty_problem: Number(merged.qty_problem),
          description: merged.description,
          attachment_url: merged.attachment_url,
        };
      });

      const res = await fetch("/api/warehouse-complaint", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create",
          warehouse_sale_id: detailTx.id,
          complaint_number: complaintNumber, // Kirim complaint number yang sudah digenerate
          items: payloadItems,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success)
        throw new Error(json.message || "Gagal kirim complain");
      setTransactions((prev) =>
        prev.map((t: any) =>
          t.id === detailTx.id
            ? { ...t, statusRaw: "complain", status: "Complain" }
            : t
        )
      );
      setDetailTx((prev: any) =>
        prev ? { ...prev, statusRaw: "complain", status: "Complain" } : prev
      );
      setComplainStatus("success");
      resetComplainForm();

      // Setelah kirim complain berhasil, reload riwayat complaint untuk transaksi ini
      try {
        if (detailTx?.id) {
          setComplaintLoading(true);
          const res2 = await fetch(
            `/api/warehouse-complaint?warehouse_sale_id=${detailTx.id}`
          );
          const json2 = await res2.json().catch(() => ({}));

          if (!res2.ok || !json2.success || !Array.isArray(json2.data)) {
            setComplaintHistoryByItem({});
            setExpandedItemId(null);
          } else {
            const grouped: Record<string, any[]> = {};
            for (const row of json2.data) {
              const itemId = row?.item_id ? String(row.item_id) : "";
              if (!itemId) continue;
              if (!grouped[itemId]) grouped[itemId] = [];
              grouped[itemId].push(row);
            }
            setComplaintHistoryByItem(grouped);
            setExpandedItemId(null);
          }
        }
      } catch (err) {
        console.error(
          "Failed to reload complaint history after submit:",
          err
        );
        setComplaintHistoryByItem({});
        setExpandedItemId(null);
      } finally {
        setComplaintLoading(false);
      }
    } catch (e) {
      setComplainStatus("error");
    }
  };

  const handleCloseDetail = () => {
    if (showComplainForm && complainDirty) {
      setShowDiscardConfirm(true);
      return;
    }
    setShowDetail(false);
    setShowVerifyConfirm(false);
    setShowComplainForm(false);
    setComplaintHistoryByItem({});
    setExpandedItemId(null);
    setComplaintNumber(null); // Reset complaint number
    setComplaintLoading(false);
  };

  // Load complaint history for currently opened detail transaction
  useEffect(() => {
    const loadComplaints = async () => {
      if (!detailTx?.id) {
        setComplaintHistoryByItem({});
        setExpandedItemId(null);
        setComplaintLoading(false);
        return;
      }

      try {
        setComplaintLoading(true);
        const res = await fetch(
          `/api/warehouse-complaint?warehouse_sale_id=${detailTx.id}`
        );
        const json = await res.json().catch(() => ({}));
        if (!res.ok || !json.success || !Array.isArray(json.data)) {
          setComplaintHistoryByItem({});
          setExpandedItemId(null);
          return;
        }

        const grouped: Record<string, any[]> = {};
        let foundComplaintNumber: string | null = null;
        
        for (const row of json.data) {
          const itemId = row?.item_id ? String(row.item_id) : "";
          if (!itemId) continue;
          if (!grouped[itemId]) grouped[itemId] = [];
          grouped[itemId].push(row);
          
          // Ambil complaint_number dari data complaint
          if (!foundComplaintNumber && row?.complaint_number) {
            foundComplaintNumber = row.complaint_number;
          }
        }
        
        setComplaintHistoryByItem(grouped);
        setComplaintNumber(foundComplaintNumber);
        setExpandedItemId(null);
        setComplaintLoading(false);
      } catch (e) {
        console.error("Failed to load complaint history for transaction:", e);
        setComplaintHistoryByItem({});
        setExpandedItemId(null);
        setComplaintLoading(false);
      }
    };

    loadComplaints();
  }, [detailTx?.id]);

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
      <div className="p-2 sm:p-4 lg:p-6 space-y-3 sm:space-y-4 overflow-x-auto w-full min-w-0 min-h-screen bg-gray-50">
        {/* Header */}
        <div className="flex items-center justify-between">
          <h2 className="text-lg sm:text-xl font-semibold text-gray-900">
            Transaksi Suplayer
          </h2>
        </div>

        {/* Tabs Status - Desktop*/}
        <div
          className={`${
            sidebarOpen ? "sm:flex hidden" : "flex"
          } items-center gap-2 pb-2 mt-2`}
        >
          {[
            {
              name: "Semua",
              count: visibleTransactions.length,
              color: "blue",
            },
            {
              name: "Pending",
              count: visibleTransactions.filter(
                (t) => t.statusRaw === "pending"
              ).length,
              color: "orange",
            },
            {
              name: "Terverifikasi",
              count: visibleTransactions.filter(
                (t) => t.statusRaw === "diverifikasi"
              ).length,
              color: "green",
            },
            {
              name: "Complain",
              count: visibleTransactions.filter(
                (t) => t.statusRaw === "complain"
              ).length,
              color: "red",
            },
          ].map((t, i) => (
            <button
              key={i}
              className={`px-2 sm:px-4 py-2 border rounded-lg text-xs sm:text-sm font-medium transition-colors whitespace-nowrap ${
                t.color === "green"
                  ? "bg-green-50 border-green-200 text-green-700 hover:bg-green-100"
                  : t.color === "red"
                  ? "bg-red-50 text-red-700 border border-red-200 hover:bg-red-100"
                  : t.color === "orange"
                  ? "bg-orange-50 border-orange-200 text-orange-700 hover:bg-orange-100"
                  : "bg-blue-50 border-blue-200 text-blue-700 hover:bg-blue-100"
              } ${
                activeTab === t.name
                  ? t.color === "green"
                    ? "ring-2 ring-offset-1 ring-green-300"
                    : t.color === "red"
                    ? "ring-2 ring-offset-1 ring-red-300"
                    : t.color === "orange"
                    ? "ring-2 ring-offset-1 ring-orange-300"
                    : "ring-2 ring-offset-1 ring-blue-300"
                  : ""
              }`}
              onClick={() => setActiveTab(t.name as any)}
            >
              <span>{t.name}</span>
              <span className="ml-1 sm:ml-2 opacity-75">{t.count}</span>
            </button>
          ))}
        </div>

        {/* Tabs Status - Mobile optimized (Select) */}
        <div
          className={`${
            sidebarOpen ? "flex sm:hidden" : "hidden"
          } pb-2 mt-2 min-w-0 w-full`}
        >
          <select
            value={activeTab}
            onChange={(e) => setActiveTab(e.target.value as any)}
            className={`w-full max-w-full min-w-0 rounded-lg px-3 py-2.5 text-sm font-semibold cursor-pointer outline-none focus:outline-none focus-visible:outline-none ring-2
              ${
                activeTab === "Pending"
                  ? "border-orange-300 text-orange-700 bg-orange-50 ring-orange-300"
                  : activeTab === "Terverifikasi"
                  ? "border-green-300 text-green-700 bg-green-50 ring-green-300"
                  : activeTab === "Complain"
                  ? "border-red-300 text-red-700 bg-red-50 ring-red-300"
                  : "border-blue-300 text-blue-700 bg-blue-50 ring-blue-300"
              }
            `}
          >
            <option value="Semua">{`Semua (${visibleTransactions.length})`}</option>
            <option value="Pending">{`Pending (${
              visibleTransactions.filter((t) => t.statusRaw === "pending")
                .length
            })`}</option>
            <option value="Terverifikasi">{`Terverifikasi (${
              visibleTransactions.filter((t) => t.statusRaw === "diverifikasi")
                .length
            })`}</option>
            <option value="Complain">{`Complain (${
              visibleTransactions.filter((t) => t.statusRaw === "complain")
                .length
            })`}</option>
          </select>
        </div>

        {/* Table - Mobile responsive */}
        <div className="bg-white rounded-lg border shadow-sm overflow-hidden">
          {/* Desktop Table */}
          <div className="hidden lg:block">
            <div className="grid grid-cols-8 gap-4 px-4 py-3 bg-gray-50 text-xs font-semibold text-gray-600 min-w-[1000px]">
              <div>ID</div>
              <div>Waktu</div>
              <div>Outlet</div>
              <div>Warehouse</div>
              <div>Status</div>
              <div>Keterangan</div>
              <div className="text-center">Total</div>
              <div className="text-center">Aksi</div>
            </div>
            {filteredTransactions.length > 0 ? (
              filteredTransactions.map((transaction, index) => (
                <div
                  key={`${transaction.id}-${index}`}
                  className="grid grid-cols-8 gap-4 px-4 py-3 border-b border-gray-100 text-sm min-w-[1000px]"
                >
                  <div
                    className="font-medium text-gray-900 truncate"
                    title={transaction.order_number || "-"}
                  >
                    {transaction.order_number || "-"}
                  </div>
                  <div className="text-gray-600 font-semibold">
                    {transaction.waktu}
                  </div>
                  <div className="text-gray-600">{transaction.outletName}</div>
                  <div className="text-gray-600">{transaction.warehouseName || "-"}</div>
                  {(() => {
                    const info = getDisplayStatusInfo(transaction);
                    return (
                      <div className="flex items-start justify-start h-6">
                        <span
                          className={`inline-flex items-center justify-center px-2 py-0.5 rounded-lg text-xs font-semibold ${info.colorClass}`}
                        >
                          {info.label}
                        </span>
                      </div>
                    );
                  })()}
                  <div
                    className="text-gray-600 text-[15px] overflow-hidden text-ellipsis"
                    style={{
                      display: "-webkit-box",
                      WebkitLineClamp: 2,
                      WebkitBoxOrient: "vertical" as const,
                    }}
                  >
                    {transaction.keterangan || ""}
                  </div>
                  <div className="text-right font-medium text-gray-900 text-[16px]">
                    {formatRp(transaction.total)}
                  </div>
                  <div className="text-center">
                    <button
                      onClick={() => {
                        setDetailTx(transaction);
                        setShowDetail(true);
                      }}
                      className="px-3 py-1.5 rounded bg-blue-600 text-white font-semibold text-xs hover:bg-blue-700 cursor-pointer"
                    >
                      {transaction.statusRaw === "diverifikasi" ||
                      transaction.statusRaw === "complain"
                        ? "Detail"
                        : "Update Status"}
                    </button>
                  </div>
                </div>
              ))
            ) : (
              <div className="p-6 text-center text-gray-500 text-sm">
                Belum ada Transaksi yang di lakukan oleh Pihak Suplayer
              </div>
            )}
          </div>

          {/* Mobile/Tablet Cards */}
          <div className="lg:hidden">
            {filteredTransactions.length > 0 ? (
              filteredTransactions.map((transaction, index) => (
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
                        <span className="font-semibold">No. Order:</span>{" "}
                        {transaction.order_number || "-"}
                      </div>
                      <div className="text-sm text-gray-500 mt-2">
                        <span className="font-semibold">Waktu:</span>{" "}
                        {transaction.waktu}
                      </div>
                      <div className="text-sm text-gray-500 mt-1">
                        <span className="font-semibold">Outlet:</span>{" "}
                        {transaction.outletName}
                      </div>
                      <div className="text-sm text-gray-500 mt-1">
                        <span className="font-semibold">Warehouse:</span>{" "}
                        {transaction.warehouseName || "-"}
                      </div>
                    </div>
                    {(() => {
                      const info = getDisplayStatusInfo(transaction);
                      return (
                        <div className="flex-shrink-0 ml-2 flex items-center justify-center">
                          <span
                            className={`inline-flex items-center justify-center px-2 py-1 rounded text-xs font-semibold ${info.colorClass}`}
                          >
                            {info.label}
                          </span>
                        </div>
                      );
                    })()}
                  </div>

                  {/* Details Grid */}
                  <div className="grid grid-cols-2 gap-2 text-sm">
                    <div>
                      <span className="text-gray-500 font-semibold">
                        Outlet:
                      </span>
                      <div className="font-medium text-gray-900">
                        {transaction.outletName}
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
                  <div className="flex justify-between border-t border-b border-gray-300 py-2">
                    <div className="text-sm font-semibold text-gray-800">
                      Total:
                    </div>
                    <div className="text-sm font-bold text-gray-900">
                      {formatRp(transaction.total)}
                    </div>
                  </div>
                  <div className="mt-4 text-center">
                    <button
                      onClick={() => {
                        setDetailTx(transaction);
                        setShowDetail(true);
                      }}
                      className="px-2 py-1 rounded bg-blue-600 text-white text-sm hover:bg-blue-700 cursor-pointer"
                    >
                      {transaction.statusRaw === "diverifikasi" ||
                      transaction.statusRaw === "complain"
                        ? "Detail"
                        : "Update Status"}
                    </button>
                  </div>
                </div>
              ))
            ) : (
              <div className="p-6 text-center text-gray-500 text-sm">
                Belum ada Transaksi yang di lakukan oleh Pihak Suplayer
              </div>
            )}
          </div>
        </div>

        {/* Summary Cards - Mobile responsive */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
          <div className="bg-white rounded-lg border p-3 sm:p-4">
            <div className="text-xs sm:text-sm text-gray-600">
              Total Transaksi
            </div>
            <div className="text-lg sm:text-2xl font-bold text-gray-900">
              {filteredTransactions.length}
            </div>
          </div>
          <div className="bg-white rounded-lg border p-3 sm:p-4">
            <div className="text-xs sm:text-sm text-gray-600">
              Rata-rata Nilai
            </div>
            <div className="text-lg sm:text-2xl font-bold text-gray-900">
              {filteredTransactions.length > 0
                ? `Rp ${Math.round(
                    filteredTransactions.reduce(
                      (sum, t: any) => sum + (t.total || 0),
                      0
                    ) / filteredTransactions.length
                  ).toLocaleString("id-ID")}`
                : "0"}
            </div>
          </div>
          <div className="bg-white rounded-lg border p-3 sm:p-4 sm:col-span-2 lg:col-span-1">
            <div className="text-xs sm:text-sm text-gray-600">
              Rata-rata Complain
            </div>
            <div className="text-lg sm:text-2xl font-bold text-gray-900">
              {
                filteredTransactions.filter(
                  (t: any) => t.statusRaw === "complain"
                ).length
              }
            </div>
          </div>
        </div>
      </div>

      {showDetail && (
        <div
          className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4"
          onClick={handleCloseDetail}
        >
          <div
            className="bg-white rounded-xl shadow-2xl border border-gray-100 w-full max-w-3xl max-h-[90vh] overflow-y-auto p-4 sm:p-6 transition-transform duration-200 ease-out"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-gray-600 pb-2 mb-4">
              <h3 className="text-lg font-semibold text-gray-900">
                Detail Pengiriman Suplayer
              </h3>
              <button
                onClick={handleCloseDetail}
                className="text-gray-400 hover:text-red-600 text-xl cursor-pointer font-semibold transition-colors"
              >
                X
              </button>
            </div>
            <div className="space-y-2 text-gray-800 text-sm">
              <div>
                <span className="font-semibold">No. Order:</span>{" "}
                {detailTx?.order_number || "-"}
              </div>
              <div>
                <span className="font-semibold">Tanggal Transaksi:</span>{" "}
                {detailTx?.waktu || "-"}
              </div>
              <div>
                <span className="font-semibold">Nama Outlet:</span>{" "}
                {detailTx?.outletName || "-"}
              </div>
              <div>
                <span className="font-semibold">Nama Warehouse:</span>{" "}
                {detailTx?.warehouseName || "-"}
              </div>
              <div>
                <span className="font-semibold">Status Transaksi:</span>
                {(() => {
                  const info = getDisplayStatusInfo(detailTx || {});
                  return (
                    <span
                      className={`ml-2 px-2 py-0.5 rounded text-xs font-semibold shadow-sm transition-all duration-150 ${info.colorClass}`}
                    >
                      {info.label}
                    </span>
                  );
                })()}
              </div>
              {detailTx?.statusRaw === "complain" && (
                <>
                  {(() => {
                    const id = detailTx?.id ? String(detailTx.id) : "";
                    const isLoading = id && complaintStatusLoading[id];
                    const status = id ? complaintStatusMap[id] : undefined;

                    if (isLoading && !status) {
                      return (
                        <div className="mt-3 p-2 rounded border border-gray-200 bg-gray-50 text-gray-700 text-sm flex items-center justify-between">
                          <span>Memuat status complain...</span>
                        </div>
                      );
                    }

                    if (status === "resolved") {
                      return (
                        <div className="mt-3 p-2 rounded border border-green-200 bg-green-50 text-green-700 text-sm flex items-center justify-between">
                          <div>
                            <span>Status Complain: Sudah Diselesaikan</span>
                            {complaintNumber && (
                              <div className="mt-1">
                                <span className="font-semibold">Kode Complaint:</span> {complaintNumber}
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    }

                    if (status === "rejected") {
                      return (
                        <div className="mt-3 p-2 rounded border border-gray-200 bg-gray-50 text-gray-700 text-sm flex items-center justify-between">
                          <div>
                            <span>Status Complain: Dibatalkan</span>
                            {complaintNumber && (
                              <div className="mt-1">
                                <span className="font-semibold">Kode Complaint:</span> {complaintNumber}
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    }

                    return (
                      <div className="mt-3 p-2 rounded border border-orange-200 bg-orange-50 text-orange-700 text-sm flex items-center justify-between">
                        <div>
                          <span>Status Complain: Dikirim</span>
                          {complaintNumber && (
                            <div className="mt-1">
                              <span className="font-semibold">Kode Complaint:</span> {complaintNumber}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })()}
                </>
              )}
              <div>
                <span className="font-semibold">Catatan:</span>
                <div className="mt-1 px-2 py-1 bg-gray-50 rounded border border-gray-100 text-gray-700 font-medium italic">
                  {detailTx?.keterangan ||
                    "Transaksi ini Tidak Memiliki Catatan Apapun"}
                </div>
              </div>
            </div>

            <div className="mt-4 border-t border-gray-600 pt-3">
              <h4 className="font-semibold text-gray-900 mb-2">
                Pengiriman Bahan:
              </h4>
              <div className="overflow-x-auto bg-white rounded-lg border border-gray-100 shadow-sm">
                <table className="w-full text-sm text-left">
                  <thead className="bg-blue-100 text-gray-700">
                    <tr>
                      <th className="p-2 border text-center">Nama Bahan</th>
                      <th className="p-2 border text-center">Stn</th>
                      <th className="p-2 border text-center">Harga Satuan</th>
                      <th className="p-2 border text-center">Qyt</th>
                      <th className="p-2 border text-center">Subtotal</th>
                      <th className="p-2 border text-center">Foto</th>
                      {(complaintLoading || hasAnyComplaints) && (
                        <th className="p-2 border text-center">Aksi</th>
                      )}
                    </tr>
                  </thead>
                  <tbody className="bg-gray-100 text-gray-700">
                    {(detailTx?.raw?.items || []).length > 0 ? (
                      detailTx.raw.items.map((it: any, i: number) => {
                        const itemId = String(it.item_id || "");
                        const complaints =
                          (itemId && complaintHistoryByItem[itemId]) || [];
                        const hasComplaints = complaints.length > 0;
                        const isExpanded =
                          hasComplaints && expandedItemId === itemId;
                        const colSpan =
                          complaintLoading || hasAnyComplaints ? 7 : 6;

                        return (
                          <React.Fragment key={itemId || i}>
                            <tr
                              onClick={() => {
                                if (!hasComplaints) return;
                                setExpandedItemId((prev) =>
                                  prev === itemId ? null : itemId
                                );
                              }}
                              className={`border-t transition-colors ${
                                hasComplaints
                                  ? "cursor-pointer hover:bg-blue-50/60 border-blue-400"
                                  : "hover:bg-blue-50/60"
                              }`}
                            >
                              <td className="p-2 border align-middle">
                                <span>{it.item_name || "-"}</span>
                              </td>
                              <td className="p-2 border align-middle text-center">
                                {it.unit_name || "-"}
                              </td>
                              <td className="p-2 border align-middle text-center">
                                {formatRp(it.unit_price)}
                              </td>
                              <td className="p-2 border align-middle text-center">
                                {Number(it.qty || 0)}
                              </td>
                              <td className="p-2 border align-middle ">
                                {formatRp(it.total_price)}
                              </td>
                              <td className="p-2 border align-middle text-center">
                                {(() => {
                                  // Find attachment for this item
                                  const itemAttachments = detailTx?.attachments?.filter(
                                    (att: any) => att.warehouse_sale_item_id === it.warehouse_sale_item_id
                                  ) || [];
                                  
                                  if (itemAttachments.length === 0) {
                                    return <span className="text-xs text-gray-400">-</span>;
                                  }
                                  
                                  return (
                                    <button
                                      onClick={() => {
                                        setSelectedPhoto(itemAttachments[0]);
                                        setShowPhotoModal(true);
                                      }}
                                      className="px-2 py-1 bg-blue-600 text-white text-xs rounded hover:bg-blue-700 transition-colors"
                                    >
                                      Lihat
                                    </button>
                                  );
                                })()}
                              </td>
                              {(complaintLoading || hasAnyComplaints) && (
                                <td className="p-2 border align-middle text-center">
                                  {complaintLoading ? (
                                    <span className="text-xs text-gray-400">
                                      Memuat...
                                    </span>
                                  ) : hasComplaints ? (
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setExpandedItemId((prev) =>
                                          prev === itemId ? null : itemId
                                        );
                                      }}
                                      className={`px-3 py-1 rounded text-xs font-semibold cursor-pointer ${
                                        isExpanded
                                          ? "bg-blue-600 text-white hover:bg-blue-700"
                                          : "bg-red-600 text-white hover:bg-red-700"
                                      }`}
                                    >
                                      {isExpanded ? "Tutup" : "Complaint"}
                                    </button>
                                  ) : (
                                    <span className="text-xs text-gray-400">
                                      Non Complaint
                                    </span>
                                  )}
                                </td>
                              )}
                            </tr>

                            {isExpanded && (
                              <tr className="bg-white border-t border-blue-200">
                                <td
                                  colSpan={colSpan}
                                  className="p-3 border border-blue-200 bg-blue-50/40"
                                >
                                  <div className="space-y-2 text-sm text-gray-800 flex flex-col items-start justify-between">
                                    <div className="text-left font-semibold text-gray-900 mt-2">
                                      Complaint Bahan Kiriman
                                    </div>
                                    {complaints.map((c, idx: number) => (
                                      <div
                                        key={c.complaint_item_id || idx}
                                        className="border border-blue-200 rounded-md bg-white p-3 flex flex-col gap-2 w-full max-w-2xl"
                                      >
                                        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
                                          <div className="space-y-1 flex flex-col items-start justify-center">
                                            <div>
                                              <span className="font-semibold">
                                                Keluhan:
                                              </span>{" "}
                                              {getIssueLabel(c.issue_type)}
                                            </div>
                                            <div>
                                              <span className="font-semibold">
                                                Qty Bermasalah:
                                              </span>{" "}
                                              {Number(c.qty_problem || 0)}
                                            </div>
                                            <div>
                                              <span className="font-semibold">
                                                Deskripsi:
                                              </span>{" "}
                                              {c.description || "-"}
                                            </div>
                                          </div>
                                          {c.attachment_url && (
                                            <div className="flex-shrink-0 w-full md:w-40">
                                              <div className="font-semibold mb-1">
                                                Bukti:
                                              </div>
                                              {/* eslint-disable-next-line @next/next/no-img-element */}
                                              <img
                                                src={c.attachment_url}
                                                alt="Bukti complaint"
                                                className="w-full h-32 object-cover rounded-md border border-gray-200 bg-white"
                                              />
                                            </div>
                                          )}
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                </td>
                              </tr>
                            )}
                          </React.Fragment>
                        );
                      })
                    ) : (
                      <tr>
                        <td
                          colSpan={complaintLoading || hasAnyComplaints ? 6 : 5}
                          className="p-3 text-center text-gray-700"
                        >
                          Memuat...
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="px-3 py-2 bg-gradient-to-r from-blue-50 via-indigo-50 to-purple-50 rounded-xl border border-indigo-100 flex flex-col sm:flex-row sm:items-center sm:justify-between text-sm sm:col-span-2 shadow-sm">
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-white shadow text-xs font-semibold text-blue-600">
                    Rp
                  </span>
                  <span className="font-semibold text-gray-700">
                    Harga Total:
                  </span>
                </div>
                <span className="mt-2 sm:mt-0 font-bold text-gray-900">
                  {formatRp(detailTx?.total)}
                </span>
              </div>
            </div>

            {canShowActions && (
              <div className="mt-4 flex items-center justify-between gap-3 border-t border-gray-600 pt-4">
                <button
                  onClick={handleComplain}
                  className="px-4 py-2 rounded-lg bg-red-600 text-white text-sm font-semibold hover:bg-red-700 transition-colors cursor-pointer"
                >
                  Complain
                </button>
                <button
                  onClick={handleVerify}
                  className="px-4 py-2 rounded-lg bg-green-600 text-white text-sm font-semibold hover:bg-green-700 transition-colors cursor-pointer"
                >
                  Verifikasi
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Verify Confirmation Box */}
      {showDetail && showVerifyConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-black/50"
            onClick={() => setShowVerifyConfirm(false)}
          ></div>
          <div className="relative bg-white rounded-xl shadow-2xl w-full max-w-md p-5 animate-fade-in">
            <h4 className="text-lg font-semibold text-gray-900 mb-4">
              Konfirmasi Verifikasi
            </h4>
            <p className="text-sm text-gray-700">
              Apakah Anda yakin ingin{" "}
              <span className="font-semibold">Memverifikasi</span>Transaksi ini?
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                onClick={() => setShowVerifyConfirm(false)}
                className="px-4 py-2 rounded border text-sm font-semibold text-white bg-red-600 hover:bg-red-700 cursor-pointer"
              >
                Batal
              </button>
              <button
                onClick={doVerify}
                className="px-4 py-2 rounded bg-green-600 text-sm font-semibold text-white hover:bg-green-700 cursor-pointer"
              >
                Ya
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Complain Form Box */}
      {showDetail && showComplainForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-black/50"
            onClick={() =>
              complainDirty
                ? setShowDiscardConfirm(true)
                : setShowComplainForm(false)
            }
          ></div>
          <div className="relative bg-white rounded-xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto p-5 animate-fade-in">
            <div className="flex items-center justify-between border-b border-gray-600 pb-2 mb-6">
              <h4 className="text-lg font-semibold text-gray-900">
                Ajukan Complain
              </h4>

              <button
                onClick={() =>
                  complainDirty
                    ? setShowDiscardConfirm(true)
                    : setShowComplainForm(false)
                }
                className="text-gray-600 hover:text-red-600 text-xl font-semibold cursor-pointer"
              >
                x
              </button>
            </div>
            {/* Form Complaint */}
            <div className="space-y-5">
              {/* Daftar item untuk dipilih */}
              <div className="border border-gray-200 rounded-lg p-3 bg-gray-50 mb-2">
                <label className="block text-sm font-semibold text-gray-800 mb-2">
                  Pilih Bahan Baku yang Bermasalah:
                </label>
                <div className="max-h-40 overflow-y-auto border border-gray-200 rounded-md bg-white">
                  {detailTx?.raw?.items && detailTx.raw.items.length > 0 ? (
                    detailTx.raw.items.map((it: any, idx: number) => {
                      const itemId = String(it.item_id);
                      const state = complainItems[itemId] || {
                        selected: false,
                        issue_type: "",
                        description: "",
                        qty_problem: "",
                        file: null,
                        attachment_url: null,
                      };
                      const qtyStr = `${Number(it.qty || 0)} ${
                        it.unit_name || ""
                      }`.trim();
                      return (
                        <label
                          key={`${itemId}-${idx}`}
                          className="flex items-center justify-between gap-2 px-3 py-2 border-b last:border-b-0 text-sm cursor-pointer hover:bg-gray-50"
                        >
                          <div className="flex items-center gap-2">
                            <input
                              type="checkbox"
                              className="h-4 w-4 text-blue-600 border-gray-300 rounded"
                              checked={!!state.selected}
                              onChange={(e) => {
                                const checked = e.target.checked;
                                setComplainItems((prev) => ({
                                  ...prev,
                                  [itemId]: {
                                    ...(prev[itemId] || state),
                                    selected: checked,
                                  },
                                }));
                                setComplainDirty(true);
                              }}
                            />
                            <div>
                              <div className="font-semibold text-gray-800">
                                {it.item_name || "-"}
                              </div>
                              <div className="text-xs text-gray-500">
                                Qty: {qtyStr || "-"}
                              </div>
                            </div>
                          </div>
                        </label>
                      );
                    })
                  ) : (
                    <div className="px-3 py-2 text-sm text-gray-600">
                      Tidak ada item pada transaksi ini.
                    </div>
                  )}
                </div>
              </div>

              {/* Form per item yang dipilih */}
              <div className="border border-gray-200 rounded-lg p-3 max-h-72 overflow-y-auto bg-white">
                {Object.entries(complainItems).filter(([, v]) => v.selected)
                  .length === 0 ? (
                  <p className="text-sm text-gray-600 text-center py-4">
                    Klik opsi di atas dan pilih bahan baku yang ingin di-complain.
                  </p>
                ) : (
                  <div className="space-y-4">
                    {Object.entries(complainItems)
                      .filter(([, v]) => v.selected)
                      .map(([itemId, v]) => {
                        const item =
                          detailTx?.raw?.items.find(
                            (it: any) => String(it.item_id) === itemId
                          ) || null;
                        return (
                          <div
                            key={itemId}
                            className="border border-gray-200 rounded-md p-3 bg-gray-50 space-y-3"
                          >
                            <div className="text-sm font-semibold text-gray-900">
                              {item?.item_name || "-"}
                            </div>

                            {/* Pilih Masalah */}
                            <div>
                              <label className="block text-sm font-semibold text-gray-800 mb-1">
                                Pilih Masalah Complain:
                              </label>
                              <select
                                className="w-full px-3 py-2 border border-gray-300 text-gray-700 text-sm rounded-md focus:ring-2 focus:ring-red-500 focus:outline-none cursor-pointer"
                                value={v.issue_type}
                                onChange={(e) => {
                                  const value = e.target.value;
                                  setComplainItems((prev) => ({
                                    ...prev,
                                    [itemId]: {
                                      ...v,
                                      issue_type: value,
                                    },
                                  }));
                                  setComplainDirty(true);
                                }}
                              >
                                <option value="">Pilih Status</option>
                                <option value="missing">Hilang</option>
                                <option value="damaged">Rusak</option>
                                <option value="wrong_item">Salah Barang</option>
                                <option value="quantity_mismatch">
                                  Kesalahan Jumlah Barang
                                </option>
                              </select>
                            </div>

                            {/* Deskripsi */}
                            <div>
                              <label className="block text-sm font-semibold text-gray-800 mb-1">
                                Deskripsi:
                              </label>
                              <textarea
                                className="w-full px-3 py-2 border border-gray-300 text-gray-700 text-sm rounded-lg focus:ring-2 focus:ring-[#1283e3] focus:border-[#1283e3] outline-none resize-none min-h-[80px]"
                                placeholder="Tuliskan deskripsi masalah"
                                value={v.description}
                                onChange={(e) => {
                                  const value = e.target.value;
                                  setComplainItems((prev) => ({
                                    ...prev,
                                    [itemId]: {
                                      ...v,
                                      description: value,
                                    },
                                  }));
                                  setComplainDirty(true);
                                }}
                              />
                            </div>

                            {/* Qty bermasalah */}
                            <div>
                              <label className="block text-sm font-semibold text-gray-800 mb-1">
                                Jumlah Bermasalah:
                              </label>
                              <input
                                type="text"
                                inputMode="decimal"
                                className="w-full px-3 py-2 border border-gray-300 text-gray-700 text-sm rounded-md focus:ring-2 focus:ring-[#1283e3] focus:border-[#1283e3] outline-none"
                                placeholder="0"
                                value={v.qty_problem}
                                onChange={(e) => {
                                  const raw = e.target.value;
                                  // Filter mirip input numeric ketat: hanya digit dan koma/titik
                                  const cleaned = raw
                                    .replace(/[^0-9.,]/g, "")
                                    .replace(/,/g, ".");

                                  // Boleh kosong untuk menghapus input
                                  if (cleaned === "") {
                                    setComplainItems((prev) => ({
                                      ...prev,
                                      [itemId]: {
                                        ...v,
                                        qty_problem: "",
                                      },
                                    }));
                                    setComplainDirty(true);
                                    return;
                                  }

                                  const val = parseFloat(cleaned);
                                  const maxQty = item ? Number(item.qty || 0) : 0;

                                  // Tolak jika bukan angka valid atau melebihi qty item di transaksi gudang
                                  if (!Number.isFinite(val) || (maxQty > 0 && val > maxQty)) {
                                    return;
                                  }

                                  setComplainItems((prev) => ({
                                    ...prev,
                                    [itemId]: {
                                      ...v,
                                      qty_problem: cleaned,
                                    },
                                  }));
                                  setComplainDirty(true);
                                }}
                              />
                            </div>

                            {/* Bukti Foto dalam bentuk file */}
                            <div>
                              <label className="block text-sm font-semibold text-gray-800 mb-2">
                                Bukti Complain (Lampiran):
                              </label>
                              <div className="flex items-center gap-2 flex-wrap">
                                <button
                                  onClick={() => pickComplainFileForItem(itemId)}
                                  className={`w-15 flex items-center justify-center space-x-2 py-2 px-4 border-2 font-semibold text-sm border-dashed rounded-lg transition-colors cursor-pointer ${
                                    v.file || v.attachment_url
                                      ? "text-[#1283e3] border-[#1283e3] hover:text-[#1283e3] hover:border-[#1283e3]"
                                      : "text-gray-400 border-gray-400 hover:text-[#1283e3] hover:border-[#1283e3]"
                                  }`}
                                >
                                  Pilih File
                                </button>
                                <span className="text-sm text-gray-700 truncate max-w-[60%]">
                                  <span className="font-semibold">Status:</span>{" "}
                                  {v.file ? v.file.name : "Tidak ada file"}
                                </span>
                                {v.file && (
                                  <button
                                    onClick={() => {
                                      setComplainItems((prev) => ({
                                        ...prev,
                                        [itemId]: {
                                          ...v,
                                          file: null,
                                          attachment_url: null,
                                        },
                                      }));
                                      setComplainDirty(true);
                                    }}
                                    className="text-red-600 text-sm"
                                  >
                                    Hapus
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                  </div>
                )}
              </div>
            </div>
            <div className="mt-5 flex justify-between border-t border-gray-600 pt-4">
              <button
                onClick={() =>
                  complainDirty
                    ? setShowDiscardConfirm(true)
                    : setShowComplainForm(false)
                }
                className="px-4 py-2 rounded bg-red-600 text-white text-sm font-semibold cursor-pointer hover:bg-red-700"
              >
                Batal
              </button>
              <button
                onClick={submitComplain}
                className="px-4 py-2 rounded bg-blue-600 text-white text-sm font-semibold cursor-pointer hover:bg-blue-700"
              >
                Kirim Complain
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Discard confirm for complain form */}
      {showDiscardConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-black/50"
            onClick={() => setShowDiscardConfirm(false)}
          ></div>
          <div className="relative bg-white rounded-xl shadow-2xl w-full max-w-md p-5">
            <h4 className="text-lg font-semibold text-gray-900 mb-4">
              Konfirmasi
            </h4>
            <p className="text-sm text-gray-700">
              Apakah Anda Yakin ingin Membatalkan{" "}
              <span className="font-semibold">Laporan Complain</span> yang
              Sedang Anda Buat?
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                onClick={() => setShowDiscardConfirm(false)}
                className="px-4 py-2 rounded border text-sm font-semibold text-white bg-red-600 hover:bg-red-700 cursor-pointer"
              >
                Batal
              </button>
              <button
                onClick={() => {
                  resetComplainForm();
                  setShowDiscardConfirm(false);
                  setShowComplainForm(false);
                }}
                className="px-4 py-2 rounded bg-blue-600 text-white text-sm font-semibold cursor-pointer hover:bg-blue-700"
              >
                Ya
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Progress Modals */}
      <SaveVerifikasiTransactionProgressModal
        show={showVerifyProgress}
        status={verifyStatus}
        onClose={() => setShowVerifyProgress(false)}
        onRetry={() => {
          // Hanya izinkan retry jika status terakhir error
          if (verifyStatus === "error") {
            doVerify();
          }
        }}
      />
      
      <SaveComplainTransactionProgressModal
        show={showComplainProgress}
        status={complainStatus}
        onClose={() => setShowComplainProgress(false)}
      />

      {/* Photo Modal */}
      {showPhotoModal && selectedPhoto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-black/50"
            onClick={() => setShowPhotoModal(false)}
          ></div>
          <div className="relative bg-white rounded-xl shadow-2xl w-full max-w-4xl max-h-[90vh] overflow-hidden">
            {/* Header */}
            <div className="flex items-center justify-between p-4 border-b border-gray-200">
              <h3 className="text-lg font-semibold text-gray-900">
                {selectedPhoto.file_name || "Foto"}
              </h3>
              <div className="flex items-center gap-2">
                {/* Download Button */}
                <button
                  onClick={() => {
                    const link = document.createElement('a');
                    link.href = selectedPhoto.file_url;
                    link.download = selectedPhoto.file_name || 'download';
                    document.body.appendChild(link);
                    link.click();
                    document.body.removeChild(link);
                  }}
                  className="p-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
                  title="Download"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                  </svg>
                </button>
                {/* Close Button */}
                <button
                  onClick={() => setShowPhotoModal(false)}
                  className="p-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
                  title="Tutup"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
            </div>
            
            {/* Content */}
            <div className="p-4 overflow-y-auto max-h-[calc(90vh-120px)]">
              {/* Image Display */}
              <div className="flex justify-center mb-4">
                {selectedPhoto.file_url.toLowerCase().endsWith('.pdf') || 
                 selectedPhoto.file_url.toLowerCase().endsWith('.doc') || 
                 selectedPhoto.file_url.toLowerCase().endsWith('.docx') ? (
                  // For documents, show a placeholder
                  <div className="flex flex-col items-center justify-center p-8 bg-gray-100 rounded-lg">
                    <svg className="w-16 h-16 text-gray-400 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                    <p className="text-gray-600">Document Preview</p>
                    <p className="text-sm text-gray-500 mt-2">Click download to view file</p>
                  </div>
                ) : (
                  // For images, show the image
                  <img
                    src={selectedPhoto.file_url}
                    alt={selectedPhoto.file_name || "Foto"}
                    className="max-w-full max-h-[500px] object-contain rounded-lg"
                  />
                )}
              </div>
              
              {/* Notes */}
              {selectedPhoto.note && (
                <div className="mt-4 p-3 bg-gray-50 rounded-lg">
                  <h4 className="font-semibold text-gray-900 mb-2">Catatan:</h4>
                  <p className="text-gray-700">{selectedPhoto.note}</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
