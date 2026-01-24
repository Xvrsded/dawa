"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useCashierState } from "./StateContext";
import { useAuth } from "../contexts/AuthContext";
import SidebarUser from "./SidebarUser";
import ResetFitur from "../ResetFitur/ResetFitur";
import {
  connectionService,
  ConnectionState,
} from "./utils/bluetoothConnectionService";

type WarningCtx = {
  stockOpnameWarnings: any;
  fromWhatsAppAck: any;
  isAcknowledgedForCurrentDate: (t: "bahan" | "alat" | "besar") => boolean;
  inventoryOpen: boolean;
  laporanOpen: boolean;
  besarOpen: boolean;
};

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
  warning?: (ctx: WarningCtx) => boolean;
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
  } = useCashierState();
  const router = useRouter();

  // Bluetooth connection status state
  const [bluetoothStatus, setBluetoothStatus] =
    useState<ConnectionState>("idle");

  const [attendanceWarning, setAttendanceWarning] = useState<
    "none" | "needCheckIn" | "needCheckOut"
  >("none");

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
        const [outH, outM] = outlet.schedule_out.split(":").map((x) => Number(x) || 0);
        const inMinutes = inH * 60 + inM;
        const outMinutes = outH * 60 + outM;
        const isCrossMidnight = outMinutes <= inMinutes;

        const nowMinutes = now.getHours() * 60 + now.getMinutes();

        let baseDateForSchedule = new Date(now);
        if (nowMinutes < inMinutes) {
          baseDateForSchedule.setDate(baseDateForSchedule.getDate() - 1);
        }

        const scheduleInToday = parseScheduleTime(
          baseDateForSchedule,
          outlet.schedule_in
        );
        const scheduleOutTodayRaw = parseScheduleTime(
          baseDateForSchedule,
          outlet.schedule_out
        );
        const scheduleOutToday = new Date(scheduleOutTodayRaw);

        // Jika jadwal melewati tengah malam, jadikan schedule_out di hari berikutnya
        if (isCrossMidnight) {
          scheduleOutToday.setDate(scheduleOutToday.getDate() + 1);
        }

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
        } else if (
          !todayRecord.check_out_time &&
          now >= scheduleOutToday &&
          now < lastCheckinTime
        ) {
          // Sudah check-in tapi belum check-out setelah jadwal pulang dan sebelum 1 jam terakhir menjelang S2 → indikator kuning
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
    { id: "pos", name: "Point of Sale", icon: "💼", route: "/cashier/POS" },
    {
      id: "transaksi",
      name: "Transaksi",
      icon: "💰",
      expandKey: "riwayatOpen",
      children: [
        {
          id: "transaksi-pelanggan",
          name: "Pelanggan",
          icon: "🛍️",
          route: "/cashier/transaksi/transaksi-pelanggan",
        },
        {
          id: "transaksi-suplayer",
          name: "Central Warehouse",
          icon: "🚚",
          route: "/cashier/transaksi/transaksi-suplayer",
        },
      ],
    },
    {
      id: "inventori",
      name: "Inventori",
      icon: "📦",
      expandKey: "inventoryOpen",
      children: [
        {
          id: "laporan",
          name: "Laporan",
          icon: "📊",
          expandKey: "laporanOpen",
          children: [
            {
              id: "laporan-bahan",
              name: "Stock Opname Bahan Baku",
              icon: "🧾",
              route: "/cashier/inventory?section=laporan.bahan",
            },
            {
              id: "laporan-alat",
              name: "Stock Opname Peralatan",
              icon: "🧰",
              route: "/cashier/inventory?section=laporan.alat",
            },
            {
              id: "laporan-besar",
              name: "Stock Opname Besar",
              icon: "🏭",
              expandKey: "besarOpen",
              children: [
                {
                  id: "laporan-besar-rutin",
                  name: "Laporan Rutin",
                  icon: "🗓️",
                  route: "/cashier/inventory?section=laporan.besar-rutin",
                },
                {
                  id: "laporan-besar-khusus",
                  name: "Laporan Khusus",
                  icon: "🔍",
                  route: "/cashier/inventory?section=laporan.besar-khusus",
                },
              ],
            },
          ],
        },
        {
          id: "riwayat",
          name: "Riwayat",
          icon: "🗂️",
          route: "/cashier/inventory/riwayat",
        },
      ],
    },
    {
      id: "cashflow",
      name: "Kas Masuk-Keluar",
      icon: "💵",
      route: "/cashier/cash-flow",
    },
    { id: "absensi", name: "Absensi", icon: "🕒", route: "/cashier/absensi" },
    {
      id: "pengaturan",
      name: "Pengaturan",
      icon: "⚙️",
      route: "/cashier/pengaturan",
    },
    {
      id: "info-bantuan",
      name: "Info & Bantuan",
      icon: "❓",
      route: "/cashier/info-bantuan",
    },
    // {
    //   id: "ganti-operator",
    //   name: "Ganti Operator",
    //   icon: "👤",
    //   route: "/cashier/ganti-operator",
    // },
    // {
    //   id: "data-master",
    //   name: "Data Master",
    //   icon: "💾",
    //   expandKey: "dataMasterOpen",
    //   children: [
    //     { id: "dm-user", name: "User", icon: "👥", route: "/cashier/data-master/user" },
    //     { id: "dm-roles", name: "Roles", icon: "🧩", route: "/cashier/data-master/roles" },
    //     { id: "dm-permissions", name: "Permissions", icon: "🔐", route: "/cashier/data-master/permissions" },
    //     { id: "dm-tenant", name: "Tenant", icon: "🏢", route: "/cashier/data-master/tenant" },
    //   ],
    // },
  ];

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
      const isActive = activeMenu === item.name;
      const showWarning = (() => {


        switch (item.id) {

          case "absensi":
            return attendanceWarning !== "none";
          default:
            return false;
        }
      })();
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
          // Direct navigate for leaf items (jangan tutup/collapse sidebar otomatis)
          try {
            setIsPageLoading(true);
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
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M19 9l-7 7-7-7"
          />
        </svg>
      ) : null;

      return (
        <div key={item.id} style={indentStyle}>
          <button
            onClick={handleClick}
            className={`w-full flex items-center justify-between ${
              sidebarOpen ? "space-x-2 px-1 lg:px-2" : "px-2 lg:px-3"
            } py-2 lg:py-2 rounded-lg text-left transition-all duration-300 ease-smooth cursor-pointer ${
              isActive
                ? "bg-blue-50 text-[#1283e3]"
                : "text-gray-700 hover:bg-gray-50"
            }`}
            title={!sidebarOpen ? item.name : undefined}
          >
            <div
              className={`flex items-center ${
                sidebarOpen ? "space-x-2" : "justify-center w-full"
              }`}
            >
              <div className="relative flex items-center justify-center w-5">
                <span className={`text-gray-600`}>{item.icon}</span>
                <span
                  className={
                    `absolute -top-1 -left-1 w-3 h-3 rounded-full z-[60] transform transition-all duration-300 ease-out ` +
                    (showWarning
                      ? `opacity-100 scale-100 animate-blink-1_5s`
                      : `opacity-0 scale-75`) +
                    " " +
                    (item.id === "absensi"
                      ? attendanceWarning === "needCheckIn"
                        ? "bg-red-500"
                        : "bg-yellow-500"
                      : "bg-yellow-500")
                  }
                ></span>
              </div>
              <span
                className={`font-semibold text-sm lg:text-base ${
                  sidebarOpen ? "block" : "hidden"
                } truncate`}
                style={{ fontSize: fontSizePx }}
              >
                {item.name}
              </span>
            </div>
            {caret}
          </button>

          {hasChildren && (
            <div
              className={`${
                sidebarOpen ? "pl-0 pr-2" : "pl-0 pr-0"
              } mt-1 overflow-hidden transition-[max-height] duration-500 ease-in-out ${
                isOpen ? "max-h-[600px]" : "max-h-0"
              }`}
            >
              <div
                className={`${sidebarOpen ? "ml-0" : "ml-0"} mt-0.5 space-y-1 ${
                  !sidebarOpen ? "dropdown-collapsed-box" : ""
                }`}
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
        else if (menuName === "Ganti Operator")
          target = "/cashier/ganti-operator";
        else if (menuName === "Data Master") target = "/cashier/data-master";
        else if (menuName !== "Point of Sale")
          target = `/cashier?section=${encodeURIComponent(menuName)}`;
        router.push(target);
      }, 150); // Wait for fade-out animation
    } catch {}
  };

  return (
    <div
      className={`${
        sidebarOpen ? "w-80" : "w-16"
      } fixed left-0 top-0 z-50 transition-all duration-300 ease-smooth bg-white shadow-lg lg:z-auto h-screen overflow-hidden ${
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

        {/* Bluetooth Status Indicator */}
        <div
          className={`px-2 lg:px-4 py-2 border-b border-gray-200 flex justify-center transition-all duration-300 ease-in-out`}
        >
          <div
            className={`flex items-center ${
              sidebarOpen ? "space-x-2" : "justify-center"
            }`}
          >
            <div
              className={`w-3 h-3 rounded-full ${
                bluetoothStatus === "connected"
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
              <span className="text-xs text-gray-600 font-medium">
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
