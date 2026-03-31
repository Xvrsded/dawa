"use client";

import React, { useState, useEffect, useCallback, useMemo, memo } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  ResponsiveContainer,
  Cell,
} from "recharts";
import { Listbox, ListboxButton, ListboxOptions, ListboxOption } from "@headlessui/react";
import { ChevronDown } from 'lucide-react';
import * as XLSX from "xlsx";
import { saveAs } from "file-saver";

const exportOptions = [
  { value: 'current_view', label: 'Tampilan Saat Ini' },
  { value: 'all_sku', label: 'Semua SKU' },
  { value: 'critical_only', label: 'SKU Kritis Saja' },
]


// --- TYPE DEFINITIONS ---
interface SummaryData {
  totalKebutuhanMingguan: number;
  totalRekomendasiKirim: number;
  itemDefisit: number;
  outletTerpengaruh: number;
  perubahanVsMingguLalu: number;
}

interface DetailItem {
  id: string;
  bahanBaku: string;
  penggunaanMingguan: number;
  stokGudang: number;
  rekomendasiKirim: number;
  unitBasic?: string | null;
  baseCost?: number;
  categoryName?: string;
}

interface ForecastData {
  current: { summary: SummaryData; details: DetailItem[]; dateRange: { startDate: string; endDate: string } };
  last: { summary: SummaryData; details: DetailItem[]; dateRange: { startDate: string; endDate: string } };
}

type SortField = 'bahanBaku' | 'rekomendasiKirim' | null;
type SortDir = 'asc' | 'desc';

// --- SORT HEADER BUTTON ---
const SortButton = ({ label, subLabel, field, sortField, sortDir, onSort, align = 'left' }: {
  label: string;
  subLabel?: React.ReactNode;
  field: SortField;
  sortField: SortField;
  sortDir: SortDir;
  onSort: (f: SortField) => void;
  align?: 'left' | 'center';
}) => {
  const active = sortField === field;
  return (
    <th
      className={`sticky top-[112px] lg:top-[324px] z-30 bg-gray-50 px-4 py-3 text-${align} text-xs font-medium text-gray-500 uppercase tracking-wider cursor-pointer select-none group shadow-[0_1px_0_0_rgba(0,0,0,0.05)]`}
      onClick={() => onSort(field)}
    >
      <span className="inline-flex items-center gap-1">
        {label}
        <span className={`text-[11px] transition-colors ${active ? 'text-emerald-600 font-bold' : 'text-gray-300 group-hover:text-gray-400'
          }`}>
          {active ? (sortDir === 'asc' ? '↑' : '↓') : '⇅'}
        </span>
      </span>
      {subLabel}
    </th>
  );
};

// --- HEAVY TABLE COMPONENT (MEMOIZED) ---
const ForecastDetailsTable = memo(function ForecastDetailsTable({
  loading,
  items,
  customStartDate,
  customEndDate,
  sortField,
  sortDir,
  onSort,
  visibleColumns,
}: {
  loading: boolean;
  items: DetailItem[];
  customStartDate?: string;
  customEndDate?: string;
  sortField: SortField;
  sortDir: SortDir;
  onSort: (f: SortField) => void;
  visibleColumns: string[];
}) {
  const isCustomDate = !!(customStartDate && customEndDate);

  const formatShortDate = (dateStr: string) => {
    const d = new Date(`${dateStr}T00:00:00+07:00`);
    return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
  };

  const dateRangeLabel = isCustomDate
    ? `${formatShortDate(customStartDate!)} – ${formatShortDate(customEndDate!)}`
    : null;

  return (
    <div className="overflow-visible relative">
      <table className="min-w-full divide-y divide-gray-200 border-separate border-spacing-0">
        <thead className="bg-gray-50">
          <tr>
            <th className="sticky top-[112px] lg:top-[324px] z-30 bg-gray-50 px-4 py-3 text-left text-[10px] font-bold text-gray-400 uppercase tracking-wider shadow-[0_1px_0_0_rgba(0,0,0,0.05)] w-12">No</th>
            <SortButton
              label="Bahan Baku / Peralatan"
              field="bahanBaku"
              sortField={sortField}
              sortDir={sortDir}
              onSort={onSort}
              align="left"
            />
            <th className="sticky top-[112px] lg:top-[324px] z-30 bg-gray-50 px-4 py-3 text-center text-[10px] font-bold text-gray-500 uppercase tracking-wider shadow-[0_1px_0_0_rgba(0,0,0,0.05)]">
              Total Penjualan WH
              {isCustomDate && dateRangeLabel && (
                <span className="block text-[9px] text-emerald-600 mt-0.5">({dateRangeLabel})</span>
              )}
              {!isCustomDate && <span className="block text-[9px] text-blue-600 mt-0.5">(Mingguan)</span>}
            </th>
            {visibleColumns.includes('Harga Satuan') && (
              <th className="sticky top-[112px] lg:top-[324px] z-30 bg-gray-50 px-4 py-3 text-center text-[10px] font-bold text-gray-500 uppercase tracking-wider shadow-[0_1px_0_0_rgba(0,0,0,0.05)]">
                Harga Beli Satuan<br/>BB/Peralatan
              </th>
            )}
            {visibleColumns.includes('Jumlah') && (
              <th className="sticky top-[112px] lg:top-[324px] z-30 bg-gray-50 px-4 py-3 text-center text-[10px] font-bold text-gray-500 uppercase tracking-wider shadow-[0_1px_0_0_rgba(0,0,0,0.05)]">
                Jumlah<br/>
                <span className="text-[8px] text-gray-400 font-normal normal-case">(Total Penjualan WH * Harga Satuan)</span>
              </th>
            )}
            <th className="sticky top-[112px] lg:top-[324px] z-30 bg-gray-50 px-4 py-3 text-center text-[10px] font-bold text-gray-500 uppercase tracking-wider shadow-[0_1px_0_0_rgba(0,0,0,0.05)]">Sisa Stok WH Inventory</th>
            <SortButton
              label="Rekomendasi Belanja"
              field="rekomendasiKirim"
              sortField={sortField}
              sortDir={sortDir}
              onSort={onSort}
              align="center"
            />
            {visibleColumns.includes('Rekomendasi Jumlah') && (
              <th className="sticky top-[112px] lg:top-[324px] z-30 bg-gray-50 px-4 py-3 text-right text-[10px] font-bold text-gray-500 uppercase tracking-wider shadow-[0_1px_0_0_rgba(0,0,0,0.05)]">
                Rekomendasi Jumlah<br/>
                <span className="text-[8px] text-gray-400 font-normal normal-case">(Rek. Belanja * Harga Satuan)</span>
              </th>
            )}
          </tr>
        </thead>
        <tbody className="bg-white divide-y divide-gray-200">
          {loading ? (
            Array.from({ length: 10 }).map((_, i) => (
              <tr key={i}>
                <td colSpan={5 + visibleColumns.length} className="px-4 py-4">
                  <div className="h-4 bg-gray-200 rounded animate-pulse" />
                </td>
              </tr>
            ))
          ) : (
            items.map((item, idx) => {
              const formatRp = (val: number) => new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(val || 0);
              const isPeralatan = item.categoryName?.toLowerCase().includes('peralatan');
              const baseC = item.baseCost || 0;
              const jumlahRp = item.penggunaanMingguan * baseC;
              const rekRp = item.rekomendasiKirim * baseC;
              
              return (
              <tr key={item.id} className="hover:bg-gray-50">
                <td className="px-4 py-4 whitespace-nowrap text-xs text-gray-500">{idx + 1}</td>
                <td className="px-4 py-4 text-xs font-medium text-gray-800">
                  <div className="flex flex-col">
                    <span>{item.bahanBaku}</span>
                    <span className="text-[9px] text-gray-400 font-normal mt-0.5">{item.categoryName || (isPeralatan ? 'Peralatan' : 'Bahan Baku')}</span>
                  </div>
                </td>
                <td className="px-4 py-4 whitespace-nowrap text-xs text-center text-gray-600">
                  {item.penggunaanMingguan.toLocaleString('id-ID')}
                  {item.unitBasic && (
                    <span className="ml-1 text-gray-500">{item.unitBasic}</span>
                  )}
                </td>
                {visibleColumns.includes('Harga Satuan') && (
                  <td className="px-4 py-4 whitespace-nowrap text-xs text-center text-gray-600">
                    {formatRp(baseC)}
                  </td>
                )}
                {visibleColumns.includes('Jumlah') && (
                  <td className="px-4 py-4 whitespace-nowrap text-xs text-center font-bold text-gray-700">
                    {formatRp(jumlahRp)}
                  </td>
                )}
                <td className="px-4 py-4 whitespace-nowrap text-xs text-center text-gray-600 border-l border-gray-100">
                  {item.stokGudang.toLocaleString('id-ID')}
                  {item.unitBasic && (
                    <span className="ml-1 text-gray-500">{item.unitBasic}</span>
                  )}
                </td>
                <td className={`px-4 py-4 whitespace-nowrap text-xs text-center font-bold border-l border-gray-100 ${item.rekomendasiKirim > 0 ? 'text-blue-600' : 'text-gray-500'}`}>
                  {item.rekomendasiKirim.toLocaleString('id-ID')}
                  {item.unitBasic && (
                    <span className={`ml-1 font-normal ${item.rekomendasiKirim > 0 ? 'text-blue-400' : 'text-gray-400'}`}>{item.unitBasic}</span>
                  )}
                </td>
                {visibleColumns.includes('Rekomendasi Jumlah') && (
                  <td className="px-4 py-4 whitespace-nowrap text-xs text-right font-bold text-gray-700">
                    {formatRp(rekRp)}
                  </td>
                )}
              </tr>
            )})
          )}
        </tbody>
      </table>
    </div>
  );
});

// --- UI COMPONENTS ---
const SummaryCard = ({ title, value, unit = "", subLabel }: { title: string; value: string | number; unit?: string; subLabel?: React.ReactNode; }) => (
  <div className="bg-white p-4 rounded-lg shadow-sm border border-gray-200">
    <div className="flex flex-col">
      <h3 className="text-sm font-medium text-gray-500 truncate">{title}</h3>
      {subLabel && <span className="text-[10px] text-emerald-600 mt-0.5">{subLabel}</span>}
    </div>
    <p className="text-2xl font-semibold text-gray-900 mt-1">
      {value} <span className="text-base font-normal text-gray-600">{unit}</span>
    </p>
  </div>
);

// --- MAIN PAGE COMPONENT ---
export default function ForecastingWarehousePage() {
  const [data, setData] = useState<ForecastData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [view, setView] = useState<'current' | 'last'>('current');
  const [searchTerm, setSearchTerm] = useState("");
  const [filterType, setFilterType] = useState('Semua');
  const [visibleColumns, setVisibleColumns] = useState<string[]>([]);
  const [exportMode, setExportMode] = useState<'current_view' | 'all_sku' | 'critical_only'>('current_view');
  const [multiplier, setMultiplier] = useState(1.2);
  const [customStartDate, setCustomStartDate] = useState("");
  const [customEndDate, setCustomEndDate] = useState("");
  const [sortField, setSortField] = useState<SortField>('rekomendasiKirim');
  const [sortDir, setSortDir] = useState<SortDir>('desc');

  const handleSort = useCallback((field: SortField) => {
    if (sortField === field) {
      // Same column → toggle direction
      setSortDir(d => d === 'asc' ? 'desc' : 'asc');
    } else {
      // New column → set field, reset direction to desc
      setSortField(field);
      setSortDir('desc');
    }
  }, [sortField]);
  const formatRupiah = (value: number) =>
    new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(value);

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const params = new URLSearchParams();
      params.set('multiplier', String(multiplier));
      if (customStartDate && customEndDate) {
        params.set('startDate', customStartDate);
        params.set('endDate', customEndDate);
      }
      const res = await fetch(`/api/warehouse/forecasting-warehouse?${params.toString()}`);
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.message || "Gagal mengambil data forecast");
      }
      setData(json.data);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [multiplier, customStartDate, customEndDate]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const displayedData = data ? data[view] : null;

  const filteredDetails = useMemo(() => {
    if (!displayedData) return [] as DetailItem[];

    const base = displayedData.details.slice();

    // Always apply text search first
    let rows = base.filter((item) => {
      const term = searchTerm.trim().toLowerCase();
      if (term) {
        const haystack = `${item.bahanBaku}`.toLowerCase();
        if (!haystack.includes(term)) return false;
      }

      if (filterType !== 'Semua') {
        const isOptPeralatan = item.categoryName?.toLowerCase().includes('peralatan');
        if (filterType === 'Peralatan' && !isOptPeralatan) return false;
        if (filterType === 'Bahan Baku' && isOptPeralatan) return false;
      }

      return true;
    });

    // Then apply exportMode as an additional filter so dropdown also works as table filter
    if (exportMode === 'critical_only') {
      rows = rows.filter((item) => item.rekomendasiKirim > 0);
    }
    // 'current_view' and 'all_sku' do not add extra filter here;
    // 'all_sku' behavior is handled explicitly in export so table still respects search.

    // Apply sort
    if (sortField === 'bahanBaku') {
      rows.sort((a, b) =>
        sortDir === 'asc'
          ? a.bahanBaku.localeCompare(b.bahanBaku, 'id')
          : b.bahanBaku.localeCompare(a.bahanBaku, 'id')
      );
    } else {
      // default: rekomendasiKirim
      rows.sort((a, b) =>
        sortDir === 'asc'
          ? a.rekomendasiKirim - b.rekomendasiKirim
          : b.rekomendasiKirim - a.rekomendasiKirim
      );
    }

    return rows;
  }, [displayedData, searchTerm, exportMode, sortField, sortDir, filterType]);

  const resetFilters = () => {
    setSearchTerm("");
    setCustomStartDate("");
    setCustomEndDate("");
    setView("current");
    setFilterType("Semua");
  };

  const handleExportXlsx = () => {
    if (!data) return;

    const now = new Date();
    const pad = (n: number) => n.toString().padStart(2, "0");
    const datePart = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
    const viewLabel = view === "current" ? "minggu-ini" : "minggu-lalu";

    // Tentukan sumber data berdasarkan mode export
    let sourceRows: DetailItem[] = [];
    const currentBlock = data[view];

    if (exportMode === 'current_view' || exportMode === 'critical_only') {
      // Export tampilan saat ini (mengikuti filter & search aktif, termasuk filter kritis jika dipilih)
      if (!filteredDetails.length) return;
      sourceRows = filteredDetails;
    } else if (exportMode === 'all_sku') {
      // Export semua SKU di blok minggu ini / minggu lalu (tanpa filter search / kritis)
      sourceRows = currentBlock?.details || [];
      if (!sourceRows.length) return;
    }

    const rows = sourceRows.map((item, idx) => {
      const isPeralatan = item.categoryName?.toLowerCase().includes('peralatan');
      const baseC = item.baseCost || 0;
      const jumlahRp = item.penggunaanMingguan * baseC;
      const rekRp = item.rekomendasiKirim * baseC;
      const row: any = {
        "No": idx + 1,
        "Bahan Baku / Peralatan": item.bahanBaku,
        "Kategori": item.categoryName || (isPeralatan ? 'Peralatan' : 'Bahan Baku'),
        "Total Penjualan WH": item.penggunaanMingguan,
      };
      if (visibleColumns.includes('Harga Satuan')) row["Harga Beli Satuan"] = baseC;
      if (visibleColumns.includes('Jumlah')) row["Jumlah"] = jumlahRp;
      row["Sisa Stok WH Inventory"] = item.stokGudang;
      row["Rekomendasi Belanja"] = item.rekomendasiKirim;
      if (visibleColumns.includes('Rekomendasi Jumlah')) row["Rekomendasi Jumlah"] = rekRp;
      return row;
    });

    const worksheet = XLSX.utils.json_to_sheet(rows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Forecast");

    const wbout = XLSX.write(workbook, { bookType: "xlsx", type: "array" });
    const blob = new Blob([wbout], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });

    let modeLabel = 'tampilan-saat-ini';
    if (exportMode === 'all_sku') modeLabel = 'semua-sku';
    else if (exportMode === 'critical_only') modeLabel = 'sku-kritis';

    saveAs(blob, `forecast-warehouse-${viewLabel}-${modeLabel}-${datePart}.xlsx`);
  };

  return (
    <div className="min-h-screen bg-gray-50 p-4 sm:p-6">
      <div className="max-w-full mx-auto space-y-6">
        <div className="sticky top-[48px] sm:top-[64px] z-50 bg-gray-50 pt-2 pb-3 -mx-4 px-4">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-col gap-0.5 mt-1 relative top-1">
              <h1 className="text-xl font-semibold text-gray-900 truncate">Forecast Warehouse</h1>
            </div>
            <div className="flex-shrink-0 flex items-center gap-2">
              {!customStartDate && !customEndDate && (
                <div className="flex items-center border border-gray-300 rounded-lg p-0.5 bg-gray-100 max-[450px]:hidden">
                  <button onClick={() => setView('current')} className={`px-3 py-1 text-sm sm:px-3 sm:text-sm font-semibold rounded-md transition-colors ${view === 'current' ? 'bg-white shadow-sm text-gray-800' : 'text-gray-500 hover:bg-gray-200'}`}>
                    <span className="sm:hidden">Ini</span>
                    <span className="hidden sm:inline truncate">Minggu Ini</span>
                  </button>
                  <button onClick={() => setView('last')} className={`px-3 py-1 text-sm sm:px-3 sm:text-sm font-semibold rounded-md transition-colors ${view === 'last' ? 'bg-white shadow-sm text-gray-800' : 'text-gray-500 hover:bg-gray-200'}`}>
                    <span className="sm:hidden">Lalu</span>
                    <span className="hidden sm:inline truncate">Minggu Lalu</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="lg:sticky lg:top-[125px] z-40 bg-gray-50 pb-4 -mx-4 px-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {loading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="bg-white p-4 rounded-lg shadow-sm border border-gray-200 animate-pulse"><div className="h-4 bg-gray-200 rounded w-3/4 mb-2"></div><div className="h-8 bg-gray-200 rounded w-1/2"></div></div>
              ))
            ) : error ? (
              <div className="col-span-full bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded"><strong className="font-bold">Error:</strong><span className="ml-2">{error}</span></div>
            ) : displayedData && (
              <>
                {/* Shared date range label for summary cards */}
                {(() => {
                  const isCustom = !!(customStartDate && customEndDate);
                  const fmt = (dateStr: string) => new Date(`${dateStr}T00:00:00+07:00`)
                    .toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
                  const dateRangeLabel = isCustom
                    ? `(${fmt(customStartDate)} \u2013 ${fmt(customEndDate)})`
                    : null;

                  const totalRp = displayedData.summary.totalRekomendasiKirim;
                  const originalItemsNeedBuying = displayedData.details.filter(d => d.rekomendasiKirim > 0).length;
                  const hasMissingPrice = totalRp === 0 && originalItemsNeedBuying > 0;

                  return (
                    <>
                      {/* Total Kebutuhan */}
                      <SummaryCard
                        title="Total Kebutuhan"
                        value={formatRupiah(displayedData.summary.totalKebutuhanMingguan)}
                        subLabel={dateRangeLabel ?? '(Mingguan)'}
                      />

                      {/* Total Rekomendasi Belanja — with warning if Rp 0 but items exist */}
                      <div className={`bg-white p-4 rounded-lg shadow-sm border ${hasMissingPrice ? 'border-amber-300' : 'border-gray-200'}`}>
                        <div className="flex flex-col">
                          <h3 className="text-sm font-medium text-gray-500 truncate">Total Rekomendasi Belanja</h3>
                        </div>
                        <p className={`text-2xl font-semibold mt-1 ${hasMissingPrice ? 'text-amber-500' : 'text-gray-900'}`}>
                          {formatRupiah(totalRp)}
                        </p>
                        {hasMissingPrice && (
                          <div className="mt-2 flex items-start gap-1.5">
                            <span className="text-amber-500 text-sm mt-0.5 flex-shrink-0">⚠️</span>
                            <p className="text-[11px] text-amber-700 leading-snug">
                              <span className="font-semibold">{originalItemsNeedBuying} item</span> perlu dibeli tapi harga beli belum diatur di sistem gudang.
                              Isi <span className="font-semibold">Harga Beli (base_cost)</span> agar estimasi muncul.
                            </p>
                          </div>
                        )}
                      </div>
                    </>
                  );
                })()}
                {/* Right Align container for Atur Tanggal & Multiplier */}
                <div className="flex flex-col sm:flex-row gap-4 items-stretch lg:items-end lg:col-span-3 lg:justify-end shrink-0">
                  <div className="flex flex-col items-start gap-1 bg-white p-3 rounded-lg border border-emerald-200 shadow-sm w-full lg:w-fit h-full">
                    <span className="text-[10px] sm:text-xs font-semibold text-emerald-700 px-1 uppercase tracking-wider">
                      Atur Tanggal Penjualan Sendiri:
                    </span>
                    <div className="flex w-full items-center gap-2">
                      <div className="flex flex-1 lg:flex-initial flex-col">
                        <span className="text-[9px] text-gray-400 ml-1">Mulai Tanggal</span>
                        <input
                          type="date"
                          value={customStartDate}
                          onChange={e => { setCustomStartDate(e.target.value); setView('current'); }}
                          className="px-2 py-1.5 border border-gray-300 rounded-md text-xs sm:text-sm text-gray-800 focus:outline-none focus:ring-1 focus:ring-emerald-500 bg-gray-50 hover:bg-white transition-colors w-full"
                        />
                      </div>
                      <span className="text-gray-400 text-sm mt-4">-</span>
                      <div className="flex flex-1 lg:flex-initial flex-col">
                        <span className="text-[9px] text-gray-400 ml-1">Sampai Tanggal</span>
                        <input
                          type="date"
                          value={customEndDate}
                          onChange={e => { setCustomEndDate(e.target.value); setView('current'); }}
                          className="px-2 py-1.5 border border-gray-300 rounded-md text-xs sm:text-sm text-gray-800 focus:outline-none focus:ring-1 focus:ring-emerald-500 bg-gray-50 hover:bg-white transition-colors w-full"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-3 flex flex-col justify-center gap-2 shadow-sm min-w-[200px] h-full w-full lg:w-[220px]">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] sm:text-xs font-semibold text-emerald-800 uppercase tracking-wider">
                        Multiplier Factor
                      </span>
                      <span className="text-sm font-bold text-emerald-700">
                        {multiplier.toFixed(1)}x
                      </span>
                    </div>
                    <input
                      type="range"
                      min={1}
                      max={3}
                      step={0.1}
                      value={multiplier}
                      onChange={(e) => setMultiplier(parseFloat(e.target.value))}
                      className="w-full h-1.5 bg-emerald-200 rounded-lg appearance-none cursor-pointer accent-emerald-600 my-1"
                    />
                    <div className="flex justify-between text-[9px] text-emerald-700 font-medium">
                      <span>Konservatif (1.0x)</span>
                      <span>Agresif (3.0x)</span>
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Main Content: Table and Multiplier */}
        <div className="w-full">
          <div className="bg-white p-4 rounded-lg shadow-sm border border-gray-200 overflow-visible">
            <div className="lg:sticky lg:top-[260px] z-40 bg-white flex flex-col gap-3 sm:flex-row sm:items-center md:gap-4 lg:justify-between pt-1 pb-4 -mt-4 -mx-4 px-4 border-b border-gray-100 rounded-t-lg">
              <div className="flex-1 flex flex-wrap items-center gap-2 sm:gap-3">
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Cari SKU / Bahan Baku..."
                  className="w-full sm:flex-1 min-w-0 sm:max-w-[260px] px-3 py-2 border border-gray-300 rounded-md text-xs sm:text-sm text-gray-800 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                />
              </div>
              <div className="flex w-full md:w-auto flex-col md:flex-row items-stretch md:items-center gap-2 shrink-0 justify-start sm:justify-end text-[10px] sm:text-xs">
                {/* Filter Dropdown */}
                <Listbox value={filterType} onChange={setFilterType}>
                  <div className="relative w-full md:w-auto">
                    <ListboxButton className="w-full md:min-w-[140px] flex items-center justify-between gap-2 min-w-0 h-8 rounded-lg border border-gray-200 bg-white px-3 text-sm shadow-sm hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-emerald-500/40">
                      <span className="text-gray-500 text-xs truncate">Tipe:</span>
                      <span className="font-medium text-gray-800 truncate">{filterType}</span>
                      <ChevronDown className="h-4 w-4 text-gray-400" />
                    </ListboxButton>
                    <ListboxOptions className="absolute right-0 z-10 mt-2 w-48 rounded-xl bg-white shadow-lg focus:outline-none focus:ring-0 max-h-60 overflow-auto border border-gray-100">
                      {['Semua', 'Bahan Baku', 'Peralatan'].map(opt => (
                        <ListboxOption key={opt} value={opt} className={({ active, selected }) => `cursor-pointer px-3 py-2 text-sm ${active ? 'bg-emerald-50' : ''} ${selected ? 'bg-emerald-100 text-emerald-700 font-medium' : ''}`}>
                          {opt}
                        </ListboxOption>
                      ))}
                    </ListboxOptions>
                  </div>
                </Listbox>
                {/* Kolom Dropdown */}
                <Listbox value={visibleColumns} onChange={setVisibleColumns} multiple>
                  <div className="relative w-full md:w-auto">
                    <ListboxButton className="w-full md:min-w-[140px] flex items-center justify-between gap-2 min-w-0 h-8 rounded-lg border border-gray-200 bg-white px-3 text-sm shadow-sm hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-emerald-500/40">
                      <span className="text-gray-500 text-xs truncate">Kolom:</span>
                      <span className="font-medium text-gray-800 truncate">
                         {visibleColumns.length === 3 ? 'Semua' : visibleColumns.length === 0 ? 'Default' : `${visibleColumns.length} dipilih`}
                      </span>
                      <ChevronDown className="h-4 w-4 text-gray-400" />
                    </ListboxButton>
                    <ListboxOptions className="absolute right-0 z-10 mt-2 w-52 rounded-xl bg-white shadow-lg focus:outline-none focus:ring-0 overflow-hidden border border-gray-100">
                      <div className="max-h-60 overflow-y-auto w-full p-1 space-y-0.5">
                        {['Harga Satuan', 'Jumlah', 'Rekomendasi Jumlah'].map(opt => {
                          const isSelected = visibleColumns.includes(opt);
                          return (
                            <ListboxOption key={opt} value={opt} className={({ active }) => `cursor-pointer rounded-md px-3 py-2 text-xs flex items-center justify-between transition-colors ${active ? 'bg-emerald-50' : 'bg-white'}`}>
                               <span className={isSelected ? 'font-medium text-gray-900' : 'text-gray-600'}>{opt}</span>
                               <div className={`w-4 h-4 rounded border flex items-center justify-center flex-shrink-0 ${isSelected ? 'bg-emerald-500 border-emerald-500 text-white' : 'border-gray-300'}`}>
                                  {isSelected && <svg viewBox="0 0 14 14" fill="none" className="w-[10px] h-[10px]"><path d="M3 8L6 11L11 3.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>}
                               </div>
                            </ListboxOption>
                          );
                        })}
                      </div>
                    </ListboxOptions>
                  </div>
                </Listbox>
                <Listbox value={exportMode} onChange={setExportMode}>
                  <div className="relative w-full md:w-auto">
                    <ListboxButton
                      className="
                          w-full md:min-w-[160px]
                          flex items-center gap-2
                          min-w-0 h-8
                          rounded-lg
                          border border-gray-200
                          bg-white
                          px-3
                          text-sm
                          shadow-sm
                          hover:bg-gray-50
                          focus:outline-none focus:ring-2 focus:ring-emerald-500/40
                        "
                    >
                      <span className="text-gray-500 text-xs">Export</span>
                      <span className="font-medium text-gray-800 truncate max-w-[120px] sm:max-w-none">
                        {exportOptions.find(o => o.value === exportMode)?.label}
                      </span>
                      <ChevronDown className="ml-auto h-4 w-4 text-gray-400" />
                    </ListboxButton>

                    <ListboxOptions
                      className="
                          absolute right-0 z-10 mt-2 w-56
                          rounded-xl
                          bg-white shadow-lg
                          focus:outline-none
                          focus:ring-0
                        "
                    >
                      {exportOptions.map(option => (
                        <ListboxOption
                          key={option.value}
                          value={option.value}
                          className={({ active, selected }) =>
                            `cursor-pointer px-3 py-2 text-sm
                              data-[focus]:bg-emerald-50
                              ${active ? 'bg-emerald-50' : ''}
                              ${selected ? 'bg-emerald-100 text-emerald-700 font-medium' : ''}`
                          }
                        >
                          {option.label}
                        </ListboxOption>
                      ))}
                    </ListboxOptions>
                  </div>
                </Listbox>
                <button
                  type="button"
                  onClick={handleExportXlsx}
                  className="flex-shrink min-w-0 px-2 py-1 text-[10px] sm:px-3 sm:py-1.5 sm:text-xs rounded-md border border-emerald-500 text-emerald-700 bg-white hover:bg-emerald-50 font-medium"
                >
                  Export
                </button>
                <button
                  type="button"
                  onClick={resetFilters}
                  className="flex-shrink min-w-0 px-2 py-1 text-[10px] sm:px-3 sm:py-1.5 sm:text-xs rounded-md border border-emerald-500 text-emerald-700 bg-white hover:bg-emerald-50 font-medium"
                >
                  Reset
                </button>
              </div>
            </div>

            <ForecastDetailsTable
              loading={loading}
              items={filteredDetails}
              customStartDate={customStartDate}
              customEndDate={customEndDate}
              sortField={sortField}
              sortDir={sortDir}
              onSort={handleSort}
              visibleColumns={visibleColumns}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

