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

  const handleDeleteRow = async (row: OutletSaleRow) => {
    const ok = window.confirm("Yakin ingin menghapus transaksi ini?");
    if (!ok) return;

    setDeletingId(row.id);
    setSubmitError(null);

    try {
      const res = await fetch("/api/warehouse/delete-transaction", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: row.id }),
      });

      const json = await res.json().catch(() => ({}));
      if (!res.ok || json?.success === false) {
        throw new Error(json?.message || json?.error || "Gagal menghapus transaksi WH");
      }

      setRows((prev) => prev.filter((r) => r.id !== row.id));
    } catch (err: any) {
      console.error("Error hapus transaksi WH (per baris):", err);
      setSubmitError(err?.message || "Terjadi kesalahan saat menghapus transaksi WH");
    } finally {
      setDeletingId(null);
    }
  };

  useEffect(() => {
    fetchWarehouseSales();
  }, []);

  const handleReset = () => {
    setShowConfirmReset(true);
  };

  const handleConfirmReset = async () => {
    setSubmitting(true);
    setSubmitError(null);
    setSubmitSuccess(null);

    try {
      const res = await fetch("/api/warehouse/reset-transaction-history", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });

      const json = await res.json().catch(() => ({}));
      if (!res.ok || json?.success === false) {
        throw new Error(json?.message || json?.error || "Gagal reset histori transaksi WH");
      }

      setSubmitSuccess("Histori transaksi warehouse ke outlet berhasil di-reset.");
      setShowConfirmReset(false);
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

        {/* Popup konfirmasi reset */}
        {showConfirmReset && (
          <div
            className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-4"
            onClick={() => setShowConfirmReset(false)}
          >
            <div
              className="w-full max-w-sm bg-white rounded-lg shadow-lg p-4 sm:p-6 relative"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="mb-6">
                <h2 className="text-base sm:text-lg font-semibold text-gray-900 text-center">
                  Yakin ingin reset?
                </h2>
              </div>

              <div className="flex justify-between items-center mt-4">
                <button
                  type="button"
                  onClick={() => setShowConfirmReset(false)}
                  className="px-3 py-1.5 rounded-md border border-gray-300 text-xs sm:text-sm font-medium text-gray-700 hover:bg-gray-100 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleConfirmReset}
                  disabled={submitting}
                  className="inline-flex items-center justify-center rounded-md bg-red-600 px-3 py-1.5 text-xs sm:text-sm font-semibold text-white shadow-sm hover:bg-red-700 disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
                >
                  {submitting ? "Memproses..." : "Iya"}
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
