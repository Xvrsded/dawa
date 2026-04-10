"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu as MenuIcon, User, LogOut, KeyRound, ChevronDown, ChevronUp, BriefcaseBusiness, CircleUserRound, HandCoins, Search } from "lucide-react";
import { useAuth } from "../../contexts/AuthContext";

const menu = [
  { name: "Dashboard", path: "/collection/collector-ar/dashboard", icon: <MenuIcon size={18} /> },
  { name: "Setup Outlet", path: "/collection/collector-ar/setup-outlet", icon: <BriefcaseBusiness size={18} /> },
  { name: "Riwayat Setoran", path: "/collection/collector-ar/riwayat-setoran", icon: <HandCoins size={18} /> },
  { name: "Verifikasi Setoran", path: "/collection/collector-ar/verifikasi-setoran", icon: <CircleUserRound size={18} /> },
];

export default function CollectorSidebar({ open }: { open: boolean }) {
  const pathname = usePathname();
  const [expand, setExpand] = useState<{ [key: string]: boolean }>({});
  const { logout } = useAuth();

  useEffect(() => {
    // Listen for global toggleSidebar event
    const handler = () => {};
    window.addEventListener("toggleSidebar", handler);
    return () => window.removeEventListener("toggleSidebar", handler);
  }, []);

  // Ambil nama user dari localStorage/session jika ada, fallback ke "User"
  let userName = "User";
  if (typeof window !== "undefined") {
    userName = window.localStorage.getItem("userName") || "User";
  }
  const user = {
    name: userName,
    avatar: userName.charAt(0).toUpperCase(),
  };

  // Tentukan logo halaman berdasarkan pathname
  let pageLogo = "/images/logos/logo1.png"; // fallback
  if (pathname?.includes("collector-ar")) pageLogo = "/images/logos/logo-ar.png";
  if (pathname?.includes("outlet")) pageLogo = "/images/logos/logo-outlet.png";
  if (pathname?.includes("finance")) pageLogo = "/images/logos/logo-finance.png";
  if (pathname?.includes("setup-outlet")) pageLogo = "/images/logos/logo-setup.png";
  if (pathname?.includes("riwayat-setoran")) pageLogo = "/images/logos/logo-riwayat.png";
  if (pathname?.includes("verifikasi-setoran")) pageLogo = "/images/logos/logo-verifikasi.png";

  return (
    <aside
      className={`fixed left-0 top-0 z-40 bg-[#0e8ff6] border-r border-blue-400 flex flex-col transition-all duration-200 h-screen shadow-lg ${open ? "w-72" : "w-16"}`}
      style={{ minWidth: open ? 288 : 64 }}
    >
      {/* Hapus logo, user card langsung di atas */}
      {open && (
        <>
          {/* User Card - hanya avatar, nama, dan tombol logout, dirapatkan ke atas */}
          <div className="p-2 pt-4">
            <div className="rounded-2xl bg-[#1da1f2] p-4 flex flex-col items-center mb-2 shadow-md">
              <div className="w-14 h-14 rounded-full bg-white flex items-center justify-center text-[#0e8ff6] text-3xl font-bold mb-2 border-4 border-blue-200 shadow">{user.avatar}</div>
              <div className="font-bold text-white text-lg leading-tight mb-1 truncate max-w-[160px]">{user.name}</div>
              <button
                type="button"
                onClick={logout}
                className="flex items-center gap-2 px-4 py-2 mt-2 rounded-lg bg-pink-600 hover:bg-pink-700 text-white text-base font-semibold shadow transition-all w-full justify-center"
              >
                <LogOut size={18}/> Keluar
              </button>
            </div>
          </div>
          {/* Menu */}
          <div className="flex-1 flex flex-col gap-2 p-2">
            {menu.map((item) => (
              <Link
                key={item.path}
                href={item.path}
                className={`rounded-lg px-4 py-2 font-semibold text-base transition-colors w-full flex items-center gap-2 ${
                  pathname === item.path ? "bg-white text-[#0e8ff6]" : "text-white hover:bg-[#1da1f2]"
                } text-left`}
                title={item.name}
              >
                {item.icon}
                {item.name}
              </Link>
            ))}
          </div>
          {/* Search bar bawah (optional) */}
          <div className="border-t border-gray-100 p-2">
            <div className="flex items-center gap-2">
              <Search size={18} className="text-slate-400" />
              <input
                type="text"
                placeholder="Cari..."
                className="w-full rounded-md border border-slate-200 px-2 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-200"
              />
            </div>
          </div>
        </>
      )}
      {/* Collapsed: hanya logo halaman, tanpa hamburger */}
      {!open && <div className="flex-1" />}
    </aside>
  );
}
