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

  const [actionConfig, setActionConfig] = useState<{
    type: "bulk" | "single";
    id?: string;
    name?: string;
    scope: string;
  } | null>(null);

  const [adminPassword, setAdminPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitSuccess, setSubmitSuccess] = useState<string | null>(null);

  const [selectedIds, setSelectedIds] = useState<string[]>([]);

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
      setSelectedIds([]);
    } catch (e: any) {
      setErrorMsg(e?.message || "Gagal memuat data");
      setRows([]);
      setSelectedIds([]);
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

  const openBulkConfirm = () => {
    setAdminPassword("");
    setSubmitError(null);
    setSubmitSuccess(null);
    setActionConfig({ type: "bulk", scope });
  };

  const openSingleConfirm = (row: AnyRow) => {
    setAdminPassword("");
    setSubmitError(null);
    setSubmitSuccess(null);
    const rowScope = row.scope || "outlet";
    const name = rowScope === "outlet" ? row.outlet_name : row.warehouse_name;
    const date = row.opname_date ? formatCell(row.opname_date) : formatCell(row.created_at);
    setActionConfig({
      type: "single",
      id: row.id,
      name: `${name} (${date})`,
      scope: rowScope,
    });
  };

  const closeConfirm = () => {
    if (submitting) return;
    setActionConfig(null);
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
        body: JSON.stringify({ 
          password: adminPassword, 
          scope: actionConfig?.scope || scope,
          id: actionConfig?.type === "single" ? actionConfig.id : undefined,
          ids: actionConfig?.type === "bulk" && selectedIds.length > 0 ? selectedIds : undefined
        }),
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
                onClick={openBulkConfirm}
                className="px-4 py-2 rounded-lg text-sm font-semibold bg-red-600 hover:bg-red-700 text-white cursor-pointer shadow-sm transition-colors flex items-center gap-2 min-w-[130px] justify-center"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-trash-2"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/><line x1="10" x2="10" y1="11" y2="17"/><line x1="14" x2="14" y1="11" y2="17"/></svg>
                {selectedIds.length > 0 ? `Hapus ${selectedIds.length} Terpilih` : "Reset Bulk"}
              </button>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="px-4 py-3 text-left w-10">
                    <input autoComplete="off" 
                      type="checkbox"
                      checked={rows.length > 0 && selectedIds.length === rows.length}
                      onChange={(e) => {
                        if (e.target.checked) setSelectedIds(rows.map(r => r.id as string));
                        else setSelectedIds([]);
                      }}
                      className="rounded border-gray-300 w-4 h-4 text-blue-600 focus:ring-blue-500 cursor-pointer"
                    />
                  </th>
                  {getColumns(rows.length > 0 ? rows[0] : null).map((k) => (
                    <th
                      key={k}
                      className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider"
                    >
                      {k.replace(/_/g, " ")}
                    </th>
                  ))}
                  {rows.length > 0 && (
                    <th className="px-4 py-3 text-right text-xs font-semibold text-gray-600 uppercase tracking-wider">
                      Aksi
                    </th>
                  )}
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-100">
                {loading ? (
                  <tr>
                    <td
                      colSpan={Math.max(1, getColumns(rows.length > 0 ? rows[0] : null).length + 2)}
                      className="px-4 py-12 text-center text-sm font-medium text-gray-500"
                    >
                      <div className="flex flex-col items-center justify-center gap-2">
                         <div className="w-6 h-6 border-2 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
                         Memuat data...
                      </div>
                    </td>
                  </tr>
                ) : rows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={Math.max(1, getColumns(rows.length > 0 ? rows[0] : null).length + 2)}
                      className="px-4 py-12 text-center text-sm font-medium text-gray-500"
                    >
                      <div className="flex flex-col items-center justify-center gap-2">
                         <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-gray-300"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="9" x2="15" y1="15" y2="15"/></svg>
                         Tidak ada data
                      </div>
                    </td>
                  </tr>
                ) : (
                  rows.map((r, idx) => (
                    <tr key={idx} className="hover:bg-blue-50/50 transition-colors">
                      <td className="px-4 py-3 whitespace-nowrap">
                        <input autoComplete="off" 
                          type="checkbox"
                          checked={selectedIds.includes(r.id as string)}
                          onChange={(e) => {
                            if (e.target.checked) setSelectedIds([...selectedIds, r.id as string]);
                            else setSelectedIds(selectedIds.filter(id => id !== r.id));
                          }}
                          className="rounded border-gray-300 w-4 h-4 text-blue-600 focus:ring-blue-500 cursor-pointer"
                        />
                      </td>
                      {getColumns(rows[0]).map((k) => (
                        <td
                          key={k}
                          className={`px-4 py-3 whitespace-nowrap text-sm text-gray-700 ${
                            k === "id" || k.endsWith("_id") ? "font-mono text-gray-500 text-xs" : ""
                          }`}
                        >
                          {formatCell(r?.[k])}
                        </td>
                      ))}
                      <td className="px-4 py-3 whitespace-nowrap text-right text-sm">
                         <button
                           onClick={() => openSingleConfirm(r)}
                           className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-red-600 bg-red-50 hover:bg-red-100 rounded-lg transition-colors border border-red-200"
                         >
                           <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/><line x1="10" x2="10" y1="11" y2="17"/><line x1="14" x2="14" y1="11" y2="17"/></svg>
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

        {actionConfig && (
          <div className="fixed inset-0 z-[10005] flex items-center justify-center bg-black/60 backdrop-blur-sm">
            <div className="bg-white rounded-2xl shadow-xl p-6 w-full max-w-md text-gray-800 border border-gray-100">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-full bg-red-100 flex items-center justify-center flex-shrink-0">
                  <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-red-600"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4"/><path d="M12 17h.01"/></svg>
                </div>
                <div>
                  <h3 className="text-lg font-bold">Konfirmasi Reset</h3>
                  <p className="text-sm text-gray-500 leading-tight">
                    Tindakan ini tidak dapat dibatalkan
                  </p>
                </div>
              </div>

              <div className="bg-gray-50 rounded-lg p-4 border border-gray-200 mb-4">
                {actionConfig.type === "bulk" ? (
                  <p className="text-sm text-gray-700">
                    Target reset bulk: <span className="font-bold text-gray-900 uppercase">{actionConfig.scope}</span>
                    <br />
                    Total data yang akan dihapus: <span className="font-bold text-red-600">{selectedIds.length > 0 ? selectedIds.length : String(targetCount)}</span>
                    {selectedIds.length > 0 && <span className="text-gray-500 ml-1">(data terpilih)</span>}
                  </p>
                ) : (
                  <p className="text-sm text-gray-700">
                    Anda akan menghapus <span className="font-bold text-red-600">SATU</span> data Stock Opname permanen:
                    <br/><br/>
                    <span className="font-bold text-gray-900 bg-white px-2 py-1 rounded border shadow-sm block mt-1">
                      {actionConfig.name} <span className="text-gray-400 text-xs font-mono">({actionConfig.id})</span>
                    </span>
                  </p>
                )}
              </div>

              <div>
                <label className="text-sm font-semibold text-gray-800">Password Akun Login</label>
                <input autoComplete="new-password" 
                  type="password"
                  value={adminPassword}
                  onChange={(e) => setAdminPassword(e.target.value)}
                  className="mt-2 w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-gray-50 focus:bg-white transition-colors"
                  placeholder="Masukkan password akun yang sedang login..."
                />
              </div>

              {submitError && (
                <div className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 flex gap-2">
                  <span className="font-bold">Error:</span> {submitError}
                </div>
              )}
              {submitSuccess && (
                <div className="mt-3 rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-700 flex gap-2">
                  <span className="font-bold">Sukses:</span> {submitSuccess}
                </div>
              )}

              <div className="mt-6 flex justify-end gap-3 pt-4 border-t border-gray-100">
                <button
                  onClick={closeConfirm}
                  disabled={submitting}
                  className="px-4 py-2.5 rounded-lg border border-gray-300 hover:bg-gray-50 text-gray-700 text-sm font-semibold disabled:opacity-50 transition-colors"
                >
                  Batal
                </button>
                <button
                  onClick={doReset}
                  disabled={submitting || !adminPassword}
                  className="px-4 py-2.5 rounded-lg bg-red-600 hover:bg-red-700 shadow-sm text-white text-sm font-bold disabled:opacity-50 transition-all flex items-center justify-center min-w-[120px]"
                >
                  {submitting ? (
                    <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                  ) : (
                    actionConfig.type === "bulk" ? "Ya, Reset Bulk" : "Ya, Hapus"
                  )}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
