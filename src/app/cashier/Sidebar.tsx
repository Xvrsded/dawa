"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useCashierState } from "./StateContext";
import { useAuth } from "../contexts/AuthContext";
import SidebarUser from "./SidebarUser";

import {
  connectionService,
  ConnectionState,
} from "./utils/bluetoothConnectionService";
import {
  Store,
  ReceiptText,
  Users,
  Truck,
  Package,
  ClipboardList,
  ScrollText,
  Wrench,
  Warehouse,
  CalendarDays,
  Search,
  History,
  ArrowLeftRight,
  Clock,
  Settings,
  CircleHelp,
  HandCoins
} from "lucide-react";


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
  | "laporanOpen"
  | "besarOpen";
  children?: MenuItemCfg[];
};

export default function CashierSidebar() {
  const { user } = useAuth();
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

    setIsPageLoading,
    attendanceChangedTick,
    navigateWithConfirmation,
    isDarkMode,
  } = useCashierState();
  const router = useRouter();

  // Bluetooth connection status state
  const [bluetoothStatus, setBluetoothStatus] =
    useState<ConnectionState>("idle");

  const [attendanceWarning, setAttendanceWarning] = useState<
    "none" | "needCheckIn" | "needCheckOut"
  >("none");

  // State untuk menyimpan data kategori stock opname dari API
  const [stockOpnameCategories, setStockOpnameCategories] = useState<any[]>([]);
  const [loadingCategories, setLoadingCategories] = useState(true);

  // Load sidebar state on mount
  useEffect(() => {
    const savedSidebarOpen = localStorage.getItem("sidebarOpen");
    if (savedSidebarOpen !== null) {
      setSidebarOpen(JSON.parse(savedSidebarOpen));
    }
  }, []);

  // Subscribe to Bluetooth connection status
  useEffect(() => {
    const unsubscribe = connectionService.subscribe((status) => {
      setBluetoothStatus(status.state);
    });
    return () => {
      unsubscribe();
    };
  }, []);

  // Save sidebar state when it changes
  useEffect(() => {
    localStorage.setItem("sidebarOpen", JSON.stringify(sidebarOpen));
  }, [sidebarOpen]);

  // Attendance warning state for Absensi menu
  useEffect(() => {
    const fetchAttendance = async () => {
      try {
        const currentUserId = (user as any)?.id;
        if (!currentUserId) {
          setAttendanceWarning("none");
          return;
        }

        // Ambil jadwal outlet untuk user yang login
        const outletRes = await fetch("/api/outlet/current", {
          cache: "no-store",
        });
        const outletJson = await outletRes.json();
        if (!outletRes.ok || !outletJson.success) {
          setAttendanceWarning("none");
          return;
        }

        const outlet = outletJson.data as {
          schedule_in: string | null;
          schedule_out: string | null;
        };

        if (!outlet.schedule_in || !outlet.schedule_out) {
          setAttendanceWarning("none");
          return;
        }

        const now = new Date();

        const parseScheduleTime = (base: Date, t: string) => {
          const [h, m, s] = t.split(":");
          const d = new Date(base);
          d.setHours(Number(h) || 0, Number(m) || 0, Number(s) || 0, 0);
          return d;
        };

        // Samakan logika dengan AbsensiPage & API cashier-absence:
        // - Window hari absensi: schedule_in (S1) → sebelum schedule_in berikutnya (S2)
        // - Jika jam sekarang < schedule_in, anggap masih window hari sebelumnya.
        const [inH, inM] = outlet.schedule_in.split(":").map((x) => Number(x) || 0);
        const inMinutes = inH * 60 + inM;

        const nowMinutes = now.getHours() * 60 + now.getMinutes();

        let baseDateForSchedule = new Date(now);
        if (nowMinutes < inMinutes) {
          baseDateForSchedule.setDate(baseDateForSchedule.getDate() - 1);
        }

        const scheduleInToday = parseScheduleTime(
          baseDateForSchedule,
          outlet.schedule_in
        );

        const nextScheduleIn = new Date(scheduleInToday);
        nextScheduleIn.setDate(nextScheduleIn.getDate() + 1);

        const windowStart = scheduleInToday;
        const windowEnd = nextScheduleIn;

        // Batas terakhir untuk check-in baru adalah 1 jam sebelum S2
        const lastCheckinTime = new Date(
          nextScheduleIn.getTime() - 60 * 60 * 1000
        );

        // Jika sekarang di luar window absensi (sebelum S1 window ini atau setelah S2),
        // tidak perlu indikator.
        if (now < windowStart || now >= windowEnd) {
          setAttendanceWarning("none");
          return;
        }

        // Ambil data absensi user (sudah difilter per user & outlet di API)
        const res = await fetch("/api/cashier-absence", { cache: "no-store" });
        const json = await res.json();
        if (!res.ok || !json.success) {
          setAttendanceWarning("none");
          return;
        }

        const rows: any[] = Array.isArray(json.data) ? json.data : [];

        // Cari record di window hari ini berdasarkan jadwal (schedule_in → schedule_in berikutnya)
        const ws = windowStart.getTime();
        const we = windowEnd.getTime();
        const todayRecord =
          rows.find((r) => {
            if (!r.check_in_time) return false;
            const t = new Date(r.check_in_time).getTime();
            return t >= ws && t <= we;
          }) || null;

        if (!todayRecord || !todayRecord.check_in_time) {
          // Belum check-in di window hari ini
          // Jika waktu masih dalam rentang allowed actions (sebelum lastCheckinTime), tampilkan indikator merah.
          // Jika sudah lewat lastCheckinTime (1 jam sebelum S2), sembunyikan indikator
          // karena window absensi hari ini memang sudah ditutup untuk aksi baru.
          if (now < lastCheckinTime) {
            setAttendanceWarning("needCheckIn");
          } else {
            setAttendanceWarning("none");
          }
        } else if (!todayRecord.check_out_time) {
          // Sudah check-in tapi belum check-out → indikator kuning (checkout boleh kapan saja setelah check-in)
          setAttendanceWarning("needCheckOut");
        } else {
          // Sudah check-in dan/atau sudah check-out → tidak ada indikator
          setAttendanceWarning("none");
        }
      } catch {
        setAttendanceWarning("none");
      }
    };

    fetchAttendance();
  }, [user, attendanceChangedTick]);

  // Fetch stock opname categories dari API
  useEffect(() => {
    const fetchCategories = async () => {
      try {
        const res = await fetch("/api/stock-opname-category");
        const json = await res.json();
        if (res.ok && json.success && Array.isArray(json.data)) {
          setStockOpnameCategories(json.data);
        }
      } catch (error) {
        console.error("Error fetching stock opname categories:", error);
      } finally {
        setLoadingCategories(false);
      }
    };

    fetchCategories();
  }, []);

  // Save active menu to localStorage when it changes
  useEffect(() => {
    if (activeMenu) {
      localStorage.setItem("activeMenu", activeMenu);
    }
  }, [activeMenu]);

  // Helper function untuk mengubah underscore menjadi dash
  const codeToUrl = (code: string) => code.replace(/_/g, "-");

  // Helper function untuk membuat menu item dinamis
  const createDynamicMenuItem = (category: any, defaultName: string, defaultIcon: React.ReactNode, defaultId: string) => {
    const urlCode = codeToUrl(category.code);
    return {
      id: defaultId,
      name: defaultName,
      icon: defaultIcon,
      route: `/cashier/inventory/laporan/${urlCode}`,
    };
  };

  // Filter kategori berdasarkan kode tertentu
  const getCategoriesByCode = (codes: string[], defaultName: string, defaultIcon: React.ReactNode, defaultId: string) => {
    return stockOpnameCategories
      .filter(cat => codes.includes(cat.code))
      .map(cat => createDynamicMenuItem(cat, defaultName, defaultIcon, defaultId));
  };



  // Pemetaan state ekspansi untuk item dengan dropdown
  const expandState = {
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
  } as const;

  // Konfigurasi Sidebar via variable menuItems (flexibel & nested)
  const menuItems: MenuItemCfg[] = [
    { id: "pos", name: "Point of Sale", icon: <Store className="w-5 h-5" />, route: "/cashier/POS" },
    {
      id: "transaksi",
      name: "Transaksi & Pembayaran",
      icon: <ReceiptText className="w-5 h-5" />,
      expandKey: "riwayatOpen",
      children: [
        {
            id: "transaksi-outlet",
            name: "Transaksi Outlet",
          icon: <Users className="w-5 h-5" />,
          route: "/cashier/transaksi/transaksi-pelanggan",
        },
        {
            id: "transaksi-supplier",
            name: "Transaksi Ke Supplier",
          icon: <Truck className="w-5 h-5" />,
          route: "/cashier/transaksi/transaksi-suplayer",
        },
      ],
    },
    {
      id: "laporan",
      name: "Laporan",
      icon: <ClipboardList className="w-5 h-5" />,
      expandKey: "laporanOpen",
      children: [
        // Menu Bahan Baku (ambil dari API dengan code 'bahan_baku_harian')
        ...(loadingCategories ? [{
          id: "laporan-bahan-baku",
          name: "SO Bahan Baku",
          icon: <ScrollText className="w-5 h-5" />,
          route: "/cashier/inventory/laporan/bahan-baku-harian",
        }] : getCategoriesByCode(['bahan_baku_harian'], "SO Bahan Baku", <ScrollText className="w-5 h-5" />, "laporan-bahan-baku")),

        // Menu Peralatan (ambil dari API dengan code 'peralatan')
        ...(loadingCategories ? [{
          id: "laporan-peralatan",
          name: "SO Peralatan",
          icon: <Wrench className="w-5 h-5" />,
          route: "/cashier/inventory/laporan/peralatan",
        }] : getCategoriesByCode(['peralatan'], "SO Peralatan", <Wrench className="w-5 h-5" />, "laporan-peralatan")),

        {
          id: "laporan-besar",
          name: "SO Besar",
          icon: <Warehouse className="w-5 h-5" />,
          expandKey: "besarOpen",
          children: [
            // Menu Besar Rutin (ambil dari API dengan code 'besar_rutin')
            ...(loadingCategories ? [{
              id: "laporan-besar-rutin",
              name: "Laporan Rutin",
              icon: <CalendarDays className="w-5 h-5" />,
              route: "/cashier/inventory/laporan/besar-rutin",
            }] : getCategoriesByCode(['besar_rutin'], "Laporan Rutin", <CalendarDays className="w-5 h-5" />, "laporan-besar-rutin")),

            // Menu Besar Khusus (ambil dari API dengan code 'besar_khusus')
            ...(loadingCategories ? [{
              id: "laporan-besar-khusus",
              name: "Laporan Khusus",
              icon: <Search className="w-5 h-5" />,
              route: "/cashier/inventory/laporan/besar-khusus",
            }] : getCategoriesByCode(['besar_khusus'], "Laporan Khusus", <Search className="w-5 h-5" />, "laporan-besar-khusus")),
          ],
        },
        {
          id: "riwayat",
          name: "Riwayat",
          icon: <History className="w-5 h-5" />,
          route: "/cashier/inventory/riwayat",
        },
      ],
    },
    {
      id: "cashflow",
      name: "Kas Masuk-Keluar",
      icon: <ArrowLeftRight className="w-5 h-5" />,
      // expandKey: "cashflowOpen", // tidak perlu, undefined saja
      route: "/cashier/cash-flow",
      children: [
        {
          id: "kas-masuk",
          name: "Kas Masuk",
          icon: <ArrowLeftRight className="w-5 h-5 rotate-180" />,
          // route: "/cashier/cash-in", // tambahkan route jika sudah ada halaman
        },
        {
          id: "kas-keluar",
          name: "Kas Keluar Out",
          icon: <ArrowLeftRight className="w-5 h-5" />,
          route: "/cashier/cash-flow",
        },
      ],
    },
    { id: "absensi", name: "Absensi", icon: <Clock className="w-5 h-5" />, route: "/cashier/absensi" },
    {
      id: "pengaturan",
      name: "Pengaturan",
      icon: <Settings className="w-5 h-5" />,
      route: "/cashier/pengaturan",
    },
    {
      id: "info-bantuan",
      name: "Info & Bantuan",
      icon: <CircleHelp className="w-5 h-5" />,
      route: "/cashier/info-bantuan",
    },
    // {
    //   id: "ganti-operator",
    //   name: "Ganti Operator",
    //   icon: "👤",
    //   route: "/cashier/ganti-operator",
    // },
  ];

  // Restore active menu and open parent dropdowns on mount (after menuItems is defined)
  useEffect(() => {
    if (loadingCategories) return; // Wait until categories are loaded

    const savedActiveMenu = localStorage.getItem("activeMenu");
    if (savedActiveMenu && savedActiveMenu !== activeMenu) {
      setActiveMenu(savedActiveMenu);

      // Auto-open parent dropdowns based on active menu
      menuItems.forEach((parent) => {
        if (parent.children) {
          const hasActiveChild = parent.children.some((child: MenuItemCfg) => {
            if (child.name === savedActiveMenu) return true;
            // Check nested children
            if (child.children) {
              return child.children.some((grandchild: MenuItemCfg) => grandchild.name === savedActiveMenu);
            }
            return false;
          });

          if (hasActiveChild && parent.expandKey) {
            // Open the parent dropdown
            const setterName = `set${parent.expandKey.charAt(0).toUpperCase()}${parent.expandKey.slice(1)}`;
            const setter = (expandState as any)[setterName];
            if (setter) setter(true);

            // Also check for nested dropdowns (e.g., SO Besar)
            parent.children.forEach((child: MenuItemCfg) => {
              if (child.children && child.expandKey) {
                const hasActiveGrandchild = child.children.some((grandchild: MenuItemCfg) => grandchild.name === savedActiveMenu);
                if (hasActiveGrandchild) {
                  const childSetterName = `set${child.expandKey.charAt(0).toUpperCase()}${child.expandKey.slice(1)}`;
                  const childSetter = (expandState as any)[childSetterName];
                  if (childSetter) childSetter(true);
                }
              }
            });
          }
        }
      });
    }
  }, [loadingCategories]); // Run after categories are loaded

  // Renderer generik untuk menu dan children
  const renderMenuItems = (items: MenuItemCfg[], level = 0) => {
    return items.map((item) => {
      const isOpen = item.expandKey
        ? (expandState as any)[item.expandKey]
        : undefined;
      const setOpen = item.expandKey
        ? (expandState as any)[
        `set${item.expandKey.charAt(0).toUpperCase()}${item.expandKey.slice(
          1
        )}`
        ]
        : undefined;
      const hasChildren =
        Array.isArray(item.children) && item.children.length > 0;

      // Check if this item or any of its children is active
      const isDirectlyActive = activeMenu === item.name;
      const isChildActive = hasChildren && item.children!.some((child: MenuItemCfg) => {
        if (activeMenu === child.name) return true;
        // Check nested children recursively
        if (child.children) {
          return child.children.some((grandchild: MenuItemCfg) => activeMenu === grandchild.name);
        }
        return false;
      });

      // Determine active state based on level and whether item has children
      // - Level 0 with children: active only if a child is selected
      // - Level 0 without children: active if directly selected
      // - Level > 0: active if directly selected
      const isActive = level === 0
        ? (hasChildren ? isChildActive : isDirectlyActive)
        : isDirectlyActive;

      const showWarning = (() => {
        switch (item.id) {
          case "absensi":
            return attendanceWarning !== "none";
          default:
            return false;
        }
      })();

      const handleClick = () => {
        if (item.onClick) return item.onClick();
        if (hasChildren && setOpen) {
          // Toggle dropdown without setting active state for parent
          setOpen(!isOpen);
          return;
        }
        if (item.route) {
          try {
            const willNavigate = navigateWithConfirmation(item.route);
            if (willNavigate) {
              setActiveMenu(item.name);
              setIsPageLoading(true);
            }
          } catch { }
          return;
        }
        setActiveMenu(item.name);
      };

      // Styles - Different for parent (level 0) vs children (level > 0)
      const isParentLevel = level === 0;

      // Parent styling
      const parentActiveBg = isDarkMode ? "bg-[#0f2744]" : "bg-sky-50";
      const parentActiveText = isDarkMode ? "text-sky-400 font-semibold" : "text-sky-500 font-semibold";
      const parentInactiveText = isDarkMode
        ? "text-slate-400 font-normal hover:bg-[#263548]"
        : "text-slate-600 font-normal hover:bg-slate-50";

      // Child styling - no background, only text/icon color change
      const childActiveText = isDarkMode ? "text-sky-400 font-normal" : "text-sky-500 font-normal";
      const childInactiveText = isDarkMode
        ? "text-slate-400 font-normal hover:text-slate-200"
        : "text-slate-600 font-normal hover:text-slate-800";

      // Apply appropriate styles based on level
      const activeTextClass = isParentLevel ? parentActiveText : childActiveText;
      const inactiveTextClass = isParentLevel ? parentInactiveText : childInactiveText;
      const activeBgClass = isParentLevel ? parentActiveBg : "";

      // Icon coloring - should match the active state
      const iconClass = isActive
        ? isDarkMode ? "text-sky-400" : "text-sky-500"
        : isDarkMode ? "text-slate-400" : "text-slate-500";

      // Padding adjustments
      const paddingClass = sidebarOpen
        ? "py-2.5 px-3"
        : "py-2.5 px-2 justify-center";

      const caret = hasChildren ? (
        <svg
          className={`w-4 h-4 transform transition-transform duration-300 ml-auto ${isOpen ? "rotate-180" : ""
            } ${sidebarOpen ? "opacity-100" : "opacity-0"} ${isActive
              ? isDarkMode ? "text-sky-400" : "text-sky-500"
              : isDarkMode ? "text-slate-500" : "text-slate-400"
            }`}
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
      ) : null;

      return (
        <div key={item.id} className="relative">
          <button
            onClick={handleClick}
            className={`w-full flex items-center transition-all duration-200 ease-in-out rounded-lg cursor-pointer ${paddingClass} ${isActive
              ? `${activeBgClass} ${activeTextClass}`
              : inactiveTextClass
              } relative group`}
            title={!sidebarOpen ? item.name : undefined}
          >
            <div className={`flex items-center ${sidebarOpen ? "gap-3" : "justify-center w-full"}`}>
              {/* Icon Container */}
              <div className={`relative flex items-center justify-center transition-colors duration-200`}>
                {/* Icon */}
                {React.isValidElement(item.icon)
                  ? React.cloneElement(item.icon as React.ReactElement<any>, { className: `w-5 h-5 ${iconClass}` })
                  : <span className={iconClass}>{item.icon}</span>
                }

                {/* Warning Dot */}
                <span
                  className={
                    `absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-white z-[60] transform transition-all duration-300 ease-out ` +
                    (showWarning
                      ? `opacity-100 scale-100 animate-pulse`
                      : `opacity-0 scale-0`) +
                    " " +
                    (item.id === "absensi"
                      ? (attendanceWarning === "needCheckIn"
                        ? "bg-red-500"
                        : "bg-amber-500")
                      : "bg-amber-500")
                  }
                ></span>
              </div>

              {/* Text Label */}
              <span
                className={`text-[14px] leading-none ${sidebarOpen ? "block" : "hidden"} truncate transition-opacity duration-300`}
              >
                {item.name}
              </span>
            </div>

            {/* Caret / Arrow */}
            {sidebarOpen && caret}
          </button>

          {/* Submenu with Tree Lines */}
          {hasChildren && (
            <div
              className={`overflow-hidden transition-[max-height] duration-500 ease-in-out ${isOpen ? "max-h-[800px]" : "max-h-0"
                }`}
            >
              <div
                className={`relative mt-1 space-y-1 ${!sidebarOpen ? "hidden" : `ml-5 pl-4 border-l-2 ${isDarkMode ? "border-slate-600" : "border-slate-100"}`}`}
              >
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
      // Reset semua dropdown saat pindah halaman
      setInventoryOpen(false);
      setLaporanOpen(false);
      setBesarOpen(false);
      setRiwayatOpen(false);
      setDataMasterOpen(false);

      // Trigger page loading state for smooth transition
      setIsPageLoading(true);

      // Add fade-out animation before navigation
      setTimeout(() => {
        setActiveMenu(menuName);
        setDisplayedSection(menuName);
        setCurrentSection(menuName);
        if (typeof window !== "undefined") {
          localStorage.setItem("currentSection", menuName);
          localStorage.setItem("activeMenu", menuName);
          localStorage.setItem("displayedSection", menuName);
        }
        let target = "/cashier";
        if (menuName === "Inventori") target = "/cashier/inventory";
        else if (menuName === "Kas Masuk-Keluar")
          target = "/cashier/cash-flow";
        else if (menuName === "Pengaturan") target = "/cashier/pengaturan";
        else if (menuName === "Point of Sale") target = "/cashier/POS";
        else if (menuName === "Transaksi") target = "/cashier/transaksi";
        else if (menuName === "Absensi") target = "/cashier/absensi";
        else if (menuName === "Customer Facing Display")
          target = "/cashier/CFD";
        // else if (menuName === "Ganti Operator")
        //   target = "/cashier/ganti-operator";
        else if (menuName === "Data Master") target = "/cashier/data-master";
        else if (menuName !== "Point of Sale")
          target = `/cashier?section=${encodeURIComponent(menuName)}`;
        router.push(target);
      }, 150); // Wait for fade-out animation
    } catch { }
  };

  return (
    <>
      {/* Mobile Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-[390] sm:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}
      <div
        className={`${sidebarOpen ? "w-60 lg:w-72" : "w-16"
          } fixed left-0 top-0 z-[400] transition-all duration-300 ease-smooth shadow-lg lg:z-[400] h-screen overflow-hidden ${!sidebarOpen ? "hidden sm:block" : ""
          } ${isDarkMode
            ? "bg-[#1e293b] border-r border-[#334155]"
            : "bg-white"
          }`}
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
          {/* Sidebar Header - White Section */}
          <SidebarUser sidebarOpen={sidebarOpen} setSidebarOpen={setSidebarOpen} />

          {/* Sidebar Menu */}
          <div className={`flex-1 overflow-hidden flex flex-col min-h-0 ${isDarkMode ? "bg-[#1e293b]" : "bg-white"
            }`}>
            <div className="flex-1 p-2 pt-0 lg:p-4 lg:pt-0 space-y-1 overflow-y-auto overflow-x-hidden scrollbar-hide scroll-smooth">
              {renderMenuItems(menuItems)}
            </div>
            {/* Bluetooth Status Indicator */}
            <div
              className={`px-2 lg:px-4 py-2 border-t border-b flex justify-center transition-all duration-300 ease-in-out ${isDarkMode ? "border-[#334155]" : "border-gray-200"
                }`}
            >
              <div
                className={`flex items-center ${sidebarOpen ? "space-x-2" : "justify-center"
                  }`}
              >
                <div
                  className={`w-3 h-3 rounded-full ${bluetoothStatus === "connected"
                    ? "bg-green-500"
                    : bluetoothStatus === "connecting" ||
                      bluetoothStatus === "reconnecting"
                      ? "bg-yellow-500 animate-pulse"
                      : "bg-red-500 animate-blink-1_5s"
                    }`}
                  title={
                    bluetoothStatus === "connected"
                      ? "Printer Terhubung"
                      : bluetoothStatus === "connecting" ||
                        bluetoothStatus === "reconnecting"
                        ? "Menghubungkan..."
                        : "Printer Belum Terhubung"
                  }
                ></div>

                {sidebarOpen && (
                  <span className={`text-xs font-medium ${isDarkMode ? "text-slate-400" : "text-gray-600"
                    }`}>
                    {bluetoothStatus === "connected"
                      ? "Printer Terhubung"
                      : bluetoothStatus === "connecting" ||
                        bluetoothStatus === "reconnecting"
                        ? "Menghubungkan..."
                        : "Printer Belum Terhubung"}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
