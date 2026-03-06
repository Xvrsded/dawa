"use client";

import React, { useEffect, useState } from "react";

type OutletSaleRow = {
  id: string;
  waktu: string;
  status: string;
  statusRaw: string;
  keterangan: string;
  total: number;
  createdAt: string | null;
  outletName: string;
  outletKeeperName: string;
  raw: any;
};

export default function HapusHistoriTransaksiWhPage() {
  const [rows, setRows] = useState<OutletSaleRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitSuccess, setSubmitSuccess] = useState<string | null>(null);
  const [detailTx, setDetailTx] = useState<OutletSaleRow | null>(null);
  const [showConfirmReset, setShowConfirmReset] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Password modal untuk hapus per baris
  const [deleteTargetRow, setDeleteTargetRow] = useState<OutletSaleRow | null>(null);
  const [adminPassword, setAdminPassword] = useState("");
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSubmitting, setPasswordSubmitting] = useState(false);

  // Password untuk reset semua
  const [resetPassword, setResetPassword] = useState("");

  const formatDateTimeID = (value: string | null) => {
    if (!value) return "-";
    const d = new Date(value);
    if (isNaN(d.getTime())) return "-";
    return d.toLocaleString("id-ID", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  };

  const formatNumberID = (value: number) => {
    const n = Number(value ?? 0);
    if (!Number.isFinite(n)) return String(value ?? 0);
    return new Intl.NumberFormat("id-ID", {
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    }).format(n);
  };

  const fetchWarehouseSales = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const resHist = await fetch("/api/warehouse/admin-transaction-history");
      const jsonHist = await resHist.json().catch(() => ({}));

      if (resHist.ok && jsonHist.success && Array.isArray(jsonHist.data)) {
        const transformed: OutletSaleRow[] = jsonHist.data.map((ws: any) => ({
          id: ws.id,
          waktu: formatDateTimeID(ws.sale_date),
          status:
            ws.verification_status === "diverifikasi"
              ? "Terverifikasi"
              : ws.verification_status === "complain"
              ? "Complain"
              : "Pending",
          statusRaw: ws.verification_status,
          keterangan: ws.note || "-",
          total: parseFloat(ws.total_amount) || 0,
          createdAt: ws.sale_date || null,
          outletName: ws.outlet_name || ws.outlet_id || "-",
          outletKeeperName: ws.outlet_keeper_name || "-",
          raw: ws,
        }));

        setRows(transformed);
      } else {
        setRows([]);
        setErrorMsg(jsonHist?.message || jsonHist?.error || "Gagal memuat data transaksi");
      }
    } catch (e: any) {
      console.error("[hapus-histori-transaksi-wh] fetchWarehouseSales error:", e);
      setRows([]);
      setErrorMsg(e?.message || "Gagal memuat data transaksi");
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteRow = (row: OutletSaleRow) => {
    // Buka modal password, simpan target row
    setDeleteTargetRow(row);
    setAdminPassword("");
    setPasswordError(null);
  };

  const handleConfirmDeleteRow = async () => {
    if (!deleteTargetRow || !adminPassword) return;
    setPasswordSubmitting(true);
    setPasswordError(null);

    try {
      const res = await fetch("/api/warehouse/delete-transaction", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: deleteTargetRow.id, password: adminPassword }),
      });

      const json = await res.json().catch(() => ({}));
      if (!res.ok || json?.success === false) {
        throw new Error(json?.message || json?.error || "Gagal menghapus transaksi WH");
      }

      setRows((prev) => prev.filter((r) => r.id !== deleteTargetRow.id));
      setDeleteTargetRow(null);
      setAdminPassword("");
    } catch (err: any) {
      setPasswordError(err?.message || "Terjadi kesalahan saat menghapus");
    } finally {
      setPasswordSubmitting(false);
    }
  };

  useEffect(() => {
    fetchWarehouseSales();
  }, []);

  const handleReset = () => {
    setResetPassword("");
    setSubmitError(null);
    setSubmitSuccess(null);
    setShowConfirmReset(true);
  };

  const handleConfirmReset = async () => {
    if (!resetPassword) return;
    setSubmitting(true);
    setSubmitError(null);
    setSubmitSuccess(null);

    try {
      const res = await fetch("/api/warehouse/reset-transaction-history", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: resetPassword }),
      });

      const json = await res.json().catch(() => ({}));
      if (!res.ok || json?.success === false) {
        throw new Error(json?.message || json?.error || "Gagal reset histori transaksi WH");
      }

      setSubmitSuccess("Histori transaksi warehouse ke outlet berhasil di-reset.");
      setShowConfirmReset(false);
      setResetPassword("");
      await fetchWarehouseSales();
    } catch (err: any) {
      console.error("Error reset histori transaksi WH:", err);
      setSubmitError(err?.message || "Terjadi kesalahan saat reset histori transaksi WH");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-100 p-6">
      <div className="max-w-7xl mx-auto">
        <div className="mb-4">
        </div>
        {/* Modal detail transaksi */}
        {detailTx && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
            onClick={() => setDetailTx(null)}
          >
            <div
              className="w-full max-w-3xl bg-white rounded-lg shadow-lg p-4 sm:p-6 max-h-[90vh] overflow-y-auto"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between mb-3">
                <div>
                  <h2 className="text-sm sm:text-base font-semibold text-gray-900">
                    Detail Transaksi
                  </h2>
                  {detailTx.keterangan && detailTx.keterangan !== "-" && (
                    <p className="text-xs text-gray-500 mt-1">
                      Keterangan: <span className="text-gray-700">{detailTx.keterangan}</span>
                    </p>
                  )}
                </div>
              </div>

              <div className="rounded-lg overflow-hidden shadow-sm">
                <table className="min-w-full border-separate border-spacing-0 text-xs sm:text-sm text-gray-800">
                  <thead className="bg-gray-300">
                    <tr>
                      <th className="px-3 py-2 border border-gray-200 text-center">Nama Barang</th>
                      <th className="px-3 py-2 border border-gray-200 text-center">Harga</th>
                      <th className="px-3 py-2 border border-gray-200 text-center">Qty</th>
                      <th className="px-3 py-2 border border-gray-200 text-center">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(detailTx.raw?.items || []).length > 0 ? (
                      detailTx.raw.items.map((it: any, idx: number) => {
                        const isLast = idx === detailTx.raw.items.length - 1;
                        return (
                          <tr
                            key={idx}
                            className={idx % 2 === 0 ? "bg-white" : "bg-gray-50"}
                          >
                            <td
                              className={`px-3 py-2 border border-gray-200 text-center ${
                                isLast ? "rounded-bl-lg" : ""
                              }`}
                            >
                              {it.item_name || "-"}
                            </td>
                            <td className="px-3 py-2 border border-gray-200 text-center">
                              {new Intl.NumberFormat("id-ID", {
                                style: "currency",
                                currency: "IDR",
                                minimumFractionDigits: 0,
                              }).format(it.unit_price || 0)}
                            </td>
                            <td className="px-3 py-2 border border-gray-200 text-center">
                              {Number(it.qty || 0)}
                            </td>
                            <td
                              className={`px-3 py-2 border border-gray-200 text-center ${
                                isLast ? "rounded-br-lg" : ""
                              }`}
                            >
                              {new Intl.NumberFormat("id-ID", {
                                style: "currency",
                                currency: "IDR",
                                minimumFractionDigits: 0,
                              }).format(it.total_price || 0)}
                            </td>
                          </tr>
                        );
                      })
                    ) : (
                      <tr>
                        <td
                          colSpan={4}
                          className="px-3 py-4 border border-gray-200 text-center text-gray-500 rounded-b-lg"
                        >
                          Tidak ada detail barang untuk transaksi ini.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              <div className="mt-4 flex justify-end">
                <button
                  type="button"
                  onClick={() => setDetailTx(null)}
                  className="px-3 py-1.5 rounded-lg border text-xs sm:text-sm font-medium text-gray-700 hover:bg-gray-100 cursor-pointer"
                >
                  Tutup
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Modal password untuk hapus per baris */}
        {deleteTargetRow && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
            onClick={() => { if (!passwordSubmitting) { setDeleteTargetRow(null); setAdminPassword(""); } }}
          >
            <div
              className="w-full max-w-sm bg-white rounded-xl shadow-xl p-6"
              onClick={(e) => e.stopPropagation()}
            >
              <h2 className="text-base font-bold text-gray-900 mb-1">Konfirmasi Hapus Transaksi</h2>
              <p className="text-sm text-gray-500 mb-4">
                Outlet: <strong>{deleteTargetRow.outletName}</strong> — {deleteTargetRow.waktu}
              </p>
              <label className="text-sm font-semibold text-gray-800">Password Akun Login</label>
              <input autoComplete="new-password" 
                type="password"
                value={adminPassword}
                onChange={(e) => setAdminPassword(e.target.value)}
                className="mt-2 w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="Masukkan password akun yang sedang login..."
                autoFocus
              />
              {passwordError && (
                <div className="mt-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                  {passwordError}
                </div>
              )}
              <div className="mt-5 flex justify-end gap-3">
                <button
                  onClick={() => { setDeleteTargetRow(null); setAdminPassword(""); }}
                  disabled={passwordSubmitting}
                  className="px-4 py-2 rounded-lg bg-gray-200 hover:bg-gray-300 text-gray-800 text-sm disabled:opacity-50"
                >
                  Batal
                </button>
                <button
                  onClick={handleConfirmDeleteRow}
                  disabled={passwordSubmitting || !adminPassword}
                  className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-sm disabled:opacity-50"
                >
                  {passwordSubmitting ? "Menghapus..." : "Ya, Hapus"}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Popup konfirmasi reset semua */}
        {showConfirmReset && (
          <div
            className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-4"
            onClick={() => { if (!submitting) setShowConfirmReset(false); }}
          >
            <div
              className="w-full max-w-sm bg-white rounded-lg shadow-lg p-4 sm:p-6 relative"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="mb-4">
                <h2 className="text-base sm:text-lg font-semibold text-gray-900 text-center">
                  Konfirmasi Reset Semua Histori
                </h2>
                <p className="text-sm text-gray-500 text-center mt-1">Total: <strong>{rows.length}</strong> data akan dihapus</p>
              </div>

              <label className="text-sm font-semibold text-gray-800">Password Akun Login</label>
              <input autoComplete="new-password" 
                type="password"
                value={resetPassword}
                onChange={(e) => setResetPassword(e.target.value)}
                className="mt-2 w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
                placeholder="Masukkan password akun yang sedang login..."
                autoFocus
              />

              {submitError && (
                <div className="mt-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                  {submitError}
                </div>
              )}

              <div className="flex justify-between items-center mt-5">
                <button
                  type="button"
                  onClick={() => setShowConfirmReset(false)}
                  disabled={submitting}
                  className="px-3 py-1.5 rounded-md border border-gray-300 text-xs sm:text-sm font-medium text-gray-700 hover:bg-gray-100 cursor-pointer disabled:opacity-50"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleConfirmReset}
                  disabled={submitting || !resetPassword}
                  className="inline-flex items-center justify-center rounded-md bg-red-600 px-3 py-1.5 text-xs sm:text-sm font-semibold text-white shadow-sm hover:bg-red-700 disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
                >
                  {submitting ? "Memproses..." : "Iya, Reset"}
                </button>
              </div>
            </div>
          </div>
        )}
        {/* Panel ringkasan + aksi */}
        <div className="bg-white rounded-lg shadow-sm p-4 mb-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="text-sm text-gray-800">
            <span className="font-semibold">Total data saat ini:</span>{" "}
            <span className="font-bold text-blue-600">{rows.length}</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={fetchWarehouseSales}
              disabled={loading}
              className={`px-4 py-2 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
                loading
                  ? "bg-gray-300 text-gray-600 cursor-not-allowed"
                  : "bg-blue-600 text-white hover:bg-blue-700"
              }`}
            >
              {loading ? "Memuat..." : "Refresh"}
            </button>
            <button
              type="button"
              onClick={handleReset}
              disabled={submitting}
              className={`px-4 py-2 rounded-lg text-sm font-semibold text-white cursor-pointer transition-colors ${
                submitting
                  ? "bg-gray-400 cursor-not-allowed"
                  : "bg-red-600 hover:bg-red-700"
              }`}
            >
              {submitting ? "Memproses..." : "Reset"}
            </button>
          </div>
        </div>

        {/* Informasi & error/success */}
        <div className="mb-3">
          {errorMsg && (
            <div className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {errorMsg}
            </div>
          )}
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
        </div>

        {/* Tabel histori transaksi (diambil dari /transaksi-outlet) */}
        <div className="bg-white rounded-lg shadow-sm overflow-hidden">
          {loading && rows.length === 0 ? (
            <div className="px-4 sm:px-6 py-6 text-center text-sm text-gray-600">
              Memuat riwayat transaksi outlet...
            </div>
          ) : rows.length === 0 ? (
            <div className="px-4 sm:px-6 py-6 text-center text-sm text-gray-600">
              Tidak ada data transaksi.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full text-xs sm:text-sm">
                <thead>
                  <tr className="bg-blue-500 text-white">
                    <th className="px-4 py-2 text-left font-semibold whitespace-nowrap">
                      Tanggal
                    </th>
                    <th className="px-4 py-2 text-left font-semibold whitespace-nowrap">
                      Nama Outlet
                    </th>
                    <th className="px-4 py-2 text-left font-semibold whitespace-nowrap">
                      Nama Petugas
                    </th>
                    <th className="px-4 py-2 text-left font-semibold whitespace-nowrap">
                      Total
                    </th>
                    <th className="px-4 py-2 text-left font-semibold whitespace-nowrap">
                      Detail
                    </th>
                    <th className="px-4 py-2 text-left font-semibold whitespace-nowrap">
                      Keterangan
                    </th>
                    <th className="px-4 py-2 text-left font-semibold whitespace-nowrap">
                      Aksi
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((tx, idx) => (
                    <tr
                      key={tx.id}
                      className={idx % 2 === 0 ? "bg-white" : "bg-gray-50"}
                    >
                      <td className="px-4 py-2 whitespace-nowrap text-sm text-gray-800">
                        {tx.waktu}
                      </td>
                      <td className="px-4 py-2 whitespace-nowrap text-sm text-gray-800">
                        {tx.outletName}
                      </td>
                      <td className="px-4 py-2 whitespace-nowrap text-sm text-gray-800">
                        {tx.outletKeeperName}
                      </td>
                      <td className="px-4 py-2 whitespace-nowrap text-sm text-gray-800">
                        {formatNumberID(tx.total)}
                      </td>
                      <td className="px-4 py-2 whitespace-nowrap text-sm text-gray-800">
                        {(tx.raw?.items || []).length > 0 ? (
                          <button
                            type="button"
                            onClick={() => setDetailTx(tx)}
                            className="px-3 py-1 rounded-lg border border-blue-500 text-[11px] sm:text-xs font-semibold text-blue-600 hover:bg-blue-50 cursor-pointer"
                          >
                            Detail
                          </button>
                        ) : (
                          "-"
                        )}
                      </td>
                      <td className="px-4 py-2 text-sm text-gray-800">
                        {tx.keterangan}
                      </td>
                      <td className="px-4 py-2 whitespace-nowrap text-sm text-right">
                        <button
                          type="button"
                          onClick={() => handleDeleteRow(tx)}
                          disabled={submitting || deletingId === tx.id}
                          className="px-3 py-1 rounded-lg border border-red-500 text-[11px] sm:text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
                        >
                          {deletingId === tx.id ? "Menghapus..." : "Hapus"}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
