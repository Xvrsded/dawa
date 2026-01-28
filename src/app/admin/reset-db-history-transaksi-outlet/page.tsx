"use client";

import React, { useEffect, useState } from "react";

type AnyRow = Record<string, any>;

function getColumns(sample: AnyRow | null | undefined) {
  const preferred = [
    "order_number",
    "outlet_name",
    "total_amount",
    "status",
    "payment_method_name",
    "created_at",
  ];
  const alwaysEnd = ["id"];

  const keys = sample ? Object.keys(sample) : [];
  const cols: string[] = [];

  for (const k of preferred) if (keys.includes(k)) cols.push(k);
  for (const k of keys) {
    if (cols.includes(k)) continue;
    if (alwaysEnd.includes(k)) continue;
    cols.push(k);
  }
  for (const k of alwaysEnd) if (keys.includes(k)) cols.push(k);

  return cols.length > 0 ? cols : ["-"];
}

function formatCell(v: any) {
  if (v === null || v === undefined) return "";
  if (v instanceof Date) {
    return new Intl.DateTimeFormat("id-ID", {
      timeZone: "Asia/Jakarta",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    }).format(v);
  }
  if (typeof v === "object") return JSON.stringify(v);
  const s = String(v);
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/.test(s)) {
    const d = new Date(s);
    if (!Number.isNaN(d.getTime())) {
      return new Intl.DateTimeFormat("id-ID", {
        timeZone: "Asia/Jakarta",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      }).format(d);
    }
  }
  if (s.length > 28 && s.includes("-")) return s.slice(0, 8) + "…" + s.slice(-4);
  return s;
}

export default function ResetDbHistoryTransaksiOutletPage() {
  const [count, setCount] = useState<number>(0);
  const [rows, setRows] = useState<AnyRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 5; // Tampilkan 5 data per halaman
  
  // Calculate pagination
  const totalPages = Math.ceil(rows.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const currentRows = rows.slice(startIndex, endIndex);

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [adminPassword, setAdminPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitSuccess, setSubmitSuccess] = useState<string | null>(null);

  const fetchCount = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/admin/reset-transactions-history", {
        cache: "no-store",
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.error || "Gagal memuat data");
      setCount(Number(json?.data?.transaction_count || 0));
      setRows((json?.data?.rows || []) as AnyRow[]);
    } catch (e: any) {
      setErrorMsg(e?.message || "Gagal memuat data");
      setRows([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCount();
  }, []);

  const openConfirm = () => {
    setAdminPassword("");
    setSubmitError(null);
    setSubmitSuccess(null);
    setConfirmOpen(true);
  };

  const closeConfirm = () => {
    if (submitting) return;
    setConfirmOpen(false);
    setAdminPassword("");
    setSubmitError(null);
    setSubmitSuccess(null);
  };

  const doReset = async () => {
    setSubmitting(true);
    setSubmitError(null);
    setSubmitSuccess(null);

    try {
      const res = await fetch("/api/admin/reset-transactions-history", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: adminPassword }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.success) {
        throw new Error(json?.error || "Gagal reset data");
      }
      setSubmitSuccess("History transaksi outlet berhasil di-reset");
      await fetchCount();
      setTimeout(() => closeConfirm(), 800);
    } catch (e: any) {
      setSubmitError(e?.message || "Gagal reset data");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-100 p-6">
      <div className="max-w-4xl mx-auto">
        <div className="mb-4">
          <h1 className="text-xl sm:text-2xl md:text-3xl font-bold text-gray-800">
            Reset History Transaksi Outlet
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            Fitur ini akan menghapus semua data transaksi penjualan dari semua Outlet.
            <br />
            Data yang dihapus: <b>Transaction</b>, <b>TransactionItems</b>.
          </p>
        </div>

        {errorMsg && (
          <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {errorMsg}
          </div>
        )}

        <div className="bg-white rounded-lg shadow-sm p-4 mb-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="text-sm text-gray-700">
              Total transaksi saat ini: <span className="font-semibold">{loading ? "..." : String(count)}</span>
            </div>
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <button
                onClick={fetchCount}
                disabled={loading}
                className={`px-4 py-2 rounded-lg text-sm font-semibold transition-colors ${
                  loading
                    ? "bg-gray-300 text-gray-600 cursor-not-allowed"
                    : "bg-blue-600 text-white hover:bg-blue-700 cursor-pointer"
                }`}
              >
                {loading ? "Memuat..." : "Refresh"}
              </button>
              <button
                onClick={openConfirm}
                className="px-4 py-2 rounded-lg text-sm font-semibold bg-red-600 hover:bg-red-700 text-white cursor-pointer"
              >
                Reset
              </button>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow-sm overflow-hidden border border-gray-200">
          {/* Scroll hint */}
          <div className="bg-blue-50 border-b border-blue-200 px-4 py-2 flex items-center gap-2 text-xs sm:text-sm text-blue-700">
            <svg className="w-4 h-4 animate-pulse" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 5l7 7-7 7M5 5l7 7-7 7" />
            </svg>
            <span className="font-medium">Geser tabel ke samping untuk melihat semua kolom</span>
            <svg className="w-4 h-4 animate-pulse" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 5l7 7-7 7M5 5l7 7-7 7" />
            </svg>
          </div>
          
          {/* Table wrapper with gradient indicators */}
          <div className="relative">
            {/* Left gradient shadow */}
            <div className="absolute left-0 top-0 bottom-0 w-8 bg-gradient-to-r from-white to-transparent pointer-events-none z-[5] hidden sm:block"></div>
            
            {/* Right gradient shadow */}
            <div className="absolute right-0 top-0 bottom-0 w-8 bg-gradient-to-l from-white to-transparent pointer-events-none z-[5] hidden sm:block"></div>
            
            <div className="overflow-x-auto max-h-[500px] overflow-y-auto scrollbar-thin scrollbar-thumb-blue-400 scrollbar-track-gray-100 hover:scrollbar-thumb-blue-500">
              <table className="w-full relative min-w-max">
                <thead className="bg-gray-50 sticky top-0 z-10 shadow-sm">
                  <tr>
                    {getColumns(rows.length > 0 ? rows[0] : null).map((k) => (
                      <th
                        key={k}
                        className="px-3 sm:px-4 py-3 text-left text-xs font-semibold text-white uppercase tracking-wider bg-blue-500 whitespace-nowrap"
                      >
                        {k.replace(/_/g, " ")}
                      </th>
                    ))}
                    <th className="px-3 sm:px-4 py-3 text-left text-xs font-semibold text-white uppercase tracking-wider bg-blue-500 whitespace-nowrap sticky right-0 z-20">
                      Aksi
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {loading ? (
                    <tr>
                      <td
                        colSpan={Math.max(1, getColumns(rows.length > 0 ? rows[0] : null).length) + 1}
                        className="px-3 sm:px-4 py-6 text-center text-xs sm:text-sm font-semibold text-gray-800"
                      >
                        Memuat data...
                      </td>
                    </tr>
                  ) : currentRows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={Math.max(1, getColumns(rows.length > 0 ? rows[0] : null).length) + 1}
                        className="px-3 sm:px-4 py-6 text-center text-xs sm:text-sm font-semibold text-gray-800"
                      >
                        Tidak ada data
                      </td>
                    </tr>
                  ) : (
                    currentRows.map((r, idx) => (
                      <tr key={idx} className={idx % 2 === 0 ? "bg-white" : "bg-gray-50"}>
                        {getColumns(rows[0]).map((k) => (
                          <td
                            key={k}
                            className={`px-3 sm:px-4 py-3 whitespace-nowrap text-xs sm:text-sm text-gray-700 ${
                              k === "id" || k === "order_number" ? "font-mono text-gray-500" : ""
                            }`}
                          >
                            {formatCell(r?.[k])}
                          </td>
                        ))}
                        <td className="px-3 sm:px-4 py-3 whitespace-nowrap text-xs sm:text-sm text-gray-700">
                           <button
                             onClick={async () => {
                               if(confirm("Yakin hapus transaksi ini?")) {
                                 try {
                                   const res = await fetch(`/api/admin/reset-transactions-history?id=${r.id}`, { method: "DELETE" });
                                   if(!res.ok) throw new Error("Gagal hapus");
                                   fetchCount();
                                 } catch(e) {
                                    alert("Gagal menghapus data");
                                 }
                               }
                             }}
                             className="text-red-600 hover:text-red-900 font-semibold text-xs sm:text-sm"
                           >
                             Hapus
                           </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
          
          {/* Pagination Controls */}
          {rows.length > itemsPerPage && (
            <div className="bg-gray-50 px-4 py-3 border-t border-gray-200 flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="text-xs sm:text-sm text-gray-700">
                Menampilkan <span className="font-semibold">{startIndex + 1}</span> - <span className="font-semibold">{Math.min(endIndex, rows.length)}</span> dari <span className="font-semibold">{rows.length}</span> transaksi
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                  disabled={currentPage === 1}
                  className="px-3 py-1.5 rounded-lg text-xs sm:text-sm font-medium bg-white border border-gray-300 text-gray-700 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  ← Sebelumnya
                </button>
                <div className="flex items-center gap-1">
                  {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
                    <button
                      key={page}
                      onClick={() => setCurrentPage(page)}
                      className={`px-3 py-1.5 rounded-lg text-xs sm:text-sm font-medium ${
                        currentPage === page
                          ? "bg-blue-600 text-white"
                          : "bg-white border border-gray-300 text-gray-700 hover:bg-gray-50"
                      }`}
                    >
                      {page}
                    </button>
                  ))}
                </div>
                <button
                  onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                  disabled={currentPage === totalPages}
                  className="px-3 py-1.5 rounded-lg text-xs sm:text-sm font-medium bg-white border border-gray-300 text-gray-700 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Selanjutnya →
                </button>
              </div>
            </div>
          )}
        </div>

        {confirmOpen && (
          <div className="fixed inset-0 z-[10005] flex items-center justify-center bg-black/60 p-4">
            <div className="bg-white rounded-xl shadow-xl p-4 sm:p-6 w-full max-w-md text-gray-800">
              <h3 className="text-base sm:text-lg font-semibold text-red-600">⚠ Konfirmasi Reset History Transaksi</h3>
              <p className="text-xs sm:text-sm text-gray-600 mt-2">
                Total data yang akan dihapus: <span className="font-semibold">{String(count)}</span>
                <br />
                Tindakan ini <b>TIDAK DAPAT DIBATALKAN</b>. Semua riwayat penjualan kasir akan hilang permanen.
              </p>

              <div className="mt-4">
                <label className="text-xs sm:text-sm font-semibold text-gray-800">Password Akun Login</label>
                <input
                  type="password"
                  value={adminPassword}
                  onChange={(e) => setAdminPassword(e.target.value)}
                  className="mt-2 w-full px-3 py-2 border border-gray-300 rounded-lg text-xs sm:text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="Masukkan password akun yang sedang login..."
                />
              </div>

              {submitError && (
                <div className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs sm:text-sm text-red-700">
                  {submitError}
                </div>
              )}
              {submitSuccess && (
                <div className="mt-3 rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-xs sm:text-sm text-green-700">
                  {submitSuccess}
                </div>
              )}

              <div className="mt-6 flex flex-col-reverse sm:flex-row justify-end gap-2 sm:gap-3">
                <button
                  onClick={closeConfirm}
                  disabled={submitting}
                  className="px-4 py-2 rounded-lg bg-gray-200 hover:bg-gray-300 text-gray-800 text-sm disabled:opacity-50 w-full sm:w-auto"
                >
                  Batal
                </button>
                <button
                  onClick={doReset}
                  disabled={submitting || !adminPassword}
                  className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-sm disabled:opacity-50 w-full sm:w-auto"
                >
                  {submitting ? "Memproses..." : "Ya, Hapus Semua"}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
