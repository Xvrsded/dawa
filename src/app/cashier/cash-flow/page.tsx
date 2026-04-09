"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "../../contexts/AuthContext";
import { useCashierState } from "../StateContext";
import SaveCashProgressModal from "../components/CashFlow/SaveCashProgressModal";
import { TrendingUp, TrendingDown } from "lucide-react";


export default function CashFlowPage() {

  // Dummy user and outletId state (replace with real context/hooks as needed)
  const [user, setUser] = useState<any>({ outlet_id: "OUTLET-001", full_name: "Dummy User", username: "dummyuser" });
  const [outletId, setOutletId] = useState<string>(user?.outlet_id || "");

  // Auto set outletId from user context if available
  useEffect(() => {
    if (user && user.outlet_id && !outletId) {
      setOutletId(user.outlet_id);
    }
  }, [user, outletId]);

  // Preview modal state dan modal state declarations are below (single declaration for each)
  // Modal state for Setoran Tunai (must be declared before useEffect and all usages)
  const [showSetoranTunaiModal, setShowSetoranTunaiModal] = useState(false);

  // State untuk omzet, kas keluar, dan jumlah setoran hari ini
  const [omzetToday, setOmzetToday] = useState(0);
  const [kasKeluarToday, setKasKeluarToday] = useState(0);
  const [jumlahSetoranToday, setJumlahSetoranToday] = useState(0);

      // Fetch omzet dan kas keluar saat modal setoran dibuka
      useEffect(() => {
        if (!showSetoranTunaiModal) return;
        const fetchOmzetAndKasKeluar = async () => {
          try {
            // Ganti endpoint sesuai backend
            const omzetRes = await fetch('/api/omzet-today');
            const kasKeluarRes = await fetch('/api/kas-keluar-today');
            const omzetJson = await omzetRes.json();
            const kasKeluarJson = await kasKeluarRes.json();
            const omzet = omzetJson?.total ?? 0;
            const kasKeluar = kasKeluarJson?.total ?? 0;
            setOmzetToday(omzet);
            setKasKeluarToday(kasKeluar);
            setJumlahSetoranToday(Math.max(omzet - kasKeluar, 0));
            setAmount(omzet - kasKeluar > 0 ? (omzet - kasKeluar).toLocaleString('id-ID') : '0');
          } catch (e) {
            setOmzetToday(0);
            setKasKeluarToday(0);
            setJumlahSetoranToday(0);
            setAmount('0');
          }
        };
        fetchOmzetAndKasKeluar();
      }, [showSetoranTunaiModal]);
    // Preview modal state
    const [showPreviewModal, setShowPreviewModal] = useState(false);
    const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  // Guard refs to prevent duplicate fetches in React StrictMode
  const historyFetchedRef = useRef(false);
  const kasOptionsFetchedRef = useRef(false);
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

  // Fix for authLoading (dummy, replace with real auth logic)
  const [authLoading] = useState(false);

  // Fix for time filter touched
  const [timeFilterTouched, setTimeFilterTouched] = useState(false);


    // Fix for setTimeFilter (alias for setEffectiveTimeFilter)
    // Declare setTimeFilter after setEffectiveTimeFilter is defined

  // Fix missing state and functions
  const [attachedFile, setAttachedFile] = useState<File | null>(null);
  const [setoranReceiverName, setSetoranReceiverName] = useState("");
  const [setoranReceiverOptions, setSetoranReceiverOptions] = useState<string[]>([]);
  const [showFileDeleteConfirm, setShowFileDeleteConfirm] = useState(false);
  const [showCloseConfirm, setShowCloseConfirm] = useState(false);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);
  const [kasTransactions, setKasTransactions] = useState<any[]>([]);
  const [saveCashJenis, setSaveCashJenis] = useState<string>("");
  const [saveCashStatus, setSaveCashStatus] = useState<string>("");
  const [saveCashError, setSaveCashError] = useState<string|undefined>(undefined);
  const [showSaveCashModal, setShowSaveCashModal] = useState(false);
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [effectiveTimeFilter, setEffectiveTimeFilter] = useState<string>("today");
  // Alias for setEffectiveTimeFilter
  const setTimeFilter = setEffectiveTimeFilter;
  const [outletName, setOutletName] = useState<string>("");

  // Dummy for logout, router, and generateCashLedgerReportNumber (replace with real logic)
  const router = useRouter();
  const logout = () => {};
  const generateCashLedgerReportNumber = async (categoryId: string, outletId: string) => `${categoryId}-${outletId}-${Date.now()}`;

  // Dummy resetForm (should reset all form states)
  const resetForm = () => {
    setAmount("");
    setNotes("");
    setAttachedFile(null);
    setSetoranReceiverName("");
    setShowKasMasukModal(false);
    setShowKasKeluarModal(false);
    setShowSetoranTunaiModal(false);
    setSelectedKasMasuk("");
    setSelectedKasKeluar("");
    setSelectedKeluarSource("");
    setTransactionType("");
    setShowFileDeleteConfirm(false);
    setShowCloseConfirm(false);
  };

  // Single definition of handleSetoranTunaiSubmit (after all state, before JSX)
  const handleSetoranTunaiSubmit = async () => {
    if (!selectedKasKeluar) {
      alert("Harap pilih jenis kas keluar untuk setoran tunai.");
      return;
    }
    if (!amount || parseFloat(amount) <= 0) {
      alert("Harap isi jumlah setoran dengan nilai yang valid.");
      return;
    }
    if (!setoranReceiverName.trim()) {
      alert("Harap isi nama penerima setoran.");
      return;
    }
    if (!attachedFile) {
      alert("Harap unggah foto bukti setoran.");
      return;
    }
    const keeperName =
      String((user as any)?.full_name || (user as any)?.username || "").trim() || "-";
    const descriptionPayload = {
      note: notes || "",
      receiver_name: setoranReceiverName.trim(),
      keeper_name: keeperName,
    };
    const encodedDescription = `SETORAN_TUNAI_META::${JSON.stringify(descriptionPayload)}`;
    const saveResult = await saveCashTransaction(
      "keluar",
      selectedKasKeluar,
      amount,
      encodedDescription,
      attachedFile,
      "Setoran Tunai Ke Pusat"
    );
    if (saveResult?.success) {
      try {
        await fetch("/api/collection/outlet/submit-setoran", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            cash_ledger_id: saveResult.id,
            report_number: saveResult.reportNumber,
            setoran_amount: saveResult.amountValue,
            receiver_name: setoranReceiverName.trim(),
            note: notes || "",
            keeper_name: keeperName,
            proof_attachment: saveResult.fileAttachment,
            submitted_at: new Date().toISOString(),
          }),
        });
      } catch (error) {
        console.error("Gagal sinkronisasi ke collection system:", error);
      }
      resetForm();
    }
  };


  // Fix map parameter types
  // (Handled in render: (name: string, idx: number) => ...)
      {showSetoranTunaiModal && (
        <div
          className="fixed inset-0 bg-black/80 bg-opacity-50 flex items-center justify-center z-50 p-4"
          onClick={() => {
            if (!amount && !notes && !attachedFile && !setoranReceiverName) {
              setShowSetoranTunaiModal(false);
            }
          }}
        >
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full" onClick={(e) => e.stopPropagation()}>
            <div className="bg-[#0f766e] text-white p-4 rounded-t-xl flex items-center justify-between">
              <h2 className="text-md sm:text-lg font-semibold">Setoran Tunai Ke Pusat</h2>
              <button
                onClick={() => {
                  if (amount || notes || attachedFile || setoranReceiverName) {
                    setShowCloseConfirm(true);
                  } else {
                    setShowSetoranTunaiModal(false);
                  }
                }}
                className="text-white hover:text-red-300 cursor-pointer"
              >
                <svg className="sm:w-6 sm:h-6 w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                  <path
                    fillRule="evenodd"
                    d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"
                    clipRule="evenodd"
                  />
                </svg>
              </button>
            </div>

            <div className="p-3 sm:p-6 space-y-4">
              {/* Info omzet dan kas keluar */}
              <div className="mb-2 p-3 rounded-lg bg-slate-50 border border-slate-200">
                <div className="text-sm text-slate-700 font-semibold mb-1">Informasi Setoran Hari Ini</div>
                <div className="text-xs text-slate-600">Omzet Harian: <span className="font-bold text-indigo-700">Rp 1.000.000</span></div>
                <div className="text-xs text-slate-600">Kas Keluar: <span className="font-bold text-rose-700">Rp 200.000</span></div>
                <div className="text-xs text-slate-600">Jumlah yang harus disetorkan: <span className="font-bold text-teal-700">Rp 800.000</span></div>
              </div>

              <div>
                <label className="block text-[14px] sm:text-[15px] font-semibold text-gray-700 mb-2">Tanggal-Jam Setoran:</label>
                <input
                  type="text"
                  value={new Date().toLocaleString("id-ID")}
                  disabled
                  className="w-full px-3 py-2 border border-gray-200 text-gray-500 text-sm sm:text-base rounded-md bg-gray-50"
                />
              </div>

              <div>
                <label className="block text-[14px] sm:text-[15px] font-semibold text-gray-700 mb-2">Nama Penerima Setoran:</label>
                <input
                  type="text"
                  list="setoran-receiver-options"
                  value={setoranReceiverName}
                  onChange={(e) => setSetoranReceiverName(e.target.value)}
                  placeholder="Ketik atau pilih nama penerima"
                  className="w-full px-3 py-2 border border-gray-300 text-gray-700 text-sm sm:text-base rounded-md focus:ring-2 focus:ring-teal-600 focus:outline-none"
                />
                <datalist id="setoran-receiver-options">
                  {setoranReceiverOptions.map((name, idx) => (
                    <option key={name || idx} value={name} />
                  ))}
                </datalist>
              </div>

              <div>
                <label className="block text-[14px] sm:text-[15px] font-semibold text-gray-700 mb-2">Jumlah Setoran:</label>
                <div className="relative text-sm sm:text-base">
                  <span className="absolute left-2.5 top-3 text-gray-500">Rp</span>
                  <input
                    type="text"
                    value={"800.000"}
                    readOnly
                    className="w-full pl-8 pr-3 py-3 border border-gray-300 text-gray-700 rounded-lg bg-gray-100 cursor-not-allowed"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[14px] sm:text-[15px] font-semibold text-gray-700 mb-2">Keterangan:</label>
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Tambahkan keterangan (opsional)"
                  rows={3}
                  className="w-full px-3 py-2 border border-gray-300 text-gray-700 text-sm sm:text-base rounded-md focus:ring-2 focus:ring-[#1283e3] focus:border-[#1283e3] outline-none resize-none"
                />
              </div>

              <div>
                <label className="block text-[14px] sm:text-[15px] font-semibold text-gray-700 mb-2">
                  Upload Lampiran:
                </label>
                <button
                  onClick={() => document.getElementById('file-upload')?.click()}
                  className={`w-full flex items-center justify-center space-x-2 p-3 sm:p-4 border-2 border-dashed rounded-lg transition-colors cursor-pointer ${attachedFile ? "border-[#1283e3]" : "border-gray-300 hover:border-[#1283e3]"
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
                <input
                  id="file-upload"
                  type="file"
                  accept="image/*,.pdf,.doc,.docx"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      setAttachedFile(file);
                      setShowFileDeleteConfirm(false);
                    }
                  }}
                  className="hidden"
                />
              </div>

              <div className="flex space-x-3 pt-4">
                <button
                  onClick={resetForm}
                  className="flex-1 bg-red-500 text-white py-1.5 sm:py-3 text-sm sm:text-base rounded-lg font-semibold hover:bg-red-600 transition-colors cursor-pointer"
                >
                  Batal
                </button>
                <button
                  onClick={handleSetoranTunaiSubmit}
                  className="flex-1 bg-[#1283e3] text-white py-1.5 sm:py-3 text-sm sm:text-base rounded-lg font-semibold  hover:bg-[#0f6bb8] transition-colors cursor-pointer"
                >
                  Simpan
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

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
      if (effectiveTimeFilter === "today") {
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
          const marker = "SETORAN_TUNAI_META::";
          let noteText = desc;
          let receiverName = "";
          let keeperName = "";
          let isSetoran = false;
          if (typeof desc === "string" && desc.startsWith(marker)) {
            isSetoran = true;
            try {
              const parsed = JSON.parse(desc.slice(marker.length));
              noteText = String(parsed?.note || "");
              receiverName = String(parsed?.receiver_name || "");
              keeperName = String(parsed?.keeper_name || "");
            } catch {
              noteText = desc;
            }
          }
          const gotFrom = item.source_type || "";
          const attachmentPath = item.file_attachment || null;
          return {
            id: item.cash_id,
            type: isSetoran ? "setoran" : (item.category_type === "in" ? "masuk" : "keluar"),
            transactionType: item.category_name || "",
            amount: item.amount || "0",
            notes: noteText,
            receiverName,
            keeperName,
            gotFrom,
            isSetoran,
            report_number: item.report_number || null,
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

        const dynamicReceivers: string[] = Array.from(
          new Set<string>(
            transformedData
              .map((t: any) => String(t.receiverName || "").trim())
              .filter((v: string) => v.length > 0)
          )
        );
        setSetoranReceiverOptions(dynamicReceivers);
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
      } catch { }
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
      return null;
    }
  };

  // Load kas transactions on mount (guarded to avoid double fetch in StrictMode)
  useEffect(() => {
    if (historyFetchedRef.current) return;
    historyFetchedRef.current = true;
    fetchCashLedgerHistory().finally(() => setIsLoading(false));
  }, []);

  const handleLogout = () => {
    logout();
    router.push("/login");
  };

  // Function to handle amount input validation with thousand separator
  const handleAmountChange = (value: string) => {
    // Remove all non-numeric characters
    const numericValue = value.replace(/[^0-9]/g, "");

    // Format with thousand separator (dot)
    if (numericValue) {
      const formattedValue = parseInt(numericValue).toLocaleString('id-ID');
      setAmount(formattedValue);
    } else {
      setAmount("");
    }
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

    const fetchKasCategories = async () => {
      setIsLoadingKasMasukOptions(true);
      setIsLoadingKasKeluarOptions(true);

      try {
        // Fetch kategori masuk
        const masukRes = await fetch("/api/cash-ledger/cash-category-dynamic?type=in");
        const masukData = await masukRes.json();
        if (masukData.success) setKasMasukOptions(masukData.data);

        // Fetch kategori keluar
        const keluarRes = await fetch("/api/cash-ledger/cash-category-dynamic?type=out");
        const keluarData = await keluarRes.json();
        if (keluarData.success) setKasKeluarOptions(keluarData.data);
      } catch (error) {
        console.error("Gagal ambil data kategori:", error);
      } finally {
        setIsLoadingKasMasukOptions(false);
        setIsLoadingKasKeluarOptions(false);
      }
    };

    fetchKasCategories();
  }, []);

  // Fungsi dinamis untuk simpan kas (masuk/keluar)
  const saveCashTransaction = async (
    transactionType: 'masuk' | 'keluar',
    categoryId: string,
    amount: string,
    notes: string,
    file: File | null,
    sourceType?: string,
    sourceOther?: string
  ) => {
    try {
      setSaveCashJenis(transactionType);
      setSaveCashStatus("loading");
      setSaveCashError(undefined);
      setShowSaveCashModal(true);

      // Validasi
      if (!categoryId || !amount || !file) {
        const requiredFields = transactionType === 'keluar'
          ? "jenis, jumlah, sumber"
          : "jenis, jumlah";
        alert(`Harap isi field (${requiredFields}) dan unggah lampiran.`);
        return;
      }

      if (transactionType === 'keluar' && !sourceType) {
        alert("Harap pilih sumber dana.");
        return;
      }

      if (transactionType === 'keluar' && sourceType === 'Lainnya' && !sourceOther?.trim()) {
        alert("Harap isi sumber dana lainnya.");
        return;
      }

      // Generate report number
      if (!outletId) {
        throw new Error("Outlet ID tidak ditemukan");
      }
      const reportNumber = await generateCashLedgerReportNumber(categoryId, outletId);

      // Upload lampiran
      let fileAttachment: string | null = null;
      if (file) {
        const uploadType = transactionType === 'masuk' ? 'in' : 'out';
        const uploadedPath = await uploadCashAttachment(file, uploadType);
        if (!uploadedPath) {
          throw new Error(`Gagal mengunggah lampiran kas ${transactionType}`);
        }
        fileAttachment = uploadedPath;
      }

      // Prepare request body
      // Remove thousand separator (dot) before parsing to number
      const cleanAmount = amount.replace(/\./g, '');
      const requestBody: any = {
        cash_ledger_category_id: categoryId,
        amount: parseFloat(cleanAmount) || 0,
        description: notes || "",
        file_attachment: fileAttachment,
        report_number: reportNumber,
      };

      // Tambahkan source_type untuk kas keluar
      if (transactionType === 'keluar') {
        const effectiveSource = sourceType === 'Lainnya' ? sourceOther?.trim() : sourceType;
        requestBody.source_type = effectiveSource;
      }

      // POST ke API
      const saveRes = await fetch("/api/cash-ledger", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(requestBody),
      });

      const saveData = await saveRes.json();

      if (!saveRes.ok || !saveData.success) {
        const err = new Error(saveData.message || "Gagal menyimpan data");
        setSaveCashStatus("error");
        setSaveCashError(String((err as any).message || err));
        throw err;
      }

      // Refresh riwayat
      await fetchCashLedgerHistory();
      setSaveCashStatus("success");

      return {
        success: true,
        id: saveData?.data?.id || null,
        reportNumber,
        fileAttachment,
        amountValue: parseFloat(cleanAmount) || 0,
      };
    } catch (error: any) {
      console.error("Error saving cash ledger:", error);
      if (showSaveCashModal) {
        setSaveCashStatus("error");
        setSaveCashError(String(error?.message || error));
      }
      return { success: false };
    }
  };

  const handleFormSubmit = async () => {
    // Validasi input sebelum proses
    const selectedCategory = showKasMasukModal ? selectedKasMasuk : selectedKasKeluar;

    if (!selectedCategory) {
      alert(`Harap pilih jenis kas ${showKasMasukModal ? 'masuk' : 'keluar'}.`);
      return;
    }

    if (!amount || parseFloat(amount) <= 0) {
      alert("Harap isi jumlah dengan nilai yang valid.");
      return;
    }

    if (!attachedFile) {
      alert("Harap unggah lampiran sebagai bukti.");
      return;
    }

    // Validasi khusus untuk kas keluar
    if (showKasKeluarModal) {
      if (!selectedKeluarSource) {
        alert("Harap pilih sumber dana untuk kas keluar.");
        return;
      }
      if (selectedKeluarSource === "Lainnya" && !keluarSourceOther.trim()) {
        alert("Harap isi sumber lainnya.");
        return;
      }
    }

    const saveResult = await saveCashTransaction(
      showKasMasukModal ? 'masuk' : 'keluar',
      showKasMasukModal ? selectedKasMasuk : selectedKasKeluar,
      amount,
      notes,
      attachedFile,
      showKasKeluarModal ? selectedKeluarSource : undefined,
      showKasKeluarModal ? keluarSourceOther : undefined
    );

    if (saveResult?.success) {
      // Reset form
      resetForm();
    }
  };

  // (Removed duplicate handleSetoranTunaiSubmit)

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
                  value={effectiveTimeFilter}
                  onChange={(e) => {
                    // Ignore browser-restored/programmatic changes on load.
                    if (document.activeElement !== e.currentTarget) {
                      setTimeFilterTouched(false);
                      setTimeFilter("all");
                      return;
                    }
                    setTimeFilterTouched(true);
                    setTimeFilter(e.target.value as "today" | "all");
                  }}
                  disabled={isLoadingHistory}
                  className="px-3 py-1.5 text-sm text-gray-700 bg-white border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-white focus:border-white disabled:bg-gray-100 disabled:cursor-not-allowed shadow-sm"
                >
                  <option value="all">Semua</option>
                  <option value="today">Hari Ini</option>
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
                  <div
                    key={transaction.id || index}
                    className={`border rounded-lg p-4 mb-4 shadow-sm relative ${transaction.isSetoran ? "border-teal-600 bg-teal-50" : ""}`}
                  >
                    <div className="flex items-center gap-2 mb-2">
                      {transaction.type === "masuk" && (
                        <span className="w-3 h-3 rounded-full bg-green-500 inline-block"></span>
                      )}
                      {transaction.type === "keluar" && !transaction.isSetoran && (
                        <span className="w-3 h-3 rounded-full bg-red-500 inline-block"></span>
                      )}
                      {transaction.isSetoran && (
                        <span className="w-3 h-3 rounded-full bg-teal-600 inline-block"></span>
                      )}
                      <span className="font-bold text-base">
                        {transaction.isSetoran ? "Setoran Tunai" : (transaction.type === "masuk" ? "Kas Masuk" : "Kas Keluar")}
                      </span>
                      {transaction.isSetoran && (
                        <span className="ml-2 px-2 py-0.5 rounded bg-teal-600 text-white text-xs font-semibold">SETORAN</span>
                      )}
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
                    <div className="text-xs sm:text-sm text-gray-600 mb-1">
                      <strong>Nomor Laporan:</strong>{" "}
                      {transaction.report_number || '-'}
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
          className={`fixed bottom-0 left-0 right-0 z-50 w-full bg-gray-100 border-t border-blue-200 transition-all duration-300 ease-in-out ${sidebarOpen ? "left-60 lg:left-72" : "sm:left-16 left-0"
            }`}
        >
          <div className="px-4 sm:px-6 lg:px-8 py-4">
            <div className={`flex items-center ${sidebarOpen ? "justify-center sm:justify-between" : "justify-between"}`}>
              <div className={`${sidebarOpen ? "hidden sm:flex" : "flex"} items-center space-x-2 sm:space-x-4`}>
                <span className="text-sm sm:text-base font-semibold text-gray-700">
                  Total:
                </span>
                <span className="font-bold">
                  {isLoadingHistory ? (
                    <span className="text-sm sm:text-md md:text-lg lg:text-xl text-gray-600">
                      Menghitung Jumlah Kas...
                    </span>
                  ) : kasTransactions.length === 0 ? (
                    <span className="text-lg sm:text-2xl md:text-3xl text-gray-600">
                      Rp. 0
                    </span>
                  ) : (() => {
                    const total = kasTransactions
                      .reduce((total, transaction) => {
                        const amount =
                          parseFloat(transaction.amount?.toString() || "0") ||
                          0;
                        return transaction.type === "masuk"
                          ? total + amount
                          : total - amount;
                      }, 0);

                    const isPositive = total >= 0;
                    const colorClass = isPositive ? "text-green-600" : "text-red-600";

                    return (
                      <span className={`text-lg sm:text-2xl md:text-3xl ${colorClass} flex items-center`}>
                        {isPositive ? (
                          <TrendingUp className="w-6 h-6 sm:w-8 sm:h-8 mr-2" />
                        ) : (
                          <TrendingDown className="w-6 h-6 sm:w-8 sm:h-8 mr-2" />
                        )}
                        {isPositive ? "Rp. " : "Rp. -"}{Math.abs(total).toLocaleString("id-ID")}
                      </span>
                    );
                  })()}
                </span>
              </div>
              <button
                onClick={() => setShowMenuModal(true)}
                className={`w-12 h-12 sm:w-14 sm:h-14 bg-[#1283e3] rounded-full flex items-center justify-center hover:bg-[#0f6bb8]  transition-all duration-300 ease-in-out shadow-lg cursor-pointer ${sidebarOpen ? "mr-80" : "sm:mr-16 mr-0"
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
                <span className="font-medium text-sm sm:text-base">
                  Kas Keluar Out
                </span>
              </button>
              <button
                onClick={() => {
                  setShowMenuModal(false);
                  setShowSetoranTunaiModal(true);
                }}
                className="w-full flex items-center space-x-2 sm:space-x-3 p-4 bg-white/10 rounded-lg hover:bg-white/20 transition-colors cursor-pointer"
              >
                <div className="w-8 h-8 bg-white/20 rounded-full flex items-center justify-center">
                  <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                    <path d="M10 2a8 8 0 100 16 8 8 0 000-16zm1 11.93V14a1 1 0 11-2 0v-.07A6.002 6.002 0 014 8a6 6 0 1112 0 6.002 6.002 0 01-5 5.93z" />
                  </svg>
                </div>
                <span className="font-medium text-sm sm:text-base">
                  Form Setoran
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

      {/* Kas Modal Dinamis */}
      {(showKasMasukModal || showKasKeluarModal) && (
        <div
          className="fixed inset-0 bg-black/80 bg-opacity-50 flex items-center justify-center z-50 p-4"
          onClick={() => {
            // Hanya tutup jika form benar-benar kosong
            if (!amount && !notes && !selectedKasMasuk && !selectedKasKeluar && !attachedFile) {
              setShowKasMasukModal(false);
              setShowKasKeluarModal(false);
            }
          }}
        >
          <div
            className="bg-white rounded-xl shadow-2xl max-w-md w-full"
            onClick={(e) => e.stopPropagation()}
          >
            <div className={`${showKasMasukModal ? 'bg-[#1283e3]' : 'bg-red-500'} text-white p-4 rounded-t-xl flex items-center justify-between`}>
              <div className="flex items-center space-x-2">
                <div className="w-7 sm:w-8 h-7 sm:h-8 bg-white/20 rounded-full flex items-center justify-center">
                  {showKasMasukModal ? (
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
                  ) : (
                    <svg
                      className="w-4 sm:w-5 h-4 sm:h-5"
                      fill="currentColor"
                      viewBox="0 0 20 20"
                    >
                      <path
                        fillRule="evenodd"
                        d="M3 10a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1z"
                        clipRule="evenodd"
                      />
                    </svg>
                  )}
                </div>
                <h2 className="text-md sm:text-lg font-semibold">
                  {showKasMasukModal ? "Kas Masuk" : "Kas Keluar"}
                </h2>
              </div>

              {/* Close button X */}
              <button
                onClick={() => {
                  if (amount || notes || selectedKasMasuk || selectedKasKeluar || attachedFile) {
                    setShowCloseConfirm(true);
                  } else {
                    setShowKasMasukModal(false);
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

            <div className="p-3 sm:p-6 space-y-4">
              <div>
                <label className="block text-[14px] sm:text-[15px] font-semibold text-gray-700 mb-2">
                  Tipe Transaksi:
                </label>
                <select
                  value={showKasMasukModal ? selectedKasMasuk : selectedKasKeluar}
                  onChange={(e) => {
                    if (showKasMasukModal) {
                      setSelectedKasMasuk(e.target.value);
                    } else {
                      setSelectedKasKeluar(e.target.value);
                    }
                  }}
                  className={`w-full px-3 py-2 border border-gray-300 text-gray-700 text-sm sm:text-base rounded-md focus:ring-2 focus:outline-none cursor-pointer ${showKasMasukModal ? 'focus:ring-green-500' : 'focus:ring-red-500'
                    }`}
                >
                  {showKasMasukModal ? (
                    isLoadingKasMasukOptions ? (
                      <option value="">Memuat...</option>
                    ) : (
                      <option value="">Pilih jenis kas masuk</option>
                    )
                  ) : (
                    isLoadingKasKeluarOptions ? (
                      <option value="">Memuat...</option>
                    ) : (
                      <option value="">Pilih jenis kas keluar</option>
                    )
                  )}
                  {showKasMasukModal
                    ? kasMasukOptions.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.name}
                      </option>
                    ))
                    : kasKeluarOptions.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.name}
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

              {/* Sumber dana - Hanya untuk kas keluar */}
              {showKasKeluarModal && (
                <div>
                  <label className="block text-[14px] sm:text-[15px] font-semibold text-gray-700 mb-2">
                    Di dapat dari:
                  </label>
                  <select
                    value={selectedKeluarSource}
                    onChange={(e) => setSelectedKeluarSource(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 text-gray-700 text-sm sm:text-base rounded-md focus:ring-2 focus:ring-red-500 focus:outline-none cursor-pointer"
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
                      className="mt-2 w-full px-3 py-2 border border-gray-300 text-gray-700 text-sm sm:text-base rounded-md focus:ring-2 focus:ring-red-500 focus:outline-none"
                    />
                  )}
                </div>
              )}

              <div>
                <label className="block text-[14px] sm:text-[15px] font-semibold text-gray-700 mb-2">
                  Keterangan:
                </label>
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Tambahkan keterangan (opsional)"
                  rows={3}
                  className="w-full px-3 py-2 border border-gray-300 text-gray-700 text-sm sm:text-base rounded-md focus:ring-2 focus:ring-[#1283e3] focus:border-[#1283e3] outline-none resize-none"
                />
              </div>

              <div>
                <label className="block text-[14px] sm:text-[15px] font-semibold text-gray-700 mb-2">
                  Upload Lampiran:
                </label>
                <button
                  onClick={() => document.getElementById('file-upload')?.click()}
                  className={`w-full flex items-center justify-center space-x-2 p-3 sm:p-4 border-2 border-dashed rounded-lg transition-colors cursor-pointer ${attachedFile ? "border-[#1283e3]" : "border-gray-300 hover:border-[#1283e3]"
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
                <input
                  id="file-upload"
                  type="file"
                  accept="image/*,.pdf,.doc,.docx"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      setAttachedFile(file);
                      setShowFileDeleteConfirm(false);
                    }
                  }}
                  className="hidden"
                />
              </div>

              <div className="flex space-x-3 pt-4">
                <button
                  onClick={resetForm}
                  className="flex-1 bg-red-500 text-white py-1.5 sm:py-3 text-sm sm:text-base rounded-lg font-semibold hover:bg-red-600 transition-colors cursor-pointer"
                >
                  Batal
                </button>
                <button
                  onClick={handleFormSubmit}
                  className="flex-1 bg-[#1283e3] text-white py-1.5 sm:py-3 text-sm sm:text-base rounded-lg font-semibold  hover:bg-[#0f6bb8] transition-colors cursor-pointer"
                >
                  Simpan
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showSetoranTunaiModal && (
        <div
          className="fixed inset-0 bg-black/80 bg-opacity-50 flex items-center justify-center z-50 p-4"
          onClick={() => {
            if (!notes && !attachedFile && !setoranReceiverName) {
              setShowSetoranTunaiModal(false);
            }
          }}
        >
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full" onClick={(e) => e.stopPropagation()}>
            <div className="bg-[#0f766e] text-white p-4 rounded-t-xl flex items-center justify-between">
              <h2 className="text-md sm:text-lg font-semibold">Setoran Tunai Ke Pusat</h2>
              <button
                onClick={() => {
                  if (notes || attachedFile || setoranReceiverName) {
                    setShowCloseConfirm(true);
                  } else {
                    setShowSetoranTunaiModal(false);
                  }
                }}
                className="text-white hover:text-red-300 cursor-pointer"
              >
                <svg className="sm:w-6 sm:h-6 w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                  <path
                    fillRule="evenodd"
                    d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"
                    clipRule="evenodd"
                  />
                </svg>
              </button>
            </div>

            <div className="p-3 sm:p-6 space-y-4">
              {/* Info omzet dan kas keluar */}
              <div className="mb-2 p-3 rounded-lg bg-slate-50 border border-slate-200">
                <div className="text-sm text-slate-700 font-semibold mb-1">Informasi Setoran Hari Ini</div>
                <div className="text-xs text-slate-600">Omzet Harian: <span className="font-bold text-indigo-700">Rp {omzetToday.toLocaleString('id-ID')}</span></div>
                <div className="text-xs text-slate-600">Kas Keluar: <span className="font-bold text-rose-700">Rp {kasKeluarToday.toLocaleString('id-ID')}</span></div>
                <div className="text-xs text-slate-600">Jumlah yang harus disetorkan: <span className="font-bold text-teal-700">Rp {jumlahSetoranToday.toLocaleString('id-ID')}</span></div>
              </div>

              <div>
                <label className="block text-[14px] sm:text-[15px] font-semibold text-gray-700 mb-2">Tanggal-Jam Setoran:</label>
                <input
                  type="text"
                  value={new Date().toLocaleString("id-ID")}
                  disabled
                  className="w-full px-3 py-2 border border-gray-200 text-gray-500 text-sm sm:text-base rounded-md bg-gray-50"
                />
              </div>

              <div>
                <label className="block text-[14px] sm:text-[15px] font-semibold text-gray-700 mb-2">Nama Penerima Setoran:</label>
                <input
                  type="text"
                  list="setoran-receiver-options"
                  value={setoranReceiverName}
                  onChange={(e) => setSetoranReceiverName(e.target.value)}
                  placeholder="Ketik atau pilih nama penerima"
                  className="w-full px-3 py-2 border border-gray-300 text-gray-700 text-sm sm:text-base rounded-md focus:ring-2 focus:ring-teal-600 focus:outline-none"
                />
                <datalist id="setoran-receiver-options">
                  {setoranReceiverOptions.map((name, idx) => (
                    <option key={name || idx} value={name} />
                  ))}
                </datalist>
              </div>

              <div>
                <label className="block text-[14px] sm:text-[15px] font-semibold text-gray-700 mb-2">Jumlah Setoran:</label>
                <div className="relative text-sm sm:text-base">
                  <span className="absolute left-2.5 top-3 text-gray-500">Rp</span>
                  <input
                    type="text"
                    value={jumlahSetoranToday.toLocaleString('id-ID')}
                    readOnly
                    className="w-full pl-8 pr-3 py-3 border border-gray-300 text-gray-700 rounded-lg bg-gray-100 cursor-not-allowed"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[14px] sm:text-[15px] font-semibold text-gray-700 mb-2">Keterangan:</label>
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Tambahkan keterangan (opsional)"
                  rows={3}
                  className="w-full px-3 py-2 border border-gray-300 text-gray-700 text-sm sm:text-base rounded-md focus:ring-2 focus:ring-[#1283e3] focus:border-[#1283e3] outline-none resize-none"
                />
              </div>

              <div>
                <label className="block text-[14px] sm:text-[15px] font-semibold text-gray-700 mb-2">Foto bukti setoran <span className="font-normal">(Selfi dengan AR / Bukti transaksi)</span>:</label>
                <button
                  onClick={() => document.getElementById("file-upload-setoran")?.click()}
                  className={`w-full flex items-center justify-center space-x-2 p-3 sm:p-4 border-2 border-dashed rounded-lg transition-colors cursor-pointer ${
                    attachedFile ? "border-teal-600" : "border-gray-300 hover:border-teal-600"
                  }`}
                >
                  <span className={`font-semibold text-sm sm:text-base ${attachedFile ? "text-teal-700" : "text-gray-600"}`}>
                    {attachedFile ? attachedFile.name : "Upload foto bukti"}
                  </span>
                </button>
                <input
                  id="file-upload-setoran"
                  type="file"
                  accept="image/*,.pdf,.doc,.docx"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      setAttachedFile(file);
                      setShowFileDeleteConfirm(false);
                    }
                  }}
                  className="hidden"
                />
              </div>

              <div className="flex space-x-3 pt-4">
                <button
                  onClick={resetForm}
                  className="flex-1 bg-red-500 text-white py-1.5 sm:py-3 text-sm sm:text-base rounded-lg font-semibold hover:bg-red-600 transition-colors cursor-pointer"
                >
                  Batal
                </button>
                <button
                  onClick={handleSetoranTunaiSubmit}
                  className="flex-1 bg-teal-600 text-white py-1.5 sm:py-3 text-sm sm:text-base rounded-lg font-semibold hover:bg-teal-700 transition-colors cursor-pointer"
                >
                  Simpan Setoran
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* File Delete Confirmation Modal */}
      <SaveCashProgressModal
        show={showSaveCashModal}
        status={saveCashStatus as any}
        jenis={saveCashJenis}
        error={saveCashError}
        onClose={() => setShowSaveCashModal(false)}
        onRetry={showSetoranTunaiModal ? handleSetoranTunaiSubmit : handleFormSubmit}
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
                      d="M8.257 3.099c.765-1.36 2.924-1.36 3.35 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z"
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
                  setShowSetoranTunaiModal(false);
                  setAmount("");
                  setNotes("");
                  setSetoranReceiverName("");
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
