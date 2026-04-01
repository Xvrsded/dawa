"use client";

import { useState, useEffect, useRef } from "react";
import ExcelJS from "exceljs";
import { saveAs } from "file-saver";

import {
  SearchIcon,
  BuildingIcon,
  UserIcon,
  CheckIcon,
  XIcon,
  DownloadIcon,
  AlertCircleIcon
} from "../../components/Icons";

interface Outlet {
  id: string;
  name: string;
  code: string;
}

interface Warehouse {
  id: string;
  name: string;
  address?: string | null;
}

interface Admin {
  id: string;
  user_id: string;
  full_name: string;
  wa_number?: string;
}

interface WarehouseAdmin {
  warehouse_admin_id: string;
  warehouse_id: string;
  full_name: string;
  wa_number?: string;
}

type LaporanLabaRugiPageProps = {
  mode?: "both" | "management" | "warehouse";
  forcedWarehouseId?: string;
};

export default function LaporanLabaRugiPage({ mode = "both", forcedWarehouseId }: LaporanLabaRugiPageProps) {
  const [selectedOutlet, setSelectedOutlet] = useState("");
  const [selectedWarehouse, setSelectedWarehouse] = useState("");
  const [reportType, setReportType] = useState<"management" | "investor" | "warehouse">(
    mode === "warehouse" ? "warehouse" : "management"
  );

  const debugEnabled =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('debug') === '1';

  useEffect(() => {
    if (!debugEnabled) return;
    console.info('[LaporanLabaRugi][debug] enabled', {
      href: typeof window !== 'undefined' ? window.location.href : '',
      mode,
      forcedWarehouseId,
    });
  }, [debugEnabled, mode, forcedWarehouseId]);

  const now = new Date();
  const [selectedYear, setSelectedYear] = useState<number>(now.getFullYear());
  const [selectedMonth, setSelectedMonth] = useState<number>(now.getMonth() + 1);
  const [outletDropdownOpen, setOutletDropdownOpen] = useState(false);
  const [outletSearch, setOutletSearch] = useState("");
  const outletDropdownRef = useRef<HTMLDivElement | null>(null);
  const [warehouseDropdownOpen, setWarehouseDropdownOpen] = useState(false);
  const [warehouseSearch, setWarehouseSearch] = useState("");
  const warehouseDropdownRef = useRef<HTMLDivElement | null>(null);
  const [selectedAdmin, setSelectedAdmin] = useState("");
  const [currentUserId, setCurrentUserId] = useState<string>("");
  const [selectedStartDate, setSelectedStartDate] = useState("");
  const [selectedEndDate, setSelectedEndDate] = useState("");
  const [dataWarningMessage, setDataWarningMessage] = useState("");
  const [showDataCheck, setShowDataCheck] = useState(false);
  const [dataComplete, setDataComplete] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isCheckingData, setIsCheckingData] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [outlets, setOutlets] = useState<Outlet[]>([]);
  const [admins, setAdmins] = useState<Admin[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [warehouseAdmins, setWarehouseAdmins] = useState<WarehouseAdmin[]>([]);
  const [isLoadingPenjualan, setIsLoadingPenjualan] = useState(false);
  const [isLoadingPembelian, setIsLoadingPembelian] = useState(false);
  const [isLoadingStokAwal, setIsLoadingStokAwal] = useState(false);
  const [isLoadingStokAkhir, setIsLoadingStokAkhir] = useState(false);
  const [formData, setFormData] = useState({
    // Penjualan & COGS
    penjualan: "",
    diskonPenjualan: "",
    stokAwal: "",
    stokAwalKredit: "", // Tambahan untuk kolom KREDIT Stok Awal
    pembelianBahanBaku: "",
    stokAkhir: "",

    // Pengeluaran
    bebanPerlengkapanDapur: "",
    bebanPerlengkapanKasir: "",
    bebanPerbaikanGerobak: "",
    bebanPengiriman: "",
    biayaSewa: "",
    biayaSewaKredit: "", // Tambahan untuk kolom KREDIT Biaya Sewa
    bebanSewaLahan: "",
    bebanSewaKontrakan: "",
    bebanSewaOlsera: "",
    bebanGaji: "",
    bebanGajiKredit: "", // Tambahan untuk kolom KREDIT Beban Gaji
    bebanLainLain: "",
    bebanLainLainKredit: "", // Tambahan untuk kolom KREDIT Beban Lain-Lain
    biayaUtilitas: "",

    // Override hasil perhitungan (editable)
    bahanBakuTersedia: "",
    stokTerpakai: "",
    labaKotor: "",
    totalPengeluaran: "",
    totalPengeluaranKas: "",
    labaBersihOverride: "",

    // Arus Kas
    kasAwal: "",
    kasAwalKredit: "", // Tambahan untuk kolom KREDIT Kas Awal
    persediaanBaru: "",
    peralatan: ""
  });

  useEffect(() => {
    if (mode === "warehouse" && reportType !== "warehouse") {
      setReportType("warehouse");
      setSelectedOutlet("");
      setSelectedWarehouse("");
      setSelectedAdmin("");
      setOutletDropdownOpen(false);
      setOutletSearch("");
      setWarehouseDropdownOpen(false);
      setWarehouseSearch("");
      setShowDataCheck(false);
      setDataComplete(false);
      setShowForm(false);
    }
    if (mode === "management" && reportType === "warehouse") {
      setReportType("management");
      setSelectedOutlet("");
      setSelectedWarehouse("");
      setSelectedAdmin("");
      setOutletDropdownOpen(false);
      setOutletSearch("");
      setWarehouseDropdownOpen(false);
      setWarehouseSearch("");
      setShowDataCheck(false);
      setDataComplete(false);
      setShowForm(false);
    }
  }, [mode, reportType]);

  useEffect(() => {
    if (!outletDropdownOpen) return;
    const onDocMouseDown = (e: MouseEvent) => {
      const root = outletDropdownRef.current;
      if (!root) return;
      if (root.contains(e.target as Node)) return;
      setOutletDropdownOpen(false);
    };
    document.addEventListener("mousedown", onDocMouseDown);
    return () => document.removeEventListener("mousedown", onDocMouseDown);
  }, [outletDropdownOpen]);

  useEffect(() => {
    if (!warehouseDropdownOpen) return;
    const onDocMouseDown = (e: MouseEvent) => {
      const root = warehouseDropdownRef.current;
      if (!root) return;
      if (root.contains(e.target as Node)) return;
      setWarehouseDropdownOpen(false);
    };
    document.addEventListener("mousedown", onDocMouseDown);
    return () => document.removeEventListener("mousedown", onDocMouseDown);
  }, [warehouseDropdownOpen]);

  useEffect(() => {
    if (reportType !== "warehouse") return;
    if (!forcedWarehouseId) return;
    if (String(selectedWarehouse) === String(forcedWarehouseId)) return;
    handleWarehouseSelect(forcedWarehouseId);
  }, [forcedWarehouseId, reportType]);

  useEffect(() => {
    const loadMe = async () => {
      try {
        const res = await fetch("/api/auth/me");
        const json = await res.json().catch(() => null as any);
        const uid = json?.user?.id ? String(json.user.id) : "";
        setCurrentUserId(uid);
      } catch {
        setCurrentUserId("");
      }
    };
    loadMe();
  }, []);

  // Load admins from API
  useEffect(() => {
    const fetchAdmins = async () => {
      try {
        const res = await fetch('/api/admin');
        const data = await res.json();
        if (data?.success && Array.isArray(data.data)) {
          setAdmins(data.data);
        } else {
          setAdmins([]);
        }
      } catch (e) {
        console.error('Error fetching admins:', e);
        setAdmins([]);
      }
    };
    fetchAdmins();
  }, []);

  // Load warehouse admins from API (warehouse_admin)
  useEffect(() => {
    const fetchWarehouseAdmins = async () => {
      try {
        const res = await fetch('/api/warehouse/admin');
        const data = await res.json().catch(() => null);
        const rows = Array.isArray(data?.data) ? data.data : Array.isArray(data) ? data : [];
        setWarehouseAdmins(rows);
      } catch (e) {
        console.error('Error fetching warehouse admins:', e);
        setWarehouseAdmins([]);
      }
    };
    fetchWarehouseAdmins();
  }, []);

  // Fetch outlets
  useEffect(() => {
    const fetchOutlets = async () => {
      try {
        // Fetch all outlets with a large limit to ensure we get all of them
        const response = await fetch('/api/outlet?limit=1000');
        const data = await response.json();
        if (data.success) {
          setOutlets(data.data);
        }
      } catch (error) {
        console.error('Error fetching outlets:', error);
      }
    };
    fetchOutlets();
  }, []);

  // Fetch warehouses
  useEffect(() => {
    const fetchWarehouses = async () => {
      try {
        // Fetch all warehouses with a large limit to ensure we get all of them
        const response = await fetch('/api/warehouse?limit=1000');
        const data = await response.json();
        const rows = Array.isArray(data?.data)
          ? data.data
          : Array.isArray(data)
            ? data
            : [];
        setWarehouses(rows);
      } catch (error) {
        console.error('Error fetching warehouses:', error);
      }
    };
    fetchWarehouses();
  }, []);


  const handleOutletSelect = (outletId: string) => {
    if (debugEnabled) {
      console.info('[LaporanLabaRugi][debug] handleOutletSelect', {
        outletId,
        prevSelectedOutlet: selectedOutlet,
      });
    }
    if (!outletId) {
      setSelectedOutlet("");
      setSelectedStartDate("");
      setSelectedEndDate("");
      setDataWarningMessage("");
      setSelectedYear(now.getFullYear());
      setSelectedMonth(now.getMonth() + 1);
      setDataWarningMessage("");
      setShowDataCheck(false);
      setDataComplete(false);
      setShowForm(false);
      setSelectedAdmin("");
      setFormData(prev => ({
        ...prev,
        penjualan: "",
        stokAwal: "",
        pembelianBahanBaku: "",
        stokAkhir: "",
      }));
      setOutletDropdownOpen(false);
      setOutletSearch("");
      return;
    }

    setSelectedOutlet(outletId);
    setSelectedStartDate("");
    setSelectedEndDate("");
    setDataWarningMessage("");
    setShowDataCheck(false);
    setDataComplete(false);
    setShowForm(false);
    setSelectedAdmin("");
    setFormData(prev => ({
      ...prev,
      penjualan: "",
      stokAwal: "",
      pembelianBahanBaku: "",
      stokAkhir: "",
    }));

    const next = getMonthDateRange(selectedYear, selectedMonth);
    setSelectedStartDate(next.startDate);
    setSelectedEndDate(next.endDate);

    if (debugEnabled) {
      console.info('[LaporanLabaRugi][debug] auto date range', {
        startDate: next.startDate,
        endDate: next.endDate,
      });
    }

    checkDataKelengkapan(outletId, next.startDate, next.endDate);
  };

  const handleWarehouseSelect = (warehouseId: string) => {
    setSelectedWarehouse(warehouseId);
    setSelectedStartDate("");
    setSelectedEndDate("");
    setDataWarningMessage("");
    setShowDataCheck(false);
    setDataComplete(false);
    setShowForm(false);
    setSelectedAdmin("");
    setFormData(prev => ({
      ...prev,
      penjualan: "",
      stokAwal: "",
      pembelianBahanBaku: "",
      stokAkhir: "",
    }));

    if (!warehouseId) {
      return;
    }

    const n = new Date();
    const endDate = formatDate(n);
    const startDateObj = new Date(n);
    startDateObj.setDate(n.getDate() - 6);
    const startDate = formatDate(startDateObj);
    setSelectedStartDate(startDate);
    setSelectedEndDate(endDate);

    checkDataKelengkapanWarehouse(warehouseId, startDate, endDate);

    // Untuk mode warehouse, untuk sementara tidak ada pengecekan kelengkapan data otomatis.
    // Form tetap bisa diisi manual.
    setShowDataCheck(true);
    setDataComplete(true);
  };

  const handleAdminSelect = (admin: string) => {
    setSelectedAdmin(admin);
    if (dataComplete) {
      setShowForm(true);
      // Saat form akan ditampilkan, ambil otomatis nilai penjualan bulan berjalan
      // Hanya untuk laporan management (berbasis outlet)
      if ((reportType === 'management' || reportType === 'investor') && selectedOutlet) {
        const fallback = getMonthDateRange(selectedYear, selectedMonth);
        const start = selectedStartDate || fallback.startDate;
        const end = selectedEndDate || fallback.endDate;

        fetchPenjualanBulanIni(selectedOutlet, start, end);
        fetchPembelianBahanBakuBulanIni(selectedOutlet, start, end);
        fetchStokAwalDariStockOpnameBulanLalu(selectedOutlet);
        fetchStokAkhirDariStockOpnameBulanIni(selectedOutlet, start, end);
        fetchPeralatanDariStockOpnameBulanIni(selectedOutlet, start, end);
      }

      if (reportType === 'warehouse' && selectedWarehouse) {
        const now = new Date();
        const fallbackEnd = formatDate(now);
        const fallbackStartObj = new Date(now);
        fallbackStartObj.setDate(now.getDate() - 6);
        const fallbackStart = formatDate(fallbackStartObj);
        const start = selectedStartDate || fallbackStart;
        const end = selectedEndDate || fallbackEnd;

        fetchPenjualanWarehouse(selectedWarehouse, start, end);
        fetchPembelianWarehouse(selectedWarehouse, start, end);
      }
    }
  };

  const fetchPeralatanDariStockOpnameBulanIni = async (
    outletId: string,
    startDateOverride?: string,
    endDateOverride?: string
  ) => {
    try {
      const now = new Date();
      const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
      const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0);

      const startDate = startDateOverride || formatDate(firstDay);
      const endDate = endDateOverride || formatDate(lastDay);

      const params = new URLSearchParams({
        outlet_id: outletId,
        start_date: startDate,
        end_date: endDate,
        debug: '1',
      });

      const res = await fetch(`/api/stock-opname-peralatan-summary?${params.toString()}`);
      if (!res.ok) {
        console.error('Gagal mengambil peralatan untuk laporan L/R, status:', res.status);
        return;
      }

      const data = await res.json().catch(() => null);
      const peralatanValue = Number(data?.data?.peralatan_value || 0);

      // SELALU log untuk debugging
      console.info('[LaporanLabaRugi][stock-opname-peralatan-summary]', {
        outlet_id: outletId,
        start_date: startDate,
        end_date: endDate,
        peralatan_value: peralatanValue,
        full_response: data,
        debug_info: data?.debug,
      });

      setFormData(prev => ({
        ...prev,
        peralatan: peralatanValue.toString(),
      }));
    } catch (e) {
      console.error('Error fetching monthly peralatan stock opname for profit & loss:', e);
    }
  };

  useEffect(() => {
    if (!showDataCheck) return;
    if (!dataComplete) return;
    if (selectedAdmin) return;
    if (!currentUserId) return;

    const candidates: any[] = reportType === "management" || reportType === "investor"
      ? admins
      : warehouseAdmins.filter((wa) => String(wa.warehouse_id) === String(selectedWarehouse));

    const match = candidates.find((a: any) => String(a.user_id) === String(currentUserId));
    if (!match?.full_name) return;
    handleAdminSelect(String(match.full_name));
  }, [showDataCheck, dataComplete, selectedAdmin, currentUserId, reportType, selectedWarehouse, admins, warehouseAdmins]);

  // Helper untuk format tanggal YYYY-MM-DD
  const formatDate = (d: Date) => {
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const formatCurrencyIDR = (value: number) => {
    const n = Number(value || 0);
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(Number.isFinite(n) ? n : 0);
  };

  const parseCurrencyToNumberString = (raw: string) => {
    const s = String(raw || '');
    const digits = s.replace(/[^0-9]/g, '');
    return digits;
  };

  const formatCurrencyFromState = (raw: string) => {
    if (raw === '') return '';
    const n = Number(raw);
    if (!Number.isFinite(n)) return '';
    return formatCurrencyIDR(n);
  };

  const fetchStokAkhirDariStockOpnameBulanIni = async (
    outletId: string,
    startDateOverride?: string,
    endDateOverride?: string
  ) => {
    try {
      setIsLoadingStokAkhir(true);
      const now = new Date();
      const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
      const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0);

      const startDate = startDateOverride || formatDate(firstDay);
      const endDate = endDateOverride || formatDate(lastDay);

      const params = new URLSearchParams({
        outlet_id: outletId,
        start_date: startDate,
        end_date: endDate,
        debug: '1',
      });

      const res = await fetch(`/api/stock-opname-closing-summary?${params.toString()}`);
      if (!res.ok) {
        console.error('Gagal mengambil stok akhir untuk laporan L/R, status:', res.status);
        return;
      }

      const data = await res.json().catch(() => null);
      const closingValue = Number(data?.data?.closing_value || 0);

      // SELALU log untuk debugging
      console.info('[LaporanLabaRugi][stock-opname-closing-summary]', {
        outlet_id: outletId,
        start_date: startDate,
        end_date: endDate,
        closing_value: closingValue,
        full_response: data,
        debug_info: data?.debug,
      });

      setFormData(prev => ({
        ...prev,
        stokAkhir: closingValue.toString(),
      }));
    } catch (e) {
      console.error('Error fetching monthly closing stock for profit & loss:', e);
    } finally {
      setIsLoadingStokAkhir(false);
    }
  };

  const getMonthDateRange = (year: number, month1to12: number) => {
    const y = Number(year);
    const m = Number(month1to12);
    if (!Number.isFinite(y) || !Number.isFinite(m) || m < 1 || m > 12) {
      const fallback = new Date();
      const first = new Date(fallback.getFullYear(), fallback.getMonth(), 1);
      const last = new Date(fallback.getFullYear(), fallback.getMonth() + 1, 0);
      return { startDate: formatDate(first), endDate: formatDate(last) };
    }

    const firstDay = new Date(y, m - 1, 1);
    const lastDay = new Date(y, m, 0);
    return { startDate: formatDate(firstDay), endDate: formatDate(lastDay) };
  };

  const handleMonthYearChange = (nextYear: number, nextMonth: number) => {
    setSelectedYear(nextYear);
    setSelectedMonth(nextMonth);

    if (reportType !== 'management' && reportType !== 'investor') return;
    if (!selectedOutlet) return;

    const next = getMonthDateRange(nextYear, nextMonth);
    setSelectedStartDate(next.startDate);
    setSelectedEndDate(next.endDate);
    handleDateRangeChange(next.startDate, next.endDate);
  };

  const handleDateRangeChange = (nextStart: string, nextEnd: string) => {
    if (!nextStart || !nextEnd) return;

    if (reportType === 'management' || reportType === 'investor') {
      if (!selectedOutlet) return;
      checkDataKelengkapan(selectedOutlet, nextStart, nextEnd);

      if (selectedAdmin) {
        fetchPenjualanBulanIni(selectedOutlet, nextStart, nextEnd);
        fetchPembelianBahanBakuBulanIni(selectedOutlet, nextStart, nextEnd);
        fetchStokAkhirDariStockOpnameBulanIni(selectedOutlet, nextStart, nextEnd);
        fetchPeralatanDariStockOpnameBulanIni(selectedOutlet, nextStart, nextEnd);
      }
      return;
    }

    if (reportType === 'warehouse') {
      if (!selectedWarehouse) return;
      checkDataKelengkapanWarehouse(selectedWarehouse, nextStart, nextEnd);

      if (selectedAdmin) {
        fetchPenjualanWarehouse(selectedWarehouse, nextStart, nextEnd);
        fetchPembelianWarehouse(selectedWarehouse, nextStart, nextEnd);
      }
      return;
    }
  };

  const checkDataKelengkapan = async (outletId: string, startDate: string, endDate: string) => {
    setIsCheckingData(true);
    setShowDataCheck(false);
    setDataComplete(false);
    setDataWarningMessage("");

    // Outlet demo khusus: jika kode outlet DEMO-001 maka selalu dianggap lengkap
    const outletDemo = outlets.find((o) => o.id === outletId);
    if (outletDemo?.code === 'DEMO-001') {
      setIsCheckingData(false);
      setShowDataCheck(true);
      setDataComplete(true);
      return;
    }

    try {
      const paramsPenjualan = new URLSearchParams({
        outlet_id: outletId,
        start_date: startDate,
        end_date: endDate,
        page: '1',
        limit: '5000',
      });

      const paramsPembelian = new URLSearchParams({
        outlet_id: outletId,
        start_date: startDate,
        end_date: endDate,
      });

      const [penjualanRes, pembelianRes, opnameRes] = await Promise.all([
        fetch(`/api/laporan-penjualan?${paramsPenjualan.toString()}`),
        fetch(`/api/warehouse-sale-summary?${paramsPembelian.toString()}`),
        fetch(`/api/stock-opname?outlet_id=${encodeURIComponent(outletId)}`),
      ]);

      let hasSales = false;
      if (penjualanRes.ok) {
        const penjualanData = await penjualanRes.json();
        const rows = Array.isArray(penjualanData.data) ? penjualanData.data : [];
        const totalPenjualan = rows.reduce((sum: number, row: any) => sum + Number(row.total_amount || 0), 0);
        hasSales = totalPenjualan > 0;
      }

      let hasPurchases = false;
      if (pembelianRes.ok) {
        const pembelianData = await pembelianRes.json();
        const totalAmount = Number(pembelianData?.data?.total_amount || 0);
        hasPurchases = totalAmount > 0;
      }

      let hasStockOpname = false;
      if (opnameRes.ok) {
        const opnameData = await opnameRes.json();
        const rows = Array.isArray(opnameData.data) ? opnameData.data : [];
        const startD = new Date(startDate);
        const endD = new Date(endDate);
        hasStockOpname = rows.some((row: any) => {
          if (!row.opname_date) return false;
          const d = new Date(row.opname_date);
          return d >= startD && d <= endD;
        });
      }

      const missing: string[] = [];
      if (!hasSales) missing.push('penjualan');
      if (!hasPurchases) missing.push('pembelian bahan baku');
      if (!hasStockOpname) missing.push('stock opname');

      if (missing.length > 0) {
        if (missing.length === 3) {
          setDataWarningMessage('Tidak ada transaksi pada rentang tanggal yang dipilih.');
        } else {
          setDataWarningMessage(`Tidak ada data ${missing.join(', ')} pada rentang tanggal yang dipilih.`);
        }
      }

      setDataComplete(true);
    } catch (e) {
      console.error('Error checking profit & loss data completeness:', e);
      setDataComplete(true);
    } finally {
      setIsCheckingData(false);
      setShowDataCheck(true);
    }
  };

  const checkDataKelengkapanWarehouse = async (warehouseId: string, startDate: string, endDate: string) => {
    setIsCheckingData(true);
    setShowDataCheck(false);
    setDataComplete(false);
    setDataWarningMessage("");

    try {
      const paramsPenjualan = new URLSearchParams({
        warehouse_id: warehouseId,
        start_date: startDate,
        end_date: endDate,
        page: '1',
        limit: '5000',
      });

      const paramsPembelian = new URLSearchParams({
        warehouse_id: warehouseId,
        start_date: startDate,
        end_date: endDate,
        page: '1',
        limit: '5000',
      });

      const [penjualanRes, pembelianRes] = await Promise.all([
        fetch(`/api/laporan-penjualan-wh?${paramsPenjualan.toString()}`),
        fetch(`/api/laporan-pembelian-wh?${paramsPembelian.toString()}`),
      ]);

      let hasSales = false;
      if (penjualanRes.ok) {
        const penjualanData = await penjualanRes.json().catch(() => null);
        const rows = Array.isArray(penjualanData?.data) ? penjualanData.data : [];
        const totalPenjualan = rows.reduce((sum: number, row: any) => sum + Number(row.total_amount || 0), 0);
        hasSales = totalPenjualan > 0;
      }

      let hasPurchases = false;
      if (pembelianRes.ok) {
        const pembelianData = await pembelianRes.json().catch(() => null);
        const rows = Array.isArray(pembelianData?.data) ? pembelianData.data : [];
        const totalPembelian = rows.reduce((sum: number, row: any) => sum + Number(row.total_amount || 0), 0);
        hasPurchases = totalPembelian > 0;
      }

      const missing: string[] = [];
      if (!hasSales) missing.push('penjualan');
      if (!hasPurchases) missing.push('pembelian');

      if (missing.length > 0) {
        if (missing.length === 2) {
          setDataWarningMessage('Tidak ada transaksi pada rentang tanggal yang dipilih.');
        } else {
          setDataWarningMessage(`Tidak ada data ${missing.join(', ')} pada rentang tanggal yang dipilih.`);
        }
      }

      setDataComplete(true);
    } catch (e) {
      console.error('Error checking profit & loss warehouse data completeness:', e);
      setDataComplete(true);
    } finally {
      setIsCheckingData(false);
      setShowDataCheck(true);
    }
  };

  const fetchStokAwalDariStockOpnameBulanLalu = async (outletId: string) => {
    try {
      setIsLoadingStokAwal(true);
      const res = await fetch(`/api/stock-opname?outlet_id=${encodeURIComponent(outletId)}`);
      if (!res.ok) {
        console.error('Gagal mengambil data stock opname untuk stok awal, status:', res.status);
        return;
      }

      const data = await res.json();
      const rows = Array.isArray(data.data) ? data.data : [];

      const base = selectedStartDate ? new Date(selectedStartDate) : new Date();
      const prevMonthDate = new Date(base.getFullYear(), base.getMonth() - 1, 1);
      const prevMonth = prevMonthDate.getMonth();
      const prevYear = prevMonthDate.getFullYear();

      let latestOpname: any = null;

      for (const row of rows) {
        if (!row.opname_date) continue;
        if (row.outlet_id !== outletId) continue;

        const d = new Date(row.opname_date);
        if (d.getMonth() === prevMonth && d.getFullYear() === prevYear) {
          if (!latestOpname || new Date(latestOpname.opname_date) < d) {
            latestOpname = row;
          }
        }
      }

      if (!latestOpname || !Array.isArray(latestOpname.items)) {
        return;
      }

      const totalQty = latestOpname.items.reduce((sum: number, item: any) => {
        return sum + Number(item.qty || 0);
      }, 0);

      setFormData(prev => ({
        ...prev,
        stokAwal: totalQty.toString(),
      }));
    } catch (e) {
      console.error('Error fetching previous month opening stock from stock opname:', e);
    } finally {
      setIsLoadingStokAwal(false);
    }
  };

  // Ambil total penjualan bulan berjalan dari API laporan-penjualan
  const fetchPenjualanBulanIni = async (outletId: string, startDateOverride?: string, endDateOverride?: string) => {
    try {
      setIsLoadingPenjualan(true);
      const now = new Date();
      const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
      const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0);

      const startDate = startDateOverride || formatDate(firstDay);
      const endDate = endDateOverride || formatDate(lastDay);

      const params = new URLSearchParams({
        outlet_id: outletId,
        start_date: startDate,
        end_date: endDate,
        page: '1',
        limit: '5000',
      });

      const res = await fetch(`/api/laporan-penjualan?${params.toString()}`);
      if (!res.ok) {
        console.error('Gagal mengambil data penjualan untuk laporan L/R, status:', res.status);
        return;
      }

      const data = await res.json();
      const rows = Array.isArray(data.data) ? data.data : [];
      const totalPenjualan = rows.reduce((sum: number, row: any) => sum + Number(row.total_amount || 0), 0);

      setFormData(prev => ({
        ...prev,
        penjualan: totalPenjualan.toString(),
      }));
    } catch (e) {
      console.error('Error fetching monthly sales for profit & loss:', e);
    } finally {
      setIsLoadingPenjualan(false);
    }
  };

  const fetchPenjualanWarehouse = async (warehouseId: string, startDateOverride?: string, endDateOverride?: string) => {
    try {
      setIsLoadingPenjualan(true);
      const now = new Date();
      const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
      const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0);

      const startDate = startDateOverride || formatDate(firstDay);
      const endDate = endDateOverride || formatDate(lastDay);

      const params = new URLSearchParams({
        warehouse_id: warehouseId,
        start_date: startDate,
        end_date: endDate,
        page: '1',
        limit: '5000',
      });

      const res = await fetch(`/api/laporan-penjualan-wh?${params.toString()}`);
      if (!res.ok) {
        console.error('Gagal mengambil data penjualan warehouse untuk laporan L/R, status:', res.status);
        return;
      }

      const data = await res.json().catch(() => null);
      const rows = Array.isArray(data?.data) ? data.data : [];
      const totalPenjualan = rows.reduce((sum: number, row: any) => sum + Number(row.total_amount || 0), 0);

      setFormData(prev => ({
        ...prev,
        penjualan: totalPenjualan.toString(),
      }));
    } catch (e) {
      console.error('Error fetching warehouse sales for profit & loss:', e);
    } finally {
      setIsLoadingPenjualan(false);
    }
  };

  // Ambil total pembelian bahan baku bulan berjalan dari warehouse_sale
  const fetchPembelianBahanBakuBulanIni = async (outletId: string, startDateOverride?: string, endDateOverride?: string) => {
    try {
      setIsLoadingPembelian(true);
      const now = new Date();
      const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
      const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0);

      const startDate = startDateOverride || formatDate(firstDay);
      const endDate = endDateOverride || formatDate(lastDay);

      const params = new URLSearchParams({
        outlet_id: outletId,
        start_date: startDate,
        end_date: endDate,
      });

      if (debugEnabled) {
        params.set('debug', '1');
      }

      const res = await fetch(`/api/warehouse-sale-summary?${params.toString()}`, { cache: 'no-store' });
      if (!res.ok) {
        console.error('Gagal mengambil pembelian bahan baku untuk laporan L/R, status:', res.status);
        return;
      }

      const data = await res.json();
      const totalAmount = Number(data?.data?.total_amount || 0);
      const bebanPerlengkapanDapur = Number(data?.data?.beban_perlengkapan_dapur_total || 0);
      const bebanPerlengkapanKasir = Number(data?.data?.beban_perlengkapan_kasir_total || 0);
      const biayaUtilitas = Number(data?.data?.biaya_utilitas_total || 0);
      const bebanPengiriman = Number(data?.data?.shipping_cost_total || 0);

      if (debugEnabled) {
        console.info('[LaporanLabaRugi][warehouse-sale-summary][debug]', {
          outlet_id: outletId,
          start_date: startDate,
          end_date: endDate,
          response_data: data?.data,
        });
      }

      setFormData(prev => ({
        ...prev,
        pembelianBahanBaku: totalAmount.toString(),
        bebanPerlengkapanDapur: bebanPerlengkapanDapur.toString(),
        bebanPerlengkapanKasir: bebanPerlengkapanKasir.toString(),
        biayaUtilitas: biayaUtilitas.toString(),
        bebanPengiriman: bebanPengiriman.toString(),
      }));
    } catch (e) {
      console.error('Error fetching monthly raw material purchase for profit & loss:', e);
    } finally {
      setIsLoadingPembelian(false);
    }
  };

  const fetchPembelianWarehouse = async (warehouseId: string, startDateOverride?: string, endDateOverride?: string) => {
    try {
      setIsLoadingPembelian(true);
      const now = new Date();
      const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
      const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0);

      const startDate = startDateOverride || formatDate(firstDay);
      const endDate = endDateOverride || formatDate(lastDay);

      const params = new URLSearchParams({
        warehouse_id: warehouseId,
        start_date: startDate,
        end_date: endDate,
        page: '1',
        limit: '5000',
      });

      const res = await fetch(`/api/laporan-pembelian-wh?${params.toString()}`);
      if (!res.ok) {
        console.error('Gagal mengambil pembelian warehouse untuk laporan L/R, status:', res.status);
        return;
      }

      const data = await res.json().catch(() => null);
      const rows = Array.isArray(data?.data) ? data.data : [];
      const totalAmount = rows.reduce((sum: number, row: any) => sum + Number(row.total_amount || 0), 0);

      setFormData(prev => ({
        ...prev,
        pembelianBahanBaku: totalAmount.toString(),
      }));
    } catch (e) {
      console.error('Error fetching warehouse purchases for profit & loss:', e);
    } finally {
      setIsLoadingPembelian(false);
    }
  };

  const handleFormSubmit = async () => {
    setIsGenerating(true);
    try {
      const penjualan = parseInt(formData.penjualan || "0") || 0;
      const stokAwal = parseInt(formData.stokAwal || "0") || 0;
      const pembelianBahanBaku = parseInt(formData.pembelianBahanBaku || "0") || 0;
      const stokAkhir = parseInt(formData.stokAkhir || "0") || 0;

      // Bahan Baku yang Tersedia (A) = Stok Khusus Awal + Belanja BB ke Supplier
      // Untuk saat ini, kita gunakan: Stok Awal + Pembelian Bahan Baku
      const bahanBakuTersediaComputed = stokAwal + pembelianBahanBaku;
      const bahanBakuTersedia =
        formData.bahanBakuTersedia !== ""
          ? parseInt(formData.bahanBakuTersedia || "0") || 0
          : bahanBakuTersediaComputed;

      // HPP = A - B
      const stokTerpakaiComputed = bahanBakuTersedia - stokAkhir;
      const stokTerpakai =
        formData.stokTerpakai !== ""
          ? parseInt(formData.stokTerpakai || "0") || 0
          : stokTerpakaiComputed;

      const labaKotorComputed = penjualan - stokTerpakai;
      const labaKotor =
        formData.labaKotor !== ""
          ? parseInt(formData.labaKotor || "0") || 0
          : labaKotorComputed;

      const totalPengeluaranComputed =
        parseInt(formData.bebanPerlengkapanDapur || "0") +
        parseInt(formData.bebanPerlengkapanKasir || "0") +
        parseInt(formData.bebanPerbaikanGerobak || "0") +
        parseInt(formData.bebanPengiriman || "0") +
        parseInt(formData.biayaSewa || "0") +
        parseInt(formData.bebanGaji || "0") +
        parseInt(formData.bebanLainLain || "0") +
        parseInt(formData.biayaUtilitas || "0");

      const totalPengeluaran =
        formData.totalPengeluaran !== ""
          ? parseInt(formData.totalPengeluaran || "0")
          : totalPengeluaranComputed;

      const labaBersihComputed = labaKotor - totalPengeluaran;
      const labaBersih =
        formData.labaBersihOverride !== ""
          ? parseInt(formData.labaBersihOverride || "0")
          : labaBersihComputed;

      const kasAwal = parseInt(formData.kasAwal || "0");
      const kasAwalKredit = parseInt(formData.kasAwalKredit || "0");
      // Persediaan baru = Pembelian Bahan Baku - Stok yang terpakai (HPP)
      const persediaanBaru = pembelianBahanBaku - stokTerpakai;
      const peralatan = parseInt(formData.peralatan || "0");

      const totalPengeluaranKasComputed = persediaanBaru + peralatan;
      const totalPengeluaranKas =
        formData.totalPengeluaranKas !== ""
          ? parseInt(formData.totalPengeluaranKas || "0")
          : totalPengeluaranKasComputed;
      const sisaKas = kasAwalKredit + labaBersih + totalPengeluaranKas;

      const variables = [
        { variable_name: "Penjualan", variable_type: "revenue", amount: penjualan },
        { variable_name: "Stok Awal", variable_type: "cost", amount: stokAwal },
        { variable_name: "Pembelian Bahan Baku", variable_type: "cost", amount: pembelianBahanBaku },
        { variable_name: "Stok Akhir", variable_type: "cost", amount: stokAkhir },
        { variable_name: "Beban Perlengkapan Dapur", variable_type: "expense", amount: parseInt(formData.bebanPerlengkapanDapur || "0") },
        { variable_name: "Beban Perlengkapan Kasir", variable_type: "expense", amount: parseInt(formData.bebanPerlengkapanKasir || "0") },
        { variable_name: "Beban perbaikan gerobak", variable_type: "expense", amount: parseInt(formData.bebanPerbaikanGerobak || "0") },
        { variable_name: "Beban Pengiriman", variable_type: "expense", amount: parseInt(formData.bebanPengiriman || "0") },
        { variable_name: "Biaya Sewa", variable_type: "expense", amount: parseInt(formData.biayaSewa || "0") },
        { variable_name: "Beban Gaji", variable_type: "expense", amount: parseInt(formData.bebanGaji || "0") },
        { variable_name: "Beban Lain-Lain", variable_type: "expense", amount: parseInt(formData.bebanLainLain || "0") },
        { variable_name: "Biaya Utilitas", variable_type: "expense", amount: parseInt(formData.biayaUtilitas || "0") },
      ];

      const periodDate = (() => {
        if (!selectedEndDate) return new Date();
        const d = new Date(selectedEndDate);
        return isNaN(d.getTime()) ? new Date() : d;
      })();

      const reportData = {
        outlet_id: reportType === 'management' || reportType === 'investor' ? selectedOutlet : null,
        warehouse_id: reportType === 'warehouse' ? selectedWarehouse : null,
        report_month: periodDate.getMonth() + 1,
        report_year: periodDate.getFullYear(),
        total_revenue: penjualan,
        total_expense: totalPengeluaran,
        gross_profit: labaKotor,
        net_profit: labaBersih,
        generated_excel_url: null,
        variables,
      };

      const response = await fetch('/api/laporan-laba-rugi', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(reportData),
      });

      const result = await response.json();

      if (result.success) {
        // Load template and fill in values
        const periodText = periodDate.toLocaleString('id-ID', { month: 'long', year: 'numeric' }).toUpperCase();
        const templateUrl = reportType === 'warehouse'
          ? '/images/templates/Template Laba Rugi Warehouse.xlsx'
          : '/images/templates/Template Laba Rugi.xlsx';

        const tmplResp = await fetch(templateUrl);
        const tmplBuffer = await tmplResp.arrayBuffer();
        const workbook = new ExcelJS.Workbook();
        await workbook.xlsx.load(tmplBuffer);
        const worksheet = workbook.worksheets[0];
        if (!worksheet) throw new Error('Template sheet tidak ditemukan');

        const cellText = (cell: ExcelJS.Cell): string => {
          const v: any = cell.value;
          if (v == null) return '';
          if (typeof v === 'string') return v.trim();
          if (typeof v === 'number') return String(v);
          if (typeof v === 'boolean') return v ? 'TRUE' : 'FALSE';
          if (typeof v === 'object') {
            if (v.text) return String(v.text).trim();
            if (Array.isArray(v.richText)) {
              return v.richText.map((x: any) => x.text || '').join('').trim();
            }
          }
          return String(v).trim();
        };

        const findCellExact = (value: string): { row: number; col: number } | null => {
          const needle = value.trim();
          let found: { row: number; col: number } | null = null;
          worksheet.eachRow({ includeEmpty: true }, (row, rowNumber) => {
            if (found) return;
            row.eachCell({ includeEmpty: true }, (cell, colNumber) => {
              if (found) return;
              const t = cellText(cell);
              if (t === needle) found = { row: rowNumber, col: colNumber };
            });
          });
          return found;
        };

        const replacePlaceholder = (placeholder: string, text: string) => {
          worksheet.eachRow({ includeEmpty: true }, (row) => {
            row.eachCell({ includeEmpty: true }, (cell) => {
              const t = cellText(cell);
              if (t && t.includes(placeholder)) {
                cell.value = t.replace(placeholder, text);
              }
            });
          });
        };

        const replacePlaceholderWithNumber = (placeholder: string, value: number, replaceAll = false) => {
          let foundCount = 0;
          worksheet.eachRow({ includeEmpty: true }, (row) => {
            if (foundCount > 0 && !replaceAll) return; // Skip jika sudah ditemukan (kecuali replaceAll = true)
            row.eachCell({ includeEmpty: true }, (cell) => {
              if (foundCount > 0 && !replaceAll) return; // Skip jika sudah ditemukan (kecuali replaceAll = true)
              const t = cellText(cell);
              // Hanya replace jika cell persis sama dengan placeholder (case-insensitive, setelah trim)
              // Atau jika cell mengandung placeholder dalam kurung
              const trimmed = t ? t.trim().toLowerCase() : '';
              const placeholderLower = placeholder.toLowerCase();
              
              if (trimmed === placeholderLower || trimmed === `(${placeholderLower.replace(/[()]/g, '')})`) {
                // Hapus semua style dan format dari cell
                cell.style = {};
                cell.value = null;
                cell.numFmt = 'General';
                // Kemudian set nilai dan format yang benar
                cell.value = value;
                // Format tanpa kurung untuk negatif
                cell.numFmt = '#,##0;-#,##0';
                foundCount++;
              }
            });
          });
          return foundCount > 0;
        };

        const replacePeriodLine = (periodLine: string) => {
          worksheet.eachRow({ includeEmpty: true }, (row) => {
            row.eachCell({ includeEmpty: true }, (cell) => {
              const t = cellText(cell);
              if (t && t.toUpperCase().startsWith('PERIODE ')) {
                cell.value = periodLine;
              }
            });
          });
        };

        const colConfig = (() => {
          const labelPos = findCellExact('Penjualan');
          const debitPos = findCellExact('DEBIT');
          const kreditPos = findCellExact('KREDIT');
          const pctPos = findCellExact('%');
          const labelCol = labelPos?.col ?? 1;
          const debitCol = debitPos?.col ?? labelCol + 1;
          const creditCol = kreditPos?.col ?? labelCol + 2;
          const pctCol = pctPos?.col ?? labelCol + 3;
          return { labelCol, debitCol, creditCol, pctCol };
        })();

        const setDebitCreditPctByAnyLabel = (labels: string[], v: { debit?: number; credit?: number; pct?: number }) => {
          for (const label of labels) {
            const pos = findCellExact(label);
            if (!pos) continue;

            if (typeof v.debit === 'number') {
              const cell = worksheet.getCell(pos.row, colConfig.debitCol);
              cell.value = v.debit;
              // Format dengan separator ribuan - Excel akan menggunakan locale system
              cell.numFmt = '_(* #,##0_);_(* (#,##0);_(* "-"_);_(@_)';
            }
            if (typeof v.credit === 'number') {
              const cell = worksheet.getCell(pos.row, colConfig.creditCol);
              // Set nilai terlebih dahulu
              cell.value = v.credit;
              // Pastikan format angka biasa, bukan persen
              // Gunakan format accounting standar untuk angka
              cell.numFmt = '_(* #,##0_);_(* (#,##0);_(* "-"_);_(@_)';
            }
            if (typeof v.pct === 'number') {
              const cell = worksheet.getCell(pos.row, colConfig.pctCol);
              // Konversi ke persentase (misal 0.5 -> 50) dan format sebagai angka biasa dengan %
              cell.value = v.pct * 100;
              cell.numFmt = '0.00"%"'; // Format angka dengan simbol % di belakang
            }
            return;
          }
        };

        const setAmountNextToLabel = (label: string, amount: number) => {
          const pos = findCellExact(label);
          if (!pos) return;
          const cell = worksheet.getCell(pos.row, pos.col + 1);
          cell.value = amount;
          // Format dengan separator ribuan - Excel akan menggunakan locale system
          cell.numFmt = '_(* #,##0_);_(* (#,##0);_(* "-"_);_(@_)';
        };

        // Fill header placeholders if template uses them
        const outletOrWarehouseName =
          reportType === 'warehouse'
            ? warehouses.find(w => w.id === selectedWarehouse)?.name || ''
            : outlets.find(o => o.id === selectedOutlet)?.name || '';

        const outletHeaderText = reportType === 'warehouse'
          ? `${outletOrWarehouseName}`.trim()
          : `${outletOrWarehouseName}`.trim().toUpperCase() + ' OUTLET';

        replacePlaceholder('{{OUTLET}}', outletOrWarehouseName);

        // Ganti teks "(Nama Outlet)" dengan nama outlet sebenarnya
        replacePlaceholder('(Nama Outlet)', outletOrWarehouseName);

        // Template baru kadang tidak pakai placeholder, tapi memakai contoh teks outlet.
        // Contoh dari user: 'DAWA LE KASIRA OUTLET' -> harus diganti sesuai outlet yang dipilih.
        const replaceOutletHeaderText = (text: string) => {
          if (!text) return;

          // 1) Coba exact match contoh yang umum
          const commonExamples = ['DAWA LE KASIRA OUTLET'];
          for (const ex of commonExamples) {
            const pos = findCellExact(ex);
            if (pos) {
              worksheet.getCell(pos.row, pos.col).value = text;
              return;
            }
          }

          // 2) Fallback: cari teks header yang berakhiran 'OUTLET' di area header (baris 1-6)
          let replaced = false;
          worksheet.eachRow({ includeEmpty: true }, (row, rowNumber) => {
            if (replaced) return;
            if (rowNumber > 6) return;
            row.eachCell({ includeEmpty: true }, (cell, colNumber) => {
              if (replaced) return;
              if (colNumber > 10) return;
              const t = cellText(cell).toUpperCase();
              if (!t) return;
              if (t.endsWith(' OUTLET') || t === 'OUTLET') {
                cell.value = text;
                replaced = true;
              }
            });
          });
        };

        if (reportType === 'management' || reportType === 'investor') {
          replaceOutletHeaderText(outletHeaderText);
        }
        replacePlaceholder('{{ADMIN}}',
          reportType === 'warehouse'
            ? warehouseAdmins.find(a => a.full_name === selectedAdmin)?.full_name || ''
            : admins.find(a => a.full_name === selectedAdmin)?.full_name || ''
        );
        replacePlaceholder('{{PERIODE}}', periodText);
        replacePeriodLine(`PERIODE ${periodText}`);

        const base = penjualan > 0 ? penjualan : 0;
        const pct = (n: number) => (base > 0 ? n / base : 0);

        // Gunakan placeholder untuk mengisi nilai - lebih akurat dan reliable
        replacePlaceholderWithNumber('(penjualan)', penjualan);
        replacePlaceholderWithNumber('(stok awal)', stokAwal);
        replacePlaceholderWithNumber('(stock awal)', stokAwal); // Variasi ejaan
        replacePlaceholderWithNumber('(pembelian bahan baku)', pembelianBahanBaku);
        replacePlaceholderWithNumber('(bahan baku yang tersedia)', bahanBakuTersedia);
        replacePlaceholderWithNumber('(stok akhir)', stokAkhir);
        replacePlaceholderWithNumber('(stock akhir)', stokAkhir); // Variasi ejaan
        replacePlaceholderWithNumber('(stok yang terpakai)', stokTerpakai);
        replacePlaceholderWithNumber('(stock yang terpakai)', stokTerpakai); // Variasi ejaan
        replacePlaceholderWithNumber('(laba kotor)', labaKotor);

        const bebanPerlengkapanDapurN = parseInt(formData.bebanPerlengkapanDapur || '0');
        const bebanPerlengkapanKasirN = parseInt(formData.bebanPerlengkapanKasir || '0');
        const bebanPerbaikanGerobakN = parseInt(formData.bebanPerbaikanGerobak || '0');
        const bebanPengirimanN = parseInt(formData.bebanPengiriman || '0');
        const biayaSewaN = parseInt(formData.biayaSewa || '0');
        const bebanGajiN = parseInt(formData.bebanGaji || '0');
        const bebanLainLainN = parseInt(formData.bebanLainLain || '0');
        const biayaUtilitasN = parseInt(formData.biayaUtilitas || '0');

        replacePlaceholderWithNumber('(beban perlengkapan dapur)', bebanPerlengkapanDapurN);
        replacePlaceholderWithNumber('(beban perlengkapan kasir)', bebanPerlengkapanKasirN);
        replacePlaceholderWithNumber('(beban pengiriman)', bebanPengirimanN);
        replacePlaceholderWithNumber('(biaya sewa)', biayaSewaN);
        replacePlaceholderWithNumber('(beban gaji)', bebanGajiN);
        replacePlaceholderWithNumber('(beban lain lain)', bebanLainLainN);
        replacePlaceholderWithNumber('(biaya utilitas)', biayaUtilitasN);
        replacePlaceholderWithNumber('(total pengeluaran)', totalPengeluaran);
        replacePlaceholderWithNumber('(laba bersih)', labaBersih); // Untuk tabel utama saja

        // Isi kolom persentase (%)
        setDebitCreditPctByAnyLabel(['Penjualan'], { pct: pct(penjualan) });
        setDebitCreditPctByAnyLabel(['Stok Awal'], { pct: pct(stokAwal) });
        setDebitCreditPctByAnyLabel(['Pembelian Bahan Baku'], { pct: pct(pembelianBahanBaku) });
        setDebitCreditPctByAnyLabel(['Bahan Baku yang Tersedia (A)'], { pct: pct(bahanBakuTersedia) });
        setDebitCreditPctByAnyLabel(['Stok Akhir (B)'], { pct: pct(stokAkhir) });
        setDebitCreditPctByAnyLabel(['Stok yang terpakai (HPP)'], { pct: pct(stokTerpakai) });
        setDebitCreditPctByAnyLabel(['Laba Kotor'], { pct: pct(labaKotor) });
        setDebitCreditPctByAnyLabel(['Beban Perlengkapan Dapur'], { pct: pct(bebanPerlengkapanDapurN) });
        setDebitCreditPctByAnyLabel(['Beban Perlengkapan Kasir'], { pct: pct(bebanPerlengkapanKasirN) });
        setDebitCreditPctByAnyLabel(['Beban Pengiriman'], { pct: pct(bebanPengirimanN) });
        setDebitCreditPctByAnyLabel(['Biaya Sewa'], { pct: pct(biayaSewaN) });
        setDebitCreditPctByAnyLabel(['Beban Gaji (THP)'], { pct: pct(bebanGajiN) });
        setDebitCreditPctByAnyLabel(['Beban Lain-Lain'], { pct: pct(bebanLainLainN) });
        setDebitCreditPctByAnyLabel(['Biaya Utilitas'], { pct: pct(biayaUtilitasN) });
        setDebitCreditPctByAnyLabel(['Total Pengeluaran'], { pct: pct(totalPengeluaran) });
        setDebitCreditPctByAnyLabel(['Laba Bersih'], { pct: pct(labaBersih) });
        
        // Fix: Pastikan kolom KREDIT untuk Laba Bersih di tabel utama menggunakan format angka, bukan persen
        // Ini diperlukan karena template mungkin memiliki format persen yang "sticky"
        const labaBersihPos = findCellExact('Laba Bersih');
        if (labaBersihPos) {
          const creditCell = worksheet.getCell(labaBersihPos.row, colConfig.creditCol);
          // Hapus semua style dan format
          creditCell.style = {};
          creditCell.value = null;
          creditCell.numFmt = 'General';
          // Set nilai dan format yang benar
          creditCell.value = labaBersih;
          creditCell.numFmt = '#,##0;-#,##0';
        }

        // Cash Flow - gunakan placeholder untuk lebih akurat
        replacePlaceholderWithNumber('(kas awal)', kasAwal);
        replacePlaceholderWithNumber('(laba bersih arus kas)', labaBersih); // Placeholder khusus untuk Arus Kas
        replacePlaceholderWithNumber('(persediaan baru)', persediaanBaru);
        replacePlaceholderWithNumber('(peralatan)', peralatan);
        
        // Total = Persediaan baru + Peralatan (Total Pengeluaran Kas)
        const totalPengeluaranKas = persediaanBaru + peralatan;
        replacePlaceholderWithNumber('(total)', totalPengeluaranKas);
        replacePlaceholderWithNumber('(sisa kas)', sisaKas);

        // Isi kolom persentase (%) untuk Arus Kas menggunakan placeholder
        // Gunakan Kas Awal sebagai basis untuk perhitungan persentase di Arus Kas
        const kasAwalBase = kasAwal > 0 ? kasAwal : 1; // Hindari division by zero
        const pctArusKas = (n: number) => (kasAwalBase > 0 ? n / kasAwalBase : 0);
        
        // Fungsi untuk replace placeholder (%) di baris yang sama dengan label tertentu
        const replacePctInRow = (label: string, pctValue: number) => {
          worksheet.eachRow({ includeEmpty: true }, (row) => {
            let foundLabel = false;
            row.eachCell({ includeEmpty: true }, (cell) => {
              const t = cellText(cell);
              if (t && t.trim().toLowerCase() === label.toLowerCase()) {
                foundLabel = true;
              }
            });
            
            // Jika label ditemukan di baris ini, cari placeholder (%) di kolom pctCol
            if (foundLabel) {
              const pctCell = worksheet.getCell(row.number, colConfig.pctCol);
              const pctCellText = cellText(pctCell);
              // Hanya replace jika cell di kolom % berisi placeholder (%)
              if (pctCellText && pctCellText.trim().toLowerCase() === '(%)') {
                pctCell.value = pctValue * 100;
                pctCell.numFmt = '0.00"%"';
              }
            }
          });
        };
        
        // Set persentase untuk setiap baris di Arus Kas
        replacePctInRow('Kas Awal', 1); // 100%
        replacePctInRow('Laba Bersih', pct(labaBersih)); // Untuk Laba Bersih di Arus Kas, gunakan penjualan sebagai basis
        replacePctInRow('Persediaan baru', pctArusKas(persediaanBaru));
        replacePctInRow('Peralatan', pctArusKas(peralatan));
        replacePctInRow('Total', pctArusKas(totalPengeluaranKas));
        replacePctInRow('Sisa kas', pct(sisaKas)); // Gunakan penjualan sebagai basis

        // Download
        const out = await workbook.xlsx.writeBuffer();
        saveAs(
          new Blob([out], {
            type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          }),
          `laporan_laba_rugi_${new Date().toISOString().split('T')[0]}.xlsx`
        );

        // Reset form
        setFormData({
          penjualan: "",
          diskonPenjualan: "",
          stokAwal: "",
          stokAwalKredit: "",
          pembelianBahanBaku: "",
          stokAkhir: "",
          bebanPerlengkapanDapur: "",
          bebanPerlengkapanKasir: "",
          bebanPerbaikanGerobak: "",
          bebanPengiriman: "",
          biayaSewa: "",
          biayaSewaKredit: "",
          bebanSewaLahan: "",
          bebanSewaKontrakan: "",
          bebanSewaOlsera: "",
          bebanGaji: "",
          bebanGajiKredit: "",
          bebanLainLain: "",
          bebanLainLainKredit: "",
          biayaUtilitas: "",
          bahanBakuTersedia: "",
          stokTerpakai: "",
          labaKotor: "",
          totalPengeluaran: "",
          totalPengeluaranKas: "",
          labaBersihOverride: "",
          kasAwal: "",
          kasAwalKredit: "",
          persediaanBaru: "",
          peralatan: "",
        });

        setShowForm(false);
        setShowDataCheck(false);
        setSelectedOutlet("");
        setSelectedWarehouse("");
        setSelectedAdmin("");
      }
    } catch (error) {
      console.error('Error generating report:', error);
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <>
      <style jsx global>{`
        /* Hilangkan spinner pada input number */
        input[type="number"]::-webkit-inner-spin-button,
        input[type="number"]::-webkit-outer-spin-button {
          -webkit-appearance: none;
          margin: 0;
        }
        input[type="number"] {
          -moz-appearance: textfield;
        }
      `}</style>
      
      <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#1d2430]">
            {reportType === "warehouse"
              ? "Laporan Laba Rugi Warehouse"
              : reportType === "investor"
                ? "Laporan Laba Rugi Investor"
                : "Laporan Laba Rugi Management"}
          </h1>
          <p className="text-[#7a8190] mt-1">
            {reportType === "warehouse"
              ? "Dashboard untuk membuat laporan laba rugi gudang (warehouse) berdasarkan data transaksi"
              : reportType === "investor"
                ? "Dashboard untuk membuat laporan laba rugi investor berdasarkan data transaksi"
                : "Dashboard untuk membuat laporan laba rugi cabang (management) berdasarkan data transaksi"}
          </p>
        </div>
      </div>

      <div className="bg-white rounded-lg border border-[#e6eef7] p-6">
        <h3 className="text-lg font-semibold text-[#1d2430] mb-6">Buat Laporan Laba Rugi Baru</h3>

        <div className="mb-6">
          <label className="block text-sm font-medium text-[#1d2430] mb-2">
            Pilih Jenis Laporan
          </label>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => {
                setReportType("management");
                setSelectedWarehouse("");
                setSelectedOutlet("");
                setSelectedAdmin("");
                setShowDataCheck(false);
                setDataComplete(false);
                setShowForm(false);
              }}
              className={`px-4 py-2 rounded-lg border text-sm font-medium transition-colors ${
                reportType === "management"
                  ? "border-[#1283e3] bg-[#e7f3ff] text-[#1283e3]"
                  : "border-[#e6eef7] text-[#1d2430] hover:border-[#1283e3] hover:bg-[#f8fafc]"
              }`}
            >
              Laporan Laba Rugi Management
            </button>

            <button
              type="button"
              onClick={() => {
                setReportType("investor");
                setSelectedWarehouse("");
                setSelectedOutlet("");
                setSelectedAdmin("");
                setShowDataCheck(false);
                setDataComplete(false);
                setShowForm(false);
              }}
              className={`px-4 py-2 rounded-lg border text-sm font-medium transition-colors ${
                reportType === "investor"
                  ? "border-[#1283e3] bg-[#e7f3ff] text-[#1283e3]"
                  : "border-[#e6eef7] text-[#1d2430] hover:border-[#1283e3] hover:bg-[#f8fafc]"
              }`}
            >
              Laporan Laba Rugi Investor
            </button>

            <button
              type="button"
              onClick={() => {
                setReportType("warehouse");
                setSelectedWarehouse("");
                setSelectedOutlet("");
                setSelectedAdmin("");
                setShowDataCheck(false);
                setDataComplete(false);
                setShowForm(false);
              }}
              className={`px-4 py-2 rounded-lg border text-sm font-medium transition-colors ${
                reportType === "warehouse"
                  ? "border-[#1283e3] bg-[#e7f3ff] text-[#1283e3]"
                  : "border-[#e6eef7] text-[#1d2430] hover:border-[#1283e3] hover:bg-[#f8fafc]"
              }`}
            >
              Laporan Laba Rugi Warehouse
            </button>
          </div>
        </div>

        <div className="mb-6">
          <label className="block text-sm font-medium text-[#1d2430] mb-2">
            {reportType === 'warehouse' ? 'Pilih Warehouse' : 'Pilih Outlet'}
          </label>
          <div className="relative">
            {reportType === 'warehouse' ? (
              <div ref={warehouseDropdownRef} className="relative">
                <button
                  type="button"
                  onClick={() => setWarehouseDropdownOpen((v) => !v)}
                  className="w-full px-3 py-2 border border-[#e6eef7] rounded-lg focus:ring-2 focus:ring-[#1283e3] focus:border-transparent bg-white flex items-center justify-between gap-2"
                >
                  <span className="truncate text-left">
                    {selectedWarehouse
                      ? warehouses.find((w) => String(w.id) === String(selectedWarehouse))?.name || "-"
                      : "Pilih Warehouse..."}
                  </span>
                  <span className="text-[#6e7787]">▾</span>
                </button>

                {warehouseDropdownOpen && (
                  <div className="absolute z-50 mt-1 w-full rounded-lg border border-[#e6eef7] bg-white shadow-[0_8px_20px_rgba(15,23,42,0.10)]">
                    <div className="p-2 border-b border-[#e6eef7]">
                      <input
                        value={warehouseSearch}
                        onChange={(e) => setWarehouseSearch(e.target.value)}
                        placeholder="Cari warehouse..."
                        className="w-full px-3 py-2 border border-[#e6eef7] rounded-lg focus:ring-2 focus:ring-[#1283e3] focus:border-transparent"
                      />
                    </div>
                    <div className="max-h-60 overflow-auto py-1">
                      <button
                        type="button"
                        onClick={() => {
                          handleWarehouseSelect("");
                          setWarehouseDropdownOpen(false);
                          setWarehouseSearch("");
                        }}
                        className="w-full text-left px-3 py-2 text-sm hover:bg-[#f3f6fc] text-[#1d2430]"
                      >
                        Pilih Warehouse...
                      </button>
                      {warehouses
                        .filter((w) => {
                          const q = warehouseSearch.trim().toLowerCase();
                          if (!q) return true;
                          return w.name.toLowerCase().includes(q);
                        })
                        .map((w) => (
                          <button
                            key={w.id}
                            type="button"
                            onClick={() => {
                              handleWarehouseSelect(String(w.id));
                              setWarehouseDropdownOpen(false);
                              setWarehouseSearch("");
                            }}
                            className={`w-full text-left px-3 py-2 text-sm hover:bg-[#f3f6fc] ${
                              String(selectedWarehouse) === String(w.id)
                                ? "bg-[#e9f6ff] text-[#1283e3]"
                                : "text-[#1d2430]"
                            }`}
                          >
                            {w.name}
                          </button>
                        ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div ref={outletDropdownRef} className="relative">
                <button
                  type="button"
                  onClick={() => setOutletDropdownOpen((v) => !v)}
                  className="w-full px-3 py-2 border border-[#e6eef7] rounded-lg focus:ring-2 focus:ring-[#1283e3] focus:border-transparent bg-white flex items-center justify-between gap-2"
                >
                  <span className="truncate text-left">
                    {selectedOutlet
                      ? `${outlets.find((o) => String(o.id) === String(selectedOutlet))?.name || "-"} (${outlets.find((o) => String(o.id) === String(selectedOutlet))?.code || ""})`
                      : "Pilih Outlet..."}
                  </span>
                  <span className="text-[#6e7787]">▾</span>
                </button>

                {outletDropdownOpen && (
                  <div className="absolute z-50 mt-1 w-full rounded-lg border border-[#e6eef7] bg-white shadow-[0_8px_20px_rgba(15,23,42,0.10)]">
                    <div className="p-2 border-b border-[#e6eef7]">
                      <input
                        value={outletSearch}
                        onChange={(e) => setOutletSearch(e.target.value)}
                        placeholder="Cari outlet..."
                        className="w-full px-3 py-2 border border-[#e6eef7] rounded-lg focus:ring-2 focus:ring-[#1283e3] focus:border-transparent"
                      />
                    </div>
                    <div className="max-h-60 overflow-auto py-1">
                      <button
                        type="button"
                        onClick={() => {
                          handleOutletSelect("");
                          setOutletDropdownOpen(false);
                          setOutletSearch("");
                        }}
                        className="w-full text-left px-3 py-2 text-sm hover:bg-[#f3f6fc] text-[#1d2430]"
                      >
                        Pilih Outlet...
                      </button>
                      {outlets
                        .filter((o) => {
                          const q = outletSearch.trim().toLowerCase();
                          if (!q) return true;
                          return (
                            o.name.toLowerCase().includes(q) ||
                            (o.code || "").toLowerCase().includes(q)
                          );
                        })
                        .map((o) => (
                          <button
                            key={o.id}
                            type="button"
                            onClick={() => {
                              handleOutletSelect(String(o.id));
                              setOutletDropdownOpen(false);
                              setOutletSearch("");
                            }}
                            className={`w-full text-left px-3 py-2 text-sm hover:bg-[#f3f6fc] ${
                              String(selectedOutlet) === String(o.id)
                                ? "bg-[#e9f6ff] text-[#1283e3]"
                                : "text-[#1d2430]"
                            }`}
                          >
                            {o.name} ({o.code})
                          </button>
                        ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {(reportType === 'management' || reportType === 'investor') && selectedOutlet && (
          <div className="mb-6">
            <label className="block text-sm font-medium text-[#1d2430] mb-2">
              Periode Laporan
            </label>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#6e7787] mb-1">Tahun</label>
                <select
                  value={String(selectedYear)}
                  onChange={(e) => handleMonthYearChange(parseInt(e.target.value || String(new Date().getFullYear())), selectedMonth)}
                  className="w-full px-3 py-2 border border-[#e6eef7] rounded-lg focus:ring-2 focus:ring-[#1283e3] focus:border-transparent bg-white"
                >
                  {Array.from({ length: 7 }).map((_, i) => {
                    const y = new Date().getFullYear() - 5 + i;
                    return (
                      <option key={y} value={String(y)}>
                        {y}
                      </option>
                    );
                  })}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#6e7787] mb-1">Bulan</label>
                <select
                  value={String(selectedMonth)}
                  onChange={(e) => handleMonthYearChange(selectedYear, parseInt(e.target.value || '1'))}
                  className="w-full px-3 py-2 border border-[#e6eef7] rounded-lg focus:ring-2 focus:ring-[#1283e3] focus:border-transparent bg-white"
                >
                  <option value="1">Januari</option>
                  <option value="2">Februari</option>
                  <option value="3">Maret</option>
                  <option value="4">April</option>
                  <option value="5">Mei</option>
                  <option value="6">Juni</option>
                  <option value="7">Juli</option>
                  <option value="8">Agustus</option>
                  <option value="9">September</option>
                  <option value="10">Oktober</option>
                  <option value="11">November</option>
                  <option value="12">Desember</option>
                </select>
              </div>
            </div>
          </div>
        )}

        {showDataCheck && (reportType === 'management' || reportType === 'investor') && (
          <div className="mb-6">
            <label className="block text-sm font-medium text-[#1d2430] mb-2">
              Admin
            </label>

            {selectedAdmin ? (
              <div className="p-3 rounded-lg border border-[#e6eef7] bg-[#f8fafc]">
                <div className="flex items-center gap-3 text-[#1d2430]">
                  <UserIcon className="w-5 h-5" />
                  <span className="font-medium">{selectedAdmin}</span>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {admins.map((admin: any) => (
                  <button
                    key={admin.id}
                    onClick={() => handleAdminSelect(admin.full_name)}
                    className={`p-3 rounded-lg border text-left transition-colors ${
                      selectedAdmin === admin.full_name
                        ? 'border-[#1283e3] bg-[#e7f3ff] text-[#1283e3]'
                        : 'border-[#e6eef7] hover:border-[#1283e3] hover:bg-[#f8fafc]'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <UserIcon className="w-5 h-5" />
                      <span className="font-medium">{admin.full_name}</span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {showForm && (
          <div className="mt-6 border-t border-[#e6eef7] pt-6 space-y-6">
            {(() => {
              const penjualan = parseInt(formData.penjualan || "0") || 0;
              const stokAwal = parseInt(formData.stokAwal || "0") || 0;
              const pembelian = parseInt(formData.pembelianBahanBaku || "0") || 0;
              const stokAkhir = parseInt(formData.stokAkhir || "0") || 0;

              // Bahan Baku yang Tersedia (A) = Stok Awal + Pembelian Bahan Baku
              const bahanBakuTersediaComputed = stokAwal + pembelian;
              const bahanBakuTersedia =
                formData.bahanBakuTersedia !== ""
                  ? parseInt(formData.bahanBakuTersedia || "0") || 0
                  : bahanBakuTersediaComputed;

              const stokTerpakaiComputed = bahanBakuTersedia - stokAkhir;
              const stokTerpakai =
                formData.stokTerpakai !== ""
                  ? parseInt(formData.stokTerpakai || "0") || 0
                  : stokTerpakaiComputed;

              const labaKotorComputed = penjualan - stokTerpakai;
              const labaKotor =
                formData.labaKotor !== ""
                  ? parseInt(formData.labaKotor || "0") || 0
                  : labaKotorComputed;

              const bebanPerlengkapanDapur = parseInt(formData.bebanPerlengkapanDapur || "0") || 0;
              const bebanPerlengkapanKasir = parseInt(formData.bebanPerlengkapanKasir || "0") || 0;
              const bebanPerbaikanGerobak = parseInt(formData.bebanPerbaikanGerobak || "0") || 0;
              const bebanPengiriman = parseInt(formData.bebanPengiriman || "0") || 0;
              const biayaSewa = parseInt(formData.biayaSewa || "0") || 0;
              const bebanGaji = parseInt(formData.bebanGaji || "0") || 0;
              const bebanLainLain = parseInt(formData.bebanLainLain || "0") || 0;
              const biayaUtilitas = parseInt(formData.biayaUtilitas || "0") || 0;

              const totalPengeluaranComputed =
                bebanPerlengkapanDapur +
                bebanPerlengkapanKasir +
                bebanPerbaikanGerobak +
                bebanPengiriman +
                biayaSewa +
                bebanGaji +
                bebanLainLain +
                biayaUtilitas;

              const totalPengeluaran =
                formData.totalPengeluaran !== ""
                  ? parseInt(formData.totalPengeluaran || "0") || 0
                  : totalPengeluaranComputed;

              const labaBersihComputed = labaKotor - totalPengeluaran;
              const labaBersih =
                formData.labaBersihOverride !== ""
                  ? parseInt(formData.labaBersihOverride || "0") || 0
                  : labaBersihComputed;

              const kasAwal = parseInt(formData.kasAwal || "0") || 0;
              const kasAwalKredit = parseInt(formData.kasAwalKredit || "0") || 0;
              const persediaanBaru = pembelian - stokTerpakai;
              const peralatan = parseInt(formData.peralatan || "0") || 0;

              const totalPengeluaranKasComputed = persediaanBaru + peralatan;
              const totalPengeluaranKas =
                formData.totalPengeluaranKas !== ""
                  ? parseInt(formData.totalPengeluaranKas || "0") || 0
                  : totalPengeluaranKasComputed;

              const sisaKas = kasAwalKredit + labaBersih + totalPengeluaranKas;

              const formatAmount = (value: number) => formatCurrencyIDR(value);

              const formatPercent = (value: number) => {
                if (!penjualan || penjualan <= 0) return "0%";
                const pct = (value / penjualan) * 100;
                return `${pct.toLocaleString("id-ID", {
                  minimumFractionDigits: 1,
                  maximumFractionDigits: 1,
                })}%`;
              };

              const inputClass =
                "w-full bg-transparent text-right outline-none px-2 py-1";

              const cellRight = "text-right px-2 py-2";
              const cellLeft = "text-left px-2 py-2";
              const cellPct = "text-right px-2 py-2 whitespace-nowrap";

              const diskonPenjualan = parseInt(formData.diskonPenjualan || "0") || 0;
              const penjualanBersih = penjualan - diskonPenjualan;

              const bebanSewaLahan = parseInt(formData.bebanSewaLahan || "0") || 0;
              const bebanSewaKontrakan = parseInt(formData.bebanSewaKontrakan || "0") || 0;
              const bebanSewaOlsera = parseInt(formData.bebanSewaOlsera || "0") || 0;

              const totalBebanOperasionalComputed =
                bebanGaji +
                bebanPengiriman +
                bebanPerlengkapanDapur +
                bebanPerlengkapanKasir +
                bebanSewaLahan +
                bebanSewaKontrakan +
                bebanSewaOlsera +
                biayaUtilitas +
                bebanLainLain;

              const totalBebanOperasional =
                formData.totalPengeluaran !== ""
                  ? parseInt(formData.totalPengeluaran || "0") || 0
                  : totalBebanOperasionalComputed;

              const labaBersihInvestor = labaKotor - totalBebanOperasional;

              const pctOfNetSales = (value: number) => {
                if (!penjualanBersih || penjualanBersih <= 0) return "0%";
                const p = (value / penjualanBersih) * 100;
                return `${p.toLocaleString("id-ID", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;
              };

              if (reportType === "investor") {
                return (
                  <div className="overflow-x-auto">
                    <table className="w-full border border-black text-sm no-sticky">
                      <thead>
                        <tr className="border-b border-black">
                          <th className={`${cellLeft} border-r border-black`}></th>
                          <th className={`${cellRight} border-r border-black`} colSpan={2}></th>
                          <th className={`${cellPct}`}>Kontribusi</th>
                        </tr>
                        <tr className="border-b border-black">
                          <th className={`${cellLeft} border-r border-black`}></th>
                          <th className={`${cellRight} border-r border-black`}>DEBIT</th>
                          <th className={`${cellRight} border-r border-black`}>KREDIT</th>
                          <th className={`${cellPct}`}></th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr className="border-b border-black font-semibold">
                          <td className={`${cellLeft} border-r border-black`}>Pendapatan :</td>
                          <td className={`${cellRight} border-r border-black`}></td>
                          <td className={`${cellRight} border-r border-black`}></td>
                          <td className={`${cellPct}`}></td>
                        </tr>

                        <tr className="border-b border-black">
                          <td className={`${cellLeft} border-r border-black`}>Penjualan</td>
                          <td className={`${cellRight} border-r border-black`}></td>
                          <td className={`${cellRight} border-r border-black`}>
                            <div className="flex flex-col items-end">
                              <div className="text-right">{formatAmount(penjualan)}</div>
                              {isLoadingPenjualan && (
                                <div className="text-[11px] text-gray-600">Menghitung penjualan...</div>
                              )}
                            </div>
                          </td>
                          <td className={`${cellPct}`}>{penjualanBersih > 0 ? pctOfNetSales(penjualan) : "0%"}</td>
                        </tr>

                        <tr className="border-b border-black">
                          <td className={`${cellLeft} border-r border-black`}>Diskon Penjualan</td>
                          <td className={`${cellRight} border-r border-black`}>
                            <input
                              type="number"
                              value={formData.diskonPenjualan}
                              onChange={(e) => setFormData({ ...formData, diskonPenjualan: e.target.value })}
                              disabled
                              className={inputClass}
                              placeholder="0"
                            />
                          </td>
                          <td className={`${cellRight} border-r border-black`}></td>
                          <td className={`${cellPct}`}>{pctOfNetSales(diskonPenjualan)}</td>
                        </tr>

                        <tr className="border-b border-black font-semibold">
                          <td className={`${cellLeft} border-r border-black`}>Penjualan Bersih</td>
                          <td className={`${cellRight} border-r border-black`}></td>
                          <td className={`${cellRight} border-r border-black`}>{formatAmount(penjualanBersih)}</td>
                          <td className={`${cellPct}`}>{penjualanBersih > 0 ? "100%" : "0%"}</td>
                        </tr>

                        <tr className="border-b border-black h-6">
                          <td className={`${cellLeft} border-r border-black`}></td>
                          <td className={`${cellRight} border-r border-black`}></td>
                          <td className={`${cellRight} border-r border-black`}></td>
                          <td className={`${cellPct}`}></td>
                        </tr>

                        <tr className="border-b border-black font-semibold">
                          <td className={`${cellLeft} border-r border-black`}>Harga Pokok Penjualan :</td>
                          <td className={`${cellRight} border-r border-black`}></td>
                          <td className={`${cellRight} border-r border-black`}></td>
                          <td className={`${cellPct}`}></td>
                        </tr>

                        <tr className="border-b border-black">
                          <td className={`${cellLeft} border-r border-black`}>Persediaan Awal</td>
                          <td className={`${cellRight} border-r border-black`}>{formatAmount(stokAwal)}</td>
                          <td className={`${cellRight} border-r border-black`}></td>
                          <td className={`${cellPct}`}>{pctOfNetSales(stokAwal)}</td>
                        </tr>

                        <tr className="border-b border-black">
                          <td className={`${cellLeft} border-r border-black`}>Pembelian Bahan Baku</td>
                          <td className={`${cellRight} border-r border-black`}>{formatAmount(pembelian)}</td>
                          <td className={`${cellRight} border-r border-black`}></td>
                          <td className={`${cellPct}`}>{pctOfNetSales(pembelian)}</td>
                        </tr>

                        <tr className="border-b border-black">
                          <td className={`${cellLeft} border-r border-black font-semibold`}>Total Bahan Baku</td>
                          <td className={`${cellRight} border-r border-black`}></td>
                          <td className={`${cellRight} border-r border-black`}>{formatAmount(bahanBakuTersedia)}</td>
                          <td className={`${cellPct}`}>{pctOfNetSales(bahanBakuTersedia)}</td>
                        </tr>

                        <tr className="border-b border-black">
                          <td className={`${cellLeft} border-r border-black`}>Persediaan Akhir</td>
                          <td className={`${cellRight} border-r border-black`}></td>
                          <td className={`${cellRight} border-r border-black`}>{formatAmount(stokAkhir)}</td>
                          <td className={`${cellPct}`}>{pctOfNetSales(stokAkhir)}</td>
                        </tr>

                        <tr className="border-b border-black font-semibold">
                          <td className={`${cellLeft} border-r border-black`}>Bahan Baku Yang Terpakai</td>
                          <td className={`${cellRight} border-r border-black`}></td>
                          <td className={`${cellRight} border-r border-black`}>{formatAmount(stokTerpakai)}</td>
                          <td className={`${cellPct}`}>{pctOfNetSales(stokTerpakai)}</td>
                        </tr>

                        <tr className="border-b border-black font-bold">
                          <td className={`${cellLeft} border-r border-black`}>Laba Kotor</td>
                          <td className={`${cellRight} border-r border-black`}></td>
                          <td className={`${cellRight} border-r border-black`}>{formatAmount(labaKotor)}</td>
                          <td className={`${cellPct}`}>{pctOfNetSales(labaKotor)}</td>
                        </tr>

                        <tr className="border-b border-black h-6">
                          <td className={`${cellLeft} border-r border-black`}></td>
                          <td className={`${cellRight} border-r border-black`}></td>
                          <td className={`${cellRight} border-r border-black`}></td>
                          <td className={`${cellPct}`}></td>
                        </tr>

                        <tr className="border-b border-black font-semibold">
                          <td className={`${cellLeft} border-r border-black`}>Beban Operasional :</td>
                          <td className={`${cellRight} border-r border-black`}></td>
                          <td className={`${cellRight} border-r border-black`}></td>
                          <td className={`${cellPct}`}></td>
                        </tr>

                        <tr className="border-b border-black">
                          <td className={`${cellLeft} border-r border-black`}>Beban Gaji</td>
                          <td className={`${cellRight} border-r border-black`}>{formatAmount(bebanGaji)}</td>
                          <td className={`${cellRight} border-r border-black`}></td>
                          <td className={`${cellPct}`}>{pctOfNetSales(bebanGaji)}</td>
                        </tr>
                        <tr className="border-b border-black">
                          <td className={`${cellLeft} border-r border-black`}>Beban Ongkos Pengiriman</td>
                          <td className={`${cellRight} border-r border-black`}>{formatAmount(bebanPengiriman)}</td>
                          <td className={`${cellRight} border-r border-black`}></td>
                          <td className={`${cellPct}`}>{pctOfNetSales(bebanPengiriman)}</td>
                        </tr>
                        <tr className="border-b border-black">
                          <td className={`${cellLeft} border-r border-black`}>Beban Perlengkapan Dapur</td>
                          <td className={`${cellRight} border-r border-black`}>{formatAmount(bebanPerlengkapanDapur)}</td>
                          <td className={`${cellRight} border-r border-black`}></td>
                          <td className={`${cellPct}`}>{pctOfNetSales(bebanPerlengkapanDapur)}</td>
                        </tr>
                        <tr className="border-b border-black">
                          <td className={`${cellLeft} border-r border-black`}>Beban Perlengkapan Kasir</td>
                          <td className={`${cellRight} border-r border-black`}>{formatAmount(bebanPerlengkapanKasir)}</td>
                          <td className={`${cellRight} border-r border-black`}></td>
                          <td className={`${cellPct}`}>{pctOfNetSales(bebanPerlengkapanKasir)}</td>
                        </tr>
                        <tr className="border-b border-black">
                          <td className={`${cellLeft} border-r border-black`}>Beban Sewa Lahan</td>
                          <td className={`${cellRight} border-r border-black`}>
                            <input
                              type="number"
                              value={formData.bebanSewaLahan}
                              onChange={(e) => setFormData({ ...formData, bebanSewaLahan: e.target.value })}
                              className={inputClass}
                              placeholder="0"
                            />
                          </td>
                          <td className={`${cellRight} border-r border-black`}></td>
                          <td className={`${cellPct}`}>{pctOfNetSales(bebanSewaLahan)}</td>
                        </tr>
                        <tr className="border-b border-black">
                          <td className={`${cellLeft} border-r border-black`}>Beban Sewa Kontrakan</td>
                          <td className={`${cellRight} border-r border-black`}>
                            <input
                              type="number"
                              value={formData.bebanSewaKontrakan}
                              onChange={(e) => setFormData({ ...formData, bebanSewaKontrakan: e.target.value })}
                              className={inputClass}
                              placeholder="0"
                            />
                          </td>
                          <td className={`${cellRight} border-r border-black`}></td>
                          <td className={`${cellPct}`}>{pctOfNetSales(bebanSewaKontrakan)}</td>
                        </tr>
                        <tr className="border-b border-black">
                          <td className={`${cellLeft} border-r border-black`}>Beban Sewa Olsera</td>
                          <td className={`${cellRight} border-r border-black`}>
                            <input
                              type="number"
                              value={formData.bebanSewaOlsera}
                              onChange={(e) => setFormData({ ...formData, bebanSewaOlsera: e.target.value })}
                              className={inputClass}
                              placeholder="0"
                            />
                          </td>
                          <td className={`${cellRight} border-r border-black`}></td>
                          <td className={`${cellPct}`}>{pctOfNetSales(bebanSewaOlsera)}</td>
                        </tr>
                        <tr className="border-b border-black">
                          <td className={`${cellLeft} border-r border-black`}>Beban Utilitas</td>
                          <td className={`${cellRight} border-r border-black`}>Rp {formatAmount(biayaUtilitas)}</td>
                          <td className={`${cellRight} border-r border-black`}></td>
                          <td className={`${cellPct}`}>{pctOfNetSales(biayaUtilitas)}</td>
                        </tr>
                        <tr className="border-b border-black">
                          <td className={`${cellLeft} border-r border-black`}>Beban Lain-lain</td>
                          <td className={`${cellRight} border-r border-black`}>Rp {formatAmount(bebanLainLain)}</td>
                          <td className={`${cellRight} border-r border-black`}></td>
                          <td className={`${cellPct}`}>{pctOfNetSales(bebanLainLain)}</td>
                        </tr>

                        <tr className="border-b border-black font-bold">
                          <td className={`${cellLeft} border-r border-black`}>Total Beban Operasional</td>
                          <td className={`${cellRight} border-r border-black`}></td>
                          <td className={`${cellRight} border-r border-black`}>{formatAmount(totalBebanOperasional)}</td>
                          <td className={`${cellPct}`}>{pctOfNetSales(totalBebanOperasional)}</td>
                        </tr>

                        <tr className="border-b border-black font-bold">
                          <td className={`${cellLeft} border-r border-black`}>Laba Bersih</td>
                          <td className={`${cellRight} border-r border-black`}></td>
                          <td className={`${cellRight} border-r border-black`}>{formatAmount(labaBersihInvestor)}</td>
                          <td className={`${cellPct}`}>{pctOfNetSales(labaBersihInvestor)}</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                );
              }

              return (
                <div className="overflow-x-auto">
                  <table className="w-full border border-black text-sm no-sticky">
                    <thead>
                      <tr className="bg-yellow-300 border-b border-black">
                        <th className={`${cellLeft} border-r border-black`}>POS-POS</th>
                        <th className={`${cellRight} border-r border-black`} colSpan={2}>
                          JUMLAH
                        </th>
                        <th className={`${cellPct}`}>%</th>
                      </tr>
                      <tr className="bg-yellow-200 border-b border-black">
                        <th className={`${cellLeft} border-r border-black`}></th>
                        <th className={`${cellRight} border-r border-black`}>DEBIT</th>
                        <th className={`${cellRight} border-r border-black`}>KREDIT</th>
                        <th className={`${cellPct}`}></th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr className="border-b border-black">
                        <td className={`${cellLeft} border-r border-black font-semibold`}>Penjualan</td>
                        <td className={`${cellRight} border-r border-black`}></td>
                        <td className={`${cellRight} border-r border-black`}>
                          <div className="flex flex-col items-end">
                            <div className="text-right">{formatAmount(penjualan)}</div>
                            {isLoadingPenjualan && (
                              <div className="text-[11px] text-gray-600">Menghitung penjualan...</div>
                            )}
                          </div>
                        </td>
                        <td className={`${cellPct}`}>{penjualan > 0 ? "100%" : "0%"}</td>
                      </tr>
                      <tr className="border-b border-gray-300">
                        <td className={`${cellLeft} border-r border-black`}>Stok Awal</td>
                        <td className={`${cellRight} border-r border-black`}>
                          <input
                            type="text"
                            inputMode="numeric"
                            value={formatCurrencyFromState(formData.stokAwal)}
                            onChange={(e) => setFormData({ ...formData, stokAwal: parseCurrencyToNumberString(e.target.value) })}
                            className="w-full bg-white text-right outline-none px-2 py-1 border border-gray-300 rounded focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                            placeholder="0"
                          />
                          {isLoadingStokAwal && (
                            <div className="text-[11px] text-gray-600 text-right px-2 pb-1">
                              Mengambil stok awal...
                            </div>
                          )}
                        </td>
                        <td className={`${cellRight} border-r border-black`}>
                          <input
                            type="text"
                            inputMode="numeric"
                            value={formatCurrencyFromState(formData.stokAwalKredit)}
                            onChange={(e) => setFormData({ ...formData, stokAwalKredit: parseCurrencyToNumberString(e.target.value) })}
                            disabled
                            className={inputClass}
                            placeholder="0"
                          />
                        </td>
                        <td className={`${cellPct}`}>{formatPercent(stokAwal)}</td>
                      </tr>
                      <tr className="border-b border-gray-300">
                        <td className={`${cellLeft} border-r border-black`}>Pembelian Bahan Baku</td>
                        <td className={`${cellRight} border-r border-black border-b border-black`}>
                          <div className="flex flex-col items-end">
                            <input
                              type="text"
                              inputMode="numeric"
                              value={formatCurrencyFromState(formData.pembelianBahanBaku)}
                              onChange={(e) => setFormData({ ...formData, pembelianBahanBaku: parseCurrencyToNumberString(e.target.value) })}
                              disabled
                              className={inputClass}
                              placeholder="0"
                            />
                            {isLoadingPembelian && (
                              <div className="text-[11px] text-gray-600">Menghitung pembelian...</div>
                            )}
                          </div>
                        </td>
                        <td className={`${cellRight} border-r border-black`}>
                          <input
                            type="number"
                            disabled
                            className={inputClass}
                            placeholder="0"
                          />
                        </td>
                        <td className={`${cellPct}`}>{formatPercent(pembelian)}</td>
                      </tr>
                      <tr className="border-b border-black ">
                        <td className={`${cellLeft} border-r border-black`}>Bahan Baku yang Tersedia (A)</td>
                        <td className={`${cellRight} border-r border-black`}>
                          <input
                            type="number"
                            disabled
                            className={inputClass}
                            placeholder="0"
                          />
                        </td>
                        <td className={`${cellRight} border-r border-black`}>
                          <input
                            type="text"
                            inputMode="numeric"
                            value={formatAmount(bahanBakuTersedia)}
                            readOnly
                            className={inputClass}
                          />
                        </td>
                        <td className={`${cellPct}`}>{formatPercent(bahanBakuTersedia)}</td>
                      </tr>
                      <tr className="border-b border-gray-300">
                        <td className={`${cellLeft} border-r border-black`}>Stok Akhir (B)</td>
                        <td className={`${cellRight} border-r border-black`}>
                          <input
                            type="text"
                            inputMode="numeric"
                            value={formatCurrencyFromState(formData.stokAkhir)}
                            onChange={(e) => setFormData({ ...formData, stokAkhir: parseCurrencyToNumberString(e.target.value) })}
                            disabled
                            className={inputClass}
                            placeholder="0"
                          />
                          {isLoadingStokAkhir && (
                            <div className="text-[11px] text-gray-600 text-right px-2 pb-1">
                              Mengambil stok akhir...
                            </div>
                          )}
                        </td>
                        <td className={`${cellRight} border-r border-black border-b border-black`}>
                          <input
                            type="number"
                            disabled
                            className={inputClass}
                            placeholder="0"
                          />
                        </td>
                        <td className={`${cellPct}`}>{formatPercent(stokAkhir)}</td>
                      </tr>
                      <tr className="border-b border-black ">
                        <td className={`${cellLeft} border-r border-black`}>Stok yang terpakai (HPP)</td>
                        <td className={`${cellRight} border-r border-black`}>
                          <input
                            type="number"
                            disabled
                            className={inputClass}
                            placeholder="0"
                          />
                        </td>
                        <td className={`${cellRight} border-r border-black`}>
                          <input
                            type="text"
                            inputMode="numeric"
                            value={
                              formatCurrencyFromState(
                                formData.stokTerpakai === ""
                                  ? String(stokTerpakaiComputed)
                                  : formData.stokTerpakai
                              )
                            }
                            onChange={(e) => setFormData({ ...formData, stokTerpakai: parseCurrencyToNumberString(e.target.value) })}
                            disabled
                            className={inputClass}
                          />
                        </td>
                        <td className={`${cellPct}`}>{formatPercent(stokTerpakai)}</td>
                      </tr>
                      <tr className="border-b border-black ">
                        <td className={`${cellLeft} border-r border-black`}>Laba Kotor</td>
                        <td className={`${cellRight} border-r border-black`}>
                          <input
                            type="number"
                            disabled
                            className={inputClass}
                            placeholder="0"
                          />
                        </td>
                        <td className={`${cellRight} border-r border-black`}>
                          <input
                            type="text"
                            inputMode="numeric"
                            value={
                              formatCurrencyFromState(
                                formData.labaKotor === ""
                                  ? String(labaKotorComputed)
                                  : formData.labaKotor
                              )
                            }
                            onChange={(e) => setFormData({ ...formData, labaKotor: parseCurrencyToNumberString(e.target.value) })}
                            disabled
                            className={inputClass}
                          />
                        </td>
                        <td className={`${cellPct}`}>{formatPercent(labaKotor)}</td>
                      </tr>
                      <tr className="border-b border-black h-10">
                        <td className={`${cellLeft}  border-black`}></td>
                        <td className={`${cellRight}  border-black`}></td>
                        <td className={`${cellRight}  border-black`}></td>
                        <td className={`${cellPct}`}></td>
                      </tr>
                      <tr className="border-b border-black">
                        <td className={`${cellLeft} border-r border-black font-semibold`}>
                          Pengeluaran-Pengeluaran:
                        </td>
                        <td className={`${cellRight} border-r border-black`}></td>
                        <td className={`${cellRight} border-r border-black`}></td>
                        <td className={`${cellPct}`}></td>
                      </tr>
                      <tr className="border-b border-black">
                        <td className={`${cellLeft} border-r border-black`}>Beban Perlengkapan Dapur</td>
                        <td className={`${cellRight} border-r border-black`}>
                          <input
                            type="text"
                            inputMode="numeric"
                            value={formatCurrencyFromState(formData.bebanPerlengkapanDapur)}
                            onChange={(e) => setFormData({ ...formData, bebanPerlengkapanDapur: parseCurrencyToNumberString(e.target.value) })}
                            disabled
                            className={inputClass}
                            placeholder="0"
                          />
                        </td>
                        <td className={`${cellRight} border-r border-black`}>
                          <input
                            type="number"
                            disabled
                            className={inputClass}
                            placeholder="0"
                          />
                        </td>
                        <td className={`${cellPct}`}>{formatPercent(bebanPerlengkapanDapur)}</td>
                      </tr>
                      <tr className="border-b border-black">
                        <td className={`${cellLeft} border-r border-black`}>Beban Perlengkapan Kasir</td>
                        <td className={`${cellRight} border-r border-black`}>
                          <input
                            type="text"
                            inputMode="numeric"
                            value={formatCurrencyFromState(formData.bebanPerlengkapanKasir)}
                            onChange={(e) => setFormData({ ...formData, bebanPerlengkapanKasir: parseCurrencyToNumberString(e.target.value) })}
                            disabled
                            className={inputClass}
                            placeholder="0"
                          />
                        </td>
                        <td className={`${cellRight} border-r border-black`}>
                          <input
                            type="number"
                            disabled
                            className={inputClass}
                            placeholder="0"
                          />
                        </td>
                        <td className={`${cellPct}`}>{formatPercent(bebanPerlengkapanKasir)}</td>
                      </tr>
                      <tr className="border-b border-black">
                        <td className={`${cellLeft} border-r border-black`}>Beban Pengiriman</td>
                        <td className={`${cellRight} border-r border-black`}>
                          <input
                            type="text"
                            inputMode="numeric"
                            value={formatCurrencyFromState(formData.bebanPengiriman)}
                            onChange={(e) => setFormData({ ...formData, bebanPengiriman: parseCurrencyToNumberString(e.target.value) })}
                            disabled
                            className={inputClass}
                            placeholder="0"
                          />
                        </td>
                        <td className={`${cellRight} border-r border-black`}>
                          <input
                            type="number"
                            disabled
                            className={inputClass}
                            placeholder="0"
                          />
                        </td>
                        <td className={`${cellPct}`}>{formatPercent(bebanPengiriman)}</td>
                      </tr>
                      <tr className="border-b border-gray-300">
                        <td className={`${cellLeft} border-r border-black`}>Biaya Sewa</td>
                        <td className={`${cellRight} border-r border-black`}>
                          <input
                            type="text"
                            inputMode="numeric"
                            value={formatCurrencyFromState(formData.biayaSewa)}
                            onChange={(e) =>
                              setFormData({
                                ...formData,
                                biayaSewa: parseCurrencyToNumberString(e.target.value),
                              })
                            }
                            className="w-full bg-white text-right outline-none px-2 py-1 border border-gray-300 rounded focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                            placeholder="0"
                          />
                        </td>
                        <td className={`${cellRight} border-r border-black`}>
                          <input
                            type="text"
                            inputMode="numeric"
                            value={formatCurrencyFromState(formData.biayaSewaKredit)}
                            onChange={(e) =>
                              setFormData({
                                ...formData,
                                biayaSewaKredit: parseCurrencyToNumberString(e.target.value),
                              })
                            }
                            disabled
                            className={inputClass}
                            placeholder="0"
                          />
                        </td>
                        <td className={`${cellPct}`}>{formatPercent(biayaSewa)}</td>
                      </tr>
                      <tr className="border-b border-gray-300">
                        <td className={`${cellLeft} border-r border-black`}>Beban Gaji (THP)</td>
                        <td className={`${cellRight} border-r border-black`}>
                          <input
                            type="text"
                            inputMode="numeric"
                            value={formatCurrencyFromState(formData.bebanGaji)}
                            onChange={(e) => setFormData({ ...formData, bebanGaji: parseCurrencyToNumberString(e.target.value) })}
                            disabled
                            className={inputClass}
                            placeholder="0"
                          />
                        </td>
                        <td className={`${cellRight} border-r border-black`}>
                          <input
                            type="text"
                            inputMode="numeric"
                            value={formatCurrencyFromState(formData.bebanGajiKredit)}
                            onChange={(e) => setFormData({ ...formData, bebanGajiKredit: parseCurrencyToNumberString(e.target.value) })}
                            disabled
                            className={inputClass}
                            placeholder="0"
                          />
                        </td>
                        <td className={`${cellPct}`}>{formatPercent(bebanGaji)}</td>
                      </tr>
                      <tr className="border-b border-gray-300">
                        <td className={`${cellLeft} border-r border-black`}>Beban Lain-Lain</td>
                        <td className={`${cellRight} border-r border-black`}>
                          <input
                            type="text"
                            inputMode="numeric"
                            value={formatCurrencyFromState(formData.bebanLainLain)}
                            onChange={(e) => setFormData({ ...formData, bebanLainLain: parseCurrencyToNumberString(e.target.value) })}
                            className="w-full bg-white text-right outline-none px-2 py-1 border border-gray-300 rounded focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                            placeholder="0"
                          />
                        </td>
                        <td className={`${cellRight} border-r border-black`}>
                          <input
                            type="text"
                            inputMode="numeric"
                            value={formatCurrencyFromState(formData.bebanLainLainKredit)}
                            onChange={(e) => setFormData({ ...formData, bebanLainLainKredit: parseCurrencyToNumberString(e.target.value) })}
                            disabled
                            className={inputClass}
                            placeholder="0"
                          />
                        </td>
                        <td className={`${cellPct}`}>{formatPercent(bebanLainLain)}</td>
                      </tr>
                      <tr className="border-b border-gray-300">
                        <td className={`${cellLeft} border-r border-black`}>Biaya Utilitas</td>
                        <td className={`${cellRight} border-r border-black`}>
                          <input
                            type="text"
                            inputMode="numeric"
                            value={formatCurrencyFromState(formData.biayaUtilitas)}
                            onChange={(e) => setFormData({ ...formData, biayaUtilitas: parseCurrencyToNumberString(e.target.value) })}
                            disabled
                            className={inputClass}
                            placeholder="0"
                          />
                        </td>
                        <td className={`${cellRight} border-r border-black`}>
                          <input
                            type="number"
                            disabled
                            className={inputClass}
                            placeholder="0"
                          />
                        </td>
                        <td className={`${cellPct}`}>{formatPercent(biayaUtilitas)}</td>
                      </tr>
                      <tr className="border-b border-black font-semibold">
                        <td className={`${cellLeft} border-r border-black`}>Total Pengeluaran</td>
                        <td className={`${cellRight} border-r border-black`}>
                          <input
                            type="number"
                            disabled
                            className={inputClass}
                            placeholder="0"
                          />
                        </td>
                        <td className={`${cellRight} border-r border-black`}>
                          <input
                            type="text"
                            inputMode="numeric"
                            value={
                              formatCurrencyFromState(
                                formData.totalPengeluaran === ""
                                  ? String(totalPengeluaranComputed)
                                  : formData.totalPengeluaran
                              )
                            }
                            onChange={(e) =>
                              setFormData({
                                ...formData,
                                totalPengeluaran: parseCurrencyToNumberString(e.target.value),
                              })
                            }
                            disabled
                            className={inputClass}
                          />
                        </td>
                        <td className={`${cellPct}`}>{formatPercent(totalPengeluaran)}</td>
                      </tr>
                      <tr className="bg-green-400 border-b border-black font-bold">
                        <td className={`${cellLeft} border-r border-black`}>Laba Bersih</td>
                        <td className={`${cellRight} border-r border-black`}></td>
                        <td className={`${cellRight} border-r border-black`}>{formatAmount(labaBersih)}</td>
                        <td className={`${cellPct}`}>{formatPercent(labaBersih)}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              );
            })()}

            {(() => {
              const penjualan = parseInt(formData.penjualan || "0") || 0;
              const stokAwal = parseInt(formData.stokAwal || "0") || 0;
              const pembelian = parseInt(formData.pembelianBahanBaku || "0") || 0;
              const stokAkhir = parseInt(formData.stokAkhir || "0") || 0;

              // Bahan Baku yang Tersedia (A) = Stok Awal + Pembelian Bahan Baku
              const bahanBakuTersediaComputed = stokAwal + pembelian;
              const bahanBakuTersedia =
                formData.bahanBakuTersedia !== ""
                  ? parseInt(formData.bahanBakuTersedia || "0") || 0
                  : bahanBakuTersediaComputed;

              const stokTerpakaiComputed = bahanBakuTersedia - stokAkhir;
              const stokTerpakai =
                formData.stokTerpakai !== ""
                  ? parseInt(formData.stokTerpakai || "0") || 0
                  : stokTerpakaiComputed;

              const labaKotorComputed = penjualan - stokTerpakai;
              const labaKotor =
                formData.labaKotor !== ""
                  ? parseInt(formData.labaKotor || "0") || 0
                  : labaKotorComputed;

              const bebanPerlengkapanDapur = parseInt(formData.bebanPerlengkapanDapur || "0") || 0;
              const bebanPerlengkapanKasir = parseInt(formData.bebanPerlengkapanKasir || "0") || 0;
              const bebanPerbaikanGerobak = parseInt(formData.bebanPerbaikanGerobak || "0") || 0;
              const bebanPengiriman = parseInt(formData.bebanPengiriman || "0") || 0;
              const biayaSewa = parseInt(formData.biayaSewa || "0") || 0;
              const bebanGaji = parseInt(formData.bebanGaji || "0") || 0;
              const bebanLainLain = parseInt(formData.bebanLainLain || "0") || 0;
              const biayaUtilitas = parseInt(formData.biayaUtilitas || "0") || 0;

              const totalPengeluaranComputed =
                bebanPerlengkapanDapur +
                bebanPerlengkapanKasir +
                bebanPerbaikanGerobak +
                bebanPengiriman +
                biayaSewa +
                bebanGaji +
                bebanLainLain +
                biayaUtilitas;

              const totalPengeluaran =
                formData.totalPengeluaran !== ""
                  ? parseInt(formData.totalPengeluaran || "0") || 0
                  : totalPengeluaranComputed;

              const labaBersihComputed = labaKotor - totalPengeluaran;
              const labaBersih =
                formData.labaBersihOverride !== ""
                  ? parseInt(formData.labaBersihOverride || "0") || 0
                  : labaBersihComputed;

              const kasAwal = parseInt(formData.kasAwal || "0") || 0;
              const kasAwalKredit = parseInt(formData.kasAwalKredit || "0") || 0;
              const persediaanBaru = pembelian - stokTerpakai;
              const peralatan = parseInt(formData.peralatan || "0") || 0;

              const totalPengeluaranKasComputed = persediaanBaru + peralatan;
              const totalPengeluaranKas =
                formData.totalPengeluaranKas !== ""
                  ? parseInt(formData.totalPengeluaranKas || "0") || 0
                  : totalPengeluaranKasComputed;

              const sisaKas = kasAwalKredit + labaBersih + totalPengeluaranKas;

              const formatAmount = (value: number) => formatCurrencyIDR(value);

              const formatPercent = (value: number) => {
                if (!penjualan || penjualan <= 0) return "0%";
                const pct = (value / penjualan) * 100;
                return `${pct.toLocaleString("id-ID", {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}%`;
              };

              const inputClass =
                "w-full bg-transparent text-right outline-none px-2 py-1";

              const cellRight = "text-right px-2 py-2";
              const cellLeft = "text-left px-2 py-2";
              const cellPct = "text-right px-2 py-2 whitespace-nowrap";

              return (
                <div className="border-t border-[#e6eef7] pt-6">
                  <div className="overflow-x-auto">
                    <table className="w-full border border-black text-sm no-sticky">
                      <thead>
                        <tr className="bg-yellow-300 border-b border-black">
                          <th className={`${cellLeft} border-r border-black`}>ARUS KAS</th>
                          <th className={`${cellRight} border-r border-black`} colSpan={2}>
                            JUMLAH
                          </th>
                          <th className={`${cellPct}`}>%</th>
                        </tr>
                        <tr className="bg-yellow-200 border-b border-black">
                          <th className={`${cellLeft} border-r border-black`}></th>
                          <th className={`${cellRight} border-r border-black`}>DEBIT</th>
                          <th className={`${cellRight} border-r border-black`}>KREDIT</th>
                          <th className={`${cellPct}`}></th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr className="border-b border-gray-300">
                          <td className={`${cellLeft} border-r border-black`}>Kas Awal</td>
                          <td className={`${cellRight} border-r border-black`}>
                            <input
                              type="text"
                              inputMode="numeric"
                              value={formatCurrencyFromState(formData.kasAwal)}
                              onChange={(e) => setFormData({ ...formData, kasAwal: parseCurrencyToNumberString(e.target.value) })}
                              className="w-full bg-white text-right outline-none px-2 py-1 border border-gray-300 rounded focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                              placeholder="0"
                            />
                          </td>
                          <td className={`${cellRight} border-r border-black`}>
                            <input
                              type="text"
                              inputMode="numeric"
                              value={formatCurrencyFromState(formData.kasAwalKredit)}
                              onChange={(e) => setFormData({ ...formData, kasAwalKredit: parseCurrencyToNumberString(e.target.value) })}
                              className="w-full bg-white text-right outline-none px-2 py-1 border border-gray-300 rounded focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                              placeholder="0"
                            />
                          </td>
                          <td className={`${cellPct}`}></td>
                        </tr>

                        <tr className="border-b border-gray-300">
                          <td className={`${cellLeft} border-r border-black`}>Laba Bersih</td>
                          <td className={`${cellRight} border-r border-black`}>
                            <input
                              type="number"
                              disabled
                              className={inputClass}
                              placeholder="0"
                            />
                          </td>
                          <td className={`${cellRight} border-r border-black`}>
                            <input
                              type="text"
                              inputMode="numeric"
                              value={
                                formatCurrencyFromState(
                                  formData.labaBersihOverride === ""
                                    ? String(labaBersihComputed)
                                    : formData.labaBersihOverride
                                )
                              }
                              onChange={(e) => setFormData({ ...formData, labaBersihOverride: parseCurrencyToNumberString(e.target.value) })}
                              disabled
                              className={inputClass}
                            />
                          </td>
                          <td className={`${cellPct}`}>{formatPercent(labaBersih)}</td>
                        </tr>

                        <tr className="border-b border-gray-300">
                          <td className={`${cellLeft} border-r border-black`}>Persediaan baru</td>
                          <td className={`${cellRight} border-r border-black`}>
                            <input
                              type="text"
                              inputMode="numeric"
                              value={formatCurrencyFromState(String(persediaanBaru))}
                              disabled
                              className={inputClass}
                              placeholder="0"
                            />
                          </td>
                          <td className={`${cellRight} border-r border-black`}>
                            <input
                              type="number"
                              disabled
                              className={inputClass}
                              placeholder="0"
                            />
                          </td>
                          <td className={`${cellPct}`}></td>
                        </tr>

                        <tr className="border-b border-gray-300">
                          <td className={`${cellLeft} border-r border-black`}>Peralatan</td>
                          <td className={`${cellRight} border-r border-black`}>
                            <input
                              type="text"
                              inputMode="numeric"
                              value={formatCurrencyFromState(formData.peralatan)}
                              onChange={(e) => setFormData({ ...formData, peralatan: parseCurrencyToNumberString(e.target.value) })}
                              className={inputClass}
                              placeholder="0"
                            />
                          </td>
                          <td className={`${cellRight} border-r border-black`}>
                            <input
                              type="number"
                              disabled
                              className={inputClass}
                              placeholder="0"
                            />
                          </td>
                          <td className={`${cellPct}`}></td>
                        </tr>

                        <tr className="border-b border-black font-semibold">
                          <td className={`${cellLeft} border-r border-black`}>Total</td>
                          <td className={`${cellRight} border-r border-black`}>
                            <input
                              type="number"
                              disabled
                              className={inputClass}
                              placeholder="0"
                            />
                          </td>
                          <td className={`${cellRight} border-r border-black`}>
                            <input
                              type="text"
                              inputMode="numeric"
                              value={
                                formatCurrencyFromState(
                                  formData.totalPengeluaranKas === ""
                                    ? String(totalPengeluaranKasComputed)
                                    : formData.totalPengeluaranKas
                                )
                              }
                              onChange={(e) => setFormData({ ...formData, totalPengeluaranKas: parseCurrencyToNumberString(e.target.value) })}
                              disabled
                              className={inputClass}
                            />
                          </td>
                          <td className={`${cellPct}`}></td>
                        </tr>

                        <tr className="bg-green-400 border-b border-black font-bold">
                          <td className={`${cellLeft} border-r border-black`}>Sisa kas</td>
                          <td className={`${cellRight} border-r border-black`}></td>
                          <td className={`${cellRight} border-r border-black`}>{formatAmount(sisaKas)}</td>
                          <td className={`${cellPct}`}>{formatPercent(sisaKas)}</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            })()}

            <div className="flex gap-3 pt-6">
              <button
                onClick={handleFormSubmit}
                disabled={isGenerating}
                className="flex items-center gap-2 bg-[#1283e3] text-white px-6 py-2 rounded-lg hover:bg-[#0f6bb8] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isGenerating ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                    <span>Memproses...</span>
                  </>
                ) : (
                  <>
                    <DownloadIcon className="w-4 h-4" />
                    <span>Simpan Dan Generate Excel</span>
                  </>
                )}
              </button>
              <button
                onClick={() => setShowForm(false)}
                className="px-6 py-2 border border-[#e6eef7] text-[#7a8190] rounded-lg hover:bg-[#f8fafc] transition-colors"
              >
                Batal
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
    </>
  );
}