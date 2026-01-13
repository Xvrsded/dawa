"use client";

import React, { ReactNode, Suspense, useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import CashierSidebar from "./Sidebar";
import Navigation from "./Navigation";
import { CashierStateProvider, useCashierState } from "./StateContext";
import UserDetailModal from "./components/UserDetailModal";
import { useAuth } from "../contexts/AuthContext";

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

function AdminGuard() {
  const router = useRouter();
  const { user, isLoading } = useAuth();

  useEffect(() => {
    if (isLoading) return;
    const role = (user?.role || "")
      .toString()
      .toLowerCase()
      .replace(/\s+/g, " ")
      .trim();

    // If not logged in, always go to login
    if (!user) {
      router.push("/login");
      return;
    }

    // Only super admin can stay on /admin; others are sent to login
    if (!(role === "super admin" || role === "superadmin")) {
      router.push("/login");
    }
  }, [user, isLoading, router]);

  return null;
}

function SessionWatcher() {
  const { user, logout, isLoading } = useAuth();
  const { sidebarOpen, activeMenu, dataMasterOpen } = useCashierState();

  useEffect(() => {
    let timer: NodeJS.Timeout | null = null;
    const intervalMs = 10 * 60 * 1000; // 10 minutes

    const autosaveAndLogout = async () => {
      try {
        const snapshot = {
          ts: new Date().toISOString(),
          sidebarOpen,
          activeMenu,
          dataMasterOpen,
        };
        localStorage.setItem("admin_autosave_v1", JSON.stringify(snapshot));
      } catch {}
      logout();
    };

    const validate = async () => {
      try {
        const res = await fetch("/api/auth/me", { cache: "no-store" });
        if (!res.ok) throw new Error(String(res.status));
        const json = await res.json().catch(() => ({}));
        if (!json?.user) await autosaveAndLogout();
      } catch {
        await autosaveAndLogout();
      }
    };

    if (!isLoading) {
      timer = setInterval(validate, intervalMs);
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [isLoading, user, sidebarOpen, activeMenu, dataMasterOpen, logout]);

  return null;
}

// function LoadingOverlay() {
//   const { isPageLoading } = useCashierState();
//   if (!isPageLoading) return null;

//   return (
//     <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/50 backdrop-blur-sm">
//       <div className="flex flex-col items-center space-y-4">
//         <div className="w-16 h-16 border-4 border-white/30 border-t-white rounded-full animate-spin"></div>
//         <p className="text-white text-lg font-medium">Loading...</p>
//       </div>
//     </div>
//   );
// }

function RouteChangeMonitor() {
  const pathname = usePathname();
  const router = useRouter();
  const { isPageLoading, setIsPageLoading } = useCashierState();
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    // Clear any existing timer to avoid stacking
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }

    // Only set loading to true if it's not already true
    if (!isPageLoading) setIsPageLoading(true);

    // Debounce end of loading
    timerRef.current = setTimeout(() => {
      setIsPageLoading(false);
      timerRef.current = null;
    }, 400);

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
  return (
    <>
      <SessionWatcher />
      <AdminGuard />
      {/* <LoadingOverlay /> */}
      <UserDetailModal />
      <div
        className={`${
          sidebarOpen ? "ml-80 lg:ml-80" : "ml-0 sm:ml-16 lg:ml-16"
        } flex-1 flex flex-col transition-all duration-300`}
      >
        <RouteChangeMonitor />
        <Suspense >
          <Navigation />
        </Suspense>
        {children}
      </div>
    </>
  );
}
