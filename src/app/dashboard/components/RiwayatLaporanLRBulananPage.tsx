"use client";

import { useState, useEffect, useMemo } from "react";
import * as XLSX from 'xlsx';
import {
  SearchIcon,
  FilterIcon,
  DownloadIcon,
  CalendarIcon,
  BuildingIcon,
  TrendingUpIcon,
  BarChartIcon,
  TrashIcon
} from "../../components/Icons";

interface MonthlyLRReport {
  id: string;
  outlet_id: string;
  report_month: number;
  report_year: number;
  total_revenue: number;
  total_expense: number;
  gross_profit: number;
  net_profit: number;
  generated_excel_url: string;
  created_at: string;
  updated_at: string;
  outlet_name: string;
  outlet_code: string;
  month_name: string;
}

interface Outlet {
  id: string;
  name: string;
  code: string;
}

interface Summary {
  total_reports: number;
  total_revenue_sum: number;
  total_expense_sum: number;
  total_gross_profit: number;
  total_net_profit: number;
  avg_net_profit: number;
  earliest_year: number;
  latest_year: number;
}

export default function RiwayatLaporanLRBulananPage() {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedOutlet, setSelectedOutlet] = useState("");
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear().toString());
  const [sortBy, setSortBy] = useState("Tanggal Terbaru");
  const [isDownloading, setIsDownloading] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [monthlyReports, setMonthlyReports] = useState<MonthlyLRReport[]>([]);
  const [outlets, setOutlets] = useState<Outlet[]>([]);
  const [isInsertingSample, setIsInsertingSample] = useState(false);
  const [summary, setSummary] = useState<Summary>({
    total_reports: 0,
    total_revenue_sum: 0,
    total_expense_sum: 0,
    total_gross_profit: 0,
    total_net_profit: 0,
    avg_net_profit: 0,
    earliest_year: 0,
    latest_year: 0
  });
  const [selectedReport, setSelectedReport] = useState<MonthlyLRReport | null>(null);
  const [showDetailModal, setShowDetailModal] = useState(false);

  const formatNumberId = (value: unknown) => {
    const num = Number((value as any) ?? 0);
    if (Number.isNaN(num)) return '0';
    return num.toLocaleString('id-ID');
  };

  // Fetch outlets
  useEffect(() => {
    const fetchOutlets = async () => {
      try {
        // Fetch all outlets with a large limit to ensure we get all of them
        const response = await fetch('/api/outlet?limit=1000');
        const data = await response.json();
        if (data.success) {
          setOutlets(data.data);
        }
      } catch (error) {
        console.error('Error fetching outlets:', error);
      }
    };
    fetchOutlets();
  }, []);

  // Fetch monthly reports
  useEffect(() => {
    const fetchMonthlyReports = async () => {
      setIsLoading(true);
      try {
        const params = new URLSearchParams();
        if (selectedOutlet) params.append('outlet_id', selectedOutlet);
        if (selectedYear) params.append('year', selectedYear);
        params.append('page', '1');
        params.append('limit', '50');

        const response = await fetch(`/api/laporan-lr-bulanan?${params}`);
        const data = await response.json();

        if (data.success) {
          setMonthlyReports(data.data);
          setSummary(data.summary);
        }
      } catch (error) {
        console.error('Error fetching monthly reports:', error);
      } finally {
        setIsLoading(false);
      }
    };
    fetchMonthlyReports();
  }, [selectedOutlet, selectedYear]);

  // Data yang sudah difilter & diurutkan sesuai UI (search + sort)
  const filteredReports = useMemo(() => {
    let data = [...monthlyReports];

    const q = searchQuery.trim().toLowerCase();
    if (q) {
      data = data.filter((r) => {
        const month = (r.month_name || "").toLowerCase();
        const outlet = (r.outlet_name || "").toLowerCase();
        return month.includes(q) || outlet.includes(q);
      });
    }

    data.sort((a, b) => {
      switch (sortBy) {
        case "Tanggal Terbaru": {
          const da = new Date(a.created_at).getTime();
          const db = new Date(b.created_at).getTime();
          return db - da;
        }
        case "Tanggal Terlama": {
          const da = new Date(a.created_at).getTime();
          const db = new Date(b.created_at).getTime();
          return da - db;
        }
        case "Net Profit Terbesar": {
          return Number(b.net_profit) - Number(a.net_profit);
        }
        case "Net Profit Terkecil": {
          return Number(a.net_profit) - Number(b.net_profit);
        }
        default:
          return 0;
      }
    });

    return data;
  }, [monthlyReports, searchQuery, sortBy]);

  // Insert sample data (re-use existing API)
  const handleInsertSampleData = async () => {
    setIsInsertingSample(true);
    try {
      const res = await fetch('/api/sample-data', { method: 'POST' });
      const json = await res.json();
      if (json.success) {
        // refresh both outlets and monthly reports
        try {
          const outletRes = await fetch('/api/outlet');
          const outletJson = await outletRes.json();
          if (outletJson.success) setOutlets(outletJson.data);
        } catch { }
        try {
          const params = new URLSearchParams();
          if (selectedOutlet) params.append('outlet_id', selectedOutlet);
          params.append('year', selectedYear);
          params.append('page', '1');
          params.append('limit', '50');
          const resp = await fetch(`/api/laporan-lr-bulanan?${params}`);
          const data = await resp.json();
          if (data.success) {
            setMonthlyReports(data.data);
            setSummary(data.summary);
          }
        } catch { }
        alert('Sample data berhasil dimasukkan!');
      } else {
        alert('Gagal memasukkan sample data: ' + json.error);
      }
    } catch (e) {
      console.error(e);
      alert('Terjadi kesalahan saat memasukkan sample data');
    } finally {
      setIsInsertingSample(false);
    }
  };

  const handleDelete = async (report: MonthlyLRReport) => {
    if (!confirm('Apakah Anda yakin ingin menghapus laporan ini? Data akan dipindahkan ke Recycle Bin.')) return;

    try {
      const response = await fetch(`/api/laporan-lr-bulanan?id=${report.id}`, {
        method: 'DELETE',
      });
      const result = await response.json();

      if (result.success) {
        alert("Laporan berhasil dipindahkan ke Recycle Bin");
        // Refresh data
        const params = new URLSearchParams();
        if (selectedOutlet) params.append('outlet_id', selectedOutlet);
        if (selectedYear) params.append('year', selectedYear);
        params.append('page', '1');
        params.append('limit', '50');
        const resp = await fetch(`/api/laporan-lr-bulanan?${params}`);
        const data = await resp.json();
        if (data.success) {
          setMonthlyReports(data.data);
          setSummary(data.summary);
        }
      } else {
        alert("Gagal menghapus laporan: " + result.error);
      }
    } catch (error) {
      console.error("Error deleting report:", error);
      alert("Terjadi kesalahan saat menghapus laporan");
    }
  };

  const handleDownloadExcel = () => {
    setIsDownloading(true);

    // Create Excel data from real data
    const headers = ["Bulan", "Outlet", "Total Revenue", "Total Expense", "Gross Profit", "Net Profit", "Tanggal Dibuat"];
    const data = [
      headers,
      ...filteredReports.map(report => [
        report.month_name,
        report.outlet_name,
        report.total_revenue,
        report.total_expense,
        report.gross_profit,
        report.net_profit,
        new Date(report.created_at).toLocaleDateString('id-ID')
      ])
    ];

    // Create workbook and worksheet
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet(data);

    // Set column widths
    ws['!cols'] = [
      { wch: 15 }, // Bulan
      { wch: 20 }, // Outlet
      { wch: 15 }, // Total Revenue
      { wch: 15 }, // Total Expense
      { wch: 15 }, // Gross Profit
      { wch: 15 }, // Net Profit
      { wch: 15 }  // Tanggal Dibuat
    ];

    // Add worksheet to workbook
    XLSX.utils.book_append_sheet(wb, ws, "Riwayat Laporan LR Bulanan");

    // Generate Excel file and download
    XLSX.writeFile(wb, `riwayat_laporan_lr_bulanan_${new Date().toISOString().split('T')[0]}.xlsx`);

    setIsDownloading(false);
  };

  const handleDownloadCSV = () => {
    const headers = ["Bulan", "Outlet", "Total Revenue", "Total Expense", "Gross Profit", "Net Profit", "Tanggal Dibuat"];
    const rows = filteredReports.map(r => [
      r.month_name,
      r.outlet_name,
      r.total_revenue,
      r.total_expense,
      r.gross_profit,
      r.net_profit,
      new Date(r.created_at).toLocaleDateString('id-ID')
    ]);
    const csv = [headers, ...rows].map(row => row.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\r\n');
    const blob = new Blob(["\ufeff" + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `riwayat_laporan_lr_bulanan_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadPDF = () => {
    const win = window.open('', '_blank');
    if (!win) return;
    const rows = filteredReports.map(r => `
      <tr>
        <td style=\"padding:6px;border:1px solid #e6eef7\">${r.month_name}</td>
        <td style=\"padding:6px;border:1px solid #e6eef7\">${r.outlet_name}</td>
        <td style=\"padding:6px;border:1px solid #e6eef7\">Rp ${Number(r.total_revenue).toLocaleString('id-ID')}</td>
        <td style=\"padding:6px;border:1px solid #e6eef7\">Rp ${Number(r.total_expense).toLocaleString('id-ID')}</td>
        <td style=\"padding:6px;border:1px solid #e6eef7\">Rp ${Number(r.gross_profit).toLocaleString('id-ID')}</td>
        <td style=\"padding:6px;border:1px solid #e6eef7\">Rp ${Number(r.net_profit).toLocaleString('id-ID')}</td>
        <td style=\"padding:6px;border:1px solid #e6eef7\">${new Date(r.created_at).toLocaleDateString('id-ID')}</td>
      </tr>
    `).join('');
    win.document.write(`
      <html><head><title>Riwayat Laporan L/R Bulanan</title>
      <style>body{font-family:Arial,Helvetica,sans-serif;color:#1d2430}h1{font-size:18px}table{border-collapse:collapse;width:100%}th{background:#f8fafc;border:1px solid #e6eef7;padding:6px;text-align:left}</style>
      </head><body>
      <h1>Riwayat Laporan L/R Bulanan</h1>
      <table>
        <thead><tr>
          <th>Bulan</th><th>Outlet</th><th>Total Revenue</th><th>Total Expense</th><th>Gross Profit</th><th>Net Profit</th><th>Tanggal Dibuat</th>
        </tr></thead>
        <tbody>${rows}</tbody>
      </table>
      </body></html>`);
    win.document.close();
    win.focus();
    win.print();
  };

  const handleDownloadSingleReport = (report: MonthlyLRReport) => {
    // If backend already generated an Excel file, use that URL
    if (report.generated_excel_url) {
      try {
        const url = report.generated_excel_url;
        // Buka di tab baru; browser akan mengunduh jika header Content-Disposition: attachment
        window.open(url, "_blank");
        return;
      } catch {
        // fallback ke generate manual di bawah
      }
    }

    // Fallback: generate Excel untuk single report di sisi client
    const headers = [
      "Bulan",
      "Outlet",
      "Total Revenue",
      "Total Expense",
      "Gross Profit",
      "Net Profit",
    ];
    const data = [
      headers,
      [
        report.month_name,
        report.outlet_name,
        report.total_revenue,
        report.total_expense,
        report.gross_profit,
        report.net_profit,
      ],
    ];

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet(data);

    ws["!cols"] = [
      { wch: 15 },
      { wch: 20 },
      { wch: 15 },
      { wch: 15 },
      { wch: 15 },
      { wch: 15 },
    ];

    XLSX.utils.book_append_sheet(wb, ws, "Laporan LR Bulanan");
    XLSX.writeFile(
      wb,
      `laporan_lr_bulanan_${report.outlet_name}_${report.report_month}_${report.report_year}.xlsx`
    );
  };

  // Generate year options
  const yearOptions = [];
  const currentYear = new Date().getFullYear();
  for (let year = currentYear; year >= currentYear - 5; year--) {
    yearOptions.push(year.toString());
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#1d2430]">Riwayat Laporan L/R Bulanan</h1>
          <p className="text-[#7a8190] mt-1">
            Dashboard untuk melihat riwayat laporan laba rugi bulanan
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={handleDownloadExcel}
            disabled={isDownloading}
            className="flex items-center gap-2 bg-[#1283e3] text-white px-4 py-2 rounded-lg hover:bg-[#0f6bb8] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isDownloading ? (
              <>
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                <span>Memproses...</span>
              </>
            ) : (
              <>
                <DownloadIcon className="w-4 h-4" />
                <span>Export Excel</span>
              </>
            )}
          </button>
          <button onClick={handleDownloadCSV} className="flex items-center gap-2 bg-[#1d2430] text-white px-4 py-2 rounded-lg hover:opacity-90">CSV</button>
          <button onClick={handleDownloadPDF} className="flex items-center gap-2 bg-red-600 text-white px-4 py-2 rounded-lg hover:bg-red-700">PDF</button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-lg border border-[#e6eef7] p-4">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {/* Search */}
          <div className="relative">
            <SearchIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-[#7a8190]" />
            <input
              type="text"
              placeholder="Cari laporan..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-[#e6eef7] rounded-lg focus:ring-2 focus:ring-[#1283e3] focus:border-transparent"
            />
          </div>

          {/* Outlet Filter */}
          <div className="relative">
            <BuildingIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-[#7a8190]" />
            <select
              value={selectedOutlet}
              onChange={(e) => setSelectedOutlet(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-[#e6eef7] rounded-lg focus:ring-2 focus:ring-[#1283e3] focus:border-transparent appearance-none max-h-60 overflow-y-auto"
              style={{
                maxHeight: '240px',
                overflowY: 'auto'
              }}
            >
              <option value="">Semua Outlet</option>
              {outlets.map((outlet) => (
                <option key={outlet.id} value={outlet.id}>{outlet.name}</option>
              ))}
            </select>
          </div>

          {/* Year Filter */}
          <div className="relative">
            <CalendarIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-[#7a8190]" />
            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-[#e6eef7] rounded-lg focus:ring-2 focus:ring-[#1283e3] focus:border-transparent appearance-none"
            >
              {yearOptions.map((year) => (
                <option key={year} value={year}>{year}</option>
              ))}
            </select>
          </div>

          {/* Sort By */}
          <div className="relative">
            <FilterIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-[#7a8190]" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-[#e6eef7] rounded-lg focus:ring-2 focus:ring-[#1283e3] focus:border-transparent appearance-none"
            >
              <option value="Tanggal Terbaru">Tanggal Terbaru</option>
              <option value="Tanggal Terlama">Tanggal Terlama</option>
              <option value="Net Profit Terbesar">Net Profit Terbesar</option>
              <option value="Net Profit Terkecil">Net Profit Terkecil</option>
            </select>
          </div>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white rounded-lg border border-[#e6eef7] p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-[#7a8190]">Total Laporan</p>
              <p className="text-2xl font-bold text-[#1d2430]">{summary.total_reports}</p>
            </div>
            <div className="w-12 h-12 bg-[#e7f3ff] rounded-lg flex items-center justify-center">
              <BarChartIcon className="w-6 h-6 text-[#1283e3]" />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg border border-[#e6eef7] p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-[#7a8190]">Total Revenue</p>
              <p className="text-2xl font-bold text-[#1d2430]">
                Rp {formatNumberId(summary.total_revenue_sum)}
              </p>
            </div>
            <div className="w-12 h-12 bg-[#e7f3ff] rounded-lg flex items-center justify-center">
              <TrendingUpIcon className="w-6 h-6 text-[#1283e3]" />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg border border-[#e6eef7] p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-[#7a8190]">Total Net Profit</p>
              <p className="text-2xl font-bold text-[#1d2430]">
                Rp {formatNumberId(summary.total_net_profit)}
              </p>
            </div>
            <div className="w-12 h-12 bg-[#e7f3ff] rounded-lg flex items-center justify-center">
              <TrendingUpIcon className="w-6 h-6 text-[#1283e3]" />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg border border-[#e6eef7] p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-[#7a8190]">Rata-rata Net Profit</p>
              <p className="text-2xl font-bold text-[#1d2430]">
                Rp {formatNumberId(summary.avg_net_profit)}
              </p>
            </div>
            <div className="w-12 h-12 bg-[#e7f3ff] rounded-lg flex items-center justify-center">
              <BarChartIcon className="w-6 h-6 text-[#1283e3]" />
            </div>
          </div>
        </div>
      </div>

      {/* Reports Table */}
      <div className="bg-white rounded-lg border border-[#e6eef7] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-[#f8fafc] border-b border-[#e6eef7]">
              <tr>
                <th className="px-4 py-3 text-left text-sm font-medium text-[#7a8190]">Bulan</th>
                <th className="px-4 py-3 text-left text-sm font-medium text-[#7a8190]">Outlet</th>
                <th className="px-4 py-3 text-left text-sm font-medium text-[#7a8190]">Total Revenue</th>
                <th className="px-4 py-3 text-left text-sm font-medium text-[#7a8190]">Total Expense</th>
                <th className="px-4 py-3 text-left text-sm font-medium text-[#7a8190]">Gross Profit</th>
                <th className="px-4 py-3 text-left text-sm font-medium text-[#7a8190]">Net Profit</th>
                <th className="px-4 py-3 text-left text-sm font-medium text-[#7a8190]">Tanggal Dibuat</th>
                <th className="px-4 py-3 text-left text-sm font-medium text-[#7a8190]">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e6eef7]">
              {isLoading ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-[#7a8190]">
                    <div className="flex items-center justify-center gap-2">
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-[#1283e3]"></div>
                      Memuat data...
                    </div>
                  </td>
                </tr>
              ) : filteredReports.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-[#7a8190]">
                    Tidak ada data laporan L/R bulanan
                  </td>
                </tr>
              ) : (
                filteredReports.map((report) => (
                  <tr key={report.id} className="hover:bg-[#f8fafc]">
                    <td className="px-4 py-3 text-sm text-[#1d2430]">{report.month_name}</td>
                    <td className="px-4 py-3 text-sm text-[#1d2430]">{report.outlet_name}</td>
                    <td className="px-4 py-3 text-sm text-[#1d2430]">
                      Rp {formatNumberId(report.total_revenue)}
                    </td>
                    <td className="px-4 py-3 text-sm text-[#1d2430]">
                      Rp {formatNumberId(report.total_expense)}
                    </td>
                    <td className="px-4 py-3 text-sm text-[#1d2430]">
                      Rp {formatNumberId(report.gross_profit)}
                    </td>
                    <td className="px-4 py-3 text-sm text-[#1d2430]">
                      <span className={`font-medium ${Number(report.net_profit) >= 0 ? 'text-green-600' : 'text-red-600'
                        }`}>
                        Rp {formatNumberId(report.net_profit)}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-sm text-[#1d2430]">
                      {new Date(report.created_at).toLocaleDateString('id-ID')}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex gap-2">
                        <button
                          onClick={() => {
                            setSelectedReport(report);
                            setShowDetailModal(true);
                          }}
                          className="text-[#1283e3] hover:text-[#0f6bb8] text-sm"
                        >
                          Detail
                        </button>
                        <button
                          onClick={() => handleDownloadSingleReport(report)}
                          className="text-[#1283e3] hover:text-[#0f6bb8] text-sm"
                        >
                          Export
                        </button>
                        <button
                          onClick={() => handleDelete(report)}
                          className="text-red-500 hover:text-red-700 text-sm ml-2"
                          title="Hapus Laporan"
                        >
                          <TrashIcon className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showDetailModal && selectedReport && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="bg-white rounded-lg shadow-lg max-w-lg w-full mx-4">
            <div className="px-4 py-3 border-b flex items-center justify-between">
              <h2 className="text-lg font-semibold text-[#1d2430]">
                Detail Laporan L/R Bulanan
              </h2>
              <button
                onClick={() => setShowDetailModal(false)}
                className="text-[#7a8190] hover:text-[#1d2430] text-sm font-semibold cursor-pointer"
              >
                Tutup
              </button>
            </div>
            <div className="px-4 py-4 space-y-2 text-sm text-[#1d2430]">
              <div className="flex justify-between">
                <span className="font-medium">Bulan</span>
                <span>{selectedReport.month_name}</span>
              </div>
              <div className="flex justify-between">
                <span className="font-medium">Outlet</span>
                <span>{selectedReport.outlet_name}</span>
              </div>
              <div className="flex justify-between">
                <span className="font-medium">Total Revenue</span>
                <span>Rp {formatNumberId(selectedReport.total_revenue)}</span>
              </div>
              <div className="flex justify-between">
                <span className="font-medium">Total Expense</span>
                <span>Rp {formatNumberId(selectedReport.total_expense)}</span>
              </div>
              <div className="flex justify-between">
                <span className="font-medium">Gross Profit</span>
                <span>Rp {formatNumberId(selectedReport.gross_profit)}</span>
              </div>
              <div className="flex justify-between">
                <span className="font-medium">Net Profit</span>
                <span>Rp {formatNumberId(selectedReport.net_profit)}</span>
              </div>
              <div className="flex justify-between">
                <span className="font-medium">Tanggal Dibuat</span>
                <span>
                  {new Date(selectedReport.created_at).toLocaleDateString("id-ID")}
                </span>
              </div>
            </div>
            <div className="px-4 py-3 border-t flex justify-end gap-2">
              <button
                onClick={() => setShowDetailModal(false)}
                className="px-4 py-2 text-sm rounded-lg border border-[#e6eef7] text-[#1d2430] hover:bg-[#f5f7fb] cursor-pointer"
              >
                Tutup
              </button>
              <button
                onClick={() => {
                  if (selectedReport) {
                    handleDownloadSingleReport(selectedReport);
                  }
                }}
                className="px-4 py-2 text-sm rounded-lg bg-[#1283e3] text-white hover:bg-[#0f6bb8] cursor-pointer"
              >
                Export Excel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}