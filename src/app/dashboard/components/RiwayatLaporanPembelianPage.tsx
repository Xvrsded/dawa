"use client";

import { useState, useEffect } from "react";
import * as XLSX from 'xlsx';
import {
  SearchIcon,
  FilterIcon,
  DownloadIcon,
  CalendarIcon,
  BuildingIcon,
  PackageIcon,
  TrashIcon,
  TrendingUpIcon
} from "../../components/Icons";

interface PurchaseReport {
  id: string;
  outlet_id: string;
  purchase_date: string;
  total_amount: number;
  note: string;
  created_at: string;
  outlet_name: string;
  outlet_code: string;
  total_items: number;
  total_qty: number;
}

interface Outlet {
  id: string;
  name: string;
  code: string;
}

type CashLedgerRow = {
  id: string;
  outlet_id: string;
  cash_ledger_category_id: string;
  amount: number;
  description: string | null;
  file_attachment?: string | null;
  source_type?: string | null;
  created_at: string;
  updated_at: string | null;
  outlet_name?: string | null;
  category_name?: string | null;
  category_type?: string | null;
};

export default function RiwayatLaporanPembelianPage() {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedOutlet, setSelectedOutlet] = useState("");
  const [dateRange, setDateRange] = useState("all");
  const [sortBy, setSortBy] = useState("Tanggal Terbaru");
  const [isDownloading, setIsDownloading] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [purchaseReports, setPurchaseReports] = useState<PurchaseReport[]>([]);
  const [outlets, setOutlets] = useState<Outlet[]>([]);
  const [isInsertingSample, setIsInsertingSample] = useState(false);
  const [summary, setSummary] = useState({
    totalPurchase: 0,
    totalItems: 0,
    activeOutlets: 0,
    averagePerTransaction: 0
  });
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailRows, setDetailRows] = useState<CashLedgerRow[]>([]);
  const [detailReportDate, setDetailReportDate] = useState<string>("");
  const [detailOutletName, setDetailOutletName] = useState<string>("");

  // Insert sample data
  const handleInsertSampleData = async () => {
    setIsInsertingSample(true);
    try {
      const response = await fetch('/api/sample-data', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      const result = await response.json();

      if (result.success) {
        // Refresh data after inserting sample data
        const fetchPurchaseReports = async () => {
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

            const response = await fetch(`/api/laporan-pembelian?${params}`);
            const data = await response.json();

            if (data.success) {
              setPurchaseReports(data.data);

              // Calculate summary
              const totalPurchase = data.data.reduce((sum: number, report: PurchaseReport) => sum + report.total_amount, 0);
              const totalItems = data.data.reduce((sum: number, report: PurchaseReport) => sum + report.total_items, 0);
              const uniqueOutlets = new Set(data.data.map((report: PurchaseReport) => report.outlet_name)).size;
              const averagePerTransaction = data.data.length > 0 ? totalPurchase / data.data.length : 0;

              setSummary({
                totalPurchase,
                totalItems,
                activeOutlets: uniqueOutlets,
                averagePerTransaction
              });
            }
          } catch (error) {
            console.error('Error fetching purchase reports:', error);
          } finally {
            setIsLoading(false);
          }
        };

        // Also refresh outlets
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

        await Promise.all([fetchPurchaseReports(), fetchOutlets()]);

        alert('Sample data berhasil dimasukkan!');
      } else {
        alert('Gagal memasukkan sample data: ' + result.error);
      }
    } catch (error) {
      console.error('Error inserting sample data:', error);
      alert('Terjadi kesalahan saat memasukkan sample data');
    } finally {
      setIsInsertingSample(false);
    }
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

  // Fetch purchase reports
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

      const response = await fetch(`/api/laporan-pembelian?${params}`);
      const data = await response.json();

      if (data.success) {
        setPurchaseReports(data.data);

        // Calculate summary
        const totalPurchase = data.data.reduce((sum: number, report: PurchaseReport) => sum + parseFloat(report.total_amount.toString()), 0);
        const totalItems = data.data.reduce((sum: number, report: PurchaseReport) => sum + parseInt(report.total_items.toString()), 0);
        const uniqueOutlets = new Set(data.data.map((report: PurchaseReport) => report.outlet_name)).size;
        const averagePerTransaction = data.data.length > 0 ? totalPurchase / data.data.length : 0;

        setSummary({
          totalPurchase,
          totalItems,
          activeOutlets: uniqueOutlets,
          averagePerTransaction
        });
      }
    } catch (error) {
      console.error('Error fetching purchase reports:', error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadReports();
  }, [selectedOutlet, dateRange]);

  const handleDelete = async (report: PurchaseReport) => {
    if (!confirm('Apakah Anda yakin ingin menghapus laporan ini? Data akan dipindahkan ke Recycle Bin.')) return;

    try {
      const dateStr = new Date(report.purchase_date).toISOString().split('T')[0];
      const params = new URLSearchParams({
        outlet_id: report.outlet_id,
        date: dateStr
      });

      const response = await fetch(`/api/laporan-pembelian?${params}`, {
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

  // Derived data: apply search & sort on the client
  const sortedReports = [...purchaseReports].sort((a, b) => {
    if (sortBy === "Tanggal Terlama") {
      return new Date(a.purchase_date).getTime() - new Date(b.purchase_date).getTime();
    }
    if (sortBy === "Jumlah Terbesar") {
      return Number(b.total_amount) - Number(a.total_amount);
    }
    if (sortBy === "Jumlah Terkecil") {
      return Number(a.total_amount) - Number(b.total_amount);
    }
    // Default: Tanggal Terbaru
    return new Date(b.purchase_date).getTime() - new Date(a.purchase_date).getTime();
  });

  const filteredReports = sortedReports.filter((report) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    const dateStr = new Date(report.purchase_date)
      .toLocaleDateString("id-ID")
      .toLowerCase();
    return (
      report.outlet_name.toLowerCase().includes(q) ||
      (report.note || "").toLowerCase().includes(q) ||
      String(report.total_amount).includes(q) ||
      dateStr.includes(q)
    );
  });

  const handleDownloadExcel = () => {
    setIsDownloading(true);

    // Create Excel data from real data
    const headers = ["Tanggal", "Outlet", "Total Item", "Total Amount", "Note"];
    const data = [
      headers,
      ...filteredReports.map((report) => [
        new Date(report.purchase_date).toLocaleDateString("id-ID"),
        report.outlet_name,
        report.total_items,
        report.total_amount,
        report.note || "-",
      ]),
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
      { wch: 12 }, // Total Item
      { wch: 15 }, // Total Amount
      { wch: 20 }  // Note
    ];

    // Merge footer
    const footerRowIndex = data.length - 1;
    if (!ws['!merges']) ws['!merges'] = [];
    ws['!merges'].push({ s: { r: footerRowIndex, c: 0 }, e: { r: footerRowIndex, c: 4 } });

    // Attempt styling (center align)
    const footerCell = XLSX.utils.encode_cell({ r: footerRowIndex, c: 0 });
    if (ws[footerCell]) {
      ws[footerCell].s = {
        font: { italic: true, color: { rgb: "555555" } },
        alignment: { horizontal: "center" }
      };
    }

    // Add worksheet to workbook
    XLSX.utils.book_append_sheet(wb, ws, "Laporan Pembelian Outlet");

    // Generate Excel file and download
    XLSX.writeFile(wb, `riwayat_laporan_pembelian_outlet_${new Date().toISOString().split('T')[0]}.xlsx`);

    setIsDownloading(false);
  };

  const handleDownloadCSV = () => {
    const headers = ["Tanggal", "Outlet", "Total Item", "Total Amount", "Note"];
    const rows = filteredReports.map(r => [
      new Date(r.purchase_date).toLocaleDateString('id-ID'),
      r.outlet_name,
      r.total_items,
      r.total_amount,
      (r.note || '').replace(/\n|\r/g, ' ')
    ]);
    const csv = [headers, ...rows]
      .map(row => row.map(v => `"${String(v).replace(/"/g, '""')}"`).join(','))
      .join('\r\n');
    const blob = new Blob(["\ufeff" + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `riwayat_laporan_pembelian_outlet_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadPDF = () => {
    const win = window.open('', '_blank');
    if (!win) return;
    const rows = filteredReports.map(r => `
      <tr>
        <td style="padding:6px;border:1px solid #e6eef7">${new Date(r.purchase_date).toLocaleDateString('id-ID')}</td>
        <td style="padding:6px;border:1px solid #e6eef7">${r.outlet_name}</td>
        <td style="padding:6px;border:1px solid #e6eef7">${r.total_items}</td>
        <td style="padding:6px;border:1px solid #e6eef7">Rp ${Math.round(Number(r.total_amount)).toLocaleString('id-ID')}</td>
        <td style="padding:6px;border:1px solid #e6eef7">${r.note || '-'}</td>
      </tr>
    `).join('');
    win.document.write(`
      <html><head><title>Riwayat Laporan Pembelian Outlet</title>
      <style>
        body{font-family:Arial,Helvetica,sans-serif;color:#1d2430}
        h1{font-size:18px}
        table{border-collapse:collapse;width:100%}
        th{background:#f8fafc;border:1px solid #e6eef7;padding:6px;text-align:left}
      </style></head><body>
      <h1>Riwayat Laporan Pembelian Outlet</h1>
      <table>
        <thead><tr>
          <th>Tanggal</th><th>Outlet</th><th>Total Item</th><th>Total Amount</th><th>Note</th>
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
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#1d2430]">Riwayat Laporan Pembelian Outlet</h1>
          <p className="text-[#7a8190] mt-1">
            Dashboard untuk merekap hasil belanja di warehouse dan masing-masing cabang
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
          <button
            onClick={handleDownloadCSV}
            className="flex items-center gap-2 bg-[#1d2430] text-white px-4 py-2 rounded-lg hover:opacity-90"
          >
            <span>CSV</span>
          </button>
          <button
            onClick={handleDownloadPDF}
            className="flex items-center gap-2 bg-red-600 text-white px-4 py-2 rounded-lg hover:bg-red-700"
          >
            <span>PDF</span>
          </button>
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
              <p className="text-sm text-[#7a8190]">Total Pembelian</p>
              <p className="text-2xl font-bold text-[#1d2430]">
                Rp {Math.round(summary.totalPurchase).toLocaleString('id-ID')}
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
              <p className="text-sm text-[#7a8190]">Total Item</p>
              <p className="text-2xl font-bold text-[#1d2430]">{summary.totalItems}</p>
            </div>
            <div className="w-12 h-12 bg-[#e7f3ff] rounded-lg flex items-center justify-center">
              <PackageIcon className="w-6 h-6 text-[#1283e3]" />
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
                <th className="px-4 py-3 text-left text-sm font-medium text-[#7a8190]">Total Item</th>
                <th className="px-4 py-3 text-left text-sm font-medium text-[#7a8190]">Total Amount</th>
                <th className="px-4 py-3 text-left text-sm font-medium text-[#7a8190]">Note</th>
                <th className="px-4 py-3 text-left text-sm font-medium text-[#7a8190]">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e6eef7]">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-[#7a8190]">
                    <div className="flex items-center justify-center gap-2">
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-[#1283e3]"></div>
                      Memuat data...
                    </div>
                  </td>
                </tr>
              ) : filteredReports.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-[#7a8190]">
                    Tidak ada data laporan pembelian
                  </td>
                </tr>
              ) : (
                filteredReports.map((report) => (
                  <tr key={report.id} className="hover:bg-[#f8fafc]">
                    <td className="px-4 py-3 text-sm text-[#1d2430]">
                      {new Date(report.purchase_date).toLocaleDateString('id-ID')}
                    </td>
                    <td className="px-4 py-3 text-sm text-[#1d2430]">{report.outlet_name}</td>
                    <td className="px-4 py-3 text-sm text-[#1d2430]">{report.total_items}</td>
                    <td className="px-4 py-3 text-sm text-[#1d2430]">
                      Rp {Math.round(parseFloat(report.total_amount.toString())).toLocaleString('id-ID')}
                    </td>
                    <td className="px-4 py-3 text-sm text-[#1d2430]">
                      {report.note || '-'}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex gap-2">
                        <button
                          onClick={async () => {
                            try {
                              setDetailOpen(true);
                              setDetailLoading(true);
                              setDetailRows([]);
                              setDetailReportDate(report.purchase_date);
                              setDetailOutletName(report.outlet_name);
                              // Ambil semua transaksi kas untuk tanggal laporan yang dipilih (global, belum ada outlet_id/type yang rapi di cash_ledger)
                              const dateStr = new Date(report.purchase_date).toISOString().split('T')[0];
                              const res = await fetch(`/api/cash-ledger?scope=global&date=${encodeURIComponent(dateStr)}`);
                              const json = await res.json().catch(() => ({} as any));
                              if (res.ok && json?.success && Array.isArray(json.data)) {
                                const targetDay = new Date(report.purchase_date);
                                const sameDay = (a: Date, b: Date) =>
                                  a.getFullYear() === b.getFullYear() &&
                                  a.getMonth() === b.getMonth() &&
                                  a.getDate() === b.getDate();
                                const rows: CashLedgerRow[] = json.data.filter((r: any) => {
                                  const d = new Date(r.created_at);
                                  return sameDay(d, targetDay);
                                });
                                setDetailRows(rows);
                              }
                            } finally {
                              setDetailLoading(false);
                            }
                          }}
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
                            const headers = ["Tanggal", "Outlet", "Total Item", "Total Amount", "Note"];
                            const data = [
                              headers,
                              [
                                new Date(report.purchase_date).toLocaleDateString('id-ID'),
                                report.outlet_name,
                                report.total_items,
                                report.total_amount,
                                report.note || '-'
                              ]
                            ];

                            // Add footer
                            data.push([""]);
                            data.push(["Created by leeasy.id"]);

                            // Create workbook and worksheet
                            const wb = XLSX.utils.book_new();
                            const ws = XLSX.utils.aoa_to_sheet(data);
                            // Set column widths
                            // @ts-ignore
                            ws['!cols'] = [
                              { wch: 12 },
                              { wch: 20 },
                              { wch: 12 },
                              { wch: 15 },
                              { wch: 20 },
                            ];

                            // Merge footer
                            const footerRowIndex = data.length - 1;
                            if (!ws['!merges']) ws['!merges'] = [];
                            ws['!merges'].push({ s: { r: footerRowIndex, c: 0 }, e: { r: footerRowIndex, c: 4 } });

                            // Attempt styling
                            const footerCell = XLSX.utils.encode_cell({ r: footerRowIndex, c: 0 });
                            if (ws[footerCell]) {
                              ws[footerCell].s = {
                                font: { italic: true, color: { rgb: "555555" } },
                                alignment: { horizontal: "center" }
                              };
                            }

                            XLSX.utils.book_append_sheet(wb, ws, 'Detail Pembelian');
                            XLSX.writeFile(wb, `detail_pembelian_${new Date(report.purchase_date).toISOString().split('T')[0]}.xlsx`);
                          }}
                          className="text-[#1d2430] hover:opacity-80 text-sm"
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
      {/* Detail Modal (cash_ledger) */}
      {detailOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-xl w-full max-w-3xl p-6 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-lg font-semibold">Detail Kas</h3>
                <p className="text-sm text-[#7a8190]">Outlet: {detailOutletName || '-'} · Tanggal: {detailReportDate ? new Date(detailReportDate).toLocaleDateString('id-ID') : '-'}</p>
              </div>
              <button className="text-[#7a8190]" onClick={() => setDetailOpen(false)}>✕</button>
            </div>
            <div className="border rounded-lg overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-[#f8fafc] border-b border-[#e6eef7]">
                    <tr>
                      <th className="px-4 py-3 text-left text-sm font-medium text-[#7a8190]">Waktu</th>
                      <th className="px-4 py-3 text-left text-sm font-medium text-[#7a8190]">Kategori</th>
                      <th className="px-4 py-3 text-left text-sm font-medium text-[#7a8190]">Deskripsi</th>
                      <th className="px-4 py-3 text-left text-sm font-medium text-[#7a8190]">Jumlah</th>
                      <th className="px-4 py-3 text-left text-sm font-medium text-[#7a8190]">Lampiran</th>
                      <th className="px-4 py-3 text-left text-sm font-medium text-[#7a8190]">Sumber</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#e6eef7]">
                    {detailLoading ? (
                      <tr>
                        <td colSpan={6} className="px-4 py-6 text-center text-[#7a8190]">Memuat data...</td>
                      </tr>
                    ) : detailRows.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-4 py-6 text-center text-[#7a8190]">Tidak ada transaksi kas untuk tanggal ini</td>
                      </tr>
                    ) : (
                      detailRows.map((row) => (
                        <tr key={row.id} className="hover:bg-[#f8fafc]">
                          <td className="px-4 py-3 text-sm text-[#1d2430]">{new Date(row.created_at).toLocaleTimeString('id-ID')}</td>
                          <td className="px-4 py-3 text-sm text-[#1d2430]">{row.category_name || '-'}</td>
                          <td className="px-4 py-3 text-sm text-[#1d2430]">{row.description || '-'}</td>
                          <td className="px-4 py-3 text-sm text-[#1d2430]">Rp {Math.round(Number(row.amount || 0)).toLocaleString('id-ID')}</td>
                          <td className="px-4 py-3 text-sm text-[#1d2430]">
                            {row.file_attachment ? (
                              <a
                                href={row.file_attachment}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-[#1283e3] hover:text-[#0f6bb8] underline"
                              >
                                Lihat
                              </a>
                            ) : (
                              "-"
                            )}
                          </td>
                          <td className="px-4 py-3 text-sm text-[#1d2430]">{row.source_type || '-'}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                  {!detailLoading && detailRows.length > 0 && (
                    <tfoot>
                      <tr className="bg-[#f8fafc] border-t border-[#e6eef7]">
                        <td className="px-4 py-3 text-sm text-[#7a8190]" colSpan={3}>Total</td>
                        <td className="px-4 py-3 text-sm font-semibold text-[#1d2430]">
                          Rp {detailRows.reduce((s, r) => s + Number(r.amount || 0), 0).toLocaleString('id-ID')}
                        </td>
                        <td className="px-4 py-3 text-sm" colSpan={2}></td>
                      </tr>
                    </tfoot>
                  )}
                </table>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}