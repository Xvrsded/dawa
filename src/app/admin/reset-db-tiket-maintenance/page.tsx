"use client";

import React, { useEffect, useState } from "react";

type AnyRow = Record<string, any>;

function getColumns(sample: AnyRow | null | undefined) {
  const preferred = [
    "outlet_name",
    "title",
    "status",
    "priority",
    "requested_at",
    "assigned_at",
    "completed_at",
    "created_at",
  ];
  const alwaysEnd = ["outlet_id", "id"];

  const keys = sample ? Object.keys(sample) : [];
  const cols: string[] = [];

  for (const k of preferred) if (keys.includes(k)) cols.push(k);
  // add any remaining keys except noisy ones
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
  // detect ISO datetime strings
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
  // shorten UUID-ish values for readability
  if (s.length > 28 && s.includes("-")) return s.slice(0, 8) + "…" + s.slice(-4);
  return s;
}

export default function ResetDbTiketMaintenancePage() {
  const [count, setCount] = useState<number>(0);
  const [rows, setRows] = useState<AnyRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [adminPassword, setAdminPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitSuccess, setSubmitSuccess] = useState<string | null>(null);
  
  // State for checkbox selection
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [selectAll, setSelectAll] = useState(false);

  // Handle individual checkbox selection
  const handleCheckboxChange = (id: string) => {
    const newSelectedIds = new Set(selectedIds);
    if (newSelectedIds.has(id)) {
      newSelectedIds.delete(id);
    } else {
      newSelectedIds.add(id);
    }
    setSelectedIds(newSelectedIds);
    
    // Update select all state
    setSelectAll(newSelectedIds.size === rows.length && rows.length > 0);
  };

  // Handle select all checkbox
  const handleSelectAllChange = () => {
    if (selectAll) {
      setSelectedIds(new Set());
      setSelectAll(false);
    } else {
      const allIds = rows.map(row => row.id).filter(Boolean);
      setSelectedIds(new Set(allIds));
      setSelectAll(true);
    }
  };

  // Reset selections when data changes
  useEffect(() => {
    setSelectedIds(new Set());
    setSelectAll(false);
  }, [rows]);

  const fetchCount = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/admin/reset-maintenance-jobs", {
        cache: "no-store",
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.error || "Gagal memuat data");
      setCount(Number(json?.data?.maintenance_job_count || 0));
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
      const res = await fetch("/api/admin/reset-maintenance-jobs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          password: adminPassword,
          selectedIds: Array.from(selectedIds)
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.success) {
        throw new Error(json?.error || "Gagal reset data");
      }
      const deletedCount = selectedIds.size > 0 ? selectedIds.size : count;
      setSubmitSuccess(`${deletedCount} data tiket maintenance berhasil dihapus`);
      setSelectedIds(new Set());
      setSelectAll(false);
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
            Reset Tiket Maintenance
          </h1>
         
        </div>

        {errorMsg && (
          <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {errorMsg}
          </div>
        )}

        <div className="bg-white rounded-lg shadow-sm p-4 mb-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="text-sm text-gray-700">
              Total data saat ini: <span className="font-semibold">{loading ? "..." : String(count)}</span>
              {selectedIds.size > 0 && (
                <span className="ml-4 text-blue-600">
                  <span className="font-semibold">{selectedIds.size}</span> data dipilih
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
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
              {selectedIds.size > 0 && (
                <button
                  onClick={() => {
                    setSelectedIds(new Set());
                    setSelectAll(false);
                  }}
                  className="px-4 py-2 rounded-lg text-sm font-semibold bg-gray-500 hover:bg-gray-600 text-white cursor-pointer"
                >
                  Clear Selection
                </button>
              )}
              <button
                onClick={openConfirm}
                disabled={selectedIds.size === 0 && count === 0}
                className={`px-4 py-2 rounded-lg text-sm font-semibold ${
                  selectedIds.size === 0 && count === 0
                    ? "bg-gray-300 text-gray-600 cursor-not-allowed"
                    : "bg-red-600 hover:bg-red-700 text-white cursor-pointer"
                }`}
              >
                {selectedIds.size > 0 ? `Hapus (${selectedIds.size})` : "Hapus Semua"}
              </button>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-white uppercase tracking-wider bg-blue-500 w-12">
                    <input autoComplete="off" 
                      type="checkbox"
                      checked={selectAll}
                      onChange={handleSelectAllChange}
                      disabled={rows.length === 0}
                      className="rounded border-gray-300"
                    />
                  </th>
                  {getColumns(rows.length > 0 ? rows[0] : null).map((k) => (
                    <th
                      key={k}
                      className="px-4 py-3 text-left text-xs font-semibold text-white uppercase tracking-wider bg-blue-500"
                    >
                      {k}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {loading ? (
                  <tr>
                    <td
                      colSpan={Math.max(1, getColumns(rows.length > 0 ? rows[0] : null).length) + 1}
                      className="px-4 py-6 text-center text-sm font-semibold text-gray-800"
                    >
                      Memuat data...
                    </td>
                  </tr>
                ) : rows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={Math.max(1, getColumns(rows.length > 0 ? rows[0] : null).length) + 1}
                      className="px-4 py-6 text-center text-sm font-semibold text-gray-800"
                    >
                      Tidak ada data
                    </td>
                  </tr>
                ) : (
                  rows.map((r: any, idx: number) => (
                    <tr key={idx} className={idx % 2 === 0 ? "bg-white" : "bg-gray-50"}>
                      <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-700">
                        <input autoComplete="off" 
                          type="checkbox"
                          checked={selectedIds.has(r.id)}
                          onChange={() => handleCheckboxChange(r.id)}
                          className="rounded border-gray-300"
                        />
                      </td>
                      {getColumns(rows[0]).map((k) => (
                        <td
                          key={k}
                          className={`px-4 py-3 whitespace-nowrap text-sm text-gray-700 ${
                            k === "id" || k === "outlet_id" ? "font-mono text-gray-500" : ""
                          }`}
                        >
                          {formatCell(r?.[k])}
                        </td>
                      ))}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {confirmOpen && (
          <div className="fixed inset-0 z-[10005] flex items-center justify-center bg-black/60">
            <div className="bg-white rounded-xl shadow-xl p-6 w-full max-w-md text-gray-800">
              <h3 className="text-lg font-semibold">Konfirmasi Hapus Tiket Maintenance</h3>
              <p className="text-sm text-gray-600 mt-2">
                {selectedIds.size > 0 ? (
                  <>Total data yang akan dihapus: <span className="font-semibold">{selectedIds.size}</span> data yang dipilih</>
                ) : (
                  <>Total data yang akan dihapus: <span className="font-semibold">{String(count)}</span> data</>
                )}
              </p>

              <div className="mt-4">
                <label className="text-sm font-semibold text-gray-800">Password Akun Login</label>
                <input autoComplete="new-password" 
                  type="password"
                  value={adminPassword}
                  onChange={(e) => setAdminPassword(e.target.value)}
                  className="mt-2 w-full px-3 py-2 border border-gray-300 rounded-lg text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="Masukkan password akun yang sedang login..."
                />
              </div>

              {submitError && (
                <div className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                  {submitError}
                </div>
              )}
              {submitSuccess && (
                <div className="mt-3 rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-700">
                  {submitSuccess}
                </div>
              )}

              <div className="mt-6 flex justify-end gap-3">
                <button
                  onClick={closeConfirm}
                  disabled={submitting}
                  className="px-4 py-2 rounded-lg bg-gray-200 hover:bg-gray-300 text-gray-800 text-sm disabled:opacity-50"
                >
                  Batal
                </button>
                <button
                  onClick={doReset}
                  disabled={submitting || !adminPassword}
                  className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-sm disabled:opacity-50"
                >
                  {submitting ? "Memproses..." : "Ya, Reset"}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
