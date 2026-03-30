"use client";

import { useEffect, useState } from "react";
import { Listbox, ListboxButton, ListboxOption, ListboxOptions } from "@headlessui/react";
import ExcelJS from "exceljs";

// Kode kategori SO sesuai master_stock_opname_category.code
type JenisSOOption =
  | "semua_kategori"
  | "bahan_baku_harian"
  | "bahan_baku_mingguan"
  | "peralatan_bulanan"
  | "besar_rutin"
  | "besar_khusus";

type LatestSOItem = {
  id: string;
  item_id: string;
  item_name: string;
  item_category: string | null;
  unit_id: string | null;
  unit_name: string | null;
  qty: number;
  lost: number | null;
  damaged: number | null;
  remaining_stock?: number | null;
  safety_stock_outlet?: number | null;
  description: string | null;
};

type LatestSOResponse = {
  stock_opname_id: string;
  opname_type: string;
  opname_date: string | null;
  note: string | null;
  outlet_id: string;
  outlet_name: string | null;
  special_category_id?: string | null;
  special_category_name?: string | null;
  items: LatestSOItem[];
} | null;

export default function MonitoringSOOutletPage() {
  const [jenisSO, setJenisSO] = useState<JenisSOOption>("semua_kategori");
  const [outletList, setOutletList] = useState<any[]>([]);
  const [selectedOutletIds, setSelectedOutletIds] = useState<string[]>([]);
  const [showOutletFilter, setShowOutletFilter] = useState(false);
  const [outletSearch, setOutletSearch] = useState("");
  const [tempSelectedOutletIds, setTempSelectedOutletIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [isInitializing, setIsInitializing] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [latestSOMap, setLatestSOMap] = useState<Record<string, LatestSOResponse | null>>({});
  const [refetchCounter, setRefetchCounter] = useState(0);

  const handleSoftDelete = async (stockOpnameId: string, outletName: string) => {
    if (!window.confirm(`Apakah Anda yakin ingin menghapus Laporan SO (dari outlet ${outletName})? Data akan dipindahkan ke Recycle Bin.`)) {
      return;
    }

    try {
      const res = await fetch(`/api/warehouse/monitor-so-outlet?id=${stockOpnameId}`, {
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
      console.error("Error delete SO:", err);
      alert("Terjadi kesalahan sistem saat menghapus");
    }
  };

  const JENIS_SO_OPTIONS: {
    value: JenisSOOption;
    label: string;
  }[] = [
      { value: "semua_kategori", label: "Semua Kategori" },
      { value: "bahan_baku_harian", label: "Bahan Baku Harian" },
      { value: "bahan_baku_mingguan", label: "Bahan Baku Mingguan" },
      { value: "peralatan_bulanan", label: "Peralatan Bulanan" },
      { value: "besar_rutin", label: "Besar Rutin" },
      { value: "besar_khusus", label: "Besar Khusus" },
    ];

  // Color mapping untuk badge kategori
  const CATEGORY_COLORS: Record<string, string> = {
    "bahan_baku_harian": "bg-blue-100 text-blue-700 border-blue-200",
    "bahan_baku_mingguan": "bg-purple-100 text-purple-700 border-purple-200",
    "peralatan_bulanan": "bg-green-100 text-green-700 border-green-200",
    "besar_rutin": "bg-orange-100 text-orange-700 border-orange-200",
    "besar_khusus": "bg-pink-100 text-pink-700 border-pink-200",
  };

  const toggleTempOutletSelection = (idStr: string) => {
    setTempSelectedOutletIds((prev) =>
      prev.includes(idStr)
        ? prev.filter((id) => id !== idStr)
        : [...prev, idStr]
    );
  };

  const formatDateID = (value?: string | Date | null) => {
    if (!value) return "-";

    const d = value instanceof Date ? value : new Date(value);
    if (isNaN(d.getTime())) return "-";

    return d.toLocaleDateString("id-ID", {
      timeZone: "Asia/Jakarta",
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  };

  const currentJenisSO: JenisSOOption = jenisSO;

  const handleChangeJenisSO = (value: JenisSOOption) => {
    setJenisSO(value);
  };

  // Ambil daftar outlet untuk dropdown dan auto-select outlet yang punya data SO
  useEffect(() => {
    const fetchOutlets = async () => {
      try {
        const res = await fetch("/api/outlet?page=1&limit=200");
        if (!res.ok) return;
        const json = await res.json().catch(() => null);
        const data = Array.isArray(json?.data) ? json.data : [];
        setOutletList(data);

        // Auto-select HANYA outlet yang punya data SO
        // Cek data untuk SEMUA kategori SO (bukan hanya bahan_baku_harian)
        if (data.length > 0) {
          const outletsWithData: string[] = [];
          const allCategories = ["bahan_baku_harian", "bahan_baku_mingguan", "peralatan_bulanan", "besar_rutin", "besar_khusus"];

          // Fetch data untuk setiap outlet dan setiap kategori
          for (const outlet of data) {
            let hasAnyData = false;

            for (const category of allCategories) {
              try {
                const checkRes = await fetch(
                  `/api/warehouse/monitor-so-outlet?outlet_id=${outlet.id}&opname_type=${category}`
                );
                const checkJson = await checkRes.json().catch(() => null);

                // Kalau ada data dan sukses, outlet ini punya data SO
                if (checkRes.ok && checkJson?.success !== false && checkJson?.data) {
                  hasAnyData = true;
                  break; // Sudah ketemu data, lanjut ke outlet berikutnya
                }
              } catch (err) {
                // Skip kategori yang error, coba kategori lainnya
                console.error(`Error checking ${category} for outlet`, outlet.id, err);
              }
            }

            if (hasAnyData) {
              outletsWithData.push(String(outlet.id));
            }
          }

          // Set selected outlets = hanya yang punya data di kategori manapun
          if (outletsWithData.length > 0) {
            setSelectedOutletIds(outletsWithData);
          }
        }
      } catch (err) {
        console.error("Gagal memuat daftar outlet untuk monitoring SO:", err);
        setOutletList([]);
      } finally {
        setIsInitializing(false);
      }
    };

    fetchOutlets();
  }, []);

  // Tentukan opname_type untuk API berdasarkan pilihan Jenis SO (langsung pakai kode DB)
  const currentOpnameType: JenisSOOption = jenisSO;

  // Fetch SO terakhir untuk setiap outlet terpilih saat filter / kategori berubah
  useEffect(() => {
    const fetchLatestSOForOutlets = async () => {
      if (!selectedOutletIds.length) {
        setLatestSOMap({});
        return;
      }

      setLoading(true);
      setError(null);

      const newMap: Record<string, LatestSOResponse | null> = {};

      try {
        // Tentukan kategori mana yang akan di-fetch
        const categoriesToFetch: JenisSOOption[] =
          currentOpnameType === "semua_kategori"
            ? ["bahan_baku_harian", "bahan_baku_mingguan", "peralatan_bulanan", "besar_rutin", "besar_khusus"]
            : [currentOpnameType];

        for (const outletId of selectedOutletIds) {
          for (const category of categoriesToFetch) {
            const params = new URLSearchParams({
              outlet_id: outletId,
              opname_type: category,
            });

            try {
              const res = await fetch(
                `/api/warehouse/monitor-so-outlet?${params.toString()}`
              );
              const json = await res.json().catch(() => null);

              if (!res.ok || json?.success === false) {
                console.error(
                  "Gagal mengambil data monitoring SO untuk outlet",
                  outletId,
                  "kategori",
                  category,
                  json
                );
                const key = currentOpnameType === "semua_kategori"
                  ? `${outletId}_${category}`
                  : outletId;
                newMap[key] = null;
                continue;
              }

              const data = (json?.data || null) as LatestSOResponse;
              const key = currentOpnameType === "semua_kategori"
                ? `${outletId}_${category}`
                : outletId;
              newMap[key] = data;
            } catch (innerErr) {
              console.error(
                "Error fetch monitor SO outlet (per-outlet):",
                outletId,
                "kategori:",
                category,
                innerErr
              );
              const key = currentOpnameType === "semua_kategori"
                ? `${outletId}_${category}`
                : outletId;
              newMap[key] = null;
            }
          }
        }

        setLatestSOMap(newMap);
      } catch (err: any) {
        console.error("Error fetch monitor SO outlet (global):", err);
        setError(String(err?.message || err));
        setLatestSOMap({});
      } finally {
        setLoading(false);
      }
    };

    fetchLatestSOForOutlets();
  }, [selectedOutletIds, currentOpnameType, refetchCounter]);

  // Export to Excel function
  const handleExportExcel = async () => {
    if (!selectedOutletIds.length) return;

    try {
      const workbook = new ExcelJS.Workbook();
      workbook.creator = "DAWA POS System";
      workbook.created = new Date();

      const categoryLabels: Record<string, string> = {
        "bahan_baku_harian": "Bahan Baku Harian",
        "bahan_baku_mingguan": "Bahan Baku Mingguan",
        "peralatan_bulanan": "Peralatan Bulanan",
        "besar_rutin": "Besar Rutin",
        "besar_khusus": "Besar Khusus",
      };

      // Determine which categories to export
      const categoriesToExport: JenisSOOption[] =
        currentOpnameType === "semua_kategori"
          ? ["bahan_baku_harian", "bahan_baku_mingguan", "peralatan_bulanan", "besar_rutin", "besar_khusus"]
          : [currentOpnameType];

      // Create sheets for each outlet + category combination
      for (const outletId of selectedOutletIds) {
        const outletNameFromList = outletList.find((o: any) => String(o.id) === String(outletId))?.name || "Unknown";

        for (const category of categoriesToExport) {
          const key = currentOpnameType === "semua_kategori" ? `${outletId}_${category}` : outletId;
          const data = latestSOMap[key];

          if (!data || !data.items || data.items.length === 0) continue;

          const resolvedOutletName = data.outlet_name || outletNameFromList;
          const sheetName = currentOpnameType === "semua_kategori"
            ? `${resolvedOutletName} - ${categoryLabels[category]}`.substring(0, 31)
            : resolvedOutletName.substring(0, 31);

          const worksheet = workbook.addWorksheet(sheetName);

          // Header rows
          worksheet.mergeCells("A1:I1");
          const titleCell = worksheet.getCell("A1");
          titleCell.value = `Stock Opname - ${resolvedOutletName}`;
          titleCell.font = { bold: true, size: 16, color: { argb: "FFFFFFFF" } };
          titleCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF4472C4" } };
          titleCell.alignment = { horizontal: "center", vertical: "middle" };

          worksheet.mergeCells("A2:I2");
          const subtitleCell = worksheet.getCell("A2");
          subtitleCell.value = `Kategori: ${categoryLabels[category]} | Tanggal: ${formatDateID(data.opname_date)}`;
          subtitleCell.font = { italic: true, size: 12 };
          subtitleCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE7E6E6" } };
          subtitleCell.alignment = { horizontal: "center", vertical: "middle" };

          // Empty row
          worksheet.addRow([]);

          // Column headers
          const headerRow = worksheet.addRow([
            "No",
            "Nama Barang",
            "Kategori",
            "Satuan",
            "Qty",
            "Rusak",
            "Sisa Stok",
            "Qty Warning",
            "Status",
            "Keterangan",
          ]);

          headerRow.font = { bold: true, color: { argb: "FFFFFFFF" } };
          headerRow.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF44546A" } };
          headerRow.alignment = { horizontal: "center", vertical: "middle" };
          headerRow.height = 25;

          // Data rows
          data.items.forEach((item, idx) => {
            const limit = Number(item.safety_stock_outlet ?? 0) || 0;
            const qty = Number(item.qty ?? 0) || 0;
            const damaged = Number(item.damaged ?? 0);

            // Prioritize database value for remaining_stock
            const sisaStok = item.remaining_stock !== undefined
              ? Number(item.remaining_stock)
              : (qty - damaged);

            // Safety logic: warning based on AVAILABLE stock (Sisa Stok)
            const isNotSafe = sisaStok <= limit;

            const row = worksheet.addRow([
              idx + 1,
              item.item_name || "(Tanpa nama)",
              item.item_category || "-",
              item.unit_name || "-",
              qty,
              damaged,
              sisaStok,
              limit,
              isNotSafe ? "Tidak Aman" : "Aman",
              item.description || "-",
            ]);

            // Color-code unsafe items
            if (isNotSafe) {
              row.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFFC7CE" } };
              row.font = { color: { argb: "FF9C0006" } };
            }

            // Center align for specific columns
            [1, 3, 4, 5, 6, 7, 8].forEach((colNum) => {
              row.getCell(colNum).alignment = { horizontal: "center", vertical: "middle" };
            });
          });

          // Auto-fit columns
          worksheet.columns = [
            { key: "no", width: 5 },
            { key: "name", width: 35 },
            { key: "category", width: 20 },
            { key: "unit", width: 12 },
            { key: "qty", width: 10 },
            { key: "damaged", width: 10 },
            { key: "sisa", width: 12 },
            { key: "warning", width: 13 },
            { key: "status", width: 13 },
            { key: "description", width: 30 },
          ];

          // Apply borders to all cells with data
          worksheet.eachRow({ includeEmpty: false }, (row, rowNumber) => {
            if (rowNumber >= 4) {
              row.eachCell({ includeEmpty: true }, (cell) => {
                cell.border = {
                  top: { style: "thin" },
                  left: { style: "thin" },
                  bottom: { style: "thin" },
                  right: { style: "thin" },
                };
              });
            }
          });
        }
      }

      // Generate and download
      const buffer = await workbook.xlsx.writeBuffer();
      const blob = new Blob([buffer], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;

      const dateStr = new Date().toISOString().split("T")[0];
      const categoryStr = currentOpnameType === "semua_kategori" ? "All" : categoryLabels[currentOpnameType];
      link.download = `SO_Monitoring_${categoryStr}_${dateStr}.xlsx`;

      link.click();
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error("Error exporting to Excel:", error);
      alert("Gagal export ke Excel. Silakan coba lagi.");
    }
  };

  const showFullPageLoading = isInitializing || (loading && !selectedOutletIds.length);

  if (showFullPageLoading) {
    return (
      <div className="p-4 sm:p-6 lg:p-8">
        <div className="flex flex-col items-center justify-center min-h-[60vh] gap-6">
          {/* Animated spinner */}
          <div className="relative w-20 h-20">
            <div className="absolute inset-0 rounded-full border-4 border-gray-100" />
            <div className="absolute inset-0 rounded-full border-4 border-transparent border-t-[#1283e3] animate-spin" />
            <div className="absolute inset-2 rounded-full border-4 border-transparent border-t-[#82bdf2] animate-spin" style={{ animationDuration: '1.5s', animationDirection: 'reverse' }} />
          </div>

          {/* Pulsing dots */}
          <div className="flex items-center gap-2">
            {[0, 1, 2].map((i) => (
              <span
                key={i}
                className="w-2.5 h-2.5 rounded-full bg-[#1283e3] animate-bounce"
                style={{ animationDelay: `${i * 0.15}s` }}
              />
            ))}
          </div>

          <div className="text-center space-y-1">
            <p className="text-base font-semibold text-gray-700">Memuat Data</p>
            <p className="text-sm text-gray-400">Sedang memeriksa ketersediaan laporan SO dari outlet...</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50/30 to-slate-50">
      <div className="p-4 sm:p-6 lg:p-8 space-y-6">
        {/* Header Section with improved design */}
        <div className="bg-white/80 backdrop-blur-sm rounded-2xl shadow-md border border-gray-100/50 p-5 sm:p-6 overflow-visible relative z-10">
          <div className="flex flex-col gap-5">
            <div className="flex items-center justify-between">
              <div>
                <h1 className="text-2xl sm:text-3xl font-bold bg-gradient-to-r from-gray-900 via-gray-700 to-gray-600 bg-clip-text text-transparent">
                  Monitoring SO
                </h1>
                <p className="text-sm text-gray-500 mt-1.5">
                  Pantau stock opname outlet secara real-time
                </p>
              </div>

              {/* Export Excel Button */}
              <button
                type="button"
                onClick={handleExportExcel}
                disabled={!selectedOutletIds.length || loading}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-green-600 to-green-700 text-white text-sm font-bold shadow-lg hover:from-green-700 hover:to-green-800 hover:shadow-xl transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:shadow-lg"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
                <span className="hidden sm:inline">Export Excel</span>
                <span className="sm:hidden">Export</span>
              </button>
            </div>

            {/* Filter Controls with better layout */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Dropdown Kategori SO */}
              <div className="flex-1">
                <label className="block text-xs font-semibold text-gray-700 mb-2">
                  Kategori SO
                </label>
                <Listbox value={currentJenisSO} onChange={handleChangeJenisSO}>
                  <div className="relative z-50">
                    <ListboxButton className="w-full px-4 py-3 rounded-xl border-2 border-gray-200 bg-white text-sm font-semibold text-gray-800 flex items-center justify-between shadow-sm hover:border-blue-400 hover:shadow-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all duration-200">
                      <span className="truncate">
                        {
                          JENIS_SO_OPTIONS.find(
                            (o) => o.value === currentJenisSO
                          )?.label
                        }
                      </span>

                      <svg
                        className="ml-2 h-5 w-5 text-gray-400 transition-transform"
                        viewBox="0 0 20 20"
                        fill="currentColor"
                      >
                        <path
                          fillRule="evenodd"
                          d="M5.23 7.21a.75.75 0 011.06.02L10 10.94l3.71-3.71a.75.75 0 111.06 1.06l-4.24 4.24a.75.75 0 01-1.06 0L5.21 8.29a.75.75 0 01.02-1.08z"
                          clipRule="evenodd"
                        />
                      </svg>
                    </ListboxButton>

                    <ListboxOptions className="absolute z-[9999] mt-2 w-full rounded-2xl bg-white border border-gray-200 shadow-2xl overflow-hidden">
                      {JENIS_SO_OPTIONS.map((opt) => (
                        <ListboxOption
                          key={opt.value}
                          value={opt.value}
                          className={({ active, selected }) => {
                            const base = "cursor-pointer px-4 py-3.5 text-sm transition-all duration-150";
                            if (selected) return `${base} font-bold bg-blue-100 text-blue-900`;
                            if (active) return `${base} bg-blue-50 text-blue-800 font-semibold`;
                            return `${base} text-gray-800 font-normal hover:bg-gray-50`;
                          }}
                        >
                          {opt.label}
                        </ListboxOption>
                      ))}
                    </ListboxOptions>
                  </div>
                </Listbox>
              </div>

              {/* Dropdown Filter Outlet */}
              <div className="flex-1">
                <label className="block text-xs font-semibold text-gray-700 mb-2">
                  Filter Outlet
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setTempSelectedOutletIds(selectedOutletIds);
                    setOutletSearch("");
                    setShowOutletFilter(true);
                  }}
                  className="w-full px-4 py-3 rounded-xl border-2 border-gray-200 text-sm font-semibold text-gray-700 bg-white hover:border-blue-400 hover:shadow-lg transition-all duration-200 text-left flex items-center justify-between"
                >
                  <span className="truncate">
                    {selectedOutletIds.length === 0
                      ? "Pilih Outlet"
                      : selectedOutletIds.length === 1
                        ? (() => {
                          const found = outletList.find(
                            (o: any) => String(o.id) === String(selectedOutletIds[0])
                          );
                          return found?.name || "1 outlet dipilih";
                        })()
                        : `${selectedOutletIds.length} outlet dipilih`}
                  </span>
                  <svg
                    className="ml-2 h-5 w-5 text-gray-400"
                    viewBox="0 0 20 20"
                    fill="currentColor"
                  >
                    <path
                      fillRule="evenodd"
                      d="M5.23 7.21a.75.75 0 011.06.02L10 10.94l3.71-3.71a.75.75 0 111.06 1.06l-4.24 4.24a.75.75 0 01-1.06 0L5.21 8.29a.75.75 0 01.02-1.08z"
                      clipRule="evenodd"
                    />
                  </svg>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Outlet Filter Modal with better design */}
        {showOutletFilter && (
          <div className="fixed inset-0 z-50 flex items-start justify-center pt-20 px-4">
            <div className="absolute inset-0 bg-black/30 backdrop-blur-sm" onClick={() => setShowOutletFilter(false)}></div>
            <div className="relative w-full max-w-md bg-white rounded-2xl shadow-2xl border border-gray-200 p-6 max-h-[80vh] flex flex-col">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-bold text-gray-900">
                  Filter Outlet
                </h2>
                <button
                  type="button"
                  onClick={() => setShowOutletFilter(false)}
                  className="text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg p-1.5 transition-colors"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              <div className="mb-4">
                <div className="flex items-center gap-3 px-4 py-3 rounded-xl border-2 border-gray-200 bg-gray-50 focus-within:ring-2 focus-within:ring-blue-500 focus-within:border-blue-500 focus-within:bg-white transition-all">
                  <input
                    type="checkbox"
                    className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500 flex-shrink-0"
                    checked={
                      outletList.length > 0 &&
                      outletList.every((o: any) =>
                        tempSelectedOutletIds.includes(String(o.id))
                      )
                    }
                    onChange={(e) => {
                      const checked = e.target.checked;
                      if (checked) {
                        setTempSelectedOutletIds(
                          outletList.map((o: any) => String(o.id)).filter(Boolean)
                        );
                      } else {
                        setTempSelectedOutletIds([]);
                      }
                    }}
                  />
                  <input
                    type="text"
                    value={outletSearch}
                    onChange={(e) => setOutletSearch(e.target.value)}
                    placeholder="Cari outlet..."
                    className="flex-1 border-none outline-none bg-transparent text-sm text-gray-700 placeholder:text-gray-400"
                  />
                </div>
              </div>

              <div className="border-2 border-gray-200 rounded-xl overflow-hidden flex-1 overflow-y-auto mb-4">
                {outletList.length === 0 ? (
                  <div className="px-4 py-8 text-center text-sm text-gray-500">
                    Tidak ada data outlet.
                  </div>
                ) : (
                  <ul className="divide-y divide-gray-100">
                    {outletList
                      .filter((o: any) => {
                        const q = outletSearch.trim().toLowerCase();
                        if (!q) return true;
                        const name = String(o.name || "").toLowerCase();
                        const code = String(o.code || "").toLowerCase();
                        return name.includes(q) || code.includes(q);
                      })
                      .map((o: any) => {
                        const idStr = String(o.id);
                        const checked = tempSelectedOutletIds.includes(idStr);
                        return (
                          <li
                            key={o.id}
                            onClick={() => toggleTempOutletSelection(idStr)}
                            className="flex items-center gap-3 px-4 py-3 text-sm text-gray-800 hover:bg-blue-50/50 cursor-pointer select-none transition-colors"
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              readOnly
                              className="h-4 w-4 rounded border-gray-300 text-blue-600 pointer-events-none"
                            />

                            <div className="flex-1 flex flex-col min-w-0">
                              <span className="font-semibold truncate">
                                {o.name || "(Tanpa nama)"}
                              </span>
                              {o.code && (
                                <span className="text-xs text-gray-500 truncate">
                                  Kode: {o.code}
                                </span>
                              )}
                            </div>
                          </li>
                        );
                      })}
                  </ul>
                )}
              </div>

              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowOutletFilter(false)}
                  className="px-4 py-2.5 rounded-xl border-2 border-gray-200 text-sm font-semibold text-gray-700 hover:bg-gray-50 transition-colors"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedOutletIds(tempSelectedOutletIds);
                    setShowOutletFilter(false);
                  }}
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-blue-700 text-white text-sm font-bold hover:from-blue-700 hover:to-blue-800 shadow-lg hover:shadow-xl transition-all duration-200"
                >
                  Terapkan
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Konten monitoring multi-outlet */}
        <div className="space-y-5">
          {(() => {
            if (!selectedOutletIds.length) {
              return (
                <div className="bg-white/80 backdrop-blur-sm rounded-2xl shadow-md p-8 text-center border border-gray-100">
                  <div className="max-w-md mx-auto">
                    <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
                      <svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
                      </svg>
                    </div>
                    <h3 className="text-lg font-bold text-gray-900 mb-2">Belum Ada Outlet Dipilih</h3>
                    <p className="text-sm text-gray-500">
                      Pilih satu atau lebih outlet untuk melihat data stock opname terbaru
                    </p>
                  </div>
                </div>
              );
            }

            if (loading) {
              return (
                <div className="bg-white/80 backdrop-blur-sm rounded-2xl shadow-md p-4 sm:p-6 lg:p-8 border border-gray-100">
                  <div className="flex flex-col items-center justify-center min-h-[40vh] gap-6">
                    {/* Animated spinner */}
                    <div className="relative w-20 h-20">
                      <div className="absolute inset-0 rounded-full border-4 border-gray-100" />
                      <div className="absolute inset-0 rounded-full border-4 border-transparent border-t-[#1283e3] animate-spin" />
                      <div className="absolute inset-2 rounded-full border-4 border-transparent border-t-[#82bdf2] animate-spin" style={{ animationDuration: '1.5s', animationDirection: 'reverse' }} />
                    </div>

                    {/* Pulsing dots */}
                    <div className="flex items-center gap-2">
                      {[0, 1, 2].map((i) => (
                        <span
                          key={i}
                          className="w-2.5 h-2.5 rounded-full bg-[#1283e3] animate-bounce"
                          style={{ animationDelay: `${i * 0.15}s` }}
                        />
                      ))}
                    </div>

                    <div className="text-center space-y-1">
                      <p className="text-base font-semibold text-gray-700">Memuat Laporan SO</p>
                      <p className="text-sm text-gray-400">Sedang mengambil data terbaru...</p>
                    </div>
                  </div>
                </div>
              );
            }

            if (error) {
              return (
                <div className="bg-red-50 rounded-2xl shadow-md p-6 border border-red-100">
                  <p className="text-red-700 font-medium text-sm">{error}</p>
                </div>
              );
            }

            // Jika pilih "Semua Kategori", tampilkan per kategori per outlet
            if (currentOpnameType === "semua_kategori") {
              const allCategories: JenisSOOption[] = ["bahan_baku_harian", "bahan_baku_mingguan", "peralatan_bulanan", "besar_rutin", "besar_khusus"];
              const categoryLabels: Record<string, string> = {
                "bahan_baku_harian": "Bahan Baku Harian",
                "bahan_baku_mingguan": "Bahan Baku Mingguan",
                "peralatan_bulanan": "Peralatan Bulanan",
                "besar_rutin": "Besar Rutin",
                "besar_khusus": "Besar Khusus",
              };

              return selectedOutletIds.flatMap((outletId) => {
                const outletNameFromList = (() => {
                  const found = outletList.find(
                    (o: any) => String(o.id) === String(outletId)
                  );
                  return found?.name as string | undefined;
                })();

                return allCategories.map((category) => {
                  const key = `${outletId}_${category}`;
                  const data = latestSOMap[key] || null;

                  const resolvedOutletName =
                    (data && data.outlet_name) || outletNameFromList || "(Tanpa nama)";

                  return (
                    <div
                      key={key}
                      className="bg-white/90 backdrop-blur-sm rounded-2xl shadow-lg hover:shadow-xl p-5 sm:p-6 space-y-4 border border-gray-100/50 transition-all duration-300 hover:scale-[1.01]"
                    >
                      {/* Header dengan kategori badge yang colorful */}
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-gray-100">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-medium text-gray-600">Outlet:</span>
                          <span className="text-base font-bold text-gray-900">{resolvedOutletName}</span>
                          <span className={`px-3 py-1 ${CATEGORY_COLORS[category]} border rounded-full text-xs font-bold`}>
                            {categoryLabels[category]}
                          </span>
                        </div>

                        <div className="flex items-center gap-2 text-sm">
                          <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                          </svg>
                          <span className="font-semibold text-gray-700">{data ? formatDateID(data.opname_date) : "-"}</span>
                          {data && data.stock_opname_id && (
                            <button
                              onClick={() => handleSoftDelete(data.stock_opname_id, resolvedOutletName)}
                              title="Hapus Laporan SO (Masuk Recycle Bin)"
                              className="ml-2 p-1.5 text-red-500 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors border border-transparent hover:border-red-200"
                            >
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                              </svg>
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Table dengan sticky header */}
                      <div className="relative overflow-x-auto rounded-xl border-2 border-gray-100">
                        <table className="w-full text-sm">
                          <thead className="sticky top-0 bg-gradient-to-r from-gray-50 to-gray-100 border-b-2 border-gray-200 z-10">
                            <tr>
                              <th className="px-4 py-3 text-center text-xs font-bold text-gray-700 uppercase tracking-wider">No</th>
                              <th className="px-4 py-3 text-left text-xs font-bold text-gray-700 uppercase tracking-wider">Nama Barang</th>
                              <th className="px-4 py-3 text-center text-xs font-bold text-gray-700 uppercase tracking-wider">Kategori</th>
                              <th className="px-4 py-3 text-center text-xs font-bold text-gray-700 uppercase tracking-wider">Satuan</th>
                              <th className="px-4 py-3 text-center text-xs font-bold text-gray-700 uppercase tracking-wider">Qty</th>
                              <th className="px-4 py-3 text-center text-xs font-bold text-gray-700 uppercase tracking-wider">Rusak</th>
                              <th className="px-4 py-3 text-center text-xs font-bold text-gray-700 uppercase tracking-wider">Sisa Stok</th>
                              <th className="px-4 py-3 text-center text-xs font-bold text-gray-700 uppercase tracking-wider">Safety Stock</th>
                              <th className="px-4 py-3 text-center text-xs font-bold text-gray-700 uppercase tracking-wider">Status</th>
                              <th className="px-4 py-3 text-left text-xs font-bold text-gray-700 uppercase tracking-wider">Keterangan</th>
                            </tr>
                          </thead>
                          <tbody className="bg-white divide-y divide-gray-100">
                            {loading && !data ? (
                              <tr>
                                <td colSpan={9} className="px-4 py-8 text-center text-gray-500">
                                  <div className="animate-pulse">Memuat data...</div>
                                </td>
                              </tr>
                            ) : !data ? (
                              <tr>
                                <td colSpan={9} className="px-4 py-8 text-center text-gray-500">
                                  Belum ada data stock opname
                                </td>
                              </tr>
                            ) : !data.items || data.items.length === 0 ? (
                              <tr>
                                <td colSpan={9} className="px-4 py-8 text-center text-gray-500">
                                  Tidak ada item di SO terakhir
                                </td>
                              </tr>
                            ) : (
                              data.items.map((item, idx) => {
                                const limit = Number(item.safety_stock_outlet ?? 0) || 0;
                                const qty = Number(item.qty ?? 0) || 0;
                                const damaged = Number(item.damaged ?? 0);

                                // Prioritize database value for remaining_stock
                                const sisaStok = item.remaining_stock !== undefined
                                  ? Number(item.remaining_stock)
                                  : (qty - damaged);

                                const isNotSafe = sisaStok <= limit; // Warning based on AVAILABLE stock

                                return (
                                  <tr
                                    key={item.id}
                                    className={`transition-colors hover:bg-gray-50 ${isNotSafe ? "bg-red-50/80 hover:bg-red-100/80" : ""}`}
                                  >
                                    <td className="px-4 py-3 text-center text-gray-600 font-medium">{idx + 1}</td>
                                    <td className="px-4 py-3 font-semibold text-gray-900">{item.item_name || "(Tanpa nama)"}</td>
                                    <td className="px-4 py-3 text-center text-gray-600">{item.item_category || "-"}</td>
                                    <td className="px-4 py-3 text-center text-gray-600">{item.unit_name || "-"}</td>
                                    <td className="px-4 py-3 text-center font-bold text-gray-900">{qty}</td>
                                    <td className="px-4 py-3 text-center text-red-600 font-semibold">{damaged}</td>
                                    <td className="px-4 py-3 text-center font-bold text-blue-700">{sisaStok}</td>
                                    <td className="px-4 py-3 text-center text-gray-600">{limit}</td>
                                    <td className="px-4 py-3 text-center">
                                      <span className={`inline-block px-3 py-1 rounded-full text-xs font-bold ${isNotSafe ? "bg-red-100 text-red-700 border border-red-200" : "bg-green-100 text-green-700 border border-green-200"}`}>
                                        {isNotSafe ? "Tidak Aman" : "Aman"}
                                      </span>
                                    </td>
                                    <td className="px-4 py-3 text-gray-600">{item.description || "-"}</td>
                                  </tr>
                                );
                              })
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  );
                });
              });
            }

            // Jika pilih kategori spesifik (rendering sama tapi tanpa badge)
            return selectedOutletIds.map((outletId) => {
              const data = latestSOMap[outletId] || null;

              const outletNameFromList = (() => {
                const found = outletList.find(
                  (o: any) => String(o.id) === String(outletId)
                );
                return found?.name as string | undefined;
              })();

              const resolvedOutletName =
                (data && data.outlet_name) || outletNameFromList || "(Tanpa nama)";

              return (
                <div
                  key={outletId}
                  className="bg-white/90 backdrop-blur-sm rounded-2xl shadow-lg hover:shadow-xl p-5 sm:p-6 space-y-4 border border-gray-100/50 transition-all duration-300 hover:scale-[1.01]"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-gray-100">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-gray-600">Outlet:</span>
                      <span className="text-base font-bold text-gray-900">{resolvedOutletName}</span>
                    </div>

                    <div className="flex items-center gap-2 text-sm">
                      <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                      </svg>
                      <span className="font-semibold text-gray-700">{data ? formatDateID(data.opname_date) : "-"}</span>
                      {data && data.stock_opname_id && (
                        <button
                          onClick={() => handleSoftDelete(data.stock_opname_id, resolvedOutletName)}
                          title="Hapus Laporan SO (Masuk Recycle Bin)"
                          className="ml-2 p-1.5 text-red-500 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors border border-transparent hover:border-red-200"
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                          </svg>
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="relative overflow-x-auto rounded-xl border-2 border-gray-100">
                    <table className="w-full text-sm">
                      <thead className="sticky top-0 bg-gradient-to-r from-gray-50 to-gray-100 border-b-2 border-gray-200">
                        <tr>
                          <th className="px-4 py-3 text-center text-xs font-bold text-gray-700 uppercase tracking-wider">No</th>
                          <th className="px-4 py-3 text-left text-xs font-bold text-gray-700 uppercase tracking-wider">Nama Barang</th>
                          <th className="px-4 py-3 text-center text-xs font-bold text-gray-700 uppercase tracking-wider">Kategori</th>
                          <th className="px-4 py-3 text-center text-xs font-bold text-gray-700 uppercase tracking-wider">Satuan</th>
                          <th className="px-4 py-3 text-center text-xs font-bold text-gray-700 uppercase tracking-wider">Qty</th>
                          <th className="px-4 py-3 text-center text-xs font-bold text-gray-700 uppercase tracking-wider">Rusak</th>
                          <th className="px-4 py-3 text-center text-xs font-bold text-gray-700 uppercase tracking-wider">Sisa Stok</th>
                          <th className="px-4 py-3 text-center text-xs font-bold text-gray-700 uppercase tracking-wider">Safety Stock</th>
                          <th className="px-4 py-3 text-center text-xs font-bold text-gray-700 uppercase tracking-wider">Status</th>
                          <th className="px-4 py-3 text-left text-xs font-bold text-gray-700 uppercase tracking-wider">Keterangan</th>
                        </tr>
                      </thead>
                      <tbody className="bg-white divide-y divide-gray-100">
                        {loading && !data ? (
                          <tr>
                            <td colSpan={9} className="px-4 py-8 text-center text-gray-500">
                              <div className="animate-pulse">Memuat data...</div>
                            </td>
                          </tr>
                        ) : !data ? (
                          <tr>
                            <td colSpan={9} className="px-4 py-8 text-center text-gray-500">
                              Belum ada data stock opname
                            </td>
                          </tr>
                        ) : !data.items || data.items.length === 0 ? (
                          <tr>
                            <td colSpan={9} className="px-4 py-8 text-center text-gray-500">
                              Tidak ada item di SO terakhir
                            </td>
                          </tr>
                        ) : (
                          data.items.map((item, idx) => {
                            const limit = Number(item.safety_stock_outlet ?? 0) || 0;
                            const qty = Number(item.qty ?? 0) || 0;
                            const damaged = Number(item.damaged ?? 0);

                            // Prioritize database value for remaining_stock
                            const sisaStok = item.remaining_stock !== undefined
                              ? Number(item.remaining_stock)
                              : (qty - damaged);

                            const isNotSafe = sisaStok <= limit; // Warning based on AVAILABLE stock

                            return (
                              <tr
                                key={item.id}
                                className={`transition-colors hover:bg-gray-50 ${isNotSafe ? "bg-red-50/80 hover:bg-red-100/80" : ""}`}
                              >
                                <td className="px-4 py-3 text-center text-gray-600 font-medium">{idx + 1}</td>
                                <td className="px-4 py-3 font-semibold text-gray-900">{item.item_name || "(Tanpa nama)"}</td>
                                <td className="px-4 py-3 text-center text-gray-600">{item.item_category || "-"}</td>
                                <td className="px-4 py-3 text-center text-gray-600">{item.unit_name || "-"}</td>
                                <td className="px-4 py-3 text-center font-bold text-gray-900">{qty}</td>
                                <td className="px-4 py-3 text-center text-red-600 font-semibold">{damaged}</td>
                                <td className="px-4 py-3 text-center font-bold text-blue-700">{sisaStok}</td>
                                <td className="px-4 py-3 text-center text-gray-600">{limit}</td>
                                <td className="px-4 py-3 text-center">
                                  <span className={`inline-block px-3 py-1 rounded-full text-xs font-bold ${isNotSafe ? "bg-red-100 text-red-700 border border-red-200" : "bg-green-100 text-green-700 border border-green-200"}`}>
                                    {isNotSafe ? "Tidak Aman" : "Aman"}
                                  </span>
                                </td>
                                <td className="px-4 py-3 text-gray-600">{item.description || "-"}</td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            });
          })()}
        </div>
      </div>
    </div>
  );
}
