"use client";

import React, { ReactNode, Suspense, useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import CashierSidebar from "./Sidebar";
import Navigation from "./Navigation";
import { CashierStateProvider, useCashierState } from "./StateContext";
import { SOWarningProvider } from "./SOWarningContext";
import WarningReportSO from "./components/Inventory/WarningReportSO";

import OutletKeeperNightReportReminder from "./components/OutletKeeperNightReportReminder";
import OutletKeeperWeeklyStockOpnameReminder from "./components/OutletKeeperWeeklyStockOpnameReminder";

import PrinterWarningModal from "./components/PrinterWarningModal";
import { useAuth } from "../contexts/AuthContext";
import {
  connectionService,
  ConnectionState,
} from "./utils/bluetoothConnectionService";

// Component to apply dark mode class to <html> element
function DarkModeApplier() {
  const { isDarkMode } = useCashierState();

  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
      document.documentElement.classList.remove('light');
    } else {
      document.documentElement.classList.remove('dark');
      document.documentElement.classList.add('light');
    }
  }, [isDarkMode]);

  return null;
}

export default function CashierLayout({ children }: { children: ReactNode }) {
  return (
    <CashierStateProvider>
      <SOWarningProvider>
        <div className="min-h-screen bg-[var(--cashier-bg)] flex transition-colors duration-300">
          <CashierSidebar />

          <LayoutInner>{children}</LayoutInner>
        </div>
        <WarningReportSO />
        <OutletKeeperNightReportReminder />
        <OutletKeeperWeeklyStockOpnameReminder />
      </SOWarningProvider>
    </CashierStateProvider>
  );
}

// function LoadingOverlay() {
//   const { isPageLoading, pendingNavigation } = useCashierState();

//   // Jangan tampilkan LoadingOverlay jika ada pendingNavigation (konfirmasi sedang ditampilkan)
//   if (!isPageLoading || pendingNavigation) return null;

//   return (
//     <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/50 backdrop-blur-sm">
//       <div className="flex flex-col items-center space-y-4">
//         <div className="w-16 h-16 border-4 border-white/30 border-t-white rounded-full animate-spin"></div>
//         <p className="text-white text-lg font-medium">Loading...</p>
//       </div>
//     </div>
//   );
// }

function CashierGuard() {
  const router = useRouter();
  const { user, isLoading } = useAuth();

  useEffect(() => {
    if (isLoading) return;
    const role = (user?.role || "")
      .toString()
      .toLowerCase()
      .replace(/\s+/g, " ")
      .trim();

    const goHomeByRole = () => {
      if (!role) {
        router.push("/login");
        return;
      }
      if (role === "super admin" || role === "superadmin") {
        router.push("/admin");
        return;
      }
      if (role === "management" || role.includes("management")) {
        router.push("/dashboard");
        return;
      }
      if (
        role.includes("warehouse") ||
        role.includes("central-kitchen-warehouse") ||
        role.includes("central kitchen warehouse")
      ) {
        router.push("/central-kitchen-warehouse");
        return;
      }
      if (role === "teknisi" || role === "technician") {
        router.push("/technician");
        return;
      }
      router.push("/");
    };

    if (!user) {
      router.push("/login");
      return;
    }

    // Only penjaga/cashier-like roles allowed here
    if (!role.includes("penjaga")) {
      goHomeByRole();
    }
  }, [user, isLoading, router]);

  return null;
}

function RouteChangeMonitor() {
  const pathname = usePathname();
  const router = useRouter();
  const {
    isPageLoading,
    setIsPageLoading,
    setCurrentSection,
    setDisplayedSection,
    setActiveMenu,
    setActiveTab,
  } = useCashierState();
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    // Auto-redirect to POS if accessing /cashier without section parameter
    if (pathname === "/cashier") {
      // Set active states for POS
      setCurrentSection("Point of Sale");
      setDisplayedSection("Point of Sale");
      setActiveMenu("Point of Sale");
      setActiveTab("produk");
      // Save to localStorage
      if (typeof window !== "undefined") {
        localStorage.setItem("currentSection", "Point of Sale");
        localStorage.setItem("displayedSection", "Point of Sale");
        localStorage.setItem("activeMenu", "Point of Sale");
      }
      router.push("/cashier/POS");
      return;
    }

    // If on POS page, ensure activeTab is set to "produk"
    if (pathname === "/cashier/POS") {
      setActiveTab("produk");
      setCurrentSection("Point of Sale");
      setDisplayedSection("Point of Sale");
      setActiveMenu("Point of Sale");
    }

    // Debounced loading toggling
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (!isPageLoading) setIsPageLoading(true);
    timerRef.current = setTimeout(() => {
      setIsPageLoading(false);
      timerRef.current = null;
    }, 350);

    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [pathname]);

  return null;
}

function LayoutInner({ children }: { children: ReactNode }) {
  const { sidebarOpen } = useCashierState();
  const router = useRouter();
  const pathname = usePathname();
  const [bluetoothStatus, setBluetoothStatus] =
    useState<ConnectionState>("idle");
  const {
    showPrinterWarning,
    setShowPrinterWarning,
    hasShownPrinterWarning,
    setHasShownPrinterWarning
  } = useAuth();

  // Subscribe to Bluetooth connection status
  useEffect(() => {
    const unsubscribe = connectionService.subscribe((status) => {
      setBluetoothStatus(status.state);
    });
    return () => {
      unsubscribe();
    };
  }, []);

  // Show warning if printer not connected (except on pengaturan page)
  useEffect(() => {
    const isPengaturanPage = pathname === "/cashier/pengaturan";
    const isNotConnected = bluetoothStatus !== "connected";

    // Jangan tampilkan warning di halaman pengaturan
    if (isPengaturanPage) {
      setShowPrinterWarning(false);
      return;
    }

    // Tampilkan warning jika belum terkoneksi dan belum pernah ditampilkan
    if (isNotConnected && !hasShownPrinterWarning) {
      setShowPrinterWarning(true);
      setHasShownPrinterWarning(true); // Tandai sudah pernah ditampilkan
    } else if (!isNotConnected) {
      setShowPrinterWarning(false);
    }
  }, [bluetoothStatus, pathname, hasShownPrinterWarning]);

  const handleGoToSettings = () => {
    setShowPrinterWarning(false);
    setHasShownPrinterWarning(true); // Set ke false untuk modal tidak muncul lagi

    // Update localStorage untuk persist state
    if (typeof window !== 'undefined') {
      localStorage.setItem('showPrinterWarning', 'false');
      localStorage.setItem('hasShownPrinterWarning', 'true');
    }

    router.push("/cashier/pengaturan");
  };

  const handleDismiss = () => {
    setShowPrinterWarning(false);
    setHasShownPrinterWarning(true); // Set ke false untuk modal tidak muncul lagi

    // Update localStorage untuk persist state
    if (typeof window !== 'undefined') {
      localStorage.setItem('showPrinterWarning', 'false');
      localStorage.setItem('hasShownPrinterWarning', 'true');
    }
  };

  return (
    <>
      <SessionWatcher />
      <CashierGuard />
      <DarkModeApplier />
      {/* <LoadingOverlay /> */}

      <Suspense>
        <Navigation />
      </Suspense>
      <div
        className={`${sidebarOpen ? "sm:ml-60 lg:ml-72" : "ml-0 sm:ml-16 lg:ml-16"
          } flex-1 flex w-full flex-col transition-all duration-300 pt-12 sm:pt-16 bg-[var(--cashier-bg)]`}
      >
        <RouteChangeMonitor />
        {children}
      </div>

      <PrinterWarningModal
        isOpen={showPrinterWarning}
        onGoToSettings={handleGoToSettings}
        onDismiss={handleDismiss}
      />
    </>
  );
}

function SessionWatcher() {
  const { user, isLoading } = useAuth();
  const {
    sidebarOpen,
    activeMenu,
    inventoryOpen,
    laporanOpen,
    besarOpen,
    riwayatOpen,
    dataMasterOpen,
    laporanSub,
    currentSection,
    displayedSection,
    activeInventoryType,
    activeTab,
    drafts,
    selectedDrafts,
    showDraftPage,
  } = useCashierState();

  useEffect(() => {
    let timer: NodeJS.Timeout | null = null;
    const intervalMs = 10 * 60 * 1000; // 10 minutes

    // Hanya auto-save snapshot UI secara berkala, tanpa auto-logout.
    const autosave = () => {
      try {
        const snapshot = {
          ts: new Date().toISOString(),
          sidebarOpen,
          activeMenu,
          inventoryOpen,
          laporanOpen,
          besarOpen,
          riwayatOpen,
          dataMasterOpen,
          laporanSub,
          currentSection,
          displayedSection,
          activeInventoryType,
          activeTab,
          drafts,
          selectedDrafts,
          showDraftPage,
        };
        localStorage.setItem("cashier_autosave_v1", JSON.stringify(snapshot));
      } catch { }
    };

    if (!isLoading) {
      autosave();
      timer = setInterval(autosave, intervalMs);
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [
    isLoading,
    user,
    sidebarOpen,
    activeMenu,
    inventoryOpen,
    laporanOpen,
    besarOpen,
    riwayatOpen,
    dataMasterOpen,
    laporanSub,
    currentSection,
    displayedSection,
    activeInventoryType,
    activeTab,
    drafts,
    selectedDrafts,
    showDraftPage,
  ]);

  return null;
}
