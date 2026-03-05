"use client";

import React, { useEffect, useState } from "react";
import { formatCell } from "@/utils/datetime";

type AnyRow = Record<string, any>;

function getColumns(sample: AnyRow | null | undefined) {
  const preferred = [
    "outlet_name",
    "outlet_keeper_name",
    "username",
    "check_in_time",
    "check_out_time",
    "status",
    "note",
    "created_at",
  ];
  const alwaysEnd = ["id", "outlet_id", "outlet_keeper_id", "user_id"];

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

export default function ResetDataAbsenPage() {
  const [count, setCount] = useState<number>(0);
  const [rows, setRows] = useState<AnyRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [selectAll, setSelectAll] = useState(false);

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleteMode, setDeleteMode] = useState<'all' | 'selected'>('all');
  const [adminPassword, setAdminPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitSuccess, setSubmitSuccess] = useState<string | null>(null);

  const fetchCount = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/admin/reset-outlet-attendance", {
        cache: "no-store",
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.error || "Gagal memuat data");
      setCount(Number(json?.data?.outlet_attendance_count || 0));
      setRows((json?.data?.rows || []) as AnyRow[]);
      // Reset selection when data changes
      setSelectedIds(new Set());
      setSelectAll(false);
    } catch (e: any) {
      setErrorMsg(e?.message || "Gagal memuat data");
      setRows([]);
      setSelectedIds(new Set());
      setSelectAll(false);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCount();
  }, []);

  const openConfirm = (mode: 'all' | 'selected' = 'all') => {
    setDeleteMode(mode);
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

  const handleSelectAll = (checked: boolean) => {
    setSelectAll(checked);
    if (checked) {
      const allIds = new Set(rows.map(r => r.id));
      setSelectedIds(allIds);
    } else {
      setSelectedIds(new Set());
    }
  };

  const handleSelectRow = (id: string, checked: boolean) => {
    const newSelected = new Set(selectedIds);
    if (checked) {
      newSelected.add(id);
    } else {
      newSelected.delete(id);
    }
    setSelectedIds(newSelected);
    setSelectAll(newSelected.size === rows.length && rows.length > 0);
  };

  const doReset = async () => {
    setSubmitting(true);
    setSubmitError(null);
    setSubmitSuccess(null);

    try {
      const payload: any = { password: adminPassword };
      if (deleteMode === 'selected') {
        payload.ids = Array.from(selectedIds);
      }

      const res = await fetch("/api/admin/reset-outlet-attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.success) {
        throw new Error(json?.error || "Gagal reset data");
      }
      
      const deletedCount = deleteMode === 'selected' ? selectedIds.size : json?.deleted?.outlet_attendance || 0;
      setSubmitSuccess(`Berhasil menghapus ${deletedCount} data absen`);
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
            Reset Data Absen
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            Fitur ini akan menghapus semua data absensi pada tabel <b>outlet_attendance</b>.
          </p>
        </div>

        {errorMsg && (
          <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {errorMsg}
          </div>
        )}

        <div className="bg-white rounded-lg shadow-sm p-4 mb-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="text-sm text-gray-700">
              Total data saat ini:{" "}
              <span className="font-semibold">{loading ? "..." : String(count)}</span>
              {selectedIds.size > 0 && (
                <span className="ml-3 text-blue-600">
                  ({selectedIds.size} data dipilih)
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
                  onClick={() => openConfirm('selected')}
                  className="px-4 py-2 rounded-lg text-sm font-semibold bg-orange-600 hover:bg-orange-700 text-white cursor-pointer"
                >
                  Hapus ({selectedIds.size})
                </button>
              )}
              <button
                onClick={() => openConfirm('all')}
                className="px-4 py-2 rounded-lg text-sm font-semibold bg-red-600 hover:bg-red-700 text-white cursor-pointer"
              >
                Reset Semua
              </button>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-4 py-3 text-left">
                    <input autoComplete="off" 
                      type="checkbox"
                      checked={selectAll}
                      onChange={(e) => handleSelectAll(e.target.checked)}
                      className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                      disabled={loading || rows.length === 0}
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
                      colSpan={Math.max(1, getColumns(rows.length > 0 ? rows[0] : null).length + 1)}
                      className="px-4 py-6 text-center text-sm font-semibold text-gray-800"
                    >
                      Memuat data...
                    </td>
                  </tr>
                ) : rows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={Math.max(1, getColumns(rows.length > 0 ? rows[0] : null).length + 1)}
                      className="px-4 py-6 text-center text-sm font-semibold text-gray-800"
                    >
                      Tidak ada data
                    </td>
                  </tr>
                ) : (
                  rows.map((r, idx) => (
                    <tr key={idx} className={idx % 2 === 0 ? "bg-white" : "bg-gray-50"}>
                      <td className="px-4 py-3">
                        <input autoComplete="off" 
                          type="checkbox"
                          checked={selectedIds.has(r.id)}
                          onChange={(e) => handleSelectRow(r.id, e.target.checked)}
                          className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                          disabled={loading}
                        />
                      </td>
                      {getColumns(rows[0]).map((k) => (
                        <td
                          key={k}
                          className={`px-4 py-3 whitespace-nowrap text-sm text-gray-700 ${
                            k === "id" || k.endsWith("_id") ? "font-mono text-gray-500" : ""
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
              <h3 className="text-lg font-semibold">
                {deleteMode === 'all' ? 'Konfirmasi Reset Semua Data' : 'Konfirmasi Hapus Data Terpilih'}
              </h3>
              <p className="text-sm text-gray-600 mt-2">
                {deleteMode === 'all' 
                  ? `Total data yang akan dihapus: ${String(count)}`
                  : `Total data yang akan dihapus: ${String(selectedIds.size)}`
                }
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
                  {submitting ? "Memproses..." : (deleteMode === 'all' ? 'Ya, Reset Semua' : 'Ya, Hapus')}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
