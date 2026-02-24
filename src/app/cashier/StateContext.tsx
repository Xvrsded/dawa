"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { useAuth } from "@/app/contexts/AuthContext";
import { useRouter } from "next/navigation";

type LaporanSub = "bahan_baku_harian" | "bahan_baku_mingguan" | "peralatan" | "besar_rutin" | "besar_khusus";
type CurrentTimeParts = {
  seconds: number;
  minutes: number;
  hours: number;
  day: number;
  month: number;
  year: number;
};

// Payment method codes untuk transaction generator
export const PAYMENT_METHOD_CODES = {
  CASH: 'CS',
  QRIS: 'QS',
  GOFOOD: 'GF',
  DANA: 'DN',
  GOPAY: 'GPY'
} as const;

export type PaymentMethodCode = keyof typeof PAYMENT_METHOD_CODES;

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

  // Loading states
  isPageLoading: boolean;
  setIsPageLoading: (loading: boolean) => void;
  isContentLoading: boolean;
  setIsContentLoading: (loading: boolean) => void;
  // Navigation guard state
  pendingNavigation: boolean;
  setPendingNavigation: (pending: boolean) => void;

  // Printer warning state
  showPrinterWarning: boolean;
  setShowPrinterWarning: (show: boolean) => void;
  hasShownPrinterWarning: boolean;
  setHasShownPrinterWarning: (shown: boolean) => void;

  // Printer process context
  printerProcessResult: "success" | "failed";
  setPrinterProcessResult: (v: "success" | "failed") => void;
  hasEverConnected: boolean;
  setHasEverConnected: (v: boolean) => void;

  // User detail modal
  showUserDetail: boolean;
  setShowUserDetail: (show: boolean) => void;

  // Attendance refresh signal (untuk sidebar indicator absen)
  attendanceChangedTick: number;
  setAttendanceChangedTick: (tick: number) => void;

  // SO Draft/Result Modal state
  showSODraftResultModal: boolean;
  setShowSODraftResultModal: (show: boolean) => void;
  opnameResults: any[];
  setOpnameResults: (results: any[]) => void;
  draftOpnameResults: any[];
  setDraftOpnameResults: (results: any[]) => void;

  // Navigation guard function
  navigateWithConfirmation: (url: string) => boolean;

  // Dark mode
  isDarkMode: boolean;
  setIsDarkMode: (dark: boolean) => void;
};

const CashierStateContext = createContext<CashierStateContextValue | undefined>(
  undefined
);

// Helper functions for user-scoped localStorage
const getUserScopedKey = (key: string, userId?: string | null): string => {
  if (!userId) return key; // Fallback to unscoped if no user
  return `${key}_user_${userId}`;
};

const getUserScopedStorage = (
  key: string,
  userId?: string | null
): string | null => {
  if (!userId) {
    // Try unscoped first for backward compatibility
    return localStorage.getItem(key);
  }
  const scopedKey = getUserScopedKey(key, userId);
  return localStorage.getItem(scopedKey);
};

const setUserScopedStorage = (
  key: string,
  value: string,
  userId?: string | null
): void => {
  if (!userId) {
    // Fallback to unscoped if no user
    localStorage.setItem(key, value);
    return;
  }
  const scopedKey = getUserScopedKey(key, userId);
  localStorage.setItem(scopedKey, value);
};

export function CashierStateProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user } = useAuth();
  const router = useRouter();
  // Sidebar states (default: terbuka)
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [activeMenu, setActiveMenu] = useState("Point of Sale");
  const [inventoryOpen, setInventoryOpen] = useState(false);
  const [laporanOpen, setLaporanOpen] = useState(false);
  const [besarOpen, setBesarOpen] = useState(false);
  const [riwayatOpen, setRiwayatOpen] = useState(false);
  const [dataMasterOpen, setDataMasterOpen] = useState(false);
  const [laporanSub, setLaporanSub] = useState<LaporanSub>("bahan_baku_harian");
  const [currentSection, setCurrentSection] = useState<string>("Point of Sale");
  const [displayedSection, setDisplayedSection] =
    useState<string>("Point of Sale");
  const [activeInventoryType, setActiveInventoryType] =
    useState<LaporanSub | null>(null);

  // Navigation states - untuk mengatur Navigation
  const [activeTab, setActiveTab] = useState("produk");
  const [drafts, setDrafts] = useState<any[]>(() => {
    try {
      const saved = getUserScopedStorage("drafts", user?.id);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // Reset drafts when user changes
  useEffect(() => {
    try {
      const saved = getUserScopedStorage("drafts", user?.id);
      setDrafts(saved ? JSON.parse(saved) : []);
    } catch {
      setDrafts([]);
    }
  }, [user?.id]);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [isLogoutClosing, setIsLogoutClosing] = useState(false);
  const [isLogoutOpening, setIsLogoutOpening] = useState(false);
  const [showDraftPage, setShowDraftPage] = useState(false);
  const [selectedDrafts, setSelectedDrafts] = useState<string[]>([]);
  const [showMergeModal, setShowMergeModal] = useState(false);

  // Dark mode - persisted to localStorage
  const [isDarkMode, setIsDarkModeState] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      return localStorage.getItem('cashier_dark_mode') === 'true';
    } catch {
      return false;
    }
  });

  const setIsDarkMode = (dark: boolean) => {
    setIsDarkModeState(dark);
    try {
      localStorage.setItem('cashier_dark_mode', String(dark));
    } catch { }
  };

  // SO Draft/Result Modal states
  const [showSODraftResultModal, setShowSODraftResultModal] = useState(false);
  const [opnameResults, setOpnameResults] = useState<any[]>([]);
  const [draftOpnameResults, setDraftOpnameResults] = useState<any[]>([]);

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

  // Printer warning state
  const [showPrinterWarning, setShowPrinterWarning] = useState(false);
  const [hasShownPrinterWarning, setHasShownPrinterWarning] = useState(false);

  // Printer context states
  const [printerProcessResult, setPrinterProcessResult] = useState<
    "success" | "failed"
  >(() => {
    try {
      return (
        (getUserScopedStorage("printerProcessResult", user?.id) as
          | "success"
          | "failed") || "failed"
      );
    } catch {
      return "failed";
    }
  });

  // Reset printerProcessResult when user changes
  useEffect(() => {
    try {
      const saved = getUserScopedStorage("printerProcessResult", user?.id);
      setPrinterProcessResult((saved as "success" | "failed") || "failed");
    } catch {
      setPrinterProcessResult("failed");
    }
  }, [user?.id]);

  const [showUserDetail, setShowUserDetail] = useState<boolean>(false);
  const [hasEverConnected, setHasEverConnected] = useState<boolean>(() => {
    try {
      const raw = getUserScopedStorage("printerSession", user?.id);
      if (!raw) return false;
      const s = JSON.parse(raw);
      return !!s?.hasEverConnected;
    } catch {
      return false;
    }
  });

  // Reset hasEverConnected when user changes
  useEffect(() => {
    try {
      const raw = getUserScopedStorage("printerSession", user?.id);
      if (!raw) {
        setHasEverConnected(false);
        return;
      }
      const s = JSON.parse(raw);
      setHasEverConnected(!!s?.hasEverConnected);
    } catch {
      setHasEverConnected(false);
    }
  }, [user?.id]);

  useEffect(() => {
    if (!user?.id) return;
    try {
      setUserScopedStorage(
        "printerProcessResult",
        printerProcessResult,
        user.id
      );
    } catch { }
  }, [printerProcessResult, user?.id]);

  useEffect(() => {
    if (!user?.id) return;
    try {
      const raw = getUserScopedStorage("printerSession", user.id);
      const s = raw ? JSON.parse(raw) : {};
      const merged = { ...s, hasEverConnected };
      setUserScopedStorage("printerSession", JSON.stringify(merged), user.id);
    } catch { }
  }, [hasEverConnected, user?.id]);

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

  // Save drafts to user-scoped localStorage
  useEffect(() => {
    if (!user?.id) return;
    try {
      setUserScopedStorage("drafts", JSON.stringify(drafts), user.id);
    } catch { }
  }, [drafts, user?.id]);

  // Sinyal perubahan absensi (di-trigger dari halaman absensi setelah check-in / check-out)
  const [attendanceChangedTick, setAttendanceChangedTick] = useState<number>(0);

  // Navigation guard function
  const navigateWithConfirmation = (url: string): boolean => {
    // Check if we're on a stock opname page with unsaved data
    const currentPath = window.location.pathname;

    if (currentPath.startsWith('/cashier/inventory/laporan/')) {
      // Extract code from URL
      const code = currentPath.split('/').pop();
      if (code) {
        // Check for unsaved data in localStorage
        const savedData = localStorage.getItem(`stock-opname-${code}`);
        if (savedData) {
          try {
            const parsed = JSON.parse(savedData);
            const hasUnsavedData = (
              (parsed.catatan && parsed.catatan.trim() !== '') ||
              (parsed.selectedSpecialCategory && parsed.selectedSpecialCategory !== '') ||
              (parsed.tableData && Object.values(parsed.tableData).some((items: any) =>
                Array.isArray(items) && items.some((item: any) =>
                  (item.qty && item.qty.trim() !== '') ||
                  (item.rusak && item.rusak.trim() !== '') ||
                  (item.keterangan && item.keterangan.trim() !== '')
                )
              ))
            );

            if (hasUnsavedData) {
              const shouldNavigate = window.confirm('Apakah Anda yakin ingin pindah halaman? Data yang belum disimpan akan hilang.');
              if (shouldNavigate) {
                // Clear saved data before navigating
                localStorage.removeItem(`stock-opname-${code}`);
                // Use Next.js router for smooth navigation
                router.push(url);
                return true; // Navigation should proceed
              } else {
                // User cancelled - do nothing, stay on current page
                // Don't navigate, don't refresh, just return
                return false; // Navigation cancelled
              }
            }
          } catch (error) {
            console.error('Error checking saved data:', error);
          }
        }
      }
    }

    // Navigate normally if no unsaved data or not on stock opname page
    router.push(url);
    return true; // Navigation should proceed
  };

  // Clear page loading state after navigation completes
  useEffect(() => {
    const handleRouteChangeComplete = () => {
      setIsPageLoading(false);
    };

    // Listen for route changes
    const originalPush = router.push;
    router.push = (...args) => {
      originalPush(...args);
      // Small delay to ensure page has started loading
      setTimeout(handleRouteChangeComplete, 300);
    };

    return () => {
      // Restore original router.push on cleanup
      router.push = originalPush;
    };
  }, [router]);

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

    // Loading states
    isPageLoading,
    setIsPageLoading,
    isContentLoading,
    setIsContentLoading,
    // Navigation guard state
    pendingNavigation,
    setPendingNavigation,

    // Printer warning state
    showPrinterWarning,
    setShowPrinterWarning,
    hasShownPrinterWarning,
    setHasShownPrinterWarning,

    // Printer
    printerProcessResult,
    setPrinterProcessResult,
    hasEverConnected,
    setHasEverConnected,

    // User detail modal
    showUserDetail,
    setShowUserDetail,

    // Attendance refresh signal (untuk sidebar indicator absen)
    attendanceChangedTick,
    setAttendanceChangedTick,

    // SO Draft/Result Modal state
    showSODraftResultModal,
    setShowSODraftResultModal,
    opnameResults,
    setOpnameResults,
    draftOpnameResults,
    setDraftOpnameResults,

    // Navigation guard function
    navigateWithConfirmation,

    // Dark mode
    isDarkMode,
    setIsDarkMode,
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
