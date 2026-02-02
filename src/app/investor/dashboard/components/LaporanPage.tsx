"use client";

import { useState, useEffect } from "react";

type LaporanTab = "produk" | "pembelian" | "penjualan" | "penjualan-shift" | "pembayaran" | "multi-outlet";

interface LaporanPageProps {
  onTabChange?: (tab: LaporanTab) => void;
}

export default function LaporanPage({ onTabChange }: LaporanPageProps) {
  const [activeTab, setActiveTab] = useState<LaporanTab>("produk");
  const [selectedReport, setSelectedReport] = useState<string>("");
  const [searchKeyword, setSearchKeyword] = useState("");

  useEffect(() => {
    onTabChange?.(activeTab);
  }, [activeTab, onTabChange]);

  const tabs: Array<{ key: LaporanTab; label: string }> = [
    { key: "produk", label: "Laporan Produk" },
    { key: "pembelian", label: "Laporan Pembelian" },
    { key: "penjualan", label: "Laporan Penjualan" },
    { key: "penjualan-shift", label: "Laporan Penjualan Per Shift" },
    { key: "pembayaran", label: "Laporan Pembayaran" },
    { key: "multi-outlet", label: "Laporan Multi Outlet" },
  ];

  const getReportsForTab = (tab: LaporanTab): string[] => {
    switch (tab) {
      case "produk":
        return [
          "Sisa Stok Grup Produk",
          "Produk Status",
          "Sisa Stok Produk",
          "Stok Masuk",
          "Stok Keluar",
          "Qty Produk Keluar",
          "Usia Stok Produk",
          "Peringatan Sisa Stok",
          "Tingkatan Harga",
          "Penjualan Paket",
          "Rincian Penjualan Paket",
          "Sisa Stok Paket",
          "Pergerakan Stok",
          "Value Pergerakan berdasarkan tanggal",
          "Produk dihapus",
          "Stok Kedaluwarsa",
          "Stok FIFO",
          "Pergerakan Stok Kedaluwarsa & FIFO",
          "Perbandingan Stok & Stok FIFO",
          "Product dan Serial stok",
          "Rincian Produk Kiosk",
          "Rincian Pelanggan Kiosk",
        ];
      case "pembelian":
        return [
          "Rincian Pembelian",
          "Pembelian berdasarkan Tanggal",
          "Item Pembelian berdasarkan Tanggal",
          "Pembelian berdasarkan Supplier",
          "Pembelian berdasarkan Pembeli",
          "Retur Pembelian berdasarkan Tanggal",
          "Retur Pembelian berdasarkan Supplier",
          "Pembayaran yang belum lunas",
          "Pembayaran Pembelian",
          "Rekomendasi Pembelian",
        ];
      case "penjualan":
        return ["Laporan Penjualan 1", "Laporan Penjualan 2"];
      default:
        return [];
    }
  };

  const reports = getReportsForTab(activeTab);

  return (
    <div className="bg-white rounded-lg border border-[#e6eef7]">
      {/* Tabs */}
      <div className="flex border-b border-[#e6eef7] overflow-x-auto">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            onClick={() => {
              setActiveTab(tab.key);
              setSelectedReport("");
            }}
            className={`px-6 py-3 font-medium transition-colors whitespace-nowrap ${
              activeTab === tab.key
                ? "bg-[#e9f6ff] text-[#1283e3] border-b-2 border-[#1283e3]"
                : "text-[#7a8190] hover:text-[#1d2430] hover:bg-[#f8fafc]"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Main Content */}
      <div className="flex">
        {/* Left Sidebar */}
        <div className="w-80 border-r border-[#e6eef7] bg-white">
          <div className="p-4">
            <h3 className="font-semibold text-[#1d2430] mb-4">Daftar Laporan</h3>
            
            {/* Search */}
            <div className="mb-4">
              <input
                type="text"
                value={searchKeyword}
                onChange={(e) => setSearchKeyword(e.target.value)}
                placeholder="Ketikan keyword"
                className="w-full h-10 px-3 border border-[#e6eef7] rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-[#1283e3] focus:border-transparent"
              />
            </div>

            {/* Report List */}
            <div className="space-y-1 max-h-96 overflow-y-auto">
              {reports
                .filter(report => 
                  report.toLowerCase().includes(searchKeyword.toLowerCase())
                )
                .map((report) => (
                  <button
                    key={report}
                    onClick={() => setSelectedReport(report)}
                    className={`w-full text-left px-3 py-2 rounded-md text-sm transition-colors ${
                      selectedReport === report
                        ? "bg-[#e9f6ff] text-[#1283e3] font-medium"
                        : "text-[#7a8190] hover:bg-[#f8fafc] hover:text-[#1d2430]"
                    }`}
                  >
                    {report}
                  </button>
                ))}
            </div>
          </div>
        </div>

        {/* Right Content Area */}
        <div className="flex-1 p-6">
          {selectedReport ? (
            <ReportContent reportName={selectedReport} />
          ) : (
            <div className="flex items-center justify-center h-96 text-[#7a8190]">
              <div className="text-center">
                <div className="text-6xl mb-4">📊</div>
                <p>Pilih laporan dari sidebar untuk melihat detail</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function ReportContent({ reportName }: { reportName: string }) {
  const getTableHeaders = () => {
    if (reportName === "Rincian Pembelian") {
      return [
        { label: "No. Pembelian", sortable: true },
        { label: "Tanggal", sortable: true },
        { label: "Pembelian Oleh", sortable: true },
        { label: "Tanggal Diterima", sortable: true },
        { label: "No. Terima", sortable: true },
        { label: "Supplier", sortable: true },
        { label: "Subtotal", sortable: true },
        { label: "Diskon", sortable: true },
        { label: "Peng", sortable: true },
      ];
    } else if (reportName === "Penjualan berdasarkan SKU") {
      return [
        { label: "Produk", sortable: true },
        { label: "Nama Produk Alternatif", sortable: true },
        { label: "Variant", sortable: true },
        { label: "Grup", sortable: true },
        { label: "SKU", sortable: true },
        { label: "Barcode", sortable: true },
        { label: "Qty Terjual", sortable: true },
        { label: "Total Penjualan", sortable: true },
      ];
    }
    return [];
  };

  const headers = getTableHeaders();

  return (
    <div className="space-y-4">
      {/* Report Header */}
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold text-[#1d2430]">{reportName}</h2>
      </div>

      {/* Filters and Controls */}
      <div className="flex items-center gap-4 mb-6">
        <div className="flex items-center gap-2">
          <button className="h-10 px-3 rounded-md border border-[#e6eef7] bg-white text-[#1d2430] flex items-center gap-2">
            <span>🗓️</span>
            <span>26 Sep 25 - 26 Sep 25</span>
            <span className="text-[#97a1b2]">▾</span>
          </button>
        </div>
        
        {/* Conditional filter - only show for product reports */}
        {reportName === "Penjualan berdasarkan SKU" && (
          <div className="flex items-center gap-2">
            <button className="h-10 px-3 rounded-md border border-[#e6eef7] bg-white text-[#1d2430] flex items-center gap-2">
              <span>Non Paket</span>
              <span className="text-[#97a1b2]">▾</span>
            </button>
          </div>
        )}

        {/* Search - only show for product reports */}
        {reportName === "Penjualan berdasarkan SKU" && (
          <div className="flex-1 max-w-md">
            <input
              type="text"
              placeholder="Cari"
              className="w-full h-10 px-3 border border-[#e6eef7] rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-[#1283e3] focus:border-transparent"
            />
          </div>
        )}

        <div className="flex items-center gap-2">
          <button className="h-10 px-4 rounded-md bg-[#dc3545] text-white flex items-center gap-2">
            <span>📄</span>
            <span>PDF</span>
          </button>
          <button className="h-10 px-4 rounded-md bg-[#28a745] text-white flex items-center gap-2">
            <span>📊</span>
            <span>EXCEL</span>
          </button>
        </div>
      </div>

      {/* Data Table */}
      <div className="bg-white border border-[#e6eef7] rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-[#f8fafc] border-b border-[#e6eef7]">
              <tr>
                {headers.map((header, index) => (
                  <th key={index} className="px-4 py-3 text-left text-sm font-medium text-[#1d2430]">
                    <div className="flex items-center gap-1">
                      {header.label}
                      {header.sortable && <span className="text-[#97a1b2]">↑</span>}
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {/* Empty state - no data rows */}
              <tr>
                <td colSpan={headers.length} className="px-4 py-16 text-center text-[#7a8190]">
                  <div className="flex flex-col items-center">
                    <div className="text-4xl mb-2">📋</div>
                    <p>Tidak ada data untuk ditampilkan</p>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
