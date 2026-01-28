"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "../../contexts/AuthContext";
import { useCashierState } from "../StateContext";
import SaveCashProgressModal from "../components/SaveCashProgressModal";

export default function CashFlowPage() {
  const [isLoading, setIsLoading] = useState(true);
  const {
    sidebarOpen,
    setSidebarOpen,
    setActiveMenu,
    setCurrentSection,
    setDisplayedSection,
  } = useCashierState();

  const [showMenuModal, setShowMenuModal] = useState(false);
  const [showKasMasukModal, setShowKasMasukModal] = useState(false);
  const [showKasKeluarModal, setShowKasKeluarModal] = useState(false);
  const [totalAmount, setTotalAmount] = useState(0);
  const [transactionType, setTransactionType] = useState("");
  const [amount, setAmount] = useState("");
  const [notes, setNotes] = useState("");
  const [kasTransactions, setKasTransactions] = useState<any[]>([]);
  const [attachedFile, setAttachedFile] = useState<File | null>(null);
  const [showFileDeleteConfirm, setShowFileDeleteConfirm] = useState(false);
  const [showCloseConfirm, setShowCloseConfirm] = useState(false);

  // Preview lampiran kas
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [showPreviewModal, setShowPreviewModal] = useState(false);
  const [showSaveCashModal, setShowSaveCashModal] = useState(false);
  const [saveCashStatus, setSaveCashStatus] = useState<
    "loading" | "success" | "error"
  >("loading");
  const [saveCashJenis, setSaveCashJenis] = useState<string>("");
  const [saveCashError, setSaveCashError] = useState<string | undefined>();
  const [isClient, setIsClient] = useState(false);
  const [outletName, setOutletName] = useState<string | null>(null);
  
  // Filter states
  const [timeFilter, setTimeFilter] = useState<"today" | "all">("today");
  const [typeFilter, setTypeFilter] = useState<"all" | "in" | "out">("all");

  // Guard refs to prevent duplicate fetches in React StrictMode
  const historyFetchedRef = useRef(false);
  const kasOptionsFetchedRef = useRef(false);

  const router = useRouter();
  const { user, logout, isLoading: authLoading } = useAuth();

  useEffect(() => {
    if (!authLoading) {
      const role = (user?.role || "").toLowerCase();
      const allowed = role === "penjaga outlet" || role === "cashier";
      if (!user || !allowed) {
        router.push("/login");
      } else {
        setIsLoading(false);
      }
    }
  }, [user, authLoading, router]);

  // Set active menu for cash-flow page
  useEffect(() => {
    setActiveMenu("Kas Masuk-Keluar");
    setCurrentSection("Kas Masuk-Keluar");
    setDisplayedSection("Kas Masuk-Keluar");
  }, [setActiveMenu, setCurrentSection, setDisplayedSection]);

  // Persist sidebar state and default open on desktop
  useEffect(() => {
    try {
      const saved =
        typeof window !== "undefined"
          ? localStorage.getItem("sidebarOpen")
          : null;
      if (saved === null) {
        const isDesktop =
          typeof window !== "undefined" && window.innerWidth >= 1024;
        setSidebarOpen(isDesktop);
      } else {
        setSidebarOpen(saved === "true");
      }
    } catch {}
  }, []);

  // Ambil nama outlet untuk penamaan file kas
  useEffect(() => {
    const fetchOutlet = async () => {
      try {
        const res = await fetch("/api/outlet/current", { cache: "no-store" });
        const json = await res.json();
        if (res.ok && json.success && json.data?.name) {
          setOutletName(json.data.name as string);
        }
      } catch {
        // abaikan error, fallback akan dipakai
      }
    };

    fetchOutlet();
  }, []);

  useEffect(() => {
    try {
      if (typeof window !== "undefined") {
        localStorage.setItem("sidebarOpen", String(sidebarOpen));
      }
    } catch {}
  }, [sidebarOpen]);

  // State for loading
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);
  
  // Refetch data when filters change
  useEffect(() => {
    if (isClient) {
      fetchCashLedgerHistory();
    }
  }, [timeFilter, typeFilter, isClient]);
  
  useEffect(() => {
    setIsClient(true);
  }, []);

  // Function to fetch cash ledger history from API
  const fetchCashLedgerHistory = async () => {
    setIsLoadingHistory(true);
    try {
      // Build query parameters based on filters
      const params = new URLSearchParams();
      
      // Add type filter if not "all"
      if (typeFilter !== "all") {
        params.append("type", typeFilter);
      }
      
      // Add date filter if "today" - use local timezone
      if (timeFilter === "today") {
        const today = new Date();
        // Format as YYYY-MM-DD using local timezone
        const todayString = today.getFullYear() + '-' + 
          String(today.getMonth() + 1).padStart(2, '0') + '-' + 
          String(today.getDate()).padStart(2, '0');
        params.append("date", todayString);
      }

      const url = `/api/cash-ledger${params.toString() ? `?${params.toString()}` : ''}`;
      const res = await fetch(url);
      const json = await res.json();

      if (res.ok && json.success && Array.isArray(json.data)) {
        // Transform API data to match existing format
        const transformedData = json.data.map((item: any) => {
          const desc = item.description || "";
          const gotFrom = item.source_type || "";
          const attachmentPath = item.file_attachment || null;
          return {
            id: item.cash_id,
            type: item.category_type === "in" ? "masuk" : "keluar",
            transactionType: item.category_name || "",
            amount: item.amount || "0",
            notes: desc,
            gotFrom,
            fileName: attachmentPath
              ? attachmentPath.split("/").pop() || attachmentPath
              : null,
            fileUrl: attachmentPath,
            timestamp: new Date(item.created_at).getTime(),
            category_id: item.category_id,
          };
        });

        // Sort by timestamp descending
        transformedData.sort((a: any, b: any) => b.timestamp - a.timestamp);

        setKasTransactions(transformedData);
      }
    } catch (error) {
      console.error("Error fetching cash ledger history:", error);
      // Fallback ke localStorage jika API gagal
      try {
        const saved =
          typeof window !== "undefined"
            ? localStorage.getItem("kasTransactions")
            : null;
        if (saved) setKasTransactions(JSON.parse(saved));
      } catch {}
    } finally {
      setIsLoadingHistory(false);
    }
  };

  const uploadCashAttachment = async (
    file: File,
    kasType: "in" | "out"
  ): Promise<string | null> => {
    try {
      const reader = new FileReader();
      const dataUrl: string = await new Promise((resolve, reject) => {
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = (e) => reject(e);
        reader.readAsDataURL(file);
      });

      const uploadRes = await fetch("/api/upload-file", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          dataUrl,
          filename: file.name,
          context: "cash-ledger",
          cashType: kasType,
          outletName: outletName || "Outlet",
        }),
      });

      const uploadJson = await uploadRes.json();
      if (!uploadRes.ok || !uploadJson.success || !uploadJson.path) {
        throw new Error(uploadJson.error || "Gagal mengunggah lampiran kas");
      }
      return String(uploadJson.path);
    } catch (e: any) {
      console.error("Gagal mengunggah lampiran kas:", e);
      alert(e?.message || "Gagal mengunggah lampiran kas");
      return null;
    }
  };

  // Load kas transactions on mount (guarded to avoid double fetch in StrictMode)
  useEffect(() => {
    if (historyFetchedRef.current) return;
    historyFetchedRef.current = true;
    fetchCashLedgerHistory();
  }, []);

  const handleLogout = () => {
    logout();
    router.push("/login");
  };

  // Function to handle amount input validation (only numbers)
  const handleAmountChange = (value: string) => {
    // Remove all non-numeric characters except for the first character
    const numericValue = value.replace(/[^0-9]/g, "");
    setAmount(numericValue);
  };

  // Function to handle file selection
  const handleFileSelect = () => {
    // If file is already selected, show confirmation dialog
    if (attachedFile) {
      setShowFileDeleteConfirm(true);
      return;
    }

    // If no file selected, open file picker
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/*,.pdf,.doc,.docx";
    input.onchange = (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (file) {
        setAttachedFile(file);
      }
    };
    input.click();
  };

  // Function to confirm file deletion and open new file picker
  const handleConfirmFileDelete = () => {
    setAttachedFile(null);
    setShowFileDeleteConfirm(false);

    // Open file picker after deletion
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/*,.pdf,.doc,.docx";
    input.onchange = (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (file) {
        setAttachedFile(file);
      }
    };
    input.click();
  };

  // Function to cancel file deletion
  const handleCancelFileDelete = () => {
    setShowFileDeleteConfirm(false);
  };

  // API DB Kas Keluar dan Masuk
  const [kasMasukOptions, setKasMasukOptions] = useState<any[]>([]);
  const [kasKeluarOptions, setKasKeluarOptions] = useState<any[]>([]);
  const [isLoadingKasMasukOptions, setIsLoadingKasMasukOptions] =
    useState(false);
  const [isLoadingKasKeluarOptions, setIsLoadingKasKeluarOptions] =
    useState(false);
  const [selectedKasMasuk, setSelectedKasMasuk] = useState("");
  const [selectedKasKeluar, setSelectedKasKeluar] = useState("");
  const [selectedKeluarSource, setSelectedKeluarSource] = useState("");
  const [keluarSourceOther, setKeluarSourceOther] = useState("");

  const getKasKeluarCategoryName = (id: string) => {
    if (!id) return "";
    const found = kasKeluarOptions.find(
      (item) => String(item.id) === String(id)
    );
    return found?.name || "";
  };

  // Ambil data dari API
  useEffect(() => {
    if (kasOptionsFetchedRef.current) return;
    kasOptionsFetchedRef.current = true;
    const fetchKasMasuk = async () => {
      setIsLoadingKasMasukOptions(true);
      try {
        const res = await fetch("/api/cash-in");
        const data = await res.json();
        if (data.success) setKasMasukOptions(data.data);
      } catch (error) {
        console.error("Gagal ambil data kas masuk:", error);
      } finally {
        setIsLoadingKasMasukOptions(false);
      }
    };

    const fetchKasKeluar = async () => {
      setIsLoadingKasKeluarOptions(true);
      try {
        const res = await fetch("/api/cash-out");
        const data = await res.json();
        if (data.success) setKasKeluarOptions(data.data);
      } catch (error) {
        console.error("Gagal ambil data kas keluar:", error);
      } finally {
        setIsLoadingKasKeluarOptions(false);
      }
    };

    fetchKasMasuk();
    fetchKasKeluar();
  }, []);

  if (isLoading || authLoading) {
    return (
      <div className="min-h-screen bg-gray-100 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="min-h-screen bg-gray-50 flex flex-col">

        {/* Filter Section */}
        <div className="w-full bg-blue-500 border-b border-gray-200 px-4 py-3">
          <div className="flex flex-wrap gap-4 items-center justify-between">
            <div className="flex flex-wrap gap-4 items-center">
              {/* Time Filter */}
              <div className="flex items-center gap-2">
                <span className="text-sm text-white font-semibold">Waktu:</span>
                <select
                  value={timeFilter}
                  onChange={(e) => setTimeFilter(e.target.value as "today" | "all")}
                  disabled={isLoadingHistory}
                  className="px-3 py-1.5 text-sm text-gray-700 bg-white border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-white focus:border-white disabled:bg-gray-100 disabled:cursor-not-allowed shadow-sm"
                >
                  <option value="today">Hari Ini</option>
                  <option value="all">Semua</option>
                </select>
              </div>
              
              {/* Type Filter */}
              <div className="flex items-center gap-2">
                <span className="text-sm  text-white font-semibold">Tipe:</span>
                <select
                  value={typeFilter}
                  onChange={(e) => setTypeFilter(e.target.value as "all" | "in" | "out")}
                  disabled={isLoadingHistory}
                  className="px-3 py-1.5 text-sm text-gray-700 bg-white border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-white focus:border-white disabled:bg-gray-100 disabled:cursor-not-allowed shadow-sm"
                >
                  <option value="all">Semua</option>
                  <option value="in">Kas Masuk</option>
                  <option value="out">Kas Keluar</option>
                </select>
              </div>
              
              {/* Loading indicator */}
              {isLoadingHistory && (
                <div className="flex items-center gap-2 text-sm text-white font-medium">
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                  <span>Memuat...</span>
                </div>
              )}
            </div>
            
            {/* Data count */}
            {!isLoadingHistory && (
              <div className="text-sm  text-white font-semibold">
                <span>{kasTransactions.length}</span> Laporan
              </div>
            )}
          </div>
        </div>

        {/* Main Content Area */}
        <div className="flex-1 bg-white">
          {/* Riwayat Cash-flow */}
          {isLoadingHistory ? (
            // Loading placeholder
            <div className="flex items-center justify-center h-screen">
              <div className="text-center">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
                <div className="font-semibold text-gray-800 text-sm sm:text-base">
                  Memuat riwayat kas...
                </div>
              </div>
            </div>
          ) : (kasTransactions || []).length === 0 ? (
            // Riwayat kalau data Kosong
            <div className="flex items-center justify-center h-screen">
              <div className="text-center">
                <div className="font-semibold text-gray-800 text-sm sm:text-base mb-2">
                  Tidak ada Data Kas
                </div>
                <div className="font-semibold text-gray-800 text-sm sm:text-base">
                  Tekan Tombol + untuk menambah
                </div>
              </div>
            </div>
          ) : (
            // Riwayat Kas Keluar Masuk berdasarkan tanggal Submite
            <div className="p-2 md:p-4">
              <div
                className="space-y-2 sm:space-y-3 pr-1 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]"
                style={{
                  minWidth: "360px",
                  maxHeight: "calc(100vh - 200px)",
                  overflowY: "auto",
                }}
              >
                {(kasTransactions || []).map((transaction, index) => (
                  <div key={index} className="border rounded-lg p-4">
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center space-x-2">
                        <div
                          className={`w-2 sm:w-3 h-2 sm:h-3 rounded-full ${
                            transaction.type === "masuk"
                              ? "bg-green-500"
                              : "bg-red-500"
                          }`}
                        ></div>
                        <span className="font-semibold text-gray-700 text-sm sm:text-base">
                          {transaction.type === "masuk"
                            ? "Kas Masuk"
                            : "Kas Keluar"}
                        </span>
                      </div>
                      <div className="text-xs sm:text-sm text-gray-500">
                        {new Date(transaction.timestamp).toLocaleDateString(
                          "id-ID",
                          {
                            day: "2-digit",
                            month: "short",
                            year: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          }
                        )}
                      </div>
                    </div>
                    <div className="text-xs sm:text-sm text-gray-600 mb-1">
                      <strong>Tipe:</strong> {transaction.transactionType}
                    </div>
                    <div className="text-xs sm:text-sm text-gray-600 mb-1">
                      <strong>Jumlah:</strong> Rp{" "}
                      {parseInt(transaction.amount).toLocaleString("id-ID")}
                    </div>
                    {transaction.type === "keluar" && (
                      <div className="text-xs sm:text-sm text-gray-600 mb-1">
                        <strong>Barang Didapat:</strong>{" "}
                        {transaction.gotFrom ? transaction.gotFrom : "-"}
                      </div>
                    )}
                    <div className="text-xs sm:text-sm text-gray-600 whitespace-pre-line">
                      <strong>Catatan:</strong>{" "}
                      {transaction.notes ? `${transaction.notes}` : "-"}
                    </div>
                    <div className="text-xs sm:text-sm text-gray-600">
                      <strong>File Lampiran:</strong>{" "}
                      {transaction.fileName && transaction.fileUrl ? (
                        <button
                          type="button"
                          className="text-gray-700 hover:text-blue-800 underline-none cursor-pointer break-all"
                          onClick={() => {
                            const url = transaction.fileUrl as string;
                            const lower = url.toLowerCase();
                            if (lower.endsWith(".pdf")) {
                              if (typeof window !== "undefined") {
                                window.open(url, "_blank");
                              }
                              return;
                            }
                            setPreviewUrl(url);
                            setShowPreviewModal(true);
                          }}
                        >
                          {transaction.fileName}
                        </button>
                      ) : (
                        "-"
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Bottom Footer */}
        <div
          className={`fixed bottom-0 left-0 right-0 z-50 w-full bg-gray-100 border-t border-blue-200 transition-all duration-300 ease-in-out ${
            sidebarOpen ? "left-80" : "sm:left-16 left-0"
          }`}
        >
          <div className="px-4 sm:px-6 lg:px-8 py-4">
            <div className={`flex items-center ${sidebarOpen ? "justify-center sm:justify-between" : "justify-between"}`}>
              <div className={`${sidebarOpen ? "hidden sm:flex" : "flex"} items-center space-x-2 sm:space-x-4`}>
                <span className="text-sm sm:text-base font-semibold text-gray-700">
                  Total:
                </span>
                <span className="font-bold text-gray-900">
                  {isLoadingHistory ? (
                    <span className="text-sm sm:text-md md:text-lg lg:text-xl">
                      Menghitung Jumlah Kas...
                    </span>
                  ) : kasTransactions.length === 0 ? (
                    <span className="text-lg sm:text-2xl md:text-3xl">
                      Rp. 0
                    </span>
                  ) : (
                    <span className="text-lg sm:text-2xl md:text-3xl">
                      Rp.{" "}
                      {kasTransactions
                        .reduce((total, transaction) => {
                          const amount =
                            parseFloat(transaction.amount?.toString() || "0") ||
                            0;
                          return transaction.type === "masuk"
                            ? total + amount
                            : total - amount;
                        }, 0)
                        .toLocaleString("id-ID")}
                    </span>
                  )}
                </span>
              </div>
              <button
                onClick={() => setShowMenuModal(true)}
                className={`w-12 h-12 sm:w-14 sm:h-14 bg-[#1283e3] rounded-full flex items-center justify-center hover:bg-[#0f6bb8]  transition-all duration-300 ease-in-out shadow-lg cursor-pointer ${
                  sidebarOpen ? "mr-80" : "sm:mr-16 mr-0"
                }`}
              >
                <svg
                  className="w-6 h-6 sm:w-7 sm:h-7 text-white"
                  fill="currentColor"
                  viewBox="0 0 20 20"
                >
                  <path
                    fillRule="evenodd"
                    d="M10 3a1 1 0 011 1v5h5a1 1 0 110 2h-5v5a1 1 0 11-2 0v-5H4a1 1 0 110-2h5V4a1 1 0 011-1z"
                    clipRule="evenodd"
                  />
                </svg>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Menu Selection Modal */}
      {showMenuModal && (
        <div
          className="fixed inset-0 bg-black/80 flex items-center justify-center z-50"
          onClick={() => setShowMenuModal(false)}
        >
          <div
            className="bg-[#1283e3] text-white w-full max-w-md mx-4 mb-4 rounded-2xl lg:rounded-2xl shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between p-2 sm:p-4 border-b border-white/20">
              <h2 className="text-md sm:text-lg font-semibold">Pilih menu</h2>
              <button
                onClick={() => setShowMenuModal(false)}
                className="text-white hover:text-red-400 cursor-pointer"
              >
                <svg
                  className="w-5 sm:w-6 h-5 sm:h-6"
                  fill="currentColor"
                  viewBox="0 0 20 20"
                >
                  <path
                    fillRule="evenodd"
                    d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"
                    clipRule="evenodd"
                  />
                </svg>
              </button>
            </div>
            <div className="p-2 sm:p-4 space-y-2 sm:space-y-3">
              <button
                onClick={() => {
                  setShowMenuModal(false);
                  setShowKasMasukModal(true);
                }}
                className="w-full flex items-center space-x-3 p-4 bg-white/10 rounded-lg hover:bg-white/20 transition-colors cursor-pointer"
              >
                <div className="w-8 h-8 bg-white/20 rounded-full flex items-center justify-center">
                  <svg
                    className="w-5 h-5"
                    fill="currentColor"
                    viewBox="0 0 20 20"
                  >
                    <path
                      fillRule="evenodd"
                      d="M10 3a1 1 0 011 1v5h5a1 1 0 110 2h-5v5a1 1 0 11-2 0v-5H4a1 1 0 110-2h5V4a1 1 0 011-1z"
                      clipRule="evenodd"
                    />
                  </svg>
                </div>
                <span className="font-medium text-sm sm:text-base">
                  Kas Masuk
                </span>
              </button>
              <button
                onClick={() => {
                  setShowMenuModal(false);
                  setShowKasKeluarModal(true);
                }}
                className="w-full flex items-center space-x-2 sm:space-x-3 p-4 bg-white/10 rounded-lg hover:bg-white/20 transition-colors cursor-pointer"
              >
                <div className="w-8 h-8 bg-white/20 rounded-full flex items-center justify-center">
                  <svg
                    className="w-5 h-5"
                    fill="currentColor"
                    viewBox="0 0 20 20"
                  >
                    <path
                      fillRule="evenodd"
                      d="M3 10a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1z"
                      clipRule="evenodd"
                    />
                  </svg>
                </div>
                <span className="font-medium text-sm sm:text-base>">
                  Kas Keluar Out
                </span>
              </button>
            </div>
            <div className={`px-2 py-3 ${sidebarOpen ? "flex sm:hidden" : "hidden"} items-center justify-between border-t border-white/20 pt-2`}>
                <span className="text-sm sm:text-base font-semibold text-white">
                  Total:
                </span>
                <span className="font-bold text-white">
                  {isLoadingHistory ? (
                    <span className="text-sm">
                      Menghitung Jumlah Kas...
                    </span>
                  ) : kasTransactions.length === 0 ? (
                    <span className="text-md">
                      Rp. 0
                    </span>
                  ) : (
                    <span className="text-md">
                      Rp.{" "}
                      {kasTransactions
                        .reduce((total, transaction) => {
                          const amount =
                            parseFloat(transaction.amount?.toString() || "0") ||
                            0;
                          return transaction.type === "masuk"
                            ? total + amount
                            : total - amount;
                        }, 0)
                        .toLocaleString("id-ID")}
                    </span>
                  )}
                </span>
              </div>
          </div>
        </div>
      )}

      {/* Kas Masuk Modal */}
      {showKasMasukModal && (
        <div
          className="fixed inset-0 bg-black/80 bg-opacity-50 flex items-center justify-center z-50 p-4"
          onClick={() => {
            // Hanya tutup jika form benar-benar kosong
            if (!amount && !notes && !selectedKasMasuk && !attachedFile) {
              setShowKasMasukModal(false);
            }
          }}
        >
          <div
            className="bg-white rounded-xl shadow-2xl max-w-md w-full"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-[#1283e3] text-white p-4 rounded-t-xl flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <div className="w-7 sm:w-8 h-7 sm:h-8 bg-white/20 rounded-full flex items-center justify-center">
                  <svg
                    className="w-4 sm:w-5 h-4 sm:h-5"
                    fill="currentColor"
                    viewBox="0 0 20 20"
                  >
                    <path
                      fillRule="evenodd"
                      d="M10 3a1 1 0 011 1v5h5a1 1 0 110 2h-5v5a1 1 0 11-2 0v-5H4a1 1 0 110-2h5V4a1 1 0 011-1z"
                      clipRule="evenodd"
                    />
                  </svg>
                </div>
                <h2 className="text-md sm:text-lg font-semibold">Kas Masuk</h2>
              </div>

              {/* Close button X */}
              <button
                onClick={() => {
                  if (amount || notes || selectedKasMasuk || attachedFile) {
                    setShowCloseConfirm(true);
                  } else {
                    setShowKasMasukModal(false);
                  }
                }}
                className="text-white hover:text-red-400 cursor-pointer"
              >
                <svg
                  className="sm:w-6 sm:h-6 w-5 h-5"
                  fill="currentColor"
                  viewBox="0 0 20 20"
                >
                  <path
                    fillRule="evenodd"
                    d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"
                    clipRule="evenodd"
                  />
                </svg>
              </button>
            </div>

            <div className="p-3 sm:p-6 space-y-4">
              <div>
                <label className="block text-[14px] sm:text-[15px] font-semibold text-gray-700 mb-2">
                  Tipe Transaksi:
                </label>
                <select
                  value={selectedKasMasuk}
                  onChange={(e) => setSelectedKasMasuk(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 text-gray-700  text-sm sm:text-base rounded-md focus:ring-2 focus:ring-green-500 focus:outline-none cursor-pointer"
                >
                  {isLoadingKasMasukOptions ? (
                    <option value="">Memuat...</option>
                  ) : (
                    <option value="">Pilih jenis kas masuk</option>
                  )}
                  {!isLoadingKasMasukOptions &&
                    kasMasukOptions.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name}
                      </option>
                    ))}
                </select>
              </div>

              <div>
                <label className="block text-[14px] sm:text-[15px] font-semibold text-gray-700 mb-2">
                  Jumlah:
                </label>
                <div className="relative text-sm sm:text-base">
                  <span className="absolute left-2.5 top-3 text-gray-500">
                    Rp
                  </span>
                  <input
                    type="text"
                    value={amount}
                    onChange={(e) => handleAmountChange(e.target.value)}
                    placeholder="0"
                    className="w-full pl-8 pr-3 py-3 border border-gray-300 text-gray-700 rounded-lg focus:ring-2 focus:ring-[#1283e3] focus:border-[#1283e3] outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[14px] sm:text-[15px] font-semibold text-gray-700 mb-2">
                  Catatan:
                </label>
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={3}
                  placeholder="Masukkan catatan..."
                  className="w-full px-3 py-3 border border-gray-300 text-gray-700  text-sm sm:text-base rounded-lg focus:ring-2 focus:ring-[#1283e3] focus:border-[#1283e3] outline-none resize-none"
                />
              </div>

              <div>
                <button
                  type="button"
                  onClick={handleFileSelect}
                  className={`w-full flex items-center justify-center space-x-2 p-4 border-2 border-dashed rounded-lg transition-colors cursor-pointer ${
                    attachedFile ? "border-[#1283e3]" : "border-gray-300 hover:border-[#1283e3]"
                  }`}
                >
                  <span className={`font-semibold text-sm sm:text-base ${attachedFile ? "text-[#1283e3]" : "text-gray-600 hover:text-[#1283e3]"}`}>
                    {attachedFile ? attachedFile.name : "File lampiran"}
                  </span>
                  <svg
                    className="w-4 sm:w-5 h-4 sm:h-5 text-gray-600"
                    fill="currentColor"
                    viewBox="0 0 20 20"
                  >
                    <path
                      fillRule="evenodd"
                      d="M10 3a1 1 0 011 1v5h5a1 1 0 110 2h-5v5a1 1 0 11-2 0v-5H4a1 1 0 110-2h5V4a1 1 0 011-1z"
                      clipRule="evenodd"
                    />
                  </svg>
                </button>
                <p className="mt-2 text-xs text-gray-500">
                  Wajib unggah lampiran (foto/berkas) sebagai bukti.
                </p>
              </div>

              <div className="flex space-x-3 pt-4">
                <button
                  onClick={() => {
                    setShowKasMasukModal(false);
                    setAmount("");
                    setNotes("");
                    setSelectedKasMasuk("");
                    setAttachedFile(null);
                    setShowFileDeleteConfirm(false);
                    setTransactionType("");
                  }}
                  className="flex-1 bg-red-500 text-white py-1.5 sm:py-3 text-sm sm:text-base rounded-lg font-semibold hover:bg-red-600 transition-colors cursor-pointer"
                >
                  Batal
                </button>
                <button
                  onClick={async () => {
                    if (
                      !selectedKasMasuk ||
                      !amount ||
                      !attachedFile
                    ) {
                      alert(
                        "Harap isi field (jenis, jumlah) dan unggah lampiran."
                      );
                      return;
                    }

                    try {
                      setSaveCashJenis("masuk");
                      setSaveCashStatus("loading");
                      setSaveCashError(undefined);
                      setShowSaveCashModal(true);
                      // Upload lampiran kas (gambar/PDF/dokumen) ke server
                      let fileAttachment: string | null = null;
                      if (attachedFile) {
                        const uploadedPath = await uploadCashAttachment(
                          attachedFile,
                          "in"
                        );
                        if (!uploadedPath) {
                          throw new Error("Gagal mengunggah lampiran kas masuk");
                        }
                        fileAttachment = uploadedPath;
                      }

                      // POST ke API
                      const saveRes = await fetch("/api/cash-ledger", {
                        method: "POST",
                        headers: {
                          "Content-Type": "application/json",
                        },
                        body: JSON.stringify({
                          cash_ledger_category_id: selectedKasMasuk,
                          amount: parseFloat(amount) || 0,
                          description: notes || "",
                          file_attachment: fileAttachment,
                        }),
                      });

                      const saveData = await saveRes.json();

                      if (!saveRes.ok || !saveData.success) {
                        const err = new Error(
                          saveData.message || "Gagal menyimpan data"
                        );
                        setSaveCashStatus("error");
                        setSaveCashError(String((err as any).message || err));
                        throw err;
                      }

                      // Refresh riwayat dari API
                      await fetchCashLedgerHistory();

                      // Reset form
                      setShowKasMasukModal(false);
                      setTransactionType("");
                      setAmount("");
                      setNotes("");
                      setSelectedKasMasuk("");
                      setAttachedFile(null);
                      setShowFileDeleteConfirm(false);
                      setSaveCashStatus("success");
                    } catch (error: any) {
                      console.error("Error saving cash ledger:", error);
                      alert(
                        error.message ||
                          "Gagal menyimpan data Kas Masuk ke database"
                      );
                      if (showSaveCashModal) {
                        setSaveCashStatus("error");
                        setSaveCashError(String(error?.message || error));
                      }
                    }
                  }}
                  className="flex-1 bg-[#1283e3] text-white py-1.5 sm:py-3  text-sm sm:text-base rounded-lg font-semibold  hover:bg-[#0f6bb8] transition-colors cursor-pointer"
                >
                  Simpan
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Kas Keluar Modal */}
      {showKasKeluarModal && (
        <div
          className="fixed inset-0 bg-black/80 bg-opacity-50 flex items-center justify-center z-50 p-4"
          onClick={() => {
            // Hanya tutup jika form benar-benar kosong
            if (
              !amount &&
              !notes &&
              !selectedKasKeluar &&
              !selectedKeluarSource &&
              !attachedFile
            ) {
              setShowKasKeluarModal(false);
            }
          }}
        >
          <div
            className="bg-white rounded-xl shadow-2xl max-w-md w-full max-h-[85vh] overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-[#1283e3] text-white p-4 rounded-t-xl flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <div className="w-7 sm:w-8 h-7 sm:h-8 bg-white/20 rounded-full flex items-center justify-center">
                  <svg
                    className="w-4 sm:w-5 h-4 sm:h-"
                    fill="currentColor"
                    viewBox="0 0 20 20"
                  >
                    <path
                      fillRule="evenodd"
                      d="M3 10a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1z"
                      clipRule="evenodd"
                    />
                  </svg>
                </div>
                <h2 className="text-md sm:text-lg  font-semibold">
                  Kas Keluar Out
                </h2>
              </div>

              {/* Close button X */}
              <button
                onClick={() => {
                  if (amount || notes || selectedKasKeluar || attachedFile) {
                    setShowCloseConfirm(true);
                  } else {
                    setShowKasKeluarModal(false);
                  }
                }}
                className="text-white hover:text-red-400 cursor-pointer"
              >
                <svg
                  className="sm:w-6 sm:h-6 w-5 h-5"
                  fill="currentColor"
                  viewBox="0 0 20 20"
                >
                  <path
                    fillRule="evenodd"
                    d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"
                    clipRule="evenodd"
                  />
                </svg>
              </button>
            </div>

            <div className="p-3 sm:p-6 space-y-4 overflow-y-auto max-h-[70vh]">
              <div>
                <label className="block text-[14px] sm:text-[15px] font-semibold text-gray-700 mb-2">
                  Tipe Transaksi:
                </label>
                <select
                  value={selectedKasKeluar}
                  onChange={(e) => setSelectedKasKeluar(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 text-gray-700 text-sm sm:text-base rounded-md focus:ring-2 focus:ring-red-500 focus:outline-none cursor-pointer"
                >
                  {isLoadingKasKeluarOptions ? (
                    <option value="">Memuat...</option>
                  ) : (
                    <option value="">Pilih jenis kas keluar</option>
                  )}
                  {!isLoadingKasKeluarOptions &&
                    kasKeluarOptions.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name}
                      </option>
                    ))}
                </select>
              </div>

              <div>
                <label className="block text-[14px] sm:text-[15px] font-semibold text-gray-700 mb-2">
                  Jumlah:
                </label>
                <div className="relative text-sm sm:text-base">
                  <span className="absolute left-2.5 top-3 text-gray-500">
                    Rp
                  </span>
                  <input
                    type="text"
                    value={amount}
                    onChange={(e) => handleAmountChange(e.target.value)}
                    placeholder="0"
                    className="w-full pl-8 pr-3 py-3 border border-gray-300 text-gray-700 rounded-lg focus:ring-2 focus:ring-[#1283e3] focus:border-[#1283e3] outline-none"
                  />
                </div>
              </div>

              {/* Sumber pembelian kas keluar */}
              <div>
                <label className="block text-[14px] sm:text-[15px] font-semibold text-gray-700 mb-2">
                  Di dapat dari:
                </label>
                <select
                  value={selectedKeluarSource}
                  onChange={(e) => setSelectedKeluarSource(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 text-gray-700 text-sm sm:text-base rounded-md focus:ring-2 focus:ring-blue-600 focus:outline-none cursor-pointer"
                >
                  <option value="">Pilih Sumber</option>
                  <option value="Pasar">Pasar</option>
                  <option value="Warung">Warung</option>
                  <option value="Grosiran">Grosiran</option>
                  <option value="Lainnya">Lainnya</option>
                </select>
                {selectedKeluarSource === "Lainnya" && (
                  <input
                    type="text"
                    value={keluarSourceOther}
                    onChange={(e) => setKeluarSourceOther(e.target.value)}
                    placeholder="Tulis sumber lainnya..."
                    className="mt-2 w-full px-3 py-2 border border-gray-300 text-gray-700 text-sm sm:text-base rounded-md focus:ring-2 focus:ring-blue-600 focus:outline-none"
                  />
                )}
              </div>

              <div>
                <label className="block text-[14px] sm:text-[15px] font-semibold text-gray-700 mb-2">
                  Catatan:
                </label>
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={3}
                  placeholder="Masukkan catatan..."
                  className="w-full px-3 py-3 border border-gray-300 text-gray-700 text-sm sm:text-base rounded-lg focus:ring-2 focus:ring-[#1283e3] focus:border-[#1283e3] outline-none resize-none"
                />
              </div>

              <div>
                <button
                  type="button"
                  onClick={handleFileSelect}
                  className={`w-full flex items-center justify-center space-x-2 p-3 sm:p-4 border-2 border-dashed rounded-lg transition-colors cursor-pointer ${
                    attachedFile ? "border-[#1283e3]" : "border-gray-300 hover:border-[#1283e3]"
                  }`}
                >
                  <span className={`font-semibold text-sm sm:text-base ${attachedFile ? "text-[#1283e3]" : "text-gray-600 hover:text-[#1283e3]"}`}>
                    {attachedFile ? attachedFile.name : "File lampiran"}
                  </span>
                  <svg
                    className="w-4 sm:w-5 h-4 sm:h-5 text-gray-600"
                    fill="currentColor"
                    viewBox="0 0 20 20"
                  >
                    <path
                      fillRule="evenodd"
                      d="M10 3a1 1 0 011 1v5h5a1 1 0 110 2h-5v5a1 1 0 11-2 0v-5H4a1 1 0 110-2h5V4a1 1 0 011-1z"
                      clipRule="evenodd"
                    />
                  </svg>
                </button>
                <p className="mt-2 text-xs text-gray-500">
                  Wajib unggah lampiran (foto/berkas) sebagai bukti.
                </p>
              </div>

              <div className="flex space-x-3 pt-4">
                <button
                  onClick={() => {
                    setShowKasKeluarModal(false);
                    setAmount("");
                    setNotes("");
                    setSelectedKasKeluar("");
                    setSelectedKeluarSource("");
                    setKeluarSourceOther("");
                    setAttachedFile(null);
                    setShowFileDeleteConfirm(false);
                    setTransactionType("");
                  }}
                  className="flex-1 bg-red-500 text-white py-1.5 sm:py-3 text-sm sm:text-base rounded-lg font-semibold hover:bg-red-600 transition-colors cursor-pointer"
                >
                  Batal
                </button>
                <button
                  onClick={async () => {
                    if (
                      !selectedKasKeluar ||
                      !amount ||
                      !selectedKeluarSource ||
                      (selectedKeluarSource === "Lainnya" &&
                        !keluarSourceOther.trim()) ||
                      !attachedFile
                    ) {
                      alert(
                        "Harap isi field (jenis, jumlah, sumber) dan unggah lampiran."
                      );
                      return;
                    }

                    try {
                      setSaveCashJenis("keluar");
                      setSaveCashStatus("loading");
                      setSaveCashError(undefined);
                      setShowSaveCashModal(true);
                      // Upload lampiran kas keluar
                      let fileAttachment: string | null = null;
                      if (attachedFile) {
                        const uploadedPath = await uploadCashAttachment(
                          attachedFile,
                          "out"
                        );
                        if (!uploadedPath) {
                          throw new Error("Gagal mengunggah lampiran kas keluar");
                        }
                        fileAttachment = uploadedPath;
                      }

                      const effectiveSource =
                        selectedKeluarSource === "Lainnya"
                          ? keluarSourceOther.trim()
                          : selectedKeluarSource;

                      // POST ke API
                      const saveRes = await fetch("/api/cash-ledger", {
                        method: "POST",
                        headers: {
                          "Content-Type": "application/json",
                        },
                        body: JSON.stringify({
                          cash_ledger_category_id: selectedKasKeluar,
                          amount: parseFloat(amount) || 0,
                          description: notes || "",
                          file_attachment: fileAttachment,
                          source_type: effectiveSource,
                        }),
                      });

                      const saveData = await saveRes.json();

                      if (!saveRes.ok || !saveData.success) {
                        const err = new Error(
                          saveData.message || "Gagal menyimpan data"
                        );
                        setSaveCashStatus("error");
                        setSaveCashError(String((err as any).message || err));
                        throw err;
                      }

                      // Refresh riwayat dari API
                      await fetchCashLedgerHistory();

                      // Reset form
                      setShowKasKeluarModal(false);
                      setTransactionType("");
                      setAmount("");
                      setNotes("");
                      setSelectedKasKeluar("");
                      setSelectedKeluarSource("");
                      setKeluarSourceOther("");
                      setAttachedFile(null);
                      setShowFileDeleteConfirm(false);
                      setSaveCashStatus("success");
                    } catch (error: any) {
                      console.error("Error saving cash ledger:", error);
                      alert(
                        error.message ||
                          "Gagal menyimpan data Kas Keluar ke database"
                      );
                      if (showSaveCashModal) {
                        setSaveCashStatus("error");
                        setSaveCashError(String(error?.message || error));
                      }
                    }
                  }}
                  className="flex-1 bg-[#1283e3] text-white py-1.5 sm:py-3 text-sm sm:text-base rounded-lg font-semibold  hover:bg-[#0f6bb8] transition-colors cursor-pointer"
                >
                  Simpan
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* File Delete Confirmation Modal */}
      <SaveCashProgressModal
        show={showSaveCashModal}
        status={saveCashStatus}
        jenis={saveCashJenis}
        error={saveCashError}
        onClose={() => setShowSaveCashModal(false)}
      />

      {/* Preview Lampiran Modal (image only) */}
      {showPreviewModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          onClick={() => {
            setShowPreviewModal(false);
            setPreviewUrl(null);
          }}
        >
          <div
            className="relative max-w-3xl w-full max-h-[90vh] bg-black rounded-lg overflow-hidden flex items-center justify-center"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-full max-w-xs sm:max-w-md aspect-square bg-white flex items-center justify-center">
              {previewUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={previewUrl}
                  alt="Lampiran kas"
                  className="w-full h-full object-contain"
                />
              )}
            </div>
            <button
              type="button"
              onClick={() => {
                setShowPreviewModal(false);
                setPreviewUrl(null);
              }}
              className="absolute top-3 right-3 rounded-full bg-black/60 text-white hover:text-red-600 px-3 py-1 text-sm font-semibold hover:bg-black/80 cursor-pointer"
            >
              Tutup
            </button>
          </div>
        </div>
      )}

      {showFileDeleteConfirm && (
        <div className="fixed inset-0 bg-black/80 bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full">
            <div className="p-6">
              <div className="flex items-center space-x-3 mb-4">
                <div className="w-10 h-10 bg-yellow-100 rounded-full flex items-center justify-center">
                  <svg
                    className="w-6 h-6 text-yellow-600"
                    fill="currentColor"
                    viewBox="0 0 20 20"
                  >
                    <path
                      fillRule="evenodd"
                      d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z"
                      clipRule="evenodd"
                    />
                  </svg>
                </div>
                <h3 className="text-lg font-semibold text-gray-900">
                  Konfirmasi Hapus File
                </h3>
              </div>

              <p className="text-gray-600 mb-6">
                Apakah Anda yakin ingin menghapus file{" "}
                <strong>"{attachedFile?.name}"</strong>? File akan dihapus dan
                Anda dapat memilih file baru.
              </p>

              <div className="flex space-x-3">
                <button
                  onClick={handleCancelFileDelete}
                  className="flex-1 bg-gray-100 text-gray-700 py-3 rounded-lg font-medium hover:bg-gray-200 transition-colors"
                >
                  Tidak
                </button>
                <button
                  onClick={handleConfirmFileDelete}
                  className="flex-1 bg-red-600 text-white py-3 rounded-lg font-medium hover:bg-red-700 transition-colors"
                >
                  Ya, Hapus
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Close Confirmation Modal */}
      {showCloseConfirm && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-6">
            <div className="flex items-center space-x-3 mb-4">
              <div className="w-8 sm:w-10 h-8 sm:h-10 bg-yellow-100 rounded-full flex items-center justify-center">
                <svg
                  className="w-5 sm:w-6 h-5 sm:h-6 text-yellow-600"
                  fill="currentColor"
                  viewBox="0 0 20 20"
                >
                  <path
                    fillRule="evenodd"
                    d="M8.257 3.099c.765-1.36 2.924-1.36 3.35 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z"
                    clipRule="evenodd"
                  />
                </svg>
              </div>
              <h3 className="text-sm sm:text-md md:text-lg font-semibold text-gray-900">
                Konfirmasi Keluar
              </h3>
            </div>

            <p className="text-gray-600 text-sm sm:text-base mb-4 sm:mb-6">
              Apakah anda yakin ingin keluar saat Sedang mengedit?
            </p>

            <div className="flex space-x-3">
              <button
                onClick={() => setShowCloseConfirm(false)}
                className="flex-1 bg-gray-100 text-sm sm:text-base text-gray-700 font-semibold py-1.5 sm:py-3 rounded-lg  hover:bg-gray-200 transition-colors cursor-pointer"
              >
                Tidak
              </button>
              <button
                onClick={() => {
                  setShowCloseConfirm(false);
                  setShowKasMasukModal(false);
                  setShowKasKeluarModal(false);
                  setAmount("");
                  setNotes("");
                  setSelectedKasMasuk("");
                  setSelectedKasKeluar("");
                  setSelectedKeluarSource("");
                  setAttachedFile(null);
                  setTransactionType("");
                }}
                className="flex-1 bg-red-600 text-white text-sm sm:text-base font-semibold py-1.5 sm:py-3 rounded-lg hover:bg-red-700 transition-colors cursor-pointer"
              >
                Ya
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
