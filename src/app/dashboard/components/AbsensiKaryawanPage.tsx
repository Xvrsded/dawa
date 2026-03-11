"use client";

import { useEffect, useMemo, useState } from "react";
import * as XLSX from 'xlsx';
import { EyeIcon, EyeSlashIcon } from "@heroicons/react/24/outline";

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
  outletKeeperId?: string;
  outletId?: string;
  outletName?: string;
};

type OutletKeeper = {
  id: string;
  outlet_id: string;
  full_name: string;
};

export default function AbsensiKaryawanPage() {
  const [activeTab, setActiveTab] = useState<"riwayat" | "rekap">("riwayat");
  const [range, setRange] = useState<{ start: string; end: string }>(() => {
    const end = new Date();
    const start = new Date();
    start.setDate(end.getDate() - 7);
    const toStr = (d: Date) => d.toISOString().split("T")[0];
    return { start: toStr(start), end: toStr(end) };
  });
  const [showKeeperModal, setShowKeeperModal] = useState(false);
  const [keeperSearch, setKeeperSearch] = useState("");
  const [keepers, setKeepers] = useState<OutletKeeper[]>([]);
  const [keepersLoading, setKeepersLoading] = useState(false);
  const [selectedKeeperIds, setSelectedKeeperIds] = useState<string[]>([]);
  const [outlets, setOutlets] = useState<
    { id: string; name: string; gps_tolerance_meters?: number | null }[]
  >([]);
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

  const [showGpsToleranceModal, setShowGpsToleranceModal] = useState(false);
  const [gpsToleranceOutletIds, setGpsToleranceOutletIds] = useState<string[]>([]);
  const [gpsToleranceMeters, setGpsToleranceMeters] = useState<string>("");
  const [gpsTolerancePassword, setGpsTolerancePassword] = useState<string>("");
  const [gpsToleranceSaving, setGpsToleranceSaving] = useState(false);
  const [gpsToleranceError, setGpsToleranceError] = useState<string | null>(null);
  const [gpsToleranceSuccess, setGpsToleranceSuccess] = useState<string | null>(null);
  const [gpsToleranceOutletSearch, setGpsToleranceOutletSearch] = useState<string>("");
  const [showGpsTolerancePasswordText, setShowGpsTolerancePasswordText] = useState<boolean>(false);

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
            outletKeeperId: r.outletKeeperId || r.outlet_keeper_id || "",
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
          outletKeeperId: r.outletKeeperId || r.outlet_keeper_id || "",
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
  }, [range.start, range.end]);

  useEffect(() => {
    if (!showKeeperModal) return;

    const controller = new AbortController();
    const fetchKeepers = async () => {
      try {
        setKeepersLoading(true);
        const params = new URLSearchParams();
        if (selectedOutlet) params.set('outlet_id', selectedOutlet);
        const res = await fetch(`/api/outlet-keeper?${params.toString()}`, {
          signal: controller.signal,
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = await res.json().catch(() => ({}));
        const rows = (json?.data || []) as any[];
        setKeepers(
          rows.map((r) => ({
            id: String(r.id || ''),
            outlet_id: String(r.outlet_id || ''),
            full_name: String(r.full_name || ''),
          }))
        );
      } catch (e: any) {
        if (e?.name !== 'AbortError') {
          setError(e?.message || 'Gagal memuat daftar karyawan');
        }
      } finally {
        setKeepersLoading(false);
      }
    };

    fetchKeepers();
    return () => controller.abort();
  }, [showKeeperModal, selectedOutlet]);

  // Fetch outlets data
  useEffect(() => {
    const fetchOutlets = async () => {
      try {
        const all: any[] = [];
        const limit = 200;
        let page = 1;

        while (true) {
          const res = await fetch(`/api/outlet?limit=${limit}&page=${page}`);
          if (!res.ok) break;
          const data = await res.json().catch(() => ({}));
          const chunk = (data?.data || []) as any[];
          all.push(...chunk);
          const totalPages = Number(data?.pagination?.totalPages || 0);
          if (!totalPages || page >= totalPages) break;
          page += 1;
        }

        setOutlets(all as any);
      } catch (error) {
        console.error('Error fetching outlets:', error);
      }
    };
    fetchOutlets();
  }, []);

  const openGpsToleranceModal = () => {
    setGpsToleranceError(null);
    setGpsToleranceSuccess(null);
    setGpsTolerancePassword("");
    setShowGpsTolerancePasswordText(false);
    setGpsToleranceOutletIds([]);
    setGpsToleranceMeters("");
    setGpsToleranceOutletSearch("");
    setShowGpsToleranceModal(true);
  };

  const handleSaveGpsTolerance = async () => {
    setGpsToleranceError(null);
    setGpsToleranceSuccess(null);

    if (gpsToleranceOutletIds.length === 0) {
      setGpsToleranceError("Pilih minimal 1 outlet.");
      return;
    }

    const metersNum = Number(gpsToleranceMeters);
    if (!Number.isFinite(metersNum) || metersNum <= 0) {
      setGpsToleranceError("Toleransi meter harus berupa angka > 0.");
      return;
    }

    if (!gpsTolerancePassword) {
      setGpsToleranceError("Password wajib diisi untuk menyimpan.");
      return;
    }

    setGpsToleranceSaving(true);
    try {
      const res = await fetch("/api/outlet/gps-tolerance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          outletIds: gpsToleranceOutletIds,
          gps_tolerance_meters: metersNum,
          password: gpsTolerancePassword,
        }),
      });

      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.success) {
        throw new Error(json?.error || `Gagal menyimpan (HTTP ${res.status})`);
      }

      setGpsToleranceSuccess(`Berhasil update ${json.updatedCount || 0} outlet.`);
      setGpsTolerancePassword("");

      try {
        const refresh = await fetch('/api/outlet?limit=1000');
        if (refresh.ok) {
          const data = await refresh.json();
          setOutlets((data.data || []) as any);
        }
      } catch {}

      setTimeout(() => {
        setShowGpsToleranceModal(false);
      }, 600);
    } catch (e: any) {
      setGpsToleranceError(e?.message || "Gagal menyimpan toleransi jarak");
    } finally {
      setGpsToleranceSaving(false);
    }
  };

  const filtered = useMemo(() => rows.filter((d) => {
    const okOutlet = !selectedOutlet || d.outletId === selectedOutlet;
    const okKeeper =
      selectedKeeperIds.length === 0 ||
      (d.outletKeeperId && selectedKeeperIds.includes(d.outletKeeperId));
    const t = d.tanggal;
    return (
      okOutlet && okKeeper && (!range.start || t >= range.start) && (!range.end || t <= range.end)
    );
  }), [rows, selectedOutlet, selectedKeeperIds, range.start, range.end]);

  const rekapRows = useMemo(() => {
    const map = new Map<string, { outlet: string; nama: string; total: number }>();
    for (const r of filtered) {
      const st = String(r.status || "").trim().toLowerCase();
      if (st !== "hadir") continue;
      const outletText = String(r.outletName || "-");
      const keeperKey = (r.outletKeeperId && String(r.outletKeeperId)) || (r.nama || "-");
      const key = `${String(r.outletId || '')}::${keeperKey}`;
      const prev = map.get(key) || { outlet: outletText, nama: r.nama || "-", total: 0 };
      prev.total += 1;
      map.set(key, prev);
    }
    return Array.from(map.values()).sort((a, b) => {
      const oc = a.outlet.localeCompare(b.outlet);
      if (oc !== 0) return oc;
      return a.nama.localeCompare(b.nama);
    });
  }, [filtered]);

  const keeperFiltered = useMemo(() => {
    const s = keeperSearch.trim().toLowerCase();
    if (!s) return keepers;
    return keepers.filter((k) => (k.full_name || '').toLowerCase().includes(s));
  }, [keepers, keeperSearch]);

  const gpsToleranceFilteredOutlets = useMemo(() => {
    const s = gpsToleranceOutletSearch.trim().toLowerCase();
    if (!s) return outlets;
    return outlets.filter((o) => (o.name || "").toLowerCase().includes(s));
  }, [outlets, gpsToleranceOutletSearch]);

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
          <button
            type="button"
            onClick={() => {
              setError(null);
              setKeeperSearch("");
              setShowKeeperModal(true);
            }}
            className="border border-[#e6eef7] rounded-lg px-3 py-2 w-56 text-left bg-white hover:bg-[#fafcff]"
          >
            {selectedKeeperIds.length > 0
              ? `${selectedKeeperIds.length} karyawan dipilih`
              : 'Pilih karyawan...'}
          </button>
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

              const rekapMap = new Map<string, { Nama: string; Total: number }>();
              for (const row of filtered) {
                const st = String(row.status || "").trim().toLowerCase();
                if (st !== "hadir") continue;
                const key = row.nama || '-';
                const prev = rekapMap.get(key) || { Nama: key, Total: 0 };
                prev.Total += 1;
                rekapMap.set(key, prev);
              }
              const rekapData = Array.from(rekapMap.values()).sort((a, b) => a.Nama.localeCompare(b.Nama));

              // Create worksheet
              const ws = XLSX.utils.json_to_sheet(exportData);
              const periodeText = `Periode: ${range.start || 'Semua'} s/d ${range.end || 'Semua'}`;
              const rekapAoa: any[][] = [
                [periodeText, ""],
                ["", ""],
                ["Nama", "Total Absensi"],
                ...rekapData.map((r) => [r.Nama, r.Total]),
              ];
              const wsRekap = XLSX.utils.aoa_to_sheet(rekapAoa);
              (wsRekap as any)['!merges'] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: 1 } }];
              (wsRekap as any)['!cols'] = [{ wch: 35 }, { wch: 16 }];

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
              const excelRange = XLSX.utils.decode_range(ws['!ref'] || 'A1');
              for (let R = excelRange.s.r; R <= excelRange.e.r; ++R) {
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
              XLSX.utils.book_append_sheet(wb, wsRekap, 'Rekap');

              // Generate Excel file
              const dateRange = `${range.start || 'all'}_to_${range.end || 'all'}`;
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
        <button
          onClick={openGpsToleranceModal}
          className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors"
        >
          Atur Toleransi Jarak Absensi
        </button>
        {activeTab === "riwayat" && selectedForDelete.size > 0 && (
          <button
            onClick={() => handleDelete(Array.from(selectedForDelete))}
            disabled={isDeleting}
            className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors disabled:opacity-50"
          >
            {isDeleting ? 'Menghapus...' : `Hapus ${selectedForDelete.size} Data`}
          </button>
        )}
      </div>

      <div className="bg-white border border-[#e6eef7] rounded-lg overflow-hidden">
        <div className="flex">
          <button
            type="button"
            onClick={() => setActiveTab("riwayat")}
            className={`px-5 py-3 text-sm font-medium transition-colors ${
              activeTab === "riwayat"
                ? "bg-[#e9f6ff] text-[#1283e3] border-b-2 border-[#1283e3]"
                : "text-[#7a8190] hover:text-[#1d2430] hover:bg-[#f8fafc]"
            }`}
          >
            Riwayat Absensi
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("rekap")}
            className={`px-5 py-3 text-sm font-medium transition-colors ${
              activeTab === "rekap"
                ? "bg-[#e9f6ff] text-[#1283e3] border-b-2 border-[#1283e3]"
                : "text-[#7a8190] hover:text-[#1d2430] hover:bg-[#f8fafc]"
            }`}
          >
            Rekap Absensi
          </button>
        </div>
      </div>

      {activeTab === "riwayat" ? (
        <div
          key="tab-riwayat"
          className="bg-white rounded-lg border border-[#e6eef7] overflow-auto"
        >
          <table key="riwayat-table" className="min-w-[680px] w-full text-sm">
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
      ) : (
        <div
          key="tab-rekap"
          className="bg-white rounded-lg border border-[#e6eef7] overflow-auto"
        >
          <div className="px-4 py-3 border-b border-[#e6eef7] text-sm text-[#1d2430]">
            <span className="font-medium">Total Kehadiran Semua Karyawan:</span>{" "}
            {rekapRows.length}
          </div>
          <table key="rekap-table" className="min-w-[520px] w-full text-sm">
            <thead>
              <tr className="bg-[#f6f7f9] text-[#1d2430]">
                <th className="text-left px-4 py-2 border-b w-16">No</th>
                <th className="text-left px-4 py-2 border-b">Outlet</th>
                <th className="text-left px-4 py-2 border-b">Nama</th>
                <th className="text-left px-4 py-2 border-b">Total Kehadiran</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={4} className="px-4 py-6 text-center text-[#7a8190]">Memuat...</td>
                </tr>
              ) : error ? (
                <tr>
                  <td colSpan={4} className="px-4 py-6 text-center text-red-600">{error}</td>
                </tr>
              ) : rekapRows.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-6 text-center text-[#7a8190]">
                    Tidak ada data
                  </td>
                </tr>
              ) : (
                rekapRows.map((r, idx) => (
                  <tr key={`${r.outlet}__${r.nama}`} className="hover:bg-[#fafcff]">
                    <td className="px-4 py-2 border-b">{idx + 1}</td>
                    <td className="px-4 py-2 border-b">{r.outlet}</td>
                    <td className="px-4 py-2 border-b">{r.nama}</td>
                    <td className="px-4 py-2 border-b">{r.total}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}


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

      {showGpsToleranceModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
          <div className="bg-white rounded-lg shadow-lg w-[92%] max-w-2xl p-4 md:p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base md:text-lg font-semibold text-gray-900">
                Atur Toleransi Jarak Absensi
              </h2>
              <button
                type="button"
                onClick={() => {
                  if (gpsToleranceSaving) return;
                  setShowGpsToleranceModal(false);
                }}
                className="px-3 py-1 text-sm rounded-md bg-gray-100 hover:bg-gray-200 text-gray-700"
              >
                Tutup
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-sm mb-1 font-medium">Pilih Outlet (bisa lebih dari 1)</label>
                <input
                  value={gpsToleranceOutletSearch}
                  onChange={(e) => setGpsToleranceOutletSearch(e.target.value)}
                  className="border border-[#e6eef7] rounded-lg px-3 py-2 w-full mb-2"
                  placeholder="Cari outlet..."
                />
                <div className="flex items-center justify-between mb-2">
                  <button
                    type="button"
                    onClick={() => {
                      const ids = gpsToleranceFilteredOutlets.map((o) => o.id);
                      setGpsToleranceOutletIds((prev) => {
                        const set = new Set(prev);
                        ids.forEach((id) => set.add(id));
                        return Array.from(set);
                      });
                    }}
                    className="text-sm text-blue-600 hover:underline"
                    disabled={gpsToleranceFilteredOutlets.length === 0}
                  >
                    Pilih Semua
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const ids = new Set(gpsToleranceFilteredOutlets.map((o) => o.id));
                      setGpsToleranceOutletIds((prev) => prev.filter((id) => !ids.has(id)));
                    }}
                    className="text-sm text-gray-600 hover:underline"
                  >
                    Kosongkan
                  </button>
                </div>
                <div className="border border-[#e6eef7] rounded-lg overflow-hidden">
                  <div className="max-h-[260px] overflow-auto">
                    {gpsToleranceFilteredOutlets.length === 0 ? (
                      <div className="px-3 py-3 text-sm text-gray-500">Outlet tidak ditemukan.</div>
                    ) : (
                      gpsToleranceFilteredOutlets.map((outlet) => {
                        const checked = gpsToleranceOutletIds.includes(outlet.id);
                        return (
                          <label
                            key={outlet.id}
                            className="flex items-start gap-3 px-3 py-2 border-b border-[#f0f4f8] last:border-b-0 hover:bg-[#fafcff] cursor-pointer"
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) => {
                                const on = e.target.checked;
                                setGpsToleranceOutletIds((prev) => {
                                  if (on) return prev.includes(outlet.id) ? prev : [...prev, outlet.id];
                                  return prev.filter((id) => id !== outlet.id);
                                });
                              }}
                              className="mt-1"
                            />
                            <div className="flex-1">
                              <div className="text-sm text-gray-900">{outlet.name}</div>
                              <div className="text-xs text-gray-500">
                                {typeof outlet.gps_tolerance_meters === "number"
                                  ? `Toleransi saat ini: ${outlet.gps_tolerance_meters}m`
                                  : "Toleransi saat ini: -"}
                              </div>
                            </div>
                          </label>
                        );
                      })
                    )}
                  </div>
                  <div className="px-3 py-2 bg-[#f6f7f9] text-xs text-gray-600 flex items-center justify-between">
                    <div>Terpilih: {gpsToleranceOutletIds.length}</div>
                    <button
                      type="button"
                      onClick={() => setGpsToleranceOutletIds([])}
                      className="text-xs text-gray-700 hover:underline"
                    >
                      Kosongkan Semua
                    </button>
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-sm mb-1 font-medium">Toleransi (meter)</label>
                <select
                  value={gpsToleranceMeters}
                  onChange={(e) => setGpsToleranceMeters(e.target.value)}
                  className="border border-[#e6eef7] rounded-lg px-3 py-2 w-full"
                >
                  <option value="">Pilih toleransi</option>
                  <option value="50">50</option>
                  <option value="100">100</option>
                  <option value="250">250</option>
                  <option value="1000">1000</option>
                  <option value="5000">5000</option>
                  <option value="6000000">6000000</option>
                </select>
              </div>

              <div>
                <label className="block text-sm mb-1 font-medium">Password Verifikasi</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    name="gps_tolerance_verify"
                    value={gpsTolerancePassword}
                    onChange={(e) => setGpsTolerancePassword(e.target.value)}
                    autoComplete="off"
                    className="border border-[#e6eef7] rounded-lg px-3 py-2 w-full"
                    placeholder="Masukkan password akun Anda"
                    style={
                      showGpsTolerancePasswordText
                        ? undefined
                        : ({ WebkitTextSecurity: "disc", MozTextSecurity: "disc" } as any)
                    }
                  />
                  <button
                    type="button"
                    onClick={() => setShowGpsTolerancePasswordText((v) => !v)}
                    className="px-3 py-2 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-700 flex items-center justify-center"
                    aria-label={showGpsTolerancePasswordText ? "Sembunyikan password" : "Tampilkan password"}
                    title={showGpsTolerancePasswordText ? "Sembunyikan" : "Tampilkan"}
                  >
                    {showGpsTolerancePasswordText ? (
                      <EyeSlashIcon className="w-5 h-5" />
                    ) : (
                      <EyeIcon className="w-5 h-5" />
                    )}
                  </button>
                </div>
              </div>

              {gpsToleranceError && (
                <div className="text-sm text-red-600">{gpsToleranceError}</div>
              )}
              {gpsToleranceSuccess && (
                <div className="text-sm text-emerald-700">{gpsToleranceSuccess}</div>
              )}

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    if (gpsToleranceSaving) return;
                    setShowGpsToleranceModal(false);
                  }}
                  className="px-4 py-2 text-gray-600 font-medium hover:text-gray-900 transition-colors"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleSaveGpsTolerance}
                  disabled={gpsToleranceSaving}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors disabled:opacity-50"
                >
                  {gpsToleranceSaving ? "Menyimpan..." : "Simpan"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showKeeperModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
          <div className="bg-white rounded-lg shadow-lg w-[92%] max-w-2xl p-4 md:p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base md:text-lg font-semibold text-gray-900">
                Pilih Karyawan
              </h2>
              <button
                type="button"
                onClick={() => setShowKeeperModal(false)}
                className="px-3 py-1 text-sm rounded-md bg-gray-100 hover:bg-gray-200 text-gray-700"
              >
                Tutup
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <input
                  value={keeperSearch}
                  onChange={(e) => setKeeperSearch(e.target.value)}
                  className="border border-[#e6eef7] rounded-lg px-3 py-2 w-full mb-2"
                  placeholder="Cari karyawan..."
                />

                <div className="flex items-center justify-between mb-2">
                  <button
                    type="button"
                    onClick={() => {
                      const ids = keeperFiltered.map((k) => k.id);
                      setSelectedKeeperIds((prev) => {
                        const set = new Set(prev);
                        ids.forEach((id) => set.add(id));
                        return Array.from(set);
                      });
                    }}
                    className="text-sm text-blue-600 hover:underline"
                    disabled={keeperFiltered.length === 0}
                  >
                    Pilih Semua
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const ids = new Set(keeperFiltered.map((k) => k.id));
                      setSelectedKeeperIds((prev) => prev.filter((id) => !ids.has(id)));
                    }}
                    className="text-sm text-gray-600 hover:underline"
                  >
                    Kosongkan
                  </button>
                </div>

                <div className="border border-[#e6eef7] rounded-lg overflow-hidden">
                  <div className="max-h-[320px] overflow-auto">
                    {keepersLoading ? (
                      <div className="px-3 py-3 text-sm text-gray-500">Memuat...</div>
                    ) : keeperFiltered.length === 0 ? (
                      <div className="px-3 py-3 text-sm text-gray-500">Karyawan tidak ditemukan.</div>
                    ) : (
                      keeperFiltered.map((k) => {
                        const checked = selectedKeeperIds.includes(k.id);
                        return (
                          <label
                            key={k.id}
                            className="flex items-start gap-3 px-3 py-2 border-b border-[#f0f4f8] last:border-b-0 hover:bg-[#fafcff] cursor-pointer"
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) => {
                                const on = e.target.checked;
                                setSelectedKeeperIds((prev) => {
                                  if (on) return prev.includes(k.id) ? prev : [...prev, k.id];
                                  return prev.filter((id) => id !== k.id);
                                });
                              }}
                              className="mt-1"
                            />
                            <div className="flex-1">
                              <div className="text-sm text-gray-900">{k.full_name}</div>
                            </div>
                          </label>
                        );
                      })
                    )}
                  </div>

                  <div className="px-3 py-2 bg-[#f6f7f9] text-xs text-gray-600 flex items-center justify-between">
                    <div>Terpilih: {selectedKeeperIds.length}</div>
                    <button
                      type="button"
                      onClick={() => setSelectedKeeperIds([])}
                      className="text-xs text-gray-700 hover:underline"
                    >
                      Kosongkan Semua
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedKeeperIds([]);
                    setShowKeeperModal(false);
                  }}
                  className="px-4 py-2 text-gray-600 font-medium hover:text-gray-900 transition-colors"
                >
                  Reset
                </button>
                <button
                  type="button"
                  onClick={() => setShowKeeperModal(false)}
                  className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors"
                >
                  Terapkan
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
