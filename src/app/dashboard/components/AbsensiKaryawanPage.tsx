"use client";

import { useEffect, useMemo, useState } from "react";
import * as XLSX from 'xlsx-js-style';
import { EyeIcon, EyeSlashIcon } from "@heroicons/react/24/outline";


type Attendance = {
  id: string;
  nama: string;
  tanggal: string;       // YYYY-MM-DD
  timestamp: string;     // DD/MM/YYYY, HH.MM.SS WIB
  jamMasuk: string;      // HH:mm
  jamPulang: string;     // HH:mm
  lateMins?: number;     // menit keterlambatan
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
    { id: string; name: string; gps_tolerance_meters?: number | null; schedule_in?: string; schedule_out?: string }[]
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
            lateMins: (() => {
              if (typeof r.lateMins === 'number') return r.lateMins;
              if (typeof r.late_mins === 'number') return r.late_mins;
              const jamStr = r.jamMasuk || r.jam_masuk || "";
              if (!jamStr) return 0;
              const [hh, mm] = jamStr.split(':').map(Number);
              if (isNaN(hh) || isNaN(mm)) return 0;
              const masukTotal = hh * 60 + mm;  // dalam menit
              const standardBuka = 16 * 60;       // 16:00 = 960 menit
              return masukTotal > standardBuka ? masukTotal - standardBuka : 0;
            })(),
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
          lateMins: (() => {
            if (typeof r.lateMins === 'number') return r.lateMins;
            if (typeof r.late_mins === 'number') return r.late_mins;
            const jamStr = r.jamMasuk || r.jam_masuk || "";
            if (!jamStr) return 0;
            const [hh, mm] = jamStr.split(':').map(Number);
            if (isNaN(hh) || isNaN(mm)) return 0;
            const masukTotal = hh * 60 + mm;
            const standardBuka = 16 * 60; // 16:00
            return masukTotal > standardBuka ? masukTotal - standardBuka : 0;
          })(),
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
      } catch { }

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

  // ── Map outletId → menit schedule_in dari field API outlet (schedule_in: "16:00:00")
  const outletScheduleMap = useMemo(() => {
    const map = new Map<string, number>(); // outletId → menit sejak tengah malam
    outlets.forEach(o => {
      if (!o.schedule_in) return;
      const parts = o.schedule_in.split(':').map(Number); // "16:00:00" → [16, 0, 0]
      if (parts.length >= 2 && !isNaN(parts[0]) && !isNaN(parts[1])) {
        map.set(o.id, parts[0] * 60 + parts[1]);
      }
    });
    return map;
  }, [outlets]);

  // ── filteredEnriched: filtered + lateMins dihitung ulang berdasarkan jadwal outlet
  const filteredEnriched = useMemo(() =>
    filtered.map(att => {
      const jamStr = att.jamMasuk;
      let lateMins = 0;
      if (jamStr) {
        const [hh, mm] = jamStr.split(':').map(Number);
        if (!isNaN(hh) && !isNaN(mm)) {
          const masukTotal = hh * 60 + mm;
          // Pakai schedule_in outlet, fallback 16:00 jika outlet tidak ditemukan
          const scheduleMins = att.outletId
            ? (outletScheduleMap.get(att.outletId) ?? 16 * 60)
            : 16 * 60;
          lateMins = masukTotal > scheduleMins ? masukTotal - scheduleMins : 0;
        }
      }
      return { ...att, lateMins };
    }),
    [filtered, outletScheduleMap]);

  // ── Rekap Horizontal: per karyawan × per tanggal
  const rekapHorizontal = useMemo(() => {
    const dateSet = new Set<string>();
    filteredEnriched.forEach(r => { if (r.tanggal) dateSet.add(r.tanggal); });
    const dates = Array.from(dateSet).sort();
    type EmpKey = { outletId: string; outletName: string; nama: string; keeperId: string; totalKerja: number; totalLembur: number; totalSakit: number; totalMutasi: number; totalLateMins: number };
    const empMap = new Map<string, EmpKey>();
    filteredEnriched.forEach(r => {
      const key = `${r.outletId || ''}::${r.outletKeeperId || r.nama}`;
      if (!empMap.has(key)) {
        empMap.set(key, {
          outletId: r.outletId || '',
          outletName: r.outletName || '-',
          nama: r.nama || '-',
          keeperId: r.outletKeeperId || '',
          totalKerja: 0,
          totalLembur: 0,
          totalSakit: 0,
          totalMutasi: 0,
          totalLateMins: 0,
        });
      }
      // Tambahkan data kehadiran dan keterlambatan langsung saat grouping
      const emp = empMap.get(key);
      if (emp) {
        const s = (r.status || "").toLowerCase();
        if (s === "hadir") emp.totalKerja += 1;
        else if (s === "sakit") emp.totalSakit += 1;
        // Kita bisa asumsikan mutasi/lembur/libur dapat diisi sesuai kebutuhan bisnis kedepannya
        // Misal jika 'izin' dianggap mutasi atau lembur bisa di logic disini.
        
        emp.totalLateMins += r.lateMins || 0;
      }
    });

    const lookup = new Map<string, Attendance & { lateMins: number }>();
    filteredEnriched.forEach(r => {
      const empKey = `${r.outletId || ''}::${r.outletKeeperId || r.nama}`;
      lookup.set(`${empKey}::${r.tanggal}`, r);
    });

    const emps = Array.from(empMap.values()).sort((a, b) => {
      const oc = a.outletName.localeCompare(b.outletName);
      return oc !== 0 ? oc : a.nama.localeCompare(b.nama);
    });

    return { dates, emps, lookup, empMap };
  }, [filteredEnriched]);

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
              const { dates, emps, lookup } = rekapHorizontal;

              // ── STYLE HELPERS ──────────────────────────────────────────────
              const BRAND = "FF1283E3";
              const WHITE = "FFFFFFFF";
              const GRAY = "FFB0B8C4"; // teks header abu
              const CELL_EMPTY_BG = "FFD9D9D9"; // abu = belum diisi
              const CELL_HADIR_BG = WHITE;
              const DARK = "FF1A2235";
              const BORDER = "FFD0D5E0";

              const thinB = {
                top: { style: "thin", color: { rgb: BORDER } },
                bottom: { style: "thin", color: { rgb: BORDER } },
                left: { style: "thin", color: { rgb: BORDER } },
                right: { style: "thin", color: { rgb: BORDER } },
              };

              const cellStyle = (opts: {
                bold?: boolean; sz?: number; color?: string; bg?: string;
                align?: "left" | "center" | "right"; valign?: string;
                wrap?: boolean; border?: boolean; italic?: boolean;
              }) => ({
                font: { bold: opts.bold ?? false, sz: opts.sz ?? 9, color: { rgb: opts.color ?? DARK }, italic: opts.italic ?? false, name: "Calibri" },
                fill: opts.bg ? { fgColor: { rgb: opts.bg }, patternType: "solid" } : { patternType: "none" },
                alignment: { horizontal: opts.align ?? "center", vertical: opts.valign ?? "center", wrapText: opts.wrap ?? false },
                border: opts.border !== false ? thinB : {},
              });

              const mkCell = (v: any, s: any) => ({ v, s, t: typeof v === "number" ? "n" : "s" });

              // ── WORKSHEET SETUP ────────────────────────────────────────────
              //  Row 0 : Title (merged)
              //  Row 1 : [empty] [empty] [NAMA] [day1 merged 3 cols] [day2 merged 3 cols] ...
              //  Row 2 : [NO.] [OUTLET] [NAMA] per day: [Jam Masuk] [Jam Keluar] [Menit Terlambat]
              //  Row 3+ : data
              const FIXED = 3; // NO., OUTLET, NAMA
              const DAY_COLS = 3; // Jam Masuk, Jam Keluar, Menit Keterlambatan
              const TOTAL_COLS = FIXED + dates.length * DAY_COLS;
              const ws: any = {};

              // Detect apakah lintas bulan
              const firstDateObj = dates[0] ? new Date(dates[0]) : new Date();
              const lastDateObj = dates[dates.length - 1] ? new Date(dates[dates.length - 1]) : firstDateObj;
              const isMultiMonth = firstDateObj.getMonth() !== lastDateObj.getMonth()
                || firstDateObj.getFullYear() !== lastDateObj.getFullYear();

              // Format label judul
              const fmtMonthYear = (d: Date) => d.toLocaleDateString("id-ID", { month: "long", year: "numeric" });
              const fmtShort = (d: Date) => d.toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });
              const titleLabel = isMultiMonth
                ? `${fmtShort(firstDateObj)} s/d ${fmtShort(lastDateObj)}`
                : fmtMonthYear(firstDateObj);

              // Row 0: Title
              ws[XLSX.utils.encode_cell({ r: 0, c: 0 })] = mkCell(
                `REKAP ABSENSI KARYAWAN — ${titleLabel.toUpperCase()}`,
                cellStyle({ bold: true, sz: 13, color: WHITE, bg: BRAND, align: "center" })
              );

              // Row 1: Fixed headers + day number headers (merged per 3 sub-cols)
              ws[XLSX.utils.encode_cell({ r: 1, c: 0 })] = mkCell("NO.", cellStyle({ bold: true, sz: 9, bg: "FFF0F4FA", align: "center" }));
              ws[XLSX.utils.encode_cell({ r: 1, c: 1 })] = mkCell("OUTLET", cellStyle({ bold: true, sz: 9, bg: "FFF0F4FA", align: "center" }));
              ws[XLSX.utils.encode_cell({ r: 1, c: 2 })] = mkCell("NAMA", cellStyle({ bold: true, sz: 9, bg: "FFF0F4FA", align: "center" }));
              
              // Tambahkan Header "TOTAL" di ujung kanan
              const totalIndex = FIXED + dates.length * DAY_COLS;
              ws[XLSX.utils.encode_cell({ r: 1, c: totalIndex })] = mkCell("TOTAL", cellStyle({ bold: true, sz: 9, align: "center" }));
              
              // Kolom : KERJA, LEMBUR (LIBUR), SAKIT, MUTASI, TERLAMBAT
              ws[XLSX.utils.encode_cell({ r: 2, c: totalIndex })] = mkCell("KERJA", cellStyle({ bg: "FFFF00FF", bold: true, sz: 8, align: "center", color: WHITE })); // Magenta
              ws[XLSX.utils.encode_cell({ r: 2, c: totalIndex + 1 })] = mkCell("LEMBUR", cellStyle({ bg: "FFFF0000", bold: true, sz: 8, align: "center", color: WHITE })); // Merah
              ws[XLSX.utils.encode_cell({ r: 2, c: totalIndex + 2 })] = mkCell("SAKIT", cellStyle({ bg: "FFFFFF00", bold: true, sz: 8, align: "center" })); // Kuning
              ws[XLSX.utils.encode_cell({ r: 2, c: totalIndex + 3 })] = mkCell("Mutasi", cellStyle({ bg: "FF00FFFF", bold: true, sz: 8, align: "center", color: DARK })); // Cyan
              ws[XLSX.utils.encode_cell({ r: 2, c: totalIndex + 4 })] = mkCell("Terlambat (Mnt)", cellStyle({ bold: true, sz: 8, bg: "FFF0F4FA", align: "center", wrap: true }));


              if (!ws['!merges']) ws['!merges'] = [];
              // Merge title
              ws['!merges'].push({ s: { r: 0, c: 0 }, e: { r: 0, c: TOTAL_COLS + 4 } });
              // Merge NO./OUTLET/NAMA vertically (rows 1–2)

              ws['!merges'].push({ s: { r: 1, c: 0 }, e: { r: 2, c: 0 } });
              ws['!merges'].push({ s: { r: 1, c: 1 }, e: { r: 2, c: 1 } });
              ws['!merges'].push({ s: { r: 1, c: 2 }, e: { r: 2, c: 2 } });
              // Merge header "TOTAL" across 5 sub-cols
              ws['!merges'].push({ s: { r: 1, c: totalIndex }, e: { r: 1, c: totalIndex + 4 } });

              dates.forEach((dateStr, di) => {
                const [, mm, dd] = dateStr.split('-');
                const dayNum = parseInt(dd, 10);
                // Tampilkan "DD/MM" jika lintas bulan, cukup "DD" jika same month
                const dayLabel = isMultiMonth ? `${dd}/${mm}` : dayNum;
                const startCol = FIXED + di * DAY_COLS;
                // Merge day header across 3 sub-cols
                ws['!merges'].push({ s: { r: 1, c: startCol }, e: { r: 1, c: startCol + DAY_COLS - 1 } });
                ws[XLSX.utils.encode_cell({ r: 1, c: startCol })] = mkCell(
                  dayLabel,
                  cellStyle({ bold: true, sz: 9, color: WHITE, bg: BRAND, align: "center" })
                );

                // Row 2: sub-headers per hari
                const subHeaders = ["Jam Masuk", "Jam Keluar", "Mnt Terlambat"];
                subHeaders.forEach((h, si) => {
                  ws[XLSX.utils.encode_cell({ r: 2, c: startCol + si })] = mkCell(
                    h, cellStyle({ bold: true, sz: 8, bg: "FFF0F4FA", align: "center", wrap: true })
                  );
                });
              });

              // ── DATA ROWS ─────────────────────────────────────────────────
              // Group by outlet for NO. column
              let empNo = 0;
              let prevOutletId = "";
              let outletStartRow = 3;
              const outletMergeRanges: { r1: number; r2: number }[] = [];

              emps.forEach((emp, ei) => {
                const dataRow = 3 + ei;
                const empKey = `${emp.outletId}::${emp.keeperId || emp.nama}`;
                const isNewOutlet = emp.outletId !== prevOutletId;

                if (isNewOutlet) {
                  empNo++;
                  if (ei > 0) outletMergeRanges.push({ r1: outletStartRow, r2: dataRow - 1 });
                  outletStartRow = dataRow;
                  prevOutletId = emp.outletId;
                }

                // NO.
                ws[XLSX.utils.encode_cell({ r: dataRow, c: 0 })] = mkCell(
                  empNo, cellStyle({ sz: 9, align: "center" })
                );
                // OUTLET
                ws[XLSX.utils.encode_cell({ r: dataRow, c: 1 })] = mkCell(
                  emp.outletName, cellStyle({ sz: 9, align: "left", bold: true })
                );
                // NAMA
                ws[XLSX.utils.encode_cell({ r: dataRow, c: 2 })] = mkCell(
                  emp.nama, cellStyle({ sz: 9, align: "left" })
                );

                // Per hari
                dates.forEach((dateStr, di) => {
                  const startCol = FIXED + di * DAY_COLS;
                  const att = lookup.get(`${empKey}::${dateStr}`);

                  if (!att) {
                    // Kosong = abu (belum diisi)
                    for (let si = 0; si < DAY_COLS; si++) {
                      ws[XLSX.utils.encode_cell({ r: dataRow, c: startCol + si })] = mkCell(
                        "", cellStyle({ bg: CELL_EMPTY_BG, align: "center", sz: 8 })
                      );
                    }
                  } else {
                    const late = typeof att.lateMins === 'number' ? att.lateMins : 0;
                    const vals = [att.jamMasuk || "-", att.jamPulang || "-", late];
                    vals.forEach((v, si) => {
                      ws[XLSX.utils.encode_cell({ r: dataRow, c: startCol + si })] = {
                        v,
                        s: cellStyle({
                          bg: CELL_HADIR_BG, align: "center", sz: 8,
                          color: si === 2 && Number(v) > 0 ? "FFD32F2F" : DARK
                        }),
                        t: typeof v === "number" ? "n" : "s",
                      };
                    });
                  }
                });

                // Tulis kolom Total KERJA
                ws[XLSX.utils.encode_cell({ r: dataRow, c: totalIndex })] = {
                  v: emp.totalKerja,
                  s: cellStyle({ bg: CELL_HADIR_BG, align: "center", sz: 9, bold: true }),
                  t: "n",
                };
                
                // Tulis kolom Total LEMBUR / LIBUR
                ws[XLSX.utils.encode_cell({ r: dataRow, c: totalIndex + 1 })] = {
                  v: emp.totalLembur,
                  s: cellStyle({ bg: CELL_HADIR_BG, align: "center", sz: 9, bold: true }),
                  t: "n",
                };
                
                // Tulis kolom Total SAKIT
                ws[XLSX.utils.encode_cell({ r: dataRow, c: totalIndex + 2 })] = {
                  v: emp.totalSakit,
                  s: cellStyle({ bg: CELL_HADIR_BG, align: "center", sz: 9, bold: true }),
                  t: "n",
                };
                
                // Tulis kolom Total MUTASI
                ws[XLSX.utils.encode_cell({ r: dataRow, c: totalIndex + 3 })] = {
                  v: emp.totalMutasi,
                  s: cellStyle({ bg: CELL_HADIR_BG, align: "center", sz: 9, bold: true }),
                  t: "n",
                };
                
                // Tulis kolom Total Menit Terlambat
                ws[XLSX.utils.encode_cell({ r: dataRow, c: totalIndex + 4 })] = {
                  v: emp.totalLateMins,
                  s: cellStyle({ 
                    bg: CELL_HADIR_BG, align: "center", sz: 9, bold: true,
                    color: emp.totalLateMins > 0 ? "FFD32F2F" : DARK 
                  }),
                  t: "n",
                };
              });

              // Finish last outlet merge group
              if (emps.length > 0) outletMergeRanges.push({ r1: outletStartRow, r2: 3 + emps.length - 1 });

              // Apply outlet NO. merge
              // (we only merge NO. col, outlet name stays per-row but no.s repeat per outlet so merge NO. col)
              // Actually NO. should be merged vertically per outlet group
              // We re-track: rebuild no. & outlet cells with merge
              {
                let no = 0;
                let prevOid = "";
                let groupStart = 3;
                emps.forEach((emp, ei) => {
                  const dataRow = 3 + ei;
                  if (emp.outletId !== prevOid) {
                    if (ei > 0 && groupStart < dataRow) {
                      ws['!merges'].push({ s: { r: groupStart, c: 0 }, e: { r: dataRow - 1, c: 0 } });
                    }
                    no++;
                    groupStart = dataRow;
                    prevOid = emp.outletId;
                  }
                  ws[XLSX.utils.encode_cell({ r: dataRow, c: 0 })] = mkCell(
                    no, cellStyle({ sz: 9, align: "center" })
                  );
                });
                // Last group
                ws['!merges'].push({ s: { r: groupStart, c: 0 }, e: { r: 3 + emps.length - 1, c: 0 } });
              }

              // ── SHEET METADATA ─────────────────────────────────────────────
              const lastRow = 2 + emps.length;
              ws['!ref'] = XLSX.utils.encode_range({ r: 0, c: 0 }, { r: lastRow, c: TOTAL_COLS + 4 });

              // Column widths
              ws['!cols'] = [
                { wch: 5 }, // NO.
                { wch: 22 }, // OUTLET
                { wch: 22 }, // NAMA
                ...dates.flatMap(() => [{ wch: 10 }, { wch: 10 }, { wch: 10 }]),
                { wch: 10 }, // Total KERJA
                { wch: 10 }, // Total LEMBUR
                { wch: 10 }, // Total SAKIT
                { wch: 10 }, // Total MUTASI
                { wch: 12 }, // Total Terlambat
              ];

              // Row heights
              ws['!rows'] = [
                { hpt: 24 }, // title
                { hpt: 20 }, // day header
                { hpt: 28 }, // sub-header (wrap)
                ...emps.map(() => ({ hpt: 18 })),
              ];

              // Freeze pane: freeze 3 header rows + 3 fixed cols (NO, OUTLET, NAMA)
              ws['!freeze'] = { xSplit: 3, ySplit: 3 };

              // ── BUILD WORKBOOK ─────────────────────────────────────────────
              const wb = XLSX.utils.book_new();
              XLSX.utils.book_append_sheet(wb, ws, 'Rekap Absensi');

              const dateRange = `${range.start || 'all'}_to_${range.end || 'all'}`;

              XLSX.writeFile(wb, `Rekap_Absensi_${dateRange}.xlsx`);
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
            className={`px-5 py-3 text-sm font-medium transition-colors ${activeTab === "riwayat"
                ? "bg-[#e9f6ff] text-[#1283e3] border-b-2 border-[#1283e3]"
                : "text-[#7a8190] hover:text-[#1d2430] hover:bg-[#f8fafc]"
              }`}
          >
            Riwayat Absensi
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("rekap")}
            className={`px-5 py-3 text-sm font-medium transition-colors ${activeTab === "rekap"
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
                <th className="text-left px-4 py-2 border-b">Terlambat (Mnt)</th>
                <th className="text-left px-4 py-2 border-b">Status</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={10} className="px-4 py-6 text-center text-[#7a8190]">Memuat...</td>
                </tr>
              ) : error ? (
                <tr>
                  <td colSpan={10} className="px-4 py-6 text-center text-red-600">{error}</td>
                </tr>
              ) : filteredEnriched.length === 0 ? (
                <tr>
                  <td colSpan={10} className="px-4 py-6 text-center text-[#7a8190]">
                    Tidak ada data
                  </td>
                </tr>
              ) : (
                filteredEnriched.map((row) => (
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
                    <td className={`px-4 py-2 border-b font-medium ${row.lateMins && row.lateMins > 0 ? 'text-red-600' : 'text-gray-500'}`}>
                      {row.lateMins || 0}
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
          className="bg-white rounded-lg border border-[#e6eef7] overflow-auto max-h-[75vh]"
        >
          <div className="px-4 py-3 border-b border-[#e6eef7] text-sm text-[#1d2430] flex items-center gap-4">
            <span className="font-medium">Total Karyawan: <span className="text-[#1283e3]">{rekapHorizontal.emps.length}</span></span>
            <span className="font-medium">Total Hari: <span className="text-[#1283e3]">{rekapHorizontal.dates.length}</span></span>
            <span className="text-[#7a8190] text-xs">
              <span className="inline-block w-3 h-3 rounded-sm bg-gray-300 mr-1 align-middle" />
              = belum ada data absen (akan diisi manual HR)
            </span>
          </div>

          {/* Horizontal rekap table */}
          <div className="overflow-auto">
            <table className="text-[11px] border-collapse" style={{ minWidth: `${3 * 120 + rekapHorizontal.dates.length * 3 * 70}px` }}>
              <thead className="sticky top-0 z-20">
                {/* Row 1: tanggal headers */}
                <tr>
                  <th className="sticky left-0 z-30 bg-[#1283e3] text-white px-2 py-1 border border-[#0e6cc4] text-center w-10" rowSpan={2}>NO.</th>
                  <th className="sticky left-10 z-30 bg-[#1283e3] text-white px-3 py-1 border border-[#0e6cc4] text-center min-w-[120px]" rowSpan={2}>OUTLET</th>
                  <th className="sticky left-[130px] z-30 bg-[#1283e3] text-white px-3 py-1 border border-[#0e6cc4] text-center min-w-[120px]" rowSpan={2}>NAMA</th>
                  {(() => {
                    const firstD = rekapHorizontal.dates[0];
                    const lastD = rekapHorizontal.dates[rekapHorizontal.dates.length - 1];
                    const isMulti = firstD && lastD && (
                      new Date(firstD).getMonth() !== new Date(lastD).getMonth() ||
                      new Date(firstD).getFullYear() !== new Date(lastD).getFullYear()
                    );
                    return rekapHorizontal.dates.map((d) => {
                      const [, mm, dd] = d.split('-');
                      const label = isMulti ? `${dd}/${mm}` : parseInt(dd, 10);
                      return (
                        <th key={d} colSpan={3} className="bg-[#1283e3] text-white px-1 py-1 border border-[#0e6cc4] text-center font-bold text-[10px]">
                          {label}
                        </th>
                      );
                    });
                  })()}
                </tr>
                {/* Row 2: sub-headers */}
                <tr>
                  {rekapHorizontal.dates.map((d) => (
                    <>
                      <th key={d + '-masuk'} className="bg-[#e8f4fd] text-[#1283e3] px-1 py-1 border border-[#d0dde8] text-center min-w-[60px] font-medium">Masuk</th>
                      <th key={d + '-pulang'} className="bg-[#e8f4fd] text-[#1283e3] px-1 py-1 border border-[#d0dde8] text-center min-w-[60px] font-medium">Pulang</th>
                      <th key={d + '-late'} className="bg-[#e8f4fd] text-[#7a8190] px-1 py-1 border border-[#d0dde8] text-center min-w-[55px] font-medium">Mnt</th>
                    </>
                  ))}
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan={3 + rekapHorizontal.dates.length * 3} className="text-center py-8 text-[#7a8190]">Memuat...</td></tr>
                ) : rekapHorizontal.emps.length === 0 ? (
                  <tr><td colSpan={3 + rekapHorizontal.dates.length * 3} className="text-center py-8 text-[#7a8190]">Tidak ada data</td></tr>
                ) : (
                  (() => {
                    let no = 0;
                    let prevOid = "";
                    return rekapHorizontal.emps.map((emp, ei) => {
                      const empKey = `${emp.outletId}::${emp.keeperId || emp.nama}`;
                      const isNewOutlet = emp.outletId !== prevOid;
                      if (isNewOutlet) { no++; prevOid = emp.outletId; }
                      return (
                        <tr key={empKey} className="hover:bg-[#f0f8ff]">
                          <td className="sticky left-0 bg-white border border-[#e6eef7] text-center font-semibold text-[#1283e3] px-1">{no}</td>
                          <td className="sticky left-10 bg-white border border-[#e6eef7] px-2 font-medium text-[#1d2430] min-w-[120px]">{emp.outletName}</td>
                          <td className="sticky left-[130px] bg-white border border-[#e6eef7] px-2 text-[#1d2430] min-w-[120px]">{emp.nama}</td>
                          {rekapHorizontal.dates.map((d) => {
                            const att = rekapHorizontal.lookup.get(`${empKey}::${d}`);
                            if (!att) {
                              return (
                                <>
                                  <td key={d + 'm'} className="border border-[#e6eef7] bg-gray-200 text-center"> </td>
                                  <td key={d + 'p'} className="border border-[#e6eef7] bg-gray-200 text-center"> </td>
                                  <td key={d + 'l'} className="border border-[#e6eef7] bg-gray-200 text-center"> </td>
                                </>
                              );
                            }
                            const late = att.lateMins ?? 0;
                            return (
                              <>
                                <td key={d + 'm'} className="border border-[#e6eef7] text-center text-[#1d2430] px-1">{att.jamMasuk || '-'}</td>
                                <td key={d + 'p'} className="border border-[#e6eef7] text-center text-[#1d2430] px-1">{att.jamPulang || '-'}</td>
                                <td key={d + 'l'} className={`border border-[#e6eef7] text-center px-1 ${late > 0 ? 'text-red-600 font-semibold' : 'text-[#7a8190]'}`}>{late}</td>
                              </>
                            );
                          })}
                        </tr>
                      );
                    });
                  })()
                )}
              </tbody>
            </table>
          </div>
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
