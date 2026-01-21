"use client";

import React, { useEffect, useState } from "react";

type RiwayatSO = {
  id: string; // internal UUID id
  soNumber: string; // formatted SO number (SO-WHXX-DDMMYY-XXXX)
  period: string;
  note: string | null;
};

export default function RiwayatPage() {
  const [data, setData] = useState<RiwayatSO[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [detailItems, setDetailItems] = useState<
    { id: string; nama: string; satuan: string; rusak: number; qty: number }[]
  >([]);
  const [isDetailLoading, setIsDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [dateFilter, setDateFilter] = useState<"all" | "2" | "7" | "30">("all");

  useEffect(() => {
    const loadData = async () => {
      try {
        setIsLoading(true);
        setError(null);
        const res = await fetch("/api/warehouse/so-warehouse");
        const json = await res.json();

        if (!res.ok || !json?.success || !Array.isArray(json.data)) {
          setError(json?.error || "Gagal memuat riwayat stock opname.");
          setData([]);
          return;
        }

        const mapped: RiwayatSO[] = json.data.map((row: any) => ({
          id: String(row.id),
          soNumber: String(row.so_number || "-"),
          period: String(row.period || ""),
          note: row.note ?? null,
        }));

        setData(mapped);
      } catch (e: any) {
        setError("Terjadi kesalahan saat memuat data.");
        setData([]);
      } finally {
        setIsLoading(false);
      }
    };

    loadData();
  }, []);

  const filteredData = React.useMemo(() => {
    if (dateFilter === "all") return data;

    const days = Number(dateFilter);
    const now = new Date();

    return data.filter((row) => {
      if (!row.period) return false;
      const d = new Date(row.period);
      if (Number.isNaN(d.getTime())) return false;

      const diffMs = now.getTime() - d.getTime();
      const diffDays = diffMs / (1000 * 60 * 60 * 24);

      return diffDays <= days;
    });
  }, [data, dateFilter]);

  const openDetail = async (id: string) => {
    try {
      setIsDetailOpen(true);
      setDetailId(id);
      setIsDetailLoading(true);
      setDetailError(null);
      setDetailItems([]);

      const res = await fetch(`/api/warehouse/so-warehouse?id=${encodeURIComponent(id)}`);
      const json = await res.json();

      if (!res.ok || !json?.success || !json.data) {
        setDetailError(json?.error || "Gagal memuat detail stock opname.");
        return;
      }

      const itemsRaw = Array.isArray(json.data.items) ? json.data.items : [];
      const mappedItems = itemsRaw.map((it: any) => ({
        id: String(it.id),
        nama: String(it.item_name || ""),
        satuan: String(it.unit_name || ""),
        rusak: Number(it.damaged || 0),
        qty: Number(it.qty || 0),
      }));

      setDetailItems(mappedItems);
    } catch (e: any) {
      setDetailError("Terjadi kesalahan saat memuat detail.");
    } finally {
      setIsDetailLoading(false);
    }
  };

  return (
    <div className="p-4 md:p-6 lg:p-8 flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-xl md:text-xl font-semibold text-gray-800">
          Riwayat Stok Opname
        </h1>
        <div className="flex items-center gap-2">
          <select
            value={dateFilter}
            onChange={(e) =>
              setDateFilter(e.target.value as "all" | "2" | "7" | "30")
            }
            className="rounded-md border border-gray-300 bg-white px-2 py-1 text-xs md:text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          >
            <option value="all">Semua</option>
            <option value="2">2 hari</option>
            <option value="7">7 hari</option>
            <option value="30">30 hari</option>
          </select>
        </div>
      </div>

      {isDetailOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40"
          onClick={() => {
            setIsDetailOpen(false);
            setDetailId(null);
            setDetailItems([]);
            setDetailError(null);
          }}
        >
          <div
            className="w-full max-w-lg bg-white rounded-lg shadow-lg p-4 md:p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm md:text-base font-semibold text-gray-800">
                Detail Stock Opname 
              </h2>
              <button
                type="button"
                onClick={() => {
                  setIsDetailOpen(false);
                  setDetailId(null);
                  setDetailItems([]);
                  setDetailError(null);
                }}
                className="text-gray-500 hover:text-gray-700 text-lg"
              >
                &times;
              </button>
            </div>

            {isDetailLoading ? (
              <div className="px-3 py-4 text-center text-xs md:text-sm text-gray-500">
                Memuat detail stock opname...
              </div>
            ) : detailError ? (
              <div className="px-3 py-4 text-center text-xs md:text-sm text-red-500">
                {detailError}
              </div>
            ) : detailItems.length === 0 ? (
              <div className="px-3 py-4 text-center text-xs md:text-sm text-gray-500">
                Tidak ada data barang untuk stock opname ini.
              </div>
            ) : (
              <>
                <div className="overflow-hidden border border-gray-200 rounded-xl shadow-sm">
                  <table className="min-w-full divide-y divide-gray-200 text-sm">
                    <thead className="bg-gray-50">
                      <tr>
                        <th scope="col" className="px-6 py-4 text-left font-semibold text-gray-900 uppercase tracking-wider text-xs">
                          Nama Barang
                        </th>
                        <th scope="col" className="px-6 py-4 text-left font-semibold text-gray-900 uppercase tracking-wider text-xs">
                          Satuan
                        </th>
                        <th scope="col" className="px-6 py-4 text-right font-semibold text-gray-900 uppercase tracking-wider text-xs">
                          Rusak
                        </th>
                        <th scope="col" className="px-6 py-4 text-right font-semibold text-gray-900 uppercase tracking-wider text-xs">
                          Jumlah
                        </th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-100">
                      {detailItems.map((item) => (
                        <tr key={item.id} className="transition-colors hover:bg-blue-50/50">
                          <td className="px-6 py-4 whitespace-nowrap font-medium text-gray-800">
                            {item.nama}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-gray-600">
                            <span className="px-2 py-1 bg-gray-100 rounded text-xs font-medium uppercase">
                              {item.satuan}
                            </span>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-right text-red-600 font-medium">
                            {item.rusak}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-right text-gray-900 font-semibold">
                            {item.qty}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="mt-4 flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      setIsDetailOpen(false);
                      setDetailId(null);
                      setDetailItems([]);
                      setDetailError(null);
                    }}
                    className="px-3 py-1.5 rounded-md border text-xs md:text-sm text-gray-700 hover:bg-gray-50"
                  >
                    Tutup
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
        <div className="px-4 py-3 border-b border-gray-200">
          <h2 className="text-sm md:text-base font-medium text-gray-800">
            Daftar Riwayat SO
          </h2>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full text-xs md:text-sm text-gray-800">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="px-3 py-2 text-center font-semibold">ID SO</th>
                <th className="px-3 py-2 text-center font-semibold">Tanggal</th>
                <th className="px-3 py-2 text-center font-semibold">Detail</th>
                <th className="px-3 py-2 text-center font-semibold">Catatan</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr>
                  <td
                    colSpan={4}
                    className="px-3 py-6 text-center text-xs md:text-sm text-gray-500"
                  >
                    Memuat riwayat stock opname...
                  </td>
                </tr>
              ) : error ? (
                <tr>
                  <td
                    colSpan={4}
                    className="px-3 py-6 text-center text-xs md:text-sm text-red-500"
                  >
                    {error}
                  </td>
                </tr>
              ) : filteredData.length === 0 ? (
                <tr>
                  <td
                    colSpan={4}
                    className="px-3 py-6 text-center text-xs md:text-sm text-gray-500"
                  >
                    Belum ada riwayat stock opname.
                  </td>
                </tr>
              ) : (
                filteredData.map((row) => {
                  let dateOnly = "-";
                  if (row.period) {
                    const d = new Date(row.period);
                    if (!isNaN(d.getTime())) {
                      dateOnly = d.toLocaleDateString("id-ID", {
                        timeZone: "Asia/Jakarta",
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
                      });
                    }
                  }
                  return (
                    <tr key={row.id} className="border-t border-gray-100">
                      <td className="px-3 py-2 text-center">{row.soNumber}</td>

                      <td className="px-3 py-2 text-center">{dateOnly}</td>
                      <td className="px-3 py-2 text-center">
                        <button
                          type="button"
                          className="text-blue-600 hover:underline font-medium"
                          onClick={() => openDetail(row.id)}
                        >
                          Detail
                        </button>
                      </td>
                      <td className="px-3 py-2 text-center">{row.note || "-"}</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}