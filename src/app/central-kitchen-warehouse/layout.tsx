"use client";

import React, { ReactNode, Suspense, useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import CashierSidebar from "./sidebar";
import Navigation from "./navigation";
import { CashierStateProvider, useCashierState } from "./StateContext";
import { useAuth } from "../contexts/AuthContext";
import WarehouseGuard from "./components/WarehouseGuard";
import ShortcutScroll from "./components/ShortcutScroll";

export default function CashierLayout({ children }: { children: ReactNode }) {
  return (
    <CashierStateProvider>
      <div className="min-h-screen bg-[#f5f7fb] text-[#212121] flex">
        <Suspense fallback={null}>
          <CashierSidebar />
        </Suspense>

        <LayoutInner>{children}</LayoutInner>
      </div>
    </CashierStateProvider>
  );
}

function LoadingOverlay() {
  const { isPageLoading, pendingNavigation } = useCashierState();

  // Jangan tampilkan LoadingOverlay jika ada pendingNavigation (konfirmasi sedang ditampilkan)
  if (!isPageLoading || pendingNavigation) return null;

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/50 backdrop-blur-sm">
      <div className="flex flex-col items-center space-y-4">
        <div className="w-16 h-16 border-4 border-white/30 border-t-white rounded-full animate-spin"></div>
        <p className="text-white text-lg font-medium">Loading...</p>
      </div>
    </div>
  );
}

function RouteChangeMonitor() {
  const pathname = usePathname();
  const router = useRouter();
  const { setIsPageLoading } = useCashierState();

  useEffect(() => {
    // Auto-redirect to Warehouse if accessing /central-kitchen-warehouse root
    if (pathname === "/central-kitchen-warehouse") {
      router.push("/central-kitchen-warehouse/forecast/forecasting-warehouse");
      return;
    }

    setIsPageLoading(true);
    const timer = setTimeout(() => setIsPageLoading(false), 200);
    return () => clearTimeout(timer);
  }, [pathname, setIsPageLoading, router]);

  return null;
}

// Monitor aktivitas user di area central-kitchen-warehouse.
// Jika tidak ada aktivitas selama 10 menit, otomatis logout
// dan diarahkan ke halaman login (tanpa konfirmasi tambahan).
function IdleLogoutMonitor() {
  const { logout, user } = useAuth();

  useEffect(() => {
    if (!user) return;
    let timeoutId: ReturnType<typeof setTimeout> | null = null;
    let cancelled = false;

    const setupIdleForWarehouseUser = async () => {
      try {
        const res = await fetch("/api/warehouse/profile", { cache: "no-store" });
        const json = await res.json().catch(() => null as any);

        // Kalau tidak sukses atau tidak ada data warehouse untuk user ini,
        // jangan pasang idle timer (bukan user warehouse_admin).
        if (
          !res.ok ||
          !json?.success ||
          !json.data ||
          cancelled
        ) {
          return;
        }

        const IDLE_TIMEOUT_MS = 10 * 60 * 1000; // 10 menit

        const resetTimer = () => {
          if (timeoutId) clearTimeout(timeoutId!);
          timeoutId = setTimeout(() => {
            // Langsung logout tanpa konfirmasi
            logout();
          }, IDLE_TIMEOUT_MS);
        };

        const handleActivity = () => {
          // Jika tab sedang tidak aktif/hidden, biarkan timer berjalan
          if (document.visibilityState === "hidden") return;
          resetTimer();
        };

        const events: (keyof WindowEventMap)[] = [
          "mousemove",
          "mousedown",
          "keydown",
          "scroll",
          "touchstart",
          "click",
          "wheel",
          "resize",
        ];

        events.forEach((ev) => window.addEventListener(ev, handleActivity));
        document.addEventListener("visibilitychange", handleActivity);
        // Start pertama kali
        resetTimer();

        return () => {
          if (timeoutId) clearTimeout(timeoutId!);
          events.forEach((ev) => window.removeEventListener(ev, handleActivity));
          document.removeEventListener("visibilitychange", handleActivity);
        };
      } catch {
        // Kalau gagal cek profile, jangan pasang idle timer
        return;
      }
    };

    const cleanupPromise = setupIdleForWarehouseUser();

    return () => {
      cancelled = true;
      if (timeoutId) clearTimeout(timeoutId);
      // cleanup listener kalau sudah terpasang
      cleanupPromise
        .then((cleanup) => {
          if (typeof cleanup === "function") {
            cleanup();
          }
        })
        .catch(() => {});
    };
  }, [logout, user]);

  return null;
}

function LayoutInner({ children }: { children: ReactNode }) {
  const { sidebarOpen } = useCashierState();
  return (
    <>
      <LoadingOverlay />
      <div className="flex-1 flex flex-col min-w-0">
        <RouteChangeMonitor />
        <IdleLogoutMonitor />
        <Suspense fallback={<LoadingOverlay />}>
          <Navigation />
        </Suspense>
        <ShortcutScroll>
          <WarehouseGuard>{children}</WarehouseGuard>
        </ShortcutScroll>
      </div>
    </>
  );
}
