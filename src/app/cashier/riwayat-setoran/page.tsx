"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, Legend } from "recharts";
import * as XLSX from "xlsx-js-style";
import { Download, ChevronLeft, ChevronRight } from "lucide-react";

type RawCashLedger = {
  id: string;
  outlet_id: string;
  cash_ledger_category_id: string;
  amount: number;
  description: string | null;
  file_attachment: string | null;
  source_type: string | null;
  report_number: string | null;
  created_at: string;
  updated_at: string;
  outlet_name: string | null;
  category_name: string | null;
  category_type: "in" | "out" | null;
};

type ParsedMeta = {
  note: string;
  receiver_name: string;
  keeper_name: string;
};

type SetoranJenis = "all" | "in" | "out" | "deposit";

interface SearchableSelectProps {
  options: { id: string; name: string }[];
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
}

const COLORS = ["#16a34a", "#ef4444"];

const SearchableSelect = ({
  options,
  value,
  onChange,
  placeholder = "Pilih...",
}: SearchableSelectProps) => {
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
        className="w-full h-10 px-2 rounded-lg bg-[#f8fafc] border border-[#e2e8f0] text-sm text-[#1e293b] flex items-center justify-between cursor-pointer"
        onClick={() => setIsOpen(!isOpen)}
      >
        <span className="truncate">
          {value === "all" ? "Semua" : selectedOption ? selectedOption.name : placeholder}
        </span>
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
              className={`px-3 py-2 text-sm cursor-pointer hover:bg-blue-50 ${
                value === "all" ? "bg-blue-50 text-blue-600 font-medium" : "text-gray-700"
              }`}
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
                  className={`px-3 py-2 text-sm cursor-pointer hover:bg-blue-50 ${
                    value === opt.id ? "bg-blue-50 text-blue-600 font-medium" : "text-gray-700"
                  }`}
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

function parseSetoranMeta(description: string | null | undefined): ParsedMeta {
  const raw = String(description || "").trim();
  if (!raw) return { note: "", receiver_name: "", keeper_name: "" };

  const marker = "SETORAN_TUNAI_META::";
  if (raw.startsWith(marker)) {
    const payload = raw.slice(marker.length);
    try {
      const parsed = JSON.parse(payload);
      return {
        note: String(parsed?.note || ""),
        receiver_name: String(parsed?.receiver_name || ""),
        keeper_name: String(parsed?.keeper_name || ""),
      };
    } catch {
      return { note: raw, receiver_name: "", keeper_name: "" };
    }
  }

  return { note: raw, receiver_name: "", keeper_name: "" };
}

function classifyJenis(row: RawCashLedger): SetoranJenis {
  const source = String(row.source_type || "").toLowerCase();
  if (row.category_type === "out" && source.includes("setoran")) return "deposit";
  if (row.category_type === "in") return "in";
  if (row.category_type === "out") return "out";
  return "all";
}

export default function RiwayatSetoranPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<RawCashLedger[]>([]);
  const [outlets, setOutlets] = useState<Array<{ id: string; name: string }>>([]);
  const [selectedOutlet, setSelectedOutlet] = useState<string>("all");
  const [selectedJenis, setSelectedJenis] = useState<SetoranJenis>("all");
  const [search, setSearch] = useState<string>("");
  const [startDate, setStartDate] = useState<string>("");
  const [endDate, setEndDate] = useState<string>("");
  const [currentPage, setCurrentPage] = useState(1);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [showPreview, setShowPreview] = useState(false);
  const [exporting, setExporting] = useState(false);
  const itemsPerPage = 10;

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

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        const [cashRes, outletsRes] = await Promise.all([
          fetch("/api/cash-ledger?scope=global", { cache: "no-store" }),
          fetch("/api/outlet", { cache: "no-store" }),
        ]);

        if (!cashRes.ok) throw new Error("Failed to fetch cash ledger");
        if (!outletsRes.ok) throw new Error("Failed to fetch outlets");

        const cashJson = await cashRes.json();
        const outletsJson = await outletsRes.json();

        setData(Array.isArray(cashJson?.data) ? cashJson.data : []);
        setOutlets(Array.isArray(outletsJson?.data) ? outletsJson.data : []);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Unknown error");
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  const filteredData = useMemo(() => {
    return data.filter((item) => {
      const meta = parseSetoranMeta(item.description);
      const jenis = classifyJenis(item);

      const matchOutlet = selectedOutlet === "all" || String(item.outlet_id) === String(selectedOutlet);
      const matchJenis = selectedJenis === "all" || jenis === selectedJenis;
      const matchSearch =
        !search ||
        String(item.outlet_name || "").toLowerCase().includes(search.toLowerCase()) ||
        meta.keeper_name.toLowerCase().includes(search.toLowerCase()) ||
        meta.receiver_name.toLowerCase().includes(search.toLowerCase()) ||
        meta.note.toLowerCase().includes(search.toLowerCase());

      let matchDate = true;
      const itemDate = new Date(item.created_at).getTime();
      if (startDate) {
        matchDate &&= itemDate >= new Date(`${startDate}T00:00:00`).getTime();
      }
      if (endDate) {
        matchDate &&= itemDate <= new Date(`${endDate}T23:59:59`).getTime();
      }

      return matchOutlet && matchJenis && matchSearch && matchDate;
    });
  }, [data, selectedOutlet, selectedJenis, search, startDate, endDate]);

  const pieData = useMemo(() => {
    const totalKasMasuk = filteredData
      .filter((x) => classifyJenis(x) === "in")
      .reduce((sum, x) => sum + Number(x.amount || 0), 0);

    const totalDisetor = filteredData
      .filter((x) => classifyJenis(x) === "deposit")
      .reduce((sum, x) => sum + Number(x.amount || 0), 0);

    const belumDisetor = Math.max(totalKasMasuk - totalDisetor, 0);

    if (totalKasMasuk <= 0 && totalDisetor <= 0) {
      return [] as Array<{ name: string; value: number }>;
    }

    return [
      { name: "Cash Sudah Disetor", value: totalDisetor },
      { name: "Cash Belum Disetor", value: belumDisetor },
    ];
  }, [filteredData]);

  const totalPages = Math.ceil(filteredData.length / itemsPerPage);
  const paginatedData = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return filteredData.slice(start, start + itemsPerPage);
  }, [filteredData, currentPage]);

  const handleExport = async () => {
    try {
      setExporting(true);
      const workbook = XLSX.utils.book_new();

      const detailData = [
        ["Tanggal-Jam", "Nama Outlet", "Nama Penjaga", "Nama Penerima Setoran", "Foto Bukti Setoran"],
        ...filteredData.map((item) => {
          const meta = parseSetoranMeta(item.description);
          return [
            formatDate(item.created_at),
            item.outlet_name || "-",
            meta.keeper_name || "-",
            meta.receiver_name || "-",
            item.file_attachment || "-",
          ];
        }),
      ];

      const detailSheet = XLSX.utils.aoa_to_sheet(detailData);
      detailSheet["!cols"] = [{ wch: 20 }, { wch: 24 }, { wch: 22 }, { wch: 26 }, { wch: 40 }];
      XLSX.utils.book_append_sheet(workbook, detailSheet, "Riwayat Setoran");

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
    <div className="flex flex-col">
      <div className="text-xl font-semibold text-[#1d2430] mb-2">Riwayat Setoran</div>
      <div className="text-sm text-[#6b7280] mb-4">Rekap kas masuk, kas keluar, dan setoran tunai ke pusat</div>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg mb-6">{error}</div>
        )}

      <div className="bg-white rounded-xl border border-[#e6eef7] p-5 mb-4 shadow-sm relative z-40">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#7a8190] mb-1.5">Kategori</label>
              <SearchableSelect
                options={[
                  { id: "in", name: "Kas Masuk" },
                  { id: "out", name: "Kas Keluar" },
                  { id: "deposit", name: "Setoran Tunai Ke Pusat" },
                ]}
                value={selectedJenis}
                onChange={(v) => {
                  setSelectedJenis(v as SetoranJenis);
                  setCurrentPage(1);
                }}
                placeholder="Pilih kategori..."
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#7a8190] mb-1.5">Outlet</label>
              <SearchableSelect
                options={outlets}
                value={selectedOutlet}
                onChange={(v) => {
                  setSelectedOutlet(v);
                  setCurrentPage(1);
                }}
                placeholder="Pilih outlet..."
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#7a8190] mb-1.5">Dari Tanggal</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => {
                  setStartDate(e.target.value);
                  setCurrentPage(1);
                }}
                className="w-full h-10 px-3 rounded-lg bg-[#f8fafc] border border-[#e2e8f0] text-sm text-[#1e293b] outline-none focus:ring-2 focus:ring-[#1283e3]/20 focus:border-[#1283e3] transition-all"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#7a8190] mb-1.5">Sampai Tanggal</label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => {
                  setEndDate(e.target.value);
                  setCurrentPage(1);
                }}
                className="w-full h-10 px-3 rounded-lg bg-[#f8fafc] border border-[#e2e8f0] text-sm text-[#1e293b] outline-none focus:ring-2 focus:ring-[#1283e3]/20 focus:border-[#1283e3] transition-all"
              />
            </div>
          </div>

          <div className="mt-3">
            <input
              type="text"
              placeholder="Cari nama outlet, penjaga, penerima, atau keterangan..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full h-10 px-3 rounded-lg bg-[#f8fafc] border border-[#e2e8f0] text-sm text-[#1e293b] placeholder:text-[#94a3b8] outline-none focus:ring-2 focus:ring-[#1283e3]/20 focus:border-[#1283e3] transition-all"
            />
          </div>

          <div className="mt-3 flex justify-end gap-2">
            <button
              onClick={() => {
                setSelectedJenis("all");
                setSelectedOutlet("all");
                setSearch("");
                setStartDate("");
                setEndDate("");
                setCurrentPage(1);
              }}
              className="h-10 px-4 rounded-lg bg-[#f1f5f9] text-[#475569] border border-[#e2e8f0] text-sm font-semibold hover:bg-[#e2e8f0] transition-colors"
            >
              Reset Filter
            </button>
            <button
              onClick={handleExport}
              disabled={exporting || filteredData.length === 0}
              className="h-10 px-4 rounded-lg bg-green-50 text-green-600 border border-green-200 text-sm font-semibold hover:bg-green-100 transition-colors flex items-center gap-2 disabled:opacity-50"
            >
              <Download size={16} />
              {exporting ? "Mengekspor..." : "Export Excel"}
            </button>
          </div>
      </div>

      <div className="bg-white rounded-xl border border-[#e6eef7] p-5 mb-4 shadow-sm">
          <h2 className="text-sm font-semibold text-[#1d2430] mb-1">Grafik % Uang Cash Sudah Disetor</h2>
          <p className="text-xs text-[#6b7280] mb-3">
            Persentase dihitung dari total kas masuk dibanding total setoran tunai ke pusat.
          </p>
          {pieData.length > 0 ? (
            <ResponsiveContainer width="100%" height={320}>
              <PieChart>
                <Pie
                  data={pieData}
                  cx="50%"
                  cy="50%"
                  outerRadius={105}
                  dataKey="value"
                  label={({ name, percent }) => `${name}: ${((percent || 0) * 100).toFixed(1)}%`}
                >
                  {pieData.map((_, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={(value: any) => formatRp(typeof value === "number" ? value : 0)} />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-[280px] flex items-center justify-center border border-dashed border-[#e2e8f0] rounded-lg text-[#94a3b8] text-sm">
              Belum ada data untuk ditampilkan pada grafik.
            </div>
          )}
      </div>

      <div className="bg-white rounded-xl border border-[#e6eef7] shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="bg-[#f8fafc] border-b border-[#e2e8f0]">
                  <th className="px-4 py-3 text-left text-xs font-semibold text-[#475569]">Tanggal-Jam</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-[#475569]">Nama Outlet</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-[#475569]">Nama Penjaga</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-[#475569]">Nama Penerima Setoran</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-[#475569]">Foto Bukti Setoran</th>
                </tr>
              </thead>
              <tbody>
                {paginatedData.length > 0 ? (
                  paginatedData.map((item, idx) => {
                    const meta = parseSetoranMeta(item.description);
                    return (
                      <tr
                        key={item.id}
                        className={`border-b border-[#eef2f7] ${idx % 2 === 0 ? "bg-white" : "bg-[#fcfdff]"} hover:bg-[#f8fbff]`}
                      >
                        <td className="px-4 py-3 text-sm text-[#334155]">{formatDate(item.created_at)}</td>
                        <td className="px-4 py-3 text-sm text-[#334155]">{item.outlet_name || "-"}</td>
                        <td className="px-4 py-3 text-sm text-[#334155]">{meta.keeper_name || "-"}</td>
                        <td className="px-4 py-3 text-sm text-[#334155]">{meta.receiver_name || "-"}</td>
                        <td className="px-4 py-3 text-sm text-center">
                          {item.file_attachment ? (
                            <button
                              onClick={() => {
                                setPreviewImage(item.file_attachment);
                                setShowPreview(true);
                              }}
                              className="text-[#1283e3] hover:text-[#0f6bb8] font-medium text-xs"
                            >
                              Lihat Bukti
                            </button>
                          ) : (
                            <span className="text-[#94a3b8] text-xs">-</span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={5} className="px-4 py-10 text-center text-[#94a3b8]">
                      Tidak ada data
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="px-4 py-3 bg-[#f8fafc] border-t border-[#e2e8f0] flex items-center justify-between">
              <button
                onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
                disabled={currentPage === 1}
                className="px-3 py-1 rounded border border-[#dbe3ee] text-sm text-[#475569] hover:bg-white disabled:opacity-50"
              >
                <ChevronLeft size={16} />
              </button>
              <span className="text-sm text-[#64748b]">Halaman {currentPage} dari {totalPages}</span>
              <button
                onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
                disabled={currentPage === totalPages}
                className="px-3 py-1 rounded border border-[#dbe3ee] text-sm text-[#475569] hover:bg-white disabled:opacity-50"
              >
                <ChevronRight size={16} />
              </button>
            </div>
          )}
      </div>

      {showPreview && previewImage && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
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
              {/* eslint-disable-next-line @next/next/no-img-element */}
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
