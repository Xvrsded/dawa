"use client";

import React, { useState, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import { formatDateTimeLengkap } from "@/utils/datetime";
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
  LogOut,
} from "lucide-react";

interface DawaMonitoringProps {
  embedded?: boolean;
}

const DawaMonitoring: React.FC<DawaMonitoringProps> = ({ embedded }) => {
  const router = useRouter();
  const [currentTime, setCurrentTime] = useState<Date>(new Date());
  const [totalPoToday, setTotalPoToday] = useState<number>(0);
  const [poChangePercent, setPoChangePercent] = useState<number | null>(null);
  const [totalMaintenanceTickets, setTotalMaintenanceTickets] = useState<number>(0);
  const [urgentMaintenanceTickets, setUrgentMaintenanceTickets] = useState<number>(0);
  const [stockAlertsWarehouse, setStockAlertsWarehouse] = useState<
    { item: string; stock: number; region: string; status: string; unit_name: string | null }[]
  >([]);
  const [stockAlertsWarehouseError, setStockAlertsWarehouseError] = useState<string | null>(null);
  const [stockAlertsOutlet, setStockAlertsOutlet] = useState<
    { item: string; stock: number; region: string; status: string; unit_name: string | null }[]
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
      category: string;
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

  // Draggable logout button state
  const [logoutPosition, setLogoutPosition] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });


  const handleMonitoringLogout = () => {
    try {
      if (typeof window !== "undefined") {
        localStorage.removeItem("monitoring_access_granted");
        document.cookie = "monitoring_access_granted=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT";
      }
    } catch {
      // ignore localStorage errors
    }
    router.replace("/login");
  };

  // Drag handlers for logout button
  const handleMouseDown = (e: React.MouseEvent) => {
    setIsDragging(true);
    const rect = (e.target as HTMLElement).getBoundingClientRect();
    setDragOffset({
      x: e.clientX - rect.left,
      y: e.clientY - rect.top
    });
  };

  const handleMouseMove = (e: MouseEvent) => {
    if (isDragging) {
      setLogoutPosition({
        x: e.clientX - dragOffset.x,
        y: e.clientY - dragOffset.y
      });
    }
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  useEffect(() => {
    if (isDragging) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
      return () => {
        window.removeEventListener('mousemove', handleMouseMove);
        window.removeEventListener('mouseup', handleMouseUp);
      };
    }
  }, [isDragging, dragOffset]);


  const [isAuthorized, setIsAuthorized] = useState(false);
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [isSubmittingPin, setIsSubmittingPin] = useState(false);

  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const granted = localStorage.getItem("monitoring_access_granted");
      const cookieAuth = document.cookie.split('; ').find(row => row.startsWith('monitoring_access_granted='));

      if (granted === "1" || cookieAuth) {
        setIsAuthorized(true);
        // Refresh cookie if valid
        document.cookie = "monitoring_access_granted=1; path=/; max-age=86400";
      }
      setIsLoading(false);
    }
  }, []);

  const handlePinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmittingPin) return;
    const trimmed = pin.trim();

    if (!trimmed) {
      setError("PIN wajib diisi");
      return;
    }

    if (!/^\d{6}$/.test(trimmed)) {
      setError("PIN harus 6 digit angka");
      return;
    }

    try {
      setIsSubmittingPin(true);
      setError("");

      const res = await fetch("/api/management-key", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "verify", pin: trimmed }),
      });
      const data = await res.json().catch(() => ({} as any));

      if (!res.ok || !data?.success) {
        setError(typeof data?.message === "string" ? data.message : "PIN Salah!");
        setPin("");
        return;
      }

      setIsAuthorized(true);
      localStorage.setItem("monitoring_access_granted", "1");
      document.cookie = "monitoring_access_granted=1; path=/; max-age=86400";
      setPin("");
    } catch {
      setError("Terjadi kesalahan. Silakan coba lagi.");
    } finally {
      setIsSubmittingPin(false);
    }
  };

  const handlePinChange = (value: string) => {
    if (value.length <= 6) {
      setPin(value);
    }
  };



  // Efek jam digital real-time dengan timezone Jakarta
  useEffect(() => {
    const timer = setInterval(() => {
      // Get current time in Jakarta timezone
      const now = new Date();
      const jakartaTime = new Date(now.toLocaleString("en-US", { timeZone: "Asia/Jakarta" }));
      setCurrentTime(jakartaTime);
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Format tanggal dan waktu dengan timezone Jakarta
  const formatTime = (date: Date) => {
    return date.toLocaleTimeString("id-ID", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      timeZone: "Asia/Jakarta",
      hour12: false
    });
  };

  const formatDate = (date: Date) => {
    return date.toLocaleDateString("id-ID", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: "Asia/Jakarta"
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
        return "text-yellow-400";
      case "TINGGI":
      case "HIGH":
        return "text-red-500 animate-pulse font-bold";
      case "PROCESSING":
        return "text-blue-400";
      case "SHIPPED":
        return "text-green-400";
      case "SEDANG":
      case "MEDIUM":
        return "text-yellow-400 font-semibold";
      case "RENDAH":
      case "LOW":
      case "RINGAN":
        return "text-green-400";
      case "EMPTY":
        return "bg-red-900 text-white px-2 rounded font-bold";
      default:
        return "text-white";
    }
  };

  useEffect(() => {
    if (!isAuthorized) return;

    const loadMaintenanceData = async () => {
      try {
        const todayJakarta = new Date();
        const utc = todayJakarta.getTime() + (todayJakarta.getTimezoneOffset() * 60000);
        const jakartaOffset = 7 * 60 * 60 * 1000;
        const jakartaToday = new Date(utc + jakartaOffset);
        const todayStr = jakartaToday.toISOString().split("T")[0];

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

            // Format timestamp dari created_at database dengan timezone Jakarta
            let timestamp = "-";
            if (job.created_at) {
              const createdDate = new Date(job.created_at);
              timestamp = formatDateTimeLengkap(createdDate);
            }

            return {
              id: job.id, // ticket id dari kolom id
              displayId: displayId, // ticket ID dari created_at + urutan di hari yang sama
              timestamp: timestamp, // waktu tiket dibuat dari database
              outlet: job.outlet_name || job.outlet_id || "-", // lokasi dari outlet_id/outlet_name
              category: job.title || "-", // title as category
              issue: job.description || "-", // description as issue detail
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
            // Use the pre-formatted timestamp from API (which now uses correct 14h offset)
            // or re-format if needed. API returns 'timestamp' as "DD/MM/YYYY, HH.MM.SS WIB"
            tanggal: row.timestamp || row.tanggal || "",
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

    // Initial load
    loadMaintenanceData();

    // Auto-refresh setiap 10 detik untuk real-time monitoring
    const intervalId = setInterval(() => {
      if (!document.hidden) {
        loadMaintenanceData();
      }
    }, 10000); // 10 detik

    // Cleanup interval saat component unmount
    return () => {
      clearInterval(intervalId);
    };
  }, [isAuthorized]);

  useEffect(() => {
    if (!isAuthorized) return;

    const loadLowStockWarehouse = async () => {
      try {
        setStockAlertsWarehouseError(null);
        const res = await fetch("/api/monitoring/low-stock-warehouse?limit=50");
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = await res.json().catch(() => null);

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
              unit_name: row.unit_name ?? null,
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
    }, 15000); // 15 detik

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
              unit_name: row.unit_name ?? null,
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
    }, 15000); // 15 detik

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

  if (!isAuthorized && !embedded) {
    return (
      <div
        className="min-h-screen bg-slate-950 flex items-center justify-center p-4"
        style={{
          backgroundImage: 'url(/images/bg-jati.jpg)',
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          backgroundAttachment: 'fixed',
          backgroundRepeat: 'no-repeat'
        }}
      >
        <div className="max-w-md w-full backdrop-blur-md bg-slate-900/40 rounded-2xl border border-white/10 p-8 shadow-2xl">
          <div className="text-center mb-8">
            <div className="w-16 h-16 bg-emerald-600/80 backdrop-blur-sm rounded-xl mx-auto flex items-center justify-center shadow-[0_0_20px_rgba(5,150,105,0.4)] mb-4 border border-emerald-400/30">
              <Activity size={32} className="text-white" />
            </div>
            <h1 className="text-2xl font-bold text-white mb-2">Monitoring Access</h1>
            <p className="text-emerald-300">Masukkan PIN untuk mengakses dashboard</p>
          </div>

          <form onSubmit={handlePinSubmit} className="space-y-6">
            <div>
              <input
                type="password"
                value={pin}
                onChange={(e) => handlePinChange(e.target.value)}
                disabled={isSubmittingPin}
                className="w-full backdrop-blur-sm bg-slate-950/50 border-2 border-slate-600/50 rounded-xl px-4 py-4 text-center text-3xl tracking-[1em] text-white focus:border-emerald-500 focus:outline-none transition-all focus:backdrop-blur-md"
                placeholder="••••••"
                maxLength={6}
                autoFocus
              />
            </div>

            {error && (
              <div className="text-emerald-300 text-center text-sm font-semibold animate-pulse backdrop-blur-sm bg-emerald-900/20 p-2 rounded-lg border border-emerald-500/30">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmittingPin}
              className="w-full bg-emerald-600/90 hover:bg-emerald-500 backdrop-blur-sm text-white font-bold py-4 rounded-xl transition-all transform hover:scale-[1.02] shadow-lg border border-emerald-400/30"
            >
              Buka Dashboard
            </button>

            <div className="text-center mt-4">
              <button
                type="button"
                onClick={() => router.push('/login')}
                className="text-slate-400 hover:text-slate-200 text-sm transition-colors"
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
    <div
      className={`min-h-screen bg-slate-950 text-white font-mono p-3 sm:p-4 flex flex-col gap-4 overflow-x-hidden selection:bg-emerald-900 ${embedded ? '' : 'min-h-screen'}`}
      style={{
        backgroundImage: 'url(/images/bg-jati.jpg)',
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        backgroundAttachment: 'fixed',
        backgroundRepeat: 'no-repeat'
      }}
    >
      {/* --- HEADER SECTION --- */}
      {!embedded && (
        <header className="fixed top-0 left-0 right-0 z-40 flex flex-col md:grid md:grid-cols-3 md:items-center gap-2 border-b-4 border-emerald-600 pb-2 backdrop-blur-md bg-slate-900/30 p-3 mx-3 sm:mx-4 mt-2 sm:mt-3 rounded-lg shadow-lg">
          {/* LEFT: Title */}
          <div className="flex flex-col justify-center">
            <h1 className="text-xl sm:text-2xl lg:text-3xl font-bold tracking-wider text-white uppercase leading-tight">
              SPRINT DASHBOARD
            </h1>
            <p className="text-emerald-300 text-xs sm:text-sm lg:text-base uppercase tracking-widest">
              Pusat Kendali Operasional Dawa
            </p>
          </div>

          {/* CENTER: Logo */}
          <div className="flex items-center justify-center">
            <div className="w-16 h-16 sm:w-20 sm:h-20 lg:w-24 lg:h-24 flex items-center justify-center relative group">
              <img
                src="/images/logo-dawa-round.png"
                alt="Logo Dawa"
                className="w-full h-full object-contain drop-shadow-2xl relative z-10"
              />
              {/* Glossy shine effect */}
              <div className="absolute inset-0 rounded-full bg-gradient-to-br from-white/40 via-transparent to-transparent opacity-60 pointer-events-none z-20"></div>
              {/* Animated shimmer effect */}
              <div className="absolute inset-0 rounded-full overflow-hidden pointer-events-none z-30">
                <div className="absolute -inset-full animate-[shimmer_4s_ease-in-out_infinite] bg-gradient-to-r from-transparent via-white/30 to-transparent skew-x-12"></div>
              </div>
            </div>
          </div>

          {/* RIGHT: Clock */}
          <div className="text-left md:text-right flex flex-col justify-center">
            <div className="text-2xl sm:text-3xl lg:text-5xl font-bold text-white tracking-widest tabular-nums leading-none">
              {formatTime(currentTime)}
            </div>
            <div className="text-xs sm:text-sm lg:text-base text-emerald-400 uppercase font-semibold mt-0.5">
              {formatDateTimeLengkap(currentTime)}
            </div>
          </div>
        </header>
      )}

      {/* --- CONTENT WRAPPER WITH PADDING --- */}
      <div className={`${embedded ? 'pt-2' : 'pt-24 sm:pt-28 md:pt-32'} mt-3 sm:mt-4`}>
        {/* --- KPI CARDS (HEADS UP DISPLAY) --- */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-2 gap-3 sm:gap-4 h-auto md:h-32">
          <div className="backdrop-blur-md bg-slate-900/40 border-l-4 border-emerald-500 p-3 sm:p-4 rounded shadow-lg flex flex-col justify-between">
            <div className="flex justify-between items-start gap-2">
              <span className="text-emerald-300 uppercase text-xs sm:text-sm font-semibold">Total Order Tiket Hari Ini</span>
              <ShoppingCart className="text-emerald-400" />
            </div>
            <div className="text-2xl sm:text-3xl lg:text-4xl font-bold text-white">
              {totalPoToday.toLocaleString("id-ID")}
            </div>
            <div className={`text-[10px] sm:text-xs flex items-center gap-1 ${poChangeClass}`}>
              <ArrowUpRight size={12} /> {poChangeText}
            </div>
          </div>

          <div className="backdrop-blur-md bg-slate-900/40 border-l-4 border-emerald-500 p-3 sm:p-4 rounded shadow-lg flex flex-col justify-between">
            <div className="flex justify-between items-start gap-2">
              <span className="text-emerald-300 uppercase text-xs sm:text-sm font-semibold">Tiket Maintenance</span>
              <Wrench className="text-emerald-400" />
            </div>
            <div className="text-2xl sm:text-3xl lg:text-4xl font-bold text-white">
              {totalMaintenanceTickets}
            </div>
            <div className="text-[10px] sm:text-xs text-emerald-300 flex items-center gap-1">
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
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4 mt-4">
            {/* Stock Alerts: Outlet */}
            <div className="backdrop-blur-md bg-slate-900/40 rounded-lg border border-white/10 p-3 sm:p-4 relative overflow-hidden shadow-lg">
              <div className="flex items-center justify-between gap-3 mb-3">
                <div className="flex items-center gap-2 text-emerald-400">
                  <AlertTriangle size={20} />
                  <h3 className="font-bold uppercase tracking-wider text-sm sm:text-base">LOW STOCK OUTLET WARNING</h3>
                </div>
                <button
                  type="button"
                  onClick={() => router.push("/monitoring/low-stock-outlet")}
                  className="px-2 py-1 rounded border border-emerald-500/50 text-xs text-white hover:bg-emerald-500/20 transition-all backdrop-blur-sm bg-slate-800/30"
                >
                  Lihat detail
                </button>
              </div>
              <div className="space-y-3 max-h-[400px] overflow-y-auto pr-1">
                {stockAlertsOutlet.map((alert, idx) => (
                  <div
                    key={idx}
                    className="flex justify-between items-center backdrop-blur-sm bg-slate-800/30 p-2 rounded px-3 gap-3 border border-white/5"
                  >
                    <div>
                      <div className="text-xs sm:text-sm text-white font-semibold">{alert.item}</div>
                      <div className="text-[10px] sm:text-xs text-emerald-200 flex items-center gap-1">
                        <MapPin size={10} /> {alert.region}
                      </div>
                    </div>
                    <div className={`font-bold font-mono text-sm sm:text-lg lg:text-xl whitespace-nowrap ${alert.stock === 0 ? 'bg-red-900 text-white px-2 py-1 rounded animate-pulse' : getStatusColor(alert.status)}`}>
                      {alert.stock === 0
                        ? "HABIS"
                        : `${alert.stock} ${alert.unit_name || ""}`.trim()}
                    </div>
                  </div>
                ))}
                {stockAlertsOutlet.length === 0 && (
                  <div className="text-emerald-200 text-xs sm:text-sm">
                    {stockAlertsOutletError
                      ? `Gagal memuat low stock outlet: ${stockAlertsOutletError}`
                      : "Tidak ada stok menipis."}
                  </div>
                )}
              </div>
              <div className="absolute inset-0 border-2 border-emerald-500/20 rounded-lg pointer-events-none animate-pulse" />
            </div>

            {/* Stock Alerts: Warehouse */}
            <div className="backdrop-blur-md bg-slate-900/40 rounded-lg border border-white/10 p-3 sm:p-4 relative overflow-hidden shadow-lg">
              <div className="flex items-center justify-between gap-3 mb-3">
                <div className="flex items-center gap-2 text-emerald-400">
                  <AlertTriangle size={20} />
                  <h3 className="font-bold uppercase tracking-wider text-sm sm:text-base">LOW STOCK WAREHOUSE WARNING</h3>
                </div>
                <button
                  type="button"
                  onClick={() => router.push("/monitoring/low-stock-warehouse")}
                  className="px-2 py-1 rounded border border-emerald-500/50 text-xs text-white hover:bg-emerald-500/20 transition-all backdrop-blur-sm bg-slate-800/30"
                >
                  Lihat detail
                </button>
              </div>
              <div className="space-y-3 max-h-[400px] overflow-y-auto pr-1">
                {stockAlertsWarehouse.map((alert, idx) => (
                  <div
                    key={idx}
                    className="flex justify-between items-center backdrop-blur-sm bg-slate-800/30 p-2 rounded px-3 gap-3 border border-white/5"
                  >
                    <div>
                      <div className="text-xs sm:text-sm text-white font-semibold">{alert.item}</div>
                      <div className="text-[10px] sm:text-xs text-emerald-200 flex items-center gap-1">
                        <MapPin size={10} /> {alert.region}
                      </div>
                    </div>
                    <div className={`font-bold font-mono text-sm sm:text-lg lg:text-xl whitespace-nowrap ${alert.stock === 0 ? 'bg-red-900 text-white px-2 py-1 rounded animate-pulse' : getStatusColor(alert.status)}`}>
                      {alert.stock === 0
                        ? "HABIS"
                        : `${alert.stock} ${alert.unit_name || ""}`.trim()}
                    </div>
                  </div>
                ))}
                {stockAlertsWarehouse.length === 0 && (
                  <div className="text-emerald-200 text-xs sm:text-sm">
                    {stockAlertsWarehouseError
                      ? `Gagal memuat low stock warehouse: ${stockAlertsWarehouseError}`
                      : "Tidak ada stok menipis."}
                  </div>
                )}
              </div>
              <div className="absolute inset-0 border-2 border-emerald-500/20 rounded-lg pointer-events-none animate-pulse" />
            </div>
          </div>

          {/* SECTION 2: MAINTENANCE / FACILITY TICKETS */}
          <div className="h-auto md:h-1/3 backdrop-blur-md bg-slate-900/40 rounded-lg border border-white/10 p-3 sm:p-4 shadow-xl flex flex-col">
            <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-2 mb-4 border-b border-emerald-700/50 pb-2">
              <h2 className="text-xl sm:text-2xl font-bold text-emerald-400 uppercase flex items-center gap-2">
                <Wrench size={24} /> Maintenance / Teknisi
              </h2>
              <span className="text-emerald-400 text-xs sm:text-sm font-bold self-start sm:self-auto">
                {criticalIssuesCount} CRITICAL / HIGH ISSUES
              </span>
            </div>

            <div
              className={`table-container overflow-x-auto ${sortedMaintenanceQueue.length > 8 ? "max-h-[400px] overflow-y-auto" : ""
                }`}
            >
              <table className="sticky-header w-full min-w-[520px] text-left">
                <thead>
                  <tr className="text-emerald-300 uppercase text-xs sm:text-sm border-b border-emerald-700/50">
                    <th className="p-2">Timestamp</th>
                    <th
                      className="p-2 cursor-pointer hover:text-emerald-200 group select-none"
                      onClick={() => requestSort("displayId")}
                    >
                      Ticket ID {getSortIcon("displayId")}
                    </th>
                    <th
                      className="p-2 cursor-pointer hover:text-emerald-200 group select-none"
                      onClick={() => requestSort("priority")}
                    >
                      Prioritas {getSortIcon("priority")}
                    </th>
                    <th className="p-2">Lokasi</th>
                    <th className="p-2">Kategori</th>
                    <th className="p-2">Masalah</th>
                    <th className="p-2">Teknisi</th>
                  </tr>
                </thead>
                <tbody className="text-sm sm:text-base lg:text-lg">
                  {sortedMaintenanceQueue.map((row, idx) => (
                    <tr key={idx} className="border-b border-emerald-900/30">
                      <td className="p-2 font-mono text-emerald-400 whitespace-nowrap">
                        {row.timestamp}
                      </td>
                      <td className="p-2 font-mono text-emerald-200 whitespace-nowrap">
                        {row.displayId}
                      </td>
                      <td className={`p-2 font-bold whitespace-nowrap ${getStatusColor(row.priority)}`}>
                        {row.priority}
                      </td>
                      <td className="p-2 text-white whitespace-nowrap">{row.outlet}</td>
                      <td className="p-2 text-emerald-300 font-semibold">{row.category}</td>
                      <td className="p-2 text-white text-xs sm:text-sm max-w-[200px] truncate hover:text-clip hover:overflow-visible hover:whitespace-normal" title={row.issue}>{row.issue}</td>
                      <td className="p-2 text-emerald-300 flex items-center gap-1 whitespace-nowrap">
                        {row.tech !== "Pending" && <CheckCircle size={14} />} {row.tech}
                      </td>
                    </tr>
                  ))}
                  {sortedMaintenanceQueue.length === 0 && (
                    <tr>
                      <td colSpan={6} className="p-4 text-center text-emerald-200 text-sm">
                        Tidak ada tiket yang cocok.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* SECTION 3: OUTLET ATTENDANCE */}
          <div className="h-auto backdrop-blur-md bg-slate-900/40 rounded-lg border border-white/10 p-3 sm:p-4 shadow-xl flex flex-col">
            <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-2 mb-4 border-b border-emerald-700/50 pb-2">
              <h2 className="text-xl sm:text-2xl font-bold text-emerald-400 uppercase flex items-center gap-2">
                <Clock size={24} /> Kehadiran Outlet (Hari Ini)
              </h2>
              <span className="text-emerald-400 text-xs sm:text-sm font-bold self-start sm:self-auto">
                {outletAttendance.length} Record
              </span>
            </div>

            <div
              className={`overflow-x-auto ${outletAttendance.length > 8 ? "max-h-[400px] overflow-y-auto" : ""
                }`}
            >
              <table className="w-full min-w-[520px] text-left">
                <thead>
                  <tr className="text-emerald-300 uppercase text-xs sm:text-sm border-b border-emerald-700/50">
                    <th className="p-2">Timestamp</th>
                    <th className="p-2">Outlet</th>
                    <th className="p-2">Nama</th>
                    <th className="p-2">Jam Masuk</th>
                    <th className="p-2">Jam Pulang</th>
                    <th className="p-2">Status</th>
                  </tr>
                </thead>
                <tbody className="text-sm sm:text-base lg:text-lg">
                  {outletAttendance.map((row) => (
                    <tr key={row.id} className="border-b border-emerald-900/30">
                      <td className="p-2 font-mono text-emerald-400 whitespace-nowrap">
                        {row.tanggal}
                      </td>
                      <td className="p-2 text-white whitespace-nowrap">
                        {row.outletName || "-"}
                      </td>
                      <td className="p-2 text-white whitespace-nowrap">{row.nama}</td>
                      <td className="p-2 text-emerald-200 whitespace-nowrap">
                        {row.jamMasuk || "-"}
                      </td>
                      <td className="p-2 text-emerald-200 whitespace-nowrap">
                        {row.jamPulang || "-"}
                      </td>
                      <td className="p-2 text-emerald-200 whitespace-nowrap">
                        {row.status || "-"}
                      </td>
                    </tr>
                  ))}
                  {outletAttendance.length === 0 && (
                    <tr>
                      <td
                        colSpan={6}
                        className="p-3 text-center text-emerald-200 text-xs sm:text-sm"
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
            <div className="backdrop-blur-md bg-slate-900/40 rounded-lg border border-white/10 p-3 sm:p-4 flex flex-col justify-between shadow-lg">
              <div className="flex items-center gap-2 text-emerald-400 mb-2">
                <Activity size={20} />
                <h3 className="font-bold uppercase tracking-wider text-sm sm:text-base">
                  Performance Outlet - Berdasarkan Omset (Perbulan)
                </h3>
              </div>
              <div
                className={`space-y-4 ${outletPerformance.length > 8 ? "max-h-[400px] overflow-y-auto pr-1" : ""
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
                      let nameClass = "text-emerald-200";

                      if (rank === 1) {
                        rankDisplay = <span className="text-2xl animate-pulse">🥇</span>;
                        barColor = "bg-emerald-400";
                        textColor = "text-emerald-400 font-bold";
                        nameClass = "text-white font-bold text-lg";
                      } else if (rank === 2) {
                        rankDisplay = <span className="text-xl">🥈</span>;
                        barColor = "bg-emerald-500";
                        textColor = "text-emerald-300 font-bold";
                        nameClass = "text-white font-semibold";
                      } else if (rank === 3) {
                        rankDisplay = <span className="text-xl">🥉</span>;
                        barColor = "bg-emerald-600";
                        textColor = "text-emerald-300 font-bold";
                        nameClass = "text-white font-semibold";
                      } else {
                        rankDisplay = (
                          <span className="font-mono font-bold text-emerald-400 text-sm">
                            #{rank}
                          </span>
                        );
                      }

                      return (
                        <div key={row.outlet_id || idx} className="flex items-center gap-3 p-1 hover:backdrop-blur-sm hover:bg-emerald-900/20 rounded transition-all">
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
                            <div className="w-full bg-emerald-950/50 h-2 sm:h-3 rounded-full overflow-hidden border border-emerald-800/30">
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
                    <div className="text-emerald-200 text-xs sm:text-sm text-center py-4">
                      Belum ada data transaksi bulan ini.
                    </div>
                  );
                })()}
              </div>
            </div>
          </div>
        </div>


        {/* FOOTER - LEEASY.ID BRANDING */}
        <div className="backdrop-blur-md bg-emerald-900/20 text-emerald-400 p-3 sm:p-4 rounded border border-emerald-500/30 text-center shadow-lg mt-4">
          <p className="text-xs sm:text-sm tracking-wide">
            Sprint Dashboard Powered by{' '}
            <a
              href="https://leeasy.id"
              target="_blank"
              rel="noopener noreferrer"
              className="text-white font-bold hover:text-emerald-300 transition-colors duration-200 cursor-pointer underline decoration-emerald-400/50 hover:decoration-emerald-300"
            >
              leeasy.id
            </a>
            {' '}· Professional Business Intelligence & Real-Time Monitoring Solutions
          </p>
        </div>
      </div>

      {/* FLOATING DRAGGABLE LOGOUT BUTTON */}
      <button
        type="button"
        onClick={handleMonitoringLogout}
        onMouseDown={handleMouseDown}
        className="fixed backdrop-blur-md bg-emerald-600/90 hover:bg-emerald-500 text-white p-4 rounded-full shadow-2xl border-2 border-emerald-400/50 transition-all hover:scale-110 cursor-move z-50"
        style={{
          right: logoutPosition.x === 0 ? '20px' : 'auto',
          bottom: logoutPosition.y === 0 ? '20px' : 'auto',
          left: logoutPosition.x !== 0 ? `${logoutPosition.x}px` : 'auto',
          top: logoutPosition.y !== 0 ? `${logoutPosition.y}px` : 'auto',
        }}
        title="Logout Monitoring (Drag to move)"
      >
        <LogOut size={24} />
      </button>
    </div>
  );
};

export default DawaMonitoring;
