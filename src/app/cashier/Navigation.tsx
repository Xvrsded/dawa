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
    showSODraftResultModal,
    setShowSODraftResultModal,
    opnameResults,
    setOpnameResults,
    draftOpnameResults,
    setDraftOpnameResults,
  } = useCashierState();

  // Generate breadcrumb for inventory sections
  const getBreadcrumb = () => {
    if (
      pathname === "/cashier/inventory" ||
      pathname === "/cashier/inventory/riwayat" ||
      pathname.startsWith("/cashier/inventory/laporan/")
    ) {
      // Handle dynamic stock opname routes
      if (pathname.startsWith("/cashier/inventory/laporan/")) {
        const code = pathname.split("/").pop(); // Get the code from URL
        if (code) {
          // Map URL codes to display names
          const codeToName: Record<string, string> = {
            "bahan-baku-harian": "Bahan Baku",
            "bahan-baku-mingguan": "Bahan Baku Mingguan",
            "peralatan": "Peralatan", 
            "besar-rutin": "Besar > Rutin",
            "besar-khusus": "Besar > Khusus"
          };
          return `Inventory > Laporan > ${codeToName[code] || code}`;
        }
      }
      
      // Direct riwayat route or legacy query-based inventory page
      if (pathname === "/cashier/inventory/riwayat")
        return "Inventory > Riwayat";
      const section = searchParams.get("section");
      if (section) {
        const parts = section.split(".");
        const type = parts[0] || "";
        const subType = parts[1] || "";
        let breadcrumb = "Inventory";

        if (type === "laporan") {
          breadcrumb += " > Laporan";
          // Handle new dynamic types
          if (subType === "bahan_baku_harian") breadcrumb += " > Bahan Baku";
          else if (subType === "bahan_baku_mingguan") breadcrumb += " > Bahan Baku Mingguan";
          else if (subType === "peralatan") breadcrumb += " > Peralatan";
          else if (subType === "besar_rutin") breadcrumb += " > Besar > Rutin";
          else if (subType === "besar_khusus") breadcrumb += " > Besar > Khusus";
          // Legacy types
          else if (subType === "bahan") breadcrumb += " > Bahan Baku";
          else if (subType === "alat") breadcrumb += " > Peralatan";
          else if (subType === "besar-rutin") breadcrumb += " > Besar > Rutin";
          else if (subType === "besar-khusus") breadcrumb += " > Besar > Khusus";
        } else if (type === "riwayat") {
          breadcrumb += " > Riwayat";
        }
        return breadcrumb;
      }
      return "Inventory";
    }

    if (pathname === "/cashier/POS") {
      return "Point of Sale";
    }

    if (pathname === "/cashier/transaksi") {
      return "Transaksi";
    }

    if (pathname === "/cashier/transaksi/transaksi-pelanggan") {
      return "Transaksi > Pelanggan";
    }

    if (pathname === "/cashier/transaksi/transaksi-suplayer") {
      return "Transaksi > Suplayer";
    }

    if (pathname?.startsWith("/cashier/data-master")) {
      if (pathname === "/cashier/data-master/user") {
        return "Data Master > User";
      } else if (pathname === "/cashier/data-master/roles") {
        return "Data Master > Roles";
      } else if (pathname === "/cashier/data-master/permissions") {
        return "Data Master > Permissions";
      } else if (pathname === "/cashier/data-master/tenant") {
        return "Data Master > Tenant";
      }
      return "Data Master";
    }
    if (pathname === "/cashier/info-bantuan") {
      return "Transaksi > Info & Bantuan";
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
    // Helper to set section/menu in one place
    const setSection = (name: string) => {
      if (currentSection !== name) {
        setCurrentSection(name);
        setDisplayedSection(name);
        setActiveMenu(name);
      }
    };

    // Inventory (all)
    if (
      pathname === "/cashier/inventory" ||
      pathname === "/cashier/inventory/riwayat" ||
      pathname.startsWith("/cashier/inventory/laporan/")
    ) {
      // Handle dynamic stock opname routes with specific section names
      if (pathname.startsWith("/cashier/inventory/laporan/")) {
        const code = pathname.split("/").pop();
        if (code) {
          const codeToSection: Record<string, string> = {
            "bahan-baku-harian": "laporan.bahan_baku_harian",
            "bahan-baku-mingguan": "laporan.bahan_baku_mingguan",
            "peralatan": "laporan.peralatan",
            "besar-rutin": "laporan.besar_rutin", 
            "besar-khusus": "laporan.besar_khusus"
          };
          const sectionName = codeToSection[code] || "laporan";
          setSection(sectionName);
          setCurrentSection(sectionName);
          
          // Mapping untuk display name yang deskriptif
          const displayNames: Record<string, string> = {
            "bahan-baku-harian": "Stock Opname Bahan Baku",
            "bahan-baku-mingguan": "Stock Opname Bahan Baku Mingguan",
            "peralatan": "Stock Opname Peralatan",
            "besar-rutin": "Laporan Rutin", 
            "besar-khusus": "Laporan Khusus"
          };
          setDisplayedSection(displayNames[code] || "Stock Opname");
        } else {
          setSection("Inventori");
        }
      } else if (pathname === "/cashier/inventory/riwayat") {
        setSection("Riwayat");
      } else {
        setSection("Inventori");
      }
      return;
    }

    // Pengaturan
    if (pathname === "/cashier/pengaturan") {
      setSection("Pengaturan");
      return;
    }

    // POS
    if (pathname === "/cashier/POS") {
      setSection("Point of Sale");
      // Ensure activeTab is set to "produk" when on POS page
      if (activeTab !== "produk") {
        setActiveTab("produk");
      }
      return;
    }

    // Transaksi root & sub pages
    if (
      pathname === "/cashier/transaksi" ||
      pathname === "/cashier/transaksi/transaksi-pelanggan" ||
      pathname === "/cashier/transaksi/transaksi-suplayer"
    ) {
      setSection("Transaksi");
      return;
    }

    // Kas Masuk-Keluar
    if (pathname === "/cashier/cash-flow") {
      setSection("Kas Masuk-Keluar");
      return;
    }

    // Absensi
    if (pathname === "/cashier/absensi") {
      setSection("Absensi");
      return;
    }

    // Info & Bantuan
    if (pathname === "/cashier/info-bantuan") {
      setSection("Info & Bantuan");
      return;
    }

    // Ganti Operator
    if (pathname === "/cashier/ganti-operator") {
      setSection("Ganti Operator");
      return;
    }

    // Customer Facing Display
    if (pathname === "/cashier/CFD") {
      setSection("Customer Facing Display");
      return;
    }

    // Data Master root & sub pages
    if (pathname.startsWith("/cashier/data-master")) {
      setSection("Data Master");
      return;
    }

    // Generic /cashier with section query (legacy)
    if (pathname === "/cashier") {
      const section = searchParams.get("section");
      const next = section ? decodeURIComponent(section) : "Point of Sale";
      setSection(next);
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
    // Tampilkan modal konfirmasi secara langsung tanpa animasi kompleks
    setShowLogoutConfirm(true);
    setIsLogoutOpening(false);
    setIsLogoutClosing(false);
  };

  const closeLogoutModal = () => {
    // Tutup modal dan reset semua flag animasi agar overlay tidak pernah nyangkut
    setShowLogoutConfirm(false);
    setIsLogoutClosing(false);
    setIsLogoutOpening(false);
  };

  const confirmLogout = () => {
    // Tutup modal dulu supaya overlay hilang, lalu lakukan logout
    setShowLogoutConfirm(false);
    setIsLogoutClosing(false);
    setIsLogoutOpening(false);

    // Panggil logout dari AuthContext; redirect ke /login akan ditangani
    // oleh guard di halaman atau oleh implementasi logout itu sendiri.
    logout();
  };

  // Handle draft page - untuk membuka halaman draft
  const openDraftPage = () => {
    console.log("Draft button clicked, opening draft page");
    // Pastikan state ter-update
    setShowDraftPage(true);
  };

  // Handle SO Draft/Result modal
  const openSODraftResultModal = () => {
    console.log("SO Draft/Result button clicked, opening modal");
    setShowSODraftResultModal(true);
    
    // Fetch data if needed (placeholder for future API calls)
    // This could be enhanced to fetch actual data from APIs
  };

  return (
    <>
      {/* Top Navigation Bar - selalu tampil untuk tombol hamburger; elemen lain hanya di POS */}
      <div className={`fixed top-0 bg-[#1283e3] text-white shadow-lg z-40 transition-all duration-300 ease-smooth ${
        sidebarOpen ? 'left-80' : 'sm:left-16 left-0'
      }`} 
           style={{ 
             right: '0' 
           }}>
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
                  onClick={() => handleMenuClick(displayedSection)}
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
              <PinSignal showLatency={true} className="mr-2" />
              {/* Draft POS Button */}
              {/* {!isPageLoading && currentSection === "Point of Sale" && (
                <button
                  onClick={openDraftPage}
                  className="relative pl-1 p-2 hover:bg-white/10 rounded-lg transition-colors translate-y-0.5 cursor-pointer"
                  title="Buka Draft"
                >
                  <svg
                    className="w-5 h-5 sm:w-6 sm:h-6 translate-x-0.5"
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
              )} */}
              
              {/* Draft Stock Opname Button */}
              {!isPageLoading && currentSection.startsWith("laporan") && (
                <button
                  onClick={openSODraftResultModal}
                  className="relative pl-1 p-2 transition-colors translate-y-0.5 cursor-pointer"
                  title="Buka Draft & Hasil Stock Opname"
                >
                  <svg
                    className="w-5 h-5 sm:w-6 sm:h-6 translate-x-0.5"
                    fill="currentColor"
                    viewBox="0 0 20 20"
                  >
                    <path d="M6 2h8a1 1 0 011 1v1a1 1 0 01-.293.707L12.414 8l2.293 3.293A1 1 0 0115 12v1a1 1 0 01-1 1H6a1 1 0 01-1-1v-1a1 1 0 01.293-.707L7.586 8 5.293 4.707A1 1 0 015 4V3a1 1 0 011-1zm1 2l2.5 3L7 10H13l-2.5-3L13 4H7z" />
                  </svg>
                  {((draftOpnameResults || []).length + (opnameResults || []).length) > 0 && (
                    <span className="absolute -top-1 -right-1 bg-red-500 text-white text-xs rounded-full h-4 w-4 sm:h-5 sm:w-5 flex items-center justify-center">
                      {(draftOpnameResults || []).length + (opnameResults || []).length}
                    </span>
                  )}
                </button>
              )}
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
                  className="w-5 h-5 sm:w-6 sm:h-6"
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
        <div
          className="fixed inset-0 bg-black/80 bg-opacity-50 flex items-center justify-center z-[9999]"
          onClick={closeLogoutModal}
        >
          <div
            className={`bg-white rounded-lg p-6 max-w-sm w-full mx-4 transform transition-all duration-300 ${
              isLogoutClosing
                ? "scale-95 opacity-0"
                : isLogoutOpening
                ? "scale-95 opacity-0"
                : "scale-100 opacity-100"
            }`}
            onClick={(e) => e.stopPropagation()}
          >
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
                Konfirmasi Logout
              </h3>
              <p className="text-sm text-gray-500 mb-6">
                Apakah Anda yakin ingin keluar dari sistem?
              </p>
              <div className="flex space-x-3">
                <button
                  onClick={closeLogoutModal}
                  className="flex-1 bg-gray-300 text-gray-700 py-2 px-4 rounded-md text-sm font-medium hover:bg-gray-400 transition-colors cursor-pointer"
                >
                  Batal
                </button>
                <button
                  onClick={confirmLogout}
                  className="flex-1 bg-red-600 text-white py-2 px-4 rounded-md text-sm font-medium hover:bg-red-700 transition-colors cursor-pointer"
                >
                  Logout
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
