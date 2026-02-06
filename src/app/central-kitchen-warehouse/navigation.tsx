"use client";

import React, { useEffect } from "react";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { useAuth } from "../contexts/AuthContext";
import { useCashierState } from "./StateContext";
import PinSignal from "../pin-signal/PinSignal";

export default function Navigation() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { user, logout } = useAuth();
  const {
    sidebarOpen,
    setSidebarOpen,
    displayedSection,
    currentSection,
    activeMenu,
    setActiveMenu,
    activeTab,
    setActiveTab,
    drafts,
    showLogoutConfirm,
    setShowLogoutConfirm,
    isLogoutClosing,
    setIsLogoutClosing,
    isLogoutOpening,
    setIsLogoutOpening,
    showDraftPage,
    setShowDraftPage,
    setCurrentSection,
    setDisplayedSection,
    isPageLoading,
  } = useCashierState();

  // Generate breadcrumb / page title for top bar
  const getBreadcrumb = () => {
    // Halaman khusus: Stock Opname
    if (pathname === "/central-kitchen-warehouse/inventory/laporan-so") {
      return "Inventori";
    }

    // Halaman khusus: Riwayat Stock Opname
    if (pathname === "/central-kitchen-warehouse/inventory/riwayat") {
      return "Inventori";
    }

    // Halaman inventori umum / lama
    if (pathname === "/central-kitchen-warehouse/inventory") {
      const section = searchParams.get("section");
      if (section) {
        const parts = section.split(".");
        const type = parts[0] || "";
        const subType = parts[1] || "";
        let breadcrumb = "Inventory";

        if (type === "laporan") {
          breadcrumb += " > Laporan";
          if (subType === "bahan") breadcrumb += " > Bahan Baku";
          else if (subType === "alat") breadcrumb += " > Peralatan";
          else if (subType === "besar-rutin") breadcrumb += " > Besar > Rutin";
          else if (subType === "besar-khusus")
            breadcrumb += " > Besar > Khusus";
        } else if (type === "riwayat") {
          breadcrumb += " > Riwayat SO";
        }
        return breadcrumb;
      }
      return "Inventory";
    }

    if (
      pathname === "/central-kitchen-warehouse/data-master/master-barang" ||
      pathname === "/central-kitchen-warehouse/master-barang"
    ) {
      return "Data Master > Master Barang";
    }

    if (pathname === "/central-kitchen-warehouse/monitoring-outlet/master-barang-outlet") {
      return "Master Barang Outlet";
    }

    if (pathname?.startsWith("/central-kitchen-warehouse/data-master")) {
      if (pathname === "/central-kitchen-warehouse/data-master/user") {
        return "Data Master > User";
      } else if (pathname === "/central-kitchen-warehouse/data-master/roles") {
        return "Data Master > Roles";
      } else if (pathname === "/central-kitchen-warehouse/data-master/permissions") {
        return "Data Master > Permissions";
      } else if (pathname === "/central-kitchen-warehouse/data-master/tenant") {
        return "Data Master > Tenant";
      } else if (pathname === "/central-kitchen-warehouse/data-master/master-supplier") {
        return "Data Master > Master Supplier";
      } else if (pathname === "/central-kitchen-warehouse/data-master/master-barang") {
        return "Data Master > Master Barang";
      }
      return "Data Master";
    }

    if (pathname?.startsWith("/central-kitchen-warehouse/laporan")) {
      if (
        pathname ===
        "/central-kitchen-warehouse/laporan/riwayat-laporan-penjualan-wh"
      ) {
        return "Laporan & Pembukuan > Riwayat Laporan Penjualan WH";
      }
      if (
        pathname ===
        "/central-kitchen-warehouse/laporan/riwayat-laporan-pembelian-wh"
      ) {
        return "Laporan & Pembukuan > Riwayat Laporan Pembelian WH";
      }
      if (pathname === "/central-kitchen-warehouse/laporan/laporan-laba-rugi") {
        return "Laporan & Pembukuan > Laporan Laba Rugi";
      }
      if (
        pathname ===
        "/central-kitchen-warehouse/laporan/riwayat-laporan-lr-bulanan"
      ) {
        return "Laporan & Pembukuan > Riwayat Laporan L/R Bulanan";
      }
      return "Laporan & Pembukuan";
    }

    return displayedSection;
  };

  // Load navigation state on mount
  useEffect(() => {
    const savedCurrentSection = localStorage.getItem("currentSection");
    const savedDisplayedSection = localStorage.getItem("displayedSection");
    const savedActiveMenu = localStorage.getItem("activeMenu");

    if (savedCurrentSection) {
      setCurrentSection(savedCurrentSection);
    }
    if (savedDisplayedSection) {
      setDisplayedSection(savedDisplayedSection);
    }
    if (savedActiveMenu) {
      setActiveMenu(savedActiveMenu);
    }
  }, []);

  // Save navigation state when it changes
  useEffect(() => {
    localStorage.setItem("currentSection", currentSection);
    localStorage.setItem("displayedSection", displayedSection);
    localStorage.setItem("activeMenu", activeMenu);
  }, [currentSection, displayedSection, activeMenu]);

  // Sink route -> section state so POS-only UI (tabs, draft icon) shows only on POS
  useEffect(() => {
    // Halaman inventori utama
    if (pathname === "/central-kitchen-warehouse/inventory") {
      if (currentSection !== "Inventori") {
        setCurrentSection("Inventori");
        setDisplayedSection("Inventori");
        setActiveMenu("Inventori");
      }
      return;
    }

    if (pathname === "/central-kitchen-warehouse/transaksi") {
      if (currentSection !== "Transaksi") {
        setCurrentSection("Transaksi");
        setDisplayedSection("Transaksi");
        setActiveMenu("Transaksi");
      }
      return;
    }

    // Halaman Forecasting Outlet
    if (pathname === "/central-kitchen-warehouse/forecast/forecasting-outlet") {
      if (currentSection !== "Forecasting Outlet") {
        setCurrentSection("Forecasting Outlet");
        setDisplayedSection("Forecasting Outlet");
        setActiveMenu("Forecasting Outlet");
      }
      return;
    }

    // Halaman Forecasting Warehouse
    if (pathname === "/central-kitchen-warehouse/forecast/forecasting-warehouse") {
      if (currentSection !== "Forecasting Warehouse") {
        setCurrentSection("Forecasting Warehouse");
        setDisplayedSection("Forecasting Warehouse");
        setActiveMenu("Forecasting Warehouse");
      }
      return;
    }

    // Stok Masuk sekarang dianggap bagian dari Inventori (submenu)
    if (
      pathname === "/central-kitchen-warehouse/inventory/stok-masuk" ||
      pathname === "/central-kitchen-warehouse/stok-masuk"
    ) {
      if (currentSection !== "Inventori") {
        setCurrentSection("Inventori");
        setDisplayedSection("Inventori");
        setActiveMenu("Inventori");
      }
      return;
    }

    // Order Supplier List juga submenu Inventori
    if (
      pathname ===
      "/central-kitchen-warehouse/inventory/order-supplier-list"
    ) {
      if (currentSection !== "Inventori") {
        setCurrentSection("Inventori");
        setDisplayedSection("Inventori");
        setActiveMenu("Inventori");
      }
      return;
    }

    // Transfer Stok juga dianggap submenu Inventori
    if (
      pathname === "/central-kitchen-warehouse/inventory/transfer-stok" ||
      pathname === "/central-kitchen-warehouse/transfer-stok"
    ) {
      if (currentSection !== "Inventori") {
        setCurrentSection("Inventori");
        setDisplayedSection("Inventori");
        setActiveMenu("Inventori");
      }
      return;
    }

    if (
      pathname === "/central-kitchen-warehouse/data-master/master-barang" ||
      pathname === "/central-kitchen-warehouse/master-barang"
    ) {
      if (currentSection !== "Data Master > Master Barang") {
        setCurrentSection("Data Master > Master Barang");
        setDisplayedSection("Data Master > Master Barang");
        setActiveMenu("Data Master");
      }
      return;
    }

    if (
      pathname ===
        "/central-kitchen-warehouse/data-master/master-surat-jalan" ||
      pathname === "/central-kitchen-warehouse/master-surat-jalan"
    ) {
      if (currentSection !== "Data Master > Master Surat Jalan") {
        setCurrentSection("Data Master > Master Surat Jalan");
        setDisplayedSection("Data Master > Master Surat Jalan");
        setActiveMenu("Data Master");
      }
      return;
    }

    if (pathname === "/central-kitchen-warehouse/monitoring-outlet/master-barang-outlet") {
      if (currentSection !== "Monitoring Outlet") {
        setCurrentSection("Monitoring Outlet");
        setDisplayedSection("Monitoring Outlet");
        setActiveMenu("Monitoring Outlet");
      }
      return;
    }

    if (
      pathname === "/central-kitchen-warehouse/data-master/master-supplier" ||
      pathname === "/central-kitchen-warehouse/master-supplier"
    ) {
      if (currentSection !== "Data Master > Master Supplier") {
        setCurrentSection("Data Master > Master Supplier");
        setDisplayedSection("Data Master > Master Supplier");
        setActiveMenu("Data Master");
      }
      return;
    }

    if (pathname === "/central-kitchen-warehouse/transaksi-outlet") {
      if (currentSection !== "Transaksi ke Outlet") {
        setCurrentSection("Transaksi ke Outlet");
        setDisplayedSection("Transaksi ke Outlet");
        setActiveMenu("Transaksi ke Outlet");
      }
      return;
    }

    // Halaman Info & Bantuan
    if (pathname === "/central-kitchen-warehouse/info-bantuan") {
      if (currentSection !== "Info & Bantuan") {
        setCurrentSection("Info & Bantuan");
        setDisplayedSection("Info & Bantuan");
        setActiveMenu("Info & Bantuan");
      }
      return;
    }

    // Monitoring Outlet (semua halaman di bawah /monitoring-outlet)
    if (
      pathname === "/central-kitchen-warehouse/monitoring-outlet" ||
      pathname.startsWith("/central-kitchen-warehouse/monitoring-outlet/")
    ) {
      if (currentSection !== "Monitoring Outlet") {
        setCurrentSection("Monitoring Outlet");
        setDisplayedSection("Monitoring Outlet");
        setActiveMenu("Monitoring Outlet");
      }
      return;
    }

    // Laporan & Pembukuan
    if (
      pathname === "/central-kitchen-warehouse/laporan" ||
      pathname.startsWith("/central-kitchen-warehouse/laporan/")
    ) {
      if (currentSection !== "Laporan & Pembukuan") {
        setCurrentSection("Laporan & Pembukuan");
        setDisplayedSection("Laporan & Pembukuan");
        setActiveMenu("Laporan & Pembukuan");
      }
      return;
    }

    /*if (pathname === "/central-kitchen-warehouse/ganti-operator") {
      if (currentSection !== "Ganti Operator") {
        setCurrentSection("Ganti Operator");
        setDisplayedSection("Ganti Operator");
        setActiveMenu("Ganti Operator");
      }
      return;
    }*/

    if (pathname === "/central-kitchen-warehouse") {
      const section = searchParams.get("section");
      const next = section ? decodeURIComponent(section) : "Master Barang";
      if (currentSection !== next) {
        setCurrentSection(next);
        setDisplayedSection(next);
        setActiveMenu(next);
      }
    }
  }, [
    pathname,
    searchParams,
    currentSection,
    setCurrentSection,
    setDisplayedSection,
    setActiveMenu,
  ]);

  // Handle menu click - untuk navigasi antar section
  const handleMenuClick = (menuName: string) => {
    // Logic untuk handle menu click akan diimplementasikan sesuai kebutuhan
    console.log("Menu clicked:", menuName);
  };

  // Handle logout functionality - sama seperti di page.tsx
  const handleLogout = () => {
    setIsLogoutOpening(true);
    setTimeout(() => {
      setShowLogoutConfirm(true);
      setIsLogoutOpening(false);
    }, 150);
  };

  const closeLogoutModal = () => {
    setIsLogoutClosing(true);
    setTimeout(() => {
      setShowLogoutConfirm(false);
      setIsLogoutClosing(false);
    }, 300);
  };

  const confirmLogout = () => {
    // Simpan ke draft jika ada item di keranjang (akan diimplementasikan jika diperlukan)
    // if (cartItems.length > 0) {
    //   saveToDraft();
    // }

    setIsLogoutClosing(true);
    setTimeout(() => {
      logout();
      router.push("/login");
    }, 300);
  };

  // Handle draft page - untuk membuka halaman draft
  const openDraftPage = () => {
    console.log("Draft button clicked, opening draft page");
    // Pastikan state ter-update
    setShowDraftPage(true);
  };

  return (
    <>
      {/* Top Navigation Bar - selalu tampil untuk tombol hamburger; elemen lain */}
      <div className="sticky top-0 bg-[#1283e3] text-white shadow-lg z-40">
        <div className="px-2 sm:px-4 lg:px-8">
          <div className="flex flex-wrap items-center gap-y-1 sm:flex-nowrap sm:justify-between min-h-12 sm:min-h-16">
            {/* Left Side */}
            <div className="flex items-center space-x-2 sm:space-x-4 min-w-0">
              <button
                onClick={() => setSidebarOpen(!sidebarOpen)}
                className="p-2 hover:bg-white/10 rounded-lg transition-colors cursor-pointer"
              >
                <svg
                  className="w-5 h-5 sm:w-6 sm:h-6 translate-y-0.5"
                  fill="currentColor"
                  viewBox="0 0 20 20"
                >
                  <path
                    fillRule="evenodd"
                    d="M3 5a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zM3 10a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zM3 15a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1z"
                    clipRule="evenodd"
                  />
                </svg>
              </button>

              {/* Breadcrumb / Page title */}
              {!isPageLoading && (
                <button
                  onClick={() => handleMenuClick(displayedSection)}
                  className="text-sm sm:text-base font-semibold translate-y-0.5 truncate max-w-[160px] sm:max-w-none"
                >
                  {getBreadcrumb()}
                </button>
              )}
            </div>

            {/* Center - Navigation Tabs removed: langsung tampilkan konten Produk */}
            <div className="flex space-x-1" />

            {/* Right Side */}
            <div className="flex items-center gap-2 ml-auto flex-wrap sm:flex-nowrap">
              <PinSignal showLatency={true} className="mr-1" />

              {/* Draft POS Button */}
              {!isPageLoading && currentSection === "Point of Sale" && (
                <button
                  onClick={openDraftPage}
                  className="relative pl-1 p-2 hover:bg-white/10 rounded-lg transition-colors translate-y-0.5 cursor-pointer"
                  title="Buka Draft"
                >
                  {/* Hourglass icon for draft (replaces bell) */}
                  <svg
                    className="w-4 h-4 sm:w-6 sm:h-6 translate-x-0.5"
                    fill="currentColor"
                    viewBox="0 0 20 20"
                  >
                    <path d="M6 2h8a1 1 0 011 1v1a1 1 0 01-.293.707L12.414 8l2.293 3.293A1 1 0 0115 12v1a1 1 0 01-1 1H6a1 1 0 01-1-1v-1a1 1 0 01.293-.707L7.586 8 5.293 4.707A1 1 0 015 4V3a1 1 0 011-1zm1 2l2.5 3L7 10H13l-2.5-3L13 4H7z" />
                  </svg>
                  {(drafts || []).length > 0 && (
                    <span className="absolute -top-1 -right-1 bg-red-500 text-white text-xs rounded-full h-4 w-4 sm:h-5 sm:w-5 flex items-center justify-center">
                      {(drafts || []).length}
                    </span>
                  )}
                </button>
              )}

              {/* Logout button in top-right corner */}
              <button
                type="button"
                onClick={handleLogout}
                className="ml-1 px-2 sm:px-3 py-1.5 flex items-center gap-1 rounded-lg hover:bg-white/10 transition-colors cursor-pointer text-xs sm:text-sm"
                title="Logout"
              >
                <svg
                  className="w-4 h-4 sm:w-5 sm:h-5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2}
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M17 16l4-4m0 0l-4-4m4 4H9m4 4v1a2 2 0 01-2 2H6a2 2 0 01-2-2V7a2 2 0 012-2h5a2 2 0 012 2v1"
                  />
                </svg>
                <span className="hidden sm:inline font-medium">Logout</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Logout Confirmation Modal */}
      {showLogoutConfirm && (
        <div className="fixed inset-0 bg-black/80 bg-opacity-50 flex items-center justify-center z-50">
          <div
            className={`bg-white rounded-lg p-6 max-w-sm w-full mx-4 transform transition-all duration-300 ${
              isLogoutClosing
                ? "scale-95 opacity-0"
                : isLogoutOpening
                ? "scale-95 opacity-0"
                : "scale-100 opacity-100"
            }`}
          >
            <div className="flex flex-col h-full">
              <div className="text-center">
                <div className="mx-auto flex items-center justify-center h-12 w-12 rounded-full bg-red-100 mb-4">
                  <svg
                    className="h-6 w-6 text-red-600"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z"
                    />
                  </svg>
                </div>
                <h3 className="text-lg font-medium text-gray-900 mb-2">
                  Ingin Keluar?
                </h3>
              </div>
              <div className="flex justify-between mt-2">
                <button
                  onClick={closeLogoutModal}
                  className="mr-2 bg-gray-200 text-gray-700 py-2 px-4 rounded-md text-sm font-medium hover:bg-gray-300 transition-colors cursor-pointer"
                >
                  Tidak
                </button>
                <button
                  onClick={confirmLogout}
                  className="ml-2 bg-red-600 text-white py-2 px-4 rounded-md text-sm font-medium hover:bg-red-700 transition-colors cursor-pointer"
                >
                  Iya
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
