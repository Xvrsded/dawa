"use client";

import { useEffect, useMemo, useState } from "react";
import * as XLSX from 'xlsx';

type Attendance = {
  id: string;
  nama: string;
  tanggal: string; // YYYY-MM-DD untuk filtering
  timestamp: string; // DD/MM/YYYY, HH.MM.SS WIB untuk display
  jamMasuk: string; // HH:mm
  jamPulang: string; // HH:mm
  status: "Hadir" | "Izin" | "Sakit" | "Alfa";
  checkInPhoto?: string | null;
  checkOutPhoto?: string | null;
  outletId?: string;
  outletName?: string;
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
  const [outlets, setOutlets] = useState<{ id: string; name: string }[]>([]);
  const [selectedOutlet, setSelectedOutlet] = useState<string>("");
  const [rows, setRows] = useState<Attendance[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [photoModal, setPhotoModal] = useState<{
    url: string;
    title: string;
  } | null>(null);
  const [selectedForDelete, setSelectedForDelete] = useState<Set<string>>(new Set());
  const [isDeleting, setIsDeleting] = useState(false);

  const handleDelete = async (ids: string[]) => {
    if (ids.length === 0) return;
    
    if (!confirm(`Apakah Anda yakin ingin menghapus ${ids.length} data absensi? Data akan dipindahkan ke Recycle Bin.`)) {
      return;
    }

    setIsDeleting(true);
    try {
      const response = await fetch('/api/outlet-attendance/delete', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ ids }),
      });

      if (!response.ok) {
        throw new Error('Gagal menghapus data');
      }

      // Refresh data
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
          const mapped: Attendance[] = apiRows.map((r) => ({
            id: r.id,
            nama: r.nama || "",
            tanggal: r.tanggal || "",
            timestamp: r.timestamp || "",
            jamMasuk: r.jamMasuk || r.jam_masuk || "",
            jamPulang: r.jamPulang || r.jam_pulang || "",
            outletId: r.outletId || r.outlet_id || "",
            outletName: r.outletName || r.outlet_name || "",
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

      // Clear selection
      setSelectedForDelete(new Set());
    } catch (error: any) {
      setError(error.message || 'Gagal menghapus data');
    } finally {
      setIsDeleting(false);
    }
  };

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
          tanggal: r.tanggal || "", // YYYY-MM-DD untuk filtering
          timestamp: r.timestamp || "", // DD/MM/YYYY, HH.MM.SS WIB untuk display
          jamMasuk: r.jamMasuk || r.jam_masuk || "",
          jamPulang: r.jamPulang || r.jam_pulang || "",
          outletId: r.outletId || r.outlet_id || "",
          outletName: r.outletName || r.outlet_name || "",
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
  }, [range.start, range.end, q, selectedOutlet]);

  // Fetch outlets data
  useEffect(() => {
    const fetchOutlets = async () => {
      try {
        // Fetch all outlets with a large limit to ensure we get all of them
        const res = await fetch('/api/outlet?limit=1000');
        if (res.ok) {
          const data = await res.json();
          setOutlets(data.data || []);
        }
      } catch (error) {
        console.error('Error fetching outlets:', error);
      }
    };
    fetchOutlets();
  }, []);

  const filtered = useMemo(() => rows.filter((d) => {
    const okName = !q || d.nama.toLowerCase().includes(q.toLowerCase());
    const okOutlet = !selectedOutlet || d.outletId === selectedOutlet;
    const t = d.tanggal;
    return (
      okName && okOutlet && (!range.start || t >= range.start) && (!range.end || t <= range.end)
    );
  }), [rows, q, selectedOutlet, range.start, range.end]);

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
        <div>
          <label className="block text-sm mb-1">Pilih Outlet</label>
          <select
            value={selectedOutlet}
            onChange={(e) => setSelectedOutlet(e.target.value)}
            className="border border-[#e6eef7] rounded-lg px-3 py-2 w-56 max-h-60 overflow-y-auto"
            style={{
              maxHeight: '240px',
              overflowY: 'auto'
            }}
          >
            <option value="">Semua Outlet</option>
            {outlets.map((outlet) => (
              <option key={outlet.id} value={outlet.id}>
                {outlet.name}
              </option>
            ))}
          </select>
        </div>
        <button
          onClick={() => {
            try {
              // Prepare data for Excel export (exclude photo columns)
              const exportData = filtered.map(row => ({
                'Tanggal': row.timestamp,
                'Outlet': row.outletName || '-',
                'Nama': row.nama,
                'Jam Masuk': row.jamMasuk || '-',
                'Jam Pulang': row.jamPulang || '-',
                'Status': row.status
              }));

              // Create worksheet
              const ws = XLSX.utils.json_to_sheet(exportData);

              // Set column widths for better readability
              const colWidths = [
                { wch: 15 }, // Tanggal
                { wch: 25 }, // Outlet
                { wch: 30 }, // Nama
                { wch: 15 }, // Jam Masuk
                { wch: 15 }, // Jam Pulang
                { wch: 12 }, // Status
              ];
              ws['!cols'] = colWidths;

              // Apply text center alignment - simpler approach
              const range = XLSX.utils.decode_range(ws['!ref'] || 'A1');
              for (let R = range.s.r; R <= range.e.r; ++R) {
                // Skip header row (R = 0)
                if (R === 0) continue;
                
                // Timestamp (Column A - index 0)
                const cellTimestamp = ws[XLSX.utils.encode_cell({ r: R, c: 0 })];
                if (cellTimestamp && !cellTimestamp.s) {
                  cellTimestamp.s = { alignment: { horizontal: 'center' } };
                }

                // Jam Masuk (Column D - index 3)
                const cellJamMasuk = ws[XLSX.utils.encode_cell({ r: R, c: 3 })];
                if (cellJamMasuk && !cellJamMasuk.s) {
                  cellJamMasuk.s = { alignment: { horizontal: 'center' } };
                }

                // Jam Pulang (Column E - index 4)
                const cellJamPulang = ws[XLSX.utils.encode_cell({ r: R, c: 4 })];
                if (cellJamPulang && !cellJamPulang.s) {
                  cellJamPulang.s = { alignment: { horizontal: 'center' } };
                }

                // Status (Column F - index 5)
                const cellStatus = ws[XLSX.utils.encode_cell({ r: R, c: 5 })];
                if (cellStatus && !cellStatus.s) {
                  cellStatus.s = { alignment: { horizontal: 'center' } };
                }
              }

              // Create workbook
              const wb = XLSX.utils.book_new();
              XLSX.utils.book_append_sheet(wb, ws, 'Absensi Karyawan');

              // Generate Excel file
              const dateRange = `${range.s.r === 0 ? 'all' : range.s.r}_to_${range.e.r}`;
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
        {selectedForDelete.size > 0 && (
          <button
            onClick={() => handleDelete(Array.from(selectedForDelete))}
            disabled={isDeleting}
            className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors disabled:opacity-50"
          >
            {isDeleting ? 'Menghapus...' : `Hapus ${selectedForDelete.size} Data`}
          </button>
        )}
      </div>

      <div className="bg-white rounded-lg border border-[#e6eef7] overflow-auto">
        <table className="min-w-[680px] w-full text-sm">
          <thead>
            <tr className="bg-[#f6f7f9] text-[#1d2430]">
              <th className="text-center px-4 py-2 border-b">
                <input
                  type="checkbox"
                  checked={filtered.length > 0 && selectedForDelete.size === filtered.length}
                  onChange={(e) => {
                    if (e.target.checked) {
                      setSelectedForDelete(new Set(filtered.map(row => row.id)));
                    } else {
                      setSelectedForDelete(new Set());
                    }
                  }}
                  className="rounded border-gray-300"
                />
              </th>
              <th className="text-left px-4 py-2 border-b">Tanggal</th>
              <th className="text-left px-4 py-2 border-b">Outlet</th>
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
                <td colSpan={9} className="px-4 py-6 text-center text-[#7a8190]">Memuat...</td>
              </tr>
            ) : error ? (
              <tr>
                <td colSpan={9} className="px-4 py-6 text-center text-red-600">{error}</td>
              </tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={9} className="px-4 py-6 text-center text-[#7a8190]">
                  Tidak ada data
                </td>
              </tr>
            ) : (
              filtered.map((row) => (
                <tr key={row.id} className="hover:bg-[#fafcff]">
                  <td className="text-center px-4 py-2 border-b">
                    <input
                      type="checkbox"
                      checked={selectedForDelete.has(row.id)}
                      onChange={(e) => {
                        const newSelected = new Set(selectedForDelete);
                        if (e.target.checked) {
                          newSelected.add(row.id);
                        } else {
                          newSelected.delete(row.id);
                        }
                        setSelectedForDelete(newSelected);
                      }}
                      className="rounded border-gray-300"
                    />
                  </td>
                  <td className="px-4 py-2 border-b">{row.timestamp}</td>
                  <td className="px-4 py-2 border-b">{row.outletName || '-'}</td>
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
