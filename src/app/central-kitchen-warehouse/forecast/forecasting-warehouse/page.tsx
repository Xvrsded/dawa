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
import { Listbox, ListboxButton, ListboxOptions, ListboxOption, } from "@headlessui/react";
import { ChevronDown } from 'lucide-react';
import * as XLSX from "xlsx";
import { saveAs } from "file-saver";

const quickFilterOptions = [
  { value: null, label: 'Semua' },
  { value: 'paling_kritis', label: 'Paling Kritis' },
  { value: 'high_impact', label: 'High Impact' },
  { value: 'perlu_dipantau', label: 'Perlu Dipantau' },
]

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
  sisaStokOpname: number;
  rekomendasiKirim: number;
  stokGudang: number;
  coverage: number;
  outletImpact: string;
  unitCode?: string | null;
  unitBasic?: string | null;
  status: 'aman' | 'risky' | 'defisit';
}

interface ForecastData {
  current: { summary: SummaryData; details: DetailItem[] };
  last: { summary: SummaryData; details: DetailItem[] };
}

// --- HEAVY TABLE COMPONENT (MEMOIZED) ---
const ForecastDetailsTable = memo(function ForecastDetailsTable({
  loading,
  items,
  onOpenImpactModal,
}: {
  loading: boolean;
  items: DetailItem[];
  onOpenImpactModal: (bahanBaku: string, outlets: string[]) => void;
}) {

  return (
    <div className="overflow-x-auto">
      <table className="min-w-full divide-y divide-gray-200">
        <thead className="bg-gray-50">
          <tr>
            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">No</th>
            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Bahan Baku</th>
            <th className="px-4 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">Penggunaan Mingguan</th>
            <th className="px-4 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">Sisa Stok Opname</th>
            <th className="px-4 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">Rekomendasi Kirim</th>
            <th className="px-4 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">Stok Gudang</th>
            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
              <span className="inline-flex items-center">Coverage</span>
              <InfoTooltip>
                {`🔴 < 1.0 → stok tidak cukup\n\n🟡 1.0 – 1.2 → stok pas-pasan\n\n🟢 > 1.2 → stok aman\n\nCoverage = (Stok Gudang − Total Rekomendasi Kirim) ÷ Total Penggunaan Mingguan`}
              </InfoTooltip>
            </th>
            <th className="px-4 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
              <span className="inline-flex items-center">Outlet Impact</span>
              <InfoTooltip>
                {`Jumlah outlet yang membutuhkan kiriman untuk bahan baku ini pada minggu ini.\n\nOutlet Impact: Jumlah outlet dengan rekomendasi kirim > 0`}
              </InfoTooltip>
            </th>
            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
              <span className="inline-flex items-center">Status</span>
              <InfoTooltip>
                {`🔴 Defisit
Stok gudang tidak mencukupi untuk memenuhi rekomendasi kirim minggu ini.
Sebagian outlet berisiko tidak terpenuhi.

🟡 Risky
Stok gudang masih cukup, tapi sangat tipis.
Perlu pemantauan karena sedikit lonjakan bisa menyebabkan defisit.

🟢 Aman
Stok gudang mencukupi untuk seluruh rekomendasi kirim.
Tidak ada risiko kekurangan saat ini.

Jika Coverage ≤ 0      → Defisit
Jika 0 < Coverage < 1  → Risky
Jika Coverage ≥ 1      → Aman`}
              </InfoTooltip>
            </th>
          </tr>
        </thead>
        <tbody className="bg-white divide-y divide-gray-200">
          {loading ? (
            Array.from({ length: 10 }).map((_, i) => (
              <tr key={i}>
                <td colSpan={9} className="px-4 py-4">
                  <div className="h-4 bg-gray-200 rounded animate-pulse" />
                </td>
              </tr>
            ))
          ) : (
            items.map((item, idx) => {
              const outlets = item.outletImpact
                ? item.outletImpact.split(',').map(o => o.trim()).filter(Boolean)
                : [];
              return (
                <tr key={item.id} className="hover:bg-gray-50">
                  <td className="px-4 py-4 whitespace-nowrap text-sm text-gray-500">{idx + 1}</td>
                  <td className="px-4 py-4 whitespace-nowrap text-sm font-medium text-gray-800">{item.bahanBaku}</td>
                  <td className="px-4 py-4 whitespace-nowrap text-sm text-center text-gray-600">
                    {item.penggunaanMingguan.toLocaleString('id-ID')}
                    {item.unitBasic && (
                      <span className="ml-1 text-gray-500">{item.unitBasic}</span>
                    )}
                  </td>
                  <td className="px-4 py-4 whitespace-nowrap text-sm text-center text-gray-600">
                    {item.sisaStokOpname.toLocaleString('id-ID')}
                    {item.unitBasic && (
                      <span className="ml-1 text-gray-500">{item.unitBasic}</span>
                    )}
                  </td>
                  <td className="px-4 py-4 whitespace-nowrap text-sm text-center font-bold text-blue-600">
                    {item.rekomendasiKirim.toLocaleString('id-ID')}
                    {item.unitBasic && (
                      <span className="ml-1 text-blue-500 font-normal">{item.unitBasic}</span>
                    )}
                  </td>
                  <td className="px-4 py-4 whitespace-nowrap text-sm text-center text-gray-600">{item.stokGudang.toLocaleString('id-ID')}</td>
                  <td className="px-4 py-4 whitespace-nowrap text-sm"><CoverageLabel coverage={item.coverage} /></td>
                  <td className="px-4 py-4 whitespace-nowrap text-sm text-center text-gray-600 truncate max-w-xs">
                    {outlets.length <= 1 ? (
                      <span>{outlets[0] || '-'}</span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onOpenImpactModal(item.bahanBaku, outlets)}
                        className="inline-flex items-center px-2 py-1 text-xs font-semibold rounded-md border border-emerald-500 text-emerald-700 bg-emerald-50 hover:bg-emerald-100"
                      >
                        Lihat ({outlets.length})
                      </button>
                    )}
                  </td>
                  <td className="px-4 py-4 whitespace-nowrap text-sm"><StatusLabel status={item.status} /></td>
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
});

// --- UI COMPONENTS ---
const SummaryCard = ({ title, value, change, unit = "" }: { title: string; value: string | number; change?: number; unit?: string; }) => (
  <div className="bg-white p-4 rounded-lg shadow-sm border border-gray-200">
    <h3 className="text-sm font-medium text-gray-500 truncate">{title}</h3>
    <p className="text-2xl font-semibold text-gray-900 mt-1">
      {value} <span className="text-base font-normal text-gray-600">{unit}</span>
    </p>
    {change !== undefined && change !== 0 && (
      <p className={`text-xs mt-1 font-medium ${change >= 0 ? "text-green-600" : "text-red-600"}`}>
        {change >= 0 ? "▲" : "▼"} {Math.abs(change).toFixed(1)}% vs minggu lalu
      </p>
    )}
  </div>
);

const StatusLabel = ({ status }: { status: DetailItem['status'] }) => {
  const config = {
    aman: { text: 'Aman', color: 'bg-green-500' },
    risky: { text: 'Risky', color: 'bg-yellow-500' },
    defisit: { text: 'Defisit', color: 'bg-red-500' },
  };
  return (
    <div className="flex items-center gap-2">
      <span className={`h-2.5 w-2.5 rounded-full ${config[status].color}`}></span>
      <span className="font-medium text-gray-700">{config[status].text}</span>
    </div>
  );
};

const CoverageLabel = ({ coverage }: { coverage: number | null | undefined }) => {
  // Normalisasi nilai coverage dari API (bisa null karena Infinity di-JSON-kan jadi null)
  const numeric = typeof coverage === 'number' ? coverage : NaN;
  const isValidNumber = Number.isFinite(numeric) && !Number.isNaN(numeric);
  const value = isValidNumber ? numeric : Infinity;

  let color = 'bg-green-500';
  if (isValidNumber && value < 1.0) color = 'bg-red-500';
  else if (isValidNumber && value >= 1.0 && value <= 1.2) color = 'bg-yellow-500';

  return (
    <div className="flex items-center gap-2">
      <span className={`h-2.5 w-2.5 rounded-full ${color}`}></span>
      <span className="font-medium text-gray-700">
        {value === Infinity ? '∞' : value.toFixed(2)}
      </span>
    </div>
  );
};

const InfoIcon = () => (
  <span className="inline-flex items-center justify-center align-top text-gray-500 group-hover:text-white">
    <svg
      aria-hidden="true"
      xmlns="http://www.w3.org/2000/svg"
      width="12"
      height="12"
      viewBox="0 0 24 24"
      fill="currentColor"
    >
      <path d="M12 2c5.523 0 10 4.477 10 10a10 10 0 0 1 -19.995 .324l-.005 -.324l.004 -.28c.148 -5.393 4.566 -9.72 9.996 -9.72zm0 9h-1l-.117 .007a1 1 0 0 0 0 1.986l.117 .007v3l.007 .117a1 1 0 0 0 .876 .876l.117 .007h1l.117 -.007a1 1 0 0 0 .876 -.876l.007 -.117l-.007 -.117a1 1 0 0 0 -.764 -.857l-.112 -.02l-.117 -.006v-3l-.007 -.117a1 1 0 0 0 -.876 -.876l-.117 -.007zm.01 -3l-.127 .007a1 1 0 0 0 0 1.986l.117 .007l.127 -.007a1 1 0 0 0 0 -1.986l-.117 -.007z" />
    </svg>
  </span>
);

const InfoTooltip = ({ children }: { children: React.ReactNode }) => {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number } | null>(null);

  const handleMouseEnter = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    setCoords({
      top: rect.bottom + 8,
      left: rect.left + rect.width / 2,
    });
    setOpen(true);
  };

  const handleMouseLeave = () => {
    setOpen(false);
  };

  return (
    <div className="inline-block ml-1" onMouseEnter={handleMouseEnter} onMouseLeave={handleMouseLeave}>
      <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-indigo-500/10 text-indigo-500 hover:bg-indigo-500 hover:text-white transition-colors group">
        <InfoIcon />
      </span>
      {open && coords && (
        <div
          className="fixed z-50 mt-1"
          style={{ top: coords.top, left: coords.left, transform: "translateX(-50%)" }}
        >
          <div className="relative bg-indigo-500 text-white text-[11px] rounded-md shadow-lg px-3 py-2 w-64 max-w-sm whitespace-pre-line leading-snug">
            {children}
            <div className="absolute left-1/2 -top-1 -translate-x-1/2 w-2 h-2 bg-indigo-500 rotate-45" />
          </div>
        </div>
      )}
    </div>
  );
};

// --- MAIN PAGE COMPONENT ---
export default function ForecastingWarehousePage() {
  const [data, setData] = useState<ForecastData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [multiplier, setMultiplier] = useState(1.2);
  const [view, setView] = useState<'current' | 'last'>('current');
  const [impactModalOpen, setImpactModalOpen] = useState(false);
  const [impactModalOutlets, setImpactModalOutlets] = useState<string[]>([]);
  const [impactModalItem, setImpactModalItem] = useState<string>("");
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<Set<DetailItem['status']>>(
    () => new Set()
  );
  const [coverageFilter, setCoverageFilter] = useState<Set<string>>(
    () => new Set()
  );
  const [outletImpactFilter, setOutletImpactFilter] = useState<Set<string>>(
    () => new Set()
  );
  const [quickFilter, setQuickFilter] = useState<null | 'paling_kritis' | 'high_impact' | 'perlu_dipantau'>(null);
  const [showStatusDropdown, setShowStatusDropdown] = useState(false);
  const [showCoverageDropdown, setShowCoverageDropdown] = useState(false);
  const [showOutletImpactDropdown, setShowOutletImpactDropdown] = useState(false);
  const [exportMode, setExportMode] = useState<'current_view' | 'all_sku' | 'critical_only'>('current_view');

  const fetchData = useCallback(async (currentMultiplier: number) => {
    try {
      setLoading(true);
      setError(null);
      const res = await fetch(`/api/warehouse/forecasting-warehouse?multiplier=${currentMultiplier}`);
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
  }, []);

  useEffect(() => {
    fetchData(multiplier);
  }, [fetchData, multiplier]);

  const displayedData = data ? data[view] : null;

  const unitsLabel = displayedData
    ? Array.from(
        new Set(
          displayedData.details
            .map((d) => (d.unitBasic || d.unitCode || "").trim())
            .filter((c) => c.length > 0)
            .map((c) => c.toLowerCase())
        )
      ).join("/")
    : "";

  const lastWeekUsageById = useMemo(() => {
    if (!data) return new Map<string, number>();
    const map = new Map<string, number>();
    for (const d of data.last.details) {
      map.set(d.id, d.penggunaanMingguan);
    }
    return map;
  }, [data]);

  const filteredDetails = useMemo(() => {
    if (!displayedData) return [] as DetailItem[];

    const base = displayedData.details.slice();

    const maxOutlet = base.reduce((max, item) => {
      const count = item.outletImpact
        ? item.outletImpact.split(',').map(o => o.trim()).filter(Boolean).length
        : 0;
      return Math.max(max, count);
    }, 0);

    const maxRekom = base.reduce((max, item) => Math.max(max, item.rekomendasiKirim), 0);

    let rows = base.filter((item) => {
      const term = searchTerm.trim().toLowerCase();
      if (term) {
        const haystack = `${item.bahanBaku}`.toLowerCase();
        if (!haystack.includes(term)) return false;
      }

      // Jika tidak ada status dipilih, jangan batasi berdasarkan status
      if (statusFilter.size > 0 && !statusFilter.has(item.status)) return false;

      // Bucket coverage mengikuti batasan baru:
      // Defisit: coverage <= 0
      // Risky  : 0 < coverage < 1
      // Aman   : coverage >= 1
      let coverageBucket: string;
      if (item.coverage <= 0) coverageBucket = '≤0';
      else if (item.coverage < 1) coverageBucket = '0–1';
      else coverageBucket = '≥1';
      // Jika tidak ada bucket coverage dipilih, jangan batasi berdasarkan coverage
      if (coverageFilter.size > 0 && !coverageFilter.has(coverageBucket)) return false;

      const outletCount = item.outletImpact
        ? item.outletImpact.split(',').map(o => o.trim()).filter(Boolean).length
        : 0;
      let outletBucket: string;
      if (outletCount < 50) outletBucket = '<50';
      else if (outletCount <= 100) outletBucket = '50-100';
      else outletBucket = '>100';
      // Jika tidak ada bucket outlet impact dipilih, jangan batasi berdasarkan outlet impact
      if (outletImpactFilter.size > 0 && !outletImpactFilter.has(outletBucket)) return false;

      return true;
    });

    if (quickFilter === 'paling_kritis') {
      rows = rows.filter((item) => item.coverage < 1.0 || item.stokGudang < item.rekomendasiKirim);
      rows.sort((a, b) => b.rekomendasiKirim - a.rekomendasiKirim);
    } else if (quickFilter === 'high_impact') {
      if (maxOutlet > 0 && maxRekom > 0) {
        rows = rows
          .map((item) => {
            const outletCount = item.outletImpact
              ? item.outletImpact.split(',').map(o => o.trim()).filter(Boolean).length
              : 0;
            const outletRatio = outletCount / maxOutlet;
            const rekomRatio = item.rekomendasiKirim / maxRekom;
            const impactScore = outletRatio * 0.6 + rekomRatio * 0.4;
            return { item, impactScore };
          })
          .filter((x) => x.impactScore >= 0.7)
          .sort((a, b) => b.impactScore - a.impactScore)
          .map((x) => x.item);
      } else {
        rows = [];
      }
    } else if (quickFilter === 'perlu_dipantau') {
      rows = rows.filter((item) => {
        const inCoverageRange = item.coverage >= 1.0 && item.coverage <= 1.2;
        const lastUsage = lastWeekUsageById.get(item.id) || 0;
        const growth = lastUsage > 0 ? (item.penggunaanMingguan - lastUsage) / lastUsage : 0;
        const highGrowth = growth >= 0.3;
        return inCoverageRange || highGrowth;
      });
    }

    return rows;
  }, [displayedData, searchTerm, statusFilter, coverageFilter, outletImpactFilter, quickFilter, lastWeekUsageById]);

  const toggleStatus = (s: DetailItem['status']) => {
    setStatusFilter((prev) => {
      const next = new Set(prev);
      if (next.has(s)) next.delete(s);
      else next.add(s);
      return next;
    });
  };

  const toggleCoverage = (key: string) => {
    setCoverageFilter((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const toggleOutletImpact = (key: string) => {
    setOutletImpactFilter((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const resetFilters = () => {
    setSearchTerm("");
    setStatusFilter(new Set());
    setCoverageFilter(new Set());
    setOutletImpactFilter(new Set());
    setQuickFilter(null);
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

    if (exportMode === 'current_view') {
      // Export tampilan saat ini (mengikuti filter & search aktif)
      if (!filteredDetails.length) return;
      sourceRows = filteredDetails;
    } else if (exportMode === 'all_sku') {
      // Export semua SKU di blok minggu ini / minggu lalu (tanpa filter), multiplier sudah tercermin di data
      sourceRows = currentBlock?.details || [];
      if (!sourceRows.length) return;
    } else if (exportMode === 'critical_only') {
      // Export hanya SKU kritis: Defisit + Risky, dari blok aktif
      sourceRows = (currentBlock?.details || []).filter(
        (item) => item.status === 'defisit' || item.status === 'risky'
      );
      if (!sourceRows.length) return;
    }

    const rows = sourceRows.map((item, idx) => {
      const outlets = item.outletImpact
        ? item.outletImpact.split(",").map((o) => o.trim()).filter(Boolean)
        : [];
      return {
        "No": idx + 1,
        "SKU / Bahan Baku": item.bahanBaku,
        "Penggunaan Mingguan": item.penggunaanMingguan,
        "Sisa Stok Opname": item.sisaStokOpname,
        "Rekomendasi Kirim": item.rekomendasiKirim,
        "Stok Gudang": item.stokGudang,
        "Coverage": Number.isFinite(item.coverage) ? Number(item.coverage.toFixed(2)) : "∞",
        "Outlet Impact": outlets.join(", ") || "-",
        "Status": item.status,
      };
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

  // --- TOP CRITICAL SKU (CURRENT WEEK) ---
  const topCriticalSku = useMemo(() => {
    if (!data) return [] as (DetailItem & { outletCount: number })[];

    const source = data.current.details || [];

    // Only items with rekomendasi > 0 and finite coverage
    const candidates = source
      .map((item) => {
        const rawCoverage: any = (item as any).coverage;
        const cov = typeof rawCoverage === 'number' ? rawCoverage : Infinity;
        const outlets = item.outletImpact
          ? item.outletImpact.split(',').map((o) => o.trim()).filter(Boolean)
          : [];
        return {
          ...item,
          coverage: cov,
          outletCount: outlets.length,
        } as DetailItem & { outletCount: number };
      })
      .filter((item) => item.rekomendasiKirim > 0 && Number.isFinite(item.coverage));

    if (!candidates.length) return [] as (DetailItem & { outletCount: number })[];

    const sortFn = (a: DetailItem & { outletCount: number }, b: DetailItem & { outletCount: number }) => {
      if (a.coverage !== b.coverage) return a.coverage - b.coverage; // coverage terendah dulu
      return b.rekomendasiKirim - a.rekomendasiKirim; // rekomendasi terbesar dulu
    };

    const defisit = candidates.filter((x) => x.status === 'defisit').sort(sortFn);
    const risky = candidates.filter((x) => x.status === 'risky').sort(sortFn);

    const result: (DetailItem & { outletCount: number })[] = [];
    for (const item of defisit) {
      if (result.length >= 5) break;
      result.push(item);
    }
    if (result.length < 5) {
      for (const item of risky) {
        if (result.length >= 5) break;
        result.push(item);
      }
    }

    return result;
  }, [data]);

  return (
    <div className="min-h-screen bg-gray-50 p-4 sm:p-6">
      <div className="max-w-full mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
            <h1 className="text-xl font-semibold text-gray-900"></h1>
            <div className="flex items-center border border-gray-300 rounded-lg p-0.5 bg-gray-100">
                <button onClick={() => setView('current')} className={`px-3 py-1 text-sm font-semibold rounded-md transition-colors ${view === 'current' ? 'bg-white shadow-sm text-gray-800' : 'text-gray-500 hover:bg-gray-200'}`}>Minggu Ini</button>
                <button onClick={() => setView('last')} className={`px-3 py-1 text-sm font-semibold rounded-md transition-colors ${view === 'last' ? 'bg-white shadow-sm text-gray-800' : 'text-gray-500 hover:bg-gray-200'}`}>Minggu Lalu</button>
            </div>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {loading ? (
            Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="bg-white p-4 rounded-lg shadow-sm border border-gray-200 animate-pulse"><div className="h-4 bg-gray-200 rounded w-3/4 mb-2"></div><div className="h-8 bg-gray-200 rounded w-1/2"></div></div>
            ))
          ) : error ? (
            <div className="col-span-full bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded"><strong className="font-bold">Error:</strong><span className="ml-2">{error}</span></div>
          ) : displayedData && (
            <>
              <SummaryCard title="Total Kebutuhan Mingguan" value={displayedData.summary.totalKebutuhanMingguan.toLocaleString("id-ID")} unit={unitsLabel} change={view === 'current' ? displayedData.summary.perubahanVsMingguLalu : undefined} />
              <SummaryCard title="Total Rekomendasi Kirim" value={displayedData.summary.totalRekomendasiKirim.toLocaleString("id-ID")} unit={unitsLabel} />
              <SummaryCard title="SKU Defisit" value={displayedData.summary.itemDefisit} unit="jenis" />
              <SummaryCard title="Outlet Terpengaruh" value={displayedData.summary.outletTerpengaruh} unit="outlet" />
              {view === 'current' && <SummaryCard title="Perubahan vs Minggu Lalu" value={`${displayedData.summary.perubahanVsMingguLalu.toFixed(1)}%`} />}
            </>
          )}
        </div>

        {/* Top Critical SKU Minggu Ini */}
        <div className="bg-white p-4 rounded-lg shadow-sm border border-gray-200">
          <div className="flex items-baseline justify-between gap-2">
            <div>
              <h2 className="text-sm sm:text-base font-semibold text-gray-900">🔥 Top 5 Critical SKU Minggu Ini</h2>
              <p className="text-xs text-gray-500 mt-0.5">
                Berdasarkan rekomendasi kirim &amp; coverage terendah
              </p>
            </div>
            {topCriticalSku.length > 0 && (
              <span className="text-[11px] px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-100">
                Top {topCriticalSku.length}
              </span>
            )}
          </div>

          {topCriticalSku.length === 0 ? (
            <div className="mt-3 text-xs sm:text-sm text-emerald-800 bg-emerald-50 border border-emerald-100 rounded-md px-3 py-2">
              ✅ Semua SKU dalam kondisi aman minggu ini.
            </div>
          ) : (
            <div className="mt-4 h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={topCriticalSku.map((item) => ({
                    ...item,
                    rekomendasi: item.rekomendasiKirim,
                  }))}
                  layout="vertical"
                  margin={{ top: 4, right: 16, left: 0, bottom: 16 }}
                >
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#E5E7EB" />
                  <XAxis
                    type="number"
                    dataKey="rekomendasi"
                    tick={{ fontSize: 10, fill: "#4B5563" }}
                  />
                  <YAxis
                    type="category"
                    dataKey="bahanBaku"
                    width={160}
                    tick={{ fontSize: 11, fill: "#047857" }}
                  />
                  <RechartsTooltip
                    content={({ active, payload }) => {
                      if (!active || !payload || !payload.length) return null;
                      const p: any = payload[0].payload;
                      const coverageLabel = Number.isFinite(p.coverage)
                        ? `${p.coverage.toFixed(2)} minggu`
                        : "∞";
                      const outletLabel = `${p.outletCount || 0} outlet`;
                      return (
                        <div className="bg-slate-900 text-white text-[10px] sm:text-[11px] rounded-md px-3 py-2 shadow-lg whitespace-nowrap">
                          <div className="font-semibold mb-1 truncate max-w-[260px]">
                            {p.bahanBaku}
                          </div>
                          <div>Rekomendasi Kirim: {p.rekomendasi.toLocaleString("id-ID")}</div>
                          <div>Coverage: {coverageLabel}</div>
                          <div>Outlet Impact: {outletLabel}</div>
                        </div>
                      );
                    }}
                  />
                  <Bar dataKey="rekomendasi" radius={[4, 4, 4, 4]}>
                    {topCriticalSku.map((item, index) => {
                      let color = "#22C55E"; // green
                      if (item.status === "defisit") color = "#EF4444"; // red
                      else if (item.status === "risky") color = "#FACC15"; // yellow
                      return <Cell key={item.id} fill={color} />;
                    })}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
              <div className="text-[11px] text-center text-emerald-900">
                Rekomendasi Kirim (unit)
              </div>
            </div>
          )}
        </div>

        {/* Main Content: Table and Multiplier */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-10 bg-white p-4 rounded-lg shadow-sm border border-gray-200">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4 max-w-full">
              <div className="flex-1 flex flex-wrap items-center gap-2 sm:gap-3">
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Cari SKU / Bahan Baku..."
                  className="flex-1 min-w-[140px] max-w-[240px] px-3 py-2 border border-gray-300 rounded-md text-xs sm:text-sm text-gray-800 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                />
                <div className="flex flex-wrap gap-2 text-[11px] sm:text-xs">
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setShowStatusDropdown((v) => !v)}
                      className="inline-flex items-center gap-1 border border-gray-200 rounded-md px-2 py-1 bg-gray-50 text-gray-700 font-semibold"
                    >
                      Status
                      <span className="text-[9px] text-gray-500">▼</span>
                    </button>
                    {showStatusDropdown && (
                      <div className="absolute z-20 mt-1 w-40 bg-white border border-gray-200 rounded-md shadow-lg p-2 space-y-1">
                        {(['defisit', 'risky', 'aman'] as DetailItem['status'][]).map((s) => (
                          <label key={s} className="flex items-center gap-2 text-[11px] text-gray-700 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={statusFilter.has(s)}
                              onChange={() => toggleStatus(s)}
                              className="h-3 w-3 rounded border-gray-300 text-emerald-500 focus:ring-emerald-500"
                            />
                            <span className="capitalize">{s}</span>
                          </label>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setShowCoverageDropdown((v) => !v)}
                      className="inline-flex items-center gap-1 border border-gray-200 rounded-md px-2 py-1 bg-gray-50 text-gray-700 font-semibold"
                    >
                      Coverage
                      <span className="text-[9px] text-gray-500">▼</span>
                    </button>
                    {showCoverageDropdown && (
                      <div className="absolute z-20 mt-1 w-44 bg-white border border-gray-200 rounded-md shadow-lg p-2 space-y-1">
                        {['≤0', '0–1', '≥1'].map((label) => {
                          // Key internal harus konsisten dengan bucket di filteredDetails
                          const key = label.startsWith('≤0') ? '≤0' : label.startsWith('0–1') ? '0–1' : '≥1';
                          const checked = coverageFilter.has(key);
                          return (
                            <label key={label} className="flex items-center gap-2 text-[11px] text-gray-700 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleCoverage(key)}
                                className="h-3 w-3 rounded border-gray-300 text-emerald-500 focus:ring-emerald-500"
                              />
                              <span>{label}</span>
                            </label>
                          );
                        })}
                      </div>
                    )}
                  </div>
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setShowOutletImpactDropdown((v) => !v)}
                      className="inline-flex items-center gap-1 border border-gray-200 rounded-md px-2 py-1 bg-gray-50 text-gray-700 font-semibold"
                    >
                      Outlet Impact
                      <span className="text-[9px] text-gray-500">▼</span>
                    </button>
                    {showOutletImpactDropdown && (
                      <div className="absolute z-20 mt-1 w-44 bg-white border border-gray-200 rounded-md shadow-lg p-2 space-y-1">
                        {["<50", "50-100", ">100"].map((c) => (
                          <label key={c} className="flex items-center gap-2 text-[11px] text-gray-700 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={outletImpactFilter.has(c)}
                              onChange={() => toggleOutletImpact(c)}
                              className="h-3 w-3 rounded border-gray-300 text-emerald-500 focus:ring-emerald-500"
                            />
                            <span>{c}</span>
                          </label>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto justify-start sm:justify-end text-[10px] sm:text-xs">
                <Listbox value={quickFilter} onChange={setQuickFilter}>
                    <div className="relative">
                      <ListboxButton
                        className="
                          flex items-center gap-2
                          h-8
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
                        <span className="text-gray-500 text-xs">Quick Filter</span>
                        <span className="font-medium text-gray-800">
                          {quickFilterOptions.find(o => o.value === quickFilter)?.label}
                        </span>
                        <ChevronDown className="ml-auto h-4 w-4 text-gray-400" />
                      </ListboxButton>

                      <ListboxOptions
                        className="
                          absolute z-10 mt-2 w-56
                          rounded-xl
                          border border-gray-100
                          bg-white
                          shadow-lg
                          focus:outline-none
                        "
                      >
                        {quickFilterOptions.map(option => (
                          <ListboxOption
                            value={option.value}
                            className={({ active, selected }) =>
                              `
                                cursor-pointer px-3 py-2 text-sm 
                                focus:outline-none data-[focus]:bg-emerald-50
                                ${active ? 'bg-emerald-50' : ''}
                                ${selected ? 'bg-emerald-100 text-emerald-700 font-medium' : ''}
                              `
                            }
                          >
                            {option.label}
                          </ListboxOption>
                        ))}
                      </ListboxOptions>
                    </div>
                  </Listbox>
                  <Listbox value={exportMode} onChange={setExportMode}>
                      <div className="relative">
                        <ListboxButton
                          className="
                            flex items-center gap-2
                            h-8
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
                          <span className="font-medium text-gray-800">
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
                              `
                                cursor-pointer px-3 py-2 text-sm
                                data-[focus]:bg-emerald-50
                                ${active ? 'bg-emerald-50' : ''}
                                ${selected ? 'bg-emerald-100 text-emerald-700 font-medium' : ''}
                              `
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
              onOpenImpactModal={(bahanBaku, outlets) => {
                setImpactModalItem(bahanBaku);
                setImpactModalOutlets(outlets);
                setImpactModalOpen(true);
              }}
            />
          </div>

          <div className="lg:col-span-2">
            <div className="bg-emerald-100 border border-emerald-200 rounded-xl px-4 py-4 flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-emerald-900">
                  Multiplier Factor
                </span>
                <span className="text-lg font-bold text-emerald-700">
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
                className="w-full h-2 bg-emerald-200 rounded-lg appearance-none cursor-pointer accent-emerald-600"
              />

              <div className="flex justify-between text-xs text-emerald-700">
                <span>Konservatif (1.0x)</span>
                <span>Agresif (3.0x)</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {impactModalOpen && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/40">
          <div className="bg-white rounded-lg shadow-lg p-4 sm:p-5 max-w-sm w-full mx-4">
            <h3 className="text-sm sm:text-base font-semibold text-gray-900 mb-2">
              Outlet yang butuh suplai
            </h3>
            {impactModalItem && (
              <p className="text-xs sm:text-sm text-gray-600 mb-3">
                Bahan baku: <span className="font-semibold">{impactModalItem}</span>
              </p>
            )}
            <div className="max-h-60 overflow-y-auto border border-gray-100 rounded-md mb-4">
              {impactModalOutlets.length === 0 ? (
                <div className="px-3 py-3 text-xs text-gray-500 text-center">
                  Tidak ada outlet terdaftar.
                </div>
              ) : (
                <ul className="divide-y divide-gray-100">
                  {impactModalOutlets.map((name, idx) => (
                    <li key={idx} className="px-3 py-2 text-xs sm:text-sm text-gray-800">
                      {name}
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div className="flex justify-end gap-2 text-xs sm:text-sm">
              <button
                type="button"
                className="px-3 py-1.5 rounded-md border border-gray-300 text-gray-700 hover:bg-gray-100"
                onClick={() => {
                  setImpactModalOpen(false);
                  setImpactModalOutlets([]);
                  setImpactModalItem("");
                }}
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

