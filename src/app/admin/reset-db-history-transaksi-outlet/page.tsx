"use client";

import React, { useEffect, useState, useRef } from "react";

// --- Types ---
interface TransactionRow {
  id: string;
  order_number: string;
  outlet_name: string;
  total_amount: number;
  status: string; // 'paid', 'pending', etc.
  payment_method_name: string;
  created_at: string;
  // unknown extras
  [key: string]: any;
}

interface ApiResponse {
  data: {
    transaction_count: number;
    rows: TransactionRow[];
    page: number;
    limit: number;
    total_pages: number;
  };
}

// --- Icons ---
const RefreshIcon = ({ className }: { className?: string }) => (
  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" /><path d="M3 3v5h5" /><path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" /><path d="M16 16h5v5" /></svg>
);
const TrashIcon = ({ className }: { className?: string }) => (
  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><path d="M3 6h18" /><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" /><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" /><line x1="10" x2="10" y1="11" y2="17" /><line x1="14" x2="14" y1="11" y2="17" /></svg>
);
const AlertTriangleIcon = ({ className }: { className?: string }) => (
  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" /><path d="M12 9v4" /><path d="M12 17h.01" /></svg>
);
const ChevronLeft = ({ className }: { className?: string }) => (
  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><path d="m15 18-6-6 6-6" /></svg>
);
const ChevronRight = ({ className }: { className?: string }) => (
  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><path d="m9 18 6-6-6-6" /></svg>
);
const ChevronDown = ({ className }: { className?: string }) => (
  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><path d="m6 9 6 6 6-6" /></svg>
);

// --- Helpers ---
const formatCurrency = (amount: number) => {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
};

const formatDate = (dateString: string) => {
  if (!dateString) return "-";
  return new Date(dateString).toLocaleString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const getStatusBadge = (status: string) => {
  const s = (status || "").toLowerCase();
  let colorClass = "bg-gray-100 text-gray-600";

  if (['paid', 'lunas', 'completed', 'success'].includes(s)) {
    colorClass = "bg-green-100 text-green-700 border-green-200";
  } else if (['pending', 'draft', 'process'].includes(s)) {
    colorClass = "bg-yellow-100 text-yellow-700 border-yellow-200";
  } else if (['cancelled', 'failed', 'void'].includes(s)) {
    colorClass = "bg-red-100 text-red-700 border-red-200";
  }

  return (
    <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border ${colorClass} capitalize`}>
      {status || "-"}
    </span>
  );
};

export default function ResetDbHistoryTransaksiOutletPage() {
  const [loading, setLoading] = useState(false);
  const [rows, setRows] = useState<TransactionRow[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const itemsPerPage = 10;

  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Filter State
  const [outlets, setOutlets] = useState<{ id: string; name: string }[]>([]);
  const [selectedOutlet, setSelectedOutlet] = useState<string>("");
  const [showOutletDropdown, setShowOutletDropdown] = useState(false);
  const [outletSearch, setOutletSearch] = useState("");
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setShowOutletDropdown(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Modal State
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleteMode, setDeleteMode] = useState<'all' | 'bulk' | 'single'>('all');
  const [singleDeleteId, setSingleDeleteId] = useState<string | null>(null);
  const [adminPassword, setAdminPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitSuccess, setSubmitSuccess] = useState<string | null>(null);

  const fetchTransactions = async (pageNum: number) => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const qs = new URLSearchParams();
      qs.set("page", pageNum.toString());
      qs.set("limit", itemsPerPage.toString());
      if (selectedOutlet) qs.set("outlet_id", selectedOutlet);

      const res = await fetch(`/api/admin/reset-transactions-history?${qs.toString()}`, {
        cache: "no-store",
      });
      const json: ApiResponse = await res.json();

      if (!res.ok) throw new Error((json as any).error || "Gagal memuat data");

      const data = json.data;
      setRows(data.rows || []);
      setTotalCount(data.transaction_count || 0);
      setTotalPages(data.total_pages || 1);
      setPage(data.page || 1);
      setSelectedIds(new Set()); // Clear selection on page change

    } catch (e: any) {
      setErrorMsg(e.message || "Gagal memuat history transaksi");
      setRows([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTransactions(page);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, selectedOutlet]);

  useEffect(() => {
    const fetchOutlets = async () => {
      try {
        const res = await fetch("/api/outlet?limit=1000");
        const json = await res.json();
        setOutlets(json?.data || []);
      } catch (e) {
        console.error("Gagal memuat outlet:", e);
      }
    };
    fetchOutlets();
  }, []);

  const handleRefresh = () => fetchTransactions(page);

  // --- Bulk Selection ---
  const toggleSelect = (id: string) => {
    const next = new Set(selectedIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelectedIds(next);
  };

  const toggleSelectAll = () => {
    if (selectedIds.size === rows.length && rows.length > 0) {
      setSelectedIds(new Set());
    } else {
      const next = new Set<string>();
      rows.forEach(r => next.add(r.id));
      setSelectedIds(next);
    }
  };

  const openConfirm = (mode: 'all' | 'bulk' | 'single', id?: string) => {
    setDeleteMode(mode);
    setSingleDeleteId(id || null);
    setAdminPassword("");
    setSubmitError(null);
    setSubmitSuccess(null);
    setConfirmOpen(true);
  };

  const closeConfirm = () => {
    if (submitting) return;
    setConfirmOpen(false);
    setSingleDeleteId(null);
  };

  const doAction = async () => {
    setSubmitting(true);
    setSubmitError(null);
    try {
      let res: Response;

      if (deleteMode === 'all') {
        // Reset semua (atau per outlet) via POST
        res = await fetch("/api/admin/reset-transactions-history", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ password: adminPassword, outlet_id: selectedOutlet }),
        });
      } else if (deleteMode === 'bulk') {
        // Hapus yang terpilih via DELETE
        res = await fetch("/api/admin/reset-transactions-history", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ password: adminPassword, ids: Array.from(selectedIds) }),
        });
      } else {
        // Hapus satu transaksi via DELETE
        res = await fetch("/api/admin/reset-transactions-history", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ password: adminPassword, id: singleDeleteId }),
        });
      }

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Gagal menghapus data");
      }

      const successMsg =
        deleteMode === 'all'
          ? (selectedOutlet ? "Berhasil mereset transaksi outlet terpilih!" : "Berhasil mereset seluruh database transaksi!")
          : deleteMode === 'bulk'
          ? `Berhasil menghapus ${selectedIds.size} transaksi terpilih!`
          : "Berhasil menghapus 1 transaksi!";

      setSubmitSuccess(successMsg);
      await fetchTransactions(deleteMode === 'all' ? 1 : page);
      setTimeout(() => closeConfirm(), 1200);
    } catch (e: any) {
      setSubmitError(e.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 p-6 md:p-8">
      <div className="max-w-6xl mx-auto space-y-6">

        {/* Header Section */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
              <RefreshIcon className="w-8 h-8 text-blue-600" />
              Reset History Transaksi
            </h1>
            <p className="text-sm text-gray-500 mt-1">
              Kelola & Hapus Data Penjualan Outlet (Transaction & Items)
            </p>
          </div>
          <div className="flex flex-col sm:flex-row items-end sm:items-center gap-3 mt-4 md:mt-0">
            {/* Searchable Combobox Outlet */}
            <div className="relative" ref={dropdownRef}>
              <div
                className={`border border-gray-300 rounded-lg px-4 py-2 text-sm bg-white cursor-pointer flex items-center justify-between min-w-[200px] transition-colors focus:ring-2 focus:ring-blue-500 outline-none ${showOutletDropdown ? 'ring-2 ring-blue-500 border-transparent' : 'hover:bg-gray-50'}`}
                onClick={() => setShowOutletDropdown(!showOutletDropdown)}
                tabIndex={0}
              >
                <span className={`truncate max-w-[150px] ${selectedOutlet ? "text-gray-900 font-medium" : "text-gray-600"}`}>
                  {selectedOutlet ? outlets.find(o => o.id === selectedOutlet)?.name || "Outlet Tidak Diketahui" : "Semua Outlet"}
                </span>
                <ChevronDown className={`w-4 h-4 ml-2 text-gray-500 transition-transform duration-200 ${showOutletDropdown ? 'rotate-180' : ''}`} />
              </div>

              {showOutletDropdown && (
                <div className="absolute top-12 right-0 w-[280px] sm:w-[300px] bg-white border border-gray-200 rounded-xl shadow-xl z-50 overflow-hidden transform transition-all animate-in fade-in slide-in-from-top-2">
                  <div className="p-2 border-b border-gray-100 bg-gray-50/50">
                    <input autoComplete="off" 
                      type="text"
                      placeholder="Cari nama outlet..."
                      className="w-full px-3 py-2 text-sm text-gray-900 border border-gray-300 rounded-lg outline-none focus:ring-2 focus:ring-blue-500 transition-shadow bg-white"
                      value={outletSearch}
                      onChange={(e) => setOutletSearch(e.target.value)}
                      autoFocus
                    />
                  </div>
                  <div className="max-h-60 overflow-y-auto w-full py-1">
                    <div
                      className={`px-4 py-2.5 text-sm cursor-pointer hover:bg-blue-50 transition-colors ${selectedOutlet === "" ? 'bg-blue-50/50 font-semibold text-blue-700' : 'text-gray-700'}`}
                      onClick={() => {
                        setSelectedOutlet("");
                        setPage(1);
                        setShowOutletDropdown(false);
                        setOutletSearch("");
                      }}
                    >
                      Semua Outlet
                    </div>
                    {outlets.filter(o => o.name.toLowerCase().includes(outletSearch.toLowerCase())).map(o => (
                      <div
                        key={o.id}
                        className={`px-4 py-2.5 text-sm cursor-pointer hover:bg-blue-50 transition-colors truncate ${selectedOutlet === o.id ? 'bg-blue-50/50 font-semibold text-blue-700' : 'text-gray-700'}`}
                        onClick={() => {
                          setSelectedOutlet(o.id);
                          setPage(1);
                          setShowOutletDropdown(false);
                          setOutletSearch("");
                        }}
                      >
                        {o.name}
                      </div>
                    ))}
                    {outlets.filter(o => o.name.toLowerCase().includes(outletSearch.toLowerCase())).length === 0 && (
                      <div className="px-4 py-3 text-sm text-gray-400 text-center italic">
                        Outlet tidak ditemukan
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="bg-white px-4 py-2 rounded-lg border border-gray-200 shadow-sm text-sm whitespace-nowrap flex-shrink-0">
              <span className="text-gray-500">Total Transaksi:</span>
              <span className="ml-2 font-bold text-blue-600 text-lg">{loading && totalCount === 0 ? "..." : totalCount.toLocaleString()}</span>
            </div>

            <button
              onClick={() => openConfirm('all')}
              className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-lg text-sm font-semibold shadow-sm flex items-center gap-2 transition-colors whitespace-nowrap"
              title={selectedOutlet ? "Hapus Transaksi Outlet Ini" : "Hapus SEMUA Transaksi"}
            >
              <TrashIcon className="w-4 h-4" />
              <span className="hidden sm:inline">{selectedOutlet ? "Reset Outlet Ini" : "Reset Database"}</span>
              <span className="sm:hidden">Reset</span>
            </button>
          </div>
        </div>

        {/* Error Alert */}
        {errorMsg && (
          <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg flex items-center gap-3">
            <AlertTriangleIcon className="w-5 h-5" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* content */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden flex flex-col min-h-[500px]">
          {/* Toolbar */}
          <div className="px-6 py-4 border-b border-gray-100 flex justify-between items-center bg-gray-50/50">
            <div className="flex items-center gap-4">
              <h2 className="font-semibold text-gray-700">Data Transaksi Terbaru</h2>
              {selectedIds.size > 0 && (
                <button
                  onClick={() => openConfirm('bulk')}
                  className="flex items-center gap-1 px-3 py-1 bg-red-50 text-red-600 rounded-md text-xs font-semibold border border-red-100 hover:bg-red-100 transition-colors animate-in fade-in zoom-in duration-200"
                >
                  <TrashIcon className="w-3 h-3" />
                  Hapus {selectedIds.size} Terpilih
                </button>
              )}
            </div>
            <button
              onClick={handleRefresh}
              disabled={loading}
              className="text-gray-500 hover:text-blue-600 p-2 rounded-full hover:bg-white transition-all"
              title="Refresh Data"
            >
              <RefreshIcon className={`w-5 h-5 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>

          {/* Table */}
          <div className="flex-1 overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-200 text-gray-600 text-xs uppercase tracking-wider">
                  <th className="px-6 py-3 font-semibold w-12">
                    <input autoComplete="off" 
                      type="checkbox"
                      className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                      checked={rows.length > 0 && selectedIds.size === rows.length}
                      onChange={toggleSelectAll}
                    />
                  </th>
                  <th className="px-6 py-3 font-semibold w-16">No</th>
                  <th className="px-6 py-3 font-semibold">Order / ID</th>
                  <th className="px-6 py-3 font-semibold">Outlet</th>
                  <th className="px-6 py-3 font-semibold">Tanggal</th>
                  <th className="px-6 py-3 font-semibold">Pembayaran</th>
                  <th className="px-6 py-3 font-semibold">Total</th>
                  <th className="px-6 py-3 font-semibold">Status</th>
                  <th className="px-6 py-3 font-semibold text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {loading && rows.length === 0 ? (
                  // Skeleton Loading
                  [...Array(5)].map((_, i) => (
                    <tr key={i} className="animate-pulse">
                      <td className="px-6 py-4"><div className="h-4 bg-gray-200 rounded w-4"></div></td>
                      <td className="px-6 py-4"><div className="h-4 bg-gray-200 rounded w-8"></div></td>
                      <td className="px-6 py-4"><div className="h-4 bg-gray-200 rounded w-24 mb-1"></div><div className="h-3 bg-gray-100 rounded w-16"></div></td>
                      <td className="px-6 py-4"><div className="h-4 bg-gray-200 rounded w-32"></div></td>
                      <td className="px-6 py-4"><div className="h-4 bg-gray-200 rounded w-24"></div></td>
                      <td className="px-6 py-4"><div className="h-4 bg-gray-200 rounded w-20"></div></td>
                      <td className="px-6 py-4"><div className="h-4 bg-gray-200 rounded w-24"></div></td>
                      <td className="px-6 py-4"><div className="h-6 bg-gray-200 rounded-full w-16"></div></td>
                      <td className="px-6 py-4 text-right"><div className="h-8 bg-gray-200 rounded w-8 ml-auto"></div></td>
                    </tr>
                  ))
                ) : rows.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="px-6 py-12 text-center text-gray-500">
                      <div className="flex flex-col items-center justify-center gap-3">
                        <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center">
                          <RefreshIcon className="w-8 h-8 text-gray-400" />
                        </div>
                        <p className="font-medium">Belum ada data transaksi</p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  rows.map((row, idx) => (
                    <tr key={row.id} className={`hover:bg-blue-50/30 transition-colors group ${selectedIds.has(row.id) ? 'bg-blue-50/50' : ''}`}>
                      <td className="px-6 py-4">
                        <input autoComplete="off" 
                          type="checkbox"
                          className="rounded border-gray-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                          checked={selectedIds.has(row.id)}
                          onChange={() => toggleSelect(row.id)}
                        />
                      </td>
                      <td className="px-6 py-4 text-gray-500 font-mono text-xs">
                        {((page - 1) * itemsPerPage) + idx + 1}
                      </td>
                      <td className="px-6 py-4">
                        <div className="font-semibold text-gray-800 text-sm">{row.order_number || "-"}</div>
                        <div className="text-xs text-gray-400 font-mono mt-0.5 truncate max-w-[100px]" title={row.id}>{row.id}</div>
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-700">
                        {row.outlet_name || "Unknown"}
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-600">
                        {formatDate(row.created_at)}
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-600">
                        {row.payment_method_name || "-"}
                      </td>
                      <td className="px-6 py-4 font-mono text-sm text-gray-800 font-medium">
                        {formatCurrency(row.total_amount)}
                      </td>
                      <td className="px-6 py-4">
                        {getStatusBadge(row.status)}
                      </td>
                      <td className="px-6 py-4 text-right">
                        <button
                          onClick={() => openConfirm('single', row.id)}
                          className="text-gray-400 hover:text-red-600 transition-colors p-2 hover:bg-red-50 rounded-lg"
                          title="Hapus Permanen"
                        >
                          <TrashIcon className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <div className="px-6 py-4 border-t border-gray-100 bg-gray-50 flex items-center justify-between">
            <div className="text-sm text-gray-500">
              Halaman <span className="font-semibold text-gray-800">{page}</span> dari <span className="font-semibold text-gray-800">{totalPages}</span>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => setPage(p => Math.max(1, p - 1))}
                disabled={page === 1 || loading}
                className="px-3 py-1.5 border border-gray-300 rounded-lg bg-white text-gray-600 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed text-sm font-medium flex items-center gap-1"
              >
                <ChevronLeft className="w-4 h-4" /> Prev
              </button>
              <button
                onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                disabled={page >= totalPages || loading}
                className="px-3 py-1.5 border border-gray-300 rounded-lg bg-white text-gray-600 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed text-sm font-medium flex items-center gap-1"
              >
                Next <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Confirmation Modal - dipakai untuk semua mode hapus */}
      {confirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden transform transition-all scale-100">
            <div className="bg-red-50 p-6 border-b border-red-100 flex items-start gap-4">
              <div className="bg-red-100 p-2 rounded-full flex-shrink-0">
                <AlertTriangleIcon className="w-6 h-6 text-red-600" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-red-700">
                  {deleteMode === 'all'
                    ? (selectedOutlet ? "Reset Transaksi Outlet?" : "Reset Seluruh Database?")
                    : deleteMode === 'bulk'
                    ? `Hapus ${selectedIds.size} Transaksi Terpilih?`
                    : "Hapus Transaksi Ini?"}
                </h3>
                <p className="text-red-600/80 text-sm mt-1">
                  {deleteMode === 'all'
                    ? <>Tindakan ini akan menghapus <b>{totalCount.toLocaleString()} transaksi</b> secara permanen. Data tidak dapat dikembalikan.</>
                    : deleteMode === 'bulk'
                    ? <>Akan menghapus <b>{selectedIds.size} transaksi</b> yang dipilih secara permanen.</>                    
                    : <>Akan menghapus <b>1 transaksi</b> ini secara permanen.</>}
                </p>
              </div>
            </div>

            <div className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Konfirmasi Password Admin</label>
                <input autoComplete="new-password" 
                  type="password"
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-red-500 outline-none transition-all"
                  placeholder="Masukkan password akun yang sedang login..."
                  value={adminPassword}
                  onChange={e => setAdminPassword(e.target.value)}
                  autoFocus
                />
              </div>

              {submitError && (
                <div className="text-sm text-red-600 bg-red-50 p-3 rounded-lg border border-red-100">
                  {submitError}
                </div>
              )}
              {submitSuccess && (
                <div className="text-sm text-green-600 bg-green-50 p-3 rounded-lg border border-green-100">
                  {submitSuccess}
                </div>
              )}
            </div>

            <div className="p-4 bg-gray-50 text-right flex justify-end gap-3">
              <button
                onClick={closeConfirm}
                disabled={submitting}
                className="px-4 py-2 text-gray-600 hover:bg-gray-200 rounded-lg font-medium text-sm transition-colors"
              >
                Batal
              </button>
              <button
                onClick={doAction}
                disabled={!adminPassword || submitting}
                className="px-6 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg font-bold text-sm shadow-md disabled:opacity-50 disabled:shadow-none transition-all transform active:scale-95"
              >
                {submitting ? "Memproses..." : (
                  deleteMode === 'all' ? "Ya, Hapus Semua" :
                  deleteMode === 'bulk' ? `Ya, Hapus ${selectedIds.size}` :
                  "Ya, Hapus"
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
