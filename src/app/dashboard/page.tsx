"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import * as XLSX from "xlsx-js-style";
import { useAuth } from "../contexts/AuthContext";
import { useRouter } from "next/navigation";
import RiwayatOutletPage from "../central-kitchen-warehouse/transaksi-outlet/page";
import { CashierStateProvider } from "../central-kitchen-warehouse/StateContext";
import OrderSupplierListPage from "../central-kitchen-warehouse/inventory/order-supplier-list/page";
import RiwayatStockOpnamePage from "../central-kitchen-warehouse/inventory/riwayat/page";
import MonitoringStokOutletPage from "../central-kitchen-warehouse/monitoring-outlet/monitoring-stok-outlet/page";
import MonitoringSOOutletPage from "../central-kitchen-warehouse/monitoring-outlet/monitoring-so/page";
import ProductListPage from "./components/ProductListPage";
import CategoryPage from "./components/CategoryPage";
import PackagePage from "./components/PackagePage";
import OthersPage from "./components/OthersPage";
import DawaMonitoring from "../monitoring/page";
import PinSignal from "../pin-signal/PinSignal";
import VoucherDiscountPage from "./components/VoucherDiscountPage";
import InventoryPage from "./components/InventoryPage";
import SpecialTypePage from "./components/SpecialTypePage";
import BarcodePage from "./components/BarcodePage";
import DepositPage from "./components/DepositPage";
import CustomersSuppliersPage from "./components/CustomersSuppliersPage";
import AbsensiKaryawanPage from "./components/AbsensiKaryawanPage";
import DataGajiKaryawanPage from "./components/DataGajiKaryawanPage";
import SlipGajiPage from "./components/SlipGajiPage";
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
import ApprovalManagementPage from "./components/ApprovalManagementPage";
import HapusSaldoTeknisiPage from "../admin/hapus-saldo-teknisi/page";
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
  MaintenanceToolIcon,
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
} from "../components/Icons";
import DatabaseConnectionPopup from "../components/DatabaseConnectionPopup";
import ResetFitur from "../ResetFitur/ResetFitur";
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
  const hasAutoSelectedOutlet = useRef(false); // auto-select outlet hanya sekali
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

  // ─── Selisih Bahan ───
  type UsageRow = { item_name: string; unit_name: string | null; stok_awal: number; terpakai: number; rusak: number; x1: number; x2: number; selisih: number; status: string; outlet_name: string; opname_date: string | null };
  const [usageRows, setUsageRows] = useState<UsageRow[]>([]);
  const [usageLoading, setUsageLoading] = useState(false);
  const [usageError, setUsageError] = useState<string | null>(null);
  const [outletOptions, setOutletOptions] = useState<{ id: string; name: string }[]>([]);
  const [outletLoading, setOutletLoading] = useState(false);
  const [selectedOutletIds, setSelectedOutletIds] = useState<string[]>([]); // [] = semua outlet
  const [outletSearch, setOutletSearch] = useState("");
  const [outletDropdownOpen, setOutletDropdownOpen] = useState(false);
  const outletDropdownRef = useRef<HTMLDivElement>(null);
  const [usageMonth, setUsageMonth] = useState(() => new Date().toISOString().slice(0, 7)); // Default: bulan ini
  const [usageWeek, setUsageWeek] = useState(() => {
    const day = new Date().getDate();
    if (day <= 7) return "1";
    if (day <= 14) return "2";
    if (day <= 21) return "3";
    return "4";
  }); // Default: Minggu berjalan
  const [usageOpnameType, setUsageOpnameType] = useState("bahan_baku"); // Default: semua tipe bahan baku
  const [usageCurrentPage, setUsageCurrentPage] = useState(1);
  const [usageTotalPages, setUsageTotalPages] = useState(1);

  // ─── HPP Omzet Periode (untuk kalkulasi % HPP) ───
  const [hppOmzetPeriode, setHppOmzetPeriode] = useState<number | null>(null);
  const [hppOmzetLoading, setHppOmzetLoading] = useState(false);

  const [dashboardMetrics, setDashboardMetrics] = useState<{
    omzetHariIni: number;
    totalTransaksiHariIni: number;
    totalTransaksiSemua?: number;
    cabangTeramai: { name: string; code: string | null; omzet: number } | null;
    menuTerlaris: { name: string; totalQty: number } | null;
    latestTransactions: { id: string; created_at?: string | Date; outlet: string; menu: string; qty: number; total: number }[];
    outletRanking?: { id: string; name: string; code: string | null; omzet: number }[];
    menuRanking?: { id: string; name: string; totalQty: number }[];
  } | null>(null);
  const [dashboardMetricsLoading, setDashboardMetricsLoading] = useState(false);
  const [dashboardMetricsError, setDashboardMetricsError] = useState<string | null>(null);
  const [showOutletRankingModal, setShowOutletRankingModal] = useState(false);
  const [showMenuRankingModal, setShowMenuRankingModal] = useState(false);

  const handleExportUsageExcel = () => {
    if (!usageRows.length) return;
    const outletName = selectedOutletIds.length === 0
      ? "Semua Outlet"
      : selectedOutletIds.length === 1
      ? (outletOptions.find((o) => o.id === selectedOutletIds[0])?.name || "Outlet")
      : `${selectedOutletIds.length} Outlet`;
    const now = new Date().toLocaleDateString("id-ID");
    
    // Hitung total penggunaan HPP
    const totalHppQty = usageRows.reduce((sum, r) => {
      const pemakaian = r.stok_awal - r.x2;
      return sum + (pemakaian > 0 ? pemakaian : 0);
    }, 0);

    const hppPercent =
      hppOmzetPeriode && hppOmzetPeriode > 0
        ? ((totalHppQty / hppOmzetPeriode) * 100).toFixed(2) + "%"
        : "N/A";

    const headers = [
      "Outlet",
      "Bahan Baku",
      "Satuan",
      "Stok Awal",
      "Terpakai (Penjualan)",
      "Rusak/Waste",
      "X1 (Sistem)",
      "X2 (Stok Opname)",
      "Selisih (X1 - X2)",
      "Pemakaian (Stok Awal - X2)",
      "Status",
    ];

    const totalCols = headers.length;
    const sheetLastCol = XLSX.utils.encode_col(totalCols - 1);

    const BORDER_COLOR = "FFE5E7EB";
    const border = {
      top: { style: "thin", color: { rgb: BORDER_COLOR } },
      bottom: { style: "thin", color: { rgb: BORDER_COLOR } },
      left: { style: "thin", color: { rgb: BORDER_COLOR } },
      right: { style: "thin", color: { rgb: BORDER_COLOR } },
    } as const;

    const makeCell = (
      v: any,
      opts?: {
        bold?: boolean;
        fontColor?: string;
        bgColor?: string;
        hAlign?: "left" | "center" | "right";
        vAlign?: "top" | "center" | "bottom";
        numFmt?: string;
        wrapText?: boolean;
        fontSize?: number;
      }
    ): any => {
      const isNumber = typeof v === "number" && Number.isFinite(v);
      return {
        v,
        t: isNumber ? "n" : "s",
        s: {
          font: {
            name: "Arial",
            sz: opts?.fontSize ?? 10,
            bold: !!opts?.bold,
            color: opts?.fontColor ? { rgb: opts.fontColor } : undefined,
          },
          fill: opts?.bgColor
            ? { patternType: "solid", fgColor: { rgb: opts.bgColor } }
            : undefined,
          alignment: {
            horizontal: opts?.hAlign ?? "left",
            vertical: opts?.vAlign ?? "center",
            wrapText: opts?.wrapText ?? false,
          },
          border,
          numFmt: opts?.numFmt,
        },
      };
    };

    const padRow = (first: any, style: any) => {
      const row = Array.from({ length: totalCols }, () => makeCell("", style));
      row[0] = first;
      return row;
    };

    const merges: { s: { r: number; c: number }; e: { r: number; c: number } }[] = [];
    const wsData: any[][] = [];

    const addMergedFullRow = (text: string, style: any) => {
      const rowIdx = wsData.length;
      wsData.push(
        padRow(
          makeCell(text, style),
          style
        )
      );
      merges.push({ s: { r: rowIdx, c: 0 }, e: { r: rowIdx, c: totalCols - 1 } });
    };

    addMergedFullRow("Laporan Selisih Bahan", {
      bold: true,
      fontColor: "FFFFFFFF",
      bgColor: "FF1283E3",
      hAlign: "center",
      fontSize: 14,
    });
    addMergedFullRow(`Outlet: ${outletName}`, {
      bold: true,
      bgColor: "FFEFF6FF",
      fontColor: "FF1D4ED8",
      hAlign: "center",
      fontSize: 11,
    });
    addMergedFullRow(`Tanggal Export: ${now}`, {
      bgColor: "FFF8FAFC",
      fontColor: "FF334155",
      hAlign: "center",
    });
    wsData.push(Array.from({ length: totalCols }, () => makeCell("", { bgColor: "FFFFFFFF" })));

    wsData.push(
      headers.map((h) =>
        makeCell(h, {
          bold: true,
          bgColor: "FFE3F2FD",
          fontColor: "FF0F172A",
          hAlign: "center",
          wrapText: true,
        })
      )
    );

    for (const r of usageRows) {
      const pemakaian = r.stok_awal - r.x2;
      const pemakaianVal = pemakaian > 0 ? pemakaian : 0;

      const selisihVal = Number(r.selisih || 0);
      const selisihStyle =
        selisihVal === 0
          ? { bgColor: "FFDCFCE7", fontColor: "FF166534" }
          : selisihVal > 0
          ? { bgColor: "FFFFF7ED", fontColor: "FF9A3412" }
          : { bgColor: "FFFEE2E2", fontColor: "FF991B1B" };

      wsData.push([
        makeCell(r.outlet_name, { hAlign: "left" }),
        makeCell(r.item_name, { hAlign: "left" }),
        makeCell(r.unit_name || "", { hAlign: "left" }),
        makeCell(Number(r.stok_awal || 0), { hAlign: "right", numFmt: "#,##0.00" }),
        makeCell(Number(r.terpakai || 0), { hAlign: "right", numFmt: "#,##0.00" }),
        makeCell(Number(r.rusak || 0), { hAlign: "right", numFmt: "#,##0.00" }),
        makeCell(Number(r.x1 || 0), { hAlign: "right", numFmt: "#,##0.00" }),
        makeCell(Number(r.x2 || 0), { hAlign: "right", numFmt: "#,##0.00" }),
        makeCell(selisihVal, {
          hAlign: "right",
          numFmt: "#,##0.00",
          ...selisihStyle,
          bold: true,
        }),
        makeCell(Number(pemakaianVal || 0), { hAlign: "right", numFmt: "#,##0.00" }),
        makeCell(r.status, { hAlign: "left", ...selisihStyle, bold: selisihVal !== 0 }),
      ]);
    }

    wsData.push(Array.from({ length: totalCols }, () => makeCell("", { bgColor: "FFFFFFFF" })));

    addMergedFullRow("Ringkasan", {
      bold: true,
      fontColor: "FFFFFFFF",
      bgColor: "FF0F172A",
      hAlign: "left",
      fontSize: 11,
    });

    const addSummaryRow = (
      label: string,
      value: any,
      opts?: { isNumber?: boolean; numFmt?: string }
    ) => {
      const rowIdx = wsData.length;
      const labelCell = makeCell(label, {
        bold: true,
        bgColor: "FFF1F5F9",
        fontColor: "FF0F172A",
        hAlign: "left",
      });
      const valueCell = makeCell(
        value,
        opts?.isNumber
          ? { hAlign: "right", numFmt: opts?.numFmt ?? "#,##0.00" }
          : { hAlign: "left" }
      );

      const row = Array.from({ length: totalCols }, () => makeCell("", {}));
      row[0] = labelCell;
      row[1] = valueCell;
      wsData.push(row);
      merges.push({ s: { r: rowIdx, c: 1 }, e: { r: rowIdx, c: totalCols - 1 } });
    };

    addSummaryRow("Total Bahan Item", usageRows.length, { isNumber: true, numFmt: "#,##0" });
    addSummaryRow("Total Pemakaian (HPP Qty)", totalHppQty, { isNumber: true, numFmt: "#,##0.00" });
    addSummaryRow(
      "Omzet Pendapatan",
      hppOmzetPeriode ? `Rp ${hppOmzetPeriode.toLocaleString("id-ID")}` : "Rp 0"
    );
    addSummaryRow("% HPP", hppPercent);

    const ws = XLSX.utils.aoa_to_sheet(wsData);
    ws["!merges"] = merges;
    ws["!cols"] = [
      { wch: 20 },
      { wch: 30 },
      { wch: 10 },
      { wch: 14 },
      { wch: 18 },
      { wch: 14 },
      { wch: 14 },
      { wch: 16 },
      { wch: 16 },
      { wch: 22 },
      { wch: 14 },
    ];
    ws["!rows"] = [
      { hpt: 26 },
      { hpt: 18 },
      { hpt: 18 },
      { hpt: 8 },
      { hpt: 22 },
    ];

    ws["!freeze"] = {
      xSplit: 0,
      ySplit: 5,
      topLeftCell: "A6",
      activePane: "bottomLeft",
      state: "frozen",
    };

    ws["!autofilter"] = { ref: `A5:${sheetLastCol}5` };

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Selisih Bahan");
    XLSX.writeFile(wb, `selisih_bahan_${outletName.replace(/\s+/g, "_")}.xlsx`);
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
      if (typeof data.currentSubPage === "string") {
        setCurrentSubPage(
          data.currentSubPage === "Transaction"
            ? "Transaksi Outlet"
            : data.currentSubPage
        );
      }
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
      const msg = "PIN baru dan konfirmasi wajib diisi";
      setManagementPinError(msg);
      return;
    }
    if (!/^\d{6}$/.test(newPin) || !/^\d{6}$/.test(confirmPin)) {
      const msg = "PIN harus 6 digit angka";
      setManagementPinError(msg);
      return;
    }
    if (newPin !== confirmPin) {
      const msg = "Konfirmasi PIN tidak sama";
      setManagementPinError(msg);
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
      const msg = e?.message || "Gagal menyimpan PIN";
      setManagementPinError(msg);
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

  // (usageMonth derived variables removed — now using usageStartDate/usageEndDate)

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

  // Ambil daftar outlet dari /api/outlet — sama persis dengan forecasting-outlet page
  useEffect(() => {
    if (currentPage !== "dashboard") return;
    setOutletLoading(true);
    const run = async () => {
      try {
        const res = await fetch("/api/outlet?page=1&limit=200");
        const json = await res.json().catch(() => ({}));
        if (!res.ok || json?.success === false) return;
        const rows: any[] = Array.isArray(json?.data) ? json.data : [];
        setOutletOptions(rows.map((o: any) => ({
          id: String(o.id),
          name: (o.name as string) || "Tanpa Nama",
        })));
      } catch {
        setOutletOptions([]);
      } finally {
        setOutletLoading(false);
      }
    };
    run();
  }, [currentPage]);

  // Tutup dropdown outlet saat klik di luar
  useEffect(() => {
    if (!outletDropdownOpen) return;
    const handler = (e: MouseEvent) => {
      if (outletDropdownRef.current && !outletDropdownRef.current.contains(e.target as Node)) {
        setOutletDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [outletDropdownOpen]);

  // Fetch data selisih bahan — fetch semua outlet, tampil setelah semua selesai
  useEffect(() => {
    if (currentPage !== "dashboard") return;

    const BATCH_SIZE = 5;

    const processOutlet = async ({ id: outletId, name: outletName }: { id: string; name: string }): Promise<UsageRow[]> => {
      try {
        const params = new URLSearchParams();
        params.append("outlet_id", outletId);
        params.append("opname_type", usageOpnameType);
        if (usageMonth) params.append("month", usageMonth);
        if (usageOpnameType !== "besar_rutin" && usageWeek) {
          params.append("week", usageWeek);
        }
        
        const res = await fetch(`/api/warehouse/forecasting?${params.toString()}`);
        const json = await res.json().catch(() => null);
        if (!res.ok || json?.success === false) return [];
        const data = json?.data || {};
        const itemsData: any[] = Array.isArray(data.warehouse_items) ? data.warehouse_items : [];
        if (!itemsData.length) return [];
        const resolvedName = outletName || data.latest_opname?.outlet_name || outletId;
        const resolvedOpnameDate = data.latest_opname?.opname_date || null;
        if (!resolvedOpnameDate) return []; // Jangan tampilkan Outlet yang belum SO
        
        return itemsData.map((wi: any) => {
          // X1 = Stok Sistem Akhir (Hasil hitung: Stok Awal - Terpakai - Rusak)
          const x1 = Number(wi.opname_stock_qty) || 0;
          
          // X2 = Stok Fisik (Diambil hanya dari SO Mingguan terbaru)
          const x2 = Number(wi.actual_opname_qty) || 0;
          
          // Selisih = X1 - X2
          const selisih = x1 - x2;
          
          return {
            outlet_name: resolvedName,
            opname_date: resolvedOpnameDate,
            item_name: (wi.item_name as string) || "-",
            unit_name: (wi.unit_name as string) || null,
            stok_awal: Number(wi.stok_awal) || 0,
            terpakai: Number(wi.usage_qty) || 0,
            rusak: Number(wi.damaged_qty) || 0,
            x1, x2, selisih,
            status: !resolvedOpnameDate ? "Belum SO" : (selisih === 0 ? "Normal" : "Upnormal"),
          };
        }).filter((row) => !(row.x1 === 0 && row.x2 === 0));
      } catch {
        return [];
      }
    };

    let cancelled = false;
    setUsageLoading(true);
    setUsageError(null);
    setUsageRows([]);

    (async () => {
      try {
        // Tentukan target outlet — hanya proses jika ada outlet yang dipilih
        if (selectedOutletIds.length === 0) {
          if (!cancelled) {
            setUsageRows([]);
            setUsageLoading(false);
            setUsageTotalPages(1);
          }
          return;
        }

        let targetOutlets: { id: string; name: string }[] = selectedOutletIds.map((id) => ({
          id,
          name: outletOptions.find((o) => o.id === id)?.name || "",
        }));

        // Batch proses untuk semua outlet yang dipilih
        const allRows: UsageRow[] = [];
        
        for (let i = 0; i < targetOutlets.length; i += BATCH_SIZE) {
          if (cancelled) return;
          const batch = targetOutlets.slice(i, i + BATCH_SIZE);
          const results = await Promise.all(batch.map(processOutlet));
          for (const r of results) allRows.push(...r);
        }

        if (cancelled) return;
        
        // --- Deduplikasi data yang double (berdasarkan outlet + nama bahan) ---
        // Jika ada nama yang sama (misal "Jahe Merah kg" & "Jahe Merah gr"),
        // KITA HANYA AMBIL SALAH SATU YANG TERBARU (diprioritaskan yang 'gr'), tanpa menjumlahkan angkanya.
        const deduplicatedMap = new Map<string, UsageRow>();
        
        for (const row of allRows) {
          const key = `${row.outlet_name}_${row.item_name.toLowerCase()}`;
          const existing = deduplicatedMap.get(key);
          
          if (!existing) {
            deduplicatedMap.set(key, row);
          } else {
            // Jika double, cek mana yang satuannya "gr"
            const isCurrentGr = row.unit_name?.toLowerCase() === 'gr';
            const isExistingGr = existing.unit_name?.toLowerCase() === 'gr';
            
            // Override dengan row saat ini JIKA row ini adalah 'gr' sedangkan existing bukan 'gr'
            // Angka/nilai murni ditimpa (diabaikan), tidak ada penjumlahan sama sekali
            if (isCurrentGr && !isExistingGr) {
              deduplicatedMap.set(key, row);
            }
          }
        }
        const filteredRows = Array.from(deduplicatedMap.values());

        // Urutkan data
        const sortedRows = filteredRows.sort((a, b) => {
          const cmp = a.outlet_name.localeCompare(b.outlet_name, "id");
          return cmp !== 0 ? cmp : Math.abs(b.selisih) - Math.abs(a.selisih);
        });

        // Hitung total halaman berdasarkan jumlah outlet unik yang ADA datanya
        const uniqueOutletsWithData = new Set(sortedRows.map(r => r.outlet_name)).size;
        const ITEMS_PER_PAGE = 10;
        const totalP = Math.max(1, Math.ceil(uniqueOutletsWithData / ITEMS_PER_PAGE));
        
        setUsageTotalPages(totalP);
        setUsageRows(sortedRows);
      } catch (e: any) {
        if (!cancelled) setUsageError(e?.message || "Gagal memuat selisih bahan");
      } finally {
        if (!cancelled) setUsageLoading(false);
      }
    })();

    return () => { cancelled = true; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentPage, selectedOutletIds, usageMonth, usageWeek, usageOpnameType, usageCurrentPage]);

  // Reset pagination saat filter berganti
  useEffect(() => {
    setUsageCurrentPage(1);
  }, [selectedOutletIds, usageMonth, usageWeek, usageOpnameType]);

  // Fetch omzet periode SO untuk menghitung % HPP
  useEffect(() => {
    if (currentPage !== "dashboard") return;
    let cancelled = false;
    setHppOmzetLoading(true);
    setHppOmzetPeriode(null);

    (async () => {
      try {
        // Hitung rentang tanggal berdasarkan usageMonth + usageWeek (sama dengan filter SO)
        const [y, m] = (usageMonth || "").split("-");
        const yN = Number(y);
        const mN = Number(m);
        let startDate = "";
        let endDate = "";

        if (y && m) {
          const endOfMonth = new Date(yN, mN, 0).getDate();
          if (usageWeek === "1") {
            startDate = `${y}-${m}-01`;
            endDate   = `${y}-${m}-07`;
          } else if (usageWeek === "2") {
            startDate = `${y}-${m}-08`;
            endDate   = `${y}-${m}-14`;
          } else if (usageWeek === "3") {
            startDate = `${y}-${m}-15`;
            endDate   = `${y}-${m}-21`;
          } else if (usageWeek === "4") {
            startDate = `${y}-${m}-22`;
            endDate   = `${y}-${m}-${String(endOfMonth).padStart(2, "0")}`;
          } else {
            // Tidak ada filter minggu — ambil seluruh bulan
            startDate = `${y}-${m}-01`;
            endDate   = `${y}-${m}-${String(endOfMonth).padStart(2, "0")}`;
          }
        } else {
          // Fallback: minggu ini
          const now = new Date();
          const day = now.getDay();
          const diffToMonday = (day + 6) % 7;
          const monday = new Date(now);
          monday.setDate(now.getDate() - diffToMonday);
          const sunday = new Date(monday);
          sunday.setDate(monday.getDate() + 6);
          const fmt = (d: Date) =>
            `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
          startDate = fmt(monday);
          endDate   = fmt(sunday);
        }

        const params = new URLSearchParams();
        params.set("page", "1");
        params.set("limit", "2000");
        params.set("start_date", startDate);
        params.set("end_date", endDate);

        // Jika ada filter outlet, tambahkan ke params
        if (selectedOutletIds.length === 1) {
          params.set("outlet_id", selectedOutletIds[0]);
        }

        const res = await fetch(`/api/laporan-penjualan?${params.toString()}`);
        const json = await res.json().catch(() => ({}));
        const rows: any[] = Array.isArray(json?.data) ? json.data : Array.isArray(json) ? json : [];

        const totalOmzet = rows.reduce((sum: number, r: any) => {
          return sum + (Number(r.total_amount ?? r.amount ?? r.total ?? 0) || 0);
        }, 0);

        if (!cancelled) setHppOmzetPeriode(totalOmzet);
      } catch {
        if (!cancelled) setHppOmzetPeriode(null);
      } finally {
        if (!cancelled) setHppOmzetLoading(false);
      }
    })();

    return () => { cancelled = true; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentPage, usageMonth, usageWeek, selectedOutletIds]);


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
          "Transaksi Outlet",
          "Transaksi Warehouse",
          "Transaksi Ke Supplier",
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
        items: ["Data Gaji Karyawan", "Absensi Karyawan", "Slip Gaji"],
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
          "Riwayat Kas Keluar Outlet",
          "Riwayat Kas Masuk Outlet",
          "Riwayat Laporan Penjualan WH",
          "Riwayat Laporan Pembelian WH",
          "Laporan Laba Rugi",
          "Riwayat Laporan L/R Bulanan",
        ],
      },
      {
        key: "monitoring-outlet",
        title: "Monitoring Outlet",
        icon: <TrendingUpIcon className="w-5 h-5" />,
        items: ["Monitoring Outlet / Estimasi Stock", "Monitoring SO"],
      },
      {
        key: "operasional",
        title: "Maintenance/Teknisi Ops",
        icon: <MaintenanceToolIcon className="w-5 h-5" />,
        items: ["Approval Petty Cash", "History Petty Cash", "Rekening Bank Petty Cash", "Reset Saldo Petty Cash"],
      },
      {
        key: "warehouse",
        title: "Warehouse",
        icon: <ShoppingBagIcon className="w-5 h-5" />,
        items: [
          "Approval Management",
          "Rekening Bank Penjualan Warehouse",
          "Riwayat Stock Opname",
        ],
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
            currentSubPage === "Transaksi Outlet" &&
            "Transaksi & Pembayaran / Transaksi Outlet"}
          {currentPage === "transaksi" &&
            currentSubPage === "Transaksi Warehouse" &&
            "Transaksi & Pembayaran / Transaksi Warehouse"}
          {currentPage === "transaksi" &&
            currentSubPage === "Transaksi Ke Supplier" &&
            "Transaksi & Pembayaran / Transaksi Ke Supplier"}
          {currentPage === "pelanggan" &&
            (currentSubPage === "Tipe Pelanggan"
              ? "Pelanggan / Tipe Pelanggan"
              : "Pelanggan / Pelanggan")}
          {currentPage === "kepegawaian" &&
            currentSubPage === "Data Gaji Karyawan" &&
            "Kepegawaian / Data Gaji Karyawan"}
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
            currentSubPage === "Riwayat Kas Keluar Outlet" &&
            "Laporan & Pembukuan / Riwayat Kas Keluar Outlet"}
          {currentPage === "laporan" &&
            currentSubPage === "Riwayat Kas Masuk Outlet" &&
            "Laporan & Pembukuan / Riwayat Kas Masuk Outlet"}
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
          {currentPage === "monitoring-outlet" &&
            (currentSubPage === "Monitoring Outlet / Estimasi Stock"
              ? "Monitoring Outlet / Estimasi Stock"
              : currentSubPage === "Monitoring SO"
              ? "Monitoring Outlet / Monitoring SO"
              : "Monitoring Outlet")}
          {currentPage === "warehouse" &&
            (currentSubPage === "Rekening Bank Penjualan Warehouse"
              ? "Warehouse / Rekening Bank Penjualan Warehouse"
              : currentSubPage === "Approval Management"
              ? "Warehouse / Approval Management"
              : currentSubPage === "Riwayat Stock Opname"
              ? "Warehouse / Riwayat Stock Opname"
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
                      onClick={() => {
                        setNewPassword("");
                        setConfirmPassword("");
                        setPasswordError(null);
                        setPasswordSuccess(null);
                        setShowPasswordModal(true);
                        setProfileDropdownOpen(false);
                      }}
                      className="w-full flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-white/20 transition-all duration-200 ease-in-out text-left"
                    >
                      <LockIcon className="w-4 h-4" />
                      <span>Ubah Password</span>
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

                {ringkasanCabangRangeMode === "month" && (
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-gray-600">Pilih Bulan:</span>
                    <input
                      type="month"
                      value={`${dashboardDateRange.start.getFullYear()}-${String(
                        dashboardDateRange.start.getMonth() + 1
                      ).padStart(2, "0")}`}
                      onChange={(e) => {
                        const val = e.target.value; // format: "YYYY-MM"
                        if (!val) return;
                        const [y, m] = val.split("-").map(Number);
                        const start = new Date(y, m - 1, 1);
                        start.setHours(0, 0, 0, 0);
                        const end = new Date(y, m, 0);
                        end.setHours(0, 0, 0, 0);
                        setDashboardDateRange({ start, end });
                      }}
                      className="px-2 py-1.5 border border-gray-200 rounded-md text-xs"
                    />
                  </div>
                )}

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
                <div className="flex items-center gap-2">
                  <div className="text-xs text-[#6b7486] uppercase tracking-wide">Omzet</div>
                  <div className="text-[10px] text-[#9ca3af] bg-[#f3f4f6] px-1.5 py-0.5 rounded">
                    {dashboardDateRange.start.getTime() === dashboardDateRange.end.getTime()
                      ? dashboardDateRange.start.toLocaleDateString("id-ID", { day: "numeric", month: "short" })
                      : `${dashboardDateRange.start.toLocaleDateString("id-ID", { day: "numeric", month: "short" })} - ${dashboardDateRange.end.toLocaleDateString("id-ID", { day: "numeric", month: "short" })}`}
                  </div>
                </div>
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
                      setCurrentSubPage("Transaksi Outlet");
                    }}
                  >
                    Lihat Semua
                  </button>
                </div>
                <div className="overflow-x-auto">
                  <table className="min-w-full text-xs">
                    <thead className="text-[#9ca3af] border-b border-[#eef2f7]">
                      <tr>
                        <th className="py-1.5 pr-4 text-left font-medium">Timestamp</th>
                        <th className="py-1.5 pr-4 text-left font-medium">Outlet</th>
                        <th className="py-1.5 pr-4 text-left font-medium">Menu</th>
                        <th className="py-1.5 pr-4 text-right font-medium">Qty</th>
                        <th className="py-1.5 text-right font-medium">Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {dashboardMetricsLoading && (
                        <tr>
                          <td colSpan={5} className="py-4 text-center text-[#9ca3af]">
                            Memuat transaksi terbaru...
                          </td>
                        </tr>
                      )}
                      {!dashboardMetricsLoading && dashboardMetrics?.latestTransactions?.length === 0 && (
                        <tr>
                          <td colSpan={5} className="py-4 text-center text-[#9ca3af]">
                            Belum ada transaksi hari ini.
                          </td>
                        </tr>
                      )}
                      {!dashboardMetricsLoading && dashboardMetrics?.latestTransactions?.map((tx, idx) => (
                        <tr key={`${tx.id}-${idx}`} className="border-b border-[#f1f5f9]">
                          <td className="py-1.5 pr-4 text-left text-[#4b5563]">
                            {tx.created_at ? new Date(tx.created_at).toLocaleString("id-ID", {
                              day: "2-digit",
                              month: "short",
                              year: "numeric",
                              hour: "2-digit",
                              minute: "2-digit",
                            }) : "-"}
                          </td>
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

            {/* Selisih Bahan — X1=Stok Opname, X2=Sisa Stok Sistem, konsisten dgn forecasting-outlet */}
            <div className="mt-4 sm:mt-6 bg-white rounded-lg border border-[#e6eef7] p-3 sm:p-4 relative overflow-hidden">

              <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-3 gap-2">
                <div className="font-semibold text-sm sm:text-base">Selisih Bahan</div>
              {/* Summary Cards */}
              {usageRows.length > 0 && (() => {
                const totalBahan = usageRows.length;
                const totalNormal = usageRows.filter(r => r.selisih === 0).length;
                const totalUpnormal = usageRows.filter(r => r.selisih !== 0).length;
                const totalSelisih = usageRows.reduce((sum, r) => sum + Math.abs(r.selisih), 0);

                // ─── HPP Calculation ───
                // HPP Qty = Σ (stok_awal - x2) per bahan, diambil hanya yang positif
                const totalHppQty = usageRows.reduce((sum, r) => {
                  const pemakaian = r.stok_awal - r.x2;
                  return sum + (pemakaian > 0 ? pemakaian : 0);
                }, 0);
                // % HPP = (HPP Qty / Omzet Periode) × 100%
                // Catatan: HPP Qty dalam satuan fisik (qty); omzet dalam Rupiah.
                // Angka ini bersifat indikatif — semakin kecil semakin efisien.
                const hppPercent =
                  hppOmzetPeriode && hppOmzetPeriode > 0
                    ? (totalHppQty / hppOmzetPeriode) * 100
                    : null;
                return (
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2 mb-3">
                    <div className="bg-[#f8fafc] border border-[#e5e7eb] rounded-lg px-3 py-2">
                      <div className="text-[11px] text-[#6b7280] mb-0.5">Total Bahan</div>
                      <div className="text-base font-bold text-[#1e293b]">{totalBahan.toLocaleString("id-ID")}</div>
                      <div className="text-[10px] text-[#94a3b8]">item</div>
                    </div>
                    <div className="bg-green-50 border border-green-100 rounded-lg px-3 py-2">
                      <div className="text-[11px] text-green-700 mb-0.5">Normal</div>
                      <div className="text-base font-bold text-green-700">{totalNormal.toLocaleString("id-ID")}</div>
                      <div className="text-[10px] text-green-500">selisih = 0</div>
                    </div>
                    <div className="bg-red-50 border border-red-100 rounded-lg px-3 py-2">
                      <div className="text-[11px] text-red-700 mb-0.5">Upnormal</div>
                      <div className="text-base font-bold text-red-700">{totalUpnormal.toLocaleString("id-ID")}</div>
                      <div className="text-[10px] text-red-400">selisih ≠ 0</div>
                    </div>
                    <div className="bg-amber-50 border border-amber-100 rounded-lg px-3 py-2">
                      <div className="text-[11px] text-amber-700 mb-0.5">Total Selisih</div>
                      <div className="text-base font-bold text-amber-700">{totalSelisih.toLocaleString("id-ID", { maximumFractionDigits: 2 })}</div>
                      <div className="text-[10px] text-amber-400">Σ |X1 − X2|</div>
                    </div>
                    {/* % HPP — aktif: (Σ stok_awal - x2) / omzet × 100% */}
                    <div className={`rounded-lg px-3 py-2 flex flex-col justify-center border ${
                      hppPercent === null
                        ? "bg-[#f1f5f9] border-dashed border-[#cbd5e1] opacity-70"
                        : hppPercent <= 30
                        ? "bg-emerald-50 border-emerald-100"
                        : hppPercent <= 50
                        ? "bg-yellow-50 border-yellow-100"
                        : "bg-red-50 border-red-100"
                    }`}>
                      <div className="text-[11px] font-medium mb-0.5 text-[#64748b]"> % HPP</div>
                      {hppOmzetLoading ? (
                        <div className="text-base font-bold text-[#94a3b8]">…</div>
                      ) : hppPercent === null ? (
                        <>
                          <div className="text-base font-bold text-[#94a3b8]">— %</div>
                          <div className="text-[10px] text-[#94a3b8]">Omzet belum tersedia</div>
                        </>
                      ) : (
                        <>
                          <div className={`text-base font-bold ${
                            hppPercent <= 30 ? "text-emerald-700"
                            : hppPercent <= 50 ? "text-yellow-700"
                            : "text-red-700"
                          }`}>
                            {hppPercent.toFixed(1)}%
                          </div>
                          <div className="text-[10px] text-[#94a3b8]">
                            Omzet: Rp {(hppOmzetPeriode ?? 0).toLocaleString("id-ID", { maximumFractionDigits: 0 })}
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                );
              })()}
              </div>

              {/* Filter Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 mb-3 bg-[#f8fafc] border border-[#e5e7eb] rounded-lg px-3 py-2">
                <div className="flex flex-wrap items-center gap-4 flex-1 min-w-0">
                  
                  {/* Filter Outlet dipindah ke kiri agar lebih luas */}

                  {/* Filter Outlet */}
                  <div className="flex items-center gap-2 flex-1 min-w-0">
                    <svg className="w-4 h-4 text-[#6b7280] shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2a1 1 0 01-.293.707L13 13.414V19a1 1 0 01-.553.894l-4 2A1 1 0 017 21v-7.586L3.293 6.707A1 1 0 013 6V4z" />
                    </svg>
                    <span className="text-xs font-medium text-[#6b7280] shrink-0">Filter Outlet:</span>

                  {/* Multi-select dropdown */}
                  <div className="relative" ref={outletDropdownRef}>
                    <button
                      type="button"
                      onClick={() => setOutletDropdownOpen((v) => !v)}
                      className={`flex items-center gap-2 rounded-md px-3 py-1.5 text-xs border transition-all min-w-[160px] max-w-[240px] text-left ${
                        selectedOutletIds.length > 0
                          ? "border-[#3b82f6] bg-[#eff6ff] text-[#1d4ed8]"
                          : "border-[#d1d5db] bg-white text-[#374151] hover:border-[#3b82f6]"
                      }`}
                    >
                      <span className="flex-1 truncate">
                        {selectedOutletIds.length === 0
                          ? "Pilih Outlet"
                          : selectedOutletIds.length === 1
                          ? (outletOptions.find((o) => o.id === selectedOutletIds[0])?.name || "1 outlet")
                          : `${selectedOutletIds.length} outlet dipilih`}
                      </span>
                      {selectedOutletIds.length > 0 && (
                        <>
                          <span className="bg-[#3b82f6] text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full shrink-0 leading-none">
                            {selectedOutletIds.length}
                          </span>
                          <span
                            className="text-[#93c5fd] hover:text-[#ef4444] cursor-pointer shrink-0 leading-none"
                            onClick={(e) => { e.stopPropagation(); setSelectedOutletIds([]); }}
                            title="Reset pilihan"
                          >✕</span>
                        </>
                      )}
                      <svg className={`w-3 h-3 shrink-0 transition-transform text-[#9ca3af] ${outletDropdownOpen ? "rotate-180" : ""}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                      </svg>
                    </button>

                    {/* Dropdown panel */}
                    {outletDropdownOpen && (
                      <div
                        className="absolute z-50 top-full left-0 mt-1.5 w-72 bg-white border border-[#e2e8f0] rounded-xl shadow-xl"
                        onMouseDown={(e) => e.preventDefault()}
                      >
                        {/* Search */}
                        <div className="p-2.5 border-b border-[#f1f5f9]">
                          <div className="flex items-center gap-2 border border-[#e2e8f0] rounded-lg px-2.5 py-1.5 bg-[#f8fafc] focus-within:border-[#3b82f6] focus-within:bg-white transition-colors">
                            <svg className="w-3.5 h-3.5 text-[#94a3b8] shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                            </svg>
                            <input
                              type="text"
                              autoFocus
                              placeholder="Cari nama outlet..."
                              value={outletSearch}
                              onChange={(e) => setOutletSearch(e.target.value)}
                              className="flex-1 text-xs bg-transparent outline-none text-[#374151] placeholder-[#94a3b8]"
                            />
                            {outletSearch && (
                              <button onClick={() => setOutletSearch("")} className="text-[#94a3b8] hover:text-[#374151] text-xs">✕</button>
                            )}
                          </div>
                        </div>

                        {/* Select all / Reset */}
                        <div className="flex items-center justify-between px-3 py-2 border-b border-[#f1f5f9] bg-[#fafafa]">
                          <button
                            type="button"
                            onClick={() => setSelectedOutletIds(outletOptions.map((o) => o.id))}
                            className="text-[11px] text-[#3b82f6] hover:text-[#1d4ed8] font-medium"
                          >✓ Pilih Semua ({outletOptions.length})</button>
                          <button
                            type="button"
                            onClick={() => setSelectedOutletIds([])}
                            className="text-[11px] text-[#6b7280] hover:text-[#374151]"
                          >Reset</button>
                        </div>

                        {/* Checkbox list */}
                        <div className="max-h-56 overflow-y-auto">
                          {outletOptions
                            .filter((o) => o.name.toLowerCase().includes(outletSearch.toLowerCase()))
                            .map((o) => {
                              const checked = selectedOutletIds.includes(o.id);
                              return (
                                <label
                                  key={o.id}
                                  className={`flex items-center gap-2.5 px-3 py-2 cursor-pointer transition-colors ${
                                    checked ? "bg-[#eff6ff]" : "hover:bg-[#f8fafc]"
                                  }`}
                                >
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={() =>
                                      setSelectedOutletIds((prev) =>
                                        checked ? prev.filter((id) => id !== o.id) : [...prev, o.id]
                                      )
                                    }
                                    className="accent-[#3b82f6] w-3.5 h-3.5 shrink-0"
                                  />
                                  <span className={`text-xs truncate ${checked ? "text-[#1d4ed8] font-medium" : "text-[#374151]"}`}>
                                    {o.name}
                                  </span>
                                </label>
                              );
                            })}
                          {outletOptions.filter((o) => o.name.toLowerCase().includes(outletSearch.toLowerCase())).length === 0 && (
                            <div className="px-3 py-4 text-xs text-[#9ca3af] text-center">
                              Tidak ada outlet "{outletSearch}"
                            </div>
                          )}
                        </div>

                        {/* Footer */}
                        <div className="p-2.5 border-t border-[#f1f5f9] flex items-center justify-between gap-2">
                          <span className="text-[11px] text-[#6b7280]">
                            {selectedOutletIds.length === 0 ? "Semua outlet" : `${selectedOutletIds.length} dipilih`}
                          </span>
                          <button
                            type="button"
                            onClick={() => setOutletDropdownOpen(false)}
                            className="px-4 py-1 bg-[#3b82f6] text-white text-xs font-medium rounded-lg hover:bg-[#2563eb] transition-colors"
                          >Terapkan</button>
                        </div>
                      </div>
                    )}
                  </div>
                  {outletLoading && (
                    <span className="text-[11px] text-[#9ca3af] flex items-center gap-1">
                      <svg className="animate-spin h-3 w-3" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z"/>
                      </svg>
                      Memuat...
                    </span>
                  )}
                  </div>
                  
                  {/* Pindahkan Filter Waktu Kesini */}
                  <div className="flex items-center gap-3 border-l border-[#e5e7eb] pl-3 ml-1">
                    <div className="flex flex-col gap-0.5">
                      <span className="text-[10px] text-[#6b7280] font-medium leading-none">Bulan</span>
                      <input
                        type="month"
                        value={usageMonth}
                        onChange={(e) => setUsageMonth(e.target.value)}
                        className="border border-[#d1d5db] bg-white rounded px-2 py-1 text-xs font-normal text-[#475569] hover:border-[#3b82f6] outline-none"
                      />
                    </div>
                    <div className="flex flex-col gap-0.5">
                      <span className="text-[10px] text-[#6b7280] font-medium leading-none">Tipe SO</span>
                      <select
                        value={usageOpnameType}
                        onChange={(e) => setUsageOpnameType(e.target.value)}
                        className="border border-[#d1d5db] bg-white rounded px-2 py-1 text-xs font-normal text-[#475569] hover:border-[#3b82f6] outline-none cursor-pointer min-w-[130px]"
                      >
                        <option value="bahan_baku">Semua SO (BB)</option>
                        <option value="besar_rutin">SO Rutin</option>
                        <option value="besar_khusus">SO Khusus (BB only)</option>
                      </select>
                    </div>
                    {usageOpnameType !== "besar_rutin" && (
                    <div className="flex flex-col gap-0.5">
                      <span className="text-[10px] text-[#6b7280] font-medium leading-none">Minggu</span>
                      <select
                        value={usageWeek}
                        onChange={(e) => setUsageWeek(e.target.value)}
                        className="border border-[#d1d5db] bg-white rounded px-2 py-1 text-xs font-normal text-[#475569] hover:border-[#3b82f6] outline-none cursor-pointer min-w-[90px]"
                      >
                        <option value="">Semua Minggu</option>
                        <option value="1">Minggu 1</option>
                        <option value="2">Minggu 2</option>
                        <option value="3">Minggu 3</option>
                        <option value="4">Minggu 4</option>
                      </select>
                    </div>
                    )}
                  </div>
                </div>

                {/* Download Excel */}
                <button
                  onClick={handleExportUsageExcel}
                  disabled={!usageRows.length}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-green-600 text-white rounded-lg text-xs font-medium disabled:opacity-40 disabled:cursor-not-allowed hover:bg-green-700 transition-colors shrink-0"
                >
                  <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                  </svg>
                  Download Excel
                </button>
              </div>

              {usageLoading && (
                <div className="mt-2 rounded-xl border border-[#e5e7eb] bg-[#f8fafc] overflow-hidden">
                  {/* Header skeleton */}
                  <div className="px-4 py-3 border-b border-[#e5e7eb] flex items-center gap-3">
                    <svg className="animate-spin h-4 w-4 text-[#1283e3] shrink-0" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z"/>
                    </svg>
                    <span className="text-sm font-medium text-[#374151]">Memuat data selisih bahan seluruh outlet...</span>
                    <span className="ml-auto text-xs text-[#9ca3af]">Mohon tunggu sebentar</span>
                  </div>
                  {/* Skeleton rows */}
                  {[...Array(6)].map((_, i) => (
                    <div key={i} className="flex gap-3 px-4 py-3 border-b border-[#f1f5f9] last:border-0 animate-pulse">
                      <div className={`h-3 rounded bg-[#e5e7eb] shrink-0 ${i % 3 === 0 ? "w-24" : "w-0"}`} />
                      <div className="h-3 rounded bg-[#e5e7eb] flex-1" style={{ width: `${50 + (i * 13) % 35}%` }} />
                      <div className="h-3 rounded bg-[#e5e7eb] w-12" />
                      <div className="h-3 rounded bg-[#e5e7eb] w-12" />
                      <div className="h-3 rounded bg-[#e5e7eb] w-14" />
                      <div className="h-3 rounded bg-[#e5e7eb] w-16" />
                    </div>
                  ))}
                </div>
              )}
              {usageError && (
                <div className="text-xs sm:text-sm text-red-600 bg-red-50 border border-red-100 rounded px-3 py-2 mb-2">
                  {usageError}
                </div>
              )}
              {!usageLoading && (() => {
                // 1) Identifikasi semua outlet unik yang ADA datanya
                const uniqueOutletNames = Array.from(new Set(usageRows.map((r) => r.outlet_name)));
                
                // 2) Ambil outlet untuk halaman saat ini
                const ITEMS_PER_PAGE = 10;
                const startIdx = (usageCurrentPage - 1) * ITEMS_PER_PAGE;
                const pageOutletNames = uniqueOutletNames.slice(startIdx, startIdx + ITEMS_PER_PAGE);

                // 3) Filter rows hanya untuk outlet di halaman ini
                const rowsToShow = usageRows.filter((r) => pageOutletNames.includes(r.outlet_name));

                // 4) Hitung rowspan per outlet untuk baris yang akan ditampilkan
                const rowspanMap = new Map<number, number>();
                let ri = 0;
                while (ri < rowsToShow.length) {
                  const oName = rowsToShow[ri].outlet_name;
                  let count = 0;
                  while (ri + count < rowsToShow.length && rowsToShow[ri + count].outlet_name === oName) count++;
                  rowspanMap.set(ri, count);
                  ri += count;
                }

                return (
                  <>
                    <div className="mt-2 overflow-x-auto">
                      <table className="min-w-full text-xs sm:text-sm border border-[#e5e7eb] rounded-lg overflow-hidden">
                        <thead className="bg-[#f8fafc] text-[#1e293b]">
                          <tr>
                          <th className="px-3 py-2 text-left font-semibold border-b align-top">
                            <div className="flex flex-col gap-1.5 h-full">
                              <span>Outlet</span>
                            </div>
                          </th>
                          <th className="px-3 py-2 text-left font-semibold border-b align-top">
                            <div className="flex flex-col gap-1.5 h-full">
                              <span>Bahan Baku</span>
                            </div>
                          </th>
                          <th className="px-3 py-2 text-right font-semibold border-b align-top">
                            <div className="flex flex-col gap-1.5 h-full">
                              <span>Stok Awal</span>
                              <span className="text-[10px] text-[#9ca3af] font-normal">
                                {usageOpnameType === "besar_rutin" ? "Awal Bulan" : (!usageWeek ? "Awal Bulan" : "Awal Minggu")}
                              </span>
                            </div>
                          </th>
                          <th className="px-3 py-2 text-right font-semibold border-b align-top">
                            <div className="flex flex-col gap-1.5 h-full">
                              <span>Terpakai</span>
                              <span className="text-[10px] text-[#9ca3af] font-normal">Via Penjualan</span>
                            </div>
                          </th>
                          <th className="px-3 py-2 text-right font-semibold border-b align-top">
                            <div className="flex flex-col gap-1.5 h-full">
                              <span>Waste</span>
                              <span className="text-[10px] text-[#9ca3af] font-normal">Rusak/Tumpah</span>
                            </div>
                          </th>
                          <th className="px-3 py-2 text-right font-semibold border-b align-top bg-[#f4f7fa]">
                            <div className="flex flex-col items-end gap-1.5 h-full">
                              <div className="flex flex-col items-end gap-0.5">
                                <span>X1</span>
                                <span className="text-[10px] text-[#6b7280] font-normal">Sisa Stock</span>
                              </div>
                            </div>
                          </th>
                          <th className="px-3 py-2 text-right font-semibold border-b align-top bg-[#f4f7fa]">
                            <div className="flex flex-col items-end gap-1.5 h-full">
                              <div className="flex flex-col items-end gap-0.5">
                                <span>X2</span>
                                <span className="text-[10px] text-[#6b7280] font-normal">
                                  {usageOpnameType === "besar_rutin" ? "Stock Opname Bulanan" : "Stock Opname Mingguan"}
                                </span>
                              </div>
                            </div>
                          </th>
                          <th className="px-3 py-2 text-right font-semibold border-b align-top">
                            <div className="flex flex-col items-end justify-between gap-1.5 h-full">
                              <span>Selisih</span>
                              <span className="text-[10px] font-normal text-[#94a3b8] py-0.5">(X1 &minus; X2)</span>
                            </div>
                          </th>
                          <th className="px-3 py-2 text-center font-semibold border-b align-top">
                            <div className="flex flex-col items-center justify-between gap-1.5 h-full">
                              <span>Status</span>
                            </div>
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {usageRows.length === 0 && (
                          <tr>
                            <td colSpan={9} className="px-3 py-16 text-center bg-white border-b border-[#e5e7eb]">
                              <div className="flex flex-col items-center justify-center gap-2">
                                <svg className="w-8 h-8 text-[#94a3b8]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 002-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
                                </svg>
                                <span className="text-[#64748b] text-sm font-medium">Data SO Kosong</span>
                                <span className="text-[#94a3b8] text-xs max-w-sm">
                                  Tidak ada outlet yang memiliki riwayat Stock Opname (SO) pada rentang waktu yang dipilih. Coba ganti filter Bulan atau Minggu.
                                </span>
                              </div>
                            </td>
                          </tr>
                        )}
                        {rowsToShow.map((row, idx) => {
                          const colorClass =
                            row.selisih === 0 ? "text-green-600"
                            : row.selisih > 0 ? "text-red-600"     // Sistem > Fisik => Minus/Bocor
                            : "text-amber-600";                    // Fisik > Sistem => Lebih
                          const isNormal = row.selisih <= 0; // Wait, actually isNormal was just used previously if needed. Let's keep it clean.
                          const span = rowspanMap.get(idx);
                          const isFirstInGroup = span !== undefined;

                          return (
                            <tr key={idx} className={`${isFirstInGroup && idx > 0 ? "border-t-2 border-[#e5e7eb]" : ""} bg-white odd:bg-[#f9fafb]`}>
                              {isFirstInGroup && (
                                <td
                                  rowSpan={span}
                                  className="px-3 py-1.5 border-b align-top text-[#374151] font-medium bg-[#f8fafc] border-r border-[#e5e7eb] min-w-[120px]"
                                >
                                  <div className="font-semibold mb-2">{row.outlet_name || "—"}</div>
                                  {row.opname_date && (
                                    <div className="inline-flex items-center gap-1.5 px-2 py-1.5 bg-white border border-[#e2e8f0] rounded-md shadow-sm w-full">
                                      <svg className="w-3.5 h-3.5 text-[#3b82f6] shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
                                      <div className="flex flex-col">
                                        <span className="text-[9px] text-gray-400 font-bold tracking-wider uppercase leading-none mb-0.5">Tanggal SO</span>
                                        <span className="text-[11px] text-gray-700 font-bold leading-none">{new Date(row.opname_date).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' })}</span>
                                      </div>
                                    </div>
                                  )}
                                </td>
                              )}
                              <td className="px-3 py-1.5 border-b align-middle">
                                <div className="flex items-center gap-1.5">
                                  <span>{row.item_name}</span>
                                  {row.unit_name && (
                                    <span className="text-[10px] sm:text-xs text-[#64748b]">({row.unit_name})</span>
                                  )}
                                </div>
                              </td>
                              <td className="px-3 py-1.5 border-b text-right align-middle text-[#374151]">
                                {row.stok_awal.toLocaleString("id-ID", { maximumFractionDigits: 3 })}
                              </td>
                              <td className="px-3 py-1.5 border-b text-right align-middle text-[#3b82f6]">
                                {row.terpakai > 0 ? `-${row.terpakai.toLocaleString("id-ID", { maximumFractionDigits: 3 })}` : "0"}
                              </td>
                              <td className="px-3 py-1.5 border-b text-right align-middle text-[#ef4444]">
                                {row.rusak > 0 ? `-${row.rusak.toLocaleString("id-ID", { maximumFractionDigits: 3 })}` : "0"}
                              </td>
                              <td className="px-3 py-1.5 border-b text-right align-middle">
                                {row.x1 === 0 ? (
                                  <div className="flex flex-col items-end">
                                    <span>0</span>
                                    <span className="text-[9px] text-red-500 italic leading-none mt-0.5">Habis</span>
                                  </div>
                                ) : (
                                  row.x1.toLocaleString("id-ID", { maximumFractionDigits: 3 })
                                )}
                              </td>
                              <td className="px-3 py-1.5 border-b text-right align-middle">
                                {row.x2.toLocaleString("id-ID", { maximumFractionDigits: 3 })}
                              </td>
                              <td className={`px-3 py-1.5 border-b text-right align-middle font-medium ${colorClass}`}>
                                {row.selisih > 0 ? "+" : ""}{row.selisih.toLocaleString("id-ID", { maximumFractionDigits: 3 })}
                              </td>
                              <td className="px-3 py-1.5 border-b text-center align-middle">
                                  <span className={`inline-block px-2 py-0.5 rounded-full text-[11px] font-medium ${
                                    row.selisih === 0
                                      ? "bg-green-50 text-green-700 border border-green-200"
                                      : row.selisih > 0
                                      ? "bg-red-50 text-red-700 border border-red-200"
                                      : "bg-amber-50 text-amber-700 border border-amber-200"
                                  }`}>
                                    {row.status}
                                  </span>
                              </td>
                            </tr>
                          );
                        })}
                        {usageRows.length === 0 && (
                          <tr>
                            <td colSpan={9} className="px-3 py-6 text-center text-[#64748b]">
                              {selectedOutletIds.length === 0 
                                ? "Silakan pilih outlet terlebih dahulu untuk melihat data selisih bahan."
                                : "Belum ada data selisih bahan untuk outlet yang dipilih."}
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>

                  {usageTotalPages > 1 && (
                    <div className="flex justify-center items-center gap-4 mt-6 mb-2">
                      <button
                        onClick={() => setUsageCurrentPage((p) => Math.max(1, p - 1))}
                        disabled={usageCurrentPage === 1}
                        className="px-4 py-1.5 border border-[#e5e7eb] rounded-lg text-xs font-semibold text-[#475569] disabled:opacity-40 disabled:cursor-not-allowed hover:bg-[#f8fafc] transition-colors"
                      >
                        ← Sebelumnya
                      </button>
                      <span className="text-xs text-[#64748b] bg-[#f1f5f9] px-3 py-1 rounded-full font-medium">
                        Halaman {usageCurrentPage} dari {usageTotalPages}
                      </span>
                      <button
                        onClick={() => setUsageCurrentPage((p) => Math.min(usageTotalPages, p + 1))}
                        disabled={usageCurrentPage === usageTotalPages}
                        className="px-4 py-1.5 border border-[#e5e7eb] rounded-lg text-xs font-semibold text-[#475569] disabled:opacity-40 disabled:cursor-not-allowed hover:bg-[#f8fafc] transition-colors"
                      >
                        Berikutnya →
                      </button>
                    </div>
                  )}
                  </>
                );
              })()}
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
          currentSubPage === "Transaksi Outlet" && (
            <TransactionPage />
          )}
        {currentPage === "transaksi" &&
          currentSubPage === "Transaksi Warehouse" && (
            <div className="space-y-3">
              <div className="bg-white rounded-lg border border-[#e6eef7] px-4 py-3">
                <div className="text-base font-semibold text-[#111827]">
                  Transaksi Warehouse
                </div>
              </div>
              <RiwayatOutletPage hideImportBulkButton />
            </div>
          )}
        {currentPage === "transaksi" &&
          currentSubPage === "Transaksi Ke Supplier" && (
            <CashierStateProvider>
              <OrderSupplierListPage
                hideCreateButton
                pageTitle="Transaksi Ke Supplier"
              />
            </CashierStateProvider>
          )}
        {/* Laporan routes */}
        {currentPage === "laporan" &&
          currentSubPage === "Riwayat Kas Keluar Outlet" && (
            <RiwayatLaporanPembelianPage />
          )}
        {currentPage === "laporan" &&
          currentSubPage === "Riwayat Kas Masuk Outlet" && (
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

        {currentPage === "monitoring-outlet" &&
          currentSubPage === "Monitoring Outlet / Estimasi Stock" && (
            <MonitoringStokOutletPage />
          )}
        {currentPage === "monitoring-outlet" &&
          currentSubPage === "Monitoring SO" && (
            <MonitoringSOOutletPage />
          )}
        {currentPage === "kepegawaian" &&
          currentSubPage === "Data Gaji Karyawan" && <DataGajiKaryawanPage />}
        {currentPage === "kepegawaian" &&
          currentSubPage === "Absensi Karyawan" && <AbsensiKaryawanPage />}
        {currentPage === "kepegawaian" &&
          currentSubPage === "Slip Gaji" && <SlipGajiPage />}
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
          ) : currentSubPage === "Reset Saldo Petty Cash" ? (
            <HapusSaldoTeknisiPage />
          ) : (
            <OperasionalPage
              activeTab={currentSubPage || "cash-ledger"}
              onTabChange={(tab) => setCurrentSubPage(tab)}
            />
          ))}
        {currentPage === "warehouse" &&
          (currentSubPage === "Rekening Bank Penjualan Warehouse" ? (
            <WarehouseSaleBankAccountsPage />
          ) : currentSubPage === "Approval Management" ? (
            <ApprovalManagementPage />
          ) : currentSubPage === "Riwayat Stock Opname" ? (
            <RiwayatStockOpnamePage />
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

      {/* Change Password Modal */}
      {showPasswordModal && (
        <>
          <div
            className="fixed inset-0 z-50 bg-black/30"
            onClick={() => {
              if (!passwordSubmitting) {
                setShowPasswordModal(false);
              }
            }}
          />
          <div className="fixed z-50 inset-x-0 top-1/2 -translate-y-1/2 mx-auto max-w-sm w-[90%]">
            <div className="bg-white rounded-3xl shadow-2xl border border-[#d9e2f2] overflow-hidden">
              <div className="h-16 bg-gradient-to-r from-[#1283e3] to-[#0f6bb8] flex items-center px-6">
                <LockIcon className="w-5 h-5 text-white mr-2" />
                <h3 className="text-white font-semibold">Ubah Password</h3>
              </div>
              <div className="p-6 space-y-4">
                {passwordSuccess ? (
                  <div className="py-8 flex flex-col items-center justify-center animate-fade-in text-center">
                    <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mb-4 ring-8 ring-green-50">
                      <CheckCircleIcon className="w-10 h-10 text-green-600 animate-bounce-short" />
                    </div>
                    <h4 className="text-xl font-bold text-[#1d2430] mb-2">
                      Password Diperbarui!
                    </h4>
                    <p className="text-sm text-[#7a8190] leading-relaxed">
                      Password baru Anda telah berhasil disimpan.<br />
                      Sesi login Anda tetap aktif.
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="flex justify-start">
                      <button
                        type="button"
                        onClick={() => {
                          setNewPassword("P@sswoD!");
                          setConfirmPassword("P@sswoD!");
                          setPasswordError(null);
                        }}
                        className="text-[10px] uppercase tracking-wider font-bold px-2 py-1 bg-amber-50 text-amber-600 border border-amber-200 rounded-md hover:bg-amber-100 transition-colors"
                      >
                        Set Default: P@sswoD!
                      </button>
                    </div>
                    <div className="space-y-1">
                      <label className="text-sm text-[#7a8190]">Password Baru</label>
                      <div className="relative">
                        <input
                          type={showPasswords ? "text" : "password"}
                          className="w-full px-3 py-2 rounded-lg border border-[#d0d7e6] focus:outline-none focus:ring-2 focus:ring-[#1283e3] text-[#1d2430] pr-10"
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          placeholder="Minimal 4 karakter"
                          disabled={passwordSubmitting}
                        />
                        <button
                          type="button"
                          onClick={() => setShowPasswords(!showPasswords)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-[#7a8190] hover:text-[#1283e3] transition-colors"
                        >
                          {showPasswords ? <EyeSlashIcon className="w-4 h-4" /> : <EyeIcon className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>
                    <div className="space-y-1">
                      <label className="text-sm text-[#7a8190]">Konfirmasi Password</label>
                      <div className="relative">
                        <input
                          type={showPasswords ? "text" : "password"}
                          className="w-full px-3 py-2 rounded-lg border border-[#d0d7e6] focus:outline-none focus:ring-2 focus:ring-[#1283e3] text-[#1d2430] pr-10"
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          placeholder="Ulangi password baru"
                          disabled={passwordSubmitting}
                        />
                        <button
                          type="button"
                          onClick={() => setShowPasswords(!showPasswords)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-[#7a8190] hover:text-[#1283e3] transition-colors"
                        >
                          {showPasswords ? <EyeSlashIcon className="w-4 h-4" /> : <EyeIcon className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    {passwordError && (
                      <div className="text-xs text-red-600 bg-red-50 p-2 rounded border border-red-100 italic">
                        {passwordError}
                      </div>
                    )}

                    <div className="flex gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => setShowPasswordModal(false)}
                        className="flex-1 px-4 py-2.5 rounded-lg border border-[#d0d7e6] text-[#7a8190] hover:bg-gray-50 transition-colors text-sm font-semibold"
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
                        className="flex-1 px-4 py-2.5 rounded-lg bg-[#1283e3] text-white hover:bg-[#0f6bb8] transition-colors text-sm font-semibold shadow-md active:scale-95 disabled:opacity-60"
                        disabled={passwordSubmitting}
                      >
                        {passwordSubmitting ? "Menyimpan..." : "Simpan"}
                      </button>
                    </div>
                  </>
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
    </div>
  );
}
