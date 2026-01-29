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
  TrendingUpIcon,
  TrashIcon,
  InfoIcon
} from "../../components/Icons";

interface SalesReport {
  id: string;
  order_number: string;
  total_amount: number;
  total_cost: number;
  discount_amount: number;
  payment_method: string;
  note: string;
  created_at: string;
  outlet_name: string;
  outlet_code: string;
  customer_name: string;
  customer_wa: string;
  total_items: number;
  total_qty: number;
}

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
  const [showInfoModal, setShowInfoModal] = useState(false);
  const [selectedReport, setSelectedReport] = useState<any>(null);
  const [isDownloading, setIsDownloading] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [salesReports, setSalesReports] = useState<SalesReport[]>([]);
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
        // Fetch all outlets with a large limit to ensure we get all of them
        const response = await fetch('/api/outlet?limit=1000', { credentials: 'include', cache: 'no-store' });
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
  // Fetch sales reports
  const loadReports = async () => {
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
      params.append('page', '1');
      params.append('limit', '50');

      const response = await fetch(`/api/laporan-penjualan?${params}`, { credentials: 'include', cache: 'no-store' });
      if (response.status === 401) {
        router.push('/login');
        return;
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
      return Number(b.total_amount) - Number(a.total_amount);
    }
    if (sortBy === "Jumlah Terkecil") {
      return Number(a.total_amount) - Number(b.total_amount);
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
      report.outlet_name.toLowerCase().includes(q) ||
      (report.customer_name || "").toLowerCase().includes(q) ||
      (report.note || "").toLowerCase().includes(q) ||
      String(report.order_number || "").toLowerCase().includes(q) ||
      String(report.total_amount).includes(q) ||
      dateStr.includes(q)
    );
  });

  const handleDownloadExcel = () => {
    setIsDownloading(true);

    // Create Excel data from real data
    const headers = ["Tanggal", "Outlet", "Customer", "Order Number", "Total Amount", "Payment Method", "Total Items"];
    const data = [
      headers,
      ...filteredReports.map(report => [
        new Date(report.created_at).toLocaleDateString('id-ID'),
        report.outlet_name,
        report.customer_name || '-',
        report.order_number || '-',
        Math.round(report.total_amount).toLocaleString('id-ID'),
        report.payment_method || '-',
        report.total_items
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
      { wch: 15 }, // Customer
      { wch: 15 }, // Order Number
      { wch: 15 }, // Total Amount
      { wch: 15 }, // Payment Method
      { wch: 12 }  // Total Items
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
    XLSX.utils.book_append_sheet(wb, ws, "Laporan Penjualan Outlet");

    // Generate Excel file and download
    XLSX.writeFile(wb, `riwayat_laporan_penjualan_outlet_${new Date().toISOString().split('T')[0]}.xlsx`);

    setIsDownloading(false);
  };

  const handleDownloadCSV = () => {
    const headers = ["Tanggal", "Outlet", "Customer", "Order Number", "Total Amount", "Payment Method", "Total Items"];

    const rows = filteredReports.map(r => [
      new Date(r.created_at).toLocaleDateString('id-ID'),
      r.outlet_name,
      r.customer_name || '-',
      r.order_number || '-',
      Math.round(Number(r.total_amount)),
      r.payment_method || '-',
      r.total_items
    ]);
    const csv = [headers, ...rows].map(row => row.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\r\n');
    const blob = new Blob(["\ufeff" + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `riwayat_laporan_penjualan_outlet_${new Date().toISOString().split('T')[0]}.csv`;

    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadPDF = () => {
    const win = window.open('', '_blank');
    if (!win) return;
    const rows = filteredReports.map(r => `
      <tr>
        <td style="padding:6px;border:1px solid #e6eef7">${new Date(r.created_at).toLocaleDateString('id-ID')}</td>
        <td style="padding:6px;border:1px solid #e6eef7">${r.outlet_name}</td>
        <td style="padding:6px;border:1px solid #e6eef7">${r.customer_name || '-'}</td>
        <td style="padding:6px;border:1px solid #e6eef7">${r.order_number || '-'}</td>
        <td style="padding:6px;border:1px solid #e6eef7">Rp ${Math.round(Number(r.total_amount)).toLocaleString('id-ID')}</td>
        <td style="padding:6px;border:1px solid #e6eef7">${r.payment_method || '-'}</td>
      </tr>
    `).join('');
    win.document.write(`
      <html><head><title>Riwayat Laporan Penjualan Outlet</title>
      <style>body{font-family:Arial,Helvetica,sans-serif;color:#1d2430}h1{font-size:18px}table{border-collapse:collapse;width:100%}th{background:#f8fafc;border:1px solid #e6eef7;padding:6px;text-align:left}</style>
      </head><body>
      <h1>Riwayat Laporan Penjualan Outlet</h1>
      <table>
        <thead><tr>
          <th>Tanggal</th><th>Outlet</th><th>Customer</th><th>Order Number</th><th>Total Amount</th><th>Payment Method</th>
        </tr></thead>
        <tbody>${rows}</tbody>
      </table>
      <div style="text-align:center;color:#999;font-size:12px;margin-top:20px;font-style:italic;">Created by https://leeasy.id</div>
      </body></html>`);
    win.document.close();
    win.focus();
    win.print();
  };

  const handleInfoClick = (report: any) => {
    setSelectedReport(report);
    setShowInfoModal(true);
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
          <h1 className="text-2xl font-bold text-[#1d2430]">Riwayat Laporan Penjualan Outlet</h1>

          <p className="text-[#7a8190] mt-1">
            Dashboard untuk merekap hasil penjualan di masing-masing cabang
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
              <p className="text-sm text-[#7a8190]">Total Penjualan</p>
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
                <th className="px-4 py-3 text-left text-sm font-medium text-[#7a8190]">Customer</th>
                <th className="px-4 py-3 text-left text-sm font-medium text-[#7a8190]">Order Number</th>
                <th className="px-4 py-3 text-left text-sm font-medium text-[#7a8190]">Total Amount</th>
                <th className="px-4 py-3 text-left text-sm font-medium text-[#7a8190]">Payment Method</th>
                <th className="px-4 py-3 text-left text-sm font-medium text-[#7a8190]">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e6eef7]">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-[#7a8190]">
                    <div className="flex items-center justify-center gap-2">
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-[#1283e3]"></div>
                      Memuat data...
                    </div>
                  </td>
                </tr>
              ) : filteredReports.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-[#7a8190]">
                    Tidak ada data laporan penjualan. Jika data Anda hilang, harap login kembali untuk sinkronisasi. {" "}
                    <a href="/login" className="text-[#1283e3] underline">Login</a>
                  </td>
                </tr>
              ) : (
                filteredReports.map((report) => (
                  <tr key={report.id} className="hover:bg-[#f8fafc]">
                    <td className="px-4 py-3 text-sm text-[#1d2430]">
                      {new Date(report.created_at).toLocaleDateString('id-ID')}
                    </td>
                    <td className="px-4 py-3 text-sm text-[#1d2430]">{report.outlet_name}</td>
                    <td className="px-4 py-3 text-sm text-[#1d2430]">{report.customer_name || '-'}</td>
                    <td className="px-4 py-3 text-sm text-[#1d2430]">{report.order_number || '-'}</td>
                    <td className="px-4 py-3 text-sm text-[#1d2430]">
                      Rp {Math.round(report.total_amount).toLocaleString('id-ID')}
                    </td>
                    <td className="px-4 py-3 text-sm text-[#1d2430]">
                      {report.payment_method || '-'}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex gap-2">
                        <button
                          onClick={() => handleInfoClick(report)}
                          className="text-[#1283e3] hover:text-[#0f6bb8] text-sm"
                        >
                          Detail
                        </button>
                        <button
                          onClick={() => handleDelete(report)}
                          className="text-red-600 hover:text-red-700 text-sm"
                          title="Hapus"
                        >
                          Hapus
                        </button>
                        <button
                          onClick={() => {
                            // Create Excel data for single report
                            const headers = ["Tanggal", "Outlet", "Customer", "Order Number", "Total Amount", "Payment Method", "Total Items"];
                            const data = [
                              headers,
                              [
                                new Date(report.created_at).toLocaleDateString('id-ID'),
                                report.outlet_name,
                                report.customer_name || '-',
                                report.order_number || '-',
                                Math.round(report.total_amount).toLocaleString('id-ID'),
                                report.payment_method || '-',
                                report.total_items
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
                              { wch: 12 }, // Tanggal
                              { wch: 20 }, // Outlet
                              { wch: 15 }, // Customer
                              { wch: 15 }, // Order Number
                              { wch: 15 }, // Total Amount
                              { wch: 15 }, // Payment Method
                              { wch: 12 }  // Total Items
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
                            XLSX.utils.book_append_sheet(wb, ws, "Laporan Penjualan");

                            // Generate Excel file and download
                            XLSX.writeFile(wb, `laporan_penjualan_${report.id}.xlsx`);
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

      {/* Info Modal */}
      {showInfoModal && selectedReport && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 max-w-md w-full mx-4">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-[#1d2430]">Detail Laporan</h3>
              <button
                onClick={() => setShowInfoModal(false)}
                className="text-[#7a8190] hover:text-[#1d2430]"
              >
                ✕
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <p className="text-sm text-[#7a8190]">Tanggal</p>
                <p className="text-sm text-[#1d2430]">{new Date(selectedReport.created_at).toLocaleDateString('id-ID')}</p>
              </div>
              <div>
                <p className="text-sm text-[#7a8190]">Outlet</p>
                <p className="text-sm text-[#1d2430]">{selectedReport.outlet_name}</p>
              </div>
              <div>
                <p className="text-sm text-[#7a8190]">Customer</p>
                <p className="text-sm text-[#1d2430]">{selectedReport.customer_name || '-'}</p>
              </div>
              <div>
                <p className="text-sm text-[#7a8190]">Total Amount</p>
                <p className="text-sm text-[#1d2430]">Rp {Math.round(selectedReport.total_amount).toLocaleString('id-ID')}</p>
              </div>
              <div>
                <p className="text-sm text-[#7a8190]">Payment Method</p>
                <p className="text-sm text-[#1d2430]">{selectedReport.payment_method || '-'}</p>
              </div>
              <div>
                <p className="text-sm text-[#7a8190]">Total Items</p>
                <p className="text-sm text-[#1d2430]">{selectedReport.total_items}</p>
              </div>
              {selectedReport.note && (
                <div>
                  <p className="text-sm text-[#7a8190]">Note</p>
                  <p className="text-sm text-[#1d2430]">{selectedReport.note}</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}