"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import * as XLSX from 'xlsx';
import {
  SearchIcon,
  FilterIcon,
  DownloadIcon,
  CalendarIcon,
  BuildingIcon,
  ShoppingBagIcon,
  TrendingUpIcon
} from "../../components/Icons";

type CashLedgerRow = {
  id: string;
  outlet_id: string | null;
  cash_ledger_category_id: string | null;
  amount: number;
  description: string | null;
  file_attachment?: string | null;
  source_type?: string | null;
  created_at: string;
  updated_at?: string | null;
  outlet_name?: string | null;
  category_name?: string | null;
  category_type?: string | null;
};

interface Outlet {
  id: string;
  name: string;
  code: string;
}

export default function RiwayatLaporanPenjualanPage() {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedOutlet, setSelectedOutlet] = useState("");
  const [dateRange, setDateRange] = useState("all");
  const [sortBy, setSortBy] = useState("Tanggal Terbaru");
  const [isDownloading, setIsDownloading] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [salesReports, setSalesReports] = useState<CashLedgerRow[]>([]);
  const [outlets, setOutlets] = useState<Outlet[]>([]);
  const [summary, setSummary] = useState({
    totalSales: 0,
    totalTransactions: 0,
    activeOutlets: 0,
    averagePerTransaction: 0
  });
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const router = useRouter();

  // Fetch outlets
  useEffect(() => {
    const fetchOutlets = async () => {
      try {
        const response = await fetch('/api/outlet', { credentials: 'include', cache: 'no-store' });
        if (response.status === 401) {
          router.push('/login');
          return;
        }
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

  // Fetch sales reports
  useEffect(() => {
    const fetchSalesReports = async () => {
      setIsLoading(true);
      try {
        const params = new URLSearchParams();
        if (selectedOutlet) params.append('outlet_id', selectedOutlet);
        if (dateRange && dateRange !== 'all') {
          const endDate = new Date();
          const startDate = new Date();
          startDate.setDate(endDate.getDate() - parseInt(dateRange));
          params.append('start_date', startDate.toISOString().split('T')[0]);
          params.append('end_date', endDate.toISOString().split('T')[0]);
        }
        params.append('type', 'in');

        const response = await fetch(`/api/cash-ledger?${params}`, { credentials: 'include', cache: 'no-store' });
        if (response.status === 401) {
          router.push('/login');
          return;
        }
        const data = await response.json();
        
        if (data.success) {
          const rows: CashLedgerRow[] = Array.isArray(data.data) ? data.data : [];
          setSalesReports(rows);
          
          // Calculate summary
          const totalSales = rows.reduce((sum: number, r: CashLedgerRow) => sum + Number(r.amount || 0), 0);
          const totalTransactions = rows.length;
          const uniqueOutlets = new Set(rows.map((r: CashLedgerRow) => r.outlet_name || '')).size;
          const averagePerTransaction = rows.length > 0 ? totalSales / rows.length : 0;
          
          setSummary({
            totalSales,
            totalTransactions,
            activeOutlets: uniqueOutlets,
            averagePerTransaction
          });
        }
      } catch (error) {
        console.error('Error fetching cash ledger (in):', error);
      } finally {
        setIsLoading(false);
      }
      const data = await response.json();

      if (data.success) {
        setSalesReports(data.data);

        // Calculate summary
        const totalSales = data.data.reduce((sum: number, report: SalesReport) => sum + parseFloat(report.total_amount.toString()), 0);
        const totalTransactions = data.data.length;
        const uniqueOutlets = new Set(data.data.map((report: SalesReport) => report.outlet_name)).size;
        const averagePerTransaction = data.data.length > 0 ? totalSales / data.data.length : 0;

        setSummary({
          totalSales,
          totalTransactions,
          activeOutlets: uniqueOutlets,
          averagePerTransaction
        });
      }
    } catch (error) {
      console.error('Error fetching sales reports:', error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadReports();
  }, [selectedOutlet, dateRange]);

  const handleDelete = async (report: SalesReport) => {
    if (!confirm('Apakah Anda yakin ingin menghapus laporan ini? Data akan dipindahkan ke Recycle Bin.')) return;

    try {
      const params = new URLSearchParams({
          id: report.id
      });

      const response = await fetch(`/api/laporan-penjualan?${params}`, {
        method: 'DELETE',
      });
      const result = await response.json();

      if (result.success) {
        alert("Laporan berhasil dihapus");
        loadReports();
      } else {
        alert("Gagal menghapus laporan: " + result.error);
      }
    } catch (error) {
      console.error("Error deleting report:", error);
      alert("Terjadi kesalahan saat menghapus laporan");
    }
  };

  // Derived data: apply client-side sort & search
  const sortedReports = [...salesReports].sort((a, b) => {
    if (sortBy === "Tanggal Terlama") {
      return (
        new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
      );
    }
    if (sortBy === "Jumlah Terbesar") {
      return Number(b.amount) - Number(a.amount);
    }
    if (sortBy === "Jumlah Terkecil") {
      return Number(a.amount) - Number(b.amount);
    }
    // Default: Tanggal Terbaru
    return (
      new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );
  });

  const filteredReports = sortedReports.filter((report) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    const dateStr = new Date(report.created_at)
      .toLocaleDateString("id-ID")
      .toLowerCase();
    return (
      String(report.outlet_name || "").toLowerCase().includes(q) ||
      String(report.category_name || "").toLowerCase().includes(q) ||
      String(report.description || "").toLowerCase().includes(q) ||
      String(report.amount).includes(q) ||
      dateStr.includes(q)
    );
  });

  const handleDownloadExcel = () => {
    setIsDownloading(true);

    // Create Excel data from real data
    const headers = ["Tanggal", "Outlet", "Kategori", "Jumlah", "Deskripsi"];
    const data = [
      headers,
      ...filteredReports.map(report => [
        new Date(report.created_at).toLocaleDateString('id-ID'),
        report.outlet_name || '-',
        report.category_name || '-',
        Math.round(Number(report.amount || 0)).toLocaleString('id-ID'),
        report.description || '-'
      ])
    ];

    // Add footer
    data.push([""]); // Spacer
    data.push(["Created by leeasy.id"]);

    // Create workbook and worksheet
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet(data);

    // Set column widths
    ws['!cols'] = [
      { wch: 12 }, // Tanggal
      { wch: 20 }, // Outlet
      { wch: 20 }, // Kategori
      { wch: 15 }, // Jumlah
      { wch: 30 }  // Deskripsi
    ];

    // Merge footer
    const footerRowIndex = data.length - 1;
    if (!ws['!merges']) ws['!merges'] = [];
    ws['!merges'].push({ s: { r: footerRowIndex, c: 0 }, e: { r: footerRowIndex, c: 6 } });

    // Attempt styling (center align)
    const footerCell = XLSX.utils.encode_cell({ r: footerRowIndex, c: 0 });
    if (ws[footerCell]) {
      ws[footerCell].s = {
        font: { italic: true, color: { rgb: "555555" } },
        alignment: { horizontal: "center" }
      };
    }

    // Add worksheet to workbook (sheet name maks 31 karakter)
    XLSX.utils.book_append_sheet(wb, ws, "Kas Masuk Outlet");

    // Generate Excel file and download
    XLSX.writeFile(wb, `riwayat_kas_masuk_outlet_${new Date().toISOString().split('T')[0]}.xlsx`);
    
    setIsDownloading(false);
  };

  const handleDownloadCSV = () => {
    const headers = ["Tanggal","Outlet","Kategori","Jumlah","Deskripsi"];

    const rows = filteredReports.map(r => [
      new Date(r.created_at).toLocaleDateString('id-ID'),
      r.outlet_name || '-',
      r.category_name || '-',
      Math.round(Number(r.amount || 0)),
      (r.description || '').replace(/\n|\r/g, ' ')
    ]);
    const csv = [headers, ...rows].map(row => row.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\r\n');
    const blob = new Blob(["\ufeff" + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `riwayat_kas_masuk_outlet_${new Date().toISOString().split('T')[0]}.csv`;

    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadPDF = () => {
    const win = window.open('', '_blank');
    if (!win) return;
    const rows = filteredReports.map(r => `
      <tr>
        <td style="padding:6px;border:1px solid #e6eef7">${new Date(r.created_at).toLocaleDateString('id-ID')}</td>
        <td style="padding:6px;border:1px solid #e6eef7">${r.outlet_name || '-'}</td>
        <td style="padding:6px;border:1px solid #e6eef7">${r.category_name || '-'}</td>
        <td style="padding:6px;border:1px solid #e6eef7">Rp ${Math.round(Number(r.amount || 0)).toLocaleString('id-ID')}</td>
        <td style="padding:6px;border:1px solid #e6eef7">${r.description || '-'}</td>
      </tr>
    `).join('');
    win.document.write(`
      <html><head><title>Riwayat Kas Masuk Outlet</title>
      <style>body{font-family:Arial,Helvetica,sans-serif;color:#1d2430}h1{font-size:18px}table{border-collapse:collapse;width:100%}th{background:#f8fafc;border:1px solid #e6eef7;padding:6px;text-align:left}</style>
      </head><body>
      <h1>Riwayat Kas Masuk Outlet</h1>
      <table>
        <thead><tr>
          <th>Tanggal</th><th>Outlet</th><th>Kategori</th><th>Jumlah</th><th>Deskripsi</th>
        </tr></thead>
        <tbody>${rows}</tbody>
      </table>
      <div style="text-align:center;color:#999;font-size:12px;margin-top:20px;font-style:italic;">Created by https://leeasy.id</div>
      </body></html>`);
    win.document.close();
    win.focus();
    win.print();
  };

  return (
    <div className="space-y-6">
      {errorMsg && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded">
          {errorMsg} {" "}
          <a href="/login" className="underline">Login</a>
        </div>
      )}
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#1d2430]">Riwayat Kas Masuk Outlet</h1>

          <p className="text-[#7a8190] mt-1">
            Dashboard untuk melihat riwayat kas masuk berdasarkan kategori kas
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
              className="w-full pl-10 pr-4 py-2 border border-[#e6eef7] rounded-lg focus:ring-2 focus:ring-[#1283e3] focus:border-transparent appearance-none"
            >
              <option value="">Semua Outlet</option>
              {outlets.map((outlet) => (
                <option key={outlet.id} value={outlet.id}>{outlet.name}</option>
              ))}
            </select>
          </div>

          {/* Date Range */}
          <div className="relative">
            <CalendarIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-[#7a8190]" />
            <select
              value={dateRange}
              onChange={(e) => setDateRange(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-[#e6eef7] rounded-lg focus:ring-2 focus:ring-[#1283e3] focus:border-transparent appearance-none"
            >
              <option value="all">Semua Tanggal</option>
              <option value="7">7 Hari Terakhir</option>
              <option value="30">30 Hari Terakhir</option>
              <option value="90">3 Bulan Terakhir</option>
              <option value="365">1 Tahun Terakhir</option>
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
              <option value="Jumlah Terbesar">Jumlah Terbesar</option>
              <option value="Jumlah Terkecil">Jumlah Terkecil</option>
            </select>
          </div>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white rounded-lg border border-[#e6eef7] p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-[#7a8190]">Total Kas Masuk</p>
              <p className="text-2xl font-bold text-[#1d2430]">
                Rp {Math.round(summary.totalSales).toLocaleString('id-ID')}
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
              <p className="text-sm text-[#7a8190]">Total Transaksi</p>
              <p className="text-2xl font-bold text-[#1d2430]">{summary.totalTransactions}</p>
            </div>
            <div className="w-12 h-12 bg-[#e7f3ff] rounded-lg flex items-center justify-center">
              <ShoppingBagIcon className="w-6 h-6 text-[#1283e3]" />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg border border-[#e6eef7] p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-[#7a8190]">Outlet Aktif</p>
              <p className="text-2xl font-bold text-[#1d2430]">{summary.activeOutlets}</p>
            </div>
            <div className="w-12 h-12 bg-[#e7f3ff] rounded-lg flex items-center justify-center">
              <BuildingIcon className="w-6 h-6 text-[#1283e3]" />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg border border-[#e6eef7] p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-[#7a8190]">Rata-rata/Transaksi</p>
              <p className="text-2xl font-bold text-[#1d2430]">
                Rp {Math.round(summary.averagePerTransaction).toLocaleString('id-ID')}
              </p>
            </div>
            <div className="w-12 h-12 bg-[#e7f3ff] rounded-lg flex items-center justify-center">
              <TrendingUpIcon className="w-6 h-6 text-[#1283e3]" />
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
                <th className="px-4 py-3 text-left text-sm font-medium text-[#7a8190]">Tanggal</th>
                <th className="px-4 py-3 text-left text-sm font-medium text-[#7a8190]">Outlet</th>
                <th className="px-4 py-3 text-left text-sm font-medium text-[#7a8190]">Kategori</th>
                <th className="px-4 py-3 text-left text-sm font-medium text-[#7a8190]">Jumlah</th>
                <th className="px-4 py-3 text-left text-sm font-medium text-[#7a8190]">Deskripsi</th>
                <th className="px-4 py-3 text-left text-sm font-medium text-[#7a8190]">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e6eef7]">
              {isLoading ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-[#7a8190]">
                    <div className="flex items-center justify-center gap-2">
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-[#1283e3]"></div>
                      Memuat data...
                    </div>
                  </td>
                </tr>
              ) : filteredReports.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-[#7a8190]">
                    Tidak ada data kas masuk
                  </td>
                </tr>
              ) : (
                filteredReports.map((report) => (
                  <tr key={report.id} className="hover:bg-[#f8fafc]">
                    <td className="px-4 py-3 text-sm text-[#1d2430]">
                      {new Date(report.created_at).toLocaleDateString('id-ID')}
                    </td>
                    <td className="px-4 py-3 text-sm text-[#1d2430]">{report.outlet_name || '-'}</td>
                    <td className="px-4 py-3 text-sm text-[#1d2430]">{report.category_name || '-'}</td>
                    <td className="px-4 py-3 text-sm text-[#1d2430]">
                      Rp {Math.round(Number(report.amount || 0)).toLocaleString('id-ID')}
                    </td>
                    <td className="px-4 py-3 text-sm text-[#1d2430]">{report.description || '-'}</td>
                    <td className="px-4 py-3">
                      <div className="flex gap-2">
                        <button 
                          onClick={() => {
                            // Create Excel data for single report
                            const headers = ["Tanggal", "Outlet", "Kategori", "Jumlah", "Deskripsi"];
                            const data = [
                              headers,
                              [
                                new Date(report.created_at).toLocaleDateString('id-ID'),
                                report.outlet_name || '-',
                                report.category_name || '-',
                                Math.round(Number(report.amount || 0)).toLocaleString('id-ID'),
                                report.description || '-'
                              ]
                            ];

                            // Add footer
                            data.push([""]);
                            data.push(["Created by leeasy.id"]);

                            // Create workbook and worksheet
                            const wb = XLSX.utils.book_new();
                            const ws = XLSX.utils.aoa_to_sheet(data);

                            // Set column widths
                            ws['!cols'] = [
                              { wch: 12 },
                              { wch: 20 },
                              { wch: 20 },
                              { wch: 15 },
                              { wch: 30 }
                            ];

                            // Merge footer
                            const footerRowIndex = data.length - 1;
                            if (!ws['!merges']) ws['!merges'] = [];
                            ws['!merges'].push({ s: { r: footerRowIndex, c: 0 }, e: { r: footerRowIndex, c: 6 } });
                            const footerCell = XLSX.utils.encode_cell({ r: footerRowIndex, c: 0 });
                            if (ws[footerCell]) {
                              ws[footerCell].s = {
                                font: { italic: true, color: { rgb: "555555" } },
                                alignment: { horizontal: "center" }
                              };
                            }

                            // Add worksheet to workbook
                            XLSX.utils.book_append_sheet(wb, ws, "Kas Masuk");

                            // Generate Excel file and download
                            XLSX.writeFile(wb, `kas_masuk_${report.id}.xlsx`);
                          }}
                          className="text-[#1283e3] hover:text-[#0f6bb8] text-sm"
                        >
                          Export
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
    </div>
  );
}