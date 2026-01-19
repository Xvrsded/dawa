"use client";

import { useEffect, useMemo, useState } from "react";
import * as XLSX from 'xlsx';

type Attendance = {
  id: string;
  nama: string;
  tanggal: string; // YYYY-MM-DD
  jamMasuk: string; // HH:mm
  jamPulang: string; // HH:mm
  status: "Hadir" | "Izin" | "Sakit" | "Alfa";
  checkInPhoto?: string | null;
  checkOutPhoto?: string | null;
};

export default function AbsensiKaryawanPage() {
  const [range, setRange] = useState<{ start: string; end: string }>(() => {
    const end = new Date();
    const start = new Date();
    start.setDate(end.getDate() - 7);
    const toStr = (d: Date) => d.toISOString().split("T")[0];
    return { start: toStr(start), end: toStr(end) };
  });
  const [q, setQ] = useState("");
  const [rows, setRows] = useState<Attendance[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [photoModal, setPhotoModal] = useState<{
    url: string;
    title: string;
  } | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const fetchData = async () => {
      try {
        setLoading(true);
        setError(null);
        const params = new URLSearchParams();
        if (range.start) params.set("start", range.start);
        if (range.end) params.set("end", range.end);
        if (q) params.set("q", q);
        const res = await fetch(`/api/outlet-attendance?${params.toString()}`, {
          signal: controller.signal,
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = await res.json();
        const apiRows = (json?.data || []) as any[];
        // Map status DB ke label UI sederhana bila perlu
        const mapped: Attendance[] = apiRows.map((r) => ({
          id: r.id,
          nama: r.nama || "",
          tanggal: r.tanggal || "",
          jamMasuk: r.jamMasuk || r.jam_masuk || "",
          jamPulang: r.jamPulang || r.jam_pulang || "",
          status:
            (r.status || "").toLowerCase() === "present"
              ? "Hadir"
              : (r.status || "").toLowerCase() === "late"
              ? "Hadir"
              : (r.status || "").toLowerCase() === "absent"
              ? "Alfa"
              : (r.status || "").toLowerCase() === "outside_area"
              ? "Izin"
              : ((r.status || "Hadir") as Attendance["status"]),
          checkInPhoto: r.checkInPhoto || r.check_in_photo || null,
          checkOutPhoto: r.checkOutPhoto || r.check_out_photo || null,
        }));
        setRows(mapped);
      } catch (e: any) {
        if (e?.name !== "AbortError") setError(e?.message || "Gagal memuat data");
      } finally {
        setLoading(false);
      }
    };
    fetchData();
    return () => controller.abort();
  }, [range.start, range.end, q]);

  const filtered = useMemo(() => rows.filter((d) => {
    const okName = !q || d.nama.toLowerCase().includes(q.toLowerCase());
    const t = d.tanggal;
    return (
      okName && (!range.start || t >= range.start) && (!range.end || t <= range.end)
    );
  }), [rows, q, range.start, range.end]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-end gap-3 mb-4">
        <div>
          <label className="block text-sm mb-1">Dari</label>
          <input
            type="date"
            value={range.start}
            onChange={(e) => setRange((r) => ({ ...r, start: e.target.value }))}
            className="border border-[#e6eef7] rounded-lg px-3 py-2"
          />
        </div>
        <div>
          <label className="block text-sm mb-1">Sampai</label>
          <input
            type="date"
            value={range.end}
            onChange={(e) => setRange((r) => ({ ...r, end: e.target.value }))}
            className="border border-[#e6eef7] rounded-lg px-3 py-2"
          />
        </div>
        <div className="sm:ml-auto">
          <label className="block text-sm mb-1">Cari Karyawan</label>
          <input
            placeholder="ketik nama..."
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="border border-[#e6eef7] rounded-lg px-3 py-2 w-56"
          />
        </div>
        <button
          onClick={() => {
            try {
              // Prepare data for Excel export (exclude photo columns)
              const exportData = filtered.map(row => ({
                'Tanggal': row.tanggal,
                'Nama': row.nama,
                'Jam Masuk': row.jamMasuk || '-',
                'Jam Pulang': row.jamPulang || '-',
                'Status': row.status
              }));

              // Create worksheet
              const ws = XLSX.utils.json_to_sheet(exportData);
              
              // Create workbook
              const wb = XLSX.utils.book_new();
              XLSX.utils.book_append_sheet(wb, ws, 'Absensi Karyawan');
              
              // Generate Excel file
              const dateRange = `${range.start}_to_${range.end}`;
              XLSX.writeFile(wb, `Absensi_Karyawan_${dateRange}.xlsx`);
            } catch (error) {
              console.error('Error exporting to Excel:', error);
              setError('Gagal mengekspor data ke Excel');
            }
          }}
          className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors"
          disabled={loading || filtered.length === 0}
        >
          Export ke Excel
        </button>
      </div>

      <div className="bg-white rounded-lg border border-[#e6eef7] overflow-auto">
        <table className="min-w-[680px] w-full text-sm">
          <thead>
            <tr className="bg-[#f6f7f9] text-[#1d2430]">
              <th className="text-left px-4 py-2 border-b">Tanggal</th>
              <th className="text-left px-4 py-2 border-b">Nama</th>
              <th className="text-left px-4 py-2 border-b">Jam Masuk (24h)</th>
              <th className="text-left px-4 py-2 border-b">Jam Pulang (24h)</th>
              <th className="text-left px-4 py-2 border-b">Foto Masuk</th>
              <th className="text-left px-4 py-2 border-b">Foto Pulang</th>
              <th className="text-left px-4 py-2 border-b">Status</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={7} className="px-4 py-6 text-center text-[#7a8190]">Memuat...</td>
              </tr>
            ) : error ? (
              <tr>
                <td colSpan={7} className="px-4 py-6 text-center text-red-600">{error}</td>
              </tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-6 text-center text-[#7a8190]">
                  Tidak ada data
                </td>
              </tr>
            ) : (
              filtered.map((row) => (
                <tr key={row.id} className="hover:bg-[#fafcff]">
                  <td className="px-4 py-2 border-b">{row.tanggal}</td>
                  <td className="px-4 py-2 border-b">{row.nama}</td>
                  <td className="px-4 py-2 border-b">{row.jamMasuk || '-'}</td>
                  <td className="px-4 py-2 border-b">{row.jamPulang || '-'}</td>
                  <td className="px-4 py-2 border-b">
                    {row.checkInPhoto ? (
                      <button
                        type="button"
                        onClick={() =>
                          setPhotoModal({
                            url: row.checkInPhoto!,
                            title: `Foto Masuk - ${row.nama}`,
                          })
                        }
                        className="text-blue-600 hover:underline"
                      >
                        Lihat
                      </button>
                    ) : (
                      "-"
                    )}
                  </td>
                  <td className="px-4 py-2 border-b">
                    {row.checkOutPhoto ? (
                      <button
                        type="button"
                        onClick={() =>
                          setPhotoModal({
                            url: row.checkOutPhoto!,
                            title: `Foto Pulang - ${row.nama}`,
                          })
                        }
                        className="text-blue-600 hover:underline"
                      >
                        Lihat
                      </button>
                    ) : (
                      "-"
                    )}
                  </td>
                  <td className="px-4 py-2 border-b">{row.status}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      {photoModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
          <div className="bg-white rounded-lg shadow-lg max-w-3xl w-[90%] md:w-auto p-4 md:p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base md:text-lg font-semibold text-gray-900 truncate mr-4">
                {photoModal.title}
              </h2>
              <button
                type="button"
                onClick={() => setPhotoModal(null)}
                className="px-3 py-1 text-sm rounded-md bg-gray-100 hover:bg-gray-200 text-gray-700"
              >
                Tutup
              </button>
            </div>
            <div className="max-h-[70vh] overflow-auto flex justify-center">
              <img
                src={photoModal.url}
                alt={photoModal.title}
                className="max-h-[65vh] w-auto object-contain rounded-md"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
