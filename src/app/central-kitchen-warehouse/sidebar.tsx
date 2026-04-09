"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { useCashierState } from "./StateContext";
import SidebarUser from "./SidebarUser";
import ResetFitur from "../ResetFitur/ResetFitur";
import { createPortal } from "react-dom";
import { useAuth } from "../contexts/AuthContext";
import {
  CheckCircleIcon,
  LockIcon,
  EyeIcon,
  EyeSlashIcon,
  AlertTriangleIcon
} from "../components/Icons";

type MenuItem = { name: string; icon: React.ReactNode };

export default function CashierSidebar() {
  const { user, reloadUser } = useAuth();
  const {
    sidebarOpen,
    setSidebarOpen,
    activeMenu,
    setActiveMenu,
    inventoryOpen,
    setInventoryOpen,
    laporanOpen,
    setLaporanOpen,
    besarOpen,
    setBesarOpen,
    riwayatOpen,
    setRiwayatOpen,
    dataMasterOpen,
    setDataMasterOpen,
    setLaporanSub,
    setCurrentSection,
    setDisplayedSection,
    stockOpnameWarnings,
    fromWhatsAppAck,
    peringatanAck,
    setIsPageLoading,
    setShowLogoutConfirm,
    setIsLogoutOpening,
    hasNotSentPoWarning,
    hasUnreceivedPoWarning,
    hasPartialReceivedPoWarning,
  } = useCashierState();

  // Local dropdown state untuk menu Forecast
  const [forecastOpen, setForecastOpen] = useState(false);

  // Password Change State
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordSubmitting, setPasswordSubmitting] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);
  const [showPasswords, setShowPasswords] = useState(false);

  const [isMounted, setIsMounted] = useState(false);
  useEffect(() => {
    setIsMounted(true);
  }, []);

  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // Dropdown lokal untuk menu Laporan & Pembukuan
  const [laporanPembukuanOpen, setLaporanPembukuanOpen] = useState(false);

  // Update active menu and section based on current route
  useEffect(() => {
    if (pathname) {
      if (
        pathname.includes("/forecast/forecasting-outlet") ||
        pathname.includes("/forecast/forecasting-warehouse")
      ) {
        setActiveMenu("Forecast");
        setForecastOpen(true);
        setDisplayedSection("Forecast");
        setCurrentSection("Forecast");
      } else if (pathname.includes("/transaksi-outlet")) {
        setForecastOpen(false);
        setActiveMenu("Riwayat Transaksi");
        setRiwayatOpen(true);
        setDisplayedSection("Riwayat Transaksi");
        setCurrentSection("Riwayat Transaksi");
      } else if (pathname.includes("/transaksi")) {
        // Halaman Transaksi utama
        setForecastOpen(false);
        setActiveMenu("Transaksi");
        setDisplayedSection("Transaksi");
        setCurrentSection("Transaksi");
      } else if (
        pathname.includes("/stok-masuk") ||
        //pathname.includes("/transfer-stok") ||
        pathname.includes("/inventory")
      ) {
        // Stok Masuk & halaman inventori lain dianggap bagian dari Inventori
        setActiveMenu("Inventori");
        setDisplayedSection("Inventori");
        setCurrentSection("Inventori");
      } else if (pathname.includes("/monitoring-outlet")) {
        // Semua halaman di bawah monitoring-outlet (termasuk master-barang-outlet baru)
        // dianggap bagian dari menu "Monitoring Outlet" di sidebar.
        setActiveMenu("Monitoring Outlet");
      } else if (
        pathname.includes("/master-barang") ||
        pathname.includes("/master-supplier") ||
        pathname.includes("/master-surat-jalan") ||
        pathname.includes("/data-master/")
      ) {
        // Semua halaman master (supplier, barang, surat jalan, dll) dianggap bagian dari Data Master
        setActiveMenu("Data Master");
        setDataMasterOpen(true);
        setDisplayedSection("Data Master");
        setCurrentSection("Data Master");
      } else if (pathname.includes("/info-bantuan")) {
        setActiveMenu("Info & Bantuan");
      }
      else if (pathname.includes("/central-kitchen-warehouse/laporan")) {
        setActiveMenu("Laporan & Pembukuan");
        setLaporanPembukuanOpen(true);
        setDisplayedSection("Laporan & Pembukuan");
        setCurrentSection("Laporan & Pembukuan");
      }
      // else if (pathname.includes("/ganti-operator"))
      //   setActiveMenu("Ganti Operator");
    }
  }, [pathname, searchParams]);

  // Load sidebar state on mount
  useEffect(() => {
    const savedSidebarOpen = localStorage.getItem("sidebarOpen");
    if (savedSidebarOpen !== null) {
      setSidebarOpen(JSON.parse(savedSidebarOpen));
    }
  }, []);

  // Save sidebar state when it changes
  useEffect(() => {
    localStorage.setItem("sidebarOpen", JSON.stringify(sidebarOpen));
  }, [sidebarOpen]);

  // State for database dates
  const [tanggalOptions, setTanggalOptions] = useState<string[]>([]);
  // Dropdown lokal untuk menu Monitoring Outlet (tanpa halaman)
  const [monitoringOutletOpen, setMonitoringOutletOpen] = useState(false);

  // Fetch dates from database
  useEffect(() => {
    const fetchTanggal = async () => {
      try {
        const res = await fetch("/api/stock-opname-date?so_category=bahan_baku");
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = await res.json();
        const arr = Array.isArray(json?.data)
          ? json.data.map((item: any) => item.date)
          : [];
        setTanggalOptions(arr);
      } catch (err) {
        console.error("Gagal memuat tanggal opname:", err);
        setTanggalOptions([]);
      }
    };
    fetchTanggal();
  }, []);

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (passwordSubmitting) return;

    if (!newPassword || newPassword.length < 4) {
      setPasswordError("Password baru minimal 4 karakter");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError("Konfirmasi password tidak cocok");
      return;
    }

    setPasswordSubmitting(true);
    setPasswordError(null);

    try {
      const res = await fetch("/api/user/password", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ newPassword }),
      });

      const data = await res.json().catch(() => ({}));

      if (res.ok) {
        setPasswordSuccess("Password berhasil diubah");
        setNewPassword("");
        setConfirmPassword("");
        await reloadUser();
      } else {
        setPasswordError(data.error || "Gagal mengubah password");
      }
    } catch (err) {
      setPasswordError("Terjadi kesalahan sistem");
    } finally {
      setPasswordSubmitting(false);
    }
  };

  // Helper function to check if warning is acknowledged for current date
  const isAcknowledgedForCurrentDate = (type: "bahan" | "alat" | "besar") => {
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth() + 1;

    if (type === "besar") {
      const lastDay = new Date(year, month, 0).getDate();
      const dateKey = `${year}-${month}-${lastDay}`;
      return peringatanAck[type] && peringatanAck[type][dateKey];
    } else {
      // Use database dates if available, fallback to hardcoded dates
      const scheduleDates =
        tanggalOptions.length > 0
          ? tanggalOptions
            .map((date) => parseInt(date.split("-")[2]))
            .sort((a, b) => a - b)
          : [5, 11, 17, 23];

      const day = now.getDate();
      const hour = now.getHours();

      // Find the current active schedule date
      for (let i = scheduleDates.length - 1; i >= 0; i--) {
        const scheduleDate = scheduleDates[i];
        if (day > scheduleDate || (day === scheduleDate && hour >= 18)) {
          const dateKey = `${year}-${month}-${scheduleDate}`;
          return peringatanAck[type] && peringatanAck[type][dateKey];
        }
      }
      return false;
    }
  };

  // Variabel Menu Warehouse (diambil dari page.tsx)
  const menuItems: MenuItem[] = [
        {
          name: "Kas Masuk-Keluar",
          icon: (
            <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#000000" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round"><path d="M12 8v8m0 0l-3-3m3 3l3-3" /><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M16 3v2" /><path d="M8 3v2" /></svg>
          ),
          children: [
            { name: "Form Kas Masuk", icon: "➕", route: "/central-kitchen-warehouse/form-kas-masuk" },
            { name: "Form Kas Keluar", icon: "➖", route: "/central-kitchen-warehouse/form-kas-keluar" },
            { name: "Form Setoran", icon: "💰", route: "/central-kitchen-warehouse/form-setoran" },
          ],
        },
    {
      name: "Forecast",
      icon: (
        <svg
          aria-hidden="true"
          xmlns="http://www.w3.org/2000/svg"
          width="32"
          height="32"
          viewBox="0 0 24 24"
          fill="none"
          stroke="#000000"
          strokeWidth="1"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M4 19h16" />
          <path d="M4 13l4 -4l4 4l4 -6l4 4" />
          <path d="M4 7h3m13 0h-3" />
        </svg>
      ),
    },
    {
      name: "Transaksi",
      icon: (<svg aria-hidden="true"
        xmlns="http://www.w3.org/2000/svg"
        width="32"
        height="32"
        viewBox="0 0 24 24"
        fill="none"
        stroke="#000000"
        strokeWidth="1"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M7 9m0 2a2 2 0 0 1 2 -2h10a2 2 0 0 1 2 2v6a2 2 0 0 1 -2 2h-10a2 2 0 0 1 -2 -2z" />
        <path d="M14 14m-2 0a2 2 0 1 0 4 0a2 2 0 1 0 -4 0" />
        <path d="M17 9v-2a2 2 0 0 0 -2 -2h-10a2 2 0 0 0 -2 2v6a2 2 0 0 0 2 2h2" />
      </svg>),
    },
    {
      name: "Riwayat Transaksi",
      icon: (<svg aria-hidden="true"
        xmlns="http://www.w3.org/2000/svg"
        width="32"
        height="32"
        viewBox="0 0 24 24"
        fill="none"
        stroke="#000000"
        strokeWidth="1"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M3 19a9 9 0 0 1 9 0a9 9 0 0 1 9 0" />
        <path d="M3 6a9 9 0 0 1 9 0a9 9 0 0 1 9 0" />
        <path d="M3 6l0 13" />
        <path d="M12 6l0 13" />
        <path d="M21 6l0 13" />
      </svg>
      ),
    },
    {
      name: "Data Master",
      icon: (
        <svg
          aria-hidden="true"
          xmlns="http://www.w3.org/2000/svg"
          width="32"
          height="32"
          viewBox="0 0 24 24"
          fill="none"
          stroke="#000000"
          strokeWidth="1"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M4 4h16v6H4z" />
          <path d="M4 14h16v6H4z" />
          <path d="M4 10h16" />
        </svg>
      ),
    },
    {
      name: "Inventori",
      icon: (<svg aria-hidden="true"
        xmlns="http://www.w3.org/2000/svg"
        width="32"
        height="32"
        viewBox="0 0 24 24"
        fill="none"
        stroke="#000000"
        strokeWidth="1"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M7 16.5l-5 -3l5 -3l5 3v5.5l-5 3" />
        <path d="M2 13.5v5.5l5 3" />
        <path d="M7 16.545l5 -3.03" />
        <path d="M17 16.5l-5 -3l5 -3l5 3v5.5l-5 3z" />
        <path d="M12 19l5 3" />
        <path d="M17 16.5l5 -3" />
        <path d="M12 13.5v-5.5l-5 -3l5 -3l5 3v5.5" />
        <path d="M7 5.03v5.455" />
        <path d="M12 8l5 -3" />
      </svg>
      ),
    },
    {
      name: "Monitoring Outlet",
      icon: (<svg aria-hidden="true"
        xmlns="http://www.w3.org/2000/svg"
        width="32"
        height="32"
        viewBox="0 0 24 24"
        fill="none"
        stroke="#000000"
        strokeWidth="1"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M3 21l18 0" />
        <path d="M3 7v1a3 3 0 0 0 6 0v-1m0 1a3 3 0 0 0 6 0v-1m0 1a3 3 0 0 0 6 0v-1h-18l2 -4h14l2 4" />
        <path d="M5 21l0 -10.15" />
        <path d="M19 21l0 -10.15" />
        <path d="M9 21v-4a2 2 0 0 1 2 -2h2a2 2 0 0 1 2 2v4" />
      </svg>
      ),
    },
    {
      name: "Laporan & Pembukuan",
      icon: (
        <svg
          aria-hidden="true"
          xmlns="http://www.w3.org/2000/svg"
          width="32"
          height="32"
          viewBox="0 0 24 24"
          fill="none"
          stroke="#000000"
          strokeWidth="1"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M9 3h10a2 2 0 0 1 2 2v14a2 2 0 0 1 -2 2h-10a2 2 0 0 1 -2 -2v-14a2 2 0 0 1 2 -2z" />
          <path d="M9 7h10" />
          <path d="M9 11h10" />
          <path d="M9 15h6" />
          <path d="M5 3h-1a2 2 0 0 0 -2 2v14a2 2 0 0 0 2 2h1" />
        </svg>
      ),
    },
    {
      name: "Info & Bantuan",
      icon: "❓",
    },
    // {
    // name: "Ganti Operator",
    // icon: "👤",
    // },
    {
      name: "Ubah Password",
      icon: <LockIcon className="w-6 h-6" />,
    },
    {
      name: "Recycle Bin",
      icon: (
        <svg
          aria-hidden="true"
          xmlns="http://www.w3.org/2000/svg"
          width="32"
          height="32"
          viewBox="0 0 24 24"
          fill="none"
          stroke="#000000"
          strokeWidth="1"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M4 7l16 0" />
          <path d="M10 11l0 6" />
          <path d="M14 11l0 6" />
          <path d="M5 7l1 12a2 2 0 0 0 2 2h8a2 2 0 0 0 2 -2l1 -12" />
          <path d="M9 7v-3a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v3" />
        </svg>
      ),
    },
  ];

  const riwayatTransaksiSubmenuItems: MenuItem[] = [
    {
      name: "Transaksi ke Outlet",
      icon: (
        <svg
          aria-hidden="true"
          xmlns="http://www.w3.org/2000/svg"
          width="22"
          height="22"
          viewBox="0 0 24 24"
          fill="none"
          stroke="#000000"
          strokeWidth="1"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M20 7h-9" />
          <path d="M14 17H5" />
          <path d="M20 17h-2" />
          <path d="M5 7h2" />
          <path d="M8 7v10" />
          <path d="M16 7v10" />
        </svg>
      ),
    },
    {
      name: "Transaksi ke Umum",
      icon: (
        <svg
          aria-hidden="true"
          xmlns="http://www.w3.org/2000/svg"
          width="22"
          height="22"
          viewBox="0 0 24 24"
          fill="none"
          stroke="#000000"
          strokeWidth="1"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
          <path d="M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z" />
        </svg>
      ),
    },
  ];

  const forecastSubmenuItems: MenuItem[] = [
    {
      name: "Forecasting Warehouse",
      icon: (
        <svg
          aria-hidden="true"
          xmlns="http://www.w3.org/2000/svg"
          width="28"
          height="28"
          viewBox="0 0 24 24"
          fill="none"
          stroke="#000000"
          strokeWidth="1"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M3 3h18v4H3z" />
          <path d="M5 7v14h14V7" />
          <path d="M9 12h2v5H9z" />
          <path d="M13 10h2v7h-2z" />
        </svg>
      ),
    },
    {
      name: "Forecasting Outlet",
      icon: (
        <svg
          aria-hidden="true"
          xmlns="http://www.w3.org/2000/svg"
          width="28"
          height="28"
          viewBox="0 0 24 24"
          fill="none"
          stroke="#000000"
          strokeWidth="1"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M3 4m0 1a1 1 0 0 1 1 -1h16a1 1 0 0 1 1 1v10a1 1 0 0 1 -1 1h-16a1 1 0 0 1 -1 -1z" />
          <path d="M7 20l10 0" />
          <path d="M9 16l0 4" />
          <path d="M15 16l0 4" />
          <path d="M8 12l3 -3l2 2l3 -3" />
        </svg>
      ),
    },
  ];

  const monitoringOutletSubmenuItems: MenuItem[] = [
    {
      name: "Master Barang Outlet",
      icon: (<svg aria-hidden="true"
        xmlns="http://www.w3.org/2000/svg"
        width="32"
        height="32"
        viewBox="0 0 24 24"
        fill="none"
        stroke="#000000"
        strokeWidth="1"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M4 5h16v14H4z" />
        <path d="M4 9h16" />
        <path d="M9 13h6" />
      </svg>
      ),
    },
  ];

  const onMenuClick = (menuName: string) => {
    try {
      // Reset semua dropdown saat pindah halaman
      setInventoryOpen(false);
      setLaporanOpen(false);
      setBesarOpen(false);
      setRiwayatOpen(false);
      setDataMasterOpen(false);
      setMonitoringOutletOpen(false);
      setLaporanPembukuanOpen(false);

      // Update state and navigate immediately (RouteChangeMonitor handles overlay)
      setActiveMenu(menuName);
      setDisplayedSection(menuName);
      setCurrentSection(menuName);
      if (typeof window !== "undefined") {
        localStorage.setItem("currentSection", menuName);
        localStorage.setItem("activeMenu", menuName);
        localStorage.setItem("displayedSection", menuName);
      }
      let target = "/central-kitchen-warehouse";
      if (menuName === "Forecasting Outlet")
        target = "/central-kitchen-warehouse/forecast/forecasting-outlet";
      else if (menuName === "Forecasting Warehouse")
        target = "/central-kitchen-warehouse/forecast/forecasting-warehouse";
      else if (menuName === "Transaksi")
        target = "/central-kitchen-warehouse/transaksi";
      else if (menuName === "Transaksi ke Outlet")
        target = "/central-kitchen-warehouse/transaksi-outlet";
      else if (menuName === "Transaksi ke Umum")
        target = "/central-kitchen-warehouse/transaksi-outlet?buyer_type=GENERAL";
      else if (menuName === "Monitoring Outlet")
        target = "/central-kitchen-warehouse/monitoring-outlet";
      else if (menuName === "Inventori")
        target = "/central-kitchen-warehouse/inventory";
      else if (menuName === "Info & Bantuan")
        target = "/central-kitchen-warehouse/info-bantuan";
      else if (menuName === "Recycle Bin")
        target = "/central-kitchen-warehouse/recycle-bin";
      else if (menuName === "Ubah Password") {
        target = "/central-kitchen-warehouse/ubah-password";
      }
      else if (menuName !== "Master Barang") target = `/central-kitchen-warehouse?section=${encodeURIComponent(menuName)}`;
      router.push(target);
    } catch { }
  };
  return (
    <div
      className={`${sidebarOpen ? "w-80" : "w-16"
        } shrink-0 bg-white shadow-lg h-screen overflow-hidden sticky top-0 transition-[width] duration-400 ease-out`}
    >
      <div
        className={`h-full flex flex-col ${sidebarOpen ? "cursor-grab sm:cursor-default" : ""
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
            {menuItems.map((item) => (
              <div key={item.name} className="relative">
                <button
                  onClick={() => {
                    if (item.name === "Forecast") {
                      // Toggle dropdown Forecast dan tutup dropdown lain
                      setActiveMenu("Forecast");
                      const willOpen = !forecastOpen;
                      if (willOpen) {
                        setInventoryOpen(false);
                        setRiwayatOpen(false);
                        setMonitoringOutletOpen(false);
                        setDataMasterOpen(false);
                        setLaporanPembukuanOpen(false);
                      }
                      setForecastOpen(willOpen);
                    } else if (item.name === "Riwayat Transaksi") {
                      setActiveMenu("Riwayat Transaksi");
                      const willOpen = !riwayatOpen;
                      if (willOpen) {
                        setForecastOpen(false);
                        setInventoryOpen(false);
                        setMonitoringOutletOpen(false);
                        setDataMasterOpen(false);
                        setLaporanPembukuanOpen(false);
                      }
                      setRiwayatOpen(willOpen);
                    } else if (item.name === "Inventori") {
                      setActiveMenu("Inventori");
                      const willOpen = !inventoryOpen;
                      if (willOpen) {
                        // Tutup dropdown lain saat Inventori dibuka
                        setForecastOpen(false);
                        setRiwayatOpen(false);
                        setDataMasterOpen(false);
                        setMonitoringOutletOpen(false);
                        setLaporanPembukuanOpen(false);
                      }
                      // Saat membuka Inventori, pastikan dropdown Monitoring Outlet tertutup
                      setMonitoringOutletOpen(false);
                      setInventoryOpen(willOpen);
                    } else if (item.name === "Monitoring Outlet") {
                      setActiveMenu("Monitoring Outlet");
                      const willOpen = !monitoringOutletOpen;
                      // Saat membuka Monitoring Outlet, pastikan dropdown lain tertutup
                      setForecastOpen(false);
                      setInventoryOpen(false);
                      setRiwayatOpen(false);
                      setDataMasterOpen(false);
                      setLaporanPembukuanOpen(false);
                      setMonitoringOutletOpen(willOpen);
                    } else if (item.name === "Data Master") {
                      setActiveMenu("Data Master");
                      const willOpen = !dataMasterOpen;
                      // Tutup dropdown lain saat Data Master dibuka
                      setForecastOpen(false);
                      setInventoryOpen(false);
                      setRiwayatOpen(false);
                      setMonitoringOutletOpen(false);
                      setLaporanPembukuanOpen(false);
                      setDataMasterOpen(willOpen);
                    } else if (item.name === "Laporan & Pembukuan") {
                      setActiveMenu("Laporan & Pembukuan");
                      const willOpen = !laporanPembukuanOpen;
                      // Tutup dropdown lain saat Laporan dibuka
                      setForecastOpen(false);
                      setInventoryOpen(false);
                      setRiwayatOpen(false);
                      setMonitoringOutletOpen(false);
                      setDataMasterOpen(false);
                      setLaporanPembukuanOpen(willOpen);
                    } else {
                      onMenuClick(item.name);
                    }
                  }}
                  className={`w-full flex items-center justify-between ${sidebarOpen ? "space-x-3 px-3 lg:px-4" : "px-2 lg:px-3"
                    } py-2 lg:py-3 rounded-lg text-left transition-all duration-300 ease-smooth cursor-pointer ${activeMenu === item.name
                      ? "bg-blue-50 text-[#1283e3]"
                      : "text-gray-700 hover:bg-gray-50"
                    }`}
                  title={!sidebarOpen ? item.name : undefined}
                >
                  <div
                    className={`flex items-center ${sidebarOpen ? "space-x-3" : "justify-center w-full"
                      }`}
                  >
                    <div className="relative flex items-center justify-center w-6">
                      <span className={`text-gray-600`}>{item.icon}</span>
                      {/* Indikator peringatan untuk Inventori (tanpa animasi kelap-kelip) */}
                      {isMounted &&
                        item.name === "Inventori" &&
                        !inventoryOpen &&
                        Object.entries(stockOpnameWarnings).some(
                          ([k, v]) =>
                            v &&
                            !isAcknowledgedForCurrentDate(
                              k as "bahan" | "alat" | "besar"
                            ) &&
                            !fromWhatsAppAck[k as "bahan" | "alat" | "besar"]
                        ) && (
                          <span
                            className={`absolute -top-1 left-0.5 lg:-left-1 w-3 h-3 rounded-full z-[60]`}
                          ></span>
                        )}
                    </div>
                    <span
                      className={`font-semibold text-sm lg:text-base ${sidebarOpen ? "block" : "hidden"
                        } truncate`}
                    >
                      {item.name}
                    </span>
                  </div>
                  {item.name === "Forecast" && (
                    <svg
                      className={`w-4 h-4 transform transition-transform duration-300 cursor-pointer ${forecastOpen ? "rotate-180" : ""
                        } ${sidebarOpen ? "opacity-100" : "opacity-0"}`}
                      role="button"
                      tabIndex={0}
                      onClick={(e) => {
                        e.stopPropagation();
                        setActiveMenu("Forecast");
                        const willOpen = !forecastOpen;
                        setForecastOpen(willOpen);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          setActiveMenu("Forecast");
                          const willOpen = !forecastOpen;
                          setForecastOpen(willOpen);
                        }
                      }}
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M19 9l-7 7-7-7"
                      />
                    </svg>
                  )}
                  {item.name === "Riwayat Transaksi" && (
                    <svg
                      className={`w-4 h-4 transform transition-transform duration-300 cursor-pointer ${riwayatOpen ? "rotate-180" : ""
                        } ${sidebarOpen ? "opacity-100" : "opacity-0"}`}
                      role="button"
                      tabIndex={0}
                      onClick={(e) => {
                        e.stopPropagation();
                        setActiveMenu("Riwayat Transaksi");
                        const willOpen = !riwayatOpen;
                        setRiwayatOpen(willOpen);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          setActiveMenu("Riwayat Transaksi");
                          const willOpen = !riwayatOpen;
                          setRiwayatOpen(willOpen);
                        }
                      }}
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M19 9l-7 7-7-7"
                      />
                    </svg>
                  )}
                  {item.name === "Inventori" && (
                    <svg
                      className={`w-4 h-4 transform transition-transform duration-300 cursor-pointer ${inventoryOpen ? "rotate-180" : ""
                        } ${sidebarOpen ? "opacity-100" : "opacity-0"}`}
                      role="button"
                      tabIndex={0}
                      onClick={(e) => {
                        e.stopPropagation();
                        setActiveMenu("Inventori");
                        const willOpen = !inventoryOpen;
                        if (willOpen) setDataMasterOpen(false);
                        setInventoryOpen(willOpen);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          setActiveMenu("Inventori");
                          const willOpen = !inventoryOpen;
                          if (willOpen) {
                            // Tutup Data Master jika Inventory dibuka
                            setDataMasterOpen(false);
                          }
                          setInventoryOpen(willOpen);
                        }
                      }}
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M19 9l-7 7-7-7"
                      />
                    </svg>
                  )}
                  {item.name === "Data Master" && (
                    <svg
                      className={`w-4 h-4 transform transition-transform duration-300 cursor-pointer ${dataMasterOpen ? "rotate-180" : ""
                        } ${sidebarOpen ? "opacity-100" : "opacity-0"}`}
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                      onClick={(e) => {
                        e.stopPropagation();
                        setActiveMenu("Data Master");
                        const willOpen = !dataMasterOpen;
                        // Tutup dropdown lain saat Data Master dibuka
                        setInventoryOpen(false);
                        setMonitoringOutletOpen(false);
                        setDataMasterOpen(willOpen);
                      }}
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M19 9l-7 7-7-7"
                      />
                    </svg>
                  )}
                  {item.name === "Monitoring Outlet" && (
                    <svg
                      className={`w-4 h-4 transform transition-transform duration-300 cursor-pointer ${monitoringOutletOpen ? "rotate-180" : ""
                        } ${sidebarOpen ? "opacity-100" : "opacity-0"}`}
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M19 9l-7 7-7-7"
                      />
                    </svg>
                  )}
                  {item.name === "Laporan & Pembukuan" && (
                    <svg
                      className={`w-4 h-4 transform transition-transform duration-300 cursor-pointer ${laporanPembukuanOpen ? "rotate-180" : ""
                        } ${sidebarOpen ? "opacity-100" : "opacity-0"}`}
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M19 9l-7 7-7-7"
                      />
                    </svg>
                  )}
                  {/* Data Master dropdown removed for warehouse sidebar */}
                </button>

                {/* Ping PO warning di pojok kanan atas sidebar Inventori */}
                {isMounted && item.name === "Inventori" && !inventoryOpen && (
                  <div className="pointer-events-none absolute -top-0.5 right-1 flex gap-1">
                    {hasNotSentPoWarning && (
                      <span className="h-2.5 w-2.5 rounded-full bg-green-400 shadow-sm animate-pulse" />
                    )}
                    {hasUnreceivedPoWarning && (
                      <span className="h-2.5 w-2.5 rounded-full bg-red-500 shadow-sm animate-pulse" />
                    )}
                    {hasPartialReceivedPoWarning && (
                      <span className="h-2.5 w-2.5 rounded-full bg-yellow-400 shadow-sm animate-pulse" />
                    )}
                  </div>
                )}

                {item.name === "Forecast" && activeMenu === "Forecast" && (
                  <div
                    className={`$
                      sidebarOpen ? "pl-4 pr-2" : "pl-0 pr-0"
                    } mt-2 overflow-hidden transition-[max-height] duration-500 ease-in-out ${forecastOpen ? "max-h-40" : "max-h-0"
                      }`}
                  >
                    {forecastSubmenuItems.map((sub) => (
                      <button
                        key={sub.name}
                        type="button"
                        onClick={() => onMenuClick(sub.name)}
                        title={!sidebarOpen ? sub.name : undefined}
                        className={`
                          w-full flex items-center
                          ${sidebarOpen ? "justify-between pl-10 pr-4" : "justify-center"}
                          py-2 rounded-md
                          text-gray-700
                          hover:bg-gray-100
                          active:bg-gray-200
                          transition-colors duration-200
                        `}
                      >
                        <div className="flex items-center gap-3">
                          <span className="text-gray-500 text-base">{sub.icon}</span>

                          {sidebarOpen && (
                            <span className="text-sm font-bold">
                              {sub.name}
                            </span>
                          )}
                        </div>
                      </button>
                    ))}
                  </div>
                )}

                {item.name === "Riwayat Transaksi" &&
                  activeMenu === "Riwayat Transaksi" && (
                    <div
                      className={`${sidebarOpen ? "pl-4 pr-2" : "pl-0 pr-0"
                        } mt-2 overflow-hidden transition-[max-height] duration-500 ease-in-out ${riwayatOpen ? "max-h-40" : "max-h-0"
                        }`}
                    >
                      {riwayatTransaksiSubmenuItems.map((sub) => (
                        <button
                          key={sub.name}
                          type="button"
                          onClick={() => {
                            try {
                              setActiveMenu("Riwayat Transaksi");
                              setDisplayedSection("Riwayat Transaksi");
                              setCurrentSection("Riwayat Transaksi");
                              if (typeof window !== "undefined") {
                                localStorage.setItem(
                                  "currentSection",
                                  "Riwayat Transaksi"
                                );
                                localStorage.setItem(
                                  "activeMenu",
                                  "Riwayat Transaksi"
                                );
                                localStorage.setItem(
                                  "displayedSection",
                                  "Riwayat Transaksi"
                                );
                              }

                              if (sub.name === "Transaksi ke Outlet") {
                                router.push(
                                  "/central-kitchen-warehouse/transaksi-outlet"
                                );
                              } else {
                                router.push(
                                  "/central-kitchen-warehouse/transaksi-outlet?buyer_type=GENERAL"
                                );
                              }
                            } catch { }
                          }}
                          className={`w-full ${sidebarOpen ? "text-left px-3" : "text-center"
                            } py-2 rounded-lg text-sm text-gray-600 hover:bg-gray-50 transition-all duration-200 ease-smooth cursor-pointer`}
                        >
                          {sidebarOpen ? (
                            <div className="flex items-center gap-2">
                              <span className="text-gray-600">{sub.icon}</span>
                              <span className="text-sm lg:text-[15px] font-semibold">
                                {sub.name}
                              </span>
                            </div>
                          ) : (
                            <span className="text-sm font-semibold">
                              {sub.name === "Transaksi ke Outlet" ? "OUT" : "UM"}
                            </span>
                          )}
                        </button>
                      ))}
                    </div>
                  )}

                {item.name === "Inventori" && activeMenu === "Inventori" && (
                  <div
                    className={`${sidebarOpen ? "pl-4 pr-2" : "pl-0 pr-0"
                      } mt-2 overflow-hidden transition-[max-height] duration-500 ease-in-out ${inventoryOpen ? "max-h-[500px]" : "max-h-0"
                      } ${sidebarOpen ? "pl-6" : "pl-0"}
                    `}
                  >
                    {/* Order Supplier List - diletakkan di atas Stok Opname */}
                    <button
                      type="button"
                      onClick={() => {
                        try {
                          router.push(
                            "/central-kitchen-warehouse/inventory/order-supplier-list"
                          );
                        } catch { }
                      }}
                      className={`relative w-full flex items-center ${sidebarOpen
                        ? "justify-between px-3"
                        : "justify-center px-0"
                        } py-2 rounded-lg text-gray-700 hover:bg-gray-50 transition-all duration-300 ease-smooth cursor-pointer`}
                      title={!sidebarOpen ? "Order Supplier List" : undefined}
                    >
                      <div
                        className={`flex items-center ${sidebarOpen ? "space-x-4" : ""
                          }`}
                      >
                        <svg
                          aria-hidden="true"
                          xmlns="http://www.w3.org/2000/svg"
                          width="28"
                          height="28"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="#000000"
                          strokeWidth="1"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <path d="M4 4h16v4H4z" />
                          <path d="M4 10h16v10H4z" />
                          <path d="M8 14h4" />
                          <path d="M8 17h8" />
                        </svg>
                        <span
                          className={`text-sm lg:text-[15px] font-semibold ${sidebarOpen ? "block" : "hidden"
                            }`}
                        >
                          Order Supplier List
                        </span>
                      </div>

                      {/* Ping PO warning pindah ke submenu Order Supplier List saat Inventori dibuka */}
                      {isMounted && inventoryOpen && (
                        <div className="pointer-events-none absolute -top-0.5 right-1 flex gap-1">
                          {hasNotSentPoWarning && (
                            <span className="h-2.5 w-2.5 rounded-full bg-green-400 shadow-sm animate-pulse" />
                          )}
                          {hasUnreceivedPoWarning && (
                            <span className="h-2.5 w-2.5 rounded-full bg-red-500 shadow-sm animate-pulse" />
                          )}
                          {hasPartialReceivedPoWarning && (
                            <span className="h-2.5 w-2.5 rounded-full bg-yellow-400 shadow-sm animate-pulse" />
                          )}
                        </div>
                      )}
                    </button>

                    {/* Stock Opname - Laporan SO */}
                    <button
                      type="button"
                      onClick={() => {
                        try {
                          router.push(
                            "/central-kitchen-warehouse/inventory/laporan-so"
                          );
                        } catch { }
                      }}
                      className={`w-full flex items-center ${sidebarOpen
                        ? "justify-between px-3"
                        : "justify-center px-0"
                        } py-2 rounded-lg text-gray-700 hover:bg-gray-50 transition-all duration-300 ease-smooth cursor-pointer`}
                      title={!sidebarOpen ? "Stok Opname" : undefined}
                    >
                      <div
                        className={`flex items-center ${sidebarOpen ? "space-x-4" : ""
                          }`}
                      >
                        <div className="relative">
                          <svg aria-hidden="true"
                            xmlns="http://www.w3.org/2000/svg"
                            width="28"
                            height="28"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="#000000"
                            strokeWidth="1"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          >
                            <path d="M9 5h-2a2 2 0 0 0 -2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2 -2v-12a2 2 0 0 0 -2 -2h-2" />
                            <path d="M9 3m0 2a2 2 0 0 1 2 -2h2a2 2 0 0 1 2 2v0a2 2 0 0 1 -2 2h-2a2 2 0 0 1 -2 -2z" />
                            <path d="M9 14l2 2l4 -4" />
                          </svg>
                        </div>
                        <span
                          className={`text-sm lg:text-[15px] font-semibold ${sidebarOpen ? "block" : "hidden"
                            }`}
                        >
                          Stok Opname
                        </span>
                      </div>
                    </button>

                    {/* Stok Masuk - submenu Inventori */}
                    <button
                      type="button"
                      onClick={() => {
                        try {
                          router.push(
                            "/central-kitchen-warehouse/inventory/stok-masuk"
                          );
                        } catch { }
                      }}
                      className={`w-full flex items-center ${sidebarOpen
                        ? "justify-between px-3"
                        : "justify-center px-0"
                        } py-2 mt-1 rounded-lg text-gray-700 hover:bg-gray-50 transition-all duration-300 ease-smooth cursor-pointer`}
                      title={!sidebarOpen ? "Stok Masuk" : undefined}
                    >
                      <div
                        className={`flex items-center ${sidebarOpen ? "space-x-2" : ""
                          }`}
                      >
                        <svg aria-hidden="true"
                          xmlns="http://www.w3.org/2000/svg"
                          width="28"
                          height="28"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="#000000"
                          strokeWidth="1"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <path d="M21 12.5v-4.509a1.98 1.98 0 0 0 -1 -1.717l-7 -4.008a2.016 2.016 0 0 0 -2 0l-7 4.007c-.619 .355 -1 1.01 -1 1.718v8.018c0 .709 .381 1.363 1 1.717l7 4.008a2.016 2.016 0 0 0 2 0" />
                          <path d="M12 22v-10" />
                          <path d="M12 12l8.73 -5.04" />
                          <path d="M3.27 6.96l8.73 5.04" />
                          <path d="M16 19h6" />
                          <path d="M19 16v6" />
                        </svg>
                        <span
                          className={`ml-2 text-sm lg:text-[15px] font-semibold ${sidebarOpen ? "block" : "hidden"
                            }`}
                        >
                          Stok Masuk
                        </span>
                      </div>
                    </button>

                    {/* Transfer Stok - submenu Inventori (LOCKED) */}
                    <button
                      type="button"
                      // Locked: tidak bisa diklik / dinavigasi
                      className={`w-full flex items-center ${sidebarOpen
                        ? "justify-between px-3"
                        : "justify-center px-0"
                        } py-2 mt-1 rounded-lg text-gray-400 bg-gray-50 cursor-not-allowed`}
                      title={!sidebarOpen ? "Transfer Stok (Terkunci)" : "Transfer Stok (Terkunci)"}
                    >
                      <div
                        className={`flex items-center ${sidebarOpen ? "space-x-2" : ""
                          }`}
                      >
                        <svg
                          aria-hidden="true"
                          xmlns="http://www.w3.org/2000/svg"
                          width="28"
                          height="28"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="#000000"
                          strokeWidth="1"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <path d="M7 17m-2 0a2 2 0 1 0 4 0a2 2 0 1 0 -4 0" />
                          <path d="M17 17m-2 0a2 2 0 1 0 4 0a2 2 0 1 0 -4 0" />
                          <path d="M5 17h-2v-4m-1 -8h11v12m-4 0h6m4 0h2v-6h-8m0 -5h5l3 5" />
                          <path d="M3 9l4 0" />
                        </svg>
                        <span
                          className={`ml-2 text-sm lg:text-[15px] font-semibold ${sidebarOpen ? "block" : "hidden"
                            }`}
                        >
                          Transfer Stok
                        </span>
                      </div>
                      {sidebarOpen && (
                        <span className="ml-2 text-gray-400">
                          <svg
                            aria-hidden="true"
                            xmlns="http://www.w3.org/2000/svg"
                            width="20"
                            height="20"
                            viewBox="0 0 24 24"
                            fill="currentColor"
                          >
                            <path d="M12 2a5 5 0 0 1 5 5v3a3 3 0 0 1 3 3v6a3 3 0 0 1 -3 3h-10a3 3 0 0 1 -3 -3v-6a3 3 0 0 1 3 -3v-3a5 5 0 0 1 5 -5m0 12a2 2 0 0 0 -1.995 1.85l-.005 .15a2 2 0 1 0 2 -2m0 -10a3 3 0 0 0 -3 3v3h6v-3a3 3 0 0 0 -3 -3" />
                          </svg>
                        </span>
                      )}
                    </button>

                    {/* Produk Rusak - submenu Inventori (LOCKED / disabled) */}
                    <button
                      type="button"
                      onClick={() => {
                        // locked: sementara tidak bisa diakses
                        return;
                      }}
                      className={`w-full flex items-center ${sidebarOpen
                        ? "justify-between px-3"
                        : "justify-center px-0"
                        } py-2 mt-1 rounded-lg text-gray-400 bg-gray-100/60 cursor-not-allowed`}
                      title="Produk Rusak (terkunci)"
                    >
                      <div
                        className={`flex items-center ${sidebarOpen ? "space-x-2" : ""
                          }`}
                      >
                        <svg
                          aria-hidden="true"
                          xmlns="http://www.w3.org/2000/svg"
                          width="28"
                          height="28"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="#000000"
                          strokeWidth="1"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <path d="M4 4h16v12H4z" />
                          <path d="M4 10h16" />
                          <path d="M8 16v4" />
                          <path d="M16 16v4" />
                          <path d="M9 7h2" />
                          <path d="M13 7h2" />
                        </svg>
                        <span
                          className={`ml-2 text-sm lg:text-[15px] font-semibold ${sidebarOpen ? "block" : "hidden"
                            }`}
                        >
                          Produk Rusak
                        </span>
                      </div>
                      {sidebarOpen && (
                        <span className="ml-2 text-gray-400">
                          <svg
                            aria-hidden="true"
                            xmlns="http://www.w3.org/2000/svg"
                            width="20"
                            height="20"
                            viewBox="0 0 24 24"
                            fill="currentColor"
                          >
                            <path d="M12 2a5 5 0 0 1 5 5v3a3 3 0 0 1 3 3v6a3 3 0 0 1 -3 3h-10a3 3 0 0 1 -3 -3v-6a3 3 0 0 1 3 -3v-3a5 5 0 0 1 5 -5m0 12a2 2 0 0 0 -1.995 1.85l-.005 .15a2 2 0 1 0 2 -2m0 -10a3 3 0 0 0 -3 3v3h6v-3a3 3 0 0 0 -3 -3" />
                          </svg>
                        </span>
                      )}
                    </button>

                    {/* Riwayat - Direct Navigation */}
                    <button
                      onClick={() => {
                        try {
                          // Navigate to dedicated riwayat route
                          router.push("/central-kitchen-warehouse/inventory/riwayat");
                        } catch { }
                      }}
                      className={`w-full flex items-center ${sidebarOpen
                        ? "justify-between px-3"
                        : "justify-center px-0"
                        } py-2 mt-1 rounded-lg text-gray-700 hover:bg-gray-50 transition-all duration-300 ease-smooth cursor-pointer`}
                      title={!sidebarOpen ? "Riwayat SO" : undefined}
                    >
                      <div
                        className={`flex items-center ${sidebarOpen ? "space-x-2" : ""
                          }`}
                      >
                        <svg aria-hidden="true"
                          xmlns="http://www.w3.org/2000/svg"
                          width="28"
                          height="28"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="#000000"
                          strokeWidth="1"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <path d="M5 3m0 2a2 2 0 0 1 2 -2h10a2 2 0 0 1 2 2v14a2 2 0 0 1 -2 2h-10a2 2 0 0 1 -2 -2z" />
                          <path d="M9 7l6 0" />
                          <path d="M9 11l6 0" />
                          <path d="M9 15l4 0" />
                        </svg>
                        <span
                          className={`ml-2 text-sm lg:text-[15px] font-semibold ${sidebarOpen ? "block" : "hidden"
                            }`}
                        >
                          Riwayat SO
                        </span>
                      </div>
                    </button>
                  </div>
                )}

                {item.name === "Monitoring Outlet" &&
                  activeMenu === "Monitoring Outlet" && (
                    <div
                      className={`$
                        sidebarOpen ? "pl-4 pr-2" : "pl-0 pr-0"
                      } mt-2 overflow-hidden transition-[max-height] duration-500 ease-in-out ${monitoringOutletOpen ? "max-h-96" : "max-h-0"
                        }`}
                    >
                      <div
                        className={`${sidebarOpen ? "ml-3" : "ml-0"
                          } mt-1 space-y-1 ${!sidebarOpen ? "" : ""
                          }`}
                      >
                        {/* Master Barang Outlet (baru) */}
                        <button
                          type="button"
                          onClick={() => {
                            try {
                              setActiveMenu("Monitoring Outlet");
                              setDisplayedSection("Monitoring Outlet");
                              setCurrentSection("Monitoring Outlet");
                              if (typeof window !== "undefined") {
                                localStorage.setItem(
                                  "currentSection",
                                  "Monitoring Outlet"
                                );
                                localStorage.setItem(
                                  "activeMenu",
                                  "Monitoring Outlet"
                                );
                                localStorage.setItem(
                                  "displayedSection",
                                  "Monitoring Outlet"
                                );
                              }
                              router.push(
                                "/central-kitchen-warehouse/monitoring-outlet/master-barang-outlet"
                              );
                            } catch { }
                          }}
                          className={`w-full ${sidebarOpen ? "text-left px-5" : "text-center"
                            } py-2 rounded-lg text-sm text-gray-600 hover:bg-gray-50 transition-all duration-200 ease-smooth cursor-pointer`}
                          title={!sidebarOpen ? "Master Barang Outlet" : undefined}
                        >
                          {sidebarOpen ? (
                            <div className="flex items-center space-x-2">
                              <span>
                                <svg
                                  aria-hidden="true"
                                  xmlns="http://www.w3.org/2000/svg"
                                  width="28"
                                  height="28"
                                  viewBox="0 0 24 24"
                                  fill="none"
                                  stroke="#000000"
                                  strokeWidth="1"
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                >
                                  <path d="M4 5h16v14H4z" />
                                  <path d="M4 9h16" />
                                  <path d="M9 13h6" />
                                </svg>
                              </span>
                              <span className="text-sm lg:text-[15px] font-semibold">
                                Master Barang Outlet
                              </span>
                            </div>
                          ) : (
                            <svg
                              aria-hidden="true"
                              xmlns="http://www.w3.org/2000/svg"
                              width="32"
                              height="32"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="#000000"
                              strokeWidth="1"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            >
                              <path d="M4 5h16v14H4z" />
                              <path d="M4 9h16" />
                              <path d="M9 13h6" />
                            </svg>
                          )}
                        </button>

                        {/* Master Setting SO (tetap) */}
                        <button
                          type="button"
                          onClick={() => {
                            try {
                              // Set section state sama seperti klik menu Monitoring Outlet utama
                              setActiveMenu("Monitoring Outlet");
                              setDisplayedSection("Monitoring Outlet");
                              setCurrentSection("Monitoring Outlet");
                              if (typeof window !== "undefined") {
                                localStorage.setItem(
                                  "currentSection",
                                  "Monitoring Outlet"
                                );
                                localStorage.setItem(
                                  "activeMenu",
                                  "Monitoring Outlet"
                                );
                                localStorage.setItem(
                                  "displayedSection",
                                  "Monitoring Outlet"
                                );
                              }
                              router.push(
                                "/central-kitchen-warehouse/monitoring-outlet/master-setting-so"
                              );
                            } catch { }
                          }}
                          className={`w-full ${sidebarOpen ? "text-left px-5" : "text-center"
                            } py-2 rounded-lg text-sm text-gray-600 hover:bg-gray-50 transition-all duration-200 ease-smooth cursor-pointer`}
                          title={!sidebarOpen ? "Master Setting SO" : undefined}
                        >
                          {sidebarOpen ? (
                            <div className="flex items-center space-x-2">
                              <span>
                                <svg
                                  aria-hidden="true"
                                  xmlns="http://www.w3.org/2000/svg"
                                  width="28"
                                  height="28"
                                  viewBox="0 0 24 24"
                                  fill="none"
                                  stroke="#000000"
                                  strokeWidth="1"
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                >
                                  <path d="M10.325 4.317c.426 -1.756 2.924 -1.756 3.35 0a1.724 1.724 0 0 0 2.573 1.066c1.543 -.94 3.31 .826 2.37 2.37a1.724 1.724 0 0 0 1.065 2.572c1.756 .426 1.756 2.924 0 3.35a1.724 1.724 0 0 0 -1.066 2.573c.94 1.543 -.826 3.31 -2.37 2.37a1.724 1.724 0 0 0 -2.572 1.065c-.426 1.756 -2.924 1.756 -3.35 0a1.724 1.724 0 0 0 -2.573 -1.066c-1.543 .94 -3.31 -.826 -2.37 -2.37a1.724 1.724 0 0 0 -1.065 -2.572c-1.756 -.426 -1.756 -2.924 0 -3.35a1.724 1.724 0 0 0 1.066 -2.573c-.94 -1.543 .826 -3.31 2.37 -2.37c1 .608 2.296 .07 2.572 -1.065z" />
                                  <path d="M9 12a3 3 0 1 0 6 0a3 3 0 0 0 -6 0" />
                                </svg>
                              </span>
                              <span className="text-sm lg:text-[15px] font-semibold">
                                Master Setting SO
                              </span>
                            </div>
                          ) : (
                            <svg
                              aria-hidden="true"
                              xmlns="http://www.w3.org/2000/svg"
                              width="32"
                              height="32"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="#000000"
                              strokeWidth="1"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            >
                              <path d="M10.325 4.317c.426 -1.756 2.924 -1.756 3.35 0a1.724 1.724 0 0 0 2.573 1.066c1.543 -.94 3.31 .826 2.37 2.37a1.724 1.724 0 0 0 1.065 2.572c1.756 .426 1.756 2.924 0 3.35a1.724 1.724 0 0 0 -1.066 2.573c.94 1.543 -.826 3.31 -2.37 2.37a1.724 1.724 0 0 0 -2.572 1.065c-.426 1.756 -2.924 1.756 -3.35 0a1.724 1.724 0 0 0 -2.573 -1.066c-1.543 .94 -3.31 -.826 -2.37 -2.37a1.724 1.724 0 0 0 -1.065 -2.572c-1.756 -.426 -1.756 -2.924 0 -3.35a1.724 1.724 0 0 0 1.066 -2.573c-.94 -1.543 .826 -3.31 2.37 -2.37c1 .608 2.296 .07 2.572 -1.065z" />
                              <path d="M9 12a3 3 0 1 0 6 0a3 3 0 0 0 -6 0" />
                            </svg>
                          )}
                        </button>

                        {/* Monitoring Outlet / Estimasi Stock */}
                        <button
                          type="button"
                          onClick={() => {
                            try {
                              setActiveMenu("Monitoring Outlet");
                              setDisplayedSection("Monitoring Outlet");
                              setCurrentSection("Monitoring Outlet");
                              if (typeof window !== "undefined") {
                                localStorage.setItem(
                                  "currentSection",
                                  "Monitoring Outlet"
                                );
                                localStorage.setItem(
                                  "activeMenu",
                                  "Monitoring Outlet"
                                );
                                localStorage.setItem(
                                  "displayedSection",
                                  "Monitoring Outlet"
                                );
                              }
                              router.push(
                                "/central-kitchen-warehouse/monitoring-outlet/monitoring-stok-outlet"
                              );
                            } catch { }
                          }}
                          className={`w-full ${sidebarOpen ? "text-left px-5" : "text-center"
                            } py-2 rounded-lg text-sm text-gray-600 hover:bg-gray-50 transition-all duration-200 ease-smooth cursor-pointer`}
                          title={!sidebarOpen ? "Monitoring Outlet / Estimasi Stock" : undefined}
                        >
                          {sidebarOpen ? (
                            <div className="flex items-center space-x-2">
                              <span className="w-8 h-8 flex items-center justify-center shrink-0">
                                <svg
                                  aria-hidden="true"
                                  xmlns="http://www.w3.org/2000/svg"
                                  width="28"
                                  height="28"
                                  viewBox="0 0 24 24"
                                  fill="none"
                                  stroke="#000000"
                                  strokeWidth="1"
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                >
                                  <path d="M8 5h-2a2 2 0 0 0 -2 2v12a2 2 0 0 0 2 2h5.697" />
                                  <path d="M18 14v4h4" />
                                  <path d="M18 11v-4a2 2 0 0 0 -2 -2h-2" />
                                  <path d="M8 3m0 2a2 2 0 0 1 2 -2h2a2 2 0 0 1 2 2v0a2 2 0 0 1 -2 2h-2a2 2 0 0 1 -2 -2z" />
                                  <path d="M18 18m-4 0a4 4 0 1 0 8 0a4 4 0 1 0 -8 0" />
                                  <path d="M8 11h4" />
                                  <path d="M8 15h3" />
                                </svg>
                              </span>
                              <span className="text-sm lg:text-[15px] font-semibold">
                                Monitoring Outlet / Estimasi Stock
                              </span>
                            </div>
                          ) : (
                            <svg
                              aria-hidden="true"
                              xmlns="http://www.w3.org/2000/svg"
                              width="32"
                              height="32"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="#000000"
                              strokeWidth="1"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            >
                              <path d="M8 5h-2a2 2 0 0 0 -2 2v12a2 2 0 0 0 2 2h5.697" />
                              <path d="M18 14v4h4" />
                              <path d="M18 11v-4a2 2 0 0 0 -2 -2h-2" />
                              <path d="M8 3m0 2a2 2 0 0 1 2 -2h2a2 2 0 0 1 2 2v0a2 2 0 0 1 -2 2h-2a2 2 0 0 1 -2 -2z" />
                              <path d="M18 18m-4 0a4 4 0 1 0 8 0a4 4 0 1 0 -8 0" />
                              <path d="M8 11h4" />
                              <path d="M8 15h3" />
                            </svg>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            try {
                              // Set section state sama seperti klik menu Monitoring Outlet utama
                              setActiveMenu("Monitoring Outlet");
                              setDisplayedSection("Monitoring Outlet");
                              setCurrentSection("Monitoring Outlet");
                              if (typeof window !== "undefined") {
                                localStorage.setItem(
                                  "currentSection",
                                  "Monitoring Outlet"
                                );
                                localStorage.setItem(
                                  "activeMenu",
                                  "Monitoring Outlet"
                                );
                                localStorage.setItem(
                                  "displayedSection",
                                  "Monitoring Outlet"
                                );
                              }
                              router.push(
                                "/central-kitchen-warehouse/monitoring-outlet/monitoring-so"
                              );
                            } catch { }
                          }}
                          className={`w-full ${sidebarOpen ? "text-left px-5" : "text-center"
                            } py-2 rounded-lg text-sm text-gray-600 hover:bg-gray-50 transition-all duration-200 ease-smooth cursor-pointer`}
                          title={
                            !sidebarOpen ? "Monitoring SO Outlet" : undefined
                          }
                        >
                          {sidebarOpen ? (
                            <div className="flex items-center space-x-2">
                              <span><svg aria-hidden="true"
                                xmlns="http://www.w3.org/2000/svg"
                                width="28"
                                height="28"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="#000000"
                                strokeWidth="1"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                              >
                                <path d="M3 4m0 1a1 1 0 0 1 1 -1h16a1 1 0 0 1 1 1v10a1 1 0 0 1 -1 1h-16a1 1 0 0 1 -1 -1z" />
                                <path d="M7 20h10" />
                                <path d="M9 16v4" />
                                <path d="M15 16v4" />
                                <path d="M9 12v-4" />
                                <path d="M12 12v-1" />
                                <path d="M15 12v-2" />
                                <path d="M12 12v-1" />
                              </svg>
                              </span>
                              <span className="text-sm lg:text-[15px] font-semibold">
                                Monitoring SO
                              </span>
                            </div>
                          ) : (
                            (<svg aria-hidden="true"
                              xmlns="http://www.w3.org/2000/svg"
                              width="32"
                              height="32"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="#000000"
                              strokeWidth="1"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            >
                              <path d="M3 4m0 1a1 1 0 0 1 1 -1h16a1 1 0 0 1 1 1v10a1 1 0 0 1 -1 1h-16a1 1 0 0 1 -1 -1z" />
                              <path d="M7 20h10" />
                              <path d="M9 16v4" />
                              <path d="M15 16v4" />
                              <path d="M9 12v-4" />
                              <path d="M12 12v-1" />
                              <path d="M15 12v-2" />
                              <path d="M12 12v-1" />
                            </svg>
                            )
                          )}
                        </button>
                      </div>
                    </div>
                  )}

                {item.name === "Laporan & Pembukuan" &&
                  activeMenu === "Laporan & Pembukuan" && (
                    <div
                      className={`${sidebarOpen ? "pl-4 pr-2" : "pl-0 pr-0"
                        } mt-2 overflow-hidden transition-[max-height] duration-500 ease-in-out ${laporanPembukuanOpen ? "max-h-96" : "max-h-0"
                        }`}
                    >
                      <div
                        className={`${sidebarOpen ? "ml-3" : "ml-0"} mt-1 space-y-1`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            try {
                              setActiveMenu("Laporan & Pembukuan");
                              setDisplayedSection("Laporan & Pembukuan");
                              setCurrentSection("Laporan & Pembukuan");
                              if (typeof window !== "undefined") {
                                localStorage.setItem(
                                  "currentSection",
                                  "Laporan & Pembukuan"
                                );
                                localStorage.setItem(
                                  "activeMenu",
                                  "Laporan & Pembukuan"
                                );
                                localStorage.setItem(
                                  "displayedSection",
                                  "Laporan & Pembukuan"
                                );
                              }
                              router.push(
                                "/central-kitchen-warehouse/laporan/riwayat-laporan-penjualan-wh"
                              );
                            } catch { }
                          }}
                          className={`w-full ${sidebarOpen ? "text-left px-3" : "text-center"
                            } py-2 rounded-lg text-sm text-gray-600 hover:bg-gray-50 transition-all duration-200 ease-smooth cursor-pointer`}
                          title={!sidebarOpen ? "Riwayat Laporan Penjualan WH" : undefined}
                        >
                          {sidebarOpen ? (
                            <span className="text-sm lg:text-[15px] font-semibold">
                              Riwayat Laporan Penjualan WH
                            </span>
                          ) : (
                            <span className="text-sm font-semibold">WH</span>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            try {
                              setActiveMenu("Laporan & Pembukuan");
                              setDisplayedSection("Laporan & Pembukuan");
                              setCurrentSection("Laporan & Pembukuan");
                              if (typeof window !== "undefined") {
                                localStorage.setItem(
                                  "currentSection",
                                  "Laporan & Pembukuan"
                                );
                                localStorage.setItem(
                                  "activeMenu",
                                  "Laporan & Pembukuan"
                                );
                                localStorage.setItem(
                                  "displayedSection",
                                  "Laporan & Pembukuan"
                                );
                              }
                              router.push(
                                "/central-kitchen-warehouse/laporan/riwayat-laporan-pembelian-wh"
                              );
                            } catch { }
                          }}
                          className={`w-full ${sidebarOpen ? "text-left px-3" : "text-center"
                            } py-2 rounded-lg text-sm text-gray-600 hover:bg-gray-50 transition-all duration-200 ease-smooth cursor-pointer`}
                          title={!sidebarOpen ? "Riwayat Laporan Pembelian WH" : undefined}
                        >
                          {sidebarOpen ? (
                            <span className="text-sm lg:text-[15px] font-semibold">
                              Riwayat Laporan Pembelian WH
                            </span>
                          ) : (
                            <span className="text-sm font-semibold">WH</span>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            try {
                              setActiveMenu("Laporan & Pembukuan");
                              setDisplayedSection("Laporan & Pembukuan");
                              setCurrentSection("Laporan & Pembukuan");
                              if (typeof window !== "undefined") {
                                localStorage.setItem(
                                  "currentSection",
                                  "Laporan & Pembukuan"
                                );
                                localStorage.setItem(
                                  "activeMenu",
                                  "Laporan & Pembukuan"
                                );
                                localStorage.setItem(
                                  "displayedSection",
                                  "Laporan & Pembukuan"
                                );
                              }
                              router.push(
                                "/central-kitchen-warehouse/laporan/laporan-laba-rugi"
                              );
                            } catch { }
                          }}
                          className={`w-full ${sidebarOpen ? "text-left px-3" : "text-center"
                            } py-2 rounded-lg text-sm text-gray-600 hover:bg-gray-50 transition-all duration-200 ease-smooth cursor-pointer`}
                          title={!sidebarOpen ? "Laporan Laba Rugi" : undefined}
                        >
                          {sidebarOpen ? (
                            <span className="text-sm lg:text-[15px] font-semibold">
                              Laporan Laba Rugi
                            </span>
                          ) : (
                            <span className="text-sm font-semibold">L/R</span>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            try {
                              setActiveMenu("Laporan & Pembukuan");
                              setDisplayedSection("Laporan & Pembukuan");
                              setCurrentSection("Laporan & Pembukuan");
                              if (typeof window !== "undefined") {
                                localStorage.setItem(
                                  "currentSection",
                                  "Laporan & Pembukuan"
                                );
                                localStorage.setItem(
                                  "activeMenu",
                                  "Laporan & Pembukuan"
                                );
                                localStorage.setItem(
                                  "displayedSection",
                                  "Laporan & Pembukuan"
                                );
                              }
                              router.push(
                                "/central-kitchen-warehouse/laporan/riwayat-laporan-lr-bulanan"
                              );
                            } catch { }
                          }}
                          className={`w-full ${sidebarOpen ? "text-left px-3" : "text-center"
                            } py-2 rounded-lg text-sm text-gray-600 hover:bg-gray-50 transition-all duration-200 ease-smooth cursor-pointer`}
                          title={!sidebarOpen ? "Riwayat Laporan L/R Bulanan" : undefined}
                        >
                          {sidebarOpen ? (
                            <span className="text-sm lg:text-[15px] font-semibold">
                              Riwayat Laporan L/R Bulanan
                            </span>
                          ) : (
                            <span className="text-sm font-semibold">L/R</span>
                          )}
                        </button>
                      </div>
                    </div>
                  )}

                {item.name === "Data Master" &&
                  activeMenu === "Data Master" && (
                    <div
                      className={`${sidebarOpen ? "pl-4 pr-2" : "pl-0 pr-0"
                        } mt-2 overflow-hidden transition-[max-height] duration-500 ease-in-out ${dataMasterOpen ? "max-h-[520px]" : "max-h-0"
                        }`}
                    >
                      <div
                        className={`${sidebarOpen ? "ml-3" : "ml-0"
                          } mt-1 space-y-1 ${!sidebarOpen ? "dropdown-collapsed-box" : ""
                          }`}
                      >
                        {/* Master Supplier */}
                        <div className="relative">
                          <button
                            onClick={() => {
                              try {
                                router.push(
                                  "/central-kitchen-warehouse/data-master/master-supplier"
                                );
                              } catch { }
                            }}
                            className={`w-full ${sidebarOpen ? "text-left px-3" : "text-center"
                              } py-2 rounded-lg text-sm text-gray-600 hover:bg-gray-50 transition-all duration-200 ease-smooth cursor-pointer`}
                            title={!sidebarOpen ? "Master Supplier" : undefined}
                          >
                            {sidebarOpen ? (
                              <div className={`flex items-center ${sidebarOpen ? "space-x-2" : ""}`}>
                                <span>
                                  <svg
                                    aria-hidden="true"
                                    xmlns="http://www.w3.org/2000/svg"
                                    width="24"
                                    height="24"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="#000000"
                                    strokeWidth="1"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                  >
                                    <path d="M7 5m-2 0a2 2 0 1 0 4 0a2 2 0 1 0 -4 0" />
                                    <path d="M5 22v-5l-1 -1v-4a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v4l-1 1v5" />
                                    <path d="M17 5m-2 0a2 2 0 1 0 4 0a2 2 0 1 0 -4 0" />
                                    <path d="M15 22v-4h-2l2 -6a1 1 0 0 1 1 -1h2a1 1 0 0 1 1 1l2 6h-2v4" />
                                  </svg>
                                </span>
                                <span className="ml-2 text-sm lg:text-[15px] font-semibold">
                                  Master Supplier
                                </span>
                              </div>
                            ) : (
                              <span>MS</span>
                            )}
                          </button>
                        </div>
                        {/* Master Barang */}
                        <div className="relative">
                          <button
                            onClick={() => {
                              try {
                                router.push(
                                  "/central-kitchen-warehouse/data-master/master-barang"
                                );
                              } catch { }
                            }}
                            className={`w-full ${sidebarOpen ? "text-left px-3" : "text-center"
                              } py-2 rounded-lg text-sm text-gray-600 hover:bg-gray-50 transition-all duration-200 ease-smooth cursor-pointer`}
                            title={!sidebarOpen ? "Master Barang" : undefined}
                          >
                            {sidebarOpen ? (
                              <div className={`flex items-center ${sidebarOpen ? "space-x-2" : ""}`}>
                                <span>
                                  <svg
                                    aria-hidden="true"
                                    xmlns="http://www.w3.org/2000/svg"
                                    width="24"
                                    height="24"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="#000000"
                                    strokeWidth="1"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                  >
                                    <path d="M3 21v-13l9 -4l9 4v13" />
                                    <path d="M13 13h4v8h-10v-6h6" />
                                    <path d="M13 21v-9a1 1 0 0 0 -1 -1h-2a1 1 0 0 0 -1 1v3" />
                                  </svg>
                                </span>
                                <span className="ml-2 text-sm lg:text-[15px] font-semibold">
                                  Master Barang
                                </span>
                              </div>
                            ) : (
                              <span>MB</span>
                            )}
                          </button>
                        </div>

                        {/* Master Surat Jalan */}
                        <div className="relative">
                          <button
                            onClick={() => {
                              try {
                                router.push(
                                  "/central-kitchen-warehouse/data-master/master-surat-jalan"
                                );
                              } catch { }
                            }}
                            className={`w-full ${sidebarOpen ? "text-left px-3" : "text-center"
                              } py-2 rounded-lg text-sm text-gray-600 hover:bg-gray-50 transition-all duration-200 ease-smooth cursor-pointer`}
                            title={!sidebarOpen ? "Master Surat Jalan" : undefined}
                          >
                            {sidebarOpen ? (
                              <div className={`flex items-center ${sidebarOpen ? "space-x-2" : ""}`}>
                                <span>
                                  <svg
                                    aria-hidden="true"
                                    xmlns="http://www.w3.org/2000/svg"
                                    width="24"
                                    height="24"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="#000000"
                                    strokeWidth="1"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                  >
                                    <path d="M4 7h16" />
                                    <path d="M10 11v6" />
                                    <path d="M14 11v6" />
                                    <path d="M5 7l1 12a2 2 0 0 0 2 2h8a2 2 0 0 0 2 -2l1 -12" />
                                    <path d="M9 7V4a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v3" />
                                  </svg>
                                </span>
                                <span className="ml-2 text-sm lg:text-[15px] font-semibold">
                                  Master Surat Jalan
                                </span>
                              </div>
                            ) : (
                              <span>MSJ</span>
                            )}
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
              </div>
            ))}
          </div>

          {/* Footer actions: ResetFitur (version) */}
          <div className=" px-3 pt-3 pb-2 space-y-2 bg-white">
            <ResetFitur compact={!sidebarOpen} />
          </div>

        </div>
      </div>

    </div>
  );
}
