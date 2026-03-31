"use client";

import React, { useEffect, useState } from "react";
import * as XLSX from "xlsx";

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
  const [isExporting, setIsExporting] = useState(false);
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [detailItems, setDetailItems] = useState<
    { id: string; nama: string; satuan: string; rusak: number; qty: number }[]
  >([]);
  const [isDetailLoading, setIsDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [dateFilter, setDateFilter] = useState<"all" | "2" | "7" | "30">("all");
  const [refetchCounter, setRefetchCounter] = useState(0);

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
  }, [refetchCounter]);

  const handleSoftDelete = async (id: string) => {
    if (!window.confirm("Apakah Anda yakin ingin menghapus Laporan SO Warehouse ini? Data akan dipindahkan ke Recycle Bin.")) {
      return;
    }

    try {
      const res = await fetch(`/api/warehouse/so-warehouse?id=${id}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok || json.success === false) {
        alert(json.message || "Gagal menghapus laporan SO");
        return;
      }
      alert("Laporan SO berhasil dipindahkan ke Recycle Bin!");
      setRefetchCounter((c) => c + 1);
    } catch (err: any) {
      console.error("Error delete SO Warehouse:", err);
      alert("Terjadi kesalahan sistem saat menghapus");
    }
  };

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

  const formatDateId = (value: string) => {
    if (!value) return "-";
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return "-";
    return d.toLocaleDateString("id-ID", {
      timeZone: "Asia/Jakarta",
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  };

  const buildExcelSheetName = (base: string, used: Set<string>) => {
    const cleaned = String(base || "Sheet")
      .replace(/[\\/:?*\[\]]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    const maxLen = 31;
    let name = cleaned.slice(0, maxLen) || "Sheet";
    if (!used.has(name)) {
      used.add(name);
      return name;
    }
    for (let i = 2; i < 1000; i++) {
      const suffix = ` (${i})`;
      const candidate = (cleaned.slice(0, maxLen - suffix.length) || "Sheet") + suffix;
      if (!used.has(candidate)) {
        used.add(candidate);
        return candidate;
      }
    }
    const fallback = `Sheet ${used.size + 1}`.slice(0, maxLen);
    used.add(fallback);
    return fallback;
  };

  const handleExportExcel = async () => {
    if (isExporting) return;
    setIsExporting(true);
    try {
      const now = new Date();
      const pad = (n: number) => String(n).padStart(2, "0");
      const stamp = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}_${pad(
        now.getHours()
      )}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
      const suffix = dateFilter === "all" ? "all" : `${dateFilter}hari`;
      const fileName = `riwayat_so_${suffix}_${stamp}.xlsx`;

      const metaFilter = dateFilter === "all" ? "Semua" : `${dateFilter} hari`;
      const metaExportedAt = now.toLocaleString("id-ID", { timeZone: "Asia/Jakarta" });

      // Sheet 1: Riwayat
      const summaryHeader = ["ID SO", "Tanggal", "Catatan"];
      const summaryRows = filteredData.map((row) => {
        const dateOnly = formatDateId(row.period);
        return [row.id, dateOnly, row.note || "-"];
      });
      const summaryAoa: any[][] = [
        ["Riwayat Stok Opname"],
        [`Filter: ${metaFilter}`, `Exported at: ${metaExportedAt}`],
        [],
        summaryHeader,
        ...summaryRows,
      ];
      const wsSummary = XLSX.utils.aoa_to_sheet(summaryAoa);
      wsSummary["!merges"] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: 2 } }];
      wsSummary["!cols"] = [{ wch: 40 }, { wch: 16 }, { wch: 40 }];
      wsSummary["!autofilter"] = { ref: "A4:C4" };
      (wsSummary as any)["!pane"] = {
        ySplit: 4,
        topLeftCell: "A5",
        activePane: "bottomLeft",
        state: "frozen",
      };

      const wb = XLSX.utils.book_new();
      const usedSheetNames = new Set<string>();
      XLSX.utils.book_append_sheet(
        wb,
        wsSummary,
        buildExcelSheetName("Riwayat SO", usedSheetNames)
      );

      // Detail sheets: one sheet per SO
      const detailHeader = ["Nama Barang", "Satuan", "Rusak", "Jumlah"];
      for (const row of filteredData) {
        const dateOnly = formatDateId(row.period);
        const sheetTitle =
          dateOnly === "-" ? "Detail Stok Opname" : `Detail Stok Opname - ${dateOnly}`;
        const sheetNameBase = dateOnly === "-" ? "Detail SO" : `Detail SO ${dateOnly}`;

        let detailBodyRows: any[][] = [];
        let warehouseName = "-";
        try {
          const res = await fetch(`/api/warehouse/so-warehouse?id=${encodeURIComponent(row.id)}`);
          const json = await res.json().catch(() => ({}));
          const itemsRaw = Array.isArray(json?.data?.items) ? json.data.items : [];
          warehouseName = String(json?.data?.header?.warehouse_name || "-");

          if (!res.ok || !json?.success) {
            detailBodyRows = [["(Gagal memuat detail)", "", "", ""]];
          } else if (itemsRaw.length === 0) {
            detailBodyRows = [["(Tidak ada item)", "", 0, 0]];
          } else {
            detailBodyRows = itemsRaw.map((it: any) => [
              String(it?.item_name || ""),
              String(it?.unit_name || ""),
              Number(it?.damaged || 0),
              Number(it?.qty || 0),
            ]);
          }
        } catch {
          detailBodyRows = [["(Gagal memuat detail)", "", "", ""]];
        }

        const detailAoa: any[][] = [
          [sheetTitle],
          [`Warehouse: ${warehouseName}`, "", "", `Exported at: ${metaExportedAt}`],
          [],
          detailHeader,
          ...detailBodyRows,
        ];

        const ws = XLSX.utils.aoa_to_sheet(detailAoa);
        ws["!merges"] = [
          { s: { r: 0, c: 0 }, e: { r: 0, c: 3 } },
          { s: { r: 1, c: 0 }, e: { r: 1, c: 2 } },
        ];
        ws["!cols"] = [{ wch: 42 }, { wch: 12 }, { wch: 10 }, { wch: 10 }];
        ws["!autofilter"] = { ref: "A4:D4" };
        (ws as any)["!pane"] = {
          ySplit: 4,
          topLeftCell: "A5",
          activePane: "bottomLeft",
          state: "frozen",
        };

        const thinBorder = {
          top: { style: "thin", color: { rgb: "D1D5DB" } },
          bottom: { style: "thin", color: { rgb: "D1D5DB" } },
          left: { style: "thin", color: { rgb: "D1D5DB" } },
          right: { style: "thin", color: { rgb: "D1D5DB" } },
        };

        const setCellStyle = (addr: string, style: any) => {
          const cell = (ws as any)[addr];
          if (!cell) return;
          cell.s = { ...(cell.s || {}), ...style };
        };

        setCellStyle("A1", {
          font: { bold: true, sz: 14 },
          alignment: { horizontal: "left", vertical: "center" },
        });
        setCellStyle("A2", { alignment: { horizontal: "left", vertical: "center" } });
        setCellStyle("D2", { alignment: { horizontal: "right", vertical: "center" } });

        const lastRow = 4 + detailBodyRows.length;
        for (let r = 4; r <= lastRow; r++) {
          for (let c = 0; c <= 3; c++) {
            const addr = XLSX.utils.encode_cell({ r: r - 1, c });
            setCellStyle(addr, { border: thinBorder });
            if (r === 4) {
              setCellStyle(addr, {
                font: { bold: true },
                alignment: { horizontal: "center", vertical: "center" },
              });
            } else {
              const isNumericCol = c === 2 || c === 3;
              setCellStyle(addr, {
                alignment: {
                  horizontal: isNumericCol ? "right" : "justify",
                  vertical: "center",
                },
              });
            }
          }
        }

        XLSX.utils.book_append_sheet(wb, ws, buildExcelSheetName(sheetNameBase, usedSheetNames));
      }

      XLSX.writeFile(wb, fileName);
    } finally {
      setIsExporting(false);
    }
  };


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
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-xl font-semibold truncate text-gray-800">
          Riwayat Stok Opname
        </h1>

        <div className="flex flex-col gap-2 w-full sm:flex-row sm:w-auto sm:items-center">
          <button
            type="button"
            onClick={handleExportExcel}
            disabled={filteredData.length === 0 || isExporting}
            className={`w-full sm:w-auto rounded-md px-3 py-1 text-xs sm:text-sm font-semibold border transition-colors truncate ${filteredData.length === 0 || isExporting
                ? "bg-gray-200 text-gray-500 border-gray-200 cursor-not-allowed"
                : "bg-emerald-600 text-white border-emerald-600 hover:bg-emerald-700"
              }`}
          >
            {isExporting ? "Exporting..." : "Export Excel"}
          </button>

          <select
            value={dateFilter}
            onChange={(e) =>
              setDateFilter(e.target.value as "all" | "2" | "7" | "30")
            }
            className="w-full sm:w-auto rounded-md border border-gray-300 bg-white px-2 py-1 text-xs sm:text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onClick={() => {
            setIsDetailOpen(false);
            setDetailId(null);
            setDetailItems([]);
            setDetailError(null);
          }}
        >
          <div
            className="w-full max-w-lg bg-white rounded-lg shadow-lg p-4 md:p-5 max-h-[90vh] overflow-hidden flex flex-col"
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

            <div className="flex-1 overflow-y-auto">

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
                  <div className="overflow-x-auto border border-gray-200 rounded-xl shadow-sm">
                    <table className="min-w-full divide-y divide-gray-200 text-sm">
                      <thead className="bg-gray-50">
                        <tr>
                          <th
                            scope="col"
                            className="px-6 py-4 text-left font-semibold text-gray-900 uppercase tracking-wider text-xs"
                          >
                            Nama Barang
                          </th>
                          <th
                            scope="col"
                            className="px-6 py-4 text-left font-semibold text-gray-900 uppercase tracking-wider text-xs"
                          >
                            Satuan
                          </th>
                          <th
                            scope="col"
                            className="px-6 py-4 text-right font-semibold text-gray-900 uppercase tracking-wider text-xs"
                          >
                            Rusak
                          </th>
                          <th
                            scope="col"
                            className="px-6 py-4 text-right font-semibold text-gray-900 uppercase tracking-wider text-xs"
                          >
                            Jumlah
                          </th>
                          <th
                            scope="col"
                            className="px-6 py-4 text-right font-semibold text-gray-900 uppercase tracking-wider text-xs"
                          >
                            Stok Akhir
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
                            <td className="px-6 py-4 whitespace-nowrap text-right text-gray-900 font-semibold">
                              {Math.max(0, item.qty - item.rusak)}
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
        </div>
      )}

      <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
        <div className="px-4 py-3 border-b border-gray-200">
          <h2 className="text-sm md:text-base font-medium text-gray-800">
            Daftar Riwayat SO
          </h2>
        </div>

        <div className="table-container overflow-x-auto">
          <table className="sticky-header min-w-full text-xs md:text-sm text-gray-800">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="px-3 py-2 text-center font-semibold">ID SO</th>
                <th className="px-3 py-2 text-center font-semibold">Tanggal</th>
                <th className="px-3 py-2 text-center font-semibold">Aksi</th>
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
                        <div className="flex items-center justify-center gap-2">
                          <button
                            type="button"
                            className="text-blue-600 hover:underline font-medium"
                            onClick={() => openDetail(row.id)}
                          >
                            Detail
                          </button>
                          <span className="text-gray-300">|</span>
                          <button
                            type="button"
                            className="text-red-500 hover:underline font-medium"
                            onClick={() => handleSoftDelete(row.id)}
                          >
                            Hapus
                          </button>
                        </div>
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