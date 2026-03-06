"use client";

import React, { useEffect, useMemo, useState } from "react";

type BalanceRow = {
  id: string;
  technician_id: string | null;
  technician_name: string | null;
  technician_wa_number: string | null;
  balance: string | number;
  updated_at: string | null;
};

function formatNumber(value: any) {
  const n = Number(value ?? 0);
  if (!Number.isFinite(n)) return String(value ?? "0");
  return new Intl.NumberFormat("id-ID", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(n);
}

export default function HapusSaldoTeknisiPage() {
  const [rows, setRows] = useState<BalanceRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [searchTerm, setSearchTerm] = useState("");

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [selectedRow, setSelectedRow] = useState<BalanceRow | null>(null);
  const [adminPassword, setAdminPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitSuccess, setSubmitSuccess] = useState<string | null>(null);

  const fetchBalances = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/maintenance-operational/balances", {
        cache: "no-store",
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.error || "Gagal memuat data");
      setRows((json?.data || []) as BalanceRow[]);
    } catch (e: any) {
      setErrorMsg(e?.message || "Gagal memuat data");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBalances();
  }, []);

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) => {
      const name = String(r.technician_name || "").toLowerCase();
      const wa = String(r.technician_wa_number || "").toLowerCase();
      return name.includes(q) || wa.includes(q);
    });
  }, [rows, searchTerm]);

  const openConfirm = (r: BalanceRow) => {
    setSelectedRow(r);
    setAdminPassword("");
    setSubmitError(null);
    setSubmitSuccess(null);
    setConfirmOpen(true);
  };

  const closeConfirm = () => {
    if (submitting) return;
    setConfirmOpen(false);
    setSelectedRow(null);
    setAdminPassword("");
    setSubmitError(null);
    setSubmitSuccess(null);
  };

  const doReset = async () => {
    if (!selectedRow?.id) return;
    setSubmitting(true);
    setSubmitError(null);
    setSubmitSuccess(null);

    try {
      const res = await fetch("/api/maintenance-operational/balances", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          balanceId: selectedRow.id,
          password: adminPassword,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.success) {
        throw new Error(json?.error || "Gagal reset saldo");
      }
      setSubmitSuccess("Petty cash teknisi berhasil di-reset (0)");
      await fetchBalances();
      setTimeout(() => closeConfirm(), 800);
    } catch (e: any) {
      setSubmitError(e?.message || "Gagal reset saldo");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-100 p-6">
      <div className="max-w-7xl mx-auto">
        <div className="mb-4">
          <h1 className="text-xl sm:text-2xl md:text-3xl font-bold text-gray-800">
            Reset Petty Cash
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            Reset petty cash teknisi pada tabel maintenance_operational_balances.
          </p>
        </div>

        {errorMsg && (
          <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {errorMsg}
          </div>
        )}

        <div className="bg-white rounded-lg shadow-sm p-4 mb-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <label className="text-sm font-semibold text-gray-800">
                Search:
              </label>
              <input autoComplete="off" 
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="px-3 py-1.5 border border-gray-300 rounded-lg text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="Nama / WA..."
              />
            </div>
            <button
              onClick={fetchBalances}
              disabled={loading}
              className={`px-4 py-2 rounded-lg text-sm font-semibold transition-colors ${
                loading
                  ? "bg-gray-300 text-gray-600 cursor-not-allowed"
                  : "bg-blue-600 text-white hover:bg-blue-700 cursor-pointer"
              }`}
            >
              {loading ? "Memuat..." : "Refresh"}
            </button>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-white uppercase tracking-wider bg-blue-500">
                    No.
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-white uppercase tracking-wider bg-blue-500">
                    Teknisi
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-white uppercase tracking-wider bg-blue-500">
                    WA
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-semibold text-white uppercase tracking-wider bg-blue-500">
                    Saldo
                  </th>
                  <th className="px-4 py-3 text-center text-xs font-semibold text-white uppercase tracking-wider bg-blue-500">
                    Aksi
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {loading ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-6 text-center text-sm font-semibold text-gray-800">
                      Memuat data...
                    </td>
                  </tr>
                ) : filtered.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-6 text-center text-sm font-semibold text-gray-800">
                      Tidak ada data
                    </td>
                  </tr>
                ) : (
                  filtered.map((r, idx) => (
                    <tr key={r.id} className={idx % 2 === 0 ? "bg-white" : "bg-gray-50"}>
                      <td className="px-4 py-3 whitespace-nowrap text-sm font-semibold text-gray-800">
                        {idx + 1}.
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-700">
                        {r.technician_name || "-"}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-700">
                        {r.technician_wa_number || "-"}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-700 text-right">
                        {formatNumber(r.balance)}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-sm">
                        <div className="flex items-center justify-center">
                          <button
                            onClick={() => openConfirm(r)}
                            className="px-3 py-1 rounded text-xs font-semibold bg-red-600 hover:bg-red-700 text-white cursor-pointer"
                          >
                            Reset
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {confirmOpen && selectedRow && (
          <div className="fixed inset-0 z-[10005] flex items-center justify-center bg-black/60">
            <div className="bg-white rounded-xl shadow-xl p-6 w-full max-w-md text-gray-800">
              <h3 className="text-lg font-semibold">Konfirmasi Reset Petty Cash</h3>
              <p className="text-sm text-gray-600 mt-2">
                Teknisi: <span className="font-semibold">{selectedRow.technician_name || "-"}</span>
              </p>
              <p className="text-sm text-gray-600 mt-1">
                Petty cash saat ini: <span className="font-semibold">{formatNumber(selectedRow.balance)}</span>
              </p>

              <div className="mt-4">
                <label className="text-sm font-semibold text-gray-800">
                  Password Superadmin
                </label>
                <input autoComplete="new-password" 
                  type="password"
                  value={adminPassword}
                  onChange={(e) => setAdminPassword(e.target.value)}
                  className="mt-2 w-full px-3 py-2 border border-gray-300 rounded-lg text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="Masukkan password..."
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
