"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import * as XLSX from "xlsx";
import { useAuth } from "../../contexts/AuthContext";
import { useRouter, useParams } from "next/navigation";
import ProductListPage from "./components/ProductListPage";
import CategoryPage from "./components/CategoryPage";
import PackagePage from "./components/PackagePage";
import OthersPage from "./components/OthersPage";
import DawaMonitoring from "../../monitoring/page";
import PinSignal from "../../pin-signal/PinSignal";
import VoucherDiscountPage from "./components/VoucherDiscountPage";
import InventoryPage from "./components/InventoryPage";
import SpecialTypePage from "./components/SpecialTypePage";
import BarcodePage from "./components/BarcodePage";
import DepositPage from "./components/DepositPage";
import CustomersSuppliersPage from "./components/CustomersSuppliersPage";
import AbsensiKaryawanPage from "./components/AbsensiKaryawanPage";
import SalesPage from "./components/SalesPage";
import IncomeExpensePage from "./components/IncomeExpensePage";
import OutletCrudPage from "./components/OutletCrudPage";
import RiwayatLaporanPembelianPage from "./components/RiwayatLaporanPembelianPage";
import RiwayatLaporanPenjualanPage from "./components/RiwayatLaporanPenjualanPage";
import LaporanLabaRugiPage from "./components/LaporanLabaRugiPage";
import RiwayatLaporanLRBulananPage from "./components/RiwayatLaporanLRBulananPage";

import MasterDataPage from "./components/MasterDataPage";
import OperasionalPage from "./components/OperasionalPage";
import InventoryManagementPage from "./components/InventoryManagementPage";
import RiwayatLaporanPenjualanWHPage from "./components/RiwayatLaporanPenjualanWHPage";
import RiwayatLaporanPembelianWHPage from "./components/RiwayatLaporanPembelianWHPage";
import TransactionPage from "./components/TransactionPage";
import UserPage from "./components/MasterDataUser";
import RolesPage from "./components/MasterDataRole";
import PermissionsPage from "./components/MaterDataPermissions";
import TenantPage from "./components/MasterDataTenant";
import TopupApprovalPage from "./components/TopupApprovalPage";
import TopupHistoryPage from "./components/TopupHistoryPage";
import BankAccountsPage from "./components/BankAccountsPage";
import WarehouseSaleBankAccountsPage from "./components/WarehouseSaleBankAccountsPage";
import {
  HomeIcon,
  PackageIcon,
  TagIcon,
  UsersIcon,
  ReceiptIcon,
  ClockIcon,
  ShoppingBagIcon,
  UserIcon,
  BalloonIcon,
  BuildingIcon,
  SettingsIcon,
  SearchIcon,
  GiftIcon,
  BellIcon,
  ChevronDownIcon,
  InfoIcon,
  ArrowUpIcon,
  LogoutIcon,
  StarIcon,
  TrendingUpIcon,
  CalendarIcon,
  MenuIcon,
  CheckIcon,
  CheckCircleIcon,
  LockIcon,
  EyeIcon,
  EyeSlashIcon,
  AlertTriangleIcon,
  TrashIcon,
} from "../../components/Icons";
import DatabaseConnectionPopup from "../../components/DatabaseConnectionPopup";
import ResetFitur from "../../ResetFitur/ResetFitur";
import RecipePage from "./components/RecipePage";
import RecycleBinPage from "./components/RecycleBinPage";

function getInitial(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return parts.length > 0 ? parts[0].charAt(0).toUpperCase() : "?";
}

function stringToColor(str: string): string {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = str.charCodeAt(i) + ((hash << 5) - hash);
  }
  const h = Math.abs(hash) % 360;
  const s = 65;
  const l = 48;
  return `hsl(${h} ${s}% ${l}%)`;
}

export default function InvestorDynamicPage() {
  const { user, logout, isLoading, reloadUser } = useAuth();
  const router = useRouter();
  const params = useParams();
  const pageParam = params.page as string; // Mendapatkan parameter dari URL
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [showAccountDD, setShowAccountDD] = useState(false);
  const [currentPage, setCurrentPage] = useState("dashboard");
  const [currentSubPage, setCurrentSubPage] = useState("");
  const [activeTab, setActiveTab] = useState("produk");
  const [profileDropdownOpen, setProfileDropdownOpen] = useState(false);
  const [hoverSection, setHoverSection] = useState<string | null>(null);
  const [hoverY, setHoverY] = useState<number>(0);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [showDatabasePopup, setShowDatabasePopup] = useState(false);
  const [isLoadingTimeout, setIsLoadingTimeout] = useState(false);
  const hoverTimeoutRef = useRef<number | null>(null);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [profileEditMode, setProfileEditMode] = useState(false);
  const [profileFullName, setProfileFullName] = useState("");
  const [profileUsername, setProfileUsername] = useState("");
  const [profilePhone, setProfilePhone] = useState("");
  const [profileEmail, setProfileEmail] = useState("");
  const [profileSubmitting, setProfileSubmitting] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);

  // Password Change State
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordSubmitting, setPasswordSubmitting] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);
  const [showPasswords, setShowPasswords] = useState(false);

  const [managementPinNew, setManagementPinNew] = useState("");
  const [managementPinConfirm, setManagementPinConfirm] = useState("");
  const [managementPinSubmitting, setManagementPinSubmitting] = useState(false);
  const [managementPinMessage, setManagementPinMessage] = useState<string | null>(null);
  const [managementPinError, setManagementPinError] = useState<string | null>(null);
  const [showManagementPins, setShowManagementPins] = useState(false);

  const fullName = (user?.full_name as string) || user?.username || "";
  const initial = useMemo(() => getInitial(fullName || "?"), [fullName]);
  const avatarBg = useMemo(
    () => stringToColor(fullName || initial),
    [fullName, initial]
  );

  const [chartDataByTitle, setChartDataByTitle] = useState<
    Record<
      string,
      {
        labels: string[];
        values: number[];
        granularity: "tanggal" | "jam";
      }
    >
  >({});
  const [dashboardDateRange, setDashboardDateRange] = useState<{ start: Date; end: Date }>(() => {
    const end = new Date();
    const start = new Date();
    start.setDate(end.getDate() - 6);
    return { start, end };
  });

  const [ringkasanCabangRangeMode, setRingkasanCabangRangeMode] = useState<
    "day" | "week" | "month" | "custom"
  >("week");

  const [usageSummary, setUsageSummary] = useState<{
    x1: number;
    x2: number;
    selisih: number;
    top: { item_name: string; selisih: number; status: string }[];
  } | null>(null);
  const [usageRows, setUsageRows] = useState<
    { item_name: string; unit_name: string | null; x1: number; x2: number; selisih: number; status: string }[]
  >([]);
  const [usageLoading, setUsageLoading] = useState(false);
  const [usageError, setUsageError] = useState<string | null>(null);
  const [outletOptions, setOutletOptions] = useState<
    { id: string; name: string; code: string | null }[]
  >([]);
  const [outletLoading, setOutletLoading] = useState(false);
  const [outletError, setOutletError] = useState<string | null>(null);
  const [selectedOutletId, setSelectedOutletId] = useState<string | null>(null);
  const [usageMonth, setUsageMonth] = useState<string>(() => {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    return `${y}-${m}`;
  });

  const usageMonthOptions = useMemo(() => {
    const monthNames = Array.from({ length: 12 }, (_, idx) => {
      const date = new Date(2000, idx, 1);
      const label = date.toLocaleDateString("id-ID", { month: "long" });
      const value = String(idx + 1).padStart(2, "0");
      return { value, label };
    });
    return monthNames;
  }, []);

  const usageMonthYearOptions = useMemo(() => {
    const options: { value: string; label: string }[] = [];
    const startYear = 2020;
    const endYear = 2040;
    for (let y = startYear; y <= endYear; y++) {
      options.push({ value: String(y), label: String(y) });
    }
    return options;
  }, []);

  const [dashboardMetrics, setDashboardMetrics] = useState<{
    omzetHariIni: number;
    totalTransaksiHariIni: number;
    totalTransaksiSemua?: number;
    cabangTeramai: { name: string; code: string | null; omzet: number } | null;
    menuTerlaris: { name: string; totalQty: number } | null;
    latestTransactions: { id: string; outlet: string; menu: string; qty: number; total: number }[];
    outletRanking?: { id: string; name: string; code: string | null; omzet: number }[];
    menuRanking?: { id: string; name: string; totalQty: number }[];
  } | null>(null);
  const [dashboardMetricsLoading, setDashboardMetricsLoading] = useState(false);
  const [dashboardMetricsError, setDashboardMetricsError] = useState<string | null>(null);
  const [showOutletRankingModal, setShowOutletRankingModal] = useState(false);
  const [showMenuRankingModal, setShowMenuRankingModal] = useState(false);

  const handleExportUsageExcel = () => {
    if (!usageRows.length) return;

    const outletName =
      outletOptions.find((o) => o.id === selectedOutletId)?.name || "Semua Outlet";
    const headerRow = [
      ["Laporan Selisih Bahan"],
      [`Outlet: ${outletName}`],
      [`Periode: ${usageMonth}`],
      [],
      ["Bahan Baku", "Satuan", "X1 (Ideal)", "X2 (Aktual)", "Selisih (X1 - X2)", "Status"],
    ];

    const dataRows = usageRows.map((r) => [
      r.item_name,
      r.unit_name || "",
      r.x1,
      r.x2,
      r.selisih,
      r.status,
    ]);

    const worksheetData = [...headerRow, ...dataRows];
    const ws = XLSX.utils.aoa_to_sheet(worksheetData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Selisih Bahan");

    const safeOutlet = outletOptions.find((o) => o.id === selectedOutletId)?.code || "outlet";
    const fileName = `selisih_bahan_${safeOutlet}_${usageMonth}.xlsx`;
    XLSX.writeFile(wb, fileName);
  };

  const clearHoverTimeout = () => {
    if (hoverTimeoutRef.current !== null) {
      window.clearTimeout(hoverTimeoutRef.current);
      hoverTimeoutRef.current = null;
    }
  };

  const parseDateInput = (value: string) => {
    const parts = value.split("-").map((v) => Number(v));
    if (parts.length !== 3) return null;
    const [y, m, d] = parts;
    if (!y || !m || !d) return null;
    const dt = new Date(y, m - 1, d);
    if (Number.isNaN(dt.getTime())) return null;
    dt.setHours(0, 0, 0, 0);
    return dt;
  };

  // All useState hooks must be called before any conditional returns
  const [chartGranularityByTitle, setChartGranularityByTitle] = useState<
    Record<string, "tanggal" | "jam">
  >({
    Pendapatan: "tanggal",
    Pengeluaran: "tanggal",
    Pengembalian: "tanggal",
  });

  // Persist UI state so refresh keeps user on the same context
  const STORAGE_KEY = "dashboard_ui_state_v1";

  // All useEffect hooks must be called before any conditional returns
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const data = JSON.parse(raw) as {
        open?: boolean;
        expanded?: Record<string, boolean>;
        currentPage?: string;
        currentSubPage?: string;
        activeTab?: string;
      };

      const isDesktop = window.innerWidth >= 768; // md breakpoint
      if (isDesktop && typeof data.open === "boolean") {
        setOpen(data.open);
      } else {
        // Pada mobile, selalu mulai dengan sidebar tertutup untuk UX yang lebih baik
        setOpen(false);
      }

      if (data.expanded) setExpanded(data.expanded);
      if (data.currentPage) setCurrentPage(data.currentPage);
      if (typeof data.currentSubPage === "string")
        setCurrentSubPage(data.currentSubPage);
      if (typeof data.activeTab === "string") setActiveTab(data.activeTab);
    } catch {
      // ignore corrupted storage
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    try {
      const payload = JSON.stringify({
        open,
        expanded,
        currentPage,
        currentSubPage,
        activeTab,
      });
      window.localStorage.setItem(STORAGE_KEY, payload);
    } catch {
      // ignore storage failures (e.g., private mode)
    }
  }, [open, expanded, currentPage, currentSubPage, activeTab]);

  // Set currentPage berdasarkan parameter URL
  useEffect(() => {
    if (pageParam) {
      setCurrentPage(pageParam);
    }
  }, [pageParam]);

  // Check authentication and role, redirect appropriately
  useEffect(() => {
    if (!isLoading) {
      const role = (user?.role || "").toLowerCase().trim();
      // console.log("🔍 Dashboard role check:", { role, user, isLoading });
      
      const allowed = 
        role === "management" || 
        role === "super admin" || 
        role === "superadmin" ||
        role === "admin" ||
        role === "investor" ||
        role === ""; // Allow empty role as fallback (assume management)
      
      if (!user) {
        console.log("❌ No user, redirecting to login");
        router.push("/login");
      } else if (!allowed) {
        console.log("❌ Role not allowed:", role, "- redirecting to login");
        router.push("/login");
      } else {
        console.log("✅ Access granted for role:", role || "(empty - assumed management)");
      }
    }
  }, [user, isLoading, router]);

  useEffect(() => {
    if (currentPage !== "pin-sprint-dashboard") return;
    if (currentSubPage !== "Setting Pin Sprint Dashboard") return;
    setManagementPinNew("");
    setManagementPinConfirm("");
    setManagementPinMessage(null);
    setManagementPinError(null);
    setManagementPinSubmitting(false);
  }, [currentPage, currentSubPage]);

  const handleSaveManagementPin = async () => {
    setManagementPinMessage(null);
    setManagementPinError(null);

    const newPin = managementPinNew.trim();
    const confirmPin = managementPinConfirm.trim();

    if (!newPin || !confirmPin) {
      setManagementPinError("PIN baru dan konfirmasi wajib diisi");
      return;
    }
    if (!/^\d{6}$/.test(newPin) || !/^\d{6}$/.test(confirmPin)) {
      setManagementPinError("PIN harus 6 digit angka");
      return;
    }
    if (newPin !== confirmPin) {
      setManagementPinError("Konfirmasi PIN tidak sama");
      return;
    }

    setManagementPinSubmitting(true);
    try {
      const res = await fetch("/api/management-key", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ new_pin: newPin }),
      });
      const json = await res.json().catch(() => ({}));

      if (!res.ok || json?.success === false) {
        throw new Error(json?.message || json?.error || "Gagal menyimpan PIN");
      }

      setManagementPinMessage("PIN berhasil disimpan");
      setManagementPinNew("");
      setManagementPinConfirm("");
    } catch (e: any) {
      setManagementPinError(e?.message || "Gagal menyimpan PIN");
    } finally {
      setManagementPinSubmitting(false);
    }
  };

  // Helpers to format dates consistently
  const fmtDate = (d: Date) => {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  };
  const fmtHour = (d: Date) => `${d.getHours().toString().padStart(2, "0")}:00`;

  useEffect(() => {
    if (ringkasanCabangRangeMode === "custom") return;
    const now = new Date();
    now.setHours(0, 0, 0, 0);

    if (ringkasanCabangRangeMode === "day") {
      setDashboardDateRange({ start: now, end: now });
      return;
    }

    if (ringkasanCabangRangeMode === "week") {
      const day = now.getDay();
      const diffToMonday = (day + 6) % 7;
      const start = new Date(now);
      start.setDate(now.getDate() - diffToMonday);
      start.setHours(0, 0, 0, 0);
      const end = new Date(start);
      end.setDate(start.getDate() + 6);
      end.setHours(0, 0, 0, 0);
      setDashboardDateRange({ start, end });
      return;
    }

    const y = now.getFullYear();
    const m = now.getMonth();
    const start = new Date(y, m, 1);
    start.setHours(0, 0, 0, 0);
    const end = new Date(y, m + 1, 0);
    end.setHours(0, 0, 0, 0);
    setDashboardDateRange({ start, end });
  }, [ringkasanCabangRangeMode]);

  const [usageYearStr, usageMonthStr] = usageMonth.split("-");
  const fallbackNow = new Date();
  const selectedUsageYear =
    usageYearStr || String(fallbackNow.getFullYear());
  const selectedUsageMonth =
    usageMonthStr || String(fallbackNow.getMonth() + 1).padStart(2, "0");

  // Build a sequence of labels for a date range
  const buildLabels = (granularity: "tanggal" | "jam") => {
    if (granularity === "tanggal") {
      const labels: string[] = [];
      const start = new Date(dashboardDateRange.start);
      const end = new Date(dashboardDateRange.end);
      for (let dt = new Date(start); dt <= end; dt.setDate(dt.getDate() + 1)) {
        labels.push(fmtDate(new Date(dt)));
      }
      return labels;
    }
    // last 24 hours
    const labels: string[] = [];
    const end = new Date(dashboardDateRange.end);
    const start = new Date(end);
    start.setHours(end.getHours() - 23, 0, 0, 0);
    for (let h = 0; h < 24; h++) {
      const d = new Date(start);
      d.setHours(start.getHours() + h);
      labels.push(fmtHour(d));
    }
    return labels;
  };

  // Fetch and aggregate data per chart title
  const fetchChartData = async (
    title: "Pendapatan" | "Pengeluaran" | "Pembelian",
    granularity: "tanggal" | "jam"
  ) => {
    try {
      const labels = buildLabels(granularity);
      const bucket = new Map(labels.map((l) => [l, 0] as [string, number]));

      const params = new URLSearchParams();
      params.append("page", "1");
      params.append("limit", "200");
      if (granularity === "tanggal") {
        params.append("start_date", fmtDate(dashboardDateRange.start));
        params.append("end_date", fmtDate(dashboardDateRange.end));
      } else {
        // for hour view, still pass start/end date covering the end day
        const start = new Date(dashboardDateRange.end);
        start.setHours(start.getHours() - 23, 0, 0, 0);
        params.append("start_date", fmtDate(start));
        params.append("end_date", fmtDate(dashboardDateRange.end));
      }

      let url = "";
      if (title === "Pendapatan") url = `/api/laporan-penjualan?${params.toString()}`;
      if (title === "Pengeluaran") url = `/api/expense`;
      if (title === "Pembelian") url = `/api/laporan-pembelian?${params.toString()}`;

      const res = await fetch(url);
      const json = await res.json().catch(() => ({}));
      const rows: any[] = Array.isArray(json?.data) ? json.data : Array.isArray(json) ? json : [];

      rows.forEach((r) => {
        const ts = r.created_at || r.purchase_date || r.incurred_at || r.date || r.timestamp;
        if (!ts) return;
        const d = new Date(ts);
        const key = granularity === "tanggal" ? fmtDate(d) : fmtHour(d);
        if (!bucket.has(key)) return;
        const amount =
          Number(r.total_amount ?? r.amount ?? r.total ?? 0) || 0;
        bucket.set(key, (bucket.get(key) || 0) + amount);
      });

      const values = labels.map((l) => bucket.get(l) || 0);
      setChartDataByTitle((m) => ({
        ...m,
        [title]: { labels, values, granularity },
      }));
    } catch {
      // ignore fetch errors for dashboard chart
    }
  };

  // Load charts when entering dashboard or toggling granularity
  useEffect(() => {
    if (currentPage !== "dashboard") return;
    if (!selectedOutletId) return;
    const titles: ("Pendapatan" | "Pengeluaran" | "Pembelian")[] = [
      "Pendapatan",
      "Pengeluaran",
      "Pembelian",
    ];
    titles.forEach((t) => {
      const g = chartGranularityByTitle[t] ?? "tanggal";
      fetchChartData(t, g);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentPage, dashboardDateRange, chartGranularityByTitle]);

  useEffect(() => {
    if (currentPage !== "dashboard") return;
    setOutletLoading(true);
    setOutletError(null);
    const run = async () => {
      try {
        const res = await fetch(`/api/outlet?page=1&limit=100`);
        const json = await res.json().catch(() => ({}));
        if (!res.ok || json?.success === false) {
          throw new Error(json?.error || json?.message || "Gagal memuat outlet");
        }
        const rows: any[] = Array.isArray(json?.data) ? json.data : [];
        const opts = rows.map((r) => ({
          id: r.id as string,
          name: (r.name as string) || "Tanpa Nama",
          code: (r.code as string) || null,
        }));
        setOutletOptions(opts);
        if (!selectedOutletId && opts.length > 0) {
          setSelectedOutletId(opts[0].id);
        }
      } catch (e: any) {
        setOutletError(e?.message || "Gagal memuat outlet");
        setOutletOptions([]);
      } finally {
        setOutletLoading(false);
      }
    };
    run();
  }, [currentPage, selectedOutletId]);

  useEffect(() => {
    if (currentPage !== "dashboard") return;
    if (!selectedOutletId) return;
    setUsageLoading(true);
    setUsageError(null);
    const bulan = usageMonth;
    const run = async () => {
      try {
        const outletQuery = `&outlet_id=${encodeURIComponent(
          selectedOutletId as string
        )}`;
        const res = await fetch(`/api/usage?bulan=${bulan}${outletQuery}`);
        const json = await res.json().catch(() => ({}));
        if (res.status === 401) {
          throw new Error(
            json?.message ||
              "Sesi login sudah berakhir. Silakan login ulang untuk melihat selisih bahan."
          );
        }
        if (!res.ok || json?.success === false) {
          throw new Error(json?.message || "Gagal memuat selisih bahan");
        }
        const rows: any[] = Array.isArray(json?.data) ? json.data : [];
        const sum = (key: "x1" | "x2" | "selisih") =>
          rows.reduce((acc, r) => acc + (Number(r?.[key]) || 0), 0);
        setUsageSummary({
          x1: sum("x1"),
          x2: sum("x2"),
          selisih: sum("selisih"),
          top: rows.slice(0, 5).map((r) => ({
            item_name: r.item_name,
            selisih: Number(r.selisih) || 0,
            status: r.status as string,
          })),
        });
        setUsageRows(
          rows.map((r) => ({
            item_name: r.item_name as string,
            unit_name: (r.unit_name as string) || null,
            x1: Number(r.x1) || 0,
            x2: Number(r.x2) || 0,
            selisih: Number(r.selisih) || 0,
            status: (r.status as string) || "",
          }))
        );
      } catch (e: any) {
        setUsageError(e?.message || "Gagal memuat selisih bahan");
        setUsageSummary(null);
        setUsageRows([]);
      } finally {
        setUsageLoading(false);
      }
    };
    run();
  }, [currentPage, usageMonth, selectedOutletId]);

  // Load high-level dashboard metrics (omzet hari ini, cabang teramai, dsb.)
  useEffect(() => {
    if (currentPage !== "dashboard") return;
    setDashboardMetricsLoading(true);
    setDashboardMetricsError(null);
    (async () => {
      try {
        const params = new URLSearchParams();
        params.set("start_date", fmtDate(dashboardDateRange.start));
        params.set("end_date", fmtDate(dashboardDateRange.end));
        const res = await fetch(`/api/dashboard/overview?${params.toString()}`);
        const json = await res.json().catch(() => ({}));
        if (!res.ok || json?.success === false) {
          throw new Error(json?.error || 'Gagal memuat ringkasan dashboard');
        }
        setDashboardMetrics(json.data || null);
      } catch (e: any) {
        setDashboardMetricsError(e?.message || 'Gagal memuat ringkasan dashboard');
        setDashboardMetrics(null);
      } finally {
        setDashboardMetricsLoading(false);
      }
    })();
  }, [currentPage, dashboardDateRange]);
  // Timeout for loading state
  useEffect(() => {
    const timeout = setTimeout(() => {
      setIsLoadingTimeout(true);
    }, 3000); // 3 seconds timeout

    return () => clearTimeout(timeout);
  }, []);

  const sections = useMemo(
    () => [
      {
        key: "dashboard",
        title: "Dasbor",
        icon: <HomeIcon className="w-5 h-5" />,
        badge: "13 Hari",
        items: [] as string[],
      },
      {
        key: "produk",
        title: "Produk",
        icon: <PackageIcon className="w-5 h-5" />,
        items: [
          "Produk",
        ],
      },
      {
        key: "transaksi",
        title: "Transaksi & Pembayaran",
        icon: <ReceiptIcon className="w-5 h-5" />,
        items: [
          "Transaction",
        ],
      },
      {
        key: "recipe",
        title: "Recipe Management",
        icon: <TagIcon className="w-5 h-5" />,
        items: [
          "Recipe",
        ],
      },
      {
        key: "pelanggan",
        title: "Pelanggan",
        icon: <UsersIcon className="w-5 h-5" />,
        items: ["Pelanggan", "Supplier"],
      },
      {
        key: "kepegawaian",
        title: "Kepegawaian",
        icon: <ClockIcon className="w-5 h-5" />,
        items: ["Absensi Karyawan"],
      },
      {
        key: "outlet-crud",
        title: "CRUD Akun Outlet",
        icon: <BuildingIcon className="w-5 h-5" />,
        items: ["Kelola Outlet"],
      },
      {
        key: "laporan",
        title: "Laporan & Pembukuan",
        icon: <ReceiptIcon className="w-5 h-5" />,
        items: [
          "Riwayat Laporan Pembelian Outlet",
          "Riwayat Laporan Penjualan Outlet",
          "Riwayat Laporan Penjualan WH",
          "Riwayat Laporan Pembelian WH",
          "Laporan Laba Rugi",
          "Riwayat Laporan L/R Bulanan",
        ],
      },
      {
        key: "operasional",
        title: "Maintenance/Teknisi Ops",
        icon: <ShoppingBagIcon className="w-5 h-5" />,
        items: ["Approval Petty Cash", "History Petty Cash", "Rekening Bank Petty Cash"],
      },
      {
        key: "warehouse",
        title: "Warehouse",
        icon: <ShoppingBagIcon className="w-5 h-5" />,
        items: ["Rekening Bank Transaksi Warehouse"],
      },
      {
        key: "data-master",
        title: "Manajemen Akun",
        icon: <UserIcon className="w-5 h-5" />,
        items: ["User"],
      },
      {
        key: "pin-sprint-dashboard",
        title: "Setting Pin Sprint Dashboard",
        icon: <SettingsIcon className="w-5 h-5" />,
        items: [] as string[],
      },
      {
        key: "recycle-bin",
        title: "Recycle Bin",
        icon: <TrashIcon className="w-5 h-5" />,
        items: [] as string[],
      },
      {
        key: "info-bantuan",
        title: "Info & Bantuan",
        icon: <InfoIcon className="w-5 h-5" />,
        items: [] as string[],
      },
    ],
    []
  );

  // Conditional returns after all hooks
  if (isLoading && !isLoadingTimeout) {
    return (
      <div className="min-h-screen bg-[#f5f7fb] flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#1283e3] mx-auto mb-4"></div>
          <p className="text-gray-600 mb-4">Memuat...</p>
        </div>
      </div>
    );
  }

 

  return (
    <div className="min-h-screen bg-[#f5f7fb] text-[#212121]">
      {/* TOPBAR */}
      <div
        className={`sticky top-0 z-30 h-14 bg-[#1283e3] text-white flex items-center px-2 sm:px-4 shadow transition-[margin] duration-300 ease-in-out ${
          open ? "md:ml-72" : "md:ml-16"
        }`}
      >
        <button
          aria-label="menu"
          className="mr-2 sm:mr-3"
          onClick={() => setOpen(!open)}
        >
          <MenuIcon className="w-5 h-5 sm:w-6 sm:h-6" />
        </button>
        <div
          className={`font-semibold text-sm sm:text-lg lg:text-xl truncate flex-1 min-w-0 ${
            open ? "hidden md:block" : ""
          }`}
        >
          {currentPage === "dashboard" && "Dasbor"}
          {currentPage === "produk" &&
            currentSubPage === "Produk" &&
            "Katalog Produk / Daftar Produk"}
          {currentPage === "produk" &&
            currentSubPage === "Kategori" &&
            "Katalog Produk / Grup Produk"}
          {currentPage === "produk" &&
            currentSubPage === "Promo" &&
            "Katalog Produk / Promo Produk"}
          {currentPage === "produk" &&
            currentSubPage === "Brand" &&
            "Katalog Produk / Product Others"}
          {currentPage === "produk" &&
            currentSubPage === "Inventori" &&
            "Produk & Inventori / Inventori"}
          {currentPage === "produk" &&
            !["Produk", "Kategori", "Promo", "Brand", "Inventori"].includes(
              currentSubPage
            ) &&
            `Produk & Inventori / ${currentSubPage}`}
          {currentPage === "transaksi" &&
            currentSubPage?.startsWith("Penjualan:") &&
            `Penjualan / ${currentSubPage.split(":")[1]}`}
          {currentPage === "transaksi" &&
            currentSubPage?.startsWith("Pendapatan/Pengeluaran:") &&
            `Income & Expense / ${currentSubPage.split(":")[1]}`}
          {currentPage === "transaksi" &&
            currentSubPage === "Transaction" &&
            "Transaksi & Pembayaran / Transaction"}
          {currentPage === "pelanggan" &&
            (currentSubPage === "Tipe Pelanggan"
              ? "Pelanggan / Tipe Pelanggan"
              : "Pelanggan / Pelanggan")}
          {currentPage === "kepegawaian" &&
            currentSubPage === "Absensi Karyawan" &&
            "Kepegawaian / Absensi Karyawan"}
          {currentPage === "recipe" &&
            currentSubPage === "Recipe" &&
            "Recipe Management / Recipe"}
          {/* Laporan titles removed */}
          {currentPage === "outlet-crud" &&
            currentSubPage === "Kelola Outlet" &&
            "CRUD Akun Outlet / Kelola Outlet"}
          {currentPage === "laporan" &&
            currentSubPage === "Riwayat Laporan Pembelian Outlet" &&
            "Laporan & Pembukuan / Riwayat Laporan Pembelian Outlet"}
          {currentPage === "laporan" &&
            currentSubPage === "Riwayat Laporan Penjualan Outlet" &&
            "Laporan & Pembukuan / Riwayat Laporan Penjualan Outlet"}
          {currentPage === "laporan" &&
            currentSubPage === "Riwayat Laporan Penjualan WH" &&
            "Laporan & Pembukuan / Riwayat Laporan Penjualan WH"}
          {currentPage === "laporan" &&
            currentSubPage === "Riwayat Laporan Pembelian WH" &&
            "Laporan & Pembukuan / Riwayat Laporan Pembelian WH"}
          {currentPage === "laporan" &&
            currentSubPage === "Laporan Laba Rugi" &&
            "Laporan & Pembukuan / Laporan Laba Rugi"}
          {currentPage === "laporan" &&
            currentSubPage === "Riwayat Laporan L/R Bulanan" &&
            "Laporan & Pembukuan / Riwayat Laporan L/R Bulanan"}
          
          {currentPage === "master-data" &&
            "Master Data Management"}
          {currentPage === "data-master" &&
            currentSubPage === "User" &&
            "Data Master / User"}
          {currentPage === "data-master" &&
            currentSubPage === "Role" &&
            "Data Master / Role"}
          {currentPage === "data-master" &&
            currentSubPage === "Permissions" &&
            "Data Master / Permissions"}
          {currentPage === "data-master" &&
            currentSubPage === "Tenant" &&
            "Data Master / Tenant"}
          {currentPage === "pin-sprint-dashboard" &&
            currentSubPage === "Setting Pin Sprint Dashboard" &&
            "Setting Pin Sprint Dashboard"}
          {currentPage === "recycle-bin" &&
            "Recycle Bin"}
          {currentPage === "operasional" &&
            (currentSubPage === "Approval Petty Cash"
              ? "Maintenance/Teknisi Ops / Approval Petty Cash"
              : currentSubPage === "History Petty Cash"
              ? "Maintenance/Teknisi Ops / History Petty Cash"
              : currentSubPage === "Rekening Bank Petty Cash"
              ? "Maintenance/Teknisi Ops / Rekening Bank Petty Cash"
              : "Maintenance/Teknisi Ops")}
          {currentPage === "warehouse" &&
            (currentSubPage === "Rekening Bank Transaksi Warehouse"
              ? "Warehouse / Rekening Bank Transaksi Warehouse"
              : "Warehouse")}
          {currentPage === "inventory" &&
            "Inventory Management"}
        </div>
        <div
          className={`ml-auto items-center gap-1 sm:gap-2 lg:gap-4 ${
            open ? "hidden md:flex" : "flex"
          }`}
        >
          {/* Pencari Pintar pill - hidden on mobile */}
          <button
            onClick={() => {
              setSearchOpen(true);
              setTimeout(() => {
                const el = document.getElementById("smart-search-input");
                el?.focus();
              }, 0);
            }}
            className="hidden lg:flex items-center gap-2 bg-white/20 rounded-full h-9 pl-3 pr-4 hover:bg-white/30 active:scale-95 transition-all duration-200 ease-out"
          >
            <SearchIcon className="w-4 h-4 text-white/95" />
            <span className="text-white font-semibold">Pencari Pintar</span>
          </button>
          {/* Search icon for mobile */}
          <button
            onClick={() => {
              setSearchOpen(true);
              setTimeout(() => {
                const el = document.getElementById("smart-search-input");
                el?.focus();
              }, 0);
            }}
            className="lg:hidden p-1 hover:bg-white/20 active:scale-95 rounded transition-all duration-200 ease-out"
          >
            <SearchIcon className="w-5 h-5" />
          </button>
          
          {/* Signal Indicator */}
          <PinSignal showLatency={true} className="ml-2" />
        </div>
      </div>

      {/* Account pill and dropdown removed per request */}

      {/* Mobile Overlay */}
      {open && (
        <div
          className="fixed inset-0 bg-black/50 z-20 md:hidden"
          onClick={() => setOpen(false)}
        />
      )}

      {/* SIDEBAR */}
      <div
        className={`fixed inset-y-0 left-0 ${
          open ? "w-72" : "w-16"
        } bg-white border-r border-[#e6eef7] transition-all duration-300 ease-in-out z-30 ${
          open ? "translate-x-0" : "-translate-x-full"
        } md:translate-x-0`}
      >
        {open ? (
          <div className="h-full flex flex-col">
            <div className="px-4 pt-4 mb-3">
              <div className="bg-gradient-to-r from-[#1283e3] via-[#0f6bb8] to-[#1283e3] bg-[length:200%_100%] animate-gradient-shift text-white rounded-2xl p-3 shadow-lg transition-all duration-500 ease-in-out">
                <button
                  className="w-full flex items-center justify-between transition-all duration-300 ease-in-out hover:bg-white/10 rounded-xl p-2 cursor-pointer"
                  onClick={() => setProfileDropdownOpen(!profileDropdownOpen)}
                >
                  <div className="flex-1 text-center">
                    <div className="font-semibold leading-tight transition-colors duration-300">
                      {(user?.full_name || user?.username) ?? "-"}
                    </div>
                    <div className="text-xs opacity-90 transition-opacity duration-300">
                      Investor
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <div
                      className="w-10 h-10 rounded-full flex items-center justify-center ring-2 ring-white/40 shadow-md transition-all duration-300 hover:ring-white/60 hover:shadow-lg"
                      style={{ backgroundColor: avatarBg }}
                    >
                      <span className="text-white font-bold transition-transform duration-300">{initial}</span>
                    </div>
                    <ChevronDownIcon
                      className={`w-4 h-4 transition-all duration-300 ease-in-out ${
                        profileDropdownOpen ? "rotate-180" : ""
                      }`}
                    />
                  </div>
                </button>

                {/* Profile Dropdown Menu */}
                <div
                  className={`${profileDropdownOpen ? "mt-3" : "mt-0"} overflow-hidden smooth-dropdown ${
                    profileDropdownOpen
                      ? "max-h-96 opacity-100"
                      : "max-h-0 opacity-0"
                  }`}
                >
                  <div className="bg-white/10 rounded-lg p-2 space-y-1">
                    <button
                      onClick={() => {
                        // init profile form value ketika modal dibuka
                        setProfileUsername(user?.username || "");
                        setProfilePhone(user?.phone || "");
                        setProfileEmail(user?.email || "");
                        setProfileEditMode(false);
                        setProfileError(null);
                        setShowProfileModal(true);
                        setProfileDropdownOpen(false);
                      }}
                      className="w-full flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-white/20 transition-all duration-200 ease-in-out text-left cursor-pointer"
                    >
                      <UserIcon className="w-4 h-4" />
                      <span>Profil</span>
                    </button>
                    <button
                      onClick={() => {
                        setNewPassword("");
                        setConfirmPassword("");
                        setPasswordError(null);
                        setPasswordSuccess(null);
                        setShowPasswordModal(true);
                        setProfileDropdownOpen(false);
                      }}
                      className="w-full flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-white/20 transition-all duration-200 ease-in-out text-left cursor-pointer"
                    >
                      <LockIcon className="w-4 h-4" />
                      <span>Ubah Password</span>
                    </button>
                    <button
                      onClick={() => setShowLogoutConfirm(true)}
                      className="w-full flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-red-500/20 transition-all duration-200 ease-in-out text-left cursor-pointer text-red-200"
                    >
                      <LogoutIcon className="w-4 h-4" />
                      <span>Keluar</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>

            
            <div className="px-4 text-sm text-[#1c2331] overflow-y-auto flex-1 pr-3 scroll-smooth">
              {sections.map((section) => (
                <div key={section.key} className="mb-3">
                  {section.key === "dashboard" ? (
                    <>
                      <button
                        className={`w-full flex items-center justify-between rounded-xl px-3 py-3 mb-2 transition-all duration-200 ease-in-out ${
                          currentPage === "dashboard"
                            ? "bg-[#eef5ff] text-[#1283e3]"
                            : "text-[#1d2430]/90 hover:bg-[#e9f6ff]"
                        }`}
                        onClick={() => {
                          setCurrentPage("dashboard");
                          setCurrentSubPage("");
                          setActiveTab("produk");
                        }}
                        aria-current={
                          currentPage === "dashboard" ? "page" : undefined
                        }
                      >
                        <div className="flex items-center gap-3">
                          <HomeIcon className="w-5 h-5" />
                          <span className="font-medium">Dasbor</span>
                        </div>
                      </button>
                      <div className="h-px bg-[#eef2f7] my-2 mx-1 rounded"></div>
                    </>
                  ) : section.key === "pelanggan" ? (
                    <button
                      className={`w-full flex items-center justify-between px-2 py-2 rounded-xl transition-all duration-200 ease-in-out ${
                        currentPage === "pelanggan"
                          ? "bg-[#e9f6ff] text-[#1283e3]"
                          : "hover:bg-[#f2f7ff]"
                      }`}
                      onClick={() => {
                        setCurrentPage("pelanggan");
                        setCurrentSubPage("Pelanggan");
                      }}
                      aria-current={
                        currentPage === "pelanggan" ? "page" : undefined
                      }
                    >
                      <span className="flex items-center gap-3">
                        <span>{section.icon}</span>
                        <span className="font-medium">{section.title}</span>
                      </span>
                    </button>
                  ) : section.key === "pin-sprint-dashboard" ? (
                    <button
                      className={`w-full flex items-center justify-between px-2 py-2 rounded-xl transition-all duration-200 ease-in-out ${
                        currentPage === "pin-sprint-dashboard"
                          ? "bg-[#e9f6ff] text-[#1283e3]"
                          : "hover:bg-[#f2f7ff]"
                      }`}
                      onClick={() => {
                        setCurrentPage("pin-sprint-dashboard");
                        setCurrentSubPage("Setting Pin Sprint Dashboard");
                      }}
                      aria-current={
                        currentPage === "pin-sprint-dashboard" ? "page" : undefined
                      }
                    >
                      <span className="flex items-center gap-3">
                        <span>{section.icon}</span>
                        <span className="font-medium">{section.title}</span>
                      </span>
                    </button>
                  ) : section.key === "recycle-bin" ? (
                    <button
                      className={`w-full flex items-center justify-between px-2 py-2 rounded-xl transition-all duration-200 ease-in-out ${
                        currentPage === "recycle-bin"
                          ? "bg-[#e9f6ff] text-[#1283e3]"
                          : "hover:bg-[#f2f7ff]"
                      }`}
                      onClick={() => {
                        setCurrentPage("recycle-bin");
                        setCurrentSubPage("");
                      }}
                    >
                      <span className="flex items-center gap-3">
                        <span>{section.icon}</span>
                        <span className="font-medium">{section.title}</span>
                      </span>
                    </button>
                  ) : section.key === "info-bantuan" ? (
                    <button
                      className="w-full flex items-center justify-between px-2 py-2 rounded-xl transition-all duration-200 ease-in-out hover:bg-[#f2f7ff]"
                      onClick={() => {
                        router.push("/dashboard/info-bantuan");
                      }}
                    >
                      <span className="flex items-center gap-3">
                        <span>{section.icon}</span>
                        <span className="font-medium">{section.title}</span>
                      </span>
                    </button>
                  ) : (
                    <button
                      className="w-full flex items-center justify-between px-2 py-2 hover:bg-[#f2f7ff] rounded-xl transition-all duration-200 ease-in-out"
                      onClick={() =>
                        setExpanded((s) => ({
                          ...s,
                          [section.key]: !s[section.key],
                        }))
                      }
                    >
                      <span className="flex items-center gap-3">
                        <span>{section.icon}</span>
                        <span className="font-medium">{section.title}</span>
                      </span>
                      <ChevronDownIcon
                        className={`w-4 h-4 chevron-smooth ${
                          expanded[section.key] ? "rotate-180" : ""
                        }`}
                      />
                    </button>
                  )}
                  {section.items.length > 0 &&
                    section.key !== "pelanggan" &&
                    section.key !== "dashboard" && (
                      <div
                        className={`rounded-2xl border border-[#edf1f6] bg-[#f6f7f9] ${
                          expanded[section.key]
                            ? "max-h-[800px] opacity-100"
                            : "max-h-0 opacity-0"
                        } overflow-hidden smooth-dropdown`}
                      >
                        <ul className="py-2">
                          {section.items.map((item, index) => {
                            const isLocked = false;
                            const isActive =
                              item === "Produk"
                                ? currentPage === section.key &&
                                  [
                                    "Produk",
                                    "Kategori",
                                    "Paket",
                                    "Brand",
                                  ].includes(currentSubPage)
                                : currentPage === section.key &&
                                  (currentSubPage === item ||
                                    (item === "Penjualan" &&
                                      currentSubPage.startsWith("Penjualan")) ||
                                    (item === "Pendapatan/Pengeluaran" &&
                                      currentSubPage.startsWith(
                                        "Pendapatan/Pengeluaran"
                                      )));
                            return (
                              <li
                                key={item}
                                className={`px-4 h-12 flex items-center justify-between rounded-lg mb-2 last:mb-0 text-[15px] smooth-hover dropdown-item 
                            ${
                              isLocked
                                ? "text-[#a0a8b3] bg-white cursor-not-allowed"
                                : "cursor-pointer hover:bg-[#e9f6ff] hover:text-[#1283e3]"
                            }
                            ${
                              isActive && !isLocked
                                ? "bg-[#e9f6ff] text-[#1283e3] font-medium"
                                : ""
                            }
                          `}
                                onClick={() => {
                                  if (isLocked) return;
                                  setCurrentPage(section.key);
                                  setCurrentSubPage(
                                    item === "Penjualan"
                                      ? "Penjualan:Pesanan Butuh Diproses"
                                      : item === "Pendapatan/Pengeluaran"
                                      ? "Pendapatan/Pengeluaran:Transaksi"
                                      : item
                                  );
                                  if (item === "Produk") setActiveTab("produk");
                                }}
                              >
                                <span>{item}</span>
                                {/* no lock icon */}
                              </li>
                            );
                          })}
                        </ul>
                      </div>
                    )}
                </div>
              ))}

              
            </div>
            {/* ResetFitur pinned at the very bottom of expanded sidebar */}
            <ResetFitur />
          </div>
        ) : (
          <div className="h-full flex flex-col items-center py-3 gap-1 relative">
            <div
              className="w-12 h-12 rounded-full mb-2 cursor-pointer transition-colors flex items-center justify-center ring-2 ring-[#e6eef7]"
              style={{ backgroundColor: avatarBg }}
              onMouseEnter={(e) => {
                clearHoverTimeout();
                const rect = (
                  e.currentTarget as HTMLDivElement
                ).getBoundingClientRect();
                setHoverY(rect.top + rect.height / 2);
                setHoverSection("profile");
              }}
              onMouseLeave={() => {
                clearHoverTimeout();
                hoverTimeoutRef.current = window.setTimeout(() => {
                  setHoverSection((prev) => (prev === "profile" ? null : prev));
                }, 180);
              }}
            >
              <span className="text-white font-bold">{initial}</span>
            </div>
            {sections.map((section) => (
              <button
                key={section.key}
                className={`w-12 h-12 flex items-center justify-center rounded-lg hover:bg-[#f2f7ff] ${
                  currentPage === section.key
                    ? "bg-[#e9f6ff] text-[#1283e3]"
                    : "text-[#1d2430]"
                }`}
                onMouseEnter={(e) => {
                  clearHoverTimeout();
                  const rect = (
                    e.currentTarget as HTMLButtonElement
                  ).getBoundingClientRect();
                  setHoverY(rect.top + rect.height / 2);
                  if (section.items.length > 0) setHoverSection(section.key);
                }}
                onMouseLeave={() => {
                  clearHoverTimeout();
                  hoverTimeoutRef.current = window.setTimeout(() => {
                    setHoverSection((prev) =>
                      prev === section.key ? null : prev
                    );
                  }, 180);
                }}
                onClick={() => {
                  if (section.key === "dashboard") {
                    setCurrentPage("dashboard");
                    setCurrentSubPage("");
                    setActiveTab("produk");
                    return;
                  }
                  if (section.key === "pelanggan") {
                    setCurrentPage("pelanggan");
                    setCurrentSubPage("Pelanggan");
                    return;
                  }
                  if (section.key === "pin-sprint-dashboard") {
                    setCurrentPage("pin-sprint-dashboard");
                    setCurrentSubPage("Setting Pin Sprint Dashboard");
                    setOpen(true);
                    return;
                  }
                  if (section.key === "recycle-bin") {
                    setCurrentPage("recycle-bin");
                    setCurrentSubPage("");
                    setOpen(true);
                    return;
                  }
                  if (section.key === "info-bantuan") {
                    router.push("/dashboard/info-bantuan");
                    return;
                  }
                  setOpen(true);
                  setExpanded((s) => ({ ...s, [section.key]: true }));
                }}
                aria-label={section.title}
              >
                <span className="scale-110">{section.icon}</span>
              </button>
            ))}
            {hoverSection && (
              <div
                className="fixed left-16 z-30"
                onMouseEnter={() => {
                  clearHoverTimeout();
                  if (hoverSection) setHoverSection(hoverSection);
                }}
                onMouseLeave={() => {
                  clearHoverTimeout();
                  hoverTimeoutRef.current = window.setTimeout(
                    () => setHoverSection(null),
                    120
                  );
                }}
                style={{ top: Math.max(56, hoverY - 120) }}
              >
                <div className="w-64 bg-white rounded-2xl shadow-xl border border-[#e7eef7] overflow-hidden popover-panel">
                  {hoverSection === "profile" ? (
                    <div className="py-2">
                      <div className="px-4 py-3 border-b border-[#eef2f7]">
                        <div className="font-semibold text-[#1d2430]">
                          {(user?.full_name || user?.username) ?? "-"}
                        </div>
                        <div className="text-sm text-[#7b8595]">Management</div>
                      </div>
                      <ul className="py-2">
                        <li className="px-4 h-11 flex items-center gap-3 text-[15px] hover:bg-[#f2f7ff] cursor-pointer popover-item">
                          <UserIcon className="w-4 h-4" />
                          <span>Profil</span>
                        </li>
                        <li
                          className="px-4 h-11 flex items-center gap-3 text-[15px] hover:bg-[#f2f7ff] cursor-pointer popover-item"
                          onClick={() => {
                            setNewPassword("");
                            setConfirmPassword("");
                            setPasswordError(null);
                            setPasswordSuccess(null);
                            setShowPasswordModal(true);
                            setHoverSection(null);
                          }}
                        >
                          <LockIcon className="w-4 h-4" />
                          <span>Ubah Password</span>
                        </li>
                        <li
                          className="px-4 h-11 flex items-center gap-3 text-[15px] hover:bg-red-50 cursor-pointer popover-item text-red-600"
                          onClick={() => {
                            setHoverSection(null);
                            setShowLogoutConfirm(true);
                          }}
                        >
                          <LogoutIcon className="w-4 h-4" />
                          <span>Keluar</span>
                        </li>
                      </ul>
                    </div>
                  ) : (
                    <ul className="py-2">
                      {sections
                        .find((s) => s.key === hoverSection)
                        ?.items.map((item) => (
                          <li
                            key={item}
                            className="px-4 h-11 flex items-center justify-between text-[15px] hover:bg-[#f2f7ff] cursor-pointer popover-item"
                            onClick={() => {
                              setCurrentPage(hoverSection);
                              setCurrentSubPage(
                                item === "Penjualan"
                                  ? "Penjualan:Pesanan Butuh Diproses"
                                  : item === "Pendapatan/Pengeluaran"
                                  ? "Pendapatan/Pengeluaran:Transaksi"
                                  : item
                              );
                              if (item === "Produk") setActiveTab("produk");
                              setExpanded((s) => ({
                                ...s,
                                [hoverSection]: true,
                              }));
                              setHoverSection(null);
                            }}
                          >
                            {item}
                          </li>
                        ))}
                    </ul>
                  )}
                </div>
              </div>
            )}
            {/* ResetFitur compact at bottom of collapsed sidebar */}
            <ResetFitur compact />
          </div>
        )}
      </div>

      {/* CONTENT */}
      <div
        className={`p-2 sm:p-4 md:p-6 transition-[margin] duration-300 ease-in-out ${
          open ? "md:ml-72" : "md:ml-16"
        }`}
      >
        {/* Render different pages based on current selection */}
        {currentPage === "dashboard" && (
          <>
            {/* Header row */}
            <div className="flex flex-col sm:flex-row sm:items-center mb-4 gap-2">
              <h2 className="text-lg sm:text-xl font-semibold">
                Ringkasan Cabang
              </h2>
              <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
                <div className="inline-flex rounded-lg border border-gray-200 bg-white overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setRingkasanCabangRangeMode("day")}
                    className={`px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                      ringkasanCabangRangeMode === "day"
                        ? "bg-[#1283e3] text-white"
                        : "text-gray-700 hover:bg-gray-50"
                    }`}
                  >
                    Day
                  </button>
                  <button
                    type="button"
                    onClick={() => setRingkasanCabangRangeMode("week")}
                    className={`px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                      ringkasanCabangRangeMode === "week"
                        ? "bg-[#1283e3] text-white"
                        : "text-gray-700 hover:bg-gray-50"
                    }`}
                  >
                    Week
                  </button>
                  <button
                    type="button"
                    onClick={() => setRingkasanCabangRangeMode("month")}
                    className={`px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                      ringkasanCabangRangeMode === "month"
                        ? "bg-[#1283e3] text-white"
                        : "text-gray-700 hover:bg-gray-50"
                    }`}
                  >
                    Bulan
                  </button>
                  <button
                    type="button"
                    onClick={() => setRingkasanCabangRangeMode("custom")}
                    className={`px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                      ringkasanCabangRangeMode === "custom"
                        ? "bg-[#1283e3] text-white"
                        : "text-gray-700 hover:bg-gray-50"
                    }`}
                  >
                    Custom
                  </button>
                </div>

                {ringkasanCabangRangeMode === "custom" && (
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-gray-600">Dari:</span>
                    <input
                      type="date"
                      value={fmtDate(dashboardDateRange.start)}
                      onChange={(e) => {
                        const dt = parseDateInput(e.target.value);
                        if (!dt) return;
                        setDashboardDateRange((prev) => {
                          const end = prev.end;
                          return dt > end ? { start: dt, end: dt } : { start: dt, end };
                        });
                      }}
                      className="px-2 py-1.5 border border-gray-200 rounded-md text-xs"
                    />
                    <span className="text-xs text-gray-600">Sampai:</span>
                    <input
                      type="date"
                      value={fmtDate(dashboardDateRange.end)}
                      onChange={(e) => {
                        const dt = parseDateInput(e.target.value);
                        if (!dt) return;
                        setDashboardDateRange((prev) => {
                          const start = prev.start;
                          return dt < start ? { start: dt, end: dt } : { start, end: dt };
                        });
                      }}
                      className="px-2 py-1.5 border border-gray-200 rounded-md text-xs"
                    />
                  </div>
                )}
              </div>
            </div>

            {/* Top metric cards (layout mirip wireframe kedua) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-4">
              <div className="bg-white rounded-xl border border-[#e6eef7] p-4 flex flex-col gap-1">
                <div className="text-xs text-[#6b7486] uppercase tracking-wide">Omzet</div>
                <div className="text-2xl font-semibold text-[#111827]">
                  Rp {Number(dashboardMetrics?.omzetHariIni || 0).toLocaleString('id-ID')}
                </div>
                <div className="text-xs text-emerald-600">
                  {dashboardMetricsLoading ? 'Memuat...' : '+0% dari kemarin'}
                </div>
              </div>
              <button
                type="button"
                className="bg-white rounded-xl border border-[#e6eef7] p-4 flex flex-col gap-1 text-left hover:border-[#1283e3] cursor-pointer transition-colors"
                onClick={() => {
                  if (dashboardMetrics?.outletRanking && dashboardMetrics.outletRanking.length > 0) {
                    setShowOutletRankingModal(true);
                  }
                }}
              >
                <div className="text-xs text-[#6b7486] uppercase tracking-wide">Cabang Teramai</div>
                <div className="text-sm font-semibold text-[#111827]">
                  {dashboardMetrics?.cabangTeramai
                    ? (dashboardMetrics.cabangTeramai.code
                        ? `${dashboardMetrics.cabangTeramai.code} - ${dashboardMetrics.cabangTeramai.name}`
                        : dashboardMetrics.cabangTeramai.name)
                    : '-'}
                </div>
                <div className="text-xs text-[#6b7486]">
                  Rp {Number(dashboardMetrics?.cabangTeramai?.omzet || 0).toLocaleString('id-ID')}
                </div>
                <div className="mt-1 text-[11px] text-[#1283e3] underline">
                  {dashboardMetrics?.outletRanking && dashboardMetrics.outletRanking.length > 0
                    ? 'Lihat peringkat semua cabang'
                    : 'Belum ada data peringkat cabang'}
                </div>
              </button>
              <button
                type="button"
                className="bg-white rounded-xl border border-[#e6eef7] p-4 flex flex-col gap-1 text-left hover:border-[#1283e3] cursor-pointer transition-colors"
                onClick={() => {
                  if (dashboardMetrics?.menuRanking && dashboardMetrics.menuRanking.length > 0) {
                    setShowMenuRankingModal(true);
                  }
                }}
              >
                <div className="text-xs text-[#6b7486] uppercase tracking-wide">Menu Terlaris</div>
                <div className="text-sm font-semibold text-[#111827]">
                  {dashboardMetrics?.menuTerlaris?.name || '-'}
                </div>
                <div className="text-xs text-[#6b7486]">
                  {Number(dashboardMetrics?.menuTerlaris?.totalQty || 0).toLocaleString('id-ID')} item terjual
                </div>
                <div className="mt-1 text-[11px] text-[#1283e3] underline">
                  {dashboardMetrics?.menuRanking && dashboardMetrics.menuRanking.length > 0
                    ? 'Lihat peringkat semua menu'
                    : 'Belum ada data peringkat menu'}
                </div>
              </button>
              <div className="bg-white rounded-xl border border-[#e6eef7] p-4 flex flex-col gap-1">
                <div className="text-xs text-[#6b7486] uppercase tracking-wide">Total Transaksi</div>
                <div className="text-2xl font-semibold text-[#111827]">
                  {Number(
                    (dashboardMetrics?.totalTransaksiSemua ?? dashboardMetrics?.totalTransaksiHariIni) || 0
                  ).toLocaleString('id-ID')}
                </div>
              </div>
            </div>

            {/* Middle row: Penting Diperhatikan & Transaksi Terbaru */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-6">
              {/* Penting Diperhatikan */}
              <div className="bg-white rounded-xl border border-[#e6eef7] p-4 flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-sm font-semibold text-[#111827]">Sprint Dashboard</div>
                    <div className="text-xs text-[#6b7280]">Preview Sprint Dashboard</div>
                  </div>
                  <button
                    type="button"
                    className="text-xs text-[#1283e3] hover:underline"
                    onClick={() => router.push("/monitoring")}
                  >
                    Buka
                  </button>
                </div>

                <div className="rounded-lg border border-slate-800 bg-slate-950 overflow-hidden h-[350px] relative">
                  <div className="origin-top-left transform scale-[0.65] w-[153.85%] h-[153.85%] overflow-y-auto overflow-x-hidden">
                    <DawaMonitoring embedded />
                  </div>
                </div>
              </div>

              {/* Transaksi Terbaru */}
              <div className="bg-white rounded-xl border border-[#e6eef7] p-4 flex flex-col gap-3">
                <div className="flex items-center justify-between mb-1">
                  <div className="text-sm font-semibold text-[#111827]">Transaksi Terbaru</div>
                  <button
                    type="button"
                    className="text-xs text-[#1283e3] hover:underline"
                    onClick={() => {
                      setCurrentPage("transaksi");
                      setCurrentSubPage("Transaction");
                    }}
                  >
                    Lihat Semua
                  </button>
                </div>
                <div className="overflow-x-auto">
                  <table className="min-w-full text-xs">
                    <thead className="text-[#9ca3af] border-b border-[#eef2f7]">
                      <tr>
                        <th className="py-1.5 pr-4 text-left font-medium">Outlet</th>
                        <th className="py-1.5 pr-4 text-left font-medium">Menu</th>
                        <th className="py-1.5 pr-4 text-right font-medium">Qty</th>
                        <th className="py-1.5 text-right font-medium">Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {dashboardMetricsLoading && (
                        <tr>
                          <td colSpan={4} className="py-4 text-center text-[#9ca3af]">
                            Memuat transaksi terbaru...
                          </td>
                        </tr>
                      )}
                      {!dashboardMetricsLoading && dashboardMetrics?.latestTransactions?.length === 0 && (
                        <tr>
                          <td colSpan={4} className="py-4 text-center text-[#9ca3af]">
                            Belum ada transaksi hari ini.
                          </td>
                        </tr>
                      )}
                      {!dashboardMetricsLoading && dashboardMetrics?.latestTransactions?.map((tx, idx) => (
                        <tr key={`${tx.id}-${idx}`} className="border-b border-[#f1f5f9]">
                          <td className="py-1.5 pr-4 text-left text-[#111827]">{tx.outlet}</td>
                          <td className="py-1.5 pr-4 text-left text-[#4b5563]">{tx.menu}</td>
                          <td className="py-1.5 pr-4 text-right text-[#111827]">{tx.qty}</td>
                          <td className="py-1.5 text-right text-[#111827]">Rp {tx.total.toLocaleString('id-ID')}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            {/* Selisih Bahan Summary */}
            <div className="mt-4 sm:mt-6 bg-white rounded-lg border border-[#e6eef7] p-3 sm:p-4 relative overflow-hidden">
              {/* Lock Overlay */}
              <div className="absolute inset-0 z-20 bg-white/60 backdrop-blur-[2px] flex flex-col items-center justify-center text-center p-4">
                <div className="w-12 h-12 bg-slate-50 rounded-full flex items-center justify-center mb-3 shadow-sm border border-slate-200">
                  <LockIcon className="w-6 h-6 text-slate-400" />
                </div>
                <h3 className="text-slate-700 font-semibold text-sm mb-1">Fitur Terkunci</h3>
                <p className="text-slate-500 text-xs max-w-[250px]">
                  Fitur Selisih Bahan saat ini belum tersedia.
                </p>
              </div>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-3 gap-2">
                <div className="font-semibold text-sm sm:text-base">
                  Selisih Bahan 
                </div>
                <div className="text-xs sm:text-sm text-[#7a8190]">
                  Ringkasan bulan berjalan berdasarkan stok opname dan penjualan.
                </div>
              </div>
              {usageLoading && (
                <div className="text-xs sm:text-sm text-[#7a8190]">
                  Memuat selisih bahan...
                </div>
              )}
              {usageError && (
                <div className="text-xs sm:text-sm text-red-600 bg-red-50 border border-red-100 rounded px-3 py-2 mb-2">
                  {usageError}
                </div>
              )}
              {usageSummary && (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="bg-[#f8fbff] rounded-lg p-2.5">
                      <div className="text-[11px] uppercase tracking-wide text-[#94a3b8]">
                        Total X1 (Ideal)
                      </div>
                      <div className="text-sm sm:text-base font-semibold">
                        {usageSummary.x1.toLocaleString()}
                      </div>
                    </div>
                    <div className="bg-[#f8fbff] rounded-lg p-2.5">
                      <div className="text-[11px] uppercase tracking-wide text-[#94a3b8]">
                        Total X2 (Aktual)
                      </div>
                      <div className="text-sm sm:text-base font-semibold">
                        {usageSummary.x2.toLocaleString()}
                      </div>
                    </div>
                    <div className="bg-[#f8fbff] rounded-lg p-2.5">
                      <div className="text-[11px] uppercase tracking-wide text-[#94a3b8]">
                        Total Selisih
                      </div>
                      <div
                        className={`text-sm sm:text-base font-semibold ${
                          usageSummary.selisih === 0
                            ? "text-green-600"
                            : usageSummary.selisih > 0
                            ? "text-amber-600"
                            : "text-red-600"
                        }`}
                      >
                        {usageSummary.selisih.toLocaleString()}
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-start gap-3 mt-1 mb-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xs sm:text-sm font-medium text-black">
                        Outlet:
                      </span>
                      <select
                        className="border border-[#e5e7eb] rounded px-2 py-1 text-xs sm:text-sm bg-white min-w-[160px]"
                        value={selectedOutletId ?? ""}
                        onChange={(e) => setSelectedOutletId(e.target.value || null)}
                      >
                        {outletOptions.map((o) => (
                          <option key={o.id} value={o.id}>
                            {o.code ? `${o.code} - ${o.name}` : o.name}
                          </option>
                        ))}
                      </select>
                      {outletLoading && (
                        <span className="text-[11px] text-[#9ca3af]">Memuat...</span>
                      )}
                      {outletError && !outletLoading && (
                        <span className="text-[11px] text-red-500">Gagal muat outlet</span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs sm:text-sm font-medium text-black">
                        Periode:
                      </span>
                      <select
                        value={selectedUsageMonth}
                        onChange={(e) => {
                          const newMonth = e.target.value.padStart(2, "0");
                          setUsageMonth(`${selectedUsageYear}-${newMonth}`);
                        }}
                        className="border border-[#e5e7eb] rounded px-2 py-1 text-xs sm:text-sm bg-white min-w-[120px]"
                      >
                        {usageMonthOptions.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                      <select
                        value={selectedUsageYear}
                        onChange={(e) => {
                          const newYear = e.target.value;
                          const mm = selectedUsageMonth.padStart(2, "0");
                          setUsageMonth(`${newYear}-${mm}`);
                        }}
                        className="border border-[#e5e7eb] rounded px-2 py-1 text-xs sm:text-sm bg-white min-w-[100px]"
                      >
                        {usageMonthYearOptions.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="flex items-center gap-2 ml-auto">
                      <button
                        onClick={handleExportUsageExcel}
                        disabled={!usageRows.length}
                        className="px-3 py-1.5 bg-green-600 text-white rounded text-xs sm:text-sm disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        Download Excel
                      </button>
                    </div>
                  </div>
                  <div className="mt-2 overflow-x-auto">
                    <table className="min-w-full text-xs sm:text-sm border border-[#e5e7eb] rounded-lg overflow-hidden">
                      <thead className="bg-[#f8fafc] text-[#1e293b]">
                        <tr>
                          <th className="px-3 py-2 text-left font-semibold border-b">Bahan Baku</th>
                          <th className="px-3 py-2 text-right font-semibold border-b">X1 (Ideal)</th>
                          <th className="px-3 py-2 text-right font-semibold border-b">X2 (Aktual)</th>
                          <th className="px-3 py-2 text-right font-semibold border-b">Selisih (X1 - X2)</th>
                          <th className="px-3 py-2 text-left font-semibold border-b">Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {usageRows.map((row, idx) => {
                          const colorClass =
                            row.selisih === 0
                              ? "text-green-600"
                              : row.selisih > 0
                              ? "text-amber-600"
                              : "text-red-600";
                          return (
                            <tr key={idx} className="bg-white odd:bg-[#f9fafb]">
                              <td className="px-3 py-1.5 border-b align-middle">
                                <div className="flex items-center gap-1.5">
                                  <span>{row.item_name}</span>
                                  {row.unit_name && (
                                    <span className="text-[10px] sm:text-xs text-[#64748b]">({row.unit_name})</span>
                                  )}
                                </div>
                              </td>
                              <td className="px-3 py-1.5 border-b text-right align-middle">
                                {row.x1.toLocaleString()}
                              </td>
                              <td className="px-3 py-1.5 border-b text-right align-middle">
                                {row.x2.toLocaleString()}
                              </td>
                              <td
                                className={`px-3 py-1.5 border-b text-right align-middle font-medium ${colorClass}`}
                              >
                                {row.selisih.toLocaleString()}
                              </td>
                              <td className="px-3 py-1.5 border-b align-middle">
                                {row.status}
                              </td>
                            </tr>
                          );
                        })}
                        {usageRows.length === 0 && (
                          <tr>
                            <td
                              colSpan={5}
                              className="px-3 py-3 text-center text-[#64748b]"
                            >
                              Belum ada data selisih untuk outlet dan bulan ini.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                  {!usageLoading && !usageError && !usageSummary && (
                    <div className="text-xs sm:text-sm text-[#64748b]">
                      Belum ada data selisih yang bisa ditampilkan.
                    </div>
                  )}
                </div>
              )}
            </div>
          </>
        )}

        {currentPage === "recipe" && (
          <RecipePage />
        )}

        {/* Product & Inventory Pages with Tab Navigation */}
        {currentPage === "produk" &&
          ["Produk", "Kategori", "Promo", "Brand"].includes(currentSubPage) && (
            <>
              {activeTab === "produk" && (
                <ProductListPage
                  activeTab={activeTab}
                  onTabChange={(tab) => {
                    setActiveTab(tab);
                    if (tab === "produk") setCurrentSubPage("Produk");
                    if (tab === "kategori") setCurrentSubPage("Kategori");
                    if (tab === "promo") setCurrentSubPage("Promo");
                    if (tab === "lainnya") setCurrentSubPage("Brand");
                  }}
                />
              )}
              {activeTab === "kategori" && (
                <CategoryPage
                  activeTab={activeTab}
                  onTabChange={(tab) => {
                    setActiveTab(tab);
                    if (tab === "produk") setCurrentSubPage("Produk");
                    if (tab === "kategori") setCurrentSubPage("Kategori");
                    if (tab === "promo") setCurrentSubPage("Promo");
                    if (tab === "lainnya") setCurrentSubPage("Brand");
                  }}
                />
              )}
              {activeTab === "promo" && (
                <PackagePage
                  activeTab={activeTab}
                  onTabChange={(tab) => {
                    setActiveTab(tab);
                    if (tab === "produk") setCurrentSubPage("Produk");
                    if (tab === "kategori") setCurrentSubPage("Kategori");
                    if (tab === "promo") setCurrentSubPage("Promo");
                    if (tab === "lainnya") setCurrentSubPage("Brand");
                  }}
                />
              )}
              {activeTab === "lainnya" && (
                <OthersPage
                  activeTab={activeTab}
                  onTabChange={(tab) => {
                    setActiveTab(tab);
                    if (tab === "produk") setCurrentSubPage("Produk");
                    if (tab === "kategori") setCurrentSubPage("Kategori");
                    if (tab === "paket") setCurrentSubPage("Paket");
                    if (tab === "lainnya") setCurrentSubPage("Brand");
                  }}
                />
              )}
            </>
          )}

        {/* Inventory - separate module, do not show product tabs */}
        {currentPage === "produk" && currentSubPage === "Inventori" && (
          <InventoryPage />
        )}
        {currentPage === "produk" && currentSubPage === "Tipe Special" && (
          <SpecialTypePage />
        )}
        {currentPage === "produk" &&
          currentSubPage === "Cetak Barcode Produk" && <BarcodePage />}
        {currentPage === "produk" && currentSubPage === "Deposit" && (
          <DepositPage />
        )}
        {currentPage === "marketing" &&
          currentSubPage === "Voucher & Diskon" && <VoucherDiscountPage />}
        {currentPage === "pelanggan" && (
          <CustomersSuppliersPage
            initialTab={
              currentSubPage === "Tipe Pelanggan" ? "tipe" : "pelanggan"
            }
            onTabChange={(t) =>
              setCurrentSubPage(t === "tipe" ? "Tipe Pelanggan" : "Pelanggan")
            }
          />
        )}
        {currentPage === "transaksi" &&
          currentSubPage?.startsWith("Penjualan:") && (
            <SalesPage
              initialTab={"butuh"}
              onTabChange={(tab, title) =>
                setCurrentSubPage(`Penjualan:${title}`)
              }
            />
          )}
        {currentPage === "transaksi" &&
          currentSubPage?.startsWith("Pendapatan/Pengeluaran:") && (
            <IncomeExpensePage
              initialTab={"transaksi"}
              onTabChange={(tab, title) =>
                setCurrentSubPage(`Pendapatan/Pengeluaran:${title}`)
              }
            />
          )}
        {currentPage === "transaksi" &&
          currentSubPage === "Transaction" && (
            <TransactionPage />
          )}
        {/* Laporan routes */}
        {currentPage === "laporan" &&
          currentSubPage === "Riwayat Laporan Pembelian Outlet" && (
            <RiwayatLaporanPembelianPage />
          )}
        {currentPage === "laporan" &&
          currentSubPage === "Riwayat Laporan Penjualan Outlet" && (
            <RiwayatLaporanPenjualanPage />
          )}
        {currentPage === "laporan" &&
          currentSubPage === "Riwayat Laporan Penjualan WH" && (
            <RiwayatLaporanPenjualanWHPage />
          )}
        {currentPage === "laporan" &&
          currentSubPage === "Riwayat Laporan Pembelian WH" && (
            <RiwayatLaporanPembelianWHPage />
          )}
        {currentPage === "laporan" &&
          currentSubPage === "Laporan Laba Rugi" && (
            <LaporanLabaRugiPage />
          )}
        {currentPage === "laporan" &&
          currentSubPage === "Riwayat Laporan L/R Bulanan" && (
            <RiwayatLaporanLRBulananPage />
          )}
        {currentPage === "kepegawaian" &&
          currentSubPage === "Absensi Karyawan" && <AbsensiKaryawanPage />}
        {currentPage === "master-data" && (
          <MasterDataPage
            activeTab={currentSubPage || "supplier"}
            onTabChange={(tab) => setCurrentSubPage(tab)}
          />
        )}
        {currentPage === "data-master" && currentSubPage === "User" && (
          <UserPage />
        )}
        {currentPage === "data-master" && currentSubPage === "Role" && (
          <RolesPage />
        )}
        {currentPage === "data-master" && currentSubPage === "Permissions" && (
          <PermissionsPage />
        )}
        {currentPage === "data-master" && currentSubPage === "Tenant" && (
          <TenantPage />
        )}
        
        {currentPage === "pin-sprint-dashboard" &&
          currentSubPage === "Setting Pin Sprint Dashboard" && (
            <div className="bg-white rounded-3xl border border-[#e6eef7] shadow-xl overflow-hidden max-w-2xl mx-auto">
              <div className="h-20 bg-gradient-to-r from-[#1283e3] to-[#0f6bb8] flex items-center px-8">
                <SettingsIcon className="w-6 h-6 text-white mr-3" />
                <h3 className="text-white text-xl font-bold">Setting Pin Sprint Dashboard</h3>
              </div>

              <div className="p-8">
                {managementPinMessage ? (
                  <div className="py-12 flex flex-col items-center justify-center animate-fade-in text-center">
                    <div className="w-24 h-24 bg-green-100 rounded-full flex items-center justify-center mb-6 ring-8 ring-green-50">
                      <CheckCircleIcon className="w-12 h-12 text-green-600 animate-bounce-short" />
                    </div>
                    <h4 className="text-2xl font-bold text-[#1d2430] mb-3">
                      PIN Berhasil Diperbarui!
                    </h4>
                    <p className="text-[#7a8190] leading-relaxed max-w-sm">
                      PIN baru Anda telah berhasil disimpan di database.<br />
                      Sekarang Anda dapat masuk ke Sprint Dashboard menggunakan PIN ini.
                    </p>
                    <button
                      onClick={() => setManagementPinMessage(null)}
                      className="mt-8 px-8 py-3 bg-[#1283e3] text-white rounded-xl font-semibold hover:bg-[#0f6fbf] transition-all shadow-lg hover:shadow-[#1283e3]/30"
                    >
                      Selesai
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-start">
                    <div className="space-y-6">
                      <div className="bg-blue-50/50 border border-blue-100 rounded-2xl p-5">
                        <div className="flex items-start gap-3">
                          <InfoIcon className="w-5 h-5 text-[#1283e3] mt-0.5" />
                          <p className="text-sm text-[#5c6e8c] leading-relaxed">
                            PIN ini digunakan untuk membatasi akses pada menu <span className="font-bold text-[#1283e3]">Sprint Dashboard (Monitoring)</span>. Pastikan PIN mudah diingat namun aman.
                          </p>
                        </div>
                      </div>

                      <div className="space-y-4">
                        <div className="space-y-1.5">
                          <label className="text-sm font-semibold text-[#485367] ml-1">PIN Baru (6 Digit)</label>
                          <div className="relative group">
                            <input
                              value={managementPinNew}
                              onChange={(e) => {
                                const onlyNumbers = e.target.value.replace(/\D/g, "");
                                setManagementPinNew(onlyNumbers);
                              }}
                              type={showManagementPins ? "text" : "password"}
                              inputMode="numeric"
                              pattern="[0-9]*"
                              maxLength={6}
                              className="w-full bg-[#f8fbff] border-2 border-[#eef2f7] rounded-xl px-4 py-3 text-lg font-mono tracking-widest outline-none focus:border-[#1283e3] focus:bg-white transition-all group-hover:border-[#d9e2f2]"
                              placeholder="••••••"
                            />
                            <button
                              type="button"
                              onClick={() => setShowManagementPins(!showManagementPins)}
                              className="absolute right-3 top-1/2 -translate-y-1/2 p-2 text-[#8a94a6] hover:text-[#1283e3] transition-colors"
                            >
                              {showManagementPins ? (
                                <EyeSlashIcon className="w-5 h-5" />
                              ) : (
                                <EyeIcon className="w-5 h-5" />
                              )}
                            </button>
                          </div>
                        </div>

                        <div className="space-y-1.5">
                          <label className="text-sm font-semibold text-[#485367] ml-1">Konfirmasi PIN Baru</label>
                          <div className="relative group">
                            <input
                              value={managementPinConfirm}
                              onChange={(e) => {
                                const onlyNumbers = e.target.value.replace(/\D/g, "");
                                setManagementPinConfirm(onlyNumbers);
                              }}
                              type={showManagementPins ? "text" : "password"}
                              inputMode="numeric"
                              pattern="[0-9]*"
                              maxLength={6}
                              className="w-full bg-[#f8fbff] border-2 border-[#eef2f7] rounded-xl px-4 py-3 text-lg font-mono tracking-widest outline-none focus:border-[#1283e3] focus:bg-white transition-all group-hover:border-[#d9e2f2]"
                              placeholder="••••••"
                            />
                          </div>
                        </div>

                        {managementPinError && (
                          <div className="flex items-center gap-2 text-sm text-red-600 bg-red-50 border border-red-100 p-3 rounded-lg animate-shake">
                            <AlertTriangleIcon className="w-4 h-4" />
                            {managementPinError}
                          </div>
                        )}

                        <button
                          type="button"
                          onClick={handleSaveManagementPin}
                          disabled={managementPinSubmitting}
                          className={`w-full h-12 rounded-xl text-base font-bold text-white shadow-lg transition-all duration-200 flex items-center justify-center gap-3 ${
                            managementPinSubmitting
                              ? "bg-[#1283e3]/60 cursor-not-allowed"
                              : "bg-[#1283e3] hover:bg-[#0f6fbf] active:scale-[0.98] hover:shadow-[#1283e3]/30"
                          }`}
                        >
                          {managementPinSubmitting ? (
                            <>
                              <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                              Menyimpan...
                            </>
                          ) : (
                            <>
                              <CheckIcon className="w-5 h-5" />
                              Simpan PIN Baru
                            </>
                          )}
                        </button>
                      </div>
                    </div>

                    <div className="hidden md:block">
                      <div className="bg-[#f8fafc] border border-slate-200 rounded-2xl p-6 h-full flex flex-col items-center justify-center text-center">
                        <div className="w-20 h-20 bg-white shadow-sm rounded-full flex items-center justify-center mb-4">
                          <LockIcon className="w-10 h-10 text-[#1283e3]" />
                        </div>
                        <h4 className="text-slate-700 font-bold mb-2">Keamanan Akses</h4>
                        <p className="text-sm text-slate-500">
                          Gunakan PIN yang unik untuk mengamankan data monitoring cabang Anda. PIN ini berbeda dengan kata sandi login Anda.
                        </p>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        {currentPage === "operasional" &&
          (currentSubPage === "Approval Petty Cash" ? (
            <TopupApprovalPage />
          ) : currentSubPage === "Rekening Bank Petty Cash" ? (
            <BankAccountsPage />
          ) : currentSubPage === "History Petty Cash" ? (
            <TopupHistoryPage />
          ) : (
            <OperasionalPage
              activeTab={currentSubPage || "cash-ledger"}
              onTabChange={(tab) => setCurrentSubPage(tab)}
            />
          ))}
        {currentPage === "warehouse" &&
          (currentSubPage === "Rekening Bank Transaksi Warehouse" ? (
            <WarehouseSaleBankAccountsPage />
          ) : (
            <div className="bg-white rounded-lg border border-[#e6eef7] p-6 text-sm text-[#6e7787]">
              Pilih menu di bagian Warehouse.
            </div>
          ))}
        {currentPage === "inventory" && (
          <InventoryManagementPage
            activeTab={currentSubPage || "goods-receipt"}
            onTabChange={(tab) => setCurrentSubPage(tab)}
          />
        )}
        {currentPage === "outlet-crud" &&
          currentSubPage === "Kelola Outlet" && <OutletCrudPage />}
        {currentPage === "recycle-bin" && <RecycleBinPage />}
      </div>

      {showOutletRankingModal && dashboardMetrics?.outletRanking && (
        <div className="fixed inset-0 bg-black/40 z-40 flex items-center justify-center px-4">
          <div className="bg-white rounded-xl shadow-xl max-w-xl w-full max-h-[80vh] flex flex-col">
            <div className="flex items-center justify-between px-4 py-3 border-b">
              <div className="font-semibold text-sm sm:text-base">
                Peringkat Cabang 
              </div>
              <button
                type="button"
                className="text-[#6b7280] hover:text-red-600 text-sm"
                onClick={() => setShowOutletRankingModal(false)}
              >
                ✕
              </button>
            </div>
            <div className="px-4 py-3 overflow-y-auto max-h-[60vh] text-xs sm:text-sm">
              {dashboardMetrics.outletRanking.length === 0 ? (
                <div className="py-4 text-center text-[#9ca3af]">
                  Belum ada data transaksi untuk menghitung omzet per cabang.
                </div>
              ) : (
                <table className="w-full border-collapse">
                  <thead className="bg-[#f9fafb] text-[#6b7280]">
                    <tr>
                      <th className="py-2 px-2 text-left font-medium text-xs sm:text-sm">No</th>
                      <th className="py-2 px-2 text-left font-medium text-xs sm:text-sm">Outlet</th>
                      <th className="py-2 px-2 text-right font-medium text-xs sm:text-sm">Omzet</th>
                    </tr>
                  </thead>
                  <tbody>
                    {dashboardMetrics.outletRanking.map((o, idx) => (
                      <tr key={o.id} className="border-t border-[#eef2f7]">
                        <td className="py-1.5 px-2 text-left">{idx + 1}</td>
                        <td className="py-1.5 px-2 text-left">
                          {o.code ? `${o.code} - ${o.name}` : o.name}
                        </td>
                        <td className="py-1.5 px-2 text-right">
                          Rp {Number(o.omzet || 0).toLocaleString('id-ID')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      )}

      {showMenuRankingModal && dashboardMetrics?.menuRanking && (
        <div className="fixed inset-0 bg-black/40 z-40 flex items-center justify-center px-4">
          <div className="bg-white rounded-xl shadow-xl max-w-xl w-full max-h-[80vh] flex flex-col">
            <div className="flex items-center justify-between px-4 py-3 border-b">
              <div className="font-semibold text-sm sm:text-base">
                Peringkat Menu (berdasarkan total item terjual)
              </div>
              <button
                type="button"
                className="text-[#6b7280] hover:text-red-600 text-sm"
                onClick={() => setShowMenuRankingModal(false)}
              >
                ✕
              </button>
            </div>
            <div className="px-4 py-3 overflow-y-auto max-h-[60vh] text-xs sm:text-sm">
              {dashboardMetrics.menuRanking.length === 0 ? (
                <div className="py-4 text-center text-[#9ca3af]">
                  Belum ada data transaksi untuk menghitung menu terlaris.
                </div>
              ) : (
                <table className="w-full border-collapse">
                  <thead className="bg-[#f9fafb] text-[#6b7280]">
                    <tr>
                      <th className="py-2 px-2 text-left font-medium text-xs sm:text-sm">No</th>
                      <th className="py-2 px-2 text-left font-medium text-xs sm:text-sm">Nama Produk</th>
                      <th className="py-2 px-2 text-right font-medium text-xs sm:text-sm">Total Qty</th>
                    </tr>
                  </thead>
                  <tbody>
                    {dashboardMetrics.menuRanking.map((m, idx) => (
                      <tr key={m.id} className="border-t border-[#eef2f7]">
                        <td className="py-1.5 px-2 text-left">{idx + 1}</td>
                        <td className="py-1.5 px-2 text-left">{m.name}</td>
                        <td className="py-1.5 px-2 text-right">{Number(m.totalQty || 0).toLocaleString('id-ID')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Smart Search Modal */}
      {searchOpen && (
        <>
          <div
            className="fixed inset-0 z-40 bg-black/30 animate-fade-in"
            onClick={() => setSearchOpen(false)}
          />
          <div className="fixed z-50 inset-x-0 top-16 mx-auto max-w-xl w-[92%] animate-slide-down">
            <div className="bg-white rounded-2xl shadow-xl border border-[#e6eef7] overflow-hidden search-modal-panel">
              <div
                className="flex items-center gap-2 px-4 py-3 border-b border-[#eef2f7] animate-fade-in-up"
                style={{ animationDelay: "0.1s" }}
              >
                <SearchIcon className="w-4 h-4 text-[#1283e3]" />
                <input
                  id="smart-search-input"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari menu sidebar..."
                  className="w-full outline-none text-sm placeholder:text-[#8a94a6]"
                />
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery("")}
                    className="text-[#8a94a6] text-sm"
                  >
                    Clear
                  </button>
                )}
              </div>
              <div
                className="max-h-80 overflow-y-auto animate-fade-in-up search-results-container"
                style={{ animationDelay: "0.15s" }}
              >
                <ul className="py-2">
                  {(() => {
                    const q = searchQuery.trim().toLowerCase();
                    const results: { sectionKey: string; label: string }[] = [];
                    sections.forEach((sec) => {
                      if (sec.key === "dashboard" || sec.key === "pelanggan") {
                        if (!q || sec.title.toLowerCase().includes(q))
                          results.push({
                            sectionKey: sec.key,
                            label: sec.title,
                          });
                      }
                      sec.items.forEach((it) => {
                        if (
                          !q ||
                          it.toLowerCase().includes(q) ||
                          sec.title.toLowerCase().includes(q)
                        ) {
                          results.push({ sectionKey: sec.key, label: it });
                        }
                      });
                    });
                    if (results.length === 0) {
                      return (
                        <li
                          className="px-4 py-3 text-sm text-[#8a94a6] animate-fade-in-up"
                          style={{ animationDelay: "0.2s" }}
                        >
                          Tidak ada hasil
                        </li>
                      );
                    }
                    return results.map((r, idx) => (
                      <li
                        key={idx}
                        className="px-4 h-11 flex items-center justify-between text-[15px] hover:bg-[#f2f7ff] cursor-pointer search-result-item"
                        onClick={() => {
                          setSearchOpen(false);
                          if (r.label === "Dasbor") {
                            setCurrentPage("dashboard");
                            setCurrentSubPage("");
                            setActiveTab("produk");
                            return;
                          }
                          if (
                            r.sectionKey === "pelanggan" &&
                            (r.label === "Pelanggan" ||
                              r.label === "Supplier" ||
                              r.label === "Tipe Pelanggan")
                          ) {
                            setCurrentPage("pelanggan");
                            setCurrentSubPage(
                              r.label === "Tipe Pelanggan"
                                ? "Tipe Pelanggan"
                                : "Pelanggan"
                            );
                            return;
                          }
                          setCurrentPage(r.sectionKey);
                          setCurrentSubPage(
                            r.label === "Penjualan"
                              ? "Penjualan:Pesanan Butuh Diproses"
                              : r.label === "Pendapatan/Pengeluaran"
                              ? "Pendapatan/Pengeluaran:Transaksi"
                              : r.label
                          );
                          if (r.label === "Produk") setActiveTab("produk");
                          setExpanded((s) => ({ ...s, [r.sectionKey]: true }));
                        }}
                      >
                        <span>
                          {r.sectionKey === "dashboard" ? "Dasbor" : r.label}
                        </span>
                        <span className="text-xs text-[#8a94a6]">
                          {sections.find((s) => s.key === r.sectionKey)?.title}
                        </span>
                      </li>
                    ));
                  })()}
                </ul>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Profile Modal */}
      {showProfileModal && (
        <>
          <div
            className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm"
            onClick={() => {
              if (!profileSubmitting) {
                setShowProfileModal(false);
                setProfileEditMode(false);
                setProfileError(null);
              }
            }}
          />
          <div className="fixed z-50 inset-x-0 top-1/2 -translate-y-1/2 mx-auto max-w-md w-[95%]">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!profileEditMode) return;
                if (!user?.id) return;
                if (!profileUsername.trim()) {
                  setProfileError("Username wajib diisi");
                  return;
                }
                setProfileSubmitting(true);
                setProfileError(null);
                try {
                  const res = await fetch("/api/user", {
                    method: "PUT",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      id: user.id,
                      role_id: null, // Backend will keep existing role if null
                      username: profileUsername.trim(),
                      full_name: profileFullName?.trim() || null,
                      email: profileEmail?.trim() || null,
                      phone: profilePhone?.trim() || null,
                      password: null,
                    }),
                  });
                  const json = await res.json().catch(() => ({}));
                  if (!res.ok || json?.error) {
                    throw new Error(json?.error || "Gagal mengupdate profil");
                  }
                  await reloadUser();
                  setProfileEditMode(false);
                  setShowProfileModal(false);
                } catch (err: any) {
                  setProfileError(err?.message || "Gagal mengupdate profil");
                } finally {
                  setProfileSubmitting(false);
                }
              }}
            >
              <div className="relative bg-white rounded-3xl shadow-2xl border border-[#e6eef7] overflow-hidden transform transition-all duration-500 ease-out">
                {/* Header with animated gradient */}
                <div className="relative h-28 bg-gradient-to-br from-[#1283e3] via-[#0f6bb8] to-[#1a7fc4] bg-[length:300%_300%] animate-gradient-shift text-white">
                  <div className="absolute inset-0 bg-black/10"></div>
                  <div className="absolute inset-0 bg-gradient-to-t from-transparent to-white/20"></div>
                  
                  {/* Close button */}
                  <button
                    type="button"
                    onClick={() => {
                      if (!profileSubmitting) {
                        setShowProfileModal(false);
                        setProfileEditMode(false);
                        setProfileError(null);
                      }
                    }}
                    className="absolute top-4 right-4 w-8 h-8 rounded-full bg-white/20 backdrop-blur-sm flex items-center justify-center text-white hover:bg-white/30 transition-all duration-200 cursor-pointer"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>
                
                {/* Profile section */}
                <div className="relative px-6 pb-6">
                  {/* Avatar */}
                  <div className="absolute -top-12 left-1/2 -translate-x-1/2">
                    <div
                      className="w-24 h-24 rounded-full flex items-center justify-center text-white text-3xl font-bold shadow-xl ring-4 ring-white transition-all duration-300 hover:shadow-2xl hover:scale-105"
                      style={{ backgroundColor: avatarBg }}
                    >
                      {initial}
                    </div>
                    {/* Edit indicator */}
                    {profileEditMode && (
                      <div className="absolute -bottom-1 -right-1 w-6 h-6 bg-green-500 rounded-full flex items-center justify-center text-white text-xs">
                        <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                          <path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.83-2.828z" />
                        </svg>
                      </div>
                    )}
                  </div>
                  
                  {/* User info */}
                  <div className="text-center pt-14 pb-6">
                    <h2 className="text-2xl font-bold text-gray-900 mb-1">
                      {(user?.full_name || user?.username) ?? "-"}
                    </h2>
                    <div className="inline-flex items-center px-3 py-1 rounded-full bg-blue-100 text-blue-700 text-sm font-semibold">
                      {user?.role || "-"}
                    </div>
                  </div>

                  {/* Form fields */}
                  <div className="space-y-4">
                    <div className="group">
                      <label className="block text-sm font-semibold text-gray-700 mb-1">
                        Nama Lengkap
                      </label>
                      {profileEditMode ? (
                        <input
                          className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-[#1283e3] focus:border-transparent transition-all duration-200 text-gray-900 placeholder-gray-400"
                          value={profileFullName}
                          onChange={(e) => setProfileFullName(e.target.value)}
                          disabled={profileSubmitting}
                          placeholder="Masukkan nama lengkap"
                        />
                      ) : (
                        <div className="px-4 py-3 rounded-xl bg-gray-50 text-gray-900 font-medium">
                          {user?.full_name || "-"}
                        </div>
                      )}
                    </div>

                    <div className="group">
                      <label className="block text-sm font-semibold text-gray-700 mb-1">
                        Username
                      </label>
                      {profileEditMode ? (
                        <input
                          className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-[#1283e3] focus:border-transparent transition-all duration-200 text-gray-900"
                          value={profileUsername}
                          onChange={(e) => setProfileUsername(e.target.value)}
                          disabled={profileSubmitting}
                          placeholder="Masukkan username"
                        />
                      ) : (
                        <div className="px-4 py-3 rounded-xl bg-gray-50 text-gray-900 font-medium">
                          @{user?.username}
                        </div>
                      )}
                    </div>

                    <div className="group">
                      <label className="block text-sm font-semibold text-gray-700 mb-1">
                        Nomor WhatsApp
                      </label>
                      {profileEditMode ? (
                        <input
                          className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-[#1283e3] focus:border-transparent transition-all duration-200 text-gray-900 placeholder-gray-400"
                          value={profilePhone}
                          onChange={(e) => setProfilePhone(e.target.value)}
                          disabled={profileSubmitting}
                          placeholder="08123456789"
                        />
                      ) : (
                        <div className="px-4 py-3 rounded-xl bg-gray-50 text-gray-900 font-medium">
                          {user?.phone || "-"}
                        </div>
                      )}
                    </div>

                    <div className="group">
                      <label className="block text-sm font-semibold text-gray-700 mb-1">
                        Email
                      </label>
                      {profileEditMode ? (
                        <input
                          type="email"
                          className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-[#1283e3] focus:border-transparent transition-all duration-200 text-gray-900 placeholder-gray-400"
                          value={profileEmail}
                          onChange={(e) => setProfileEmail(e.target.value)}
                          disabled={profileSubmitting}
                          placeholder="nama@example.com"
                        />
                      ) : (
                        <div className="px-4 py-3 rounded-xl bg-gray-50 text-gray-900 font-medium">
                          {user?.email || "-"}
                        </div>
                      )}
                    </div>
                  </div>

                  {profileError && (
                    <div className="mt-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm animate-fade-in">
                      {profileError}
                    </div>
                  )}

                  {/* Action buttons */}
                  <div className="mt-6 flex gap-3">
                    {!profileEditMode ? (
                      <button
                        type="button"
                        onClick={() => {
                          setProfileFullName(user?.full_name || "");
                          setProfileUsername(user?.username || "");
                          setProfilePhone(user?.phone || "");
                          setProfileEmail(user?.email || "");
                          setProfileEditMode(true);
                          setProfileError(null);
                        }}
                        className="flex-1 px-6 py-3 bg-gradient-to-r from-[#1283e3] via-[#0f6bb8] to-[#1283e3] bg-[length:200%_100%] animate-gradient-shift text-white font-semibold rounded-xl hover:from-[#0f6bb8] hover:to-[#1283e3] transition-all duration-200 transform hover:scale-[1.02] shadow-lg cursor-pointer"
                      >
                        Edit Profil
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            if (profileSubmitting) return;
                            setProfileFullName(user?.full_name || "");
                            setProfileUsername(user?.username || "");
                            setProfilePhone(user?.phone || "");
                            setProfileEmail(user?.email || "");
                            setProfileEditMode(false);
                            setProfileError(null);
                          }}
                          className="flex-1 px-6 py-3 bg-gray-100 text-gray-700 font-semibold rounded-xl hover:bg-gray-200 transition-all duration-200 cursor-pointer"
                          disabled={profileSubmitting}
                        >
                          Batal
                        </button>
                        <button
                          type="submit"
                          className="flex-1 px-6 py-3 bg-gradient-to-r from-[#1283e3] via-[#0f6bb8] to-[#1283e3] bg-[length:200%_100%] animate-gradient-shift text-white font-semibold rounded-xl hover:from-[#0f6bb8] hover:to-[#1283e3] transition-all duration-200 transform hover:scale-[1.02] shadow-lg disabled:opacity-60 disabled:cursor-not-allowed disabled:transform-none cursor-pointer"
                          disabled={profileSubmitting}
                        >
                          {profileSubmitting ? (
                            <span className="flex items-center justify-center gap-2">
                              <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                              </svg>
                              Menyimpan...
                            </span>
                          ) : (
                            "Simpan"
                          )}
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            </form>
          </div>
        </>
      )}

      {/* Change Password Modal */}
      {showPasswordModal && (
        <>
          <div
            className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm"
            onClick={() => {
              if (!passwordSubmitting) {
                setShowPasswordModal(false);
              }
            }}
          />
          <div className="fixed z-50 inset-x-0 top-1/2 -translate-y-1/2 mx-auto max-w-md w-[95%]">
            <div className="relative bg-white rounded-3xl shadow-2xl border border-[#e6eef7] overflow-hidden transform transition-all duration-500 ease-out">
              {/* Header with animated gradient */}
              <div className="relative h-24 bg-gradient-to-br from-[#1283e3] via-[#0f6bb8] to-[#1a7fc4] bg-[length:300%_300%] animate-gradient-shift">
                <div className="absolute inset-0 bg-black/10"></div>
                <div className="absolute inset-0 bg-gradient-to-t from-transparent to-white/20"></div>
                
                {/* Close button */}
                <button
                  type="button"
                  onClick={() => {
                    if (!passwordSubmitting) {
                      setShowPasswordModal(false);
                    }
                  }}
                  className="absolute top-4 right-4 w-8 h-8 rounded-full bg-white/20 backdrop-blur-sm flex items-center justify-center text-white hover:bg-white/30 transition-all duration-200 cursor-pointer"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
                
                {/* Header content */}
                <div className="absolute bottom-4 left-6 right-6">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-full bg-white/20 backdrop-blur-sm flex items-center justify-center">
                      <LockIcon className="w-6 h-6 text-white" />
                    </div>
                    <h3 className="text-xl font-bold text-white">Ubah Password</h3>
                  </div>
                </div>
              </div>
              
              {/* Content */}
              <div className="px-6 pb-6 pt-6">
                {passwordSuccess ? (
                  <div className="py-8 flex flex-col items-center justify-center text-center">
                    <div className="w-20 h-20 bg-gradient-to-br from-green-400 to-green-600 rounded-full flex items-center justify-center mb-6 ring-8 ring-green-50 shadow-lg">
                      <CheckCircleIcon className="w-10 h-10 text-white animate-bounce-short" />
                    </div>
                    <h4 className="text-2xl font-bold text-gray-900 mb-3">
                      Password Diperbarui!
                    </h4>
                    <p className="text-gray-600 leading-relaxed max-w-sm">
                      Password baru Anda telah berhasil disimpan.<br />
                      Sesi login Anda tetap aktif.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-5">
                    {/* Default password button */}
                    <div className="flex justify-start">
                      <button
                        type="button"
                        onClick={() => {
                          setNewPassword("P@sswoD!");
                          setConfirmPassword("P@sswoD!");
                          setPasswordError(null);
                        }}
                        className="text-xs uppercase tracking-wider font-bold px-3 py-2 bg-amber-50 text-amber-600 border border-amber-200 rounded-lg hover:bg-amber-100 transition-all duration-200 cursor-pointer"
                      >
                        Set Default: P@sswoD!
                      </button>
                    </div>

                    {/* Password fields */}
                    <div className="space-y-4">
                      <div className="group">
                        <label className="block text-sm font-semibold text-gray-700 mb-2">
                          Password Baru
                        </label>
                        <div className="relative">
                          <input
                            type={showPasswords ? "text" : "password"}
                            className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-[#1283e3] focus:border-transparent transition-all duration-200 text-gray-900 placeholder-gray-400 pr-12"
                            value={newPassword}
                            onChange={(e) => setNewPassword(e.target.value)}
                            placeholder="Minimal 4 karakter"
                            disabled={passwordSubmitting}
                          />
                          <button
                            type="button"
                            onClick={() => setShowPasswords(!showPasswords)}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-[#1283e3] transition-colors p-1"
                          >
                            {showPasswords ? <EyeSlashIcon className="w-5 h-5" /> : <EyeIcon className="w-5 h-5" />}
                          </button>
                        </div>
                      </div>

                      <div className="group">
                        <label className="block text-sm font-semibold text-gray-700 mb-2">
                          Konfirmasi Password
                        </label>
                        <div className="relative">
                          <input
                            type={showPasswords ? "text" : "password"}
                            className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-[#1283e3] focus:border-transparent transition-all duration-200 text-gray-900 placeholder-gray-400 pr-12"
                            value={confirmPassword}
                            onChange={(e) => setConfirmPassword(e.target.value)}
                            placeholder="Ulangi password baru"
                            disabled={passwordSubmitting}
                          />
                          <button
                            type="button"
                            onClick={() => setShowPasswords(!showPasswords)}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-[#1283e3] transition-colors p-1"
                          >
                            {showPasswords ? <EyeSlashIcon className="w-5 h-5" /> : <EyeIcon className="w-5 h-5" />}
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Error message */}
                    {passwordError && (
                      <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm animate-fade-in">
                        {passwordError}
                      </div>
                    )}

                    {/* Action buttons */}
                    <div className="flex gap-3 pt-2">
                      <button
                        type="button"
                        onClick={() => setShowPasswordModal(false)}
                        className="flex-1 px-6 py-3 bg-gray-100 text-gray-700 font-semibold rounded-xl hover:bg-gray-200 transition-all duration-200 cursor-pointer"
                        disabled={passwordSubmitting}
                      >
                        Batal
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          if (newPassword !== confirmPassword) {
                            setPasswordError("Konfirmasi password tidak cocok");
                            return;
                          }
                          if (newPassword.length < 4) {
                            setPasswordError("Password minimal 4 karakter");
                            return;
                          }

                          setPasswordSubmitting(true);
                          setPasswordError(null);
                          try {
                            const res = await fetch("/api/user/password", {
                              method: "PUT",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({ newPassword }),
                            });
                            const json = await res.json().catch(() => ({}));
                            if (!res.ok) throw new Error(json.error || "Gagal mengubah password");
                            
                            setPasswordSuccess("Password berhasil diperbarui!");
                            setTimeout(() => {
                               setShowPasswordModal(false);
                            }, 2000);
                          } catch (err: any) {
                            setPasswordError(err.message);
                          } finally {
                            setPasswordSubmitting(false);
                          }
                        }}
                        className="flex-1 px-6 py-3 bg-gradient-to-r from-[#1283e3] via-[#0f6bb8] to-[#1283e3] bg-[length:200%_100%] animate-gradient-shift text-white font-semibold rounded-xl hover:from-[#0f6bb8] hover:to-[#1283e3] transition-all duration-200 transform hover:scale-[1.02] shadow-lg disabled:opacity-60 disabled:cursor-not-allowed disabled:transform-none cursor-pointer"
                        disabled={passwordSubmitting}
                      >
                        {passwordSubmitting ? (
                          <span className="flex items-center justify-center gap-2">
                            <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                            </svg>
                            Menyimpan...
                          </span>
                        ) : (
                          "Simpan"
                        )}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </>
      )}

      {/* Logout Confirmation Modal */}
      {showLogoutConfirm && (
        <>
          <div
            className="fixed inset-0 z-50 bg-black/30"
            onClick={() => setShowLogoutConfirm(false)}
          />
          <div className="fixed z-50 inset-x-0 top-1/2 -translate-y-1/2 mx-auto max-w-sm w-[90%]">
            <div className="bg-white rounded-2xl shadow-xl border border-[#e6eef7] overflow-hidden">
              <div className="p-6 text-center">
                <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-red-100 flex items-center justify-center">
                  <LogoutIcon className="w-8 h-8 text-red-600" />
                </div>
                <h3 className="text-lg font-semibold text-[#1d2430] mb-2">
                  Konfirmasi Logout
                </h3>
                <p className="text-[#7a8190] mb-6">
                  Apakah Anda yakin ingin keluar dari akun ini?
                </p>
                <div className="flex gap-3">
                  <button
                    onClick={() => setShowLogoutConfirm(false)}
                    className="flex-1 px-4 py-2 text-[#7a8190] border border-[#e6eef7] rounded-lg hover:bg-[#f8fafc] transition-colors"
                  >
                    Batal
                  </button>
                  <button
                    onClick={() => {
                      setShowLogoutConfirm(false);
                      logout();
                    }}
                    className="flex-1 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
                  >
                    Ya, Keluar
                  </button>
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Database Connection Popup */}
      <DatabaseConnectionPopup
        isOpen={showDatabasePopup}
        onClose={() => setShowDatabasePopup(false)}
      />
      
      {/* CSS Animations */}
      <style jsx global>{`
        @keyframes gradient-shift {
          0% {
            background-position: 0% 50%;
          }
          25% {
            background-position: 50% 25%;
          }
          50% {
            background-position: 100% 50%;
          }
          75% {
            background-position: 50% 75%;
          }
          100% {
            background-position: 0% 50%;
          }
        }
        
        .animate-gradient-shift {
          animation: gradient-shift 4s ease-in-out infinite;
        }
        
        .smooth-dropdown {
          transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
        }
      `}</style>
    </div>
  );
}
