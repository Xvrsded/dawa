"use client";

import { useEffect, useMemo, useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, Legend, AreaChart, Area, XAxis, YAxis, CartesianGrid } from "recharts";
import ExcelJS from 'exceljs';
import { toPng } from 'html-to-image';
import { saveAs } from 'file-saver';

type TxItem = {
  id: string;
  menu_id: string;
  menu_name: string;
  qty: number;
  unit_price: number;
  unit_cost: number;
  line_total: number;
};

type Tx = {
  id: string;
  order_number: string;
  total_amount: number;
  total_cost: number;
  payment_method: string | null;
  payment_method_name: string | null;
  paid_amount: number;
  change_amount: number;
  reciept_url: string | null;
  note: string | null;
  status: string;
  created_at: string;
  updated_at: string;
  customer?: { id: string; name: string | null; wa_number: string | null };
  outlet?: { id: string; name: string | null };
  items: TxItem[];
  cash_received?: number;
};



interface SearchableSelectProps {
  options: { id: string; name: string }[];
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
}

const SearchableSelect = ({ options, value, onChange, placeholder = "Pilih..." }: SearchableSelectProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);

  const selectedOption = options.find((o) => o.id === value);
  const filteredOptions = options.filter((o) =>
    o.name.toLowerCase().includes(search.toLowerCase())
  );

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <div className="relative w-full" ref={containerRef}>
      <div
        className="w-full h-10 px-2 rounded-lg bg-[#f8fafc] border border-[#e2e8f0] text-sm text-[#1e293b] flex items-center justify-between cursor-pointer focus:ring-2 focus:ring-[#1283e3]/20 focus:border-[#1283e3] transition-all"
        onClick={() => setIsOpen(!isOpen)}
      >
        <span className="truncate">{value === "all" ? "Semua" : (selectedOption ? selectedOption.name : placeholder)}</span>
        <span className="text-gray-400 text-xs flex items-center justify-center w-4 h-4">▼</span>
      </div>

      {isOpen && (
        <div className="absolute z-50 mt-1 w-full bg-white border border-gray-200 rounded-lg shadow-lg max-h-60 overflow-y-auto">
          <div className="p-2 sticky top-0 bg-white border-b border-gray-100">
            <input
              type="text"
              className="w-full p-1.5 text-xs border border-gray-300 rounded bg-gray-50 outline-none focus:border-blue-500 text-gray-700"
              placeholder="Cari..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              autoFocus
              onClick={(e) => e.stopPropagation()} 
            />
          </div>
          <div className="py-1">
            <div
              className={`px-3 py-2 text-sm cursor-pointer hover:bg-blue-50 ${value === "all" ? "bg-blue-50 text-blue-600 font-medium" : "text-gray-700"}`}
              onClick={() => {
                onChange("all");
                setIsOpen(false);
                setSearch("");
              }}
            >
              Semua
            </div>
            {filteredOptions.length > 0 ? (
              filteredOptions.map((opt) => (
                <div
                  key={opt.id}
                  className={`px-3 py-2 text-sm cursor-pointer hover:bg-blue-50 ${value === opt.id ? "bg-blue-50 text-blue-600 font-medium" : "text-gray-700"}`}
                  onClick={() => {
                    onChange(opt.id);
                    setIsOpen(false);
                    setSearch("");
                  }}
                >
                  {opt.name}
                </div>
              ))
            ) : (
              <div className="px-3 py-2 text-xs text-gray-500 text-center">Tidak ditemukan</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default function TransactionPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<Tx[]>([]);
  const [detail, setDetail] = useState<Tx | null>(null);
  const [outlets, setOutlets] = useState<Array<{ id: string; name: string }>>([]);
  const [selectedOutlet, setSelectedOutlet] = useState<string>("all");
  const [selectedStatus, setSelectedStatus] = useState<string>("all");
  const [search, setSearch] = useState<string>("");
  const [isSearchFocused, setIsSearchFocused] = useState<boolean>(false);
  const [startDate, setStartDate] = useState<string>("");
  const [endDate, setEndDate] = useState<string>("");
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState<string>("all");
  const [selectedMethodDetail, setSelectedMethodDetail] = useState<string | null>(null);
  const [pieIndex, setPieIndex] = useState<number | undefined>(undefined);
  const router = useRouter();

  const formatRp = (n: number | string | null | undefined) =>
    `Rp ${Number(n || 0).toLocaleString("id-ID", { maximumFractionDigits: 0 })}`;

  const handleExportExcel = async () => {
    if (filteredData.length === 0) {
      alert("Tidak ada data untuk diexport");
      return;
    }

    try {
      // 1. Capture Charts
      const pieElement = document.getElementById('chart-pie-card');
      const trendElement = document.getElementById('chart-trend-card');

      let pieImageId = -1;
      let trendImageId = -1;
      const workbook = new ExcelJS.Workbook();

      // Capture logic
      // Capture logic
      const captureChart = async (elementId: string) => {
        const element = document.getElementById(elementId);
        if (!element) return -1;

        try {
          // Use html-to-image which handles modern CSS (like oklch/lab) better than html2canvas
          const dataUrl = await toPng(element, {
            cacheBust: true,
            backgroundColor: '#ffffff',
            pixelRatio: 2 // Better quality
          });

          const buffer = dataUrl.replace(/^data:image\/png;base64,/, "");
          return workbook.addImage({
            base64: buffer,
            extension: 'png',
          });
        } catch (err) {
          console.error(`Failed to capture chart ${elementId}:`, err);
          return -1;
        }
      };

      if (pieElement) {
        pieImageId = await captureChart('chart-pie-card');
      }

      if (trendElement) {
        trendImageId = await captureChart('chart-trend-card');
      }

      // 2. Setup Sheet
      const ws = workbook.addWorksheet('Data Transaksi');

      // Styles
      const titleFont = { name: 'Arial', family: 4, size: 16, bold: true };
      const headerFill = { type: 'pattern', pattern: 'solid', fgColor: { argb: '2F75B5' } } as ExcelJS.Fill;
      const headerFont = { name: 'Arial', color: { argb: 'FFFFFF' }, bold: true };
      const centerAlign = { vertical: 'middle', horizontal: 'center' } as Partial<ExcelJS.Alignment>;
      const borderStyle = {
        top: { style: 'thin' }, left: { style: 'thin' }, bottom: { style: 'thin' }, right: { style: 'thin' }
      } as Partial<ExcelJS.Borders>;

      let currentRow = 1;

      // Title
      ws.mergeCells(`A${currentRow}:I${currentRow}`);
      const titleCell = ws.getCell(`A${currentRow}`);
      titleCell.value = "LAPORAN TRANSAKSI";
      titleCell.font = titleFont;
      titleCell.alignment = centerAlign;
      currentRow += 2;

      // Info
      const dateStr = new Date().toLocaleDateString("id-ID", { day: 'numeric', month: 'long', year: 'numeric' });
      ws.getCell(`A${currentRow}`).value = `Tanggal Cetak: ${dateStr}`;
      currentRow++;
      ws.getCell(`A${currentRow}`).value = `Filter Status: ${selectedStatus === 'all' ? 'Semua' : selectedStatus}`;
      currentRow++;
      ws.getCell(`A${currentRow}`).value = `Filter Outlet: ${selectedOutlet === 'all' ? 'Semua' : outlets.find(o => o.id === selectedOutlet)?.name || '-'}`;
      currentRow += 2;

      // 1. Insert Images (Charts First)
      if (pieImageId !== -1) {
        ws.addImage(pieImageId, {
          tl: { col: 0, row: currentRow - 1 }, // A relative
          ext: { width: 350, height: 250 }
        });
      }

      if (trendImageId !== -1) {
        ws.addImage(trendImageId, {
          tl: { col: 4, row: currentRow - 1 }, // E relative
          ext: { width: 500, height: 250 }
        });
      }

      // Add spacer for images
      if (pieImageId !== -1 || trendImageId !== -1) {
        currentRow += 15; // Space for charts
      }

      // 2. Summary Table (Cards)
      const sumTotalTransaksi = filteredData.length;
      const sumValidData = selectedStatus === "all" ? filteredData.filter((t) => t.status === "success") : filteredData;
      const sumTotalNominal = sumValidData.reduce((s, t) => s + Number(t.total_amount || 0), 0);
      const sumTotalItems = filteredData.reduce((s, t) => {
        return s + (Array.isArray(t.items) ? t.items.length : 0);
      }, 0);

      const methodCounts: Record<string, number> = {};
      filteredData.forEach((t) => {
        const method = t.payment_method_name || "Tidak Diketahui";
        methodCounts[method] = (methodCounts[method] || 0) + 1;
      });
      const topMethod = Object.entries(methodCounts).sort((a, b) => b[1] - a[1])[0];
      const sumPangsaDominan = topMethod ? `${topMethod[0]} (${((topMethod[1] / (sumTotalTransaksi || 1)) * 100).toFixed(1)}%)` : "-";

      const summaryHeaders = ["Total Transaksi", "Total Nominal", "Total Item Terjual", "Pangsa Dominan"];
      const summaryValues = [
        sumTotalTransaksi,
        Number(sumTotalNominal),
        sumTotalItems,
        sumPangsaDominan
      ];

      // Render Summary with Merged Cells to allow more width
      // Pair 1: A-B, Pair 2: C-D, Pair 3: E-F, Pair 4: G-H
      summaryHeaders.forEach((h, i) => {
        const colStart = (i * 2); // 0, 2, 4, 6
        const startCell = ws.getCell(currentRow, colStart + 1);

        ws.mergeCells(currentRow, colStart + 1, currentRow, colStart + 2); // Merge 2 columns
        startCell.value = h;
        startCell.fill = headerFill;
        startCell.font = headerFont;
        startCell.alignment = centerAlign;
        startCell.border = borderStyle;

        // Apply style to the merged neighbor as well for border consistency
        ws.getCell(currentRow, colStart + 2).border = borderStyle;
      });
      currentRow++;

      summaryValues.forEach((v, i) => {
        const colStart = (i * 2);
        const startCell = ws.getCell(currentRow, colStart + 1);

        ws.mergeCells(currentRow, colStart + 1, currentRow, colStart + 2);
        startCell.value = v;
        startCell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
        startCell.border = borderStyle;
        startCell.font = { bold: true, size: 12 };
        if (i === 1) startCell.numFmt = '#,##0';

        ws.getCell(currentRow, colStart + 2).border = borderStyle;
      });
      currentRow += 2;

      // 3. Main Data Headers
      const headers = ["No", "No. Order", "Waktu", "Outlet", "Pelanggan", "Status", "Metode Bayar", "Total Nominal", "Keterangan"];
      const headerRow = ws.getRow(currentRow);
      headerRow.values = headers;

      headers.forEach((h, i) => {
        const cell = ws.getCell(currentRow, i + 1);
        cell.fill = headerFill;
        cell.font = headerFont;
        cell.alignment = centerAlign;
        cell.border = borderStyle;
      });
      currentRow++;

      // Data
      filteredData.forEach((item, index) => {
        const rowValues = [
          index + 1,
          item.order_number || "-",
          new Date(item.created_at).toLocaleString("id-ID"),
          item.outlet?.name || "-",
          item.customer?.name || "Umum",
          item.status || "-",
          item.payment_method_name || "-",
          Number(item.total_amount || 0),
          item.note || "-"
        ];
        const row = ws.getRow(currentRow);
        row.values = rowValues;

        // Styles for data row
        row.eachCell((cell, colNumber) => {
          cell.border = borderStyle;
          cell.alignment = { vertical: 'middle', wrapText: true };
          if (colNumber === 1 || colNumber === 6 || colNumber === 2) {
            cell.alignment = { ...cell.alignment, horizontal: 'center' };
          }
          if (colNumber === 8) { // Total Nominal (H)
            cell.numFmt = '#,##0';
          }
        });
        currentRow++;
      });

      currentRow += 2;

      // Column Widths
      ws.getColumn(1).width = 5;
      ws.getColumn(2).width = 20;
      ws.getColumn(3).width = 22;
      ws.getColumn(4).width = 20;
      ws.getColumn(5).width = 20;
      ws.getColumn(6).width = 15;
      ws.getColumn(7).width = 20;
      ws.getColumn(8).width = 15;
      ws.getColumn(9).width = 30;

      // Footer
      ws.mergeCells(`A${currentRow}:I${currentRow}`);
      const footerCell = ws.getCell(`A${currentRow}`);
      footerCell.value = "Created by leeasy.id";
      footerCell.font = { italic: true, color: { argb: '555555' }, size: 10 };
      footerCell.alignment = centerAlign;

      // Export
      const buffer = await workbook.xlsx.writeBuffer();
      const fileName = `Laporan_Transaksi_${dateStr.replace(/ /g, "_")}.xlsx`;
      const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      saveAs(blob, fileName);

    } catch (e: any) {
      console.error(e);
      alert("Gagal export excel: " + e.message);
    }
  };

  const highlightText = (text: string, search: string) => {
    if (!search.trim()) return text;

    const regex = new RegExp(`(${search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi');
    const parts = text.split(regex);

    return (
      <span>
        {parts.map((part, index) => {
          const isMatch = regex.test(part);
          regex.lastIndex = 0; // Reset regex state
          return isMatch ? (
            <span key={index} className="bg-yellow-200 text-black font-semibold px-0.5 rounded">
              {part}
            </span>
          ) : (
            <span key={index}>{part}</span>
          );
        })}
      </span>
    );
  };

  useEffect(() => {
    let mounted = true;
    const run = async () => {
      setLoading(true);
      setError(null);
      


      try {
        const url = new URL(typeof window !== 'undefined' ? window.location.origin + "/api/transaction" : "http://localhost/api/transaction");
        if (selectedOutlet !== "all") url.searchParams.set("outlet_id", selectedOutlet);
        if (selectedStatus !== "all") url.searchParams.set("status", selectedStatus);
        const res = await fetch(url.toString(), { cache: "no-store", credentials: "include" });
        const json = await res.json().catch(() => ({}));
        if (res.status === 401) {
          if (mounted) router.push('/login');
          return;
        }
        if (!res.ok) throw new Error(json?.message || `HTTP ${res.status}`);
        let list: Tx[] = Array.isArray(json?.data)
          ? json.data.filter((item: any) => item.status !== 'draft')
          : Array.isArray(json)
            ? json.filter((item: any) => item.status !== 'draft')
            : [];

        if (mounted) setData(list);
      } catch (e: any) {
        console.error("Fetch error:", e);
        if (mounted) {
          setError(e?.message || "Gagal memuat data");
          setData([]);
        }
      } finally {
        if (mounted) setLoading(false);
      }
    };
    run();
    return () => {
      mounted = false;
    };
  }, [selectedOutlet, selectedStatus]);

  // Fetch outlets for filter
  useEffect(() => {
    let mounted = true;
    const loadOutlets = async () => {
      try {
        const res = await fetch('/api/outlet?limit=1000', { cache: 'no-store', credentials: 'include' });
        if (res.status === 401) {
          if (mounted) router.push('/login');
          return;
        }
        const json = await res.json().catch(() => ({}));
        const rows: any[] = Array.isArray(json?.data) ? json.data : Array.isArray(json) ? json : [];
        let opt = rows.map((o) => ({ id: String(o.id), name: o.name || '-' }));

        if (mounted) setOutlets(opt);
      } catch {
        if (mounted) setOutlets([]);
      }
    };
    loadOutlets();
    return () => { mounted = false; };
  }, []);

  const filteredData = useMemo(() => {
    const term = search.trim().toLowerCase();

    let list = data;

    if (term) {
      list = list.filter((t) => {
        const idMatch = (t.order_number || "").toLowerCase().includes(term);
        const legacyIdMatch = (t.id || "").toLowerCase().includes(term);
        const noteMatch = (t.note || "").toLowerCase().includes(term);
        const outletMatch = (t.outlet?.name || "").toLowerCase().includes(term);
        return idMatch || legacyIdMatch || noteMatch || outletMatch;
      });
    }

    if (selectedStatus !== "all") {
      list = list.filter((t) => t.status === selectedStatus);
    }

    if (startDate || endDate) {
      const start = startDate ? new Date(startDate) : null;
      const end = endDate ? new Date(`${endDate}T23:59:59`) : null;
      list = list.filter((t) => {
        const created = new Date(t.created_at);
        if (start && created < start) return false;
        if (end && created > end) return false;
        return true;
      });
    }

    if (selectedPaymentMethod !== "all") {
      list = list.filter((t) => t.payment_method_name === selectedPaymentMethod);
    }

    return list;
  }, [data, search, startDate, endDate, selectedStatus, selectedPaymentMethod]);

  const paymentMethods = useMemo(() => {
    const methods = new Set<string>();
    data.forEach((t) => {
      if (t.payment_method_name) methods.add(t.payment_method_name);
    });
    return Array.from(methods).sort();
  }, [data]);

  // Gunakan useMemo untuk validData
  const validData = useMemo(() => {
    if (selectedStatus === "all") {
      return filteredData.filter((t) => t.status === "success");
    }
    return filteredData;
  }, [filteredData, selectedStatus]);

  const totalTransaksi = filteredData.length;
  const totalNominal = useMemo(
    () => validData.reduce((s, t) => s + Number(t.total_amount || 0), 0),
    [validData]
  );
  const totalItems = useMemo(
    () => filteredData.reduce((s, t) => s + (t.items?.length || 0), 0),
    [filteredData]
  );

  const chartData = useMemo(() => {
    const counts: Record<string, number> = {};
    filteredData.forEach((t) => {
      const method = t.payment_method_name || "Tidak Diketahui";
      counts[method] = (counts[method] || 0) + 1;
    });
    return Object.entries(counts)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);
  }, [filteredData]);

  const trendData = useMemo(() => {
    const dailyMap: Record<string, number> = {};

    // Gunakan filteredData agar KONSISTEN dengan Total Nominal & Tabel
    filteredData.forEach((t) => {
      const dateKey = new Date(t.created_at).toLocaleDateString("en-CA"); // YYYY-MM-DD
      dailyMap[dateKey] = (dailyMap[dateKey] || 0) + Number(t.total_amount || 0);
    });

    // Convert ke array dan sort
    const sortedData = Object.entries(dailyMap)
      .map(([date, total]) => ({
        date, // untuk sorting
        displayDate: new Date(date).toLocaleDateString("id-ID", { day: 'numeric', month: 'short' }),
        total
      }))
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

    return sortedData;
  }, [filteredData]);

  /* PAGINATION STATE */
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  // Reset page when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [search, selectedStatus, selectedOutlet, startDate, endDate, selectedPaymentMethod]);

  const paginatedData = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return filteredData.slice(start, start + itemsPerPage);
  }, [filteredData, currentPage]);

  const totalPages = Math.ceil(filteredData.length / itemsPerPage);

  const COLORS = [
    "#0ea5e9", // Sky 500
    "#10b981", // Emerald 500
    "#f59e0b", // Amber 500
    "#ef4444", // Red 500
    "#8b5cf6", // Violet 500
    "#ec4899", // Pink 500
    "#6366f1", // Indigo 500
  ];

  return (
    <div className="flex flex-col">
      <style jsx global>{`
        .recharts-wrapper path { outline: none !important; }
        .recharts-surface:focus { outline: none !important; }
        .recharts-layer:focus { outline: none !important; }
      `}</style>
      <div className="text-xl font-semibold text-[#1d2430] mb-2">Transaksi</div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
        <div className="bg-white rounded-lg border p-4">
          <div className="text-sm text-[#7a8190]">Total Transaksi</div>
          <div className="text-2xl font-bold text-[#1d2430]">{totalTransaksi}</div>
        </div>
        <div className="bg-white rounded-lg border p-4">
          <div className="text-sm text-[#7a8190]">Total Nominal</div>
          <div className="text-2xl font-bold text-[#1d2430]">{formatRp(totalNominal)}</div>
        </div>
        <div className="bg-white rounded-lg border p-4">
          <div className="text-sm text-[#7a8190]">Dengan Jumlah Item</div>
          <div className="text-2xl font-bold text-[#1d2430]">{totalItems}</div>
        </div>
        <div className="bg-white rounded-lg border p-4">
          <div className="text-sm text-[#7a8190]">Pangsa Dominan</div>
          <div className="text-2xl font-bold text-[#1d2430] truncate" title={chartData[0]?.name}>
            {chartData.length > 0 ? chartData[0].name : "-"}
            <span className="text-xs font-normal text-gray-500 ml-2">
              {chartData.length > 0 ? `(${((chartData[0].value / (totalTransaksi || 1)) * 100).toFixed(1)}%)` : ""}
            </span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-4">
        {/* Pie Chart Section */}
        <div id="chart-pie-card" className="lg:col-span-1 bg-white rounded-xl border border-[#e6eef7] p-5 shadow-sm flex flex-col">
          <div className="text-sm font-semibold text-[#1d2430] mb-4 flex items-center gap-2">
            <span>📊</span> Distribusi Metode Bayar
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-4 h-full">
            {/* Chart Area */}
            <div className="relative w-[180px] h-[180px] flex-shrink-0">
              {/* Center Text */}
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none z-10">
                <span className="text-[10px] text-gray-400 font-medium uppercase tracking-wide">Total</span>
                <span className="text-xl font-bold text-gray-800">{totalTransaksi}</span>
              </div>

              {chartData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={chartData}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={80}
                      paddingAngle={3}
                      dataKey="value"
                      onMouseEnter={(_, index) => setPieIndex(index)}
                      onMouseLeave={() => setPieIndex(undefined)}
                      onClick={(data) => setSelectedMethodDetail(data.name)}
                      className="cursor-pointer outline-none focus:outline-none"
                    >
                      {chartData.map((entry, index) => (
                        <Cell
                          key={`cell-${index}`}
                          fill={COLORS[index % COLORS.length]}
                          stroke={pieIndex === index ? "#fff" : "transparent"}
                          strokeWidth={pieIndex === index ? 2 : 0}
                          style={{
                            outline: 'none',
                            filter: pieIndex === index ? 'drop-shadow(0px 4px 6px rgba(0,0,0,0.15))' : 'none',
                            opacity: pieIndex !== undefined && pieIndex !== index ? 0.6 : 1,
                            transition: 'all 0.3s ease'
                          }}
                          className="transition-all duration-300"
                        />
                      ))}
                    </Pie>
                    <Tooltip
                      cursor={false}
                      contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex items-center justify-center h-full text-gray-300 text-xs italic">
                  No Data
                </div>
              )}
            </div>

            {/* Custom Legend */}
            <div className="flex-1 w-full flex flex-col justify-center gap-2 overflow-y-auto max-h-[200px] pr-1">
              {chartData.map((entry, index) => (
                <div
                  key={index}
                  className={`flex items-center justify-between p-2 rounded-lg cursor-pointer transition-all ${pieIndex === index ? 'bg-gray-50 ring-1 ring-gray-200' : 'hover:bg-gray-50'
                    }`}
                  onMouseEnter={() => setPieIndex(index)}
                  onMouseLeave={() => setPieIndex(undefined)}
                  onClick={() => setSelectedMethodDetail(entry.name)}
                >
                  <div className="flex items-center gap-2 overflow-hidden">
                    <div
                      className="w-3 h-3 rounded-full flex-shrink-0 shadow-sm"
                      style={{ backgroundColor: COLORS[index % COLORS.length] }}
                    />
                    <span className={`text-xs text-gray-600 truncate font-medium ${pieIndex === index ? 'text-gray-900' : ''}`}>
                      {entry.name}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 text-xs">
                    <span className="font-bold text-gray-700">{entry.value}</span>
                    <span className="text-gray-400 w-8 text-right">
                      {((entry.value / totalTransaksi) * 100).toFixed(0)}%
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Search & Filters Placeholder container to maintain height if needed, 
            but we'll move the filters below for better flow if desired. 
            User asked for Pie Chart, putting it side-by-side with something or above. 
            Let's put filters in the remaining 2/3 on desktop or keep them separate.
        */}
        <div className="lg:col-span-2 flex flex-col gap-4">
          <div id="chart-trend-card" className="bg-white border border-[#e6eef7] rounded-xl p-5 shadow-sm flex flex-col h-full w-full">
            <div className="flex items-center justify-between mb-2">
              <div className="text-sm font-semibold text-[#1d2430] flex items-center gap-2">
                <span className="text-lg">📈</span> Tren Pendapatan
              </div>
              <div className="text-xs font-medium px-2 py-1 bg-blue-50 text-blue-700 rounded-lg">
                Rata-rata: {formatRp(totalNominal / (trendData.length || 1))} / Hari
              </div>
            </div>

            <p className="text-xs text-[#7a8190] mb-4">
              Grafik pergerakan omset transaksi harian (Sesuai Filter Tabel).
            </p>

            <div className="flex-1 w-full min-h-[220px]">
              {trendData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={trendData}>
                    <defs>
                      <linearGradient id="colorTotal" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.4} />
                        <stop offset="95%" stopColor="#3b82f6" stopOpacity={0.05} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                    <XAxis
                      dataKey="displayDate"
                      axisLine={false}
                      tickLine={false}
                      tick={{ fontSize: 11, fill: '#94a3b8' }}
                      dy={10}
                      minTickGap={30}
                    />
                    <YAxis
                      hide={false}
                      axisLine={false}
                      tickLine={false}
                      tick={{ fontSize: 11, fill: '#94a3b8' }}
                      tickFormatter={(value) => `${value / 1000}k`}
                      width={40}
                    />
                    <Tooltip
                      contentStyle={{
                        borderRadius: '12px',
                        border: '1px solid rgba(255, 255, 255, 0.8)',
                        boxShadow: '0 8px 32px rgba(0, 0, 0, 0.08)',
                        fontSize: '12px',
                        padding: '12px',
                        backgroundColor: 'rgba(255, 255, 255, 0.85)',
                        backdropFilter: 'blur(8px)'
                      }}
                      itemStyle={{ color: '#2563eb', fontWeight: 600 }}
                      formatter={(value: any) => [formatRp(value), 'Pendapatan']}
                      labelStyle={{ color: '#64748b', marginBottom: '4px', fontSize: '11px', fontWeight: 500 }}
                      cursor={{ stroke: '#93c5fd', strokeWidth: 1, strokeDasharray: '4 4' }}
                    />
                    <Area
                      type="monotone"
                      dataKey="total"
                      stroke="#3b82f6"
                      strokeWidth={3}
                      fillOpacity={1}
                      fill="url(#colorTotal)"
                      animationDuration={1500}
                      activeDot={{ r: 6, stroke: '#fff', strokeWidth: 2, fill: '#3b82f6' }}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex flex-col items-center justify-center text-center">
                  <div className="w-12 h-12 bg-blue-50/50 rounded-full flex items-center justify-center mb-2">
                    <span className="text-xl opacity-50 text-blue-400">📉</span>
                  </div>
                  <span className="text-sm text-gray-400 italic">Data tren belum tersedia</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-[#e6eef7] p-5 mb-4 shadow-sm">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-4">
          {/* Search */}
          <div className="lg:col-span-3">
            <label className="block text-xs font-medium text-[#7a8190] mb-1.5">Pencarian</label>
            <div className="h-10 px-3 rounded-lg bg-[#f8fafc] border border-[#e2e8f0] flex items-center gap-2 focus-within:ring-2 focus-within:ring-[#1283e3]/20 focus-within:border-[#1283e3] transition-all">
              <span className="text-[#94a3b8]">🔍</span>
              <input
                placeholder="Cari No. Order / Keterangan / Outlet"
                className="bg-transparent outline-none flex-1 h-full text-sm text-[#1e293b] placeholder:text-[#94a3b8]"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onFocus={() => setIsSearchFocused(true)}
                onBlur={() => setIsSearchFocused(false)}
              />
            </div>
          </div>

          {/* Date Range */}
          <div className="lg:col-span-4">
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-xs font-medium text-[#7a8190]">Periode Transaksi</label>
              {(startDate || endDate) && (
                <button
                  onClick={() => { setStartDate(""); setEndDate(""); }}
                  className="text-[10px] text-blue-600 hover:text-blue-800 hover:underline cursor-pointer font-medium"
                >
                  Reset Tanggal
                </button>
              )}
            </div>
            <div className="flex items-center gap-2">
              <input
                type="date"
                className="w-full h-10 px-3 rounded-lg bg-[#f8fafc] border border-[#e2e8f0] text-sm text-[#1e293b] outline-none focus:ring-2 focus:ring-[#1283e3]/20 focus:border-[#1283e3] transition-all"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
              <span className="text-[#94a3b8] text-sm">-</span>
              <input
                type="date"
                className="w-full h-10 px-3 rounded-lg bg-[#f8fafc] border border-[#e2e8f0] text-sm text-[#1e293b] outline-none focus:ring-2 focus:ring-[#1283e3]/20 focus:border-[#1283e3] transition-all"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
              />
            </div>
          </div>

          {/* Filters Row */}
          <div className="lg:col-span-5 grid grid-cols-2 sm:grid-cols-4 gap-2">
            {/* Outlet */}
            <div className="relative z-50">
              <label className="block text-xs font-medium text-[#7a8190] mb-1.5">Outlet</label>
              <SearchableSelect
                options={outlets}
                value={selectedOutlet}
                onChange={setSelectedOutlet}
                placeholder="Semua"
              />
            </div>

            {/* Status */}
            <div>
              <label className="block text-xs font-medium text-[#7a8190] mb-1.5">Status</label>
              <select
                className="w-full h-10 px-2 rounded-lg bg-[#f8fafc] border border-[#e2e8f0] text-sm text-[#1e293b] outline-none focus:ring-2 focus:ring-[#1283e3]/20 focus:border-[#1283e3] transition-all"
                value={selectedStatus}
                onChange={(e) => setSelectedStatus(e.target.value)}
              >
                <option value="all">Semua</option>
                <option value="success">Sukses</option>
                <option value="cancelled">Batal</option>
                <option value="failed">Gagal</option>
              </select>
            </div>

            {/* Payment Method */}
            <div>
              <label className="block text-xs font-medium text-[#7a8190] mb-1.5">Metode Bayar</label>
              <select
                className="w-full h-10 px-2 rounded-lg bg-[#f8fafc] border border-[#e2e8f0] text-sm text-[#1e293b] outline-none focus:ring-2 focus:ring-[#1283e3]/20 focus:border-[#1283e3] transition-all"
                value={selectedPaymentMethod}
                onChange={(e) => setSelectedPaymentMethod(e.target.value)}
              >
                <option value="all">Semua</option>
                {paymentMethods.map((pm) => (
                  <option key={pm} value={pm}>
                    {pm}
                  </option>
                ))}
              </select>
            </div>

            {/* Export Button */}
            <div>
              <label className="block text-xs font-medium text-transparent mb-1.5">.</label>
              <button
                onClick={handleExportExcel}
                className="w-full h-10 px-2 rounded-lg bg-green-50 text-green-600 border border-green-200 text-sm font-semibold hover:bg-green-100 transition-colors flex items-center justify-center gap-1 cursor-pointer"
                title="Export Data ke Excel"
              >
                <span>📊 Excel</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-[#e6eef7] bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <div className="min-w-[720px]">
            <table className="w-full">
              <thead>
                <tr className="text-[#1d2430] font-medium border-b border-[#eef2f7] text-sm">
                  <th className="px-4 py-3 text-center w-[14%]">No. Order</th>
                  <th className="px-4 py-3 text-center w-[14%]">Waktu</th>
                  <th className="px-4 py-3 text-center w-[20%]">Keterangan</th>
                  <th className="px-4 py-3 text-center w-[14%]">Outlet</th>
                  <th className="px-4 py-3 text-center pr-2 w-[14%]">Status</th>
                  <th className="px-4 py-3 text-center pr-2 w-[14%]">Metode</th>
                  <th className="px-4 py-3 text-center pr-2 w-[20%]">Total</th>
                </tr>
              </thead>
              <tbody>
                {loading && (
                  <tr>
                    <td colSpan={7} className="p-8 text-center text-[#7a8190]">Memuat Data Transaksi...</td>
                  </tr>
                )}
                {!loading && error && (
                  <tr>
                    <td colSpan={7} className="p-8 text-center text-red-600">
                      {error} {" "}
                      <a href="/login" className="underline">Login</a>
                    </td>
                  </tr>
                )}
                {!loading && !error && filteredData.length === 0 && (
                  <tr>
                    <td colSpan={7} className="p-8 text-center text-[#7a8190]">
                      Data Transaksi Tidak di Temukan
                    </td>
                  </tr>
                )}
                {!loading && !error && paginatedData.length > 0 && (
                  paginatedData.map((t) => (
                    <tr
                      key={t.id}
                      onClick={() => setDetail(t)}
                      className="border-b border-[#eef2f7] text-sm text-center hover:bg-[#f9fbff] cursor-pointer"
                    >
                      <td className="px-4 py-3 truncate text-center" title={t.order_number || "-"}>
                        {isSearchFocused && search ? highlightText(t.order_number || "-", search) : (t.order_number || "-")}
                      </td>
                      <td className="px-4 py-3 text-center">{isSearchFocused && search ? highlightText(new Date(t.created_at).toLocaleString("id-ID"), search) : new Date(t.created_at).toLocaleString("id-ID")}</td>
                      <td className="px-4 py-3 text-center text-[#525a69] truncate">{isSearchFocused && search ? highlightText(t.note || "-", search) : (t.note || "-")}</td>
                      <td className="px-4 py-3 text-center truncate" title={t.outlet?.name || t.outlet?.id || "-"}>
                        {isSearchFocused && search ? highlightText(t.outlet?.name || "-", search) : (t.outlet?.name || "-")}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold
                            ${t.status === "success" ? "bg-green-50 text-green-600" :
                              t.status === "cancelled" ? "bg-red-50 text-red-600" :
                                t.status === "draft" ? "bg-gray-50 text-gray-600" :
                                  "bg-yellow-50 text-yellow-600"
                            }`}
                        >
                          {t.status === "success" ? "Sukses" :
                            t.status === "cancelled" ? "Batal" :
                              t.status === "draft" ? "Draft" :
                                t.status === "failed" ? "Gagal" : t.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center text-[#525a69]">{t.payment_method_name || "-"}</td>
                      <td className="px-4 py-3 text-center font-medium text-[#1d2430]">{formatRp(t.total_amount)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* PAGINATION CONTROLS */}
        {!loading && !error && filteredData.length > 0 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-[#eef2f7] bg-gray-50/50">
            <div className="text-sm text-gray-500">
              Menampilkan {((currentPage - 1) * itemsPerPage) + 1} - {Math.min(currentPage * itemsPerPage, filteredData.length)} dari {filteredData.length} data
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="px-3 py-1 text-xs rounded border bg-white disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50 transition-colors text-gray-700"
              >
                Prev
              </button>
              <div className="flex items-center gap-1">
                {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                  let pageNum = i + 1;
                  if (totalPages > 5) {
                     if(currentPage > 3) pageNum = currentPage - 2 + i;
                     if(pageNum > totalPages) pageNum = totalPages - (4 - i); 
                     // Fix negative page nums if currentPage is near end but totalPages huge
                     if(pageNum < 1) pageNum = i + 1; 
                  }
                  
                  return (
                    <button
                      key={pageNum}
                      onClick={() => setCurrentPage(pageNum)}
                      className={`w-7 h-7 flex items-center justify-center rounded text-xs border transition-colors
                        ${currentPage === pageNum 
                          ? "bg-blue-600 text-white border-blue-600" 
                          : "bg-white text-gray-700 border-gray-200 hover:bg-gray-50"}`}
                    >
                      {pageNum}
                    </button>
                  );
                })}
              </div>
              <button
                onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
                className="px-3 py-1 text-xs rounded border bg-white disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50 transition-colors text-gray-700"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {detail && (
        <div
          className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
          onClick={() => setDetail(null)}
        >
          <div
            className="bg-white rounded-xl w-full max-w-3xl max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4 border-b">
              <div className="font-semibold text-lg">Detail Transaksi</div>
              <button
                className="px-3 py-1.5 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-600 text-sm font-medium transition-colors"
                onClick={() => setDetail(null)}
              >
                Tutup
              </button>
            </div>

            <div className="p-5 space-y-3 text-sm">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <div className="text-[#7a8190]">No. Order</div>
                  <div className="font-medium">{detail.order_number || "-"}</div>
                </div>
                <div>
                  <div className="text-[#7a8190]">Waktu</div>
                  <div className="font-medium">{new Date(detail.created_at).toLocaleString("id-ID")}</div>
                </div>
                <div>
                  <div className="text-[#7a8190]">Pelanggan</div>
                  <div className="font-medium">{detail.customer?.name || "-"}</div>
                </div>
                <div>
                  <div className="text-[#7a8190]">Outlet</div>
                  <div className="font-medium">{detail.outlet?.name || "-"}</div>
                </div>
                <div>
                  <div className="text-[#7a8190]">Metode</div>
                  <div className="font-medium">{detail.payment_method_name || "-"}</div>
                </div>
              </div>

              <div>
                <div className="text-[#1d2430] font-semibold mb-2">Produk</div>

                {/* Group items by order_type */}
                {(() => {
                  const items = detail?.items || [];
                  const dineInItems = items.filter((it: any) => it.order_type === 'DINE_IN');
                  const takeAwayItems = items.filter((it: any) => it.order_type === 'TAKE_AWAY');

                  const renderProductTable = (tableItems: any[], title: string, bgColor: string) => {
                    if (tableItems.length === 0) return null;

                    return (
                      <div className="mb-4">
                        <h5 className="font-semibold text-gray-800 mb-2 flex items-center gap-2">
                          <span className={`px-2 py-1 rounded text-sm font-semibold ${bgColor}`}>
                            {title}
                          </span>
                          <span className="text-xs text-gray-500">
                            ({tableItems.length} produk)
                          </span>
                        </h5>
                        <div className="overflow-x-auto bg-white border border-gray-100 shadow-sm">
                          <table className="w-full text-sm text-left">
                            <thead className="bg-gray-100 text-gray-700">
                              <tr>
                                <th className="p-2 border text-center w-[6%]">No</th>
                                <th className="p-2 border text-left w-[25%]">Nama Produk</th>
                                <th className="p-2 border text-center w-[12%]">Tipe</th>
                                <th className="p-2 border text-right w-[15%]">Harga</th>
                                <th className="p-2 border text-center w-[10%]">Qty</th>
                                <th className="p-2 border text-right w-[13%]">Discount</th>
                                <th className="p-2 border text-ccenter w-[24%]">Total</th>
                              </tr>
                            </thead>
                            <tbody className="bg-gray-50 text-gray-700">
                              {tableItems.map((it: any, i: number) => (
                                <tr
                                  key={i}
                                  className="border-t hover:bg-blue-50/60 transition-colors"
                                >
                                  <td className="p-2 border text-center font-semibold w-[6%]">{i + 1}.</td>
                                  <td className="p-2 border text-left w-[32%]">
                                    {it.menu_name || "-"}
                                  </td>
                                  <td className="p-2 border text-center w-[12%]">
                                    <span className={`px-2 py-1 rounded text-xs font-medium ${it.item_type === 'PROMO'
                                      ? 'bg-yellow-100 text-yellow-800'
                                      : 'bg-green-100 text-green-800'
                                      }`}>
                                      {it.item_type || "-"}
                                    </span>
                                  </td>
                                  <td className="p-2 border text-right w-[15%]">{formatRp(it.unit_price)}</td>
                                  <td className="p-2 border text-center w-[10%]">{Number(it.qty || 0)}</td>
                                  <td className="p-2 border text-right w-[13%]">{formatRp(it.discount || 0)}</td>
                                  <td className="p-2 border text-right w-[20%] font-semibold">{formatRp(it.line_total)}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    );
                  };

                  return (
                    <>
                      {renderProductTable(dineInItems, 'Dine In', 'bg-orange-100 text-orange-800')}
                      {renderProductTable(takeAwayItems, 'Take Away', 'bg-blue-100 text-blue-800')}
                    </>
                  );
                })()}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="px-3 py-2 bg-linear-to-r from-blue-50 via-indigo-50 to-purple-50 rounded-xl border border-indigo-100 flex flex-col sm:flex-row sm:items-center sm:justify-between text-sm sm:col-span-2 shadow-sm">
                  <div className="flex items-center gap-2">
                    <span className="hidden sm:inline-flex items-center justify-center w-8 h-8 rounded-full bg-white shadow text-xs font-semibold text-blue-600">
                      Rp
                    </span>
                    <span className="font-semibold text-gray-700">
                      Harga Total:
                    </span>
                  </div>
                  <span className="mt-2 sm:mt-0 font-bold text-gray-900 text-right">
                    {(() => {
                      const subtotal = Number(detail.total_amount || 0);
                      const discount = 0; // Tidak ada discount di dashboard
                      const totalAfter = Math.max(0, subtotal - discount);

                      if (discount > 0) {
                        return (
                          <span className="flex flex-col items-end">
                            <span className="text-xs text-gray-500 line-through">
                              {formatRp(subtotal)}
                            </span>
                            <span>{formatRp(totalAfter)}</span>
                          </span>
                        );
                      }

                      return <span>{formatRp(totalAfter)}</span>;
                    })()}
                  </span>
                </div>
                <div className="px-3 py-2 bg-linear-to-r from-green-50 via-emerald-50 to-teal-50 rounded-xl border border-green-100 flex flex-col sm:flex-row sm:items-center sm:justify-between text-sm shadow-sm">
                  <div className="flex items-center gap-2">
                    <span className="hidden sm:inline-flex items-center justify-center w-8 h-8 rounded-full bg-white shadow text-xs font-semibold text-green-600">
                      💰
                    </span>
                    <span className="font-semibold text-gray-700">
                      Uang yang Diberikan:
                    </span>
                  </div>
                  <span className="mt-2 sm:mt-0 font-bold text-gray-900 text-right">
                    {formatRp(detail.paid_amount || 0)}
                  </span>
                </div>
                <div className="px-3 py-2 bg-linear-to-r from-orange-50 via-amber-50 to-yellow-50 rounded-xl border border-orange-100 flex flex-col sm:flex-row sm:items-center sm:justify-between text-sm shadow-sm">
                  <div className="flex items-center gap-2">
                    <span className="hidden sm:inline-flex items-center justify-center w-8 h-8 rounded-full bg-white shadow text-xs font-semibold text-orange-600">
                      🔄
                    </span>
                    <span className="font-semibold text-gray-700">
                      Kembalian:
                    </span>
                  </div>
                  <span className="mt-2 sm:mt-0 font-bold text-gray-900 text-right">
                    {formatRp(detail.change_amount || 0)}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
      {selectedMethodDetail && (
        <div
          className="fixed inset-0 bg-black/50 flex items-center justify-center z-[45] p-4"
          onClick={() => setSelectedMethodDetail(null)}
        >
          <div
            className="bg-white rounded-xl w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header Modal */}
            <div className="flex items-center justify-between px-6 py-4 border-b bg-gray-50/50">
              <div>
                <div className="text-xs font-bold text-blue-600 uppercase tracking-wider mb-1">Detail Metode Bayar</div>
                <div className="font-bold text-xl text-gray-800">
                  {selectedMethodDetail}
                </div>
              </div>
              <button
                className="w-8 h-8 rounded-full bg-gray-100 hover:bg-gray-200 flex items-center justify-center transition-colors"
                onClick={() => setSelectedMethodDetail(null)}
              >
                ✕
              </button>
            </div>

            {/* Content Logic */}
            {(() => {
              // Filter data khusus metode ini
              const methodTxs = filteredData.filter(t =>
                (t.payment_method_name || "Tidak Diketahui") === selectedMethodDetail
              );

              const methodTotal = methodTxs.reduce((acc, curr) => acc + Number(curr.total_amount || 0), 0);
              const methodCount = methodTxs.length;
              const successCount = methodTxs.filter(t => t.status === 'success').length;

              return (
                <div className="flex flex-col h-full overflow-hidden">
                  {/* Summary Cards Mini */}
                  <div className="grid grid-cols-3 gap-4 p-6 bg-white border-b border-gray-100">
                    <div className="bg-blue-50/50 border border-blue-100 p-3 rounded-xl">
                      <div className="text-xs text-blue-600 font-medium mb-1">Total Masuk</div>
                      <div className="text-lg font-bold text-gray-900">{formatRp(methodTotal)}</div>
                    </div>
                    <div className="bg-purple-50/50 border border-purple-100 p-3 rounded-xl">
                      <div className="text-xs text-purple-600 font-medium mb-1">Jumlah Transaksi</div>
                      <div className="text-lg font-bold text-gray-900">{methodCount} <span className="text-xs font-normal text-gray-500">order</span></div>
                    </div>
                    <div className="bg-emerald-50/50 border border-emerald-100 p-3 rounded-xl">
                      <div className="text-xs text-emerald-600 font-medium mb-1">Sukses Rate</div>
                      <div className="text-lg font-bold text-gray-900">
                        {methodCount > 0 ? ((successCount / methodCount) * 100).toFixed(0) : 0}%
                      </div>
                    </div>
                  </div>

                  {/* Table List */}
                  <div className="flex-1 overflow-y-auto p-0">
                    <table className="w-full text-sm text-left">
                      <thead className="text-xs text-gray-500 uppercase bg-gray-50/50 sticky top-0 backdrop-blur-sm z-10">
                        <tr>
                          <th className="px-6 py-3 font-medium">Tanggal</th>
                          <th className="px-6 py-3 font-medium">No. Order</th>
                          <th className="px-6 py-3 font-medium">Customer</th>
                          <th className="px-6 py-3 font-medium text-center">Status</th>
                          <th className="px-6 py-3 font-medium text-right">Total</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {methodTxs.length > 0 ? (
                          methodTxs.map((t) => (
                            <tr
                              key={t.id}
                              className="hover:bg-blue-50/40 cursor-pointer transition-colors"
                              onClick={() => setDetail(t)} // Buka detail single transaction
                            >
                              <td className="px-6 py-3 font-mono text-gray-600 text-xs">
                                {new Date(t.created_at).toLocaleDateString("id-ID", { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                              </td>
                              <td className="px-6 py-3 font-medium text-gray-900">{t.order_number}</td>
                              <td className="px-6 py-3 text-gray-600">{t.customer?.name || "-"}</td>
                              <td className="px-6 py-3 text-center">
                                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide ${t.status === 'success' ? 'bg-green-100 text-green-700' :
                                  t.status === 'cancelled' ? 'bg-red-100 text-red-700' :
                                    'bg-gray-100 text-gray-700'
                                  }`}>
                                  {t.status}
                                </span>
                              </td>
                              <td className="px-6 py-3 text-right font-medium text-gray-900">{formatRp(t.total_amount)}</td>
                            </tr>
                          ))
                        ) : (
                          <tr>
                            <td colSpan={5} className="px-6 py-8 text-center text-gray-400 italic">
                              Tidak ada transaksi untuk metode ini
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                  <div className="p-4 border-t bg-gray-50 text-center text-xs text-gray-400">
                    Klik pada baris untuk melihat detail item produk
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      )}
    </div>
  );
}
