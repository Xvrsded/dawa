"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Cormorant_Garamond } from "next/font/google";
import { BriefcaseBusiness, CircleUserRound, HandCoins } from "lucide-react";
import CollectorSidebar from "./collector-ar/Sidebar";
import { Menu as MenuIcon, LogOut } from "lucide-react";
import React, { useState, useEffect } from "react";
import { useAuth } from "../contexts/AuthContext";

const brandFont = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["600"],
});

const pageTitles: Record<string, string> = {
  "/collection/outlet": "Outlet",
  "/collection/collector-ar": "Collector / AR",
  "/collection/collector-ar/setup-outlet": "Setup Outlet",
  "/collection/collector-ar/riwayat-setoran": "Riwayat Setoran",
  "/collection/collector-ar/verifikasi-setoran": "Verifikasi Setoran",
  "/collection/finance": "Finance Mgt",
};

export default function CollectionLayout({
  children,
}: {
  children: ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isLoading, logout } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(true);

  useEffect(() => {
    const handler = () => setSidebarOpen((v) => !v);
    window.addEventListener("toggleSidebar", handler);
    return () => window.removeEventListener("toggleSidebar", handler);
  }, []);

  useEffect(() => {
    if (isLoading) return;
    if (!user) {
      router.replace("/login");
      return;
    }

    const role = String(user.role || "")
      .toLowerCase()
      .replace(/\s+/g, " ")
      .trim();

    const isCollectorRole =
      role === "collector" ||
      role === "ar" ||
      role.includes("collector") ||
      role.includes("collector / ar") ||
      role.includes("collector/ar") ||
      role.includes("account receivable");

    if (!isCollectorRole) {
      router.replace("/dashboard");
    }
  }, [isLoading, router, user]);

  if (isLoading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#eaf0f6] text-slate-600">
        Memuat halaman kolektor...
      </div>
    );
  }

  const sidebarWidth = sidebarOpen ? 288 : 64; // 72*4=288px, 16*4=64px
  const title = pageTitles[pathname] || "Dashboard";

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#eaf0f6] via-[#e7eaee] to-[#e5e9ef] text-slate-900">
      <CollectorSidebar open={sidebarOpen} />
      <div
        className="flex flex-col min-h-screen transition-all duration-200"
        style={{ marginLeft: sidebarWidth }}
      >
        <header className="sticky top-0 z-50 border-b border-blue-400 bg-[#0e8ff6] text-white backdrop-blur-sm">
          <div className="flex w-full items-center px-6 py-3.5 lg:px-8">
            <button
              className="mr-4 p-1.5 rounded hover:bg-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-200"
              onClick={() => {
                const event = new CustomEvent("toggleSidebar");
                window.dispatchEvent(event);
              }}
              aria-label="Toggle sidebar"
              type="button"
            >
              <MenuIcon size={26} />
            </button>
            <span className="text-xl font-bold tracking-wide">{title}</span>
            <div className="flex-1" />
            <div className="flex items-center gap-2">
              <input
                type="text"
                placeholder="Cari..."
                className="rounded-md border border-white/30 bg-white/10 px-3 py-1.5 text-sm text-white placeholder:text-blue-100 focus:outline-none focus:ring-2 focus:ring-blue-200"
              />
              <button
                type="button"
                onClick={logout}
                className="inline-flex items-center gap-2 rounded-md border border-white/40 bg-white/10 px-3 py-1.5 text-sm font-semibold text-white hover:bg-white/20 focus:outline-none focus:ring-2 focus:ring-blue-200"
              >
                <LogOut size={16} />
                Keluar
              </button>
            </div>
          </div>
        </header>
        <main className="flex-1 p-6 overflow-y-auto">{children}</main>
      </div>
    </div>
  );
}
