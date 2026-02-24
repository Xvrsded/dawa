"use client";

import React, { useEffect, useState } from "react";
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
    showUserDetail,
    setShowUserDetail,
    isDarkMode,
    setIsDarkMode,
  } = useCashierState();

  // State untuk fullscreen, dan PWA detection (state lokal)
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isPWA, setIsPWA] = useState(false);
  const [showProfileDropdown, setShowProfileDropdown] = useState(false);
  const profileDropdownRef = React.useRef<HTMLDivElement>(null);

  // State untuk outlet info
  const [outletInfo, setOutletInfo] = useState<any>(null);
  const [isLoadingOutlet, setIsLoadingOutlet] = useState(false);

  // Helper functions untuk inisial dan warna (sama seperti di SidebarUser)
  const getInitial = (name: string): string => {
    const parts = name.trim().split(/\s+/).filter(Boolean);
    return parts.length > 0 ? parts[0].charAt(0).toUpperCase() : "?";
  };

  const stringToColor = (str: string): string => {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      hash = str.charCodeAt(i) + ((hash << 5) - hash);
    }
    const h = Math.abs(hash) % 360;
    const s = 65;
    const l = 48;
    return `hsl(${h} ${s}% ${l}%)`;
  };

  // Get user initial and color
  const fullName = (user?.full_name as string) || user?.username || "";
  const initial = getInitial(fullName || "?");
  const avatarBg = stringToColor(fullName || initial);

  // Fetch outlet info when profile detail is shown
  useEffect(() => {
    const fetchOutletInfo = async () => {
      if (!showUserDetail || outletInfo || isLoadingOutlet) return;

      try {
        setIsLoadingOutlet(true);
        const response = await fetch("/api/outlet/current", {
          cache: "no-store",
        });
        if (!response.ok) {
          throw new Error("Gagal memuat data outlet");
        }
        const data = await response.json();
        const outletData = data?.data ?? data?.outlet ?? data ?? null;
        setOutletInfo(outletData);
      } catch (error) {
        console.error("Error fetching outlet:", error);
      } finally {
        setIsLoadingOutlet(false);
      }
    };

    fetchOutletInfo();
  }, [showUserDetail, outletInfo, isLoadingOutlet]);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (profileDropdownRef.current && !profileDropdownRef.current.contains(event.target as Node)) {
        setShowProfileDropdown(false);
      }
    };

    if (showProfileDropdown) {
      document.addEventListener('mousedown', handleClickOutside);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showProfileDropdown]);

  // Deteksi apakah aplikasi berjalan dalam mode PWA
  useEffect(() => {
    const checkPWA = () => {
      // Check if running as PWA (standalone mode)
      const isStandalone = window.matchMedia('(display-mode: standalone)').matches;
      const isIOSStandalone = (window.navigator as any).standalone === true;
      setIsPWA(isStandalone || isIOSStandalone);
    };

    checkPWA();
  }, []);

  // Monitor fullscreen changes
  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
    };
  }, []);

  // Handler untuk toggle dark mode
  const handleToggleDarkMode = () => {
    setIsDarkMode(!isDarkMode);
  };

  // Handler untuk refresh halaman
  const handleRefresh = () => {
    window.location.reload();
  };

  // Handler untuk toggle fullscreen
  const handleToggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        // Enter fullscreen
        await document.documentElement.requestFullscreen();
      } else {
        // Exit fullscreen
        await document.exitFullscreen();
      }
    } catch (error) {
      console.error('Error toggling fullscreen:', error);
    }
  };

  // Handler untuk navigasi ke settings
  const handleGoToSettings = () => {
    router.push('/cashier/pengaturan');
  };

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
      <div className={`fixed top-0 bg-[#1283e3] text-white shadow-lg z-[300] transition-all duration-300 ease-smooth ${sidebarOpen ? 'left-60 lg:left-72' : 'sm:left-16 left-0'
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
                  className={`text-sm sm:text-base font-semibold ${sidebarOpen ? "hidden lg:block" : "hidden md:block"
                    } translate-y-0.5`}
                >
                  {getBreadcrumb()}
                </button>
              )}
            </div>

            {/* Right Side */}
            <div className="flex items-center gap-2">
              <PinSignal showLatency={true} />

              {/* Divider */}
              <div className="hidden md:block h-6 w-px bg-white/30"></div>

              {/* Dark/Light Mode Toggle */}
              <button
                onClick={handleToggleDarkMode}
                className="hidden md:flex p-2 hover:bg-white/10 rounded-lg transition-colors cursor-pointer -mr-1"
                title={isDarkMode ? "Switch to Light Mode" : "Switch to Dark Mode"}
              >
                {isDarkMode ? (
                  // Sun icon for light mode
                  <svg
                    className="w-5 h-5"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                    strokeWidth={2}
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z"
                    />
                  </svg>
                ) : (
                  // Moon icon for dark mode
                  <svg
                    className="w-5 h-5"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                    strokeWidth={2}
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z"
                    />
                  </svg>
                )}
              </button>

              {/* Refresh Button */}
              <button
                onClick={handleRefresh}
                className="hidden md:flex p-2 hover:bg-white/10 rounded-lg transition-colors cursor-pointer -mx-1"
                title="Refresh Page"
              >
                <svg
                  className="w-5 h-5"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                  strokeWidth={2}
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 8.25 0 0113.803-3.7l3.181 3.182m0-4.991v4.99"
                  />
                </svg>
              </button>

              {/* Fullscreen Toggle - Only show in browser mode (not PWA) */}
              {!isPWA && (
                <button
                  onClick={handleToggleFullscreen}
                  className="hidden md:flex p-2 hover:bg-white/10 rounded-lg transition-colors cursor-pointer -mx-1"
                  title={isFullscreen ? "Exit Fullscreen" : "Enter Fullscreen"}
                >
                  {isFullscreen ? (
                    // Exit fullscreen icon
                    <svg
                      className="w-5 h-5"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                      strokeWidth={2}
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M9 9V4.5M9 9H4.5M9 9L3.75 3.75M15 9h4.5M15 9V4.5M15 9l5.25-5.25M9 15v4.5M9 15H4.5M9 15l-5.25 5.25M15 15h4.5M15 15v4.5m0-4.5l5.25 5.25"
                      />
                    </svg>
                  ) : (
                    // Enter fullscreen icon
                    <svg
                      className="w-5 h-5"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                      strokeWidth={2}
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M3.75 3.75v4.5m0-4.5h4.5m-4.5 0L9 9M3.75 20.25v-4.5m0 4.5h4.5m-4.5 0L9 15M20.25 3.75h-4.5m4.5 0v4.5m0-4.5L15 9m5.25 11.25h-4.5m4.5 0v-4.5m0 4.5L15 15"
                      />
                    </svg>
                  )}
                </button>
              )}

              {/* Settings Button */}
              <button
                onClick={handleGoToSettings}
                className="hidden md:flex p-2 hover:bg-white/10 rounded-lg transition-colors cursor-pointer -ml-1"
                title="Settings"
              >
                <svg
                  className="w-5 h-5"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                  strokeWidth={2}
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"
                  />
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                  />
                </svg>
              </button>

              {/* Divider */}
              <div className="hidden md:block h-6 w-px bg-white/30"></div>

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
              {/* Profile Dropdown - Desktop */}
              <div className="hidden md:block relative" ref={profileDropdownRef}>
                <button
                  onClick={() => setShowProfileDropdown(!showProfileDropdown)}
                  className="flex items-center gap-2 p-1 pr-2 hover:bg-white/10 rounded-full transition-colors cursor-pointer"
                >
                  {/* Avatar Circle with Initial */}
                  <div
                    className="w-8 h-8 rounded-full flex items-center justify-center border-2 border-white/30"
                    style={{ backgroundColor: avatarBg }}
                  >
                    <span className="text-white font-bold text-sm">
                      {initial}
                    </span>
                  </div>
                  {/* Chevron Down */}
                  <svg
                    className={`w-4 h-4 text-white transition-transform duration-200 ${showProfileDropdown ? 'rotate-180' : ''
                      }`}
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                    strokeWidth={2}
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M19 9l-7 7-7-7"
                    />
                  </svg>
                </button>

                {/* Dropdown Menu */}
                {showProfileDropdown && (
                  <div className={`absolute right-0 top-full mt-2 w-56 rounded-lg shadow-lg border py-2 z-[210] animate-in fade-in slide-in-from-top-2 duration-200 ${isDarkMode
                      ? "bg-[#1e293b] border-[#334155]"
                      : "bg-white border-gray-200"
                    }`}>
                    {/* Profile Option */}
                    <button
                      onClick={() => {
                        setShowUserDetail(true);
                      }}
                      className={`w-full flex items-center gap-3 px-4 py-3 transition-colors text-left ${isDarkMode ? "hover:bg-[#263548]" : "hover:bg-gray-50"
                        }`}
                    >
                      <svg
                        className={`w-5 h-5 ${isDarkMode ? "text-slate-400" : "text-gray-600"}`}
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                        strokeWidth={2}
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
                        />
                      </svg>
                      <span className={`font-medium ${isDarkMode ? "text-slate-200" : "text-gray-700"}`}>Profile</span>
                    </button>

                    {/* Divider */}
                    <div className={`h-px my-1 ${isDarkMode ? "bg-[#334155]" : "bg-gray-200"}`}></div>

                    {/* Logout Option */}
                    <button
                      onClick={() => {
                        setShowProfileDropdown(false);
                        handleLogout();
                      }}
                      className={`w-full flex items-center gap-3 px-4 py-3 transition-colors text-left ${isDarkMode ? "hover:bg-red-950/40" : "hover:bg-red-50"
                        }`}
                    >
                      <svg
                        className="w-5 h-5 text-red-500"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                        strokeWidth={2.5}
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          d="M5.636 5.636a9 9 0 1012.728 0M12 3v9"
                        />
                      </svg>
                      <span className="text-red-500 font-medium">Logout</span>
                    </button>
                  </div>
                )}

                {/* Profile Detail Panel - Shows when showUserDetail is true */}
                {showUserDetail && (
                  <div
                    className="fixed inset-0 bg-black/50 z-[210] flex items-start justify-end pt-16 pr-4"
                    onClick={() => setShowUserDetail(false)}
                  >
                    <div
                      className={`rounded-lg shadow-2xl w-full max-w-sm animate-in slide-in-from-right-5 duration-300 max-h-[calc(100vh-80px)] flex flex-col ${isDarkMode ? "bg-[#1e293b]" : "bg-white"
                        }`}
                      onClick={(e) => e.stopPropagation()}
                    >
                      {/* Header with gradient background */}
                      <div className="bg-gradient-to-br from-[#1283e3] to-[#0f6bb8] p-3 rounded-t-lg relative overflow-hidden flex-shrink-0">
                        {/* Background Pattern */}
                        <div className="absolute inset-0 overflow-hidden pointer-events-none">
                          <div className="absolute -top-16 -right-20 w-40 h-40 rounded-full bg-white/15 blur-3xl"></div>
                          <div className="absolute -bottom-20 -left-16 w-36 h-36 rounded-full bg-white/10 blur-3xl"></div>
                        </div>

                        {/* Close Button */}
                        <button
                          onClick={() => setShowUserDetail(false)}
                          className="absolute top-2 right-2 p-1 hover:bg-white/10 rounded-lg transition-colors z-10"
                        >
                          <svg
                            className="w-4 h-4 text-white"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                            strokeWidth={2}
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              d="M6 18L18 6M6 6l12 12"
                            />
                          </svg>
                        </button>

                        {/* User Info - Horizontal Layout */}
                        <div className="relative z-10 flex items-center gap-3">
                          <div
                            className="w-14 h-14 rounded-full flex items-center justify-center border-3 border-white/30 flex-shrink-0"
                            style={{ backgroundColor: avatarBg }}
                          >
                            <span className="text-white font-bold text-xl">
                              {initial}
                            </span>
                          </div>
                          <div className="flex-1 min-w-0">
                            <h2 className="text-white text-base font-bold truncate">
                              {fullName || user?.username || "-"}
                            </h2>
                            <p className="text-white/90 text-xs">
                              Penjaga Outlet
                            </p>
                          </div>
                        </div>
                      </div>

                      {/* Content - Scrollable */}
                      <div className="p-3 overflow-y-auto flex-1">
                        {/* PROFIL Section */}
                        <div className="mb-3">
                          <h3 className={`text-[10px] font-semibold uppercase mb-1.5 ${isDarkMode ? "text-slate-500" : "text-gray-400"
                            }`}>
                            PROFIL
                          </h3>
                          <div className="space-y-1">
                            <div className="text-xs">
                              <span className={`font-semibold ${isDarkMode ? "text-slate-200" : "text-gray-900"
                                }`}>Nama: </span>
                              <span className={isDarkMode ? "text-slate-400" : "text-gray-700"}>{fullName || "-"}</span>
                            </div>
                            <div className="text-xs">
                              <span className={`font-semibold ${isDarkMode ? "text-slate-200" : "text-gray-900"
                                }`}>Username: </span>
                              <span className={isDarkMode ? "text-slate-400" : "text-gray-700"}>@{user?.username || "-"}</span>
                            </div>
                          </div>
                        </div>

                        {/* ROLE Section */}
                        <div className="mb-3">
                          <h3 className={`text-[10px] font-semibold uppercase mb-1.5 ${isDarkMode ? "text-slate-500" : "text-gray-400"
                            }`}>
                            ROLE
                          </h3>
                          <div className="text-xs">
                            <span className={`font-semibold ${isDarkMode ? "text-slate-200" : "text-gray-900"
                              }`}>Role: </span>
                            <span className={isDarkMode ? "text-slate-400" : "text-gray-700"}>{user?.role || "penjaga outlet"}</span>
                          </div>
                        </div>

                        {/* KONTAK Section */}
                        <div className="mb-3">
                          <h3 className={`text-[10px] font-semibold uppercase mb-1.5 ${isDarkMode ? "text-slate-500" : "text-gray-400"
                            }`}>
                            KONTAK
                          </h3>
                          <div className="space-y-1">
                            <div className="text-xs">
                              <span className={`font-semibold ${isDarkMode ? "text-slate-200" : "text-gray-900"
                                }`}>Whatsapp: </span>
                              <span className={isDarkMode ? "text-slate-400" : "text-gray-700"}>{user?.phone || "-"}</span>
                            </div>
                            <div className="text-xs">
                              <span className={`font-semibold ${isDarkMode ? "text-slate-200" : "text-gray-900"
                                }`}>Email: </span>
                              <span className={isDarkMode ? "text-slate-400" : "text-gray-700"}>{user?.email || "-"}</span>
                            </div>
                          </div>
                        </div>

                        {/* OUTLET Section */}
                        <div>
                          <h3 className={`text-[10px] font-semibold uppercase mb-1.5 ${isDarkMode ? "text-slate-500" : "text-gray-400"
                            }`}>
                            OUTLET
                          </h3>
                          {isLoadingOutlet ? (
                            <p className={`text-xs ${isDarkMode ? "text-slate-500" : "text-gray-500"}`}>Memuat data outlet...</p>
                          ) : outletInfo ? (
                            <div className="space-y-1">
                              <div className="text-xs">
                                <span className={`font-semibold ${isDarkMode ? "text-slate-200" : "text-gray-900"
                                  }`}>Nama: </span>
                                <span className={isDarkMode ? "text-slate-400" : "text-gray-700"}>{outletInfo?.name || "-"}</span>
                              </div>
                              {outletInfo?.code && (
                                <div className="text-xs">
                                  <span className={`font-semibold ${isDarkMode ? "text-slate-200" : "text-gray-900"
                                    }`}>Kode: </span>
                                  <span className={isDarkMode ? "text-slate-400" : "text-gray-700"}>{outletInfo.code}</span>
                                </div>
                              )}
                              {outletInfo?.address && (
                                <div className="text-xs">
                                  <span className={`font-semibold ${isDarkMode ? "text-slate-200" : "text-gray-900"
                                    }`}>Alamat: </span>
                                  <span className={isDarkMode ? "text-slate-400" : "text-gray-700"}>{outletInfo.address}</span>
                                </div>
                              )}
                              {outletInfo?.phone && (
                                <div className="text-xs">
                                  <span className={`font-semibold ${isDarkMode ? "text-slate-200" : "text-gray-900"
                                    }`}>Whatsapp: </span>
                                  <span className={isDarkMode ? "text-slate-400" : "text-gray-700"}>{outletInfo.phone}</span>
                                </div>
                              )}
                            </div>
                          ) : (
                            <p className={`text-xs ${isDarkMode ? "text-slate-500" : "text-gray-500"}`}>Data outlet tidak tersedia.</p>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Logout: icon on xs (below md) - Keep for mobile */}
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
            className={`rounded-lg p-6 max-w-sm w-full mx-4 transform transition-all duration-300 ${isLogoutClosing
                ? "scale-95 opacity-0"
                : isLogoutOpening
                  ? "scale-95 opacity-0"
                  : "scale-100 opacity-100"
              } ${isDarkMode ? "bg-[#1e293b]" : "bg-white"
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
              <h3 className={`text-lg font-medium mb-2 ${isDarkMode ? "text-slate-100" : "text-gray-900"
                }`}>
                Konfirmasi Logout
              </h3>
              <p className={`text-sm mb-6 ${isDarkMode ? "text-slate-400" : "text-gray-500"
                }`}>
                Apakah Anda yakin ingin keluar dari sistem?
              </p>
              <div className="flex space-x-3">
                <button
                  onClick={closeLogoutModal}
                  className={`flex-1 py-2 px-4 rounded-md text-sm font-medium transition-colors cursor-pointer ${isDarkMode
                      ? "bg-slate-700 text-slate-200 hover:bg-slate-600"
                      : "bg-gray-300 text-gray-700 hover:bg-gray-400"
                    }`}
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
