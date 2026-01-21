"use client";

import React, { useState, useEffect, useMemo } from "react";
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

const DawaMonitoring: React.FC<{ embedded?: boolean }> = ({ embedded = false }) => {
  const router = useRouter();
  const [currentTime, setCurrentTime] = useState<Date>(new Date());
  const [totalPoToday, setTotalPoToday] = useState<number>(0);
  const [poChangePercent, setPoChangePercent] = useState<number | null>(null);
  const [totalMaintenanceTickets, setTotalMaintenanceTickets] = useState<number>(0);
  const [urgentMaintenanceTickets, setUrgentMaintenanceTickets] = useState<number>(0);
  const [stockAlertsWarehouse, setStockAlertsWarehouse] = useState<
    { item: string; stock: number; region: string; status: string }[]
  >([]);
  const [stockAlertsWarehouseError, setStockAlertsWarehouseError] = useState<string | null>(null);
  const [stockAlertsOutlet, setStockAlertsOutlet] = useState<
    { item: string; stock: number; region: string; status: string }[]
  >([]);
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
      displayId: string;
      timestamp: string;
      outlet: string;
      issue: string;
      priority: string;
      tech: string;
    }[]
  >([]);
  const [sortConfig, setSortConfig] = useState<{ key: string; direction: "asc" | "desc" } | null>({ key: "priority", direction: "desc" });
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
        document.cookie =
          "monitoring_access_granted=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax";
      }
    } catch {
      // ignore localStorage errors
    }
    router.replace("/login");
  };

  const [isAuthorized, setIsAuthorized] = useState(embedded);
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [isVerifying, setIsVerifying] = useState(false);

  const [isLoading, setIsLoading] = useState(!embedded);

  useEffect(() => {
    if (embedded) return;
    if (typeof window !== "undefined") {
      const granted = localStorage.getItem("monitoring_access_granted");
      const cookieAuth = document.cookie.split('; ').find(row => row.startsWith('monitoring_access_granted='));
      
      if (granted === "1" || cookieAuth) {
        setIsAuthorized(true);
        document.cookie = "monitoring_access_granted=1; path=/; max-age=86400; SameSite=Lax";
      }
      setIsLoading(false);
    }
  }, [embedded]);

  const handlePinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isVerifying) return;
    
    setError("");
    setIsVerifying(true);
    
    try {
      const res = await fetch("/api/management-key", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "verify", pin }),
      });
      
      const json = await res.json().catch(() => ({}));
      
      if (res.ok && json.success) {
        setIsAuthorized(true);
        localStorage.setItem("monitoring_access_granted", "1");
        document.cookie = "monitoring_access_granted=1; path=/; max-age=86400; SameSite=Lax";
      } else {
        setError(json.message || "PIN Salah!");
        setPin("");
      }
    } catch (err) {
      console.error("PIN verification error:", err);
      setError("Gagal verifikasi PIN. Periksa koneksi Anda.");
    } finally {
      setIsVerifying(false);
    }
  };

  const handlePinChange = (value: string) => {
    if (value.length <= 6) {
      setPin(value);
    }
  };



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

  // Data: Antrian Maintenance (di-load dari database)

  // Mock Data: Warehouse Status
  const getStockStatus = (qty: number) => {
    if (qty <= 0) return "EMPTY";
    if (qty <= 5) return "CRITICAL";
    return "LOW";
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "PENDING":
        return "text-amber-400";
      case "TINGGI":
      case "HIGH":
        return "text-red-500 animate-pulse font-bold";
      case "PROCESSING":
        return "text-blue-400";
      case "SHIPPED":
        return "text-green-400";
      case "SEDANG":
      case "MEDIUM":
        return "text-blue-300";
      case "RENDAH":
      case "LOW":
      case "RINGAN":
        return "text-gray-400";
      case "EMPTY":
        return "bg-red-900 text-white px-2 rounded";
      default:
        return "text-gray-300";
    }
  };

  useEffect(() => {
    if (!isAuthorized) return;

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
          .sort((a: any, b: any) => {
            // Sort by created_at ascending untuk numbering yang konsisten
            const dateA = a.created_at ? new Date(a.created_at).getTime() : 0;
            const dateB = b.created_at ? new Date(b.created_at).getTime() : 0;
            return dateA - dateB;
          })
          .map((job: any, index: number) => {
            // Generate displayId dari created_at database (format: MMDDYY-XXXX)
            let displayId = "-";
            if (job.created_at) {
              const createdDate = new Date(job.created_at);
              const year = String(createdDate.getFullYear()).slice(-2);
              const month = String(createdDate.getMonth() + 1).padStart(2, '0');
              const day = String(createdDate.getDate()).padStart(2, '0');
              
              // Hitung urutan tiket di hari yang sama
              const sameDay = (jobs || [])
                .filter((j: any) => !j.archived && j.created_at)
                .filter((j: any) => {
                  const jDate = new Date(j.created_at);
                  return jDate.getDate() === createdDate.getDate() &&
                         jDate.getMonth() === createdDate.getMonth() &&
                         jDate.getFullYear() === createdDate.getFullYear();
                })
                .sort((a: any, b: any) => {
                  return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
                });
              
              const ticketNum = sameDay.findIndex((j: any) => j.id === job.id) + 1;
              const ticketNumStr = String(ticketNum).padStart(4, '0');
              displayId = `${month}${day}${year}-${ticketNumStr}`;
            }

            // Helper untuk menormalisasi prioritas ke BAHASA INDONESIA
            const mapPriority = (p: string) => {
              const upper = (p || "").toUpperCase();
              if (upper === "TINGGI" || upper === "HIGH") return "TINGGI";
              if (upper === "SEDANG" || upper === "MEDIUM") return "SEDANG";
              if (upper === "RENDAH" || upper === "LOW" || upper === "RINGAN") return "RINGAN";
              return upper; // Fallback
            };

            const rawPriority = job.priority || "-";
            const normalizedPriority = mapPriority(rawPriority);

            // Format timestamp dari created_at database (format: DD/M/YYYY, HH.MM.SS WIB)
            let timestamp = "-";
            if (job.created_at) {
              const createdDate = new Date(job.created_at);
              const dateStr = `${createdDate.getDate()}/${createdDate.getMonth() + 1}/${createdDate.getFullYear()}`;
              const time = `${String(createdDate.getHours()).padStart(2, '0')}.${String(createdDate.getMinutes()).padStart(2, '0')}.${String(createdDate.getSeconds()).padStart(2, '0')}`;
              timestamp = `${dateStr}, ${time} WIB`;
            }

            return {
              id: job.id, // ticket id dari kolom id
              displayId: displayId, // ticket ID dari created_at + urutan di hari yang sama
              timestamp: timestamp, // waktu tiket dibuat dari database
              outlet: job.outlet_name || job.outlet_id || "-", // lokasi dari outlet_id/outlet_name
              issue: job.title || job.description || "-", // masalah dari title/description
              priority: normalizedPriority, // prioritas yang sudah dinormalisasi (INDO)
              originalPriority: rawPriority, // simpan data asli jika perlu debug
              tech: techMap.get(job.id) || "Pending", // teknisi dari tabel relasi
            };
          });

        setMaintenanceQueue(mapped);
        setTotalMaintenanceTickets(mapped.length);

        const urgentCount = mapped.filter(
          (m: { priority: string }) => 
            ["TINGGI", "HIGH"].includes((m.priority || "").toUpperCase())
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
  }, [isAuthorized]);

  useEffect(() => {
    if (!isAuthorized) return;

    const loadLowStockWarehouse = async () => {
      try {
        setStockAlertsWarehouseError(null);
        const res = await fetch("/api/monitoring/low-stock-warehouse?limit=50", {
          cache: "no-store",
          credentials: "include",
          headers: {
            "x-monitoring-access": "1",
          },
        });
        const json = await res.json().catch(() => null);
        if (!res.ok || json?.success === false) {
          throw new Error(json?.error ? `${json.error} (HTTP ${res.status})` : `HTTP ${res.status}`);
        }

        if (json?.success === false) {
          throw new Error(json?.error || "Failed to fetch low stock data");
        }
        const data = Array.isArray(json?.data) ? json.data : [];

        setStockAlertsWarehouse(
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
        setStockAlertsWarehouseError(err instanceof Error ? err.message : "Failed to fetch low stock data");
        setStockAlertsWarehouse([]);
      }
    };

    loadLowStockWarehouse();

    const intervalId = window.setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      loadLowStockWarehouse();
    }, 60000);

    const onVisibilityChange = () => {
      if (document.hidden) return;
      loadLowStockWarehouse();
    };
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [isAuthorized]);

  useEffect(() => {
    if (!isAuthorized) return;

    const loadLowStockOutlet = async () => {
      try {
        setStockAlertsOutletError(null);
        const res = await fetch("/api/monitoring/low-stock?limit=50", {
          cache: "no-store",
          credentials: "include",
          headers: {
            "x-monitoring-access": "1",
          },
        });
        const json = await res.json().catch(() => null);
        if (!res.ok || json?.success === false) {
          throw new Error(json?.error ? `${json.error} (HTTP ${res.status})` : `HTTP ${res.status}`);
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
      } catch (err) {
        console.error("Failed to load low stock outlet warnings:", err);
        setStockAlertsOutletError(
          err instanceof Error ? err.message : "Failed to fetch low stock outlet data"
        );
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
  }, [isAuthorized]);

  const sortedMaintenanceQueue = useMemo(() => {
    let sortableItems = [...maintenanceQueue];
    if (sortConfig !== null) {
      sortableItems.sort((a, b) => {
        if (sortConfig.key === "priority") {
          const priorityOrder: { [key: string]: number } = { 
            TINGGI: 3, HIGH: 3,
            SEDANG: 2, MEDIUM: 2,
            RENDAH: 1, LOW: 1, RINGAN: 1
          };
          const aVal = priorityOrder[(a.priority || "").toUpperCase()] || 0;
          const bVal = priorityOrder[(b.priority || "").toUpperCase()] || 0;
          if (aVal < bVal) return sortConfig.direction === "asc" ? -1 : 1;
          if (aVal > bVal) return sortConfig.direction === "asc" ? 1 : -1;
          return 0;
        } else if (sortConfig.key === "displayId") {
           if (a.displayId < b.displayId) return sortConfig.direction === "asc" ? -1 : 1;
           if (a.displayId > b.displayId) return sortConfig.direction === "asc" ? 1 : -1;
           return 0;
        }
        return 0;
      });
    }
    return sortableItems;
  }, [maintenanceQueue, sortConfig]);

  const requestSort = (key: string) => {
    let direction: "asc" | "desc" = "asc";
    if (sortConfig && sortConfig.key === key && sortConfig.direction === "asc") {
      direction = "desc";
    }
    setSortConfig({ key, direction });
  };

  const getSortIcon = (name: string) => { 
    if (!sortConfig || sortConfig.key !== name) {
      return <span className="text-slate-600 ml-1">⇅</span>;
    }
    return sortConfig.direction === "asc" ? <span className="ml-1 text-emerald-400">↑</span> : <span className="ml-1 text-emerald-400">↓</span>;
  };

  const criticalIssuesCount = maintenanceQueue.filter(
    (row) => ["TINGGI", "HIGH"].includes((row.priority || "").toUpperCase())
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

  if (isLoading) {
    return null; // Or a loading spinner
  }

  if (!isAuthorized) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-slate-900 rounded-2xl border border-slate-800 p-8 shadow-2xl">
          <div className="text-center mb-8">
            <div className="w-16 h-16 bg-emerald-600 rounded-xl mx-auto flex items-center justify-center shadow-[0_0_20px_rgba(5,150,105,0.4)] mb-4">
              <Activity size={32} className="text-white" />
            </div>
            <h1 className="text-2xl font-bold text-white mb-2">Monitoring Access</h1>
            <p className="text-slate-400">Masukkan PIN untuk mengakses dashboard</p>
          </div>

          <form onSubmit={handlePinSubmit} className="space-y-6">
            <div>
              <input
                type="password"
                value={pin}
                onChange={(e) => handlePinChange(e.target.value)}
                className="w-full bg-slate-950 border-2 border-slate-700 rounded-xl px-4 py-4 text-center text-3xl tracking-[1em] text-white focus:border-emerald-500 focus:outline-none transition-colors disabled:opacity-50"
                placeholder="••••••"
                maxLength={6}
                autoFocus
                disabled={isVerifying}
              />
            </div>

            {error && (
              <div className="text-red-500 text-center text-sm font-semibold animate-pulse">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={isVerifying}
              className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-bold py-4 rounded-xl transition-all transform hover:scale-[1.02] shadow-lg disabled:bg-slate-700 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {isVerifying ? (
                <>
                  <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
                  Memverifikasi...
                </>
              ) : (
                "Buka Dashboard"
              )}
            </button>
            
             <div className="text-center mt-4">
              <button 
                type="button"
                onClick={() => router.push('/login')}
                className="text-slate-500 hover:text-slate-300 text-sm"
              >
                Kembali ke Login
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className={`${embedded ? "h-full" : "min-h-screen"} bg-slate-950 text-slate-200 font-mono p-3 sm:p-4 flex flex-col gap-4 overflow-x-hidden selection:bg-green-900`}>
      {/* --- HEADER SECTION --- */}
      {!embedded && (
        <header className="flex flex-col md:flex-row md:justify-between md:items-center gap-4 border-b-4 border-emerald-600 pb-4 bg-slate-900/50 p-4 rounded-lg shadow-lg">
          <div className="flex items-center gap-3 sm:gap-4">
            <div className="w-12 h-12 sm:w-16 sm:h-16 flex items-center justify-center">
              <img 
                src="/images/Logo-Dawa.png" 
                alt="Logo Dawa" 
                className="w-full h-full object-contain"
              />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold tracking-wider text-emerald-400 uppercase leading-tight">
                SPRINT DASHBOARD
              </h1>
              <p className="text-slate-400 text-sm sm:text-base lg:text-lg uppercase tracking-widest">
                Pusat Kendali Operasional Dawa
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
      )}

      {/* --- KPI CARDS (HEADS UP DISPLAY) --- */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-2 gap-3 sm:gap-4 h-auto md:h-32">
        <div className="bg-slate-900 border-l-4 border-blue-500 p-3 sm:p-4 rounded shadow flex flex-col justify-between">
          <div className="flex justify-between items-start gap-2">
            <span className="text-slate-400 uppercase text-xs sm:text-sm">Total Order Tiket Hari Ini</span>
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
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
          {/* Stock Alerts: Outlet */}
          <div className="bg-slate-900 rounded-lg border border-slate-800 p-3 sm:p-4 relative overflow-hidden">
            <div className="flex items-center justify-between gap-3 mb-3">
              <div className="flex items-center gap-2 text-amber-400">
                <AlertTriangle size={20} />
                <h3 className="font-bold uppercase tracking-wider text-sm sm:text-base">LOW STOCK OUTLET WARNING</h3>
              </div>
              {!embedded && (
                <button
                  type="button"
                  onClick={() => router.push("/monitoring/low-stock-outlet")}
                  className="px-2 py-1 rounded border border-slate-700 text-xs text-slate-200 hover:bg-slate-800 transition-colors"
                >
                  Lihat detail
                </button>
              )}
            </div>
            <div className="space-y-3 max-h-[400px] overflow-y-auto pr-1">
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
                  {stockAlertsOutletError
                    ? `Gagal memuat low stock outlet: ${stockAlertsOutletError}`
                    : "Tidak ada stok menipis."}
                </div>
              )}
            </div>
            <div className="absolute inset-0 border-2 border-red-500/20 rounded-lg pointer-events-none animate-pulse" />
          </div>

          {/* Stock Alerts: Warehouse */}
          <div className="bg-slate-900 rounded-lg border border-slate-800 p-3 sm:p-4 relative overflow-hidden">
            <div className="flex items-center justify-between gap-3 mb-3">
              <div className="flex items-center gap-2 text-amber-400">
                <AlertTriangle size={20} />
                <h3 className="font-bold uppercase tracking-wider text-sm sm:text-base">LOW STOCK WAREHOUSE WARNING</h3>
              </div>
              {!embedded && (
                <button
                  type="button"
                  onClick={() => router.push("/monitoring/low-stock-warehouse")}
                  className="px-2 py-1 rounded border border-slate-700 text-xs text-slate-200 hover:bg-slate-800 transition-colors"
                >
                  Lihat detail
                </button>
              )}
            </div>
            <div className="space-y-3 max-h-[400px] overflow-y-auto pr-1">
              {stockAlertsWarehouse.map((alert, idx) => (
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
              {stockAlertsWarehouse.length === 0 && (
                <div className="text-slate-500 text-xs sm:text-sm">
                  {stockAlertsWarehouseError
                    ? `Gagal memuat low stock warehouse: ${stockAlertsWarehouseError}`
                    : "Tidak ada stok menipis."}
                </div>
              )}
            </div>
            <div className="absolute inset-0 border-2 border-red-500/20 rounded-lg pointer-events-none animate-pulse" />
          </div>
        </div>

        {/* SECTION 2: MAINTENANCE / FACILITY TICKETS */}
        <div className="h-auto md:h-1/3 bg-slate-900 rounded-lg border border-slate-800 p-3 sm:p-4 shadow-xl flex flex-col">
          <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-2 mb-4 border-b border-slate-700 pb-2">
            <h2 className="text-xl sm:text-2xl font-bold text-rose-400 uppercase flex items-center gap-2">
              <Wrench size={24} /> Maintenance / Teknisi
            </h2>
            <span className="text-rose-400 text-xs sm:text-sm font-bold self-start sm:self-auto">
              {criticalIssuesCount} CRITICAL / HIGH ISSUES
            </span>
          </div>

          <div
            className={`overflow-x-auto ${
              sortedMaintenanceQueue.length > 8 ? "max-h-[400px] overflow-y-auto" : ""
            }`}
          >
            <table className="w-full min-w-[520px] text-left">
              <thead>
                <tr className="text-slate-500 uppercase text-xs sm:text-sm border-b border-slate-700">
                  <th className="p-2">Timestamp</th>
                  <th 
                    className="p-2 cursor-pointer hover:text-slate-300 group select-none"
                    onClick={() => requestSort("displayId")}
                  >
                    Ticket ID {getSortIcon("displayId")}
                  </th>
                  <th 
                    className="p-2 cursor-pointer hover:text-slate-300 group select-none"
                     onClick={() => requestSort("priority")}
                  >
                    Prioritas {getSortIcon("priority")}
                  </th>
                  <th className="p-2">Lokasi</th>
                  <th className="p-2">Masalah</th>
                  <th className="p-2">Teknisi</th>
                </tr>
              </thead>
              <tbody className="text-sm sm:text-base lg:text-lg">
                {sortedMaintenanceQueue.map((row, idx) => (
                  <tr key={idx} className="border-b border-slate-800/50">
                    <td className="p-2 font-mono text-emerald-400 whitespace-nowrap">
                      {row.timestamp}
                    </td>
                    <td className="p-2 font-mono text-slate-400 whitespace-nowrap">
                      {row.displayId}
                    </td>
                    <td className={`p-2 font-bold whitespace-nowrap ${getStatusColor(row.priority)}`}>
                      {row.priority}
                    </td>
                    <td className="p-2 text-white whitespace-nowrap">{row.outlet}</td>
                    <td className="p-2 text-slate-300">{row.issue}</td>
                    <td className="p-2 text-blue-300 flex items-center gap-1 whitespace-nowrap">
                      {row.tech !== "Pending" && <CheckCircle size={14} />} {row.tech}
                    </td>
                  </tr>
                ))}
                {sortedMaintenanceQueue.length === 0 && (
                   <tr>
                    <td colSpan={6} className="p-4 text-center text-slate-500 text-sm">
                      Tidak ada tiket yang cocok.
                    </td>
                  </tr>
                )}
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
              outletAttendance.length > 8 ? "max-h-[400px] overflow-y-auto" : ""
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
        <div className="flex flex-col gap-3 sm:gap-4">
          <div className="bg-slate-900 rounded-lg border border-slate-800 p-3 sm:p-4 flex flex-col justify-between">
            <div className="flex items-center gap-2 text-emerald-400 mb-2">
              <Activity size={20} />
              <h3 className="font-bold uppercase tracking-wider text-sm sm:text-base">
                Performance Outlet - Berdasarkan Omset (Perbulan)
              </h3>
            </div>
            <div
              className={`space-y-4 ${
                outletPerformance.length > 8 ? "max-h-[400px] overflow-y-auto pr-1" : ""
              }`}
            >
              {(() => {
                // Urutkan berdasarkan omset tertinggi
                const sortedData = [...outletPerformance].sort(
                  (a, b) => Number(b.omzet || 0) - Number(a.omzet || 0)
                );

                const maxOmzet = sortedData.reduce(
                  (acc, cur) => Math.max(acc, Number(cur.omzet || 0)),
                  0
                );

                return sortedData.length > 0 ? (
                  sortedData.map((row, idx) => {
                    const omzet = Number(row.omzet || 0);
                    const pct = maxOmzet > 0 ? Math.round((omzet / maxOmzet) * 100) : 0;
                    const rank = idx + 1;

                    // Style berdasarkan ranking
                    let rankDisplay;
                    let barColor = "bg-emerald-600/50";
                    let textColor = "text-emerald-400";
                    let nameClass = "text-slate-300";

                    if (rank === 1) {
                      rankDisplay = <span className="text-2xl animate-pulse">🥇</span>;
                      barColor = "bg-yellow-400";
                      textColor = "text-yellow-400 font-bold";
                      nameClass = "text-white font-bold text-lg";
                    } else if (rank === 2) {
                      rankDisplay = <span className="text-xl">🥈</span>;
                      barColor = "bg-slate-300";
                      textColor = "text-slate-300 font-bold";
                      nameClass = "text-white font-semibold";
                    } else if (rank === 3) {
                      rankDisplay = <span className="text-xl">🥉</span>;
                      barColor = "bg-amber-600";
                      textColor = "text-amber-500 font-bold";
                      nameClass = "text-white font-semibold";
                    } else {
                      rankDisplay = (
                        <span className="font-mono font-bold text-slate-600 text-sm">
                          #{rank}
                        </span>
                      );
                    }

                    return (
                      <div key={row.outlet_id || idx} className="flex items-center gap-3 p-1 hover:bg-slate-800/30 rounded transition-colors">
                        <div className="w-8 flex justify-center flex-shrink-0">
                          {rankDisplay}
                        </div>
                        <div className="flex-grow">
                          <div className="flex justify-between text-xs sm:text-sm mb-1 gap-2">
                            <span className={`truncate ${nameClass}`}>
                              {row.outlet_name || "-"}
                            </span>
                            <span className={`${textColor} whitespace-nowrap`}>
                              {formatCurrency(omzet)}
                            </span>
                          </div>
                          <div className="w-full bg-slate-800 h-2 sm:h-3 rounded-full overflow-hidden">
                            <div
                              className={`${barColor} h-full transition-all duration-500`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <div className="text-slate-500 text-xs sm:text-sm text-center py-4">
                    Belum ada data transaksi bulan ini.
                  </div>
                );
              })()}
            </div>
          </div>
        </div>
      </div>

      {/* FOOTER TICKER */}
      {!embedded && (
        <div className="bg-emerald-900/30 text-emerald-400 p-2 sm:p-3 rounded border border-emerald-800/50 text-center uppercase text-[10px] sm:text-sm tracking-widest animate-pulse">
          <a href="https://leeasy.id" target="_blank" rel="noopener noreferrer">
            Powered By Le easy Gen AI
          </a>
        </div>
      )}
    </div>
  );
};

export default DawaMonitoring;
