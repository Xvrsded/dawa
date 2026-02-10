"use client";

import { useEffect, useMemo, useState } from "react";
import * as XLSX from "xlsx";

type Row = {
  item_id: string;
  item_name: string;
  unit_name: string | null;
  x1: number;
  x2: number;
  selisih: number;
  status: string;
};

export default function SelisihBahanPage() {
  const [bulan, setBulan] = useState<string>(() => {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    return `${y}-${m}`;
  });
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleExportExcel = () => {
    if (!rows.length) return;

    const headerRow = [
      [
        "Laporan Selisih Bahan",
      ],
      [
        `Periode: ${bulan}`,
      ],
      [],
      ["Bahan Baku", "Satuan", "X1 (Ideal)", "X2 (Aktual)", "Selisih (X1 - X2)", "Status"],
    ];

    const dataRows = rows.map((r) => [
      r.item_name,
      r.unit_name || "",
      r.x1,
      r.x2,
      r.selisih,
      r.status,
    ]);

    const worksheetData = [...headerRow, ...dataRows];
    const ws = XLSX.utils.aoa_to_sheet(worksheetData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Selisih Bahan");

    const fileName = `selisih_bahan_${bulan}.xlsx`;
    XLSX.writeFile(wb, fileName);
  };

  const fetchData = async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ bulan });
      const res = await fetch(`/api/usage?${params.toString()}`);
      const json = await res.json();
      if (res.status === 401) {
        throw new Error(
          json?.message ||
            "Sesi login sudah berakhir. Silakan login ulang untuk melihat selisih bahan."
        );
      }
      if (!res.ok || json?.success === false) throw new Error(json?.message || "Gagal mengambil data");
      const data: Row[] = json?.data || [];
      setRows(data);
    } catch (e: any) {
      setError(e.message || "Gagal memuat data");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bulan]);

  const totals = useMemo(() => {
    const sum = (k: keyof Row) => rows.reduce((acc, r) => acc + Number(r[k] || 0), 0);
    return {
      x1: sum("x1"),
      x2: sum("x2"),
      selisih: sum("selisih"),
    };
  }, [rows]);

  return (
    <div className="p-4 sm:p-6">
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <h2 className="text-lg font-semibold">Selisih Bahan (X1 vs X2)</h2>
        <div className="ml-auto flex items-center gap-2">
          <label className="text-sm text-[#64748b]">Bulan</label>
          <input
            type="month"
            value={bulan}
            onChange={(e) => setBulan(e.target.value)}
            className="border rounded px-2 py-1 text-sm"
          />
          <button
            onClick={fetchData}
            className="px-3 py-1.5 bg-[#1283e3] text-white rounded text-sm"
          >
            Refresh
          </button>
          <button
            onClick={handleExportExcel}
            disabled={!rows.length}
            className="px-3 py-1.5 bg-green-600 text-white rounded text-sm disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Download Excel
          </button>
        </div>
      </div>

      {loading && <div className="text-sm text-[#64748b]">Memuat data...</div>}
      {error && (
        <div className="text-sm text-red-600 bg-red-50 border border-red-100 rounded px-3 py-2 mb-3">
          {error}
        </div>
      )}

      <div className="overflow-auto">
        <table className="min-w-full bg-white border border-[#edf1f6] rounded-lg overflow-hidden">
          <thead className="bg-[#f6f7f9] text-[#1d2430]">
            <tr>
              <th className="text-left px-3 py-2 text-sm font-medium border-b">Bahan Baku</th>
              <th className="text-right px-3 py-2 text-sm font-medium border-b">X1 (Ideal)</th>
              <th className="text-right px-3 py-2 text-sm font-medium border-b">X2 (Aktual)</th>
              <th className="text-right px-3 py-2 text-sm font-medium border-b">Selisih</th>
              <th className="text-left px-3 py-2 text-sm font-medium border-b">Status</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const color = r.selisih === 0 ? "text-green-600 bg-green-50" : r.selisih > 0 ? "text-amber-600 bg-amber-50" : "text-red-600 bg-red-50";
              return (
                <tr key={r.item_id} className="hover:bg-[#f8fbff]">
                  <td className="px-3 py-2 text-sm border-b">
                    <div className="flex items-center gap-2">
                      <span>{r.item_name}</span>
                      {r.unit_name && (
                        <span className="text-xs text-[#64748b]">({r.unit_name})</span>
                      )}
                    </div>
                  </td>
                  <td className="px-3 py-2 text-sm border-b text-right">{Number(r.x1).toLocaleString()}</td>
                  <td className="px-3 py-2 text-sm border-b text-right">{Number(r.x2).toLocaleString()}</td>
                  <td className={`px-3 py-2 text-sm border-b text-right font-medium ${color}`}>{Number(r.selisih).toLocaleString()}</td>
                  <td className="px-3 py-2 text-sm border-b">
                    {r.status}
                  </td>
                </tr>
              );
            })}
            {rows.length === 0 && !loading && (
              <tr>
                <td colSpan={5} className="px-3 py-6 text-center text-sm text-[#64748b]">Tidak ada data</td>
              </tr>
            )}
          </tbody>
          <tfoot>
            <tr className="bg-[#f9fbff]">
              <td className="px-3 py-2 text-sm font-medium border-t">Total</td>
              <td className="px-3 py-2 text-sm font-medium border-t text-right">{totals.x1.toLocaleString()}</td>
              <td className="px-3 py-2 text-sm font-medium border-t text-right">{totals.x2.toLocaleString()}</td>
              <td className="px-3 py-2 text-sm font-medium border-t text-right">{totals.selisih.toLocaleString()}</td>
              <td className="px-3 py-2 text-sm font-medium border-t"></td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}
