"use client";


import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useCashierState } from "./StateContext";
import SidebarUser from "./SidebarUser";
import { useAuth } from "../contexts/AuthContext";
import ResetFitur from "../ResetFitur/ResetFitur";
import DashboardSetoranPage from "./components/DashboardSetoranPage";
import VerifikasiTunaiPage from "./components/VerifikasiTunaiPage";
import VerifikasiQrisPage from "./components/VerifikasiQrisPage";
import AROutletPage from "./components/AROutletPage";

type MenuItemCfg = {
  id: string;
  name: string;
  icon: React.ReactNode;
  title?: string;
  route?: string;
  onClick?: () => void;
  expandKey?:
    | "inventoryOpen"
    | "riwayatOpen"
    | "dataMasterOpen"
    | "resetDataOpen"
    | "pengaturanOpen"
    | "laporanOpen"
    | "besarOpen"
    | "managementFinanceOpen";
  children?: MenuItemCfg[];
};

export default function CashierSidebar() {
  const { user } = useAuth();
  useEffect(() => {
    if (user) {
      // Debug: log user object and role
      // eslint-disable-next-line no-console
      console.log("[Sidebar] user:", user);
      console.log("[Sidebar] user.role:", user?.role);
    }
  }, [user]);
  const {
    sidebarOpen,
    setSidebarOpen,
    activeMenu,
    setActiveMenu,
    dataMasterOpen,
    setDataMasterOpen,
    resetDataOpen,
    setResetDataOpen,
    pengaturanOpen,
    setPengaturanOpen,
    managementFinanceOpen,
    setManagementFinanceOpen,
    setIsPageLoading,
  } = useCashierState();
  const router = useRouter();

  // Load sidebar state on mount
  useEffect(() => {
    const savedSidebarOpen = localStorage.getItem("sidebarOpen");
    if (savedSidebarOpen !== null) {
      setSidebarOpen(JSON.parse(savedSidebarOpen));
    }
  }, []);

  useEffect(() => {
    setDataMasterOpen(true);
  }, []);

  // Save sidebar state when it changes
  useEffect(() => {
    localStorage.setItem("sidebarOpen", JSON.stringify(sidebarOpen));
  }, [sidebarOpen]);

  // Pemetaan state ekspansi untuk item dengan dropdown
  const expandState = {
    dataMasterOpen,
    setDataMasterOpen,
    resetDataOpen,
    setResetDataOpen,
    pengaturanOpen,
    setPengaturanOpen,
    managementFinanceOpen,
    setManagementFinanceOpen,
  } as const;

  // Normalisasi role
  const normalizedRole = (user?.role || "").toString().toLowerCase().replace(/\s+/g, " ").trim();

  // Management Finance menu config
  const managementFinanceMenu: MenuItemCfg = {
    id: "management-finance",
    name: "Management Finance",
    icon: "💼",
    expandKey: "managementFinanceOpen",
    children: [
      { id: "mf-dashboard", name: "Dashboard", icon: "📊", route: "/admin/management-finance/dashboard" },
      { id: "mf-ar", name: "AR Management", icon: "💳", route: "/admin/management-finance/ar" },
      { id: "mf-outlet", name: "Outlet Management", icon: "🏪", route: "/admin/management-finance/outlet" },
      { id: "mf-verifikasi", name: "Verifikasi Setoran", icon: "✅", route: "/admin/management-finance/verifikasi" },
    ],
  };

  // Konfigurasi Sidebar via variable menuItems (flexibel & nested)
  let menuItems: MenuItemCfg[] = [
    {
      id: "collector",
      name: "Collector",
      icon: "🧾",
      children: [
        { id: "collector-dashboard-setoran", name: "Dashboard Riwayat Setoran", icon: "📋", route: "/admin/collector/dashboard-setoran" },
        { id: "collector-verifikasi-tunai", name: "Verifikasi Setoran Tunai", icon: "💵", route: "/admin/collector/verifikasi-tunai" },
        { id: "collector-verifikasi-qris", name: "Verifikasi Omzet QRIS", icon: "🏧", route: "/admin/collector/verifikasi-qris" },
        { id: "collector-ar-outlet", name: "CRUD & Setup AR - Outlet", icon: "🏪", route: "/admin/collector/ar-outlet" },
      ],
    },
    {
      id: "data-master",
      name: "Data Master",
      icon: "💾",
      expandKey: "dataMasterOpen",
      children: [
        { id: "dm-user", name: "User", icon: "👥", route: "/admin/data-master/user" },
        { id: "dm-roles", name: "Roles", icon: "🧩", route: "/admin/data-master/roles" },
        { id: "dm-permissions", name: "Permissions", icon: "🔐", route: "/admin/data-master/permissions" },
        { id: "dm-tenant", name: "Tenant", icon: "🏢", route: "/admin/data-master/tenant" },
      ],
    },
    {
      id: "pengaturan",
      name: "Pengaturan",
      icon: "⚙️",
      expandKey: "pengaturanOpen",
      children: [
        {
          id: "pengaturan-warehouse",
          name: "Pengaturan Warehouse",
          icon: "🏬",
          route: "/admin/pengaturan/warehouse",
        },
      ],
    },
    {
      id: "reset-data",
      name: "Reset Data",
      icon: "🧹",
      expandKey: "resetDataOpen",
      children: [
        { id: "rd-hapus-saldo-teknisi", name: "Reset Petty Cash", icon: "🧹", route: "/admin/hapus-saldo-teknisi" },
        { id: "rd-reset-db-tiket-maintenance", name: "Reset Tiket Maintenance", icon: "🛠️", route: "/admin/reset-db-tiket-maintenance" },
        { id: "rd-reset-db-history-saldo-teknisi", name: "Reset History Petty Cash", icon: "📜", route: "/admin/reset-db-history-saldo-teknisi" },
        { id: "rd-hapus-histori-transaksi-wh", name: "Reset History WH Transaction", icon: "🧾", route: "/admin/hapus-histori-transaksi-wh" },
        { id: "rd-reset-db-history-transaksi-outlet", name: "Reset History Transaksi", icon: "🛒", route: "/admin/reset-db-history-transaksi-outlet" },
        { id: "rd-reset-kas-masuk-outlet", name: "Reset Kas Masuk Outlet", icon: "💰", route: "/admin/reset-kas-masuk-outlet" },
        { id: "rd-reset-kas-keluar-outlet", name: "Reset Kas Keluar Outlet", icon: "💸", route: "/admin/reset-kas-keluar-outlet" },
        { id: "rd-reset-data-absen", name: "Reset Data Absen", icon: "🕒", route: "/admin/reset-data-absen" },
        { id: "rd-reset-stock-opname", name: "Reset Stock Opname", icon: "📦", route: "/admin/reset-stock-opname" },
        { id: "rd-reset-data-customer", name: "Reset Data Customer", icon: "🧑", route: "/admin/reset-data-customer" },
        { id: "rd-reset-warehouse-sale-complaint", name: "Reset WH Sale Complain", icon: "🧯", route: "/admin/reset-warehouse-sale-complaint" },
        { id: "rd-reset-produk", name: "Reset Data Produk", icon: "📦", route: "/admin/reset-produk" },
      ],
    },
    {
      id: "info-bantuan",
      name: "Info & Bantuan",
      icon: "❓",
      route: "/admin/info-bantuan",
    },
  ];

  // Tampilkan menu Management Finance jika role cocok
  // Sebelumnya:
  // if (["management", "manager", "admin"].includes(normalizedRole)) {
  //   menuItems = [managementFinanceMenu, ...menuItems];
  // }

  // Sementara: tampilkan ke semua user untuk testing
  if (true) {
    menuItems = [managementFinanceMenu, ...menuItems];
  }

  // Renderer generik untuk menu dan children
  const renderMenuItems = (items: MenuItemCfg[], level = 0) => {
    return items.map((item) => {
      const isOpen = item.expandKey ? (expandState as any)[item.expandKey] : undefined;
      const setOpen = item.expandKey ? (expandState as any)[`set${item.expandKey.charAt(0).toUpperCase()}${item.expandKey.slice(1)}`] : undefined;
      const hasChildren = Array.isArray(item.children) && item.children.length > 0;
      const isActive = activeMenu === item.name;

      const indentStyle = sidebarOpen ? { marginLeft: level * 8 } : undefined; // 8px per level
      const fontSizePx = Math.max(13, 16 - level); // base 16px, reduce 1px per level, floor 13px

      const handleClick = () => {
        if (item.onClick) return item.onClick();
        if (hasChildren && setOpen) {
          // Toggle expandable item and set active menu
          setActiveMenu(item.name);
          setOpen(!isOpen);
          return;
        }
        if (item.route) {
          // Direct navigate for leaf items
          try {
            // Check dirty form flags from admin modals
            const userDirty = typeof window !== "undefined" && localStorage.getItem("adminUserFormDirty") === "true";
            const roleDirty = typeof window !== "undefined" && localStorage.getItem("adminRoleFormDirty") === "true";
            const isDirty = userDirty || roleDirty;
            if (isDirty) {
              const ok = confirm("Apakah Anda Yakin Ingin Pindah Halamn saat sadeng Mengisi Form ini?");
              if (!ok) {
                setIsPageLoading(false);
                return;
              }
              localStorage.removeItem("adminUserFormDirty");
              localStorage.removeItem("adminRoleFormDirty");
            }
            setIsPageLoading(true);
            setSidebarOpen(false);
            router.push(item.route);
          } catch {}
          return;
        }
        // Default: set active
        setActiveMenu(item.name);
      };

      const caret = hasChildren ? (
        <svg
          className={`w-4 h-4 transform transition-transform duration-300 cursor-pointer ${
            isOpen ? "rotate-180" : ""
          } ${sidebarOpen ? "opacity-100" : "opacity-0"}`}
          role="button"
          tabIndex={0}
          onClick={(e) => {
            e.stopPropagation();
            if (setOpen) setOpen(!isOpen);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              if (setOpen) setOpen(!isOpen);
            }
          }}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      ) : null;

      return (
        <div key={item.id} style={indentStyle}>
          <button
            onClick={handleClick}
            className={`w-full flex items-center justify-between ${
              sidebarOpen ? "space-x-2 px-1 lg:px-2" : "px-2 lg:px-3"
            } py-2 lg:py-2 rounded-lg text-left transition-all duration-300 ease-smooth cursor-pointer ${
              isActive ? "bg-blue-50 text-[#1283e3]" : "text-gray-700 hover:bg-gray-50"
            }`}
            title={!sidebarOpen ? item.name : undefined}
          >
            <div className={`flex items-center ${sidebarOpen ? "space-x-2" : "justify-center w-full"}`}>
              <div className="relative flex items-center justify-center w-5">
                <span className={`text-gray-600`}>{item.icon}</span>
              </div>
              <span className={`font-semibold text-sm lg:text-base ${sidebarOpen ? "block" : "hidden"} truncate`} style={{ fontSize: fontSizePx }}>
                {item.name}
              </span>
            </div>
            {caret}
          </button>

          {hasChildren && (
            <div
              className={`${sidebarOpen ? "pl-0 pr-2" : "pl-0 pr-0"} mt-1 overflow-hidden transition-[max-height] duration-500 ease-in-out ${
                isOpen ? "max-h-[600px]" : "max-h-0"
              }`}
            >
              <div className={`${sidebarOpen ? "ml-0" : "ml-0"} mt-0.5 space-y-1 ${!sidebarOpen ? "dropdown-collapsed-box" : ""}`}>
                {renderMenuItems(item.children!, level + 1)}
              </div>
            </div>
          )}
        </div>
      );
    });
  };

  const onMenuClick = (menuName: string) => {
    try {
      setDataMasterOpen(false);
      setIsPageLoading(true);
      setTimeout(() => {
        setActiveMenu(menuName);
        setSidebarOpen(false);
        let target = "/admin";
        if (menuName === "Data Master") target = "/admin/data-master";
        else if (menuName === "Daftarkan QRIS") target = "/admin/register-QRIS";
        router.push(target);
      }, 150);
    } catch {}
  };
  return (
    <div
      className={`${
        sidebarOpen ? "w-80" : "w-16"
      } fixed left-0 top-0 z-50 transition-all duration-300 ease-smooth bg-white shadow-lg lg:z-auto h-screen overflow-y-auto overflow-x-hidden ${
        !sidebarOpen ? "hidden sm:block" : ""
      }`}
    >
      <div
        className={`h-full flex flex-col ${
          sidebarOpen ? "cursor-grab sm:cursor-default" : ""
        }`}
        onTouchStart={(e) => {
          (e.currentTarget as any)._touchX = e.touches[0].clientX;
        }}
        onTouchMove={(e) => {
          const startX = (e.currentTarget as any)._touchX;
          if (startX !== undefined) {
            const deltaX = e.touches[0].clientX - startX;
            if (deltaX < -40) {
              setSidebarOpen(false);
            }
          }
        }}
        onMouseDown={(e) => {
          (e.currentTarget as any)._mouseX = e.clientX;
          (e.currentTarget as any)._dragging = true;
        }}
        onMouseMove={(e) => {
          const dragging = (e.currentTarget as any)._dragging;
          if (!dragging) return;
          const startX = (e.currentTarget as any)._mouseX;
          if (startX !== undefined) {
            const deltaX = e.clientX - startX;
            if (deltaX < -60) {
              setSidebarOpen(false);
              (e.currentTarget as any)._dragging = false;
            }
          }
        }}
        onMouseUp={(e) => {
          (e.currentTarget as any)._dragging = false;
        }}
      >
        {/* Sidebar Header - Blue Section */}
        <SidebarUser sidebarOpen={sidebarOpen} />

        {/* Sidebar Menu */}
        <div className="flex-1 bg-white overflow-hidden flex flex-col min-h-0">
          <div className="flex-1 p-2 lg:p-4 space-y-1 overflow-y-auto overflow-x-hidden scrollbar-hide scroll-smooth">
            {renderMenuItems(menuItems)}
          </div>
          {/* Footer actions: ResetFitur (red button + version) */}
          <ResetFitur compact={!sidebarOpen} />
        </div>
      </div>
    </div>
  );
}
