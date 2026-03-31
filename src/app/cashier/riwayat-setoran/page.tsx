"use client";

import { useEffect, useMemo, useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, Legend } from "recharts";
import * as XLSX from 'xlsx-js-style';
import { saveAs } from 'file-saver';
import { Eye, Download, ChevronLeft, ChevronRight } from "lucide-react";

type CashLedgerEntry = {
  id: string;
  outlet_id: string;
  cash_ledger_category_id: string;
  amount: number;
  description: string;
  file_attachment: string | null;
  source_type: string | null;
  report_number: string | null;
  created_at: string;
  updated_at: string;
  outlet?: { id: string; name: string; code: string };
  category?: { id: string; name: string; type: "in" | "out" };
  receiver_name?: string;
  status?: string;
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

const COLORS = ["#3b82f6", "#10b981", "#f59e0b", "#ef4444", "#8b5cf6", "#ec4899"];

export default function RiwayatSetoranPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<CashLedgerEntry[]>([]);
  const [outlets, setOutlets] = useState<Array<{ id: string; name: string }>>([]);
  const [categories, setCategories] = useState<Array<{ id: string; name: string; type: string }>>([]);
  const [selectedOutlet, setSelectedOutlet] = useState<string>("all");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [search, setSearch] = useState<string>("");
  const [startDate, setStartDate] = useState<string>("");
  const [endDate, setEndDate] = useState<string>("");
  const [currentPage, setCurrentPage] = useState(1);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [showPreview, setShowPreview] = useState(false);
  const [exporting, setExporting] = useState(false);
  const itemsPerPage = 10;
  const router = useRouter();

  const formatRp = (n: number | string | null | undefined) =>
    `Rp ${Number(n || 0).toLocaleString("id-ID", { maximumFractionDigits: 0 })}`;

  const formatDate = (dateStr: string) => {
    try {
      return new Date(dateStr).toLocaleString("id-ID", {
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {
      return dateStr;
    }
  };

  // Fetch initial data
  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        const [cashRes, outletsRes, categoriesRes] = await Promise.all([
          fetch("/api/cash-ledger?scope=global", { cache: "no-store" }),
          fetch("/api/outlet", { cache: "no-store" }),
          fetch("/api/cash-ledger-category", { cache: "no-store" }),
        ]);

        if (!cashRes.ok) throw new Error("Failed to fetch cash ledger");
        if (!outletsRes.ok) throw new Error("Failed to fetch outlets");
        if (!categoriesRes.ok) throw new Error("Failed to fetch categories");

        const cashData = await cashRes.json();
        const outletsData = await outletsRes.json();
        const categoriesData = await categoriesRes.json();

        setData(cashData.data || []);
        setOutlets(outletsData.data || []);
        setCategories(categoriesData.data || []);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Unknown error");
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  // Filter data
  const filteredData = useMemo(() => {
    return data.filter((item) => {
      const matchOutlet = selectedOutlet === "all" || item.outlet_id === selectedOutlet;
      const matchCategory = selectedCategory === "all" || item.cash_ledger_category_id === selectedCategory;
      const matchSearch = !search || 
        item.description.toLowerCase().includes(search.toLowerCase()) ||
        item.outlet?.name.toLowerCase().includes(search.toLowerCase()) ||
        item.receiver_name?.toLowerCase().includes(search.toLowerCase());
      
      let matchDate = true;
      if (startDate || endDate) {
        const itemDate = new Date(item.created_at).getTime();
        if (startDate) matchDate &&= itemDate >= new Date(startDate).getTime();
        if (endDate) matchDate &&= itemDate <= new Date(endDate + "T23:59:59").getTime();
      }

      return matchOutlet && matchCategory && matchSearch && matchDate;
    });
  }, [data, selectedOutlet, selectedCategory, search, startDate, endDate]);

  // Pie chart data - group by category
  const pieData = useMemo(() => {
    const grouped = new Map<string, number>();
    filteredData.forEach((item) => {
      const categoryName = item.category?.name || "Unknown";
      grouped.set(categoryName, (grouped.get(categoryName) || 0) + item.amount);
    });
    return Array.from(grouped, ([name, value]) => ({ name, value }));
  }, [filteredData]);

  // Pagination
  const totalPages = Math.ceil(filteredData.length / itemsPerPage);
  const paginatedData = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return filteredData.slice(start, start + itemsPerPage);
  }, [filteredData, currentPage]);

  // Export to Excel
  const handleExport = async () => {
    try {
      setExporting(true);
      const workbook = XLSX.utils.book_new();
      
      // Summary sheet
      const summaryData = [
        ["RIWAYAT SETORAN KAS"],
        [],
        ["Periode", `${startDate || "Semua"} - ${endDate || "Semua"}`],
        ["Total Entri", filteredData.length],
        ["Total Amount", formatRp(filteredData.reduce((s, i) => s + i.amount, 0))],
        [],
      ];

      const summarySheet = XLSX.utils.aoa_to_sheet(summaryData);
      summarySheet["!cols"] = [{ wch: 20 }, { wch: 30 }];
      XLSX.utils.book_append_sheet(workbook, summarySheet, "Summary");

      // Detail sheet
      const detailData = [
        ["Tanggal-Jam", "Outlet", "Kategori", "Amount", "Deskripsi", "Penerima", "Status"],
        ...filteredData.map((item) => [
          formatDate(item.created_at),
          item.outlet?.name || "-",
          item.category?.name || "-",
          formatRp(item.amount),
          item.description || "-",
          item.receiver_name || "-",
          item.status || "-",
        ]),
      ];

      const detailSheet = XLSX.utils.aoa_to_sheet(detailData);
      detailSheet["!cols"] = [
        { wch: 20 },
        { wch: 20 },
        { wch: 20 },
        { wch: 15 },
        { wch: 30 },
        { wch: 20 },
        { wch: 15 },
      ];
      XLSX.utils.book_append_sheet(workbook, detailSheet, "Detail");

      XLSX.writeFile(workbook, `Riwayat_Setoran_${new Date().toISOString().slice(0, 10)}.xlsx`);
    } catch (err) {
      console.error("Export error:", err);
    } finally {
      setExporting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin w-12 h-12 border-4 border-gray-300 border-t-blue-600 rounded-full mx-auto mb-4"></div>
          <p className="text-gray-600">Memuat data...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-6">
          <h1 className="text-3xl font-bold text-gray-900">Riwayat Setoran</h1>
          <p className="text-gray-600 mt-1">Kelola data kas masuk, kas keluar, dan setoran tunai</p>
        </div>

        {/* Filters */}
        <div className="bg-white rounded-lg shadow-sm p-6 mb-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Kategori</label>
              <SearchableSelect
                options={[...categories.map((c) => ({ id: c.id, name: c.name }))]}
                value={selectedCategory}
                onChange={setSelectedCategory}
                placeholder="Pilih kategori..."
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Outlet</label>
              <SearchableSelect
                options={outlets}
                value={selectedOutlet}
                onChange={setSelectedOutlet}
                placeholder="Pilih outlet..."
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Dari Tanggal</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => {
                  setStartDate(e.target.value);
                  setCurrentPage(1);
                }}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Sampai Tanggal</label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => {
                  setEndDate(e.target.value);
                  setCurrentPage(1);
                }}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
          </div>

          {/* Search Bar */}
          <div className="mt-4">
            <input
              type="text"
              placeholder="Cari berdasarkan outlet, deskripsi, atau penerima..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>

          {/* Actions */}
          <div className="mt-4 flex justify-end gap-2">
            <button
              onClick={() => {
                setSelectedCategory("all");
                setSelectedOutlet("all");
                setSearch("");
                setStartDate("");
                setEndDate("");
                setCurrentPage(1);
              }}
              className="px-4 py-2 bg-gray-300 text-gray-700 rounded-lg hover:bg-gray-400 text-sm font-medium transition"
            >
              Reset Filter
            </button>
            <button
              onClick={handleExport}
              disabled={exporting || filteredData.length === 0}
              className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 text-sm font-medium transition flex items-center gap-2 disabled:opacity-50"
            >
              <Download size={16} />
              {exporting ? "Mengekspor..." : "Export Excel"}
            </button>
          </div>
        </div>

        {/* Pie Chart */}
        {pieData.length > 0 && (
          <div className="bg-white rounded-lg shadow-sm p-6 mb-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Breakdown Berdasarkan Kategori</h2>
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie
                  data={pieData}
                  cx="50%"
                  cy="50%"
                  labelLine={false}
                  label={({ name, value }) => `${name}: ${formatRp(value)}`}
                  outerRadius={100}
                  fill="#8884d8"
                  dataKey="value"
                >
                  {pieData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={(value: any) => formatRp(typeof value === 'number' ? value : 0)} />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        )}

        {/* Table */}
        <div className="bg-white rounded-lg shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="bg-gray-100 border-b border-gray-200">
                  <th className="px-6 py-3 text-left text-sm font-semibold text-gray-700">Tanggal-Jam</th>
                  <th className="px-6 py-3 text-left text-sm font-semibold text-gray-700">Outlet</th>
                  <th className="px-6 py-3 text-left text-sm font-semibold text-gray-700">Kategori</th>
                  <th className="px-6 py-3 text-left text-sm font-semibold text-gray-700">Penerima</th>
                  <th className="px-6 py-3 text-left text-sm font-semibold text-gray-700">Amount</th>
                  <th className="px-6 py-3 text-left text-sm font-semibold text-gray-700">Deskripsi</th>
                  <th className="px-6 py-3 text-left text-sm font-semibold text-gray-700">Bukti</th>
                  <th className="px-6 py-3 text-left text-sm font-semibold text-gray-700">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {paginatedData.length > 0 ? (
                  paginatedData.map((item, idx) => (
                    <tr key={item.id} className={`border-b border-gray-200 ${idx % 2 === 0 ? "bg-white" : "bg-gray-50"} hover:bg-blue-50`}>
                      <td className="px-6 py-3 text-sm text-gray-700">{formatDate(item.created_at)}</td>
                      <td className="px-6 py-3 text-sm text-gray-700">{item.outlet?.name || "-"}</td>
                      <td className="px-6 py-3 text-sm text-gray-700">
                        <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                          item.category?.type === "in" ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"
                        }`}>
                          {item.category?.name || "-"}
                        </span>
                      </td>
                      <td className="px-6 py-3 text-sm text-gray-700">{item.receiver_name || "-"}</td>
                      <td className="px-6 py-3 text-sm font-semibold text-gray-900">{formatRp(item.amount)}</td>
                      <td className="px-6 py-3 text-sm text-gray-600 max-w-xs truncate">{item.description || "-"}</td>
                      <td className="px-6 py-3 text-sm text-center">
                        {item.file_attachment ? (
                          <button
                            onClick={() => {
                              setPreviewImage(item.file_attachment);
                              setShowPreview(true);
                            }}
                            className="text-blue-600 hover:text-blue-800 font-medium text-xs"
                          >
                            Lihat
                          </button>
                        ) : (
                          <span className="text-gray-400 text-xs">-</span>
                        )}
                      </td>
                      <td className="px-6 py-3 text-sm text-center">
                        <Eye size={16} className="text-blue-600 cursor-pointer" />
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={8} className="px-6 py-8 text-center text-gray-500">
                      Tidak ada data
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="px-6 py-4 bg-gray-50 border-t border-gray-200 flex items-center justify-between">
              <button
                onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
                disabled={currentPage === 1}
                className="px-3 py-1 rounded border border-gray-300 text-sm text-gray-700 hover:bg-gray-100 disabled:opacity-50"
              >
                <ChevronLeft size={16} />
              </button>
              <span className="text-sm text-gray-600">
                Halaman {currentPage} dari {totalPages}
              </span>
              <button
                onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
                disabled={currentPage === totalPages}
                className="px-3 py-1 rounded border border-gray-300 text-sm text-gray-700 hover:bg-gray-100 disabled:opacity-50"
              >
                <ChevronRight size={16} />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Image Preview Modal */}
      {showPreview && previewImage && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg max-w-2xl w-full">
            <div className="p-4 border-b border-gray-200 flex justify-between items-center">
              <h3 className="text-lg font-semibold">Bukti Setoran</h3>
              <button
                onClick={() => setShowPreview(false)}
                className="text-gray-500 hover:text-gray-700 text-2xl"
              >
                ×
              </button>
            </div>
            <div className="p-4 flex items-center justify-center bg-gray-100 min-h-96">
              <img
                src={previewImage}
                alt="Bukti setoran"
                className="max-w-full max-h-96 object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
