"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import * as XLSX from "xlsx";
import { useAuth } from "../contexts/AuthContext";
import { useRouter } from "next/navigation";
import ProductListPage from "./components/ProductListPage";
import CategoryPage from "./components/CategoryPage";
import PackagePage from "./components/PackagePage";
import OthersPage from "./components/OthersPage";
import PinSignal from "../pin-signal/PinSignal";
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
  LockIcon,
} from "../components/Icons";
import DatabaseConnectionPopup from "../components/DatabaseConnectionPopup";
import ResetFitur from "../ResetFitur/ResetFitur";
import RecipePage from "./components/RecipePage";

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

export default function DashboardPage() {
  const { user, logout, isLoading, reloadUser } = useAuth();
  const router = useRouter();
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

  const [managementPinNew, setManagementPinNew] = useState("");
  const [managementPinConfirm, setManagementPinConfirm] = useState("");
  const [managementPinSubmitting, setManagementPinSubmitting] = useState(false);
  const [managementPinMessage, setManagementPinMessage] = useState<string | null>(null);
  const [managementPinError, setManagementPinError] = useState<string | null>(null);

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
  const [lowStockWarehouseItems, setLowStockWarehouseItems] = useState<
    { item_id: string; item_name: string; unit_name: string | null; qty: number; safety_stock: number }[]
  >([]);
  const [lowStockWarehouseLoading, setLowStockWarehouseLoading] = useState(false);
  const [lowStockWarehouseError, setLowStockWarehouseError] = useState<string | null>(null);
  const [lowStockOutletItems, setLowStockOutletItems] = useState<
    { outlet_id: string; outlet_name: string; item_id: string; item_name: string; unit_name: string | null; qty: number; safety_stock: number }[]
  >([]);
  const [lowStockOutletLoading, setLowStockOutletLoading] = useState(false);
  const [lowStockOutletError, setLowStockOutletError] = useState<string | null>(null);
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

  // Check authentication and role, redirect appropriately
  useEffect(() => {
    if (!isLoading) {
      const role = (user?.role || "").toLowerCase().trim();
      console.log("🔍 Dashboard role check:", { role, user, isLoading });
      
      const allowed = 
        role === "management" || 
        role === "super admin" || 
        role === "superadmin" ||
        role === "admin" ||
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
  const fmtDate = (d: Date) => d.toISOString().split("T")[0];
  const fmtHour = (d: Date) => `${d.getHours().toString().padStart(2, "0")}:00`;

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
        const res = await fetch('/api/dashboard/overview');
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
  }, [currentPage]);

  useEffect(() => {
    if (currentPage !== "dashboard") return;

    const loadLowStockWarehouse = async () => {
      try {
        setLowStockWarehouseLoading(true);
        setLowStockWarehouseError(null);
        const res = await fetch("/api/monitoring/low-stock-warehouse?limit=50", {
          cache: "no-store",
        });
        const json = await res.json().catch(() => null);

        if (!res.ok || json?.success === false) {
          throw new Error(json?.error || `HTTP ${res.status}`);
        }

        const data = Array.isArray(json?.data) ? json.data : [];
        setLowStockWarehouseItems(
          data.map((row: any) => ({
            item_id: String(row.item_id ?? ""),
            item_name: row.item_name || "-",
            unit_name: row.unit_name || null,
            qty: Number(row.qty || 0),
            safety_stock: Number(row.safety_stock || 0),
          }))
        );
      } catch (e: any) {
        setLowStockWarehouseError(e?.message || "Gagal memuat stok warehouse menipis");
        setLowStockWarehouseItems([]);
      } finally {
        setLowStockWarehouseLoading(false);
      }
    };

    const loadLowStockOutlet = async () => {
      try {
        setLowStockOutletLoading(true);
        setLowStockOutletError(null);
        const res = await fetch("/api/monitoring/low-stock?limit=50", {
          cache: "no-store",
        });
        const json = await res.json().catch(() => null);

        if (!res.ok || json?.success === false) {
          throw new Error(json?.error || `HTTP ${res.status}`);
        }

        const data = Array.isArray(json?.data) ? json.data : [];
        setLowStockOutletItems(
          data.map((row: any) => ({
            outlet_id: String(row.warehouse_id ?? ""),
            outlet_name: row.warehouse_name || "-",
            item_id: String(row.item_id ?? ""),
            item_name: row.item_name || "-",
            unit_name: row.unit_name || null,
            qty: Number(row.qty || 0),
            safety_stock: Number(row.safety_stock || 0),
          }))
        );
      } catch (e: any) {
        setLowStockOutletError(e?.message || "Gagal memuat stok outlet menipis");
        setLowStockOutletItems([]);
      } finally {
        setLowStockOutletLoading(false);
      }
    };

    loadLowStockWarehouse();
    loadLowStockOutlet();

    const intervalId = window.setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      loadLowStockWarehouse();
      loadLowStockOutlet();
    }, 60000);

    const onVisibilityChange = () => {
      if (document.hidden) return;
      loadLowStockWarehouse();
      loadLowStockOutlet();
    };

    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [currentPage]);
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
        items: ["Approval Petty Cash", "History Petty Cash"],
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
          {currentPage === "operasional" &&
            (currentSubPage === "Approval Petty Cash"
              ? "Maintenance/Teknisi Ops / Approval Petty Cash"
              : currentSubPage === "History Petty Cash"
              ? "Maintenance/Teknisi Ops / History Petty Cash"
              : "Maintenance/Teknisi Ops")}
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
            <div className="px-4 pt-4 pb-3">
              <div className="bg-[#1283e3] text-white rounded-2xl p-3">
                <button
                  className="w-full flex items-center justify-between"
                  onClick={() => setProfileDropdownOpen(!profileDropdownOpen)}
                >
                  <div>
                    <div className="font-semibold leading-tight">
                      {(user?.full_name || user?.username) ?? "-"}
                    </div>
                    <div className="text-xs opacity-90">
                      Management
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <div
                      className="w-10 h-10 rounded-full flex items-center justify-center ring-2 ring-white/40 shadow-md"
                      style={{ backgroundColor: avatarBg }}
                    >
                      <span className="text-white font-bold">{initial}</span>
                    </div>
                    <ChevronDownIcon
                      className={`w-4 h-4 chevron-smooth ${
                        profileDropdownOpen ? "rotate-180" : ""
                      }`}
                    />
                  </div>
                </button>

                {/* Profile Dropdown Menu */}
                <div
                  className={`mt-3 overflow-hidden smooth-dropdown ${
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
                      className="w-full flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-white/20 transition-all duration-200 ease-in-out text-left"
                    >
                      <UserIcon className="w-4 h-4" />
                      <span>Profil</span>
                    </button>
                    <button
                      onClick={() => setShowLogoutConfirm(true)}
                      className="w-full flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-red-500/20 transition-all duration-200 ease-in-out text-left text-red-200"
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
            </div>

            {/* Top metric cards (layout mirip wireframe kedua) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-4">
              <div className="bg-white rounded-xl border border-[#e6eef7] p-4 flex flex-col gap-1">
                <div className="text-xs text-[#6b7486] uppercase tracking-wide">Omzet Hari Ini</div>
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
              <div className="bg-white rounded-xl border border-[#e6eef7] p-4 flex flex-col gap-4">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-full bg-red-50 text-red-500 flex items-center justify-center text-lg">!</div>
                  <div className="text-sm font-semibold text-[#111827]">Penting Diperhatikan</div>
                </div>
                <div className="space-y-3 text-sm">
                  <div>
                    <div className="text-xs font-semibold text-[#9ca3af] mb-1">STOK WAREHOUSE MENIPIS</div>
                    {lowStockWarehouseLoading && (
                      <div className="text-[#6b7280] text-xs">Memuat stok menipis...</div>
                    )}
                    {!lowStockWarehouseLoading && lowStockWarehouseError && (
                      <div className="text-[#6b7280] text-xs">Gagal memuat stok menipis: {lowStockWarehouseError}</div>
                    )}
                    {!lowStockWarehouseLoading && !lowStockWarehouseError && lowStockWarehouseItems.length === 0 && (
                      <div className="text-[#6b7280] text-xs">Tidak ada stok menipis.</div>
                    )}
                    {!lowStockWarehouseLoading && !lowStockWarehouseError && lowStockWarehouseItems.length > 0 && (
                      <div className="space-y-2 max-h-[168px] overflow-y-auto pr-1">
                        {lowStockWarehouseItems.map((row) => (
                          <div
                            key={`${row.item_id}-${row.item_name}`}
                            className="flex items-center justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-[#111827] truncate">{row.item_name}</div>
                              <div className="text-[11px] text-[#6b7280]">
                                Safety stock: {Number(row.safety_stock || 0).toLocaleString("id-ID")}
                              </div>
                            </div>
                            <div className="text-xs font-semibold text-red-600 whitespace-nowrap">
                              {Number(row.qty || 0).toLocaleString("id-ID")} {row.unit_name || ""}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                  <div>
                    <div className="text-xs font-semibold text-[#9ca3af] mb-1">STOK OUTLET MENIPIS</div>
                    {lowStockOutletLoading && (
                      <div className="text-[#6b7280] text-xs">Memuat stok menipis...</div>
                    )}
                    {!lowStockOutletLoading && lowStockOutletError && (
                      <div className="text-[#6b7280] text-xs">Gagal memuat stok menipis: {lowStockOutletError}</div>
                    )}
                    {!lowStockOutletLoading && !lowStockOutletError && lowStockOutletItems.length === 0 && (
                      <div className="text-[#6b7280] text-xs">Tidak ada stok menipis.</div>
                    )}
                    {!lowStockOutletLoading && !lowStockOutletError && lowStockOutletItems.length > 0 && (
                      <div className="space-y-2 max-h-[168px] overflow-y-auto pr-1">
                        {lowStockOutletItems.map((row) => (
                          <div
                            key={`${row.outlet_id}-${row.item_id}-${row.item_name}`}
                            className="flex items-center justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-[#111827] truncate">{row.item_name}</div>
                              <div className="text-[11px] text-[#6b7280] truncate">
                                Outlet: {row.outlet_name}
                              </div>
                              <div className="text-[11px] text-[#6b7280]">
                                Safety stock: {Number(row.safety_stock || 0).toLocaleString("id-ID")}
                              </div>
                            </div>
                            <div className="text-xs font-semibold text-red-600 whitespace-nowrap">
                              {Number(row.qty || 0).toLocaleString("id-ID")} {row.unit_name || ""}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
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
            <div className="bg-white rounded-xl border border-[#e6eef7] p-4">
              <h1 className="text-lg sm:text-xl font-semibold mb-2">
                Setting Pin Sprint Dashboard
              </h1>

              <div className="max-w-md">
                <div className="text-sm text-[#6b7280] mb-4">
                  Masukkan PIN baru dan konfirmasi, lalu klik Simpan.
                </div>

                <div className="space-y-3">
                  <div>
                    <div className="text-sm font-medium mb-1">PIN Baru</div>
                    <input
                      value={managementPinNew}
                      onChange={(e) => {
                        const onlyNumbers = e.target.value.replace(/\D/g, "");
                        setManagementPinNew(onlyNumbers);
                      }}
                      type="password"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      maxLength={6}
                      className="w-full border border-[#e6eef7] rounded-lg px-3 py-2 text-sm outline-none focus:border-[#1283e3]"
                      placeholder="Masukkan PIN baru"
                    />
                  </div>

                  <div>
                    <div className="text-sm font-medium mb-1">Konfirmasi PIN Baru</div>
                    <input
                      value={managementPinConfirm}
                      onChange={(e) => {
                        const onlyNumbers = e.target.value.replace(/\D/g, "");
                        setManagementPinConfirm(onlyNumbers);
                      }}
                      type="password"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      maxLength={6}
                      className="w-full border border-[#e6eef7] rounded-lg px-3 py-2 text-sm outline-none focus:border-[#1283e3]"
                      placeholder="Ulangi PIN baru"
                    />
                  </div>

                  {managementPinError && (
                    <div className="text-sm text-red-600">{managementPinError}</div>
                  )}
                  {managementPinMessage && (
                    <div className="text-sm text-green-700">{managementPinMessage}</div>
                  )}

                  <button
                    type="button"
                    onClick={handleSaveManagementPin}
                    disabled={managementPinSubmitting}
                    className={`h-10 px-4 rounded-lg text-sm font-semibold text-white transition-all duration-200 ease-out ${
                      managementPinSubmitting
                        ? "bg-[#1283e3]/60 cursor-not-allowed"
                        : "bg-[#1283e3] hover:bg-[#0f6fbf] active:scale-95"
                    }`}
                  >
                    {managementPinSubmitting ? "Menyimpan..." : "Simpan"}
                  </button>
                </div>
              </div>
            </div>
          )}
        {currentPage === "operasional" &&
          (currentSubPage === "Approval Petty Cash" ? (
            <TopupApprovalPage />
          ) : currentSubPage === "History Petty Cash" ? (
            <TopupHistoryPage />
          ) : (
            <OperasionalPage
              activeTab={currentSubPage || "cash-ledger"}
              onTabChange={(tab) => setCurrentSubPage(tab)}
            />
          ))}
        {currentPage === "inventory" && (
          <InventoryManagementPage
            activeTab={currentSubPage || "goods-receipt"}
            onTabChange={(tab) => setCurrentSubPage(tab)}
          />
        )}
        {currentPage === "outlet-crud" &&
          currentSubPage === "Kelola Outlet" && <OutletCrudPage />}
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
            className="fixed inset-0 z-50 bg-black/30"
            onClick={() => {
              if (!profileSubmitting) {
                setShowProfileModal(false);
                setProfileEditMode(false);
                setProfileError(null);
              }
            }}
          />
          <div className="fixed z-50 inset-x-0 top-1/2 -translate-y-1/2 mx-auto max-w-sm w-[90%]">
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
                      role_id: null,
                      username: profileUsername,
                      full_name: profileFullName || null,
                      email: profileEmail || null,
                      phone: profilePhone || null,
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
              <div className="relative bg-white rounded-3xl shadow-2xl border border-[#d9e2f2] overflow-hidden profile-card-anim">
                <div className="h-20 bg-gradient-to-r from-[#1283e3] via-[#0f6bb8] to-[#1283e3]" />
                <div className="p-6 pt-0 -mt-10">
                  <div className="flex items-center gap-4 mb-6">
                    <div
                      className="w-16 h-16 rounded-full flex items-center justify-center text-white text-2xl font-bold ring-4 ring-white shadow-lg"
                      style={{ backgroundColor: avatarBg }}
                    >
                      {initial}
                    </div>
                    <div>
                      <div className="text-xl font-semibold text-white leading-tight">
                        {(user?.full_name || user?.username) ?? "-"}
                      </div>
                      <div className="text-xs tracking-[0.18em] text-black mt-2 uppercase">
                        {user?.role || "-"}
                      </div>
                    </div>
                  </div>

                  <div className="border-t border-[#e6eef7] pt-4 mt-1" />

                  <div className="space-y-3 text-sm mt-1">
                    <div className="space-y-1">
                      <div className="text-[#7a8190]">Nama Lengkap</div>
                      {profileEditMode ? (
                        <input
                          className="w-full px-3 py-2 rounded-lg border border-[#d0d7e6] focus:outline-none focus:ring-2 focus:ring-[#1283e3] text-[#1d2430]"
                          value={profileFullName}
                          onChange={(e) => setProfileFullName(e.target.value)}
                          disabled={profileSubmitting}
                          placeholder="Nama Lengkap"
                        />
                      ) : (
                        <div className="font-medium break-all text-[#1d2430]">
                          {user?.full_name || "-"}
                        </div>
                      )}
                    </div>
                    <div className="space-y-1">
                      <div className="text-[#7a8190]">Username</div>
                      {profileEditMode ? (
                        <input
                          className="w-full px-3 py-2 rounded-lg border border-[#d0d7e6] focus:outline-none focus:ring-2 focus:ring-[#1283e3] text-[#1d2430]"
                          value={profileUsername}
                          onChange={(e) => setProfileUsername(e.target.value)}
                          disabled={profileSubmitting}
                        />
                      ) : (
                        <div className="font-medium break-all text-[#1d2430]">
                          @{user?.username}
                        </div>
                      )}
                    </div>
                    <div className="space-y-1">
                      <div className="text-[#7a8190]">Whatsapp</div>
                      {profileEditMode ? (
                        <input
                          className="w-full px-3 py-2 rounded-lg border border-[#d0d7e6] focus:outline-none focus:ring-2 focus:ring-[#1283e3] text-[#1d2430]"
                          value={profilePhone}
                          onChange={(e) => setProfilePhone(e.target.value)}
                          disabled={profileSubmitting}
                          placeholder="Contoh: 08123456789"
                        />
                      ) : (
                        <div className="font-medium break-all text-[#1d2430]">
                          {user?.phone || "-"}
                        </div>
                      )}
                    </div>
                    <div className="space-y-1">
                      <div className="text-[#7a8190]">Email</div>
                      {profileEditMode ? (
                        <input
                          type="email"
                          className="w-full px-3 py-2 rounded-lg border border-[#d0d7e6] focus:outline-none focus:ring-2 focus:ring-[#1283e3] text-[#1d2430]"
                          value={profileEmail}
                          onChange={(e) => setProfileEmail(e.target.value)}
                          disabled={profileSubmitting}
                          placeholder="nama@example.com"
                        />
                      ) : (
                        <div className="font-medium break-all text-[#1d2430]">
                          {user?.email || "-"}
                        </div>
                      )}
                    </div>
                  </div>

                  {profileError && (
                    <div className="mt-4 text-xs text-red-600">
                      {profileError}
                    </div>
                  )}

                  <div className="mt-7 flex justify-between items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (profileSubmitting) return;
                        if (profileEditMode) {
                          setProfileFullName(user?.full_name || "");
                          setProfileUsername(user?.username || "");
                          setProfilePhone(user?.phone || "");
                          setProfileEmail(user?.email || "");
                          setProfileEditMode(false);
                          setProfileError(null);
                        } else {
                          setProfileFullName(user?.full_name || "");
                          setProfileEditMode(true);
                        }
                      }}
                      className="px-4 py-2.5 rounded-lg border border-[#1283e3] text-[#1283e3] hover:bg-[#eef5ff] transition-colors text-sm font-semibold disabled:opacity-60"
                      disabled={profileSubmitting}
                    >
                      {profileEditMode ? "Batal Edit" : "Edit"}
                    </button>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          if (profileSubmitting) return;
                          setShowProfileModal(false);
                          setProfileEditMode(false);
                          setProfileError(null);
                        }}
                        className="px-4 py-2.5 bg-gray-200 text-[#1d2430] rounded-lg hover:bg-gray-300 transition-colors text-sm font-semibold shadow-sm disabled:opacity-60"
                        disabled={profileSubmitting}
                      >
                        Tutup
                      </button>
                      {profileEditMode && (
                        <button
                          type="submit"
                          className="px-4 py-2.5 bg-[#1283e3] text-white rounded-lg hover:bg-[#0f6bb8] transition-colors text-sm font-semibold shadow-md disabled:opacity-60"
                          disabled={profileSubmitting}
                        >
                          {profileSubmitting ? "Menyimpan..." : "Simpan"}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </form>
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
    </div>
  );
}
