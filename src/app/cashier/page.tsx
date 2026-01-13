"use client";

import { useEffect, useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "../contexts/AuthContext";
import { useCashierState } from "./StateContext";

function CashierPageContent() {
  const {
    sidebarOpen,
    setSidebarOpen,
    activeMenu,
    setActiveMenu,
    currentSection,
    setCurrentSection,
    displayedSection,
    setDisplayedSection,
    showDraftPage,
    showMergeModal,
    isContentLoading,
    setIsContentLoading,
  } = useCashierState();

  const [contentReady, setContentReady] = useState(false);

  const router = useRouter();
  const { user, logout, isLoading: authLoading } = useAuth();

  // Lock background scroll when modals/pages are open
  useEffect(() => {
    if (showDraftPage || showMergeModal) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [showDraftPage, showMergeModal]);

  useEffect(() => {
    if (!authLoading) {
      const role = (user?.role || "").toLowerCase();
      const allowed = role === "penjaga outlet" || role === "cashier";
      if (!user || !allowed) {
        router.push("/login");
      }
    }
  }, [user, authLoading, router]);

  // Persist sidebar open state across pages and defaults to open on desktop
  useEffect(() => {
    try {
      const saved =
        typeof window !== "undefined"
          ? localStorage.getItem("sidebarOpen")
          : null;
      if (saved === null) {
        // Default: open on desktop, closed on mobile
        const isDesktop =
          typeof window !== "undefined" && window.innerWidth >= 1024;
        setSidebarOpen(isDesktop);
      } else {
        setSidebarOpen(saved === "true");
      }
    } catch {}
  }, []);

  useEffect(() => {
    try {
      if (typeof window !== "undefined") {
        localStorage.setItem("sidebarOpen", String(sidebarOpen));
      }
    } catch {}
  }, [sidebarOpen]);

  // Persist current section and active menu across page refreshes
  useEffect(() => {
    try {
      const savedSection =
        typeof window !== "undefined"
          ? localStorage.getItem("currentSection")
          : null;
      const savedActiveMenu =
        typeof window !== "undefined"
          ? localStorage.getItem("activeMenu")
          : null;

      if (savedSection) {
        setCurrentSection(savedSection);
        setDisplayedSection(savedSection);
      }
      if (savedActiveMenu) {
        setActiveMenu(savedActiveMenu);
      }
    } catch {}
  }, []);

  // React to search params (e.g. /cashier?section=Transaksi).
  // Moved into a Suspense-wrapped subcomponent to satisfy Next.js SSR rules.
  function CashierSearchParamsSync() {
    const searchParams = useSearchParams();
    useEffect(() => {
      try {
        const section = searchParams?.get("section");
        if (section) {
          setCurrentSection(section);
          setActiveMenu(section);
          setDisplayedSection(section);
          try {
            if (typeof window !== "undefined") {
              localStorage.setItem("currentSection", section);
              localStorage.setItem("activeMenu", section);
              localStorage.setItem("displayedSection", section);
            }
          } catch {}
        }
      } catch {}
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [searchParams]);
    return null;
  }

  useEffect(() => {
    try {
      if (typeof window !== "undefined") {
        localStorage.setItem("currentSection", currentSection);
        localStorage.setItem("activeMenu", activeMenu);
        localStorage.setItem("displayedSection", displayedSection);
      }
    } catch {}
  }, [currentSection, activeMenu, displayedSection]);

  // Content loading effect when section changes
  useEffect(() => {
    setIsContentLoading(true);
    setContentReady(false);

    const timer = setTimeout(() => {
      setContentReady(true);
      setIsContentLoading(false);
    }, 300);

    return () => clearTimeout(timer);
  }, [currentSection, setIsContentLoading]);

  if (authLoading) {
    return (
      <div className="min-h-screen bg-gray-100 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }

  // Show content loading
  if (isContentLoading || !contentReady) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="flex flex-col items-center space-y-4">
          <div className="w-12 h-12 border-4 border-blue-500/30 border-t-blue-500 rounded-full animate-spin"></div>
          <p className="text-gray-600">Loading content...</p>
        </div>
      </div>
    );
  }

  return (
    <>
      {/* Area Konten Utama */}
      <div className="flex-1 bg-white w-full"></div>
    </>
  );
}

export default function CashierPage() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <CashierPageContent />
    </Suspense>
  );
}
