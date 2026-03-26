"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter, useParams } from "next/navigation";
import { AlertTriangle, Loader2 } from "lucide-react";
import { useAuth } from "../../../../contexts/AuthContext";
import { useCashierState } from "../../../StateContext";
import TableStockOpname from "../../../components/Inventory/TableStockOpname";
import SaveDraftOpnameModal from "../../../components/Inventory/SaveDraftOpnameModal";
import SODraftResultModal from "../../../components/Inventory/SODraftResultModal";
import SaveOpnameProgressModal from "../../../components/Inventory/SaveOpnameProgressModal";

export default function DynamicLaporanPage() {
  // Hooks
  const params = useParams();
  const router = useRouter();
  const { user } = useAuth();
  const { setCurrentSection, setDisplayedSection, setActiveInventoryType, showSODraftResultModal, setShowSODraftResultModal, opnameResults, setOpnameResults, draftOpnameResults, setDraftOpnameResults } = useCashierState();

  // State
  const [loading, setLoading] = useState(true);
  const [categoryData, setCategoryData] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"harian" | "mingguan" | "category">("harian");
  const [scheduleDates, setScheduleDates] = useState<any[]>([]);
  const [toleranceSettings, setToleranceSettings] = useState<any[]>([]);
  const [scheduleMode, setScheduleMode] = useState<string>("");
  const [specialCategories, setSpecialCategories] = useState<any[]>([]);
  const [specialCategoriesLoading, setSpecialCategoriesLoading] = useState(false);
  const [itemCategories, setItemCategories] = useState<any[]>([]);
  const [itemCategoriesLoading, setItemCategoriesLoading] = useState(false);
  const [itemsData, setItemsData] = useState<any>(null);
  const [itemsLoading, setItemsLoading] = useState(false);
  const [tableData, setTableData] = useState<Record<string, any[]>>({});
  const [catatan, setCatatan] = useState<string>(""); // State untuk catatan
  const [isSavingDraft, setIsSavingDraft] = useState(false); // State untuk pencegahan spam klik
  const [selectedSpecialCategory, setSelectedSpecialCategory] = useState<string>(""); // State untuk kategori khusus

  // State untuk SaveDraftOpnameModal
  const [showSaveDraftModal, setShowSaveDraftModal] = useState(false);
  const [saveDraftStatus, setSaveDraftStatus] = useState<"loading" | "success" | "error">("loading");
  const [saveDraftError, setSaveDraftError] = useState<string>("");

  // State untuk SaveOpnameProgressModal
  const [showSaveProgressModal, setShowSaveProgressModal] = useState(false);
  const [saveProgressStatus, setSaveProgressStatus] = useState<"loading" | "success" | "error">("loading");
  const [saveProgressError, setSaveProgressError] = useState<string>("");
  const [isSavingReport, setIsSavingReport] = useState(false);
  const isSavingReportRef = useRef(false);

  // State untuk SO Results
  const [soResultsLoading, setSoResultsLoading] = useState(false);
  const [draftResultsLoading, setDraftResultsLoading] = useState(false);

  // State untuk placeholder peringatan dinamis
  const [warningPlaceholder, setWarningPlaceholder] = useState<string>("");
  const [warningType, setWarningType] = useState<"urgent" | "upcoming" | "completed">("upcoming");
  const [nextSODate, setNextSODate] = useState<string>("");
  const [currentSOPeriod, setCurrentSOPeriod] = useState<{ start: string; end: string; ids: string[] } | null>(null);
  const [hasReportToday, setHasReportToday] = useState(false);
  const [isSOTimeValid, setIsSOTimeValid] = useState(false);
  const [isCheckingStatus, setIsCheckingStatus] = useState(false);

  // State untuk mode edit draft
  const [isEditMode, setIsEditMode] = useState(false);
  const [editingDraft, setEditingDraft] = useState<any>(null);
  const [isCheckingDraftLimit, setIsCheckingDraftLimit] = useState(false);
  const [draftLimitReached, setDraftLimitReached] = useState(false);
  // Flag untuk mencegah race condition: useEffect localStorage tidak boleh menulis
  // ulang data setelah save draft berhasil (karena semua state di-reset async).
  const skipLocalStorageSaveRef = useRef(false);

  // Modals untuk konfirmasi simpan laporan
  const [showValidationModal, setShowValidationModal] = useState(false);
  const [showConfirm1Modal, setShowConfirm1Modal] = useState(false);
  const [showConfirm2Modal, setShowConfirm2Modal] = useState(false);

  // Load SO dates dan cek status saat component mount dan saat user/code berubah
  useEffect(() => {
    if (user && params?.code) {
      checkSOStatus();
    }
  }, [user, params?.code]);

  // Refresh status SO setiap 5 menit
  useEffect(() => {
    if (!user || !params?.code) return;

    const interval = setInterval(() => {
      checkSOStatus();
    }, 5 * 60 * 1000); // 5 menit

    return () => clearInterval(interval);
  }, [user, params?.code]);

  // Load saved data from localStorage on mount
  useEffect(() => {
    const savedData = localStorage.getItem(`stock-opname-${params?.code as string}`);
    if (savedData) {
      try {
        const parsed = JSON.parse(savedData);
        if (parsed.tableData) setTableData(parsed.tableData);
        if (parsed.catatan) setCatatan(parsed.catatan);
        if (parsed.selectedSpecialCategory) setSelectedSpecialCategory(parsed.selectedSpecialCategory);
        if (parsed.isEditMode) setIsEditMode(parsed.isEditMode);
        if (parsed.editingDraft) setEditingDraft(parsed.editingDraft);
      } catch (error) {
        console.error('Error loading saved data:', error);
      }
    }
  }, [params?.code]);

  // Fungsi untuk mengecek status SO dan generate placeholder
  const checkSOStatus = async (
    opts?: { silent?: boolean }
  ): Promise<
    | {
      hasReportedToday: boolean;
      isTodayValidSO: boolean;
    }
    | null
  > => {
    if (!user || !params?.code) return null;

    try {
      const apiCode = (params?.code as string).replace(/-/g, "_");
      const canonicalApiCode = apiCode === "peralatan" ? "peralatan_bulanan" : apiCode;

      // Tampilkan loading "Memeriksa" (skip untuk silent polling)
      if (!opts?.silent) {
        setIsCheckingStatus(true);
        setWarningPlaceholder('Memeriksa...');
        setWarningType('upcoming');
      }

      // 1. Fetch SO dates dari API
      const datesResponse = await fetch(`/api/stock-opname-date?code=${canonicalApiCode}`);
      const datesData = await datesResponse.json();

      if (!datesData.success) {
        console.error('Failed to fetch SO dates:', datesData.message);
        if (!opts?.silent) setIsCheckingStatus(false);
        return null;
      }

      // 2. Fetch SO results untuk cek apakah sudah laporan hari ini
      const resultsResponse = await fetch(
        apiCode === "peralatan"
          ? `/api/stock-opname?user_id=${user.id}&outlet_id=${user.outlet_id}`
          : `/api/stock-opname?user_id=${user.id}&outlet_id=${user.outlet_id}&so_category=${apiCode}`
      );
      const resultsData = await resultsResponse.json();

      if (!resultsData.success) {
        console.error('Failed to fetch SO results:', resultsData.message);
        if (!opts?.silent) setIsCheckingStatus(false);
        return null;
      }

      const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' }); // Format: YYYY-MM-DD in WIB timezone
      const soDates = datesData.data || [];

      // 3. Cari periode SO yang mencakup hari ini
      const currentPeriod = findCurrentSOPeriod(soDates, today);
      setCurrentSOPeriod(currentPeriod);

      // Debug: log data untuk troubleshooting
      console.log('🔍 SO Status Check Debug:', {
        today,
        currentPeriod,
        resultsDataCount: resultsData.data?.length || 0,
        apiCode,
        canonicalApiCode
      });

      // 4. Cek apakah sudah laporan dalam periode ini (mingguan/bulanan/harian)
      // Khusus peralatan bulanan: 1x per bulan, jadi cek berdasarkan bulan (WIB)
      const todayMonthKey = String(today).slice(0, 7); // YYYY-MM
      
      // Validasi: jika tidak ada data laporan sama sekali, hasReportedToday = false
      if (!resultsData.data || resultsData.data.length === 0) {
        console.log('✅ No reports found in database');
        setHasReportToday(false);
      } else {
        const hasReportedToday = resultsData.data?.some((result: any) => {
          // PENTING: Hanya hitung laporan yang sudah dikirim (status = 'success')
          // Laporan dengan status 'draft' tidak dihitung sebagai laporan yang sudah dilakukan
          if (result.status !== 'success') {
            console.log('⏭️ Skipping draft report:', result.id);
            return false;
          }

          if (apiCode === "peralatan") {
            const categoryCode = String(result?.category_code || "").toLowerCase();
            if (categoryCode !== "peralatan_bulanan" && categoryCode !== "peralatan") return false;
            const resultDate = new Date(result.opname_date).toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });
            const resultMonthKey = String(resultDate).slice(0, 7);
            const isMatch = resultMonthKey === todayMonthKey;
            console.log('📅 Peralatan check:', { resultDate, resultMonthKey, todayMonthKey, isMatch });
            return isMatch;
          }

          // Cek berdasarkan ID (paling akurat)
          if (currentPeriod && currentPeriod.ids.includes(result.stock_opname_date_id)) {
            console.log('✅ Match by ID:', result.stock_opname_date_id);
            return true;
          }

          // Fallback: cek berdasarkan range tanggal (jika ID tidak cocok/kosong)
          const resultDate = new Date(result.opname_date).toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });
          if (currentPeriod) {
            const isInRange = isDateInRange(resultDate, currentPeriod.start, currentPeriod.end);
            console.log('📅 Range check:', { resultDate, start: currentPeriod.start, end: currentPeriod.end, isInRange });
            return isInRange;
          }
          const isToday = resultDate === today;
          console.log('📅 Today check:', { resultDate, today, isToday });
          return isToday;
        }) || false;
        setHasReportToday(hasReportedToday);
        console.log('📊 Final hasReportedToday:', hasReportedToday);
      }

      // 5. Cek apakah hari ini dalam periode SO yang valid
      const isTodayValidSO = !!(
        currentPeriod && isDateInRange(today, currentPeriod.start, currentPeriod.end)
      );
      setIsSOTimeValid(isTodayValidSO);

      // Delay 300ms sebelum menampilkan hasil (skip untuk silent polling)
      if (!opts?.silent) {
        await new Promise((resolve) => setTimeout(resolve, 300));
      }

      // 6. Generate placeholder berdasarkan kondisi
      // Ambil nilai hasReportedToday dari state yang sudah di-set di atas
      const currentHasReportedToday = !resultsData.data || resultsData.data.length === 0 ? false : 
        resultsData.data.some((result: any) => {
          if (result.status !== 'success') return false;
          if (apiCode === "peralatan") {
            const categoryCode = String(result?.category_code || "").toLowerCase();
            if (categoryCode !== "peralatan_bulanan" && categoryCode !== "peralatan") return false;
            const resultDate = new Date(result.opname_date).toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });
            const resultMonthKey = String(resultDate).slice(0, 7);
            return resultMonthKey === todayMonthKey;
          }
          if (currentPeriod && currentPeriod.ids.includes(result.stock_opname_date_id)) {
            return true;
          }
          const resultDate = new Date(result.opname_date).toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });
          if (currentPeriod) {
            return isDateInRange(resultDate, currentPeriod.start, currentPeriod.end);
          }
          return resultDate === today;
        });

      console.log('🎯 Final condition check:', {
        currentPeriod: !!currentPeriod,
        isTodayValidSO,
        currentHasReportedToday,
        today
      });

      if (currentPeriod && isDateInRange(today, currentPeriod.start, currentPeriod.end)) {
        // Hari ini dalam periode SO
        if (currentHasReportedToday) {
          // Sudah laporan
          const nextPeriod = findNextSOPeriod(soDates, today);
          const nextDate = nextPeriod ? formatDateIndonesian(nextPeriod.start) : '';
          setWarningPlaceholder(`Anda sudah melakukan laporan Stock Opname untuk periode ini, Tunggu di laporan berikutnya pada tanggal ${nextDate}`);
          setWarningType('completed');
          setNextSODate(nextPeriod?.start || '');
        } else {
          // Belum laporan dan masih dalam periode
          const jenisSO = getJenisSOName(apiCode);
          setWarningPlaceholder(`Segera Laporan Stock Opname ${jenisSO}, sebelum waktu 23:59 WIB`);
          setWarningType('urgent');
          setNextSODate('');
        }
      } else {
        // Hari ini diluar periode SO
        const nextPeriod = findNextSOPeriod(soDates, today);
        if (nextPeriod) {
          const nextDate = formatDateIndonesian(nextPeriod.start);
          const jenisSO = getJenisSOName(apiCode);
          setWarningPlaceholder(`Untuk dapat melakukan Laporan ${jenisSO} harus di tanggal ${nextDate}`);
          setWarningType('upcoming');
          setNextSODate(nextPeriod.start);
        } else {
          setWarningPlaceholder('Tidak ada jadwal Stock Opname yang akan datang');
          setWarningType('upcoming');
          setNextSODate('');
        }
      }

      if (!opts?.silent) setIsCheckingStatus(false);

      return {
        hasReportedToday: currentHasReportedToday,
        isTodayValidSO,
      };

    } catch (error) {
      console.error('Error checking SO status:', error);
      if (!opts?.silent) {
        setWarningPlaceholder('Gagal memeriksa status Stock Opname');
        setWarningType('upcoming');
        setIsCheckingStatus(false);
      }
      return null;
    }
  };

  // Helper functions
  const findCurrentSOPeriod = (soDates: any[], today: string) => {
    // Cari tanggal yang cocok dengan hari ini atau tolerance yang mencakup hari ini
    for (const date of soDates) {
      if (!date.is_tolerance) {
        // Kumpulkan semua tanggal dalam satu periode (utama + tolerance)
        const toleranceDates = soDates.filter((d: any) => d.related_to === date.date);
        const allPeriodDates = [date, ...toleranceDates];

        // Cek apakah hari ini bagian dari periode ini
        if (allPeriodDates.some((d: any) => d.date === today)) {
          // Cari tanggal terkecil dan terbesar dalam periode ini
          // Gunakan format YYYY-MM-DD langsung untuk menghindari shift timezone
          const dateStrings = allPeriodDates.map(d => d.date).sort();
          const startDate = dateStrings[0];
          const endDate = dateStrings[dateStrings.length - 1];
          const ids = allPeriodDates.map(d => d.id);

          console.log('✅ Current SO period found:', { today, startDate, endDate, ids });

          return {
            start: startDate,
            end: endDate,
            ids: ids
          };
        }
      }
    }
    console.log('⚠️ No current SO period found for today:', today);
    return null;
  };

  const findNextSOPeriod = (soDates: any[], today: string) => {
    const futureDates = soDates
      .filter(d => !d.is_tolerance && new Date(d.date) > new Date(today))
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

    if (futureDates.length === 0) {
      console.log('⚠️ No future SO dates found after:', today);
      return null;
    }

    const nextMainDate = futureDates[0];
    const toleranceDates = soDates.filter(d => d.related_to === nextMainDate.date);

    const allDates = [nextMainDate.date, ...toleranceDates.map(t => t.date)].sort();
    const startDate = allDates[0];
    const endDate = allDates[allDates.length - 1];
    const ids = [nextMainDate.id, ...toleranceDates.map(t => t.id)];

    console.log('📅 Next SO period found:', { startDate, endDate });

    return {
      start: startDate,
      end: endDate,
      ids: ids
    };
  };

  const isDateInRange = (date: string, start: string, end: string) => {
    const check = new Date(date).getTime();
    const startDate = new Date(start).getTime();
    const endDate = new Date(end).getTime();
    return check >= startDate && check <= endDate;
  };

  const formatDateIndonesian = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('id-ID', {
      weekday: 'long',
      day: '2-digit',
      month: 'long',
      year: 'numeric'
    });
  };

  const formatTime = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const getJenisSOName = (apiCode: string) => {
    const themeConfig = inventoryThemeConfig[apiCode as keyof typeof inventoryThemeConfig];
    return themeConfig?.displayName || 'Stock Opname';
  };

  // Save data to localStorage whenever it changes
  // SKIP bila skipLocalStorageSaveRef aktif (saat proses reset setelah save draft)
  useEffect(() => {
    if (skipLocalStorageSaveRef.current) return;
    const dataToSave = {
      tableData,
      catatan,
      selectedSpecialCategory,
      isEditMode,
      editingDraft
    };
    localStorage.setItem(`stock-opname-${params?.code as string}`, JSON.stringify(dataToSave));
  }, [tableData, catatan, selectedSpecialCategory, isEditMode, editingDraft, params?.code]);

  // Check if there's any data to show navigation warning
  const hasUnsavedData = () => {
    // Check catatan
    if (catatan && catatan.trim() !== '') return true;

    // Check special category for besar_khusus
    const apiCode = (params?.code as string).replace(/-/g, "_");
    if (apiCode === "besar_khusus" && selectedSpecialCategory) return true;

    // Check table data
    for (const categoryId in tableData) {
      const categoryItems = tableData[categoryId] || [];
      for (const item of categoryItems) {
        if ((item.qty && item.qty.trim() !== '') ||
          (item.rusak && item.rusak.trim() !== '') ||
          (item.keterangan && item.keterangan.trim() !== '')) {
          return true;
        }
      }
    }

    return false;
  };

  // State untuk dynamic inventory types dari API
  const [inventoryTypes, setInventoryTypes] = useState<Array<{
    id: string;
    code: string;
    category: string;
    active?: boolean;
  }>>([]);

  // State untuk complaint data
  const [complaintData, setComplaintData] = useState<Array<{
    complaint_item_id: string;
    item_id: string;
    qty_problem: number;
    created_at?: string;
    updated_at?: string;
  }>>([]);

  // State untuk tracking existing first stock opname
  const [hasExistingFirstSO, setHasExistingFirstSO] = useState(false);

  // State untuk current user data
  const [currentUser, setCurrentUser] = useState<{
    id: string;
    full_name?: string;
    outlet_id?: string;
  } | null>(null);

  // Type untuk inventory (dinamis dari API)
  type InventoryType = string;

  // State untuk master stock opname categories yang difilter
  const [masterStockOpnameCategories, setMasterStockOpnameCategories] = useState<Array<{
    id: string;
    code: string;
    name: string;
    description?: string;
    default_frequency: string;
    is_active: boolean;
    category_master_stock_opname_id: string;
  }>>([]);

  // State untuk category master stock opname
  const [categoryMasterStockOpname, setCategoryMasterStockOpname] = useState<Array<{
    id: string;
    code: string;
    name: string;
    description?: string;
    archived: boolean;
  }>>([]);

  // State untuk matched category master
  const [matchedCategoryMaster, setMatchedCategoryMaster] = useState<any>(null);

  // Konfigurasi tema untuk setiap jenis stock opname (dinamis dengan default)
  const inventoryThemeConfig: Record<InventoryType, {
    color: string;
    icon: string;
    displayName: string;
    bgColor: string;
    borderColor: string;
    textColor: string;
  }> = {
    // Default themes untuk backward compatibility
    'bahan_baku_harian': {
      color: 'green',
      icon: '🌿',
      displayName: 'Laporan Bahan Baku Harian',
      bgColor: 'bg-green-50',
      borderColor: 'border-green-400',
      textColor: 'text-green-700'
    },
    'bahan_baku_mingguan': {
      color: 'blue',
      icon: '📦',
      displayName: 'Laporan Bahan Baku Mingguan',
      bgColor: 'bg-blue-50',
      borderColor: 'border-blue-400',
      textColor: 'text-blue-700'
    },
    'bahan_baku_bulanan': {
      color: 'emerald',
      icon: '📊',
      displayName: 'Laporan Bahan Baku Bulanan',
      bgColor: 'bg-emerald-50',
      borderColor: 'border-emerald-400',
      textColor: 'text-emerald-700'
    },
    'peralatan_mingguan': {
      color: 'sky',
      icon: '🔧',
      displayName: 'Laporan Peralatan Mingguan',
      bgColor: 'bg-sky-50',
      borderColor: 'border-sky-400',
      textColor: 'text-sky-700'
    },
    'peralatan_harian': {
      color: 'cyan',
      icon: '⚡',
      displayName: 'Laporan Peralatan Harian',
      bgColor: 'bg-cyan-50',
      borderColor: 'border-cyan-400',
      textColor: 'text-cyan-700'
    },
    'peralatan_bulanan': {
      color: 'blue',
      icon: '🧰',
      displayName: 'Laporan Peralatan Bulanan',
      bgColor: 'bg-blue-50',
      borderColor: 'border-blue-400',
      textColor: 'text-blue-700'
    },
    'besar_rutin': {
      color: 'indigo',
      icon: '🗓️',
      displayName: 'Laporan Besar Rutin',
      bgColor: 'bg-indigo-50',
      borderColor: 'border-indigo-400',
      textColor: 'text-indigo-700'
    },
    'besar_khusus': {
      color: 'pink',
      icon: '🔍',
      displayName: 'Laporan Besar Khusus',
      bgColor: 'bg-pink-50',
      borderColor: 'border-pink-400',
      textColor: 'text-pink-700'
    }
  };

  // Fetch user data dan current outlet
  const fetchUserData = async () => {
    try {
      const [outletRes, authRes] = await Promise.all([
        fetch('/api/outlet/current'),
        fetch('/api/auth/me')
      ]);

      const [outletData, authData] = await Promise.all([
        outletRes.json(),
        authRes.json()
      ]);

      // console.log('📦 API Data:', {
      //   outletData,
      //   authData
      // });

      // Handle different response structures
      if (authData.user && authData.user.id) {
        // Response structure: { user: { id, full_name, outlet_id, ... } }
        const userData = {
          id: authData.user.id,
          full_name: authData.user.full_name,
          outlet_id: outletData.success ? outletData.data.id : authData.user.outlet_id
        };
        setCurrentUser(userData);
        return userData;
      } else if (authData.success && authData.data) {
        // Response structure: { success: true, data: { id, full_name, ... } }
        const userData = {
          id: authData.data.id,
          full_name: authData.data.full_name,
          outlet_id: outletData.success ? outletData.data.id : null
        };
        setCurrentUser(userData);
        return userData;
      } else {
        console.error('❌ Auth API failed - unexpected structure:', authData);
      }
    } catch (error) {
      console.error('❌ Error fetching user data:', error);
    }
    return null;
  };

  // Cek existing first stock opname untuk user dan outlet tertentu
  const checkExistingFirstStockOpname = async (userId: string, outletId: string) => {
    try {
      // console.log('🔍 Checking existing first stock opname for user:', userId, 'outlet:', outletId);

      const response = await fetch(`/api/stock-opname?special_category_code=first_stock_opname&status=success&user_id=${userId}&outlet_id=${outletId}`);
      const result = await response.json();

      // console.log('📊 API Response:', {
      //   success: result.success,
      //   dataCount: result.data?.length || 0,
      //   data: result.data
      // });

      if (result.success && result.data) {
        const existingSO = result.data.find((so: {
          special_category_code: string;
          user_id: string;
          outlet_id: string;
        }) =>
          so.special_category_code === 'first_stock_opname' &&
          so.user_id === userId &&
          so.outlet_id === outletId
        );

        // console.log('🔍 Matching SO found:', existingSO ? {
        //   special_category_code: existingSO.special_category_code,
        //   user_id: existingSO.user_id,
        //   outlet_id: existingSO.outlet_id
        // } : 'None');

        // console.log('📊 Existing first SO check result:', existingSO ? 'Found' : 'Not found');
        setHasExistingFirstSO(!!existingSO);
        return !!existingSO;
      }
    } catch (error) {
      console.error('❌ Error checking existing first stock opname:', error);
    }
    return false;
  };

  const fetchCategoryMasterStockOpname = async () => {
    try {
      const response = await fetch('/api/category-master-stock-opname');
      const result = await response.json();

      if (result.success && result.data) {
        const categories = result.data.map((item: any) => ({
          id: item.id,
          code: item.code,
          name: item.name,
          description: item.description,
          archived: item.archived
        }));

        setCategoryMasterStockOpname(categories);

        // Cari code yang cocok dengan URL dinamis
        const urlCode = (params?.code as string).replace(/-/g, "_");

        const matchedCategory = categories.find((cat: any) =>
          cat.code.toLowerCase().includes(urlCode.toLowerCase()) ||
          urlCode.toLowerCase().includes(cat.code.toLowerCase())
        );

        if (matchedCategory) {
          setMatchedCategoryMaster(matchedCategory);

          // Fetch master stock opname categories yang difilter berdasarkan category master
          await fetchMasterStockOpnameCategories(matchedCategory.id);
        } else {
          setMatchedCategoryMaster(null);
        }

        return matchedCategory;
      } else {
        console.warn('❌ Failed to fetch category master stock opname:', result.message);
        return null;
      }
    } catch (error) {
      console.error('❌ Error fetching category master stock opname:', error);
      return null;
    }
  };

  // Fetch master stock opname categories yang difilter berdasarkan category master
  const fetchMasterStockOpnameCategories = async (categoryMasterId: string) => {
    try {
      // console.log('🔄 Fetching master stock opname categories for category master:', categoryMasterId);
      const response = await fetch('/api/stock-opname-category');
      const result = await response.json();

      if (result.success && result.data) {
        // Filter berdasarkan category_master_stock_opname_id dan is_active = true
        const filteredCategories = result.data
          .filter((item: any) => {
            const isActive = item.category_master_stock_opname_id === categoryMasterId && item.is_active === true;
            if (!isActive) return false;

            // Untuk kategori non-custom (harian, mingguan, bulanan),
            // kita TETAP tampilkan tab-nya (agar user bisa lihat pesan "Belum waktunya")
            // meskipun tidak ada jadwal aktif.

            return true;
          })
          .map((item: any) => ({
            id: item.id,
            code: item.code,
            name: item.name,
            description: item.description,
            default_frequency: item.default_frequency,
            is_active: item.is_active,
            category_master_stock_opname_id: item.category_master_stock_opname_id
          }));

        setMasterStockOpnameCategories(filteredCategories);

        // Set active tab berdasarkan frequency pertama jika ada
        if (filteredCategories.length > 0) {
          const firstCategory = filteredCategories[0];
          let tabValue: string = firstCategory.default_frequency;

          // Map frequency ke tab value
          if (tabValue === 'daily') tabValue = 'harian';
          else if (tabValue === 'weekly') tabValue = 'mingguan';
          else if (tabValue === 'monthly') tabValue = 'category';

          setActiveTab(tabValue as any);
        }

        return filteredCategories;
      } else {
        console.warn('❌ Failed to fetch master stock opname categories:', result.message);
        return [];
      }
    } catch (error) {
      console.error('❌ Error fetching master stock opname categories:', error);
      return [];
    }
  };

  // Fetch inventory types dari API
  const fetchInventoryTypes = async () => {
    try {
      const response = await fetch('/api/stock-opname-category');
      const result = await response.json();

      if (result.success && result.data) {
        const types = result.data.map((item: any) => ({
          id: item.id,
          code: item.code,
          category: item.category_name || 'Unknown',
          active: item.is_active
        }));

        setInventoryTypes(types);

        return types;
        // Update inventoryThemeConfig
        // Object.assign(inventoryThemeConfig, themeConfig);
      } else {
        console.warn('❌ Failed to fetch inventory types:', result.message);
        return [];
      }
    } catch (error) {
      console.error('❌ Error fetching inventory types:', error);
      return [];
    }
  };

  // Fetch complaint data dari API
  const fetchComplaintData = async () => {
    try {
      const response = await fetch('/api/inventory-complaint-system');
      const result = await response.json();

      if (result.success && result.data) {
        const complaints = result.data.map((item: any) => ({
          complaint_item_id: item.complaint_item_id,
          item_id: item.item_id,
          qty_problem: parseFloat(item.qty_problem) || 0
        }));

        setComplaintData(complaints);
        return complaints;
      } else {
        console.warn('❌ Failed to fetch complaint data:', result.message);
        return [];
      }
    } catch (error) {
      console.error('❌ Error fetching complaint data:', error);
      return [];
    }
  };

  // Helper function untuk mendapatkan UUID berdasarkan code
  const getSoCategoryId = (code: string): string => {

    // Validasi apakah inventoryTypes sudah terisi
    if (!inventoryTypes || inventoryTypes.length === 0) {
      console.error('❌ inventoryTypes is empty or not loaded yet');
      throw new Error('Data kategori stock opname belum dimuat. Silakan refresh halaman dan tunggu beberapa saat.');
    }

    const inventoryType = inventoryTypes.find(type => type.code === code);

    if (!inventoryType) {
      console.error(`❌ Inventory type dengan code "${code}" tidak ditemukan`);
      throw new Error(`Kategori stock opname dengan code "${code}" tidak ditemukan. Silakan refresh halaman.`);
    }

    if (!inventoryType.id) {
      throw new Error(`Kategori stock opname dengan code "${code}" tidak memiliki ID yang valid. Silakan refresh halaman.`);
    }
    return inventoryType.id;
  };

  // Fetch inventory types dan category master stock opname saat component mount
  useEffect(() => {
    fetchInventoryTypes();
    fetchCategoryMasterStockOpname();
    fetchComplaintData();
  }, []);

  interface InventoryRow {
    no: number;
    name: string;
    stn: string;
    qty: string;
    rusak: string;
    keterangan: string;
    itemId?: string;
    unitId?: string;
    complaintItemId?: string; // Add complaintItemId property
    minRusakFromComplaint?: number;
    complaintItemIds?: string[];
  }

  // Ambil code dari URL params
  const code = params?.code as string;
  const apiCode = code.replace(/-/g, "_");

  // Fetch SO Results dari API
  const fetchSOResults = async () => {
    if (!user || !apiCode) return;

    setSoResultsLoading(true);
    try {
      // Hitung tanggal 1 bulan yang lalu
      const oneMonthAgo = new Date();
      oneMonthAgo.setMonth(oneMonthAgo.getMonth() - 1);
      const fromDate = oneMonthAgo.toISOString().split('T')[0];

      const response = await fetch(`/api/stock-opname?so_category=${apiCode}&from_date=${fromDate}&status=success`);
      const result = await response.json();

      if (result.success && result.data) {
        // Map data untuk memenuhi kebutuhan modal
        const mappedResults = result.data.map((item: any) => ({
          ...item,
          opname_type: item.category_code || apiCode,
          report_number: item.report_number || `SO-${item.id?.slice(0, 8).toUpperCase()}`,
          opname_date: item.opname_date,
          periode: item.periode_date || '-',
          status: item.status,
          created_at: item.created_at,
          theme_config: inventoryThemeConfig[item.category_code as InventoryType] || inventoryThemeConfig[apiCode as InventoryType]
        }));

        setOpnameResults(mappedResults);
      } else {
        console.warn('Failed to fetch SO results:', result.message);
        setOpnameResults([]);
      }
    } catch (error) {
      console.error('Error fetching SO results:', error);
      setOpnameResults([]);
    } finally {
      setSoResultsLoading(false);
    }
  };

  // Fetch Draft Results dari API
  const fetchDraftResults = async () => {
    if (!user || !apiCode) return;

    setDraftResultsLoading(true);
    try {
      const response = await fetch(`/api/stock-opname?so_category=${apiCode}&status=draft`);
      const result = await response.json();

      if (result.success && result.data) {
        // Map data untuk memenuhi kebutuhan modal
        const mappedDrafts = result.data.map((item: any) => ({
          ...item,
          opname_type: item.category_code || apiCode,
          report_number: item.report_number || `DRAFT-${item.id?.slice(0, 8).toUpperCase()}`,
          opname_date: item.opname_date,
          periode: item.periode_date || '-',
          status: item.status,
          created_at: item.created_at,
          theme_config: inventoryThemeConfig[item.category_code as InventoryType] || inventoryThemeConfig[apiCode as InventoryType]
        }));

        // console.log(`📋 Fetched ${mappedDrafts.length} drafts for ${apiCode}`);
        setDraftOpnameResults(mappedDrafts);
      } else {
        console.warn('Failed to fetch draft results:', result.message);
        setDraftOpnameResults([]);
      }
    } catch (error) {
      console.error('Error fetching draft results:', error);
      setDraftOpnameResults([]);
    } finally {
      setDraftResultsLoading(false);
    }
  };

  // Load SO results saat component mount dan saat user/code berubah
  useEffect(() => {
    if (user && apiCode) {
      fetchSOResults();
      fetchDraftResults();
    }
  }, [user, apiCode]);

  // Reset mode edit saat pindah halaman (route change)
  useEffect(() => {
    const handleRouteChange = () => {
      setIsEditMode(false);
      setEditingDraft(null);
      // Update localStorage untuk reset mode edit
      const savedData = localStorage.getItem(`stock-opname-${params?.code as string}`);
      if (savedData) {
        try {
          const parsed = JSON.parse(savedData);
          parsed.isEditMode = false;
          parsed.editingDraft = null;
          localStorage.setItem(`stock-opname-${params?.code as string}`, JSON.stringify(parsed));
        } catch (error) {
          console.error('Error updating localStorage on route change:', error);
        }
      }
    };

    // Listen untuk popstate (browser back/forward)
    window.addEventListener('popstate', handleRouteChange);

    return () => {
      window.removeEventListener('popstate', handleRouteChange);
    };
  }, [params?.code]);

  // Check draft limit when not in edit mode
  useEffect(() => {
    if (!isEditMode && user && apiCode) {
      checkDraftLimit();
    }
  }, [isEditMode, user, apiCode]);

  // Handle when draft is deleted
  const handleDraftDeleted = () => {
    // Fetch draft results again to refresh the data
    fetchDraftResults();
    // Check draft limit again after deletion
    if (!isEditMode) {
      checkDraftLimit();
    }
  };

  // Check if there are unsaved changes
  const hasUnsavedChanges = () => {
    const savedData = localStorage.getItem(`stock-opname-${params?.code as string}`);
    if (!savedData) return false;

    try {
      const parsed = JSON.parse(savedData);

      // Check if any table data has values
      const hasTableChanges = Object.values(parsed.tableData || {}).some((categoryData: any) =>
        Array.isArray(categoryData) && categoryData.some((item: any) =>
          item.qty || item.rusak || item.keterangan
        )
      );

      // Check if catatan has content
      const hasCatatanChanges = parsed.catatan && parsed.catatan.trim() !== '';

      // Check if special category is selected
      const hasSpecialCategoryChanges = parsed.selectedSpecialCategory && parsed.selectedSpecialCategory.trim() !== '';

      return hasTableChanges || hasCatatanChanges || hasSpecialCategoryChanges;
    } catch (error) {
      console.error('Error checking unsaved changes:', error);
      return false;
    }
  };

  // Handle edit draft
  const handleEditDraft = async (draft: any) => {
    try {
      // Check if there are unsaved changes and show confirmation
      if (hasUnsavedChanges()) {
        const confirmReplace = window.confirm(
          'Apakah Anda yakin ingin menggantikan laporan yang sedang di edit saat ini dengan Laporan dari Draft?'
        );

        if (!confirmReplace) {
          // User cancelled, do nothing
          return;
        }

        // Clear current unsaved data
        localStorage.removeItem(`stock-opname-${params?.code as string}`);

        // Reset form state
        setCatatan("");
        setSelectedSpecialCategory("");

        // Reset table data
        const resetTableData: Record<string, any[]> = {};
        Object.keys(tableData).forEach(categoryId => {
          resetTableData[categoryId] = tableData[categoryId]?.map(item => ({
            ...item,
            qty: "",
            rusak: "",
            keterangan: ""
          })) || [];
        });
        setTableData(resetTableData);
      }

      // Fetch draft data with items using user_id filter to get specific draft
      const response = await fetch(`/api/stock-opname?status=draft&user_id=${draft.user_id}`);
      const result = await response.json();

      if (result.success && result.data && result.data.length > 0) {
        // Find the specific draft by id
        const draftData = result.data.find((item: any) => item.id === draft.id);

        if (!draftData) {
          alert('Data draft tidak ditemukan');
          return;
        }

        // Set edit mode and draft data
        setIsEditMode(true);
        setEditingDraft(draftData);

        // Close modal
        setShowSODraftResultModal(false);

        // Set form data from draft
        if (draftData.note) {
          setCatatan(draftData.note);
        }

        // Set special category for besar_khusus
        if (code.replace(/-/g, "_") === "besar_khusus" && draftData.special_category_id) {
          setSelectedSpecialCategory(draftData.special_category_id);
        }

        // Load draft items into table
        if (draftData.items && draftData.items.length > 0) {
          const updatedTableData: Record<string, any[]> = {};

          // Initialize with existing table structure
          Object.keys(tableData).forEach(categoryId => {
            updatedTableData[categoryId] = tableData[categoryId]?.map(item => ({
              ...item,
              qty: "",
              rusak: "",
              keterangan: ""
            })) || [];
          });

          // Map draft items to table by item_id
          draftData.items.forEach((draftItem: any) => {
            if (draftItem.item_id) {
              // Find matching item in table data
              Object.keys(updatedTableData).forEach(categoryId => {
                const categoryItems = updatedTableData[categoryId];
                const matchingItem = categoryItems.find(tableItem =>
                  tableItem.itemId === draftItem.item_id
                );

                if (matchingItem) {
                  // Cek apakah item ini ada di complaint data
                  const complaint = complaintData.find(c => c.item_id === draftItem.item_id);

                  if (complaint) {
                    // TIMING COMPARISON LOGIC
                    const draftTimestamp = draftItem.created_at || draftItem.updated_at;
                    const complaintTimestamp = complaint.created_at || complaint.updated_at;

                    // Skip timing comparison if timestamps are missing
                    if (!draftTimestamp || !complaintTimestamp) {
                      matchingItem.qty = draftItem.qty?.toString() || "";
                      matchingItem.rusak = draftItem.damaged?.toString() || "";
                      matchingItem.keterangan = draftItem.description || "";
                      return;
                    }

                    const draftCreatedAt = new Date(draftTimestamp);
                    const complaintCreatedAt = new Date(complaintTimestamp);


                    if (draftCreatedAt < complaintCreatedAt) {
                      // Draft lebih dulu dari complaint → Tambah default complaint

                      // Gunakan nilai dari draft untuk qty dan keterangan
                      matchingItem.qty = draftItem.qty?.toString() || "";
                      matchingItem.keterangan = draftItem.description || "";

                      // Tambahkan default complaint untuk rusak
                      matchingItem.rusak = String(complaint.qty_problem);
                      matchingItem.complaintItemId = complaint.complaint_item_id;

                      // Update keterangan jika kosong
                      if (!matchingItem.keterangan || matchingItem.keterangan.trim() === "") {
                        const complaintDate = new Date().toLocaleDateString('id-ID');
                        matchingItem.keterangan = `Rusak di sebabkan oleh Kiriman Stock terbaru pada tanggal ${complaintDate}`;
                      }
                    } else {
                      // Complaint lebih dulu dari draft → Tidak tambah default complaint

                      // Gunakan nilai dari draft saja tanpa complaint default
                      matchingItem.qty = draftItem.qty?.toString() || "";
                      matchingItem.rusak = draftItem.damaged?.toString() || "";
                      matchingItem.keterangan = draftItem.description || "";
                      matchingItem.complaintItemId = undefined; // Clear complaint reference
                    }
                  } else {
                    // Tidak ada complaint data → Gunakan nilai draft biasa
                    matchingItem.qty = draftItem.qty?.toString() || "";
                    matchingItem.rusak = draftItem.damaged?.toString() || "";
                    matchingItem.keterangan = draftItem.description || "";
                  }
                }
              });
            }
          });

          setTableData(updatedTableData);
        }
      } else {
        alert(`Gagal memuat data draft: ${result.message || 'Data tidak ditemukan'}`);
      }
    } catch (error) {
      console.error('Error loading draft for edit:', error);
      alert('Terjadi kesalahan saat memuat data draft');
    }
  };

  // Handler functions untuk table
  const handleCellChange = (categoryId: string, rowIndex: number, columnKey: string, value: any) => {
    setTableData(prev => ({
      ...prev,
      [categoryId]: prev[categoryId]?.map((row, index) => {
        if (index === rowIndex) {
          // Untuk kolom "rusak" pada complaint items - auto-correction real-time
          if (columnKey === 'rusak' && row.complaintItemId) {
            const complaint = complaintData.find(c => c.complaint_item_id === row.complaintItemId);
            if (complaint) {
              const minValue = complaint.qty_problem;

              // Auto-correction untuk input yang lebih kecil dari minimum
              if (value && value.trim() !== "") {
                const numValue = parseFloat(value);
                if (!isNaN(numValue) && numValue < minValue) {
                  return { ...row, [columnKey]: String(minValue) };
                }
              }

              // Allow empty value during editing (user-friendly)
              return { ...row, [columnKey]: value };
            }
          }

          return { ...row, [columnKey]: value };
        }
        return row;
      })
    }));
  };

  // Handler untuk onBlur event - auto-restore complaint minimum value
  const handleCellBlur = (categoryId: string, rowIndex: number, columnKey: string, value: any) => {
    // Khusus untuk kolom "rusak" pada complaint items
    if (columnKey === 'rusak') {
      setTableData(prev => ({
        ...prev,
        [categoryId]: prev[categoryId]?.map((row, index) => {
          if (index === rowIndex && row.complaintItemId) {
            const complaint = complaintData.find(c => c.complaint_item_id === row.complaintItemId);
            if (complaint) {
              const numValue = parseFloat(value) || 0;
              const minValue = complaint.qty_problem;

              // Auto-restore ke minimum jika kosong atau kurang dari minimum
              if (!value || value.trim() === "" || numValue < minValue) {
                return { ...row, [columnKey]: String(minValue) };
              }
            }
          }
          return row;
        })
      }));
    }
  };

  const handleRowAction = (categoryId: string, rowIndex: number, action: string) => {
    if (action === "reset") {
      if (isEditMode && editingDraft && editingDraft.items) {
        // Reset to draft data in edit mode
        const tableItem = tableData[categoryId]?.[rowIndex];
        if (tableItem && tableItem.itemId) {
          const draftItem = editingDraft.items.find((dItem: any) =>
            dItem.item_id === tableItem.itemId
          );

          if (draftItem) {
            setTableData(prev => ({
              ...prev,
              [categoryId]: prev[categoryId]?.map((row, index) =>
                index === rowIndex
                  ? {
                    ...row,
                    qty: draftItem.qty?.toString() || "",
                    rusak: draftItem.damaged?.toString() || "",
                    keterangan: draftItem.description || ""
                  }
                  : row
              )
            }));
          } else {
            // Reset to empty if no matching draft item
            setTableData(prev => ({
              ...prev,
              [categoryId]: prev[categoryId]?.map((row, index) =>
                index === rowIndex ? { ...row, qty: "", rusak: "", keterangan: "" } : row
              )
            }));
          }
        }
      } else {
        // Reset to empty in normal mode
        setTableData(prev => ({
          ...prev,
          [categoryId]: prev[categoryId]?.map((row, index) =>
            index === rowIndex ? { ...row, qty: "", rusak: "", keterangan: "" } : row
          )
        }));
      }
    }
  };

  // Handle cancel edit
  const handleCancelEdit = () => {
    if (isEditMode && hasUnsavedData()) {
      if (window.confirm("Apakah Anda yakin ingin membatalkan edit? Perubahan akan hilang.")) {
        resetToDefault();
      }
    } else if (hasUnsavedData()) {
      if (window.confirm("Apakah Anda yakin ingin membatalkan? Semua data akan direset.")) {
        resetToDefault();
      }
    } else {
      resetToDefault();
    }
  };

  // Reset to default state
  const resetToDefault = () => {
    setIsEditMode(false);
    setEditingDraft(null);
    setCatatan("");
    setSelectedSpecialCategory("");

    // Reset table data to empty
    const resetTableData: Record<string, any[]> = {};
    Object.keys(tableData).forEach(categoryId => {
      resetTableData[categoryId] = tableData[categoryId]?.map(item => ({
        ...item,
        qty: "",
        rusak: "",
        keterangan: ""
      })) || [];
    });
    setTableData(resetTableData);
  };

  // Modified handleCategoryReset for edit mode
  const handleCategoryReset = (categoryId: string) => {
    const categoryData = tableData[categoryId] || [];

    // Check if any row has data in qty, rusak, or keterangan (excluding complaint data)
    const hasData = categoryData.some((row: any) =>
      (row.qty && row.qty.trim() !== "") ||
      (row.keterangan && row.keterangan.trim() !== "" && !row.keterangan.includes("Rusak di sebabkan oleh Kiriman Stock terbaru"))
    );

    if (hasData) {
      // Show confirmation if there's data
      if (window.confirm("Apakah Anda yakin ingin mereset table ini? Data complaint akan tetap dipertahankan.")) {
        if (isEditMode && editingDraft && editingDraft.items) {
          // Reset to draft data in edit mode, but preserve complaint data
          const resetData = tableData[categoryId]?.map((item: any) => {
            const draftItem = editingDraft.items.find((dItem: any) =>
              dItem.item_id === item.itemId
            );

            // Cek apakah item ini ada di complaint data
            const complaint = complaintData.find(c => c.item_id === item.itemId);

            if (draftItem) {
              return {
                ...item,
                qty: draftItem.qty?.toString() || "",
                rusak: complaint ? String(complaint.qty_problem) : (draftItem.damaged?.toString() || ""),
                keterangan: complaint ? `Rusak di sebabkan oleh Kiriman Stock terbaru pada tanggal ${new Date().toLocaleDateString('id-ID')}` : (draftItem.description || ""),
                complaintItemId: complaint?.complaint_item_id
              };
            } else {
              return {
                ...item,
                qty: "",
                rusak: complaint ? String(complaint.qty_problem) : "",
                keterangan: complaint ? `Rusak di sebabkan oleh Kiriman Stock terbaru pada tanggal ${new Date().toLocaleDateString('id-ID')}` : "",
                complaintItemId: complaint?.complaint_item_id
              };
            }
          }) || [];

          setTableData(prev => ({
            ...prev,
            [categoryId]: resetData
          }));
        } else {
          // Reset to empty in normal mode, but preserve complaint data
          setTableData(prev => ({
            ...prev,
            [categoryId]: prev[categoryId]?.map((row: any) => {
              // Cek apakah item ini ada di complaint data
              const complaint = complaintData.find(c => c.item_id === row.itemId);

              return {
                ...row,
                qty: "",
                rusak: complaint ? String(complaint.qty_problem) : "",
                keterangan: complaint ? `Rusak di sebabkan oleh Kiriman Stock terbaru pada tanggal ${new Date().toLocaleDateString('id-ID')}` : "",
                complaintItemId: complaint?.complaint_item_id
              };
            })
          }));
        }
      }
    } else {
      // Reset directly if no data, but preserve complaint data
      if (isEditMode && editingDraft && editingDraft.items) {
        // Reset to draft data in edit mode, but preserve complaint data
        const resetData = tableData[categoryId]?.map((item: any) => {
          const draftItem = editingDraft.items.find((dItem: any) =>
            dItem.item_id === item.itemId
          );

          // Cek apakah item ini ada di complaint data
          const complaint = complaintData.find(c => c.item_id === item.itemId);

          if (draftItem) {
            return {
              ...item,
              qty: draftItem.qty?.toString() || "",
              rusak: complaint ? String(complaint.qty_problem) : (draftItem.damaged?.toString() || ""),
              keterangan: complaint ? `Rusak di sebabkan oleh Kiriman Stock terbaru pada tanggal ${new Date().toLocaleDateString('id-ID')}` : (draftItem.description || ""),
              complaintItemId: complaint?.complaint_item_id
            };
          } else {
            return {
              ...item,
              qty: "",
              rusak: complaint ? String(complaint.qty_problem) : "",
              keterangan: complaint ? `Rusak di sebabkan oleh Kiriman Stock terbaru pada tanggal ${new Date().toLocaleDateString('id-ID')}` : "",
              complaintItemId: complaint?.complaint_item_id
            };
          }
        }) || [];

        setTableData(prev => ({
          ...prev,
          [categoryId]: resetData
        }));
      } else {
        // Reset to empty in normal mode, but preserve complaint data
        setTableData(prev => ({
          ...prev,
          [categoryId]: prev[categoryId]?.map((row: any) => {
            // Cek apakah item ini ada di complaint data
            const complaint = complaintData.find(c => c.item_id === row.itemId);

            return {
              ...row,
              qty: "",
              rusak: complaint ? String(complaint.qty_problem) : "",
              keterangan: complaint ? `Rusak di sebabkan oleh Kiriman Stock terbaru pada tanggal ${new Date().toLocaleDateString('id-ID')}` : "",
              complaintItemId: complaint?.complaint_item_id
            };
          })
        }));
      }
    }
  };

  // Helper function to get SO data for table header
  const getSOData = () => {
    if (!scheduleDates || scheduleDates.length === 0) {
      return {
        date: formatDateIndonesian(new Date().toISOString().split('T')[0]), // Default to today
        type: inventoryThemeConfig[code.replace(/-/g, "_") as InventoryType]?.displayName || "Stock Opname"
      };
    }

    // Get current time
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    today.setHours(0, 0, 0, 0);

    // Filter dates that are not in the past (using 'date' field)
    const futureDates = scheduleDates.filter(dateObj => {
      if (!dateObj || !dateObj.date) return false;
      const scheduleDate = new Date(dateObj.date);
      scheduleDate.setHours(0, 0, 0, 0);
      return scheduleDate.getTime() >= today.getTime();
    });

    // Find the closest date
    let closestDate = null;
    if (futureDates.length > 0) {
      // Sort future dates to find the closest one
      futureDates.sort((a, b) => {
        const dateA = new Date(a.date);
        const dateB = new Date(b.date);
        return dateA.getTime() - dateB.getTime();
      });
      closestDate = futureDates[0];
    } else {
      // If no future dates, use the latest date from all dates
      const sortedDates = [...scheduleDates].sort((a, b) => {
        const dateA = new Date(a.date);
        const dateB = new Date(b.date);
        return dateB.getTime() - dateA.getTime(); // Sort descending (latest first)
      });
      closestDate = sortedDates[0];
    }

    // Format date as Indonesian format
    let formattedDate: string;
    if (closestDate && closestDate.date) {
      const dateObj = new Date(closestDate.date);
      formattedDate = formatDateIndonesian(closestDate.date);
    } else {
      formattedDate = formatDateIndonesian(new Date().toISOString().split('T')[0]); // Default to today
    }

    // Get inventory type display name
    const apiCode = code.replace(/-/g, "_");
    const displayName = inventoryThemeConfig[apiCode as InventoryType]?.displayName || "Stock Opname";

    return {
      date: formattedDate,
      type: displayName
    };
  };

  // Check draft limit for current user and SO type
  const checkDraftLimit = async () => {
    if (!user || !apiCode) return false;

    setIsCheckingDraftLimit(true);
    try {
      // Add small delay to ensure database operations are completed
      await new Promise(resolve => setTimeout(resolve, 500));

      // Get current outlet and user info
      const [outletResponse, userResponse] = await Promise.all([
        fetch('/api/outlet/current'),
        fetch('/api/auth/me')
      ]);

      if (!outletResponse.ok || !userResponse.ok) {
        console.error('Failed to fetch user/outlet info');
        return false;
      }

      const outletData = await outletResponse.json();
      const userData = await userResponse.json();

      // Check existing drafts for this SO type, outlet, and user
      const draftResponse = await fetch(
        `/api/stock-opname?so_category=${apiCode}&status=draft&outlet_id=${outletData.data.id}&user_id=${userData.user.id}`
      );

      if (!draftResponse.ok) {
        console.error('Failed to check draft limit');
        return false;
      }

      const draftResult = await draftResponse.json();
      const currentDraftCount = draftResult.data?.length || 0;

      // Check if limit reached (max 3 drafts)
      const limitReached = currentDraftCount >= 3;
      setDraftLimitReached(limitReached);

      return limitReached;
    } catch (error) {
      console.error('Error checking draft limit:', error);
      return false;
    } finally {
      setIsCheckingDraftLimit(false);
    }
  };

  // Function untuk generate SO report number
  const generateSOReportNumber = async (soType: string, status: string): Promise<string> => {
    try {
      // Get current outlet info
      const outletResponse = await fetch('/api/outlet/current');
      const outletData = await outletResponse.json();

      if (!outletData.success || !outletData.data) {
        throw new Error('Failed to get outlet information');
      }

      const response = await fetch('/api/stock-opname/generate-report-number', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          soType: soType,
          outletId: outletData.data.id,
          status: status,
          reportDate: new Date().toISOString().split('T')[0] // Format YYYY-MM-DD
        })
      });

      const result = await response.json();

      if (result.success) {
        return result.reportNumber;
      } else {
        throw new Error(result.error || 'Failed to generate report number');
      }
    } catch (error) {
      console.error('Error generating SO report number:', error);
      throw error;
    }
  };

  // Handler untuk menyimpan draft
  const handleSaveDraft = async () => {
    // console.log('📊 Current state:', {
    //   isSavingDraft,
    //   isEditMode,
    //   inventoryTypes: inventoryTypes?.length || 0,
    //   apiCode,
    //   selectedSpecialCategory,
    //   tableDataKeys: Object.keys(tableData),
    //   hasData: Object.keys(tableData).some(catId => 
    //     tableData[catId]?.some((item: any) => 
    //       (item.qty && item.qty.trim() !== '') || 
    //       (item.rusak && item.rusak.trim() !== '') || 
    //       (item.keterangan && item.keterangan.trim() !== '')
    //     )
    //   )
    // });

    if (isSavingDraft) {
      return; // Pencegahan spam klik
    }

    // Validasi apakah inventoryTypes sudah terisi
    if (!inventoryTypes || inventoryTypes.length === 0) {
      alert('Data kategori stock opname belum dimuat. Silakan tunggu beberapa saat dan coba lagi.');
      return;
    }

    // Check if we're in default mode and need to check draft limit
    if (!isEditMode) {
      const limitReached = await checkDraftLimit();
      if (limitReached) {
        return; // Don't proceed if limit reached
      }
    }

    setIsSavingDraft(true);
    setShowSaveDraftModal(true);
    setSaveDraftStatus("loading");
    setSaveDraftError("");

    try {
      // Dapatkan tanggal terdekat dari scheduleDates
      let closestDateId = null;
      const getJakartaDateKey = () =>
        new Date().toLocaleDateString("en-CA", {
          timeZone: "Asia/Jakarta",
        });

      let opnameDate = getJakartaDateKey(); // Default ke hari ini (WIB)

      if (scheduleDates && scheduleDates.length > 0) {
        const now = new Date();
        const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        today.setHours(0, 0, 0, 0);

        // Filter dates that are not in the past
        const futureDates = scheduleDates.filter(dateObj => {
          if (!dateObj || !dateObj.date) return false;
          const scheduleDate = new Date(dateObj.date);
          scheduleDate.setHours(0, 0, 0, 0);
          return scheduleDate.getTime() >= today.getTime();
        });

        if (futureDates.length > 0) {
          // Sort future dates to find the closest one
          futureDates.sort((a, b) => {
            const dateA = new Date(a.date);
            const dateB = new Date(b.date);
            return dateA.getTime() - dateB.getTime();
          });
          closestDateId = futureDates[0].id;
          opnameDate = futureDates[0].date;
        } else {
          // If no future dates, use the latest date
          const sortedDates = [...scheduleDates].sort((a, b) => {
            const dateA = new Date(a.date);
            const dateB = new Date(b.date);
            return dateB.getTime() - dateA.getTime();
          });

          closestDateId = sortedDates[0].id;
          opnameDate = sortedDates[0].date;
        }
      }

      if (!closestDateId) {
        setSaveDraftStatus("error");
        setSaveDraftError(
          "Jadwal Stock Opname belum dimuat / tidak ditemukan. Silakan tunggu beberapa saat lalu coba lagi."
        );
        return;
      }

      // Kumpulkan semua item dari semua category
      const allItems: any[] = [];
      Object.keys(tableData).forEach(categoryId => {
        const categoryItems = tableData[categoryId] || [];
        categoryItems.forEach((item: any) => {
          // Hanya tambahkan item yang memiliki data
          if ((item.qty && item.qty.trim() !== '') ||
            (item.rusak && item.rusak.trim() !== '') ||
            (item.keterangan && item.keterangan.trim() !== '')) {
            allItems.push({
              item_id: item.itemId || null,
              unit_id: item.unitId || null,
              qty: item.qty || 0,
              damaged: item.rusak || 0,
              description: item.keterangan || ''
            });
          }
        });
      });

      if (allItems.length === 0) {
        setSaveDraftStatus("error");
        setSaveDraftError("Tidak ada data untuk disimpan. Mohon isi minimal satu item.");
        setIsSavingDraft(false);
        return;
      }


      if (apiCode === "besar_khusus" && !selectedSpecialCategory) {
        setSaveDraftStatus("error");
        setSaveDraftError("Mohon pilih Keterangan Stock Opname terlebih dahulu.");
        setIsSavingDraft(false);
        return;
      }

      // Dapatkan so_category dari code atau dari draft yang sedang diedit
      let soCategory;
      try {
        if (isEditMode && editingDraft && editingDraft.so_category) {
          // Gun UUID dari draft yang sedang diedit
          soCategory = editingDraft.so_category;
        } else {
          // Untuk draft baru, dapatkan UUID berdasarkan code
          soCategory = getSoCategoryId(code.replace(/-/g, "_"));
        }
      } catch (error) {
        setSaveDraftStatus("error");
        setSaveDraftError(error instanceof Error ? error.message : "Kategori stock opname tidak ditemukan");
        setIsSavingDraft(false);
        return;
      }

      let response;
      let result;

      if (isEditMode && editingDraft) {
        // Update existing draft
        const payload = {
          stock_opname_date_id: closestDateId,
          so_category: soCategory,
          note: catatan || '',
          items: allItems,
          special_category_id: apiCode === "besar_khusus" ? selectedSpecialCategory || null : null,
          opname_date: opnameDate,
          status: 'draft'
        };

        response = await fetch(`/api/stock-opname?id=${editingDraft.id}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(payload),
        });

        result = await response.json();

        if (result.success) {

          // Tutup modal setelah success
          setTimeout(() => {
            setShowSaveDraftModal(false);
          }, 1500); // Tutup setelah 1.5 detik

          // Blokir useEffect localStorage sementara agar tidak menulis ulang
          // data saat state di-reset secara async di bawah ini.
          skipLocalStorageSaveRef.current = true;

          // Hapus localStorage DULU sebelum state di-reset
          localStorage.removeItem(`stock-opname-${params?.code as string}`);

          // Clear edit mode after successful update
          setIsEditMode(false);
          setEditingDraft(null);

          // Reset all input fields after successful save
          setCatatan("");
          setSelectedSpecialCategory("");

          // Reset table data for all categories
          const resetTableData: Record<string, any[]> = {};
          Object.keys(tableData).forEach(categoryId => {
            resetTableData[categoryId] = tableData[categoryId]?.map(item => ({
              ...item,
              qty: "",
              rusak: "",
              keterangan: ""
            })) || [];
          });
          setTableData(resetTableData);

          // Buka kembali flag setelah satu frame render agar
          // perubahan data yang sudah di-reset tidak disimpan ke localStorage.
          setTimeout(() => {
            localStorage.removeItem(`stock-opname-${params?.code as string}`);
            skipLocalStorageSaveRef.current = false;
          }, 100);

          // Fetch draft results again to refresh the data
          fetchDraftResults();

          setSaveDraftStatus("success");
        } else {
          setSaveDraftStatus("error");
          setSaveDraftError(result.message || "Gagal memperbarui draft.");
          console.error('❌ Failed to update draft:', result);
        }
      } else {
        // Create new draft
        // Generate report number untuk draft
        let reportNumber = '';
        try {
          reportNumber = await generateSOReportNumber(apiCode, 'draft');
        } catch (error) {
          console.error('Failed to generate report number:', error);
          setSaveDraftStatus("error");
          setSaveDraftError("Gagal generate nomor laporan. Silakan coba lagi.");
          setIsSavingDraft(false);
          return;
        }

        const payload = {
          stock_opname_date_id: closestDateId,
          so_category: soCategory,
          note: catatan || '',
          items: allItems,
          special_category_id: apiCode === "besar_khusus" ? selectedSpecialCategory || null : null,
          opname_date: opnameDate,
          status: 'draft',
          report_number: reportNumber
        };

        response = await fetch('/api/stock-opname', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(payload),
        });

        result = await response.json();

        if (result.success) {
          // Blokir useEffect localStorage sementara agar tidak menulis ulang
          // data saat state di-reset secara async di bawah ini.
          skipLocalStorageSaveRef.current = true;

          // Hapus localStorage DULU sebelum state di-reset
          localStorage.removeItem(`stock-opname-${params?.code as string}`);

          // Reset all input fields after successful save
          setCatatan("");
          setSelectedSpecialCategory("");

          // Reset table data for all categories
          const resetTableData: Record<string, any[]> = {};
          Object.keys(tableData).forEach(categoryId => {
            resetTableData[categoryId] = tableData[categoryId]?.map(item => ({
              ...item,
              qty: "",
              rusak: "",
              keterangan: ""
            })) || [];
          });
          setTableData(resetTableData);

          // Buka kembali flag setelah satu frame render, lalu hapus ulang localStorage
          // untuk memastikan data reset yang kosong tidak ikut tersimpan.
          setTimeout(() => {
            localStorage.removeItem(`stock-opname-${params?.code as string}`);
            skipLocalStorageSaveRef.current = false;
          }, 100);

          // Fetch draft results again to refresh the data
          fetchDraftResults();

          // Check draft limit again after creating new draft
          checkDraftLimit();

          // Tutup modal setelah success
          setTimeout(() => {
            setShowSaveDraftModal(false);
          }, 1500); // Tutup setelah 1.5 detik

          setSaveDraftStatus("success");

        } else {
          setSaveDraftStatus("error");
          setSaveDraftError(result.message || "Gagal menyimpan draft.");
          console.error('❌ Failed to save draft:', result);
        }
      }
    } catch (error) {
      console.error('❌ Error saving draft:', error);
      setSaveDraftStatus("error");
      setSaveDraftError("Terjadi kesalahan saat menyimpan draft. Silakan coba lagi.");
    } finally {
      setIsSavingDraft(false);
    }
  };

  // Handler untuk update complaint item status
  const updateComplaintStatus = async () => {
    try {
      // Kumpulkan semua complaint_item_id dari items yang memiliki complaint
      const complaintItemIds: string[] = [];
      Object.keys(tableData).forEach(categoryId => {
        const categoryItems = tableData[categoryId] || [];
        categoryItems.forEach((item: any) => {
          if (item.complaintItemId) {
            complaintItemIds.push(item.complaintItemId);
          }
        });
      });

      if (complaintItemIds.length === 0) {
        return;
      }

      const response = await fetch('/api/inventory-complaint-system', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          complaint_item_ids: complaintItemIds,
          report_status: 'dilaporkan'
        }),
      });

      const result = await response.json();

      if (result.success) {
        // Fetch ulang complaint data setelah berhasil update
        await fetchComplaintData();
      } else {
        console.error('❌ Failed to update complaint status:', result);
      }
    } catch (error) {
      console.error('❌ Error updating complaint status:', error);
    }
  };

  // Handler untuk menyimpan laporan (POST untuk baru, PUT untuk update draft)
  const handleSaveReport = async () => {
    if (isSavingReportRef.current) return; // Pencegahan spam klik (sync lock)
    if (isSavingReport) return; // Pencegahan spam klik (state)

    // Validasi apakah inventoryTypes sudah terisi
    if (!inventoryTypes || inventoryTypes.length === 0) {
      alert('Data kategori stock opname belum dimuat. Silakan tunggu beberapa saat dan coba lagi.');
      return;
    }

    // Validasi kelengkapan semua kolom Qty dan Rusak
    let hasEmptyRow = false;
    Object.keys(tableData).forEach(categoryId => {
      const categoryItems = tableData[categoryId] || [];
      categoryItems.forEach((item: any) => {
        if (item.qty === undefined || item.qty === null || item.qty.toString().trim() === '' ||
          item.rusak === undefined || item.rusak === null || item.rusak.toString().trim() === '') {
          hasEmptyRow = true;
        }
      });
    });

    if (hasEmptyRow) {
      setShowValidationModal(true);
      return;
    }

    setShowConfirm1Modal(true);
  };

  const executeSaveReport = async () => {
    isSavingReportRef.current = true;

    setIsSavingReport(true);
    setShowSaveProgressModal(true);
    setSaveProgressStatus("loading");
    setSaveProgressError("");

    try {
      // Validasi data
      if (!selectedSpecialCategory && apiCode === "besar_khusus") {
        setSaveProgressStatus("error");
        setSaveProgressError("Mohon pilih Keterangan Stock Opname terlebih dahulu.");
        return;
      }

      // Kumpulkan semua item dari semua category
      const allItems: any[] = [];
      Object.keys(tableData).forEach(categoryId => {
        const categoryItems = tableData[categoryId] || [];
        categoryItems.forEach((item: any) => {
          // Hanya tambahkan item yang memiliki data
          if ((item.qty && item.qty.trim() !== '') ||
            (item.rusak && item.rusak.trim() !== '') ||
            (item.keterangan && item.keterangan.trim() !== '')) {
            allItems.push({
              item_id: item.itemId || null,
              unit_id: item.unitId || null,
              qty: item.qty || 0,
              damaged: item.rusak || 0,
              description: item.keterangan || ''
            });
          }
        });
      });

      if (allItems.length === 0) {
        setSaveProgressStatus("error");
        setSaveProgressError("Tidak ada data untuk disimpan. Mohon isi minimal satu item.");
        return;
      }

      const getJakartaDateKey = () =>
        new Date().toLocaleDateString("en-CA", {
          timeZone: "Asia/Jakarta",
        });

      // Dapatkan tanggal terdekat dari scheduleDates
      let closestDateId = null;
      let opnameDate = getJakartaDateKey(); // Default ke hari ini (WIB)

      if (scheduleDates && scheduleDates.length > 0) {
        const now = new Date();
        const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        today.setHours(0, 0, 0, 0);

        // Filter dates that are not in the past
        const futureDates = scheduleDates.filter(dateObj => {
          if (!dateObj || !dateObj.date) return false;
          const scheduleDate = new Date(dateObj.date);
          scheduleDate.setHours(0, 0, 0, 0);
          return scheduleDate.getTime() >= today.getTime();
        });

        if (futureDates.length > 0) {
          // Sort future dates to find the closest one
          futureDates.sort((a, b) => {
            const dateA = new Date(a.date);
            const dateB = new Date(b.date);
            return dateA.getTime() - dateB.getTime();
          });
          closestDateId = futureDates[0].id;
          opnameDate = futureDates[0].date;
        } else {
          // If no future dates, use the latest date
          const sortedDates = [...scheduleDates].sort((a, b) => {
            const dateA = new Date(a.date);
            const dateB = new Date(b.date);
            return dateB.getTime() - dateA.getTime();
          });
          closestDateId = sortedDates[0].id;
          opnameDate = sortedDates[0].date;
        }
      }

      // Dapatkan so_category dari code atau dari draft yang sedang diedit
      let soCategory;
      try {
        if (isEditMode && editingDraft && editingDraft.so_category) {
          // Gun UUID dari draft yang sedang diedit
          soCategory = editingDraft.so_category;
        } else {
          // Untuk laporan baru, dapatkan UUID berdasarkan code
          soCategory = getSoCategoryId(code.replace(/-/g, "_"));
        }
      } catch (error) {
        setSaveProgressStatus("error");
        setSaveProgressError(error instanceof Error ? error.message : "Kategori stock opname tidak ditemukan");
        setIsSavingReport(false);
        return;
      }

      let response;
      let result;

      if (isEditMode && editingDraft) {
        // Update existing draft to success
        // Generate report number untuk success
        let reportNumber = '';
        try {
          reportNumber = await generateSOReportNumber(apiCode, 'success');
        } catch (error) {
          console.error('Failed to generate report number:', error);
          setSaveProgressStatus("error");
          setSaveProgressError("Gagal generate nomor laporan. Silakan coba lagi.");
          setIsSavingReport(false);
          return;
        }

        const payload = {
          stock_opname_date_id: closestDateId,
          so_category: soCategory,
          note: catatan || '',
          items: allItems,
          special_category_id: apiCode === "besar_khusus" ? selectedSpecialCategory || null : null,
          opname_date: opnameDate,
          status: 'success', // Ubah status dari draft ke success
          report_number: reportNumber
        };

        response = await fetch(`/api/stock-opname?id=${editingDraft.id}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(payload),
        });

        result = await response.json();

        if (result.success) {
          // Clear edit mode after successful update
          setIsEditMode(false);
          setEditingDraft(null);

          // Clear saved data after successful save
          localStorage.removeItem(`stock-opname-${params?.code as string}`);

          // Reset all input fields after successful save
          setCatatan("");
          setSelectedSpecialCategory("");

          // Reset table data for all categories
          const resetTableData: Record<string, any[]> = {};
          Object.keys(tableData).forEach(categoryId => {
            resetTableData[categoryId] = tableData[categoryId]?.map(item => ({
              ...item,
              qty: "",
              rusak: "",
              keterangan: ""
            })) || [];
          });
          setTableData(resetTableData);

          // Fetch draft results again to refresh the data
          fetchDraftResults();

          // Fetch SO results to get updated data
          fetchSOResults();

          // Refresh SO status untuk update tombol dan placeholder
          checkSOStatus();

          // Update complaint item status dari 'menunggu_laporan' menjadi 'dilaporkan'
          await updateComplaintStatus();

          setSaveProgressStatus("success");
        } else {
          setSaveProgressStatus("error");
          setSaveProgressError(result.message || "Gagal memperbarui laporan.");
          console.error('❌ Failed to update draft to success:', result);
        }
      } else {
        // Create new success report
        // Generate report number untuk success
        let reportNumber = '';
        try {
          reportNumber = await generateSOReportNumber(apiCode, 'success');
        } catch (error) {
          console.error('Failed to generate report number:', error);
          setSaveProgressStatus("error");
          setSaveProgressError("Gagal generate nomor laporan. Silakan coba lagi.");
          setIsSavingReport(false);
          return;
        }

        const payload = {
          stock_opname_date_id: closestDateId,
          so_category: soCategory,
          note: catatan || '',
          items: allItems,
          special_category_id: apiCode === "besar_khusus" ? selectedSpecialCategory || null : null,
          opname_date: opnameDate,
          status: 'success', // Langsung status success
          report_number: reportNumber
        };

        response = await fetch('/api/stock-opname', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(payload),
        });

        result = await response.json();

        if (result.success) {
          // Clear saved data after successful save
          localStorage.removeItem(`stock-opname-${params?.code as string}`);

          // Reset all input fields after successful save
          setCatatan("");
          setSelectedSpecialCategory("");

          // Reset table data for all categories
          const resetTableData: Record<string, any[]> = {};
          Object.keys(tableData).forEach(categoryId => {
            resetTableData[categoryId] = tableData[categoryId]?.map(item => ({
              ...item,
              qty: "",
              rusak: "",
              keterangan: ""
            })) || [];
          });
          setTableData(resetTableData);

          // Fetch SO results to get updated data
          fetchSOResults();

          // Refresh SO status untuk update tombol dan placeholder
          checkSOStatus();

          // Update complaint item status dari 'menunggu_laporan' menjadi 'dilaporkan'
          await updateComplaintStatus();

          // Refresh existing first SO check jika special category adalah first_stock_opname
          if (apiCode === "besar_khusus" && selectedSpecialCategory) {
            // Cek apakah yang disimpan adalah first_stock_opname
            const specialCategoryResponse = await fetch("/api/stock-khusus-category");
            const specialCategoryData = await specialCategoryResponse.json();
            if (specialCategoryData.success && specialCategoryData.data) {
              const savedCategory = specialCategoryData.data.find((cat: any) => cat.id === selectedSpecialCategory);
              if (savedCategory && savedCategory.code === 'first_stock_opname') {
                if (currentUser) {
                  await checkExistingFirstStockOpname(currentUser.id, currentUser.outlet_id || '');
                }
              }
            }
          }

          setSaveProgressStatus("success");
        } else {
          setSaveProgressStatus("error");
          setSaveProgressError(result.message || "Gagal menyimpan laporan.");
          console.error('❌ Failed to save report:', result);
        }
      }

    } catch (error) {
      console.error('❌ Error saving report:', error);
      setSaveProgressStatus("error");
      setSaveProgressError("Terjadi kesalahan saat menyimpan laporan. Silakan coba lagi.");
    } finally {
      setIsSavingReport(false);
      isSavingReportRef.current = false;
    }
  };

  // Table columns configuration
  const getTableColumns = () => [
    { key: "no", header: "No.", width: "w-20", type: "readonly" as const, textAlign: "center" as const },
    { key: "name", header: "Nama Barang", width: "w-80", type: "readonly" as const },
    { key: "stn", header: "Stn", width: "w-24", type: "readonly" as const, textAlign: "center" as const },
    { key: "qty", header: "Qty", width: "w-40", type: "number" as const, placeholder: "0" },
    { key: "konversi_kg", header: "Konversi (Kg)", width: "w-32", type: "readonly" as const, textAlign: "center" as const },
    { key: "rusak", header: "Rusak", width: "w-40", type: "number" as const, placeholder: "0" },
    { key: "keterangan", header: "Keterangan", width: "w-96", type: "text" as const, placeholder: "Keterangan..." }
  ];

  // Skeleton table component for loading and error states
  const SkeletonTable = ({ rows = 5, categoryTitle = "Loading..." }: { rows?: number; categoryTitle?: string }) => {
    const skeletonData = Array.from({ length: rows }, (_, index) => ({
      no: index + 1,
      name: "",
      stn: "",
      konversi_kg: "",
      qty: "",
      rusak: "",
      keterangan: "",
      actions: ""
    }));

    return (
      <div className="border rounded-lg p-4 bg-gray-50">
        <div className="h-6 bg-gray-300 rounded w-48 mb-4 animate-pulse"></div>
        <div className="overflow-x-auto">
          <TableStockOpname
            config={{
              columns: [
                { key: "no", header: "No.", width: "w-20", type: "readonly" as const, textAlign: "center" as const },
                { key: "name", header: "Nama Barang", width: "w-80", type: "readonly" as const },
                { key: "stn", header: "Stn", width: "w-24", type: "readonly" as const, textAlign: "center" as const },
                { key: "qty", header: "Qty", width: "w-40", type: "readonly" as const, textAlign: "center" as const },
                { key: "konversi_kg", header: "Konversi (Kg)", width: "w-32", type: "readonly" as const, textAlign: "center" as const },
                { key: "rusak", header: "Rusak", width: "w-40", type: "readonly" as const, textAlign: "center" as const },
                { key: "keterangan", header: "Keterangan", width: "w-96", type: "readonly" as const },
                {
                  key: "actions",
                  header: "Aksi",
                  width: "w-20",
                  type: "readonly" as const,
                  textAlign: "center" as const
                }
              ],
              data: skeletonData,
              soData: getSOData(),
              theme: {
                headerBg: inventoryThemeConfig[code.replace(/-/g, "_") as InventoryType]?.bgColor || "bg-gray-100",
                headerText: inventoryThemeConfig[code.replace(/-/g, "_") as InventoryType]?.textColor || "text-gray-700",
                bodyBg: "bg-white",
                bodyText: "text-gray-700",
                border: inventoryThemeConfig[code.replace(/-/g, "_") as InventoryType]?.borderColor || "border-gray-300",
                hover: "hover:bg-gray-50"
              },
              loading: false,
              emptyMessage: "Tidak ada item untuk category ini"
            }}
            onCellChange={() => { }} // Disabled during skeleton
            onBlur={() => { }} // Disabled during skeleton
            onRowAction={() => { }} // Disabled during skeleton
            complaintData={complaintData}
          />
        </div>
      </div>
    );
  };

  // Check inventory type for skeleton configuration
  const isSmallInventory = ["bahan_baku_harian", "bahan_baku_mingguan", "peralatan"].includes(code.replace(/-/g, "_"));
  const isBigInventory = ["besar_rutin", "besar_khusus"].includes(code.replace(/-/g, "_"));

  // Check if this is bahan baku page and set tab accordingly
  useEffect(() => {
    if (code === "bahan-baku-harian") {
      setActiveTab("harian");
    } else if (code === "bahan-baku-mingguan") {
      setActiveTab("mingguan");
    } else {
      // Reset to default for other pages
      setActiveTab("harian");
    }
  }, [code]);

  // Handle tab change with URL navigation
  const handleTabChange = (tab: "harian" | "mingguan") => {
    if (tab === "mingguan") {
      router.push("/cashier/inventory/laporan/bahan-baku-mingguan");
    } else {
      router.push("/cashier/inventory/laporan/bahan-baku-harian");
    }
  };

  // Computed value untuk filtered special categories
  const filteredSpecialCategories = specialCategories.filter(cat => {
    // Hide 'first_stock_opname' jika sudah ada existing SO untuk user+outlet ini
    if (cat.code === 'first_stock_opname' && hasExistingFirstSO) {
      return false;
    }
    return true;
  });

  // Fetch special categories untuk besar_khusus
  useEffect(() => {
    if (code.replace(/-/g, "_") === "besar_khusus") {
      const fetchSpecialCategories = async () => {
        setSpecialCategoriesLoading(true);
        try {
          // Fetch user data terlebih dahulu
          const userData = await fetchUserData();

          if (userData) {
            // Cek existing first stock opname
            await checkExistingFirstStockOpname(userData.id, userData.outlet_id || '');
          } else {
            console.warn('⚠️ No user data available');
          }

          const response = await fetch("/api/stock-khusus-category");
          const json = await response.json();
          if (response.ok && json.success) {
            setSpecialCategories(json.data || []);
          } else {
            console.warn("Failed to fetch special categories:", json.message);
            setSpecialCategories([]);
          }
        } catch (err) {
          console.error("Error fetching special categories:", err);
          setSpecialCategories([]);
        } finally {
          setSpecialCategoriesLoading(false);
        }
      };

      fetchSpecialCategories();
    } else {
      // console.warn('🚫 Not besar_khusus, skipping special categories fetch. Code:', code.replace(/-/g, "_"));
    }
  }, [code]);

  // Fetch item categories dan items data
  useEffect(() => {
    if (!code) return;

    const apiCode = code.replace(/-/g, "_");

    const fetchItemCategories = async () => {
      setItemCategoriesLoading(true);
      try {
        const response = await fetch(`/api/category-list-tem-so?code=${apiCode}`);
        const json = await response.json();

        if (response.ok && json.success && json.hasRequiredItems) {
          setItemCategories(json.data || []);

          // Setelah dapat categories, fetch items data
          if (json.data && json.data.length > 0) {
            const categoryIds = json.data.map((cat: any) => cat.id).join(',');
            await fetchItemsData(apiCode, categoryIds);
          } else {
            setItemsData(null);
          }
        } else {
          console.warn("No required items found for this SO type");
          setItemCategories([]);
          setItemsData(null);
        }
      } catch (err) {
        console.error("Error fetching item categories:", err);
        setItemCategories([]);
        setItemsData(null);
      } finally {
        setItemCategoriesLoading(false);
      }
    };

    const fetchItemsData = async (soCode: string, categoryIds: string) => {
      setItemsLoading(true);
      try {
        const response = await fetch(`/api/list-item-so?code=${soCode}&category_ids=${categoryIds}`);
        const json = await response.json();

        // Initialize table data dari items response, tapi pertahankan data yang sudah ada
        const apiCode = code.replace(/-/g, "_");
        if (json.success && json.jenis_so && json.jenis_so[apiCode]) {
          const initialTableData: Record<string, any[]> = {};

          Object.entries(json.jenis_so[apiCode]).forEach(([categoryId, items]) => {
            // Cek apakah sudah ada data di localStorage untuk categoryId ini
            const savedData = localStorage.getItem(`stock-opname-${params?.code as string}`);
            let existingData: any[] = [];

            if (savedData) {
              try {
                const parsed = JSON.parse(savedData);
                existingData = parsed.tableData?.[categoryId] || [];
              } catch (error) {
                console.error('Error parsing saved data:', error);
              }
            }

            // Jika sudah ada data, merge data yang ada dengan data baru dari API
            if (existingData.length > 0) {
              // Merge existing data with new API data to preserve user inputs
              initialTableData[categoryId] = (items as any[]).map((item, index) => {
                const existingItem = existingData[index];

                // Cek apakah item ini ada di complaint data
                const complaint = complaintData.find(c => c.item_id === item.id);

                // Auto-fill complaint data jika kolom rusak/keterangan kosong
                let rusakValue = existingItem?.rusak || "";
                let keteranganValue = existingItem?.keterangan || "";

                if (complaint && (!rusakValue || rusakValue.trim() === "")) {
                  // Auto-fill kolom Rusak dengan qty_problem dari complaint
                  rusakValue = String(complaint.qty_problem);

                  // Auto-fill kolom Keterangan dengan template pesan jika kosong
                  if (!keteranganValue || keteranganValue.trim() === "") {
                    const complaintDate = new Date().toLocaleDateString('id-ID');
                    keteranganValue = `Rusak di sebabkan oleh Kiriman Stock terbaru pada tanggal ${complaintDate}`;
                  }
                }

                return {
                  no: index + 1,
                  name: item.name,
                  stn: item.unit_name,
                  qty: existingItem?.qty || "",
                  rusak: rusakValue,
                  keterangan: keteranganValue,
                  itemId: item.id,
                  unitId: item.unit_id,
                  complaintItemId: complaint?.complaint_item_id,
                };
              });
            } else {
              // Buat data baru jika belum ada
              initialTableData[categoryId] = (items as any[]).map((item, index) => {
                // Cek apakah item ini ada di complaint data
                const complaint = complaintData.find(c => c.item_id === item.id);

                let rusakValue = "";
                let keteranganValue = "";

                if (complaint) {
                  // Auto-fill kolom Rusak dengan qty_problem dari complaint
                  rusakValue = String(complaint.qty_problem);

                  // Auto-fill kolom Keterangan dengan template pesan
                  const complaintDate = new Date().toLocaleDateString('id-ID');
                  keteranganValue = `Rusak di sebabkan oleh Kiriman Stock terbaru pada tanggal ${complaintDate}`;
                }

                return {
                  no: index + 1,
                  name: item.name,
                  stn: item.unit_name,
                  qty: "",
                  rusak: rusakValue,
                  keterangan: keteranganValue,
                  itemId: item.id,
                  unitId: item.unit_id,
                  complaintItemId: complaint?.complaint_item_id,
                };
              });
            }
          });

          setTableData(initialTableData);
          setItemsData(json);
        } else {
          console.warn("Failed to fetch items data:", json.message);
          setItemsData(null);
        }
      } catch (err) {
        console.error("Error fetching items data:", err);
        setItemsData(null);
      } finally {
        setItemsLoading(false);
      }
    };

    fetchItemCategories();
  }, [code, complaintData]);

  useEffect(() => {
    if (!code) {
      setError("Code tidak ditemukan");
      setLoading(false);
      return;
    }

    const fetchCategoryData = async () => {
      try {
        // Kembalikan dash ke underscore untuk mencari di API
        const apiCode = code.replace(/-/g, "_");

        // Single fetch untuk kedua API
        const [categoryRes, scheduleRes] = await Promise.all([
          fetch("/api/stock-opname-category"),
          fetch(`/api/stock-opname-date?code=${apiCode}`)
        ]);

        const [categoryJson, scheduleJson] = await Promise.all([
          categoryRes.json(),
          scheduleRes.json()
        ]);

        // Process category data
        if (categoryRes.ok && categoryJson.success && Array.isArray(categoryJson.data)) {
          const category = categoryJson.data.find((cat: any) => cat.code === apiCode);

          if (category) {
            setCategoryData(category);

            // Set current section untuk inventory page
            const section = `laporan.${apiCode}`;
            setCurrentSection(section);
            setDisplayedSection(category.name);
            setActiveInventoryType(apiCode as any);

            // Process schedule data
            if (scheduleRes.ok && scheduleJson.success) {
              setScheduleDates(scheduleJson.data || []);
              setScheduleMode(scheduleJson.mode || "");
            } else {
              console.warn("Failed to fetch schedule dates:", scheduleJson.message);
              setScheduleDates([]);
              setScheduleMode("");
            }
          } else {
            setError(`Kategori dengan code ${apiCode} tidak ditemukan`);
          }
        } else {
          setError("Gagal mengambil data kategori");
        }
      } catch (err) {
        console.error("Error fetching category data:", err);
        setError("Terjadi kesalahan saat mengambil data");
      } finally {
        setLoading(false);
      }
    };

    fetchCategoryData();
  }, [code, setCurrentSection, setDisplayedSection, setActiveInventoryType]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Memuat data kategori...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="text-red-500 text-6xl mb-4">⚠️</div>
          <h1 className="text-2xl font-bold text-gray-800 mb-2">Error</h1>
          <p className="text-gray-600 mb-4">{error}</p>
          <button
            onClick={() => window.location.reload()}
            className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700 transition-colors"
          >
            Refresh Halaman
          </button>
        </div>
      </div>
    );
  }

  return (
    <main className="flex-1 flex flex-col lg:ml-0">
      {/* Placeholder Peringatan Dinamis */}
      {warningPlaceholder && (() => {
        const apiCode = (params?.code as string).replace(/-/g, "_");
        return (
          <div className={`w-full px-6 pt-6 pb-4 border-b-2 ${warningType === 'urgent'
            ? `${inventoryThemeConfig[apiCode as keyof typeof inventoryThemeConfig]?.bgColor || 'bg-red-50'} ${inventoryThemeConfig[apiCode as keyof typeof inventoryThemeConfig]?.borderColor || 'border-red-400'} ${inventoryThemeConfig[apiCode as keyof typeof inventoryThemeConfig]?.textColor || 'text-red-700'}`
            : warningType === 'completed'
              ? `${inventoryThemeConfig[apiCode as keyof typeof inventoryThemeConfig]?.bgColor || 'bg-green-50'} ${inventoryThemeConfig[apiCode as keyof typeof inventoryThemeConfig]?.borderColor || 'border-green-400'} ${inventoryThemeConfig[apiCode as keyof typeof inventoryThemeConfig]?.textColor || 'text-green-700'}`
              : `${inventoryThemeConfig[apiCode as keyof typeof inventoryThemeConfig]?.bgColor || 'bg-blue-50'} ${inventoryThemeConfig[apiCode as keyof typeof inventoryThemeConfig]?.borderColor || 'border-blue-400'} ${inventoryThemeConfig[apiCode as keyof typeof inventoryThemeConfig]?.textColor || 'text-blue-700'}`
            }`}>
            <div className="flex items-center space-x-3">
              <span className="text-xl sm:text-2xl">
                {warningType === 'urgent'
                  ? '⚠️'
                  : warningType === 'completed'
                    ? '✅'
                    : '📅'
                }
              </span>
              <div className="flex-1">
                <p className="font-semibold text-xs sm:text-sm">
                  {warningPlaceholder}
                </p>
                {currentSOPeriod && warningType === 'urgent' && (
                  <p className="text-xs mt-1">
                    Periode: {formatDateIndonesian(currentSOPeriod.start)} 00:00 - {formatDateIndonesian(currentSOPeriod.end)} 23:59 WIB
                  </p>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {/* Tabs - Dynamic based on master stock opname categories */}
      {masterStockOpnameCategories.length > 1 && (
        <div className="w-full bg-white border-b">
          <div className="px-4 pt-4 sm:px-6">
            <div className="flex space-x-1">
              {masterStockOpnameCategories.map((category) => {
                let tabName = '';
                let tabValue = '';

                // Map frequency ke tab name dan value
                switch (category.default_frequency) {
                  case 'daily':
                    tabName = 'Harian';
                    tabValue = 'harian';
                    break;
                  case 'weekly':
                    tabName = 'Mingguan';
                    tabValue = 'mingguan';
                    break;
                  case 'monthly':
                    tabName = 'Bulanan';
                    tabValue = 'Bulanan';
                    break;
                  default:
                    tabName = category.name;
                    tabValue = category.default_frequency;
                }

                // Check if this tab is active based on current URL
                const currentUrlCode = (params?.code as string).replace(/-/g, "_");
                const isActive = category.code === currentUrlCode;

                return (
                  <button
                    key={category.code}
                    onClick={() => {
                      if (category.code === currentUrlCode) return;

                      // Navigate to the specific stock opname category page
                      router.push(`/cashier/inventory/laporan/${category.code.replace(/_/g, "-")}`);
                    }}
                    className={`pt-4 pb-2 px-1 border-b-2 font-semibold text-sm sm:text-md ${isActive
                      ? "border-blue-500 text-blue-600"
                      : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
                      } cursor-pointer`}
                  >
                    {tabName}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Content */}
      <div className="w-full">
        <div className="bg-white p-6">
          <div className="flex flex-col">
            <div className="flex items-center space-x-4">
              <div className="flex items-center space-x-3">
                <span className="text-md sm:text-lg">
                  {inventoryThemeConfig[code.replace(/-/g, "_") as InventoryType]?.icon || "📋"}
                </span>
                <div>
                  <h2 className={`text-md sm:text-lg font-bold ${inventoryThemeConfig[code.replace(/-/g, "_") as InventoryType]?.textColor || "text-gray-700"}`}>
                    {inventoryThemeConfig[code.replace(/-/g, "_") as InventoryType]?.displayName || "Laporan Stock Opname"}
                  </h2>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Form Laporan Kondisional */}
      <div className="w-full h-full">
        <div className="bg-white p-6 w-full h-full">
          <div>
            {/* Cek apakah form laporan harus ditampilkan */}
            {(() => {
              // Jika sedang checking status, tampilkan loading
              if (isCheckingStatus) {
                return (
                  <div className="flex items-center justify-center min-h-full">
                    <div className="flex flex-col items-center">
                      <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mb-4"></div>
                      <p className="text-gray-600 font-semibold text-sm sm:text-base">Memeriksa status laporan...</p>
                    </div>
                  </div>
                );
              }

              // Jika hari ini tidak dalam periode SO yang valid
              if (!isSOTimeValid) {
                // Cari tanggal SO berikutnya
                const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });
                const nextPeriod = findNextSOPeriod(scheduleDates, today);
                const nextDate = nextPeriod ? formatDateIndonesian(nextPeriod.start) : '';

                return (
                  <div className="flex items-center justify-center min-h-full">
                    <div className="flex flex-col items-center">
                      <div className="text-4xl sm:text-6xl mb-4">📅</div>
                      <h3 className="text-lg sm:text-xl font-semibold text-gray-700 mb-2">Hari ini belum waktunya laporan</h3>
                      {nextDate ? (
                        <p className="text-gray-600 text-center text-sm sm:text-base">
                          Tunggu hingga tanggal {nextDate}
                        </p>
                      ) : (
                        <p className="text-gray-600 text-center text-sm sm:text-base italic">
                          (Tidak ada jadwal laporan mendatang)
                        </p>
                      )}
                    </div>
                  </div>
                );
              }

              // Jika hari ini sudah ada laporan
              if (hasReportToday) {
                // Cari tanggal SO berikutnya
                const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });
                const nextPeriod = findNextSOPeriod(scheduleDates, today);
                const nextDate = nextPeriod ? formatDateIndonesian(nextPeriod.start) : '';

                return (
                  <div className="flex flex-col items-center justify-center min-h-full">
                    <div className="text-4xl sm:text-6xl mb-4">✅</div>
                    <h3 className="text-lg sm:text-xl font-semibold text-green-700 mb-2">Outlet Anda sudah melakukan laporan</h3>
                    <p className="text-gray-600 text-center text-sm sm:text-base">
                      Tunggu hingga tanggal {nextDate}
                    </p>
                  </div>
                );
              }

              // Jika semua kondisi terpenuhi, tampilkan form laporan
              return (
                <>
                  {/* Garis Pemisah */}
                  <hr className="my-2 sm:my-4 border-gray-300" />

                  {/* Form Periode untuk Stock Opname Besar */}
                  <div className="mb-4 mt-6 flex flex-wrap items-center gap-1 sm:gap-3">
                    <label className="text-sm sm:text-base font-semibold text-gray-800">
                      Periode Tanggal:
                    </label>

                    {/* Dynamic Date Display from API */}
                    {(() => {
                      let displayText = "";
                      let activeDate: string | null = null;

                      if (loading) {
                        displayText = "Memuat tanggal...";
                      } else if (!scheduleDates || scheduleDates.length === 0) {
                        displayText = "Tidak ada jadwal";
                      } else {
                        // Get current time
                        const now = new Date();
                        const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
                        today.setHours(0, 0, 0, 0);

                        // Filter dates that are not in the past (using 'date' field)
                        const futureDates = scheduleDates.filter(dateObj => {
                          if (!dateObj || !dateObj.date) return false;
                          const scheduleDate = new Date(dateObj.date);
                          scheduleDate.setHours(0, 0, 0, 0);
                          return scheduleDate.getTime() >= today.getTime();
                        });

                        // Find the closest date
                        let closestDate = null;
                        if (futureDates.length > 0) {
                          // Sort future dates to find the closest one
                          futureDates.sort((a, b) => {
                            const dateA = new Date(a.date);
                            const dateB = new Date(b.date);
                            return dateA.getTime() - dateB.getTime();
                          });
                          closestDate = futureDates[0];
                        } else {
                          // If no future dates, use the latest date from all dates
                          const sortedDates = [...scheduleDates].sort((a, b) => {
                            const dateA = new Date(a.date);
                            const dateB = new Date(b.date);
                            return dateB.getTime() - dateA.getTime(); // Sort descending (latest first)
                          });
                          closestDate = sortedDates[0];
                        }

                        if (closestDate && closestDate.date) {
                          activeDate = closestDate.date;
                          const d = new Date(activeDate as string);
                          if (!isNaN(d.getTime())) {
                            const day = d.getDate();
                            displayText = String(day).padStart(2, "0");
                          } else {
                            displayText = activeDate || "Invalid date";
                          }
                        } else {
                          // Fallback: use today's date if no valid dates found
                          const todayDay = now.getDate();
                          displayText = String(todayDay).padStart(2, "0");
                        }
                      }

                      return (
                        <div className="inline-flex px-3 py-1 sm:py-1.5 border text-gray-600 font-semibold text-sm sm:text-base rounded bg-gray-50">
                          {displayText}
                        </div>
                      );
                    })()}

                    {/* Dynamic Month and Year Display */}
                    {(() => {
                      const now = new Date();
                      const monthNames = [
                        "Januari",
                        "Februari",
                        "Maret",
                        "April",
                        "Mei",
                        "Juni",
                        "Juli",
                        "Agustus",
                        "September",
                        "Oktober",
                        "November",
                        "Desember",
                      ];
                      const monthLabel = monthNames[now.getMonth()];
                      const yearLabel = now.getFullYear();

                      return (
                        <>
                          <div className="px-3 py-1 sm:py-1.5 border text-gray-600 font-semibold text-sm sm:text-base rounded bg-gray-50 min-w-[110px] text-center">
                            {monthLabel}
                          </div>
                          <div className="px-3 py-1 sm:py-1.5 border text-gray-600 font-semibold text-sm sm:text-base rounded w-24 text-center bg-gray-50">
                            {yearLabel}
                          </div>
                        </>
                      );
                    })()}
                  </div>

                  {/* Keterangan Stock Opname untuk Besar Khusus */}
                  {code.replace(/-/g, "_") === "besar_khusus" && (
                    <>
                      {/* Garis Pemisah antara tabel */}
                      <hr className="my-2 sm:my-4 md:my-6 border-gray-300" />

                      <div className="mb-4">
                        <label className="block text-sm sm:text-base font-semibold mb-2 text-red-700">
                          Keterangan Stock Opname:
                        </label>
                        {specialCategoriesLoading ? (
                          <div className="w-full px-3 py-1 sm:py-2 border-2 text-sm sm:text-base border-red-300 rounded text-gray-700 focus:outline-none focus:ring-2 focus:ring-red-500">
                            <p className="text-sm text-gray-500">Memuat...</p>
                          </div>
                        ) : (
                          <select
                            className="w-full px-3 py-1 sm:py-2 border-2 text-sm sm:text-base border-red-300 rounded text-gray-700 focus:outline-none focus:ring-2 focus:ring-red-500 cursor-pointer"
                            value={selectedSpecialCategory}
                            onChange={(e) => setSelectedSpecialCategory(e.target.value)}
                          >
                            <option value="">Pilih Keterangan</option>
                            {filteredSpecialCategories.map((cat) => (
                              <option key={cat.id} value={cat.id}>
                                {cat.name}
                              </option>
                            ))}
                          </select>
                        )}
                      </div>
                    </>
                  )}

                  {/* Garis Pemisah */}
                  <hr className="my-2 sm:my-4 border-gray-300" />

                  {/* Dynamic Tables per Category */}
                  {itemCategoriesLoading || itemsLoading ? (
                    <div className="space-y-8">
                      {isSmallInventory ? (
                        // Small inventory: 1 table with 5 rows
                        <SkeletonTable rows={5} categoryTitle="Loading..." />
                      ) : (
                        // Big inventory: 2 tables with 5 rows each
                        <>
                          <SkeletonTable rows={5} categoryTitle="Loading Category 1..." />
                          <SkeletonTable rows={5} categoryTitle="Loading Category 2..." />
                        </>
                      )}
                    </div>
                  ) : itemCategories.length === 0 ? (
                    <div className="text-center py-8">
                      <p className="text-gray-500">Tidak ada item untuk jenis stock opname ini</p>
                    </div>
                  ) : (
                    <div className="space-y-8">
                      {itemCategories.map((category) => (
                        <div key={category.id} className="border rounded-lg p-4 bg-gray-50">
                          <h3 className={`text-md sm:text-lg font-semibold mb-4 ${inventoryThemeConfig[code.replace(/-/g, "_") as InventoryType]?.textColor || "text-gray-800"}`}>
                            {category.name}
                          </h3>

                          {/* Garis Pemisah */}
                          <hr className="my-2 sm:my-4 border-gray-300" />

                          {/* Tombol reset per category */}
                          <div className="mb-4 flex justify-end font-semibold">
                            <button
                              onClick={() => handleCategoryReset(category.id)}
                              className="flex items-center gap-2 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors text-xs sm:text-sm cursor-pointer"
                            >
                              <svg
                                className="w-4 h-4"
                                fill="none"
                                stroke="currentColor"
                                viewBox="0 0 24 24"
                              >
                                <path
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  strokeWidth={2}
                                  d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                                />
                              </svg>
                              Reset Table
                            </button>
                          </div>

                          {/* Garis Pemisah */}
                          <hr className="my-2 sm:my-4 border-gray-300" />

                          <div className="overflow-x-auto">
                            <TableStockOpname
                              config={{
                                columns: [
                                  ...getTableColumns(),
                                  {
                                    key: "actions",
                                    header: "Aksi",
                                    width: "w-20",
                                    type: "readonly" as const
                                  }
                                ],
                                data: (tableData[category.id] || []).map((row: any) => ({
                                  ...row,
                                  konversi_kg: ['gram', 'gr', 'g'].includes(row.stn?.toLowerCase()) && row.qty ? String(parseFloat(row.qty) / 1000) : '-'
                                })),
                                soData: getSOData(),
                                theme: {
                                  headerBg: inventoryThemeConfig[code.replace(/-/g, "_") as InventoryType]?.bgColor || "bg-gray-100",
                                  headerText: inventoryThemeConfig[code.replace(/-/g, "_") as InventoryType]?.textColor || "text-gray-700",
                                  bodyBg: "bg-white",
                                  bodyText: "text-gray-700",
                                  border: inventoryThemeConfig[code.replace(/-/g, "_") as InventoryType]?.borderColor || "border-gray-300",
                                  hover: "hover:bg-gray-50"
                                },
                                loading: false,
                                emptyMessage: "Tidak ada item untuk category ini"
                              }}
                              onCellChange={(rowIndex, columnKey, value) =>
                                handleCellChange(category.id, rowIndex, columnKey, value)
                              }
                              onBlur={(rowIndex, columnKey, value) =>
                                handleCellBlur(category.id, rowIndex, columnKey, value)
                              }
                              onRowAction={(rowIndex, action) =>
                                handleRowAction(category.id, rowIndex, action)
                              }
                              complaintData={complaintData}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Garis Pemisah */}
                  <hr className="my-2 sm:my-4 border-gray-300" />

                  {/* Catatan */}
                  <div className="mt-2 sm:mt-6">
                    <label
                      className={`block text-sm sm:text-base font-semibold mb-2 sm:mb-4 ${inventoryThemeConfig[code.replace(/-/g, "_") as InventoryType]?.textColor || "text-gray-700"
                        }`}
                    >
                      Catatan:
                    </label>
                    <textarea
                      value={catatan || ""}
                      onChange={(e) => setCatatan(e.target.value)}
                      className={`w-full px-3 py-1 sm:py-2 bg-white border-2 rounded min-h-20 text-gray-700 text-sm sm:text-base focus:outline-none focus:ring-2 ${(() => {
                        const apiCode = code.replace(/-/g, "_");
                        const themeConfig = inventoryThemeConfig[apiCode as keyof typeof inventoryThemeConfig];
                        if (themeConfig) {
                          return `${themeConfig.borderColor.replace('400', '300')} focus:ring-${themeConfig.color}-500`;
                        }
                        return 'border-gray-300 focus:ring-gray-500';
                      })()
                        }`}
                      placeholder={`Tulis Catatan Tambahan ${inventoryThemeConfig[code.replace(/-/g, "_") as InventoryType]?.displayName || "Stock Opname"} di sini`}
                    />
                  </div>

                  {/* Garis Pemisah */}
                  <hr className="my-2 sm:my-4 border-gray-300" />

                  <div className="p-3 flex items-center justify-between mt-0 sm:mt-3">
                    <div>
                      <button
                        onClick={handleSaveDraft}
                        disabled={isSavingDraft || (!isEditMode && (isCheckingDraftLimit || draftLimitReached))}
                        className={`px-4 py-2 rounded-lg font-semibold text-xs sm:text-sm transition-all ${isSavingDraft || (!isEditMode && (isCheckingDraftLimit || draftLimitReached))
                          ? 'bg-gray-400 text-gray-200 cursor-not-allowed border-2 border-gray-400'
                          : (() => {
                            const apiCode = code.replace(/-/g, "_");
                            if (apiCode === "bahan_baku_harian") {
                              return 'bg-yellow-500 text-white border-2 border-yellow-500 hover:bg-yellow-600 hover:border-yellow-600 focus:outline-none focus:ring-2 focus:ring-yellow-400 cursor-pointer';
                            }
                            const themeConfig = inventoryThemeConfig[apiCode as keyof typeof inventoryThemeConfig];
                            if (themeConfig) {
                              const color = themeConfig.color;
                              return `bg-${color}-600 text-white border-2 border-${color}-600 hover:bg-${color}-700 hover:border-${color}-700 focus:outline-none focus:ring-2 focus:ring-${color}-500 cursor-pointer`;
                            }
                            return 'bg-blue-600 text-white border-2 border-blue-600 hover:bg-blue-700 hover:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer';
                          })()
                          }`}
                      >
                        {(() => {
                          const label = isSavingDraft ? 'Menyimpan...' :
                            isEditMode ? 'Update Draft' :
                              isCheckingDraftLimit ? 'Mengecek Limit...' :
                                draftLimitReached ? 'Limit Tercapai' : 'Simpan Draft';

                          return (
                            <span className="inline-flex items-center gap-2">
                              {label === 'Simpan Draft' && (
                                <AlertTriangle className="h-4 w-4 text-white" />
                              )}
                              <span>{label}</span>
                            </span>
                          );
                        })()}
                      </button>
                      {!isEditMode && draftLimitReached && (
                        <p className="mt-1 text-xs text-yellow-800">
                          Anda sudah menyimpan 3 draft untuk laporan ini. Maksimal 3 draft.
                        </p>
                      )}
                    </div>

                    <div className="flex space-x-2">
                      <button
                        onClick={handleCancelEdit}
                        className="px-4 py-2 rounded-lg font-semibold text-xs sm:text-sm bg-red-500 text-white border-2 border-red-500 hover:bg-red-600 hover:border-red-600 focus:outline-none focus:ring-2 focus:ring-red-500 transition-all cursor-pointer"
                      >
                        Batal
                      </button>
                      <button
                        onClick={handleSaveReport}
                        disabled={isSavingReport || hasReportToday || !isSOTimeValid || isCheckingStatus}
                        className={`px-4 py-2 rounded-lg font-semibold text-xs sm:text-sm transition-all ${isSavingReport || hasReportToday || !isSOTimeValid || isCheckingStatus
                          ? 'bg-gray-400 text-gray-200 cursor-not-allowed border-2 border-gray-400'
                          : 'bg-green-600 text-white border-2 border-green-600 hover:bg-green-700 hover:border-green-700 focus:outline-none focus:ring-2 focus:ring-green-500 cursor-pointer'
                          }`}
                      >
                        <span className="inline-flex items-center gap-2">
                          {isSavingReport && (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          )}
                          <span>
                            {isCheckingStatus ? 'Memeriksa...' :
                              hasReportToday ? 'Sudah Laporan' :
                                !isSOTimeValid ? 'Belum Waktunya' :
                                  isSavingReport ? 'Mengirim...' : 'Kirim Laporan'}
                          </span>
                        </span>
                      </button>
                    </div>
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      </div>

      {/* SODraftResultModal */}
      <SODraftResultModal
        show={showSODraftResultModal}
        onClose={() => setShowSODraftResultModal(false)}
        currentSection={`laporan.${code.replace(/-/g, "_")}`}
        opnameResults={opnameResults}
        draftOpnameResults={draftOpnameResults}
        onDraftDeleted={handleDraftDeleted}
        onDraftEdit={handleEditDraft}
        isEditingDraft={isEditMode}
        editingDraftId={editingDraft?.id || null}
      />

      {/* SaveDraftOpnameModal */}
      <SaveDraftOpnameModal
        show={showSaveDraftModal}
        status={saveDraftStatus}
        jenis={inventoryThemeConfig[code.replace(/-/g, "_") as InventoryType]?.displayName || "Stock Opname"}
        error={saveDraftError}
        onClose={() => setShowSaveDraftModal(false)}
      />

      {/* SaveOpnameProgressModal */}
      <SaveOpnameProgressModal
        show={showSaveProgressModal}
        status={saveProgressStatus}
        jenis={inventoryThemeConfig[code.replace(/-/g, "_") as InventoryType]?.displayName || "Stock Opname"}
        error={saveProgressError}
        onClose={() => {
          setShowSaveProgressModal(false);
          // Reset form jika berhasil
          if (saveProgressStatus === "success") {
            // Form sudah di-reset di executeSaveReport
          }
        }}
      />

      {/* Validation Empty Check Modal */}
      {showValidationModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full p-6 animate-in fade-in zoom-in duration-200 border-t-4 border-yellow-500">
            <div className="flex items-center gap-4 mb-4 text-yellow-600">
              <div className="bg-yellow-100 p-2 rounded-full">
                <AlertTriangle size={24} />
              </div>
              <h3 className="text-lg font-bold">Peringatan Data Kosong</h3>
            </div>
            <p className="text-gray-600 mb-6">Masih ada kolom <span className="font-semibold">Qty</span> atau <span className="font-semibold">Rusak</span> yang kosong. Apakah Anda yakin ingin melanjutkan dengan data yang ada tanpa mengisi kolom tersebut?</p>
            <div className="flex justify-end gap-3 flex-wrap sm:flex-nowrap">
              <button
                onClick={() => setShowValidationModal(false)}
                className="px-4 py-2 bg-gray-100 text-gray-700 rounded cursor-pointer hover:bg-gray-200 font-semibold transition-colors w-full sm:w-auto"
              >
                Kembali & Periksa
              </button>
              <button
                onClick={() => {
                  setShowValidationModal(false);
                  setShowConfirm2Modal(true);
                }}
                className="px-4 py-2 bg-yellow-600 text-white rounded cursor-pointer hover:bg-yellow-700 font-semibold transition-colors w-full sm:w-auto mt-2 sm:mt-0"
              >
                Ya, Lanjutkan Saja
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation 1 Modal */}
      {showConfirm1Modal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full p-6 animate-in fade-in zoom-in duration-200">
            <h3 className="text-lg font-bold mb-4 text-gray-800">Konfirmasi Kirim Laporan</h3>
            <p className="text-gray-600 mb-6">Apakah Anda yakin ingin mengirim laporan stock opname ini?</p>
            <div className="flex justify-end gap-3">
              <button
                onClick={() => setShowConfirm1Modal(false)}
                className="px-4 py-2 bg-gray-100 text-gray-700 rounded cursor-pointer hover:bg-gray-200 font-semibold transition-colors"
              >
                Batal
              </button>
              <button
                onClick={() => {
                  setShowConfirm1Modal(false);
                  setShowConfirm2Modal(true);
                }}
                className="px-4 py-2 bg-blue-600 text-white rounded cursor-pointer hover:bg-blue-700 font-semibold transition-colors"
              >
                Ya, Lanjutkan
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation 2 Modal */}
      {showConfirm2Modal && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full p-6 animate-in fade-in zoom-in duration-200 border-t-4 border-yellow-500">
            <div className="flex items-center gap-4 mb-4 text-yellow-600">
              <div className="bg-yellow-100 p-2 rounded-full">
                <AlertTriangle size={24} />
              </div>
              <h3 className="text-lg font-bold text-gray-800">Konfirmasi Ke-2 (Terakhir)</h3>
            </div>
            <p className="text-gray-600 mb-6">Pastikan data laporan Anda telah diperiksa dan <span className="font-bold text-red-600">benar</span>. Anda <span className="font-bold">tidak bisa mengubahnya kembali</span> setelah ini.</p>
            <div className="flex justify-end gap-3">
              <button
                onClick={() => setShowConfirm2Modal(false)}
                className="px-4 py-2 bg-gray-100 text-gray-700 rounded cursor-pointer hover:bg-gray-200 font-semibold transition-colors"
              >
                Periksa Kembali
              </button>
              <button
                onClick={() => {
                  setShowConfirm2Modal(false);
                  executeSaveReport();
                }}
                className="px-4 py-2 bg-green-600 text-white rounded cursor-pointer hover:bg-green-700 font-semibold transition-colors flex items-center gap-2"
              >
                Tetap Lanjutkan
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}