"use client";

import React, { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { fetchMaintenanceJobs, fetchMaintenanceJobTechnicians, fetchOutletAttendance, fetchMonitoringTransactionSummary, fetchMonitoringOutletPerformance } from "../services/database";
import {
  Clock,
  AlertTriangle,
  CheckCircle,
  Wrench,
  ShoppingCart,
  Activity,
  ArrowUpRight,
  MapPin,
} from "lucide-react";

const DawaMonitoring: React.FC = () => {
  const router = useRouter();
  const [currentTime, setCurrentTime] = useState<Date>(new Date());
  const [latestUpdate, setLatestUpdate] = useState<Date>(new Date());
  const lastMaintenanceSigRef = useRef<string>("");
  const lastPurchasingSigRef = useRef<string>("");
  const lastLowStockSigRef = useRef<string>("");
  const lastLowStockOutletSigRef = useRef<string>("");
  const [totalPoToday, setTotalPoToday] = useState<number>(0);
  const [poChangePercent, setPoChangePercent] = useState<number | null>(null);
  const [totalMaintenanceTickets, setTotalMaintenanceTickets] = useState<number>(0);
  const [urgentMaintenanceTickets, setUrgentMaintenanceTickets] = useState<number>(0);
  const [stockAlerts, setStockAlerts] = useState<
    { item: string; stock: number; region: string; status: string }[]
  >([]);
  const [stockAlertsOutlet, setStockAlertsOutlet] = useState<
    { item: string; stock: number; region: string; status: string }[]
  >([]);

  const [purchasingQueue, setPurchasingQueue] = useState<
    {
      id: string;
      outlet: string;
      item: string;
      qty: number;
      status: string;
      time: string;
    }[]
  >([]);
  const [stockAlertsError, setStockAlertsError] = useState<string | null>(null);
  const [stockAlertsOutletError, setStockAlertsOutletError] = useState<string | null>(null);
  const [outletPerformance, setOutletPerformance] = useState<
    {
      outlet_id: string;
      outlet_name: string;
      omzet: number;
    }[]
  >([]);
  const [maintenanceQueue, setMaintenanceQueue] = useState<
    {
      id: string;
      outlet: string;
      issue: string;
      priority: string;
      tech: string;
    }[]
  >([]);
  const [outletAttendance, setOutletAttendance] = useState<
    {
      id: string;
      outletName: string;
      nama: string;
      tanggal: string;
      jamMasuk: string;
      jamPulang: string;
      status: string;
    }[]
  >([]);

  const handleMonitoringLogout = () => {
    try {
      if (typeof window !== "undefined") {
        localStorage.removeItem("monitoring_access_granted");
      }
    } catch {
      // ignore localStorage errors
    }
    router.replace("/login?monitoring=1");
  };

  // Guard: pastikan akses monitoring lewat PIN di halaman login
  useEffect(() => {
    if (typeof window === "undefined") return;

    const granted = localStorage.getItem("monitoring_access_granted");
    if (granted !== "1") {
      router.replace("/login?monitoring=1");
    }
  }, [router]);

  // Efek jam digital real-time
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Format tanggal dan waktu
  const formatTime = (date: Date) => {
    return date.toLocaleTimeString("id-ID", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  };

  const formatDate = (date: Date) => {
    return date.toLocaleDateString("id-ID", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  };

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      maximumFractionDigits: 0,
    }).format(value || 0);
  };

  // // Mock Data: Antrian Purchasing
  // const purchasingQueue = [
  //   {
  //     id: "REQ-9012",
  //     outlet: "Outlet Jakarta Selatan 04",
  //     item: "Madu Habbatussauda 500gr",
  //     qty: 50,
  //     status: "URGENT",
  //     time: "08:15",
  //     type: "Restock",
  //   },
  //   {
  //     id: "REQ-9013",
  //     outlet: "Outlet Bekasi Barat 01",
  //     item: "Sari Kurma Premium",
  //     qty: 120,
  //     status: "PENDING",
  //     time: "08:30",
  //     type: "Restock",
  //   },
  //   {
  //     id: "REQ-9014",
  //     outlet: "Outlet Bandung Dago",
  //     item: "Zaitun Extra Virgin",
  //     qty: 30,
  //     status: "PROCESSING",
  //     time: "09:05",
  //     type: "Special",
  //   },
  //   {
  //     id: "REQ-9015",
  //     outlet: "Outlet Depok Margonda",
  //     item: "Herbal Batuk Anak",
  //     qty: 200,
  //     status: "URGENT",
  //     time: "09:12",
  //     type: "Restock",
  //   },
  //   {
  //     id: "REQ-9016",
  //     outlet: "Outlet Tangerang Kota",
  //     item: "Vitamin C 1000mg",
  //     qty: 100,
  //     status: "SHIPPED",
  //     time: "09:45",
  //     type: "Restock",
  //   },
  //   {
  //     id: "REQ-9017",
  //     outlet: "Outlet Bogor Tengah",
  //     item: "Masker Medis Box",
  //     qty: 50,
  //     status: "PENDING",
  //     time: "10:00",
  //     type: "Restock",
  //   },
  //   {
  //     id: "REQ-9018",
  //     outlet: "Outlet Surabaya Gubeng",
  //     item: "Propolis Diamond",
  //     qty: 15,
  //     status: "PROCESSING",
  //     time: "10:15",
  //     type: "Special",
  //   },
  // ];

  // Data: Antrian Maintenance (di-load dari database)

  // Mock Data: Warehouse Status
  const getStockStatus = (qty: number) => {
    if (qty <= 0) return "EMPTY";
    if (qty <= 5) return "CRITICAL";
    return "LOW";
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "URGENT":
        return "text-red-500 animate-pulse font-bold";
      case "CRITICAL":
        return "text-red-500 animate-pulse font-bold";
      case "PENDING":
        return "text-amber-400";
      case "HIGH":
        return "text-amber-400";
      case "PROCESSING":
        return "text-blue-400";
      case "SHIPPED":
        return "text-green-400";
      case "MEDIUM":
        return "text-blue-300";
      case "LOW":
        return "text-gray-400";
      case "EMPTY":
        return "bg-red-900 text-white px-2 rounded";
      default:
        return "text-gray-300";
    }
  };

  const toDisplayStatus = (verificationStatus: string | null | undefined) => {
    const raw = (verificationStatus || "pending").toLowerCase();
    if (raw === "diverifikasi") return "SHIPPED";
    if (raw === "complain") return "URGENT";
    return "PENDING";
  };

  const formatDateTimeShort = (ts: any) => {
    if (!ts) return "-";
    const d = new Date(ts);
    if (Number.isNaN(d.getTime())) return "-";
    return d.toLocaleString("id-ID", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
      timeZone: "Asia/Jakarta",
    });
  };

  useEffect(() => {
    const loadMaintenanceData = async () => {
      try {
        const today = new Date();
        const todayStr = today.toISOString().split("T")[0];

        const [jobs, jobTechGroups, attendanceResp, txSummary, outletPerfResp] =
          await Promise.all([
            fetchMaintenanceJobs(),
            fetchMaintenanceJobTechnicians(),
            fetchOutletAttendance({ start: todayStr, end: todayStr }),
            fetchMonitoringTransactionSummary(),
            fetchMonitoringOutletPerformance({ limit: 20 }),
          ]);

        const techMap = new Map<string, string>();

        // jobTechGroups: [{ maintenance_job_id, technicians: [{ technician_id, technician_name }] }]
        for (const group of jobTechGroups || []) {
          const names = Array.isArray(group.technicians)
            ? group.technicians
                .map((t: any) => t.technician_name)
                .filter((n: string | null | undefined) => !!n)
            : [];

          techMap.set(
            group.maintenance_job_id,
            names.length > 0 ? names.join(", ") : "Pending"
          );
        }

        const mapped = (jobs || [])
          .filter((job: any) => !job.archived)
          .map((job: any) => ({
            id: job.id, // ticket id dari kolom id
            outlet: job.outlet_name || job.outlet_id || "-", // lokasi dari outlet_id/outlet_name
            issue: job.title || job.description || "-", // masalah dari title/description
            priority: job.priority || "-", // prioritas dari kolom priority
            tech: techMap.get(job.id) || "Pending", // teknisi dari tabel relasi
          }));

        setMaintenanceQueue(mapped);
        setTotalMaintenanceTickets(mapped.length);

        const urgentCount = mapped.filter(
          (m: { priority: string }) => (m.priority || "").toUpperCase() === "HIGH"
        ).length;
        setUrgentMaintenanceTickets(urgentCount);

        const attendanceData = (attendanceResp?.data || [])
          .slice(0, 10)
          .map((row: any) => ({
            id: row.id,
            outletName: row.outletName || row.outlet_name || "-",
            nama: row.nama || "-",
            tanggal: row.tanggal || "",
            jamMasuk: row.jamMasuk || row.jam_masuk || "",
            jamPulang: row.jamPulang || row.jam_pulang || "",
            status: row.status || "",
          }));

        setOutletAttendance(attendanceData);

        const todayCount = typeof txSummary?.today === "number" ? txSummary.today : 0;
        const yesterdayCount =
          typeof txSummary?.yesterday === "number" ? txSummary.yesterday : 0;

        setTotalPoToday(todayCount);

        if (yesterdayCount > 0) {
          const change = ((todayCount - yesterdayCount) / yesterdayCount) * 100;
          setPoChangePercent(change);
        } else {
          setPoChangePercent(null);
        }

        const outletPerfData = Array.isArray(outletPerfResp?.data)
          ? outletPerfResp.data
          : [];
        setOutletPerformance(outletPerfData);
      } catch (error) {
        console.error("Failed to load maintenance data for monitoring:", error);
      }
    };

    loadMaintenanceData();

    const intervalId = window.setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      loadMaintenanceData();
    }, 60000);

    const onVisibilityChange = () => {
      if (document.hidden) return;
      loadMaintenanceData();
    };
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, []);

  useEffect(() => {
    const loadLowStockOutlet = async () => {
      try {
        setStockAlertsOutletError(null);
        const res = await fetch("/api/monitoring/low-stock?limit=50");
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = await res.json().catch(() => null);

        if (json?.success === false) {
          throw new Error(json?.error || "Failed to fetch low stock outlet data");
        }
        const data = Array.isArray(json?.data) ? json.data : [];

        setStockAlertsOutlet(
          data.map((row: any) => {
            const qty = Number(row.qty || 0);
            return {
              item: row.item_name || "-",
              stock: qty,
              region: row.warehouse_name || "-",
              status: getStockStatus(qty),
            };
          })
        );

        const lowStockSig = JSON.stringify(
          data
            .map((row: any) => [row.item_id || row.item_name, Number(row.qty || 0), row.warehouse_id || row.warehouse_name])
            .slice(0, 50)
        );
        if (lowStockSig !== lastLowStockOutletSigRef.current) {
          lastLowStockOutletSigRef.current = lowStockSig;
          setLatestUpdate(new Date());
        }
      } catch (err) {
        console.error("Failed to load low stock outlet warnings:", err);
        setStockAlertsOutletError(err instanceof Error ? err.message : "Failed to fetch low stock outlet data");
        setStockAlertsOutlet([]);
      }
    };

    loadLowStockOutlet();

    const intervalId = window.setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      loadLowStockOutlet();
    }, 60000);

    const onVisibilityChange = () => {
      if (document.hidden) return;
      loadLowStockOutlet();
    };
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, []);

  useEffect(() => {
    const loadPurchasingQueue = async () => {
      try {
        const res = await fetch("/api/monitoring/pending-outlet-shipment?limit=20", {
          cache: "no-store",
        });
        const json = await res.json().catch(() => null);

        if (!res.ok || json?.success === false) {
          setPurchasingQueue([]);
          return;
        }

        const rows = Array.isArray(json?.data) ? json.data : [];
        const mapped = rows.map((r: any) => ({
          id: r.warehouse_sale_item_id || r.warehouse_sale_id || r.id,
          outlet: r.outlet_name || r.outlet_id || "-",
          item: r.item_name || r.item_id || "-",
          qty: Number(r.qty || 0),
          status: toDisplayStatus(r.verification_status),
          time: formatDateTimeShort(r.created_at),
        }));
        setPurchasingQueue(mapped);

        const purchasingSig = JSON.stringify(
          mapped.map((m: any) => [m.id, m.qty, m.status, m.time]).slice(0, 20)
        );
        if (purchasingSig !== lastPurchasingSigRef.current) {
          lastPurchasingSigRef.current = purchasingSig;
          setLatestUpdate(new Date());
        }
      } catch (e) {
        console.error("Failed to load purchasing queue:", e);
        setPurchasingQueue([]);
      }
    };

    loadPurchasingQueue();

    const intervalId = window.setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      loadPurchasingQueue();
    }, 60000);

    const onVisibilityChange = () => {
      if (document.hidden) return;
      loadPurchasingQueue();
    };
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, []);

  useEffect(() => {
    const loadLowStock = async () => {
      try {
        setStockAlertsError(null);
        const res = await fetch("/api/monitoring/low-stock-warehouse?limit=50");
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = await res.json().catch(() => null);

        if (json?.success === false) {
          throw new Error(json?.error || "Failed to fetch low stock data");
        }
        const data = Array.isArray(json?.data) ? json.data : [];

        setStockAlerts(
          data.map((row: any) => {
            const qty = Number(row.qty || 0);
            return {
              item: row.item_name || "-",
              stock: qty,
              region: row.warehouse_name || "-",
              status: getStockStatus(qty),
            };
          })
        );
      } catch (err) {
        console.error("Failed to load low stock warnings:", err);
        setStockAlertsError(err instanceof Error ? err.message : "Failed to fetch low stock data");
        setStockAlerts([]);
      }
    };

    loadLowStock();

    const intervalId = window.setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      loadLowStock();
    }, 60000);

    const onVisibilityChange = () => {
      if (document.hidden) return;
      loadLowStock();
    };
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, []);

  const highPriorityCount = maintenanceQueue.filter(
    (row) => (row.priority || "").toUpperCase() === "HIGH"
  ).length;

  const poChangeText = poChangePercent === null
    ? "vs kemarin"
    : `${poChangePercent >= 0 ? "+" : ""}${poChangePercent.toFixed(1)}% vs kemarin`;

  const poChangeClass =
    poChangePercent === null
      ? "text-slate-400"
      : poChangePercent >= 0
      ? "text-green-400"
      : "text-red-400";

  const isMaintenanceHighLoad = urgentMaintenanceTickets > 10;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-200 font-mono p-3 sm:p-4 flex flex-col gap-4 overflow-x-hidden selection:bg-green-900">
      {/* --- HEADER SECTION --- */}
      <header className="flex flex-col md:flex-row md:justify-between md:items-center gap-4 border-b-4 border-emerald-600 pb-4 bg-slate-900/50 p-4 rounded-lg shadow-lg">
        <div className="flex items-center gap-3 sm:gap-4">
          <div className="w-12 h-12 sm:w-16 sm:h-16 bg-emerald-600 rounded flex items-center justify-center shadow-[0_0_15px_rgba(5,150,105,0.6)]">
            <Activity size={40} className="text-white" />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold tracking-wider text-emerald-400 uppercase leading-tight">
              Sprint Dashboard - DAWA
            </h1>
            <p className="text-slate-400 text-sm sm:text-base lg:text-lg uppercase tracking-widest">
              Pusat Kendali Operasional
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleMonitoringLogout}
          className="mt-2 md:mt-0 inline-flex items-center justify-center px-3 py-1.5 rounded-md border border-slate-600 text-xs sm:text-sm font-semibold text-slate-200 hover:bg-slate-800 transition-colors self-start md:self-auto"
        >
          Logout Monitoring
        </button>
        <div className="text-left md:text-right">
          <div className="text-3xl sm:text-4xl lg:text-6xl font-bold text-white tracking-widest tabular-nums leading-none break-words">
            {formatTime(currentTime)}
          </div>
          <div className="text-sm sm:text-base lg:text-xl text-emerald-500 uppercase font-semibold mt-1">
            {formatDate(currentTime)}
          </div>
        </div>
      </header>

      {/* --- KPI CARDS (HEADS UP DISPLAY) --- */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-2 gap-3 sm:gap-4 h-auto md:h-32">
        <div className="bg-slate-900 border-l-4 border-blue-500 p-3 sm:p-4 rounded shadow flex flex-col justify-between">
          <div className="flex justify-between items-start gap-2">
            <span className="text-slate-400 uppercase text-xs sm:text-sm">Total PO Hari Ini</span>
            <ShoppingCart className="text-blue-500" />
          </div>
          <div className="text-2xl sm:text-3xl lg:text-4xl font-bold text-white">
            {totalPoToday.toLocaleString("id-ID")}
          </div>
          <div className={`text-[10px] sm:text-xs flex items-center gap-1 ${poChangeClass}`}>
            <ArrowUpRight size={12} /> {poChangeText}
          </div>
        </div>

        <div className="bg-slate-900 border-l-4 border-red-500 p-3 sm:p-4 rounded shadow flex flex-col justify-between">
          <div className="flex justify-between items-start gap-2">
            <span className="text-slate-400 uppercase text-xs sm:text-sm">Tiket Maintenance</span>
            <Wrench className="text-red-500" />
          </div>
          <div className="text-2xl sm:text-3xl lg:text-4xl font-bold text-white">
            {totalMaintenanceTickets}
          </div>
          <div className="text-[10px] sm:text-xs text-red-400 flex items-center gap-1">
            {isMaintenanceHighLoad ? (
              <>
                <ArrowUpRight size={12} /> High Load
              </>
            ) : (
              <>
                <CheckCircle size={12} /> Normal Load
              </>
            )}
          </div>
        </div>
      </div>

      {/* --- MAIN CONTENT SPLIT --- */}
      <div className="flex flex-col gap-4 flex-grow">
        {/* SECTION 1: PURCHASING / PROCUREMENT QUEUE */}
        <div className="flex-grow bg-slate-900 rounded-lg border border-slate-800 p-3 sm:p-4 shadow-xl flex flex-col min-h-[220px]">
          <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-2 mb-4 border-b border-slate-700 pb-2">
            <h2 className="text-xl sm:text-2xl font-bold text-blue-400 uppercase flex items-center gap-2">
              <ShoppingCart size={24} /> live Pending Pengiriman Ke Outlet.
            </h2>
            <span className="px-2 sm:px-3 py-1 bg-blue-900/50 text-blue-200 text-xs sm:text-sm rounded border border-blue-800 animate-pulse self-start sm:self-auto">
              Live Feed
            </span>
          </div>

          <div className="relative flex-grow overflow-x-auto overflow-y-hidden">
            <table className="w-full min-w-[600px] text-left border-collapse">
              <thead>
                <tr className="text-slate-500 uppercase text-xs sm:text-sm border-b border-slate-700">
                  <th className="p-2 sm:p-3">Waktu</th>
                  <th className="p-2 sm:p-3">Outlet ID</th>
                  <th className="p-2 sm:p-3">Item Request</th>
                  <th className="p-2 sm:p-3 text-center">Qty</th>
                  <th className="p-2 sm:p-3 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="text-sm sm:text-base lg:text-lg">
                {purchasingQueue.map((row, idx) => (
                  <tr
                    key={idx}
                    className="border-b border-slate-800/50 hover:bg-slate-800/50 transition-colors"
                  >
                    <td className="p-2 sm:p-3 font-mono text-slate-400 whitespace-nowrap">{row.time}</td>
                    <td className="p-2 sm:p-3 font-bold text-white whitespace-nowrap">{row.outlet}</td>
                    <td className="p-2 sm:p-3 text-slate-300">{row.item}</td>
                    <td className="p-2 sm:p-3 text-center font-mono text-slate-300 whitespace-nowrap">{row.qty}</td>
                    <td
                      className={`p-2 sm:p-3 text-right font-bold tracking-wider whitespace-nowrap ${getStatusColor(
                        row.status
                      )}`}
                    >
                      {row.status}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {/* Gradient Overlay for "more items below" effect */}
            <div className="absolute bottom-0 left-0 w-full h-12 bg-gradient-to-t from-slate-900 to-transparent" />
          </div>
        </div>

        {/* SECTION 2: MAINTENANCE / FACILITY TICKETS */}
        <div className="h-auto md:h-1/3 bg-slate-900 rounded-lg border border-slate-800 p-3 sm:p-4 shadow-xl flex flex-col">
          <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-2 mb-4 border-b border-slate-700 pb-2">
            <h2 className="text-xl sm:text-2xl font-bold text-rose-400 uppercase flex items-center gap-2">
              <Wrench size={24} /> Maintenance / Teknisi
            </h2>
            <span className="text-rose-400 text-xs sm:text-sm font-bold self-start sm:self-auto">
              {highPriorityCount} HIGH PRIORITY ISSUES
            </span>
          </div>

          <div
            className={`overflow-x-auto ${
              maintenanceQueue.length > 4 ? "max-h-64 overflow-y-auto" : ""
            }`}
          >
            <table className="w-full min-w-[520px] text-left">
              <thead>
                <tr className="text-slate-500 uppercase text-xs sm:text-sm border-b border-slate-700">
                  <th className="p-2">Ticket ID</th>
                  <th className="p-2">Lokasi</th>
                  <th className="p-2">Masalah</th>
                  <th className="p-2">Teknisi</th>
                  <th className="p-2 text-right">Prioritas</th>
                </tr>
              </thead>
              <tbody className="text-sm sm:text-base lg:text-lg">
                {maintenanceQueue.map((row, idx) => (
                  <tr key={idx} className="border-b border-slate-800/50">
                    <td className="p-2 font-mono text-slate-400 whitespace-nowrap">{row.id}</td>
                    <td className="p-2 text-white whitespace-nowrap">{row.outlet}</td>
                    <td className="p-2 text-slate-300">{row.issue}</td>
                    <td className="p-2 text-blue-300 flex items-center gap-1 whitespace-nowrap">
                      {row.tech !== "Pending" && <CheckCircle size={14} />} {row.tech}
                    </td>
                    <td className={`p-2 text-right font-bold whitespace-nowrap ${getStatusColor(row.priority)}`}>
                      {row.priority}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* SECTION 3: OUTLET ATTENDANCE */}
        <div className="h-auto bg-slate-900 rounded-lg border border-slate-800 p-3 sm:p-4 shadow-xl flex flex-col">
          <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-2 mb-4 border-b border-slate-700 pb-2">
            <h2 className="text-xl sm:text-2xl font-bold text-emerald-400 uppercase flex items-center gap-2">
              <Clock size={24} /> Kehadiran Outlet (Hari Ini)
            </h2>
            <span className="text-emerald-400 text-xs sm:text-sm font-bold self-start sm:self-auto">
              {outletAttendance.length} Record
            </span>
          </div>

          <div
            className={`overflow-x-auto ${
              outletAttendance.length > 6 ? "max-h-64 overflow-y-auto" : ""
            }`}
          >
            <table className="w-full min-w-[520px] text-left">
              <thead>
                <tr className="text-slate-500 uppercase text-xs sm:text-sm border-b border-slate-700">
                  <th className="p-2">Tanggal</th>
                  <th className="p-2">Outlet</th>
                  <th className="p-2">Nama</th>
                  <th className="p-2">Jam Masuk</th>
                  <th className="p-2">Jam Pulang</th>
                  <th className="p-2">Status</th>
                </tr>
              </thead>
              <tbody className="text-sm sm:text-base lg:text-lg">
                {outletAttendance.map((row) => (
                  <tr key={row.id} className="border-b border-slate-800/50">
                    <td className="p-2 font-mono text-slate-400 whitespace-nowrap">
                      {row.tanggal}
                    </td>
                    <td className="p-2 text-slate-200 whitespace-nowrap">
                      {row.outletName || "-"}
                    </td>
                    <td className="p-2 text-white whitespace-nowrap">{row.nama}</td>
                    <td className="p-2 text-slate-300 whitespace-nowrap">
                      {row.jamMasuk || "-"}
                    </td>
                    <td className="p-2 text-slate-300 whitespace-nowrap">
                      {row.jamPulang || "-"}
                    </td>
                    <td className="p-2 text-slate-300 whitespace-nowrap">
                      {row.status || "-"}
                    </td>
                  </tr>
                ))}
                {outletAttendance.length === 0 && (
                  <tr>
                    <td
                      colSpan={6}
                      className="p-3 text-center text-slate-500 text-xs sm:text-sm"
                    >
                      Belum ada data kehadiran untuk hari ini.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* SECTION 4: BOTTOM ALERTS & WAREHOUSE */}
        <div className="h-auto grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
          {/* Stock Alerts: Warehouse */}
          <div className="bg-slate-900 rounded-lg border border-slate-800 p-3 sm:p-4 relative overflow-hidden min-h-[160px]">
            <div className="flex items-center gap-2 mb-3 text-amber-400">
              <AlertTriangle size={20} />
              <h3 className="font-bold uppercase tracking-wider text-sm sm:text-base">Low Stock Warehouse</h3>
            </div>
            <div className="space-y-3 max-h-48 overflow-y-auto pr-1">
              {stockAlerts.map((alert, idx) => (
                <div
                  key={idx}
                  className="flex justify-between items-center bg-slate-800/50 p-2 rounded px-3 gap-3"
                >
                  <div>
                    <div className="text-xs sm:text-sm text-white font-semibold">{alert.item}</div>
                    <div className="text-[10px] sm:text-xs text-slate-400 flex items-center gap-1">
                      <MapPin size={10} /> {alert.region}
                    </div>
                  </div>
                  <div className={`font-bold font-mono text-sm sm:text-lg lg:text-xl whitespace-nowrap ${getStatusColor(alert.status)}`}>
                    {alert.stock === 0 ? "HABIS" : `${alert.stock} PCS`}
                  </div>
                </div>
              ))}
              {stockAlerts.length === 0 && (
                <div className="text-slate-500 text-xs sm:text-sm">
                  {stockAlertsError ? `Gagal memuat low stock warehouse: ${stockAlertsError}` : "Tidak ada stok menipis."}
                </div>
              )}
            </div>
            <div className="absolute inset-0 border-2 border-red-500/20 rounded-lg pointer-events-none animate-pulse" />
          </div>

          {/* Stock Alerts: Outlet */}
          <div className="bg-slate-900 rounded-lg border border-slate-800 p-3 sm:p-4 relative overflow-hidden min-h-[160px]">
            <div className="flex items-center gap-2 mb-3 text-amber-400">
              <AlertTriangle size={20} />
              <h3 className="font-bold uppercase tracking-wider text-sm sm:text-base">Low Stock Outlet</h3>
            </div>
            <div className="space-y-3 max-h-48 overflow-y-auto pr-1">
              {stockAlertsOutlet.map((alert, idx) => (
                <div
                  key={idx}
                  className="flex justify-between items-center bg-slate-800/50 p-2 rounded px-3 gap-3"
                >
                  <div>
                    <div className="text-xs sm:text-sm text-white font-semibold">{alert.item}</div>
                    <div className="text-[10px] sm:text-xs text-slate-400 flex items-center gap-1">
                      <MapPin size={10} /> {alert.region}
                    </div>
                  </div>
                  <div className={`font-bold font-mono text-sm sm:text-lg lg:text-xl whitespace-nowrap ${getStatusColor(alert.status)}`}>
                    {alert.stock === 0 ? "HABIS" : `${alert.stock} PCS`}
                  </div>
                </div>
              ))}
              {stockAlertsOutlet.length === 0 && (
                <div className="text-slate-500 text-xs sm:text-sm">
                  {stockAlertsOutletError ? `Gagal memuat low stock outlet: ${stockAlertsOutletError}` : "Tidak ada stok menipis."}
                </div>
              )}
            </div>
            <div className="absolute inset-0 border-2 border-red-500/20 rounded-lg pointer-events-none animate-pulse" />
          </div>

          {/* Regional Performance Map / Summary */}
          <div className="bg-slate-900 rounded-lg border border-slate-800 p-3 sm:p-4 flex flex-col justify-between md:col-span-2">
            <div className="flex items-center gap-2 text-emerald-400 mb-2">
              <Activity size={20} />
              <h3 className="font-bold uppercase tracking-wider text-sm sm:text-base">
                Performance Outlet - Berdasarkan Omset (Perbulan)
              </h3>
            </div>
            <div
              className={`space-y-4 ${
                outletPerformance.length > 3 ? "max-h-40 overflow-y-auto pr-1" : ""
              }`}
            >
              {(() => {
                const maxOmzet = outletPerformance.reduce(
                  (acc, cur) => Math.max(acc, Number(cur.omzet || 0)),
                  0
                );

                const colors = [
                  {
                    text: "text-emerald-400",
                    bar: "bg-emerald-500",
                  },
                  {
                    text: "text-yellow-400",
                    bar: "bg-yellow-500",
                  },
                  {
                    text: "text-blue-400",
                    bar: "bg-blue-500",
                  },
                ];

                return outletPerformance.length > 0 ? (
                  outletPerformance.map((row, idx) => {
                    const omzet = Number(row.omzet || 0);
                    const pct = maxOmzet > 0 ? Math.round((omzet / maxOmzet) * 100) : 0;
                    const c = colors[idx] || colors[colors.length - 1];

                    return (
                      <div key={row.outlet_id || idx}>
                        <div className="flex justify-between text-xs sm:text-sm mb-1 gap-2">
                          <span className="text-white truncate">{row.outlet_name || "-"}</span>
                          <span className={`${c.text} whitespace-nowrap`}>{formatCurrency(omzet)}</span>
                        </div>
                        <div className="w-full bg-slate-700 h-3 rounded-full overflow-hidden">
                          <div className={`${c.bar} h-full`} style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <div className="text-slate-500 text-xs sm:text-sm">Belum ada data transaksi bulan ini.</div>
                );
              })()}
            </div>
          </div>
        </div>
      </div>

      {/* FOOTER TICKER */}
      <div className="bg-emerald-900/30 text-emerald-400 p-2 sm:p-3 rounded border border-emerald-800/50 text-center uppercase text-[10px] sm:text-sm tracking-widest animate-pulse">
        System Status: All Services Operational  b7 Sync Terakhir: 2 Detik Lalu  b7 Manager on Duty: Bpk. Hartono
      </div>
    </div>
  );
};

export default DawaMonitoring;
