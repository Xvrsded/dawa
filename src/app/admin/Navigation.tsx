"use client";

import React, { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import { useAuth } from "../contexts/AuthContext";
import { useCashierState } from "./StateContext";

export default function Navigation() {
  const router = useRouter();
  const pathname = usePathname();
  const { logout } = useAuth();
  const { sidebarOpen, setSidebarOpen, isPageLoading } = useCashierState();

  const getBreadcrumb = () => {
    if (pathname?.startsWith("/admin/data-master")) {
      if (pathname === "/admin/data-master/user") return "Data Master > User";
      if (pathname === "/admin/data-master/roles") return "Data Master > Roles";
      if (pathname === "/admin/data-master/permissions") return "Data Master > Permissions";
      if (pathname === "/admin/data-master/tenant") return "Data Master > Tenant";
      return "Data Master";
    }
    if (pathname === "/admin/hapus-saldo-teknisi") return "Data Master > Reset Petty Cash";
    if (pathname === "/admin/reset-db-tiket-maintenance")
      return "Data Master > Reset Tiket Maintenance";
    if (pathname === "/admin/reset-db-history-saldo-teknisi")
      return "Data Master > Reset History Petty Cash";
    if (pathname === "/admin/hapus-histori-transaksi-wh") return "Data Master > Reset History WH Transaction";
    if (pathname === "/admin/register-QRIS") return "Daftarkan QRIS";
    if (pathname === "/admin/reset-kas-masuk-outlet") return "Data Master > Reset Kas Masuk Outlet";
    if (pathname === "/admin/reset-kas-keluar-outlet") return "Data Master > Reset Kas Keluar Outlet";
    if (pathname === "/admin/reset-data-absen") return "Data Master > Reset Data Absen";
    if (pathname === "/admin/reset-stock-opname") return "Data Master > Reset Stock Opname";
    if (pathname === "/admin/reset-data-customer") return "Data Master > Reset Data Customer";
    if (pathname === "/admin/reset-warehouse-sale-complaint") return "Data Master > Reset WH Sale Complain";
    if (pathname === "/admin/reset-produk") return "Data Master > Reset Data Produk";
    return "Admin";
  };

  useEffect(() => {
    const savedCurrentSection = localStorage.getItem("currentSection");
    const savedDisplayedSection = localStorage.getItem("displayedSection");
    const savedActiveMenu = localStorage.getItem("activeMenu");

    if (savedCurrentSection) {
      // setCurrentSection(savedCurrentSection);
    }
    if (savedDisplayedSection) {
      // setDisplayedSection(savedDisplayedSection);
    }
    if (savedActiveMenu) {
      // setActiveMenu(savedActiveMenu);
    }
  }, []);

  useEffect(() => {
    // no-op
  }, [pathname]);

  useEffect(() => {
    // just trigger loading briefly on path change
    // could be enhanced with route transitions later
  }, [pathname]);

  const handleMenuClick = (menuName: string) => {
    // Logic untuk handle menu click akan diimplementasikan sesuai kebutuhan
    console.log("Menu clicked:", menuName);
  }

  // Local modal states (follow cashier Navigation style)
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [isLogoutOpening, setIsLogoutOpening] = useState(false);
  const [isLogoutClosing, setIsLogoutClosing] = useState(false);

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
    setIsLogoutClosing(true);
    setTimeout(() => {
      logout();
      router.push("/login");
    }, 300);
  };

  return (
    <>
      {/* Top Navigation Bar - admin */}
      <div className="sticky top-0 bg-[#1283e3] text-white shadow-lg z-40">
        <div className="px-2 sm:px-4 lg:px-8">
          <div className="flex items-center justify-between h-12 sm:h-16">
            {/* Left Side */}
            <div className="flex items-center space-x-2 sm:space-x-4">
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

              {/* Breadcrumb */}
              {!isPageLoading && (
                <button
                  onClick={() => handleMenuClick(getBreadcrumb())}
                  className={`text-sm sm:text-base font-semibold ${
                    sidebarOpen ? "hidden lg:block" : "hidden md:block"
                  } translate-y-0.5`}
                >
                  {getBreadcrumb()}
                </button>
              )}
            </div>

            {/* Right Side */}
            <div className="flex items-center space-x-2 sm:space-x-2">
              {/* Logout: text on sm and above */}
              <button
                onClick={handleLogout}
                className="hidden md:block text-white/80 hover:text-white font-semibold text-xs sm:text-sm cursor-pointer"
              >
                Logout
              </button>
              {/* Logout: icon on xs (below sm) */}
              <button
                onClick={handleLogout}
                aria-label="Logout"
                className="md:hidden px-1 py-2 hover:bg-white/10 rounded-lg transition-colors cursor-pointer"
              >
                <svg
                  className="w-4 h-4 sm:w-6 sm:h-6"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a2 2 0 01-2 2H7a2 2 0 01-2-2V7a2 2 0 012-2h4a2 2 0 012 2v1"
                  />
                </svg>
              </button>
            </div>
          </div>
        </div>
      </div>
      {/* Logout Confirmation Modal */}
      {showLogoutConfirm && (
        <div className="fixed inset-0 bg-black/80 bg-opacity-50 flex items-center justify-center z-[9999]">
          <div
            className={`bg-white rounded-lg p-6 max-w-sm w-full mx-4 transform transition-all duration-300 ${
              isLogoutClosing
                ? "scale-95 opacity-0"
                : isLogoutOpening
                ? "scale-95 opacity-0"
                : "scale-100 opacity-100"
            }`}
          >
            <div className="text-center">
              <div className="mx-auto flex items-center justify-center h-12 w-12 rounded-full bg-red-100 mb-4">
                <svg className="h-6 w-6 text-red-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
                </svg>
              </div>
              <h3 className="text-lg font-medium text-gray-900 mb-2">Konfirmasi Logout</h3>
              <p className="text-sm text-gray-500 mb-6">Apakah Anda yakin ingin keluar dari sistem?</p>
              <div className="flex space-x-3">
                <button onClick={closeLogoutModal} className="flex-1 bg-gray-300 text-gray-700 py-2 px-4 rounded-md text-sm font-medium hover:bg-gray-400 transition-colors cursor-pointer">Batal</button>
                <button onClick={confirmLogout} className="flex-1 bg-red-600 text-white py-2 px-4 rounded-md text-sm font-medium hover:bg-red-700 transition-colors cursor-pointer">Logout</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
