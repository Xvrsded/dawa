"use client";

import React, { useEffect, useState } from "react";

type AnyRow = Record<string, any>;

type Counts = {
  stock_opname_session_count: number;
  stock_opname_count: number;
  stock_opname_item_count: number;
  stock_opname_warehouse_count: number;
  stock_opname_warehouse_item_count: number;
};

function getColumns(sample: AnyRow | null | undefined) {
  const preferred = [
    "scope",
    "opname_date",
    "so_category",
    "outlet_name",
    "warehouse_name",
    "opname_type",
    "status",
    "period",
    "note",
    "created_at",
  ];
  const alwaysEnd = ["outlet_id", "warehouse_id", "id"];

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

export default function ResetStockOpnamePage() {
  const [counts, setCounts] = useState<Counts>({
    stock_opname_session_count: 0,
    stock_opname_count: 0,
    stock_opname_item_count: 0,
    stock_opname_warehouse_count: 0,
    stock_opname_warehouse_item_count: 0,
  });
  const [rows, setRows] = useState<AnyRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [scope, setScope] = useState<"all" | "outlet" | "warehouse">("all");

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [adminPassword, setAdminPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitSuccess, setSubmitSuccess] = useState<string | null>(null);

  const targetCount =
    scope === "outlet"
      ? counts.stock_opname_count
      : scope === "warehouse"
      ? counts.stock_opname_warehouse_count
      : counts.stock_opname_count + counts.stock_opname_warehouse_count;

  const fetchData = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/admin/reset-stock-opname?scope=${scope}`, {
        cache: "no-store",
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.error || "Gagal memuat data");

      const c = (json?.data?.counts || {}) as Partial<Counts>;
      setCounts({
        stock_opname_session_count: Number(c.stock_opname_session_count || 0),
        stock_opname_count: Number(c.stock_opname_count || 0),
        stock_opname_item_count: Number(c.stock_opname_item_count || 0),
        stock_opname_warehouse_count: Number(c.stock_opname_warehouse_count || 0),
        stock_opname_warehouse_item_count: Number(
          c.stock_opname_warehouse_item_count || 0
        ),
      });

      setRows((json?.data?.rows || []) as AnyRow[]);
    } catch (e: any) {
      setErrorMsg(e?.message || "Gagal memuat data");
      setRows([]);
      setCounts({
        stock_opname_session_count: 0,
        stock_opname_count: 0,
        stock_opname_item_count: 0,
        stock_opname_warehouse_count: 0,
        stock_opname_warehouse_item_count: 0,
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [scope]);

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
      const res = await fetch("/api/admin/reset-stock-opname", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: adminPassword, scope }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.success) {
        throw new Error(json?.error || "Gagal reset data");
      }
      setSubmitSuccess("Data stock opname berhasil di-reset");
      await fetchData();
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
            Reset Stock Opname
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            Fitur ini akan menghapus semua data stock opname outlet & warehouse.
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
              <div>
                Stock opname session: <span className="font-semibold">{loading ? "..." : String(counts.stock_opname_session_count)}</span>
              </div>
              <div>
                Stock opname: <span className="font-semibold">{loading ? "..." : String(counts.stock_opname_count)}</span>
              </div>
              <div>
                Stock opname item: <span className="font-semibold">{loading ? "..." : String(counts.stock_opname_item_count)}</span>
              </div>
              <div>
                SO warehouse: <span className="font-semibold">{loading ? "..." : String(counts.stock_opname_warehouse_count)}</span>
              </div>
              <div>
                SO warehouse item: <span className="font-semibold">{loading ? "..." : String(counts.stock_opname_warehouse_item_count)}</span>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <select
                value={scope}
                onChange={(e) => setScope((e.target.value as any) || "all")}
                className="px-3 py-2 border border-gray-300 rounded-lg text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="all">Semua</option>
                <option value="outlet">Outlet</option>
                <option value="warehouse">Warehouse</option>
              </select>
              <button
                onClick={fetchData}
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

        <div className="bg-white rounded-lg shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50">
                <tr>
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
                      colSpan={Math.max(1, getColumns(rows.length > 0 ? rows[0] : null).length)}
                      className="px-4 py-6 text-center text-sm font-semibold text-gray-800"
                    >
                      Memuat data...
                    </td>
                  </tr>
                ) : rows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={Math.max(1, getColumns(rows.length > 0 ? rows[0] : null).length)}
                      className="px-4 py-6 text-center text-sm font-semibold text-gray-800"
                    >
                      Tidak ada data
                    </td>
                  </tr>
                ) : (
                  rows.map((r, idx) => (
                    <tr key={idx} className={idx % 2 === 0 ? "bg-white" : "bg-gray-50"}>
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
              <h3 className="text-lg font-semibold">Konfirmasi Reset Stock Opname</h3>
              <p className="text-sm text-gray-600 mt-2">
                Target reset: <span className="font-semibold">{scope}</span>
                <br />
                Total data yang akan dihapus: <span className="font-semibold">{String(targetCount)}</span>
              </p>

              <div className="mt-4">
                <label className="text-sm font-semibold text-gray-800">Password Akun Login</label>
                <input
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
