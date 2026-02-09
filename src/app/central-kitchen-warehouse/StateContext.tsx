"use client";

import React, { createContext, useContext, useEffect, useState } from "react";

type LaporanSub = "bahan" | "alat" | "besar-rutin" | "besar-khusus";
type StockWarnings = { bahan: boolean; alat: boolean; besar: boolean };
type AckMap = { bahan: boolean; alat: boolean; besar: boolean };
type ScheduleKeyMap = {
  bahan: string | null;
  alat: string | null;
  besar: string | null;
};
type PeringatanAckMap = {
  bahan: { [key: string]: boolean };
  alat: { [key: string]: boolean };
  besar: { [key: string]: boolean };
  "besar-rutin": { [key: string]: boolean };
  "besar-khusus": { [key: string]: boolean };
};
type CurrentTimeParts = {
  seconds: number;
  minutes: number;
  hours: number;
  day: number;
  month: number;
  year: number;
};

type CashierStateContextValue = {
  // Sidebar states
  sidebarOpen: boolean;
  setSidebarOpen: (open: boolean) => void;
  activeMenu: string;
  setActiveMenu: (menu: string) => void;
  inventoryOpen: boolean;
  setInventoryOpen: (open: boolean) => void;
  laporanOpen: boolean;
  setLaporanOpen: (open: boolean) => void;
  besarOpen: boolean;
  setBesarOpen: (open: boolean) => void;
  riwayatOpen: boolean;
  setRiwayatOpen: (open: boolean) => void;
  dataMasterOpen: boolean;
  setDataMasterOpen: (open: boolean) => void;
  laporanSub: LaporanSub;
  setLaporanSub: (sub: LaporanSub) => void;
  currentSection: string;
  setCurrentSection: (section: string) => void;
  displayedSection: string;
  setDisplayedSection: (section: string) => void;
  // Active inventory type (global scoping for inventory pages)
  activeInventoryType: LaporanSub | null;
  setActiveInventoryType: (t: LaporanSub | null) => void;
  stockOpnameWarnings: StockWarnings;
  fromWhatsAppAck: AckMap;
  setFromWhatsAppAck: (ack: AckMap | ((prev: AckMap) => AckMap)) => void;
  peringatanAck: PeringatanAckMap;
  setPeringatanAck: (
    ack: PeringatanAckMap | ((prev: PeringatanAckMap) => PeringatanAckMap)
  ) => void;

  // Navigation states - untuk mengatur Navigation
  activeTab: string;
  setActiveTab: (tab: string) => void;
  drafts: any[];
  setDrafts: (drafts: any[]) => void;
  showLogoutConfirm: boolean;
  setShowLogoutConfirm: (show: boolean) => void;
  isLogoutClosing: boolean;
  setIsLogoutClosing: (closing: boolean) => void;
  isLogoutOpening: boolean;
  setIsLogoutOpening: (opening: boolean) => void;
  showDraftPage: boolean;
  setShowDraftPage: (show: boolean) => void;
  selectedDrafts: string[];
  setSelectedDrafts: (
    drafts: string[] | ((prev: string[]) => string[])
  ) => void;
  showMergeModal: boolean;
  setShowMergeModal: (show: boolean) => void;
  // Time ticker for schedule comparisons
  currentTime: CurrentTimeParts;

  // Active warehouse (global untuk semua halaman gudang)
  activeWarehouseId: string | null;
  setActiveWarehouseId: (id: string | null) => void;
  activeWarehouseName: string | null;
  setActiveWarehouseName: (name: string | null) => void;

  // Global PO warning flags (dipakai di ticker & sidebar Inventori)
  hasNotSentPoWarning: boolean;
  setHasNotSentPoWarning: (v: boolean) => void;
  hasUnreceivedPoWarning: boolean;
  setHasUnreceivedPoWarning: (v: boolean) => void;
  hasPartialReceivedPoWarning: boolean;
  setHasPartialReceivedPoWarning: (v: boolean) => void;

  // Loading states
  isPageLoading: boolean;
  setIsPageLoading: (loading: boolean) => void;
  isContentLoading: boolean;
  setIsContentLoading: (loading: boolean) => void;
  // Navigation guard state
  pendingNavigation: boolean;
  setPendingNavigation: (pending: boolean) => void;

  // Printer process context
  printerProcessResult: "success" | "failed";
  setPrinterProcessResult: (v: "success" | "failed") => void;
  hasEverConnected: boolean;
  setHasEverConnected: (v: boolean) => void;
};

const CashierStateContext = createContext<CashierStateContextValue | undefined>(
  undefined
);

export function CashierStateProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  // Sidebar states
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [activeMenu, setActiveMenu] = useState("Inventori");
  const [inventoryOpen, setInventoryOpen] = useState(false);
  const [laporanOpen, setLaporanOpen] = useState(false);
  const [besarOpen, setBesarOpen] = useState(false);
  const [riwayatOpen, setRiwayatOpen] = useState(false);
  const [dataMasterOpen, setDataMasterOpen] = useState(false);
  const [laporanSub, setLaporanSub] = useState<LaporanSub>("bahan");
  const [currentSection, setCurrentSection] = useState<string>("Inventori");
  const [displayedSection, setDisplayedSection] =
    useState<string>("Inventori");
  const [activeInventoryType, setActiveInventoryType] =
    useState<LaporanSub | null>(null);
  const [stockOpnameWarnings, setStockOpnameWarnings] = useState<StockWarnings>(
    { bahan: false, alat: false, besar: false }
  );

  // Global active warehouse state
  const [activeWarehouseId, setActiveWarehouseId] = useState<string | null>(null);
  const [activeWarehouseName, setActiveWarehouseName] = useState<string | null>(null);

  // Global PO warning flags (sent/approved/partial_received)
  const [hasNotSentPoWarning, setHasNotSentPoWarning] = useState(false);
  const [hasUnreceivedPoWarning, setHasUnreceivedPoWarning] = useState(false);
  const [hasPartialReceivedPoWarning, setHasPartialReceivedPoWarning] =
    useState(false);

  // State for database schedule keys (untuk penanda jadwal terakhir, bukan tanggal real)
  const [tanggalOptions, setTanggalOptions] = useState<string[]>([]);

  // Fetch jadwal SO dari API baru di bawah /api/warehouse
  useEffect(() => {
    const fetchTanggal = async () => {
      try {
        const res = await fetch("/api/warehouse/so-date?so_category=bahan_baku_harian");
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = await res.json();
        const arr = Array.isArray(json?.data)
          ? json.data.map((row: any) => {
              const type = String(row.schedule_type || "");
              if (type === "harian" && row.day_of_week) {
                return `harian:${row.day_of_week}`;
              }
              if (type === "tanggal" && row.day_of_month) {
                return `tanggal:${row.day_of_month}`;
              }
              if (type === "akhir_bulan" && row.end_of_month_day) {
                return `akhir_bulan:${row.end_of_month_day}`;
              }
              return type || "";
            })
          : [];
        setTanggalOptions(arr.filter((v: string) => !!v));
      } catch (err) {
        console.error("Gagal memuat jadwal opname dari /api/warehouse/so-date:", err);
        setTanggalOptions([]);
      }
    };
    fetchTanggal();
  }, []);

  // Inisialisasi warehouse aktif dari /api/warehouse/profile
  useEffect(() => {
    const loadWarehouseProfile = async () => {
      try {
        const res = await fetch("/api/warehouse/profile", { cache: "no-store" });
        const json = await res.json().catch(() => null as any);
        if (!res.ok || !json?.success || !json.data) return;

        const wid = (json.data.warehouse_id as string) || null;
        const wname = (json.data.warehouse_name as string) || null;
        if (wid) setActiveWarehouseId(wid);
        if (wname) setActiveWarehouseName(wname);
      } catch {
        // jika gagal, biarkan null; halaman bisa fallback
      }
    };

    loadWarehouseProfile();
  }, []);
  const [fromWhatsAppAck, setFromWhatsAppAck] = useState<AckMap>(() => {
    try {
      const saved = localStorage.getItem("fromWhatsAppAck");
      return saved
        ? JSON.parse(saved)
        : { bahan: false, alat: false, besar: false };
    } catch {
      return { bahan: false, alat: false, besar: false };
    }
  });
  const [peringatanAck, setPeringatanAck] = useState<PeringatanAckMap>(() => {
    try {
      const saved = localStorage.getItem("peringatanAck");
      return saved
        ? JSON.parse(saved)
        : {
            bahan: {},
            alat: {},
            besar: {},
            "besar-rutin": {},
            "besar-khusus": {},
          };
    } catch {
      return {
        bahan: {},
        alat: {},
        besar: {},
        "besar-rutin": {},
        "besar-khusus": {},
      };
    }
  });
  const [lastScheduleKey, setLastScheduleKey] = useState<ScheduleKeyMap>(() => {
    try {
      const saved = localStorage.getItem("lastScheduleKey");
      return saved
        ? JSON.parse(saved)
        : { bahan: null, alat: null, besar: null };
    } catch {
      return { bahan: null, alat: null, besar: null };
    }
  });

  // Navigation states - untuk mengatur Navigation
  const [activeTab, setActiveTab] = useState("produk");
  const [drafts, setDrafts] = useState<any[]>([]);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [isLogoutClosing, setIsLogoutClosing] = useState(false);
  const [isLogoutOpening, setIsLogoutOpening] = useState(false);
  const [showDraftPage, setShowDraftPage] = useState(false);
  const [selectedDrafts, setSelectedDrafts] = useState<string[]>([]);
  const [showMergeModal, setShowMergeModal] = useState(false);
  const [currentTime, setCurrentTime] = useState<CurrentTimeParts>(() => {
    const now = new Date();
    return {
      seconds: now.getSeconds(),
      minutes: now.getMinutes(),
      hours: now.getHours(),
      day: now.getDate(),
      month: now.getMonth() + 1,
      year: now.getFullYear(),
    };
  });

  // Loading states
  const [isPageLoading, setIsPageLoading] = useState(false);
  const [isContentLoading, setIsContentLoading] = useState(false);
  // Navigation guard state
  const [pendingNavigation, setPendingNavigation] = useState(false);

  // Printer context states
  const [printerProcessResult, setPrinterProcessResult] = useState<
    "success" | "failed"
  >(() => {
    try {
      return (
        (localStorage.getItem("printerProcessResult") as
          | "success"
          | "failed") || "failed"
      );
    } catch {
      return "failed";
    }
  });
  const [hasEverConnected, setHasEverConnected] = useState<boolean>(() => {
    try {
      const raw = localStorage.getItem("printerSession");
      if (!raw) return false;
      const s = JSON.parse(raw);
      return !!s?.hasEverConnected;
    } catch {
      return false;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem("printerProcessResult", printerProcessResult);
    } catch {}
  }, [printerProcessResult]);
  useEffect(() => {
    try {
      const raw = localStorage.getItem("printerSession");
      const s = raw ? JSON.parse(raw) : {};
      const merged = { ...s, hasEverConnected };
      localStorage.setItem("printerSession", JSON.stringify(merged));
    } catch {}
  }, [hasEverConnected]);

  useEffect(() => {
    const checkStockOpnameDeadline = () => {
      const now = new Date();
      const day = now.getDate();
      const month = now.getMonth() + 1;
      const year = now.getFullYear();

      try {
        const historyRaw =
          typeof window !== "undefined"
            ? localStorage.getItem("stockOpnameHistory")
            : null;
        const stockOpnameHistory: Array<{
          submittedAt: string;
          type: LaporanSub;
        }> = historyRaw ? JSON.parse(historyRaw) : [];
        const currentMonthReports = stockOpnameHistory.filter((report) => {
          const d = new Date(report.submittedAt);
          return d.getMonth() + 1 === month && d.getFullYear() === year;
        });

        const hasBahan = currentMonthReports.some((r) => r.type === "bahan");
        const hasAlat = currentMonthReports.some((r) => r.type === "alat");
        // Treat any 'besar' variant as besar (besar | besar-rutin | besar-khusus)
        const hasBesar = currentMonthReports.some(
          (r: any) =>
            r.type === "besar" ||
            r.type === "besar-rutin" ||
            r.type === "besar-khusus"
        );

        const nextWarnings: StockWarnings = {
          bahan: false,
          alat: false,
          besar: false,
        };
        // Helper: mulai peringatan jam 18:00 di hari yang ditentukan
        const isAfterHourOn = (d: number) => {
          const t = new Date(year, month - 1, d, 18, 0, 0, 0);
          return now.getTime() >= t.getTime();
        };

        // Helper: check if warning is acknowledged for specific date
        const isAcknowledgedForDate = (type: string, dateKey: string) => {
          // For 'besar' we may have multiple variant keys - check them all
          if (type === "besar") {
            return (
              (peringatanAck["besar"] &&
                peringatanAck["besar"][dateKey] === true) ||
              (peringatanAck["besar-rutin"] &&
                peringatanAck["besar-rutin"][dateKey] === true) ||
              (peringatanAck["besar-khusus"] &&
                peringatanAck["besar-khusus"][dateKey] === true)
            );
          }
          return (
            (peringatanAck as any)[type] &&
            (peringatanAck as any)[type][dateKey] === true
          );
        };

        // Jadwal baru bahan & alat: use database dates if available, fallback to hardcoded
        const scheduleDates =
          tanggalOptions.length > 0
            ? tanggalOptions
                .map((date) => parseInt(date.split("-")[2]))
                .sort((a, b) => a - b)
            : [5, 11, 17, 23];

        // Check bahan and alat warnings - only for the current active schedule date
        // Find the current active schedule date (same logic as inventory/page.tsx)
        let currentActiveDate = null;
        for (let i = scheduleDates.length - 1; i >= 0; i--) {
          const date = scheduleDates[i];
          if (isAfterHourOn(date)) {
            currentActiveDate = date;
            break;
          }
        }

        if (currentActiveDate) {
          const dateKey = `${year}-${month}-${currentActiveDate}`;
          if (!hasBahan && !isAcknowledgedForDate("bahan", dateKey)) {
            nextWarnings.bahan = true;
          }
          if (!hasAlat && !isAcknowledgedForDate("alat", dateKey)) {
            nextWarnings.alat = true;
          }
        }

        // Besar: hari terakhir bulan (30/31) mulai 18:00
        const lastDay = new Date(year, month, 0).getDate();
        if (isAfterHourOn(lastDay)) {
          const dateKey = `${year}-${month}-${lastDay}`;
          if (!hasBesar && !isAcknowledgedForDate("besar", dateKey)) {
            nextWarnings.besar = true;
          }
        }
        setStockOpnameWarnings(nextWarnings);

        // Reset acknowledgement at the start of a new schedule window per type
        const computeKey = (type: string): string | null => {
          if (type === "besar") {
            const ld = new Date(year, month, 0).getDate();
            return isAfterHourOn(ld) ? `${year}-${month}-${ld}` : null;
          }
          const schedule =
            tanggalOptions.length > 0
              ? tanggalOptions
                  .map((date) => parseInt(date.split("-")[2]))
                  .sort((a, b) => a - b)
              : [5, 11, 17, 23];
          for (let i = schedule.length - 1; i >= 0; i--) {
            const d = schedule[i];
            if (isAfterHourOn(d)) return `${year}-${month}-${d}`;
          }
          return null;
        };

        const newKeys: ScheduleKeyMap = {
          bahan: computeKey("bahan"),
          alat: computeKey("alat"),
          besar: computeKey("besar"),
        };

        const updatedAck: AckMap = { ...fromWhatsAppAck };
        (Object.keys(newKeys) as Array<keyof ScheduleKeyMap>).forEach((k) => {
          if (newKeys[k] && newKeys[k] !== lastScheduleKey[k]) {
            // new schedule window -> reset ack for that type
            (updatedAck as any)[k] = false;
          }
        });
        setFromWhatsAppAck(updatedAck);
        setLastScheduleKey(newKeys);
        localStorage.setItem("fromWhatsAppAck", JSON.stringify(updatedAck));
        localStorage.setItem("lastScheduleKey", JSON.stringify(newKeys));
      } catch {
        setStockOpnameWarnings({ bahan: false, alat: false, besar: false });
      }
    };

    // Initial check
    checkStockOpnameDeadline();

    // Re-check every 60s to refresh warning state at schedule boundaries
    const scheduleInterval = setInterval(checkStockOpnameDeadline, 60 * 1000);
    return () => clearInterval(scheduleInterval);
  }, [tanggalOptions]);

  // Ticking clock for consumers that need seconds/minutes/hours/day breakdown
  useEffect(() => {
    const tick = () => {
      const now = new Date();
      setCurrentTime({
        seconds: now.getSeconds(),
        minutes: now.getMinutes(),
        hours: now.getHours(),
        day: now.getDate(),
        month: now.getMonth() + 1,
        year: now.getFullYear(),
      });
    };
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem("fromWhatsAppAck", JSON.stringify(fromWhatsAppAck));
    } catch {}
  }, [fromWhatsAppAck]);

  useEffect(() => {
    try {
      localStorage.setItem("peringatanAck", JSON.stringify(peringatanAck));
    } catch {}
  }, [peringatanAck]);

  // Load drafts from localStorage - untuk mengatur Navigation
  useEffect(() => {
    const savedDrafts = JSON.parse(localStorage.getItem("drafts") || "[]");
    setDrafts(savedDrafts);
  }, []);

  const value: CashierStateContextValue = {
    // Sidebar states
    sidebarOpen,
    setSidebarOpen,
    activeMenu,
    setActiveMenu,
    inventoryOpen,
    setInventoryOpen,
    laporanOpen,
    setLaporanOpen,
    besarOpen,
    setBesarOpen,
    riwayatOpen,
    setRiwayatOpen,
    dataMasterOpen,
    setDataMasterOpen,

    laporanSub,
    setLaporanSub,
    currentSection,
    setCurrentSection,
    displayedSection,
    setDisplayedSection,
    activeInventoryType,
    setActiveInventoryType,
    stockOpnameWarnings,
    fromWhatsAppAck,
    setFromWhatsAppAck,
    peringatanAck,
    setPeringatanAck,

    // Navigation states - untuk mengatur Navigation
    activeTab,
    setActiveTab,
    drafts,
    setDrafts,
    showLogoutConfirm,
    setShowLogoutConfirm,
    isLogoutClosing,
    setIsLogoutClosing,
    isLogoutOpening,
    setIsLogoutOpening,
    showDraftPage,
    setShowDraftPage,
    selectedDrafts,
    setSelectedDrafts,
    showMergeModal,
    setShowMergeModal,
    currentTime,

    // Active warehouse
    activeWarehouseId,
    setActiveWarehouseId,
    activeWarehouseName,
    setActiveWarehouseName,

    // PO warning flags
    hasNotSentPoWarning,
    setHasNotSentPoWarning,
    hasUnreceivedPoWarning,
    setHasUnreceivedPoWarning,
    hasPartialReceivedPoWarning,
    setHasPartialReceivedPoWarning,

    // Loading states
    isPageLoading,
    setIsPageLoading,
    isContentLoading,
    setIsContentLoading,
    // Navigation guard state
    pendingNavigation,
    setPendingNavigation,

    // Printer
    printerProcessResult,
    setPrinterProcessResult,
    hasEverConnected,
    setHasEverConnected,
  };

  return (
    <CashierStateContext.Provider value={value}>
      {children}
    </CashierStateContext.Provider>
  );
}

export function useCashierState() {
  const ctx = useContext(CashierStateContext);
  if (!ctx) {
    throw new Error("useCashierState must be used within CashierStateProvider");
  }
  return ctx;
}
