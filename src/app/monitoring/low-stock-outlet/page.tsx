"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import * as XLSX from "xlsx-js-style";
import { Activity } from "lucide-react";
import { formatDateTimeLengkap } from "@/utils/datetime";

type OutletOption = {
  outlet_id: string;
  outlet_name: string;
};

type LowStockRow = {
  warehouse_id: string;
  warehouse_name: string;
  item_id: string;
  item_name: string;
  sku: string | null;
  safety_stock: number;
  qty: number;
  unit_name: string | null;
};

function MonitoringLowStockOutletInner() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [currentTime, setCurrentTime] = useState<Date>(new Date());

  const initialOutletId = (searchParams.get("outlet_id") || "all").toString();

  const [outlets, setOutlets] = useState<OutletOption[]>([]);
  const [selectedOutletId, setSelectedOutletId] = useState<string>(initialOutletId);
  const [rows, setRows] = useState<LowStockRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);

  const handleMonitoringLogout = () => {
    try {
      if (typeof window !== "undefined") {
        localStorage.removeItem("monitoring_access_granted");
        document.cookie =
          "monitoring_access_granted=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT";
      }
    } catch {}
    router.replace("/login");
  };

  useEffect(() => {
    const timer = setInterval(() => {
      const jakartaTime = new Date();
      const utc = jakartaTime.getTime() + (jakartaTime.getTimezoneOffset() * 60000);
      const jakartaOffset = 7 * 60 * 60 * 1000; // 7 hours for WIB
      setCurrentTime(new Date(utc + jakartaOffset));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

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

  const getStockStatus = (qty: number) => {
    if (qty <= 0) return "EMPTY";
    if (qty <= 5) return "CRITICAL";
    return "LOW";
  };

  const getStatusBadgeClass = (status: string) => {
    switch (status) {
      case "EMPTY":
        return "bg-red-900/40 text-red-200";
      case "CRITICAL":
        return "bg-rose-900/40 text-rose-200";
      default:
        return "bg-amber-900/40 text-amber-200";
    }
  };

  useEffect(() => {
    const loadOutlets = async () => {
      try {
        const res = await fetch("/api/outlet?page=1&limit=200", { cache: "no-store" });
        const json = await res.json().catch(() => null);
        const data = Array.isArray(json?.data) ? json.data : [];
        setOutlets(
          data.map((o: any) => ({
            outlet_id: String(o.id),
            outlet_name: String(o.name || "-"),
          }))
        );
      } catch {
        setOutlets([]);
      }
    };

    loadOutlets();
  }, []);

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true);
        setError(null);

        const params = new URLSearchParams();
        params.set("limit", "200");
        if (selectedOutletId) params.set("outlet_id", selectedOutletId);

        const res = await fetch(`/api/monitoring/low-stock?${params.toString()}`, {
          cache: "no-store",
          credentials: "include",
        });
        const json = await res.json().catch(() => null);

        if (!res.ok || json?.success === false) {
          throw new Error(json?.error || `HTTP ${res.status}`);
        }

        const data = Array.isArray(json?.data) ? (json.data as LowStockRow[]) : [];
        setRows(
          data.map((r: any) => ({
            warehouse_id: String(r.warehouse_id),
            warehouse_name: String(r.warehouse_name || "-"),
            item_id: String(r.item_id),
            item_name: String(r.item_name || "-"),
            sku: r.sku ?? null,
            safety_stock: Number(r.safety_stock || 0),
            qty: Number(r.qty || 0),
            unit_name: r.unit_name ?? null,
          }))
        );
      } catch (e: any) {
        setRows([]);
        setError(e?.message || "Gagal memuat low stock outlet");
      } finally {
        setLoading(false);
      }
    };

    load();
  }, [selectedOutletId]);

  useEffect(() => {
    const params = new URLSearchParams();
    if (selectedOutletId) {
      params.set("outlet_id", selectedOutletId);
    }
    router.replace(`/monitoring/low-stock-outlet?${params.toString()}`);
  }, [router, selectedOutletId]);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) => {
      const name = (r.item_name || "").toLowerCase();
      const sku = (r.sku || "").toLowerCase();
      const outletName = (r.warehouse_name || "").toLowerCase();
      return name.includes(q) || sku.includes(q) || outletName.includes(q);
    });
  }, [rows, searchQuery]);

  useEffect(() => {
    setPage(1);
  }, [selectedOutletId, searchQuery]);

  const totalPages = useMemo(() => {
    return Math.max(1, Math.ceil(filteredRows.length / pageSize));
  }, [filteredRows.length, pageSize]);

  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
    if (page < 1) setPage(1);
  }, [page, totalPages]);

  const pagedRows = useMemo(() => {
    const safePage = Math.min(Math.max(page, 1), totalPages);
    const start = (safePage - 1) * pageSize;
    return filteredRows.slice(start, start + pageSize);
  }, [filteredRows, page, pageSize, totalPages]);

  const fromRow = filteredRows.length === 0 ? 0 : (page - 1) * pageSize + 1;
  const toRow = Math.min(page * pageSize, filteredRows.length);

  const handleExportExcel = () => {
    const exportRows = filteredRows.map((r) => {
      const status = getStockStatus(Number(r.qty || 0));
      return {
        Outlet: r.warehouse_name || "-",
        SKU: r.sku || "-",
        Item: r.item_name || "-",
        Stok: Number(r.qty || 0),
        "Safety Stock": Number(r.safety_stock || 0),
        Satuan: r.unit_name || "-",
        Status: status,
      };
    });

    const ws = XLSX.utils.json_to_sheet(exportRows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Low Stock Outlet");

    const now = new Date();
    const ts = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(
      now.getDate()
    ).padStart(2, "0")}_${String(now.getHours()).padStart(2, "0")}${String(
      now.getMinutes()
    ).padStart(2, "0")}`;

    const oidLabel = selectedOutletId && selectedOutletId !== "all" ? selectedOutletId : "all";
    const filename = `low_stock_outlet_${oidLabel}_${ts}.xlsx`;
    XLSX.writeFile(wb, filename);
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-200 font-mono p-3 sm:p-4 flex flex-col gap-4 overflow-x-hidden selection:bg-green-900">
      <header className="flex flex-col md:flex-row md:justify-between md:items-center gap-4 border-b-4 border-emerald-600 pb-4 bg-slate-900/50 p-4 rounded-lg shadow-lg">
        <div className="flex items-center gap-3 sm:gap-4">
          <div className="w-12 h-12 sm:w-16 sm:h-16 bg-emerald-600 rounded flex items-center justify-center shadow-[0_0_15px_rgba(5,150,105,0.6)]">
            <Activity size={40} className="text-white" />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold tracking-wider text-emerald-400 uppercase leading-tight">
              DAWA MONITORING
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
            {formatDateTimeLengkap(currentTime)}
          </div>
        </div>
      </header>

      <div className="w-full mx-auto">
        <div className="flex items-center justify-between gap-3 mb-4">
          <div>
            <h1 className="text-lg sm:text-2xl font-bold text-slate-100">LOW STOCK OUTLET WARNING</h1>
            <p className="text-slate-400 text-xs sm:text-sm">Detail low stock berdasarkan safety stock per outlet.</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExportExcel}
              className="px-3 py-2 rounded-lg border border-emerald-700 text-emerald-200 text-xs sm:text-sm font-semibold hover:bg-emerald-900/30"
            >
              Export Excel
            </button>
            <button
              type="button"
              onClick={() => router.push("/monitoring")}
              className="px-3 py-2 rounded-lg border border-slate-700 text-slate-200 text-xs sm:text-sm font-semibold hover:bg-slate-800"
            >
              Kembali
            </button>
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-lg shadow-sm p-4 sm:p-6">
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="w-full sm:w-72 max-w-md">
              <div className="relative flex items-center w-full h-10 rounded-lg focus-within:shadow-lg bg-slate-950 overflow-hidden border border-slate-700">
                <div className="grid place-items-center h-full w-10 text-slate-500">
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    className="h-5 w-5"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                    />
                  </svg>
                </div>

                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari item, SKU, atau outlet..."
                  className="peer h-full w-full outline-none text-xs sm:text-sm text-slate-200 pr-3 bg-transparent placeholder:text-slate-500"
                />
              </div>
            </div>

            <div className="w-full sm:w-72">
              <select
                value={selectedOutletId}
                onChange={(e) => setSelectedOutletId(e.target.value)}
                className="w-full h-10 rounded-lg border border-slate-700 bg-slate-950 text-xs sm:text-sm text-slate-200 px-3"
              >
                <option value="all">Semua Outlet</option>
                {outlets.map((o) => (
                  <option key={o.outlet_id} value={o.outlet_id}>
                    {o.outlet_name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {loading ? (
            <div className="py-8 flex items-center justify-center text-slate-300 text-sm">
              <div className="flex items-center gap-3">
                <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-500" />
                <span>Sedang memuat data low stock outlet...</span>
              </div>
            </div>
          ) : error ? (
            <div className="py-8 text-center text-red-300 text-sm">{error}</div>
          ) : filteredRows.length === 0 ? (
            <div className="py-8 text-center text-slate-400 text-sm">Tidak ada data low stock untuk filter ini.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs sm:text-sm">
                <thead className="bg-slate-800">
                  <tr className="text-left text-slate-300">
                    <th className="px-3 py-2 font-medium whitespace-nowrap">Outlet</th>
                    <th className="px-3 py-2 font-medium whitespace-nowrap">SKU</th>
                    <th className="px-3 py-2 font-medium">Item</th>
                    <th className="px-3 py-2 font-medium text-center whitespace-nowrap">Stok</th>
                    <th className="px-3 py-2 font-medium text-center whitespace-nowrap">Safety Stock</th>
                    <th className="px-3 py-2 font-medium text-center whitespace-nowrap">Satuan</th>
                    <th className="px-3 py-2 font-medium text-center whitespace-nowrap">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {pagedRows.map((r) => {
                    const status = getStockStatus(Number(r.qty || 0));
                    const isBelowSafety = Number(r.qty || 0) < Number(r.safety_stock || 0);
                    return (
                      <tr
                        key={`${r.warehouse_id}-${r.item_id}`}
                        className={`border-b border-slate-800 ${isBelowSafety ? "bg-red-900/15" : ""}`}
                      >
                        <td className="px-3 py-2 text-slate-200 whitespace-nowrap">{r.warehouse_name}</td>
                        <td className="px-3 py-2 text-slate-400 whitespace-nowrap">{r.sku || "-"}</td>
                        <td className="px-3 py-2 text-slate-100">{r.item_name}</td>
                        <td className="px-3 py-2 text-center font-mono text-slate-100 whitespace-nowrap">
                          {Number(r.qty || 0) === 0 ? "HABIS" : Number(r.qty || 0)}
                        </td>
                        <td className="px-3 py-2 text-center font-mono text-slate-100 whitespace-nowrap">{Number(r.safety_stock || 0)}</td>
                        <td className="px-3 py-2 text-center text-slate-300 whitespace-nowrap">{r.unit_name || "-"}</td>
                        <td className="px-3 py-2 text-center whitespace-nowrap">
                          <span
                            className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold ${getStatusBadgeClass(
                              status
                            )}`}
                          >
                            {status}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>

              <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="text-xs text-slate-400">
                  Menampilkan {fromRow}-{toRow} dari {filteredRows.length}
                </div>

                <div className="flex items-center gap-2">
                  <select
                    value={pageSize}
                    onChange={(e) => setPageSize(Number(e.target.value) || 25)}
                    className="h-9 rounded-lg border border-slate-700 bg-slate-950 text-xs text-slate-200 px-2"
                  >
                    <option value={10}>10</option>
                    <option value={25}>25</option>
                    <option value={50}>50</option>
                    <option value={100}>100</option>
                  </select>

                  <button
                    type="button"
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    disabled={page <= 1}
                    className="h-9 px-3 rounded-lg border border-slate-700 text-xs text-slate-200 hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Prev
                  </button>

                  <div className="text-xs text-slate-300 px-2">
                    {page}/{totalPages}
                  </div>

                  <button
                    type="button"
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    disabled={page >= totalPages}
                    className="h-9 px-3 rounded-lg border border-slate-700 text-xs text-slate-200 hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Next
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function MonitoringLowStockOutletPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-950 text-slate-200 font-mono p-4 flex items-center justify-center">
          Memuat...
        </div>
      }
    >
      <MonitoringLowStockOutletInner />
    </Suspense>
  );
}
