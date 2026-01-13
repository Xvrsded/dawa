"use client";

import React, { ReactNode, Suspense, useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import CashierSidebar from "./Sidebar";
import Navigation from "./Navigation";
import { CashierStateProvider, useCashierState } from "./StateContext";
import UserDetailModal from "./components/UserDetailModal";
import { useAuth } from "../contexts/AuthContext";
import {
  connectionService,
  ConnectionState,
} from "./utils/bluetoothConnectionService";

export default function CashierLayout({ children }: { children: ReactNode }) {
  return (
    <CashierStateProvider>
      <div className="min-h-screen bg-gray-50 flex">
        <CashierSidebar />

        <LayoutInner>{children}</LayoutInner>
      </div>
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
  const [showPrinterWarning, setShowPrinterWarning] = useState(false);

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

    // Tampilkan warning jika belum terkoneksi
    if (isNotConnected) {
      // Cek apakah user sudah pernah dismiss warning ini
      const dismissed = localStorage.getItem("printerWarningDismissed");
      if (!dismissed) {
        setShowPrinterWarning(true);
      }
    } else {
      setShowPrinterWarning(false);
      // Reset dismissed flag jika sudah terkoneksi
      localStorage.removeItem("printerWarningDismissed");
    }
  }, [bluetoothStatus, pathname]);

  const handleGoToSettings = () => {
    setShowPrinterWarning(false);
    localStorage.setItem("printerWarningDismissed", "true");
    router.push("/cashier/pengaturan");
  };

  const handleDismiss = () => {
    setShowPrinterWarning(false);
    localStorage.setItem("printerWarningDismissed", "true");
  };

  return (
    <>
      <SessionWatcher />
      <CashierGuard />
      {/* <LoadingOverlay /> */}
      <UserDetailModal />
      <div
        className={`${
          sidebarOpen ? "ml-80 lg:ml-80" : "ml-0 sm:ml-16 lg:ml-16"
        } flex-1 flex flex-col transition-all duration-300`}
      >
        <RouteChangeMonitor />
        <Suspense>
          <Navigation />
        </Suspense>
        {children}
      </div>

      {/* Printer Warning Box */}
      {showPrinterWarning && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-lg w-full max-w-md p-6 shadow-xl">
            <div className="flex items-center space-x-3 mb-4">
              <div className="w-12 h-12 bg-red-100 rounded-full flex items-center justify-center">
                <svg
                  className="w-6 h-6 text-red-600"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
                  />
                </svg>
              </div>
              <h3 className="text-lg font-bold text-gray-900">
                Printer Belum Terkoneksi
              </h3>
            </div>
            <p className="text-gray-700 mb-6">
              Printer Anda belum terkoneksikan dengan Printer, segera Hubungkan
              ke Printer di Pengaturan
            </p>
            <div className="flex space-x-3">
              <button
                onClick={handleGoToSettings}
                className="flex-1 bg-blue-600 text-white font-semibold py-2 px-4 rounded-lg hover:bg-blue-700 transition-colors cursor-pointer"
              >
                Ya (Akan Langsung ke Halaman Pengaturan)
              </button>
              <button
                onClick={handleDismiss}
                className="flex-1 bg-gray-200 text-gray-800 font-semibold py-2 px-4 rounded-lg hover:bg-gray-300 transition-colors cursor-pointer"
              >
                Batal
              </button>
            </div>
          </div>
        </div>
      )}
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
      } catch {}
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
