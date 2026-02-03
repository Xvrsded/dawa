"use client";

import { useEffect, useState } from "react";
import * as XLSX from "xlsx";
import { SearchIcon, FilterIcon, DownloadIcon, CalendarIcon, BuildingIcon, ShoppingBagIcon, TrendingUpIcon, TrashIcon } from "../../components/Icons";

type Row = {
  id: string;
  issued_at: string | null;
  status: string | null;
  note: string | null;
  created_at: string;
  warehouse_name: string | null;
  outlet_name: string | null;
  total_items: number;
  total_qty: number;
  total_amount: number;
};

type Warehouse = { id: string; name: string };

export default function RiwayatLaporanPenjualanWHPage() {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedWarehouse, setSelectedWarehouse] = useState("");
  const [selectedOutlet, setSelectedOutlet] = useState("");
  const [dateRange, setDateRange] = useState("all");
  const [sortBy, setSortBy] = useState("Tanggal Terbaru");
  const [isDownloading, setIsDownloading] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [rows, setRows] = useState<Row[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [outlets, setOutlets] = useState<{ id: string; name: string }[]>([]);
  const [summary, setSummary] = useState({ totalAmount: 0, totalQty: 0, totalTx: 0 });
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailRow, setDetailRow] = useState<Row | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailItems, setDetailItems] = useState<Array<{ id: string; item_name: string | null; qty: number | null; unit_cost: number | null; batch_number: string | null }>>([]);

  useEffect(() => {
    const loadRefs = async () => {
      try {
        const [whRes, outRes] = await Promise.all([
          // Fetch all warehouses with a large limit to ensure we get all of them
          fetch("/api/warehouse?limit=1000"),
          // Fetch all outlets with a large limit to ensure we get all of them
          fetch("/api/outlet?limit=1000"),
        ]);
        const whData = await whRes.json();
        const outData = await outRes.json();
        setWarehouses(Array.isArray(whData) ? whData : whData.data || []);
        setOutlets(outData?.data || []);
      } catch { }
    };
    loadRefs();
  }, []);

  const loadData = async () => {
    setIsLoading(true);
    try {
      const params = new URLSearchParams();
      if (selectedWarehouse) params.append("warehouse_id", selectedWarehouse);
      if (selectedOutlet) params.append("outlet_id", selectedOutlet);
      if (dateRange && dateRange !== "all") {
        const endDate = new Date();
        const startDate = new Date();
        startDate.setDate(endDate.getDate() - parseInt(dateRange));
        params.append("start_date", startDate.toISOString().split("T")[0]);
        params.append("end_date", endDate.toISOString().split("T")[0]);
      }
      params.append("page", "1");
      params.append("limit", "100");
      const res = await fetch(`/api/laporan-penjualan-wh?${params}`);
      const json = await res.json();
      const data: Row[] = json?.data || [];
      setRows(data);
      const totalAmount = data.reduce((s, r) => s + Number(r.total_amount || 0), 0);
      const totalQty = data.reduce((s, r) => s + Number(r.total_qty || 0), 0);
      setSummary({ totalAmount, totalQty, totalTx: data.length });
    } catch (e) {
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [selectedWarehouse, selectedOutlet, dateRange]);

  const handleDelete = async (row: Row) => {
    if (!confirm('Apakah Anda yakin ingin menghapus laporan ini? Data akan dipindahkan ke Recycle Bin.')) return;
    try {
      const res = await fetch(`/api/laporan-penjualan-wh?id=${row.id}`, { method: "DELETE" });
      const json = await res.json();
      if (json.success) {
        alert("Berhasil dihapus");
        loadData();
      } else {
        alert("Gagal: " + json.error);
      }
    } catch (e) {
      alert("Error menghapus");
    }
  };

  const filtered = rows.filter((r) => {
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return (
      (r.warehouse_name || "").toLowerCase().includes(q) ||
      (r.outlet_name || "").toLowerCase().includes(q) ||
      (r.note || "").toLowerCase().includes(q)
    );
  });

  const exportExcel = () => {
    setIsDownloading(true);
    try {
      const ws = XLSX.utils.json_to_sheet(
        filtered.map((r) => ({
          Tanggal: r.issued_at ? new Date(r.issued_at).toISOString().slice(0, 10) : "",
          Gudang: r.warehouse_name || "",
          Outlet: r.outlet_name || "",
          Item: r.total_items,
          Qty: r.total_qty,
          Total: r.total_amount,
          Status: r.status || "",
          Catatan: r.note || "",
        }))
      );

      // Add Footer
      const range = XLSX.utils.decode_range(ws['!ref'] || "A1");
      const footerRow = range.e.r + 2;
      const footerAddr = XLSX.utils.encode_cell({ r: footerRow, c: 0 });
      ws[footerAddr] = { t: 's', v: "Created by leeasy.id" };

      // Merge
      if (!ws['!merges']) ws['!merges'] = [];
      ws['!merges'].push({ s: { r: footerRow, c: 0 }, e: { r: footerRow, c: 7 } }); // 8 columns total (0-7)

      // Update range
      range.e.r = footerRow;
      ws['!ref'] = XLSX.utils.encode_range(range);

      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Penjualan WH");
      XLSX.writeFile(wb, `penjualan_wh_${Date.now()}.xlsx`);
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <div className="p-4">
      <div className="grid grid-cols-1 md:grid-cols-4 gap-3 mb-4">
        <div className="bg-white rounded-xl p-4 shadow-sm flex items-center gap-3">
          <TrendingUpIcon className="w-6 h-6 text-[#1283e3]" />
          <div>
            <div className="text-xs text-gray-500">Total Nominal</div>
            <div className="text-lg font-semibold">{summary.totalAmount.toLocaleString()}</div>
          </div>
        </div>
        <div className="bg-white rounded-xl p-4 shadow-sm flex items-center gap-3">
          <ShoppingBagIcon className="w-6 h-6 text-[#1283e3]" />
          <div>
            <div className="text-xs text-gray-500">Total Transaksi</div>
            <div className="text-lg font-semibold">{summary.totalTx}</div>
          </div>
        </div>
        <div className="bg-white rounded-xl p-4 shadow-sm flex items-center gap-3">
          <BuildingIcon className="w-6 h-6 text-[#1283e3]" />
          <div>
            <div className="text-xs text-gray-500">Total Qty</div>
            <div className="text-lg font-semibold">{summary.totalQty}</div>
          </div>
        </div>
        <div className="bg-white rounded-xl p-4 shadow-sm flex items-center justify-between">
          <button onClick={exportExcel} className="px-3 py-2 bg-[#1283e3] text-white rounded-lg flex items-center gap-2 disabled:opacity-60" disabled={isDownloading}>
            <DownloadIcon className="w-4 h-4" /> Export
          </button>
        </div>
      </div>

      <div className="bg-white rounded-xl p-4 shadow-sm mb-4 grid grid-cols-1 md:grid-cols-6 gap-3">
        <div className="col-span-2 flex items-center gap-2 border rounded-lg px-3">
          <SearchIcon className="w-4 h-4 text-gray-500" />
          <input className="w-full py-2 outline-none" placeholder="Cari..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} />
        </div>
        <select
          className="border rounded-lg px-3 py-2 max-h-60 overflow-y-auto"
          style={{
            maxHeight: '240px',
            overflowY: 'auto'
          }}
          value={selectedWarehouse}
          onChange={(e) => setSelectedWarehouse(e.target.value)}
        >
          <option value="">Semua Gudang</option>
          {warehouses.map((w) => (
            <option key={w.id} value={w.id}>{w.name}</option>
          ))}
        </select>
        <select
          className="border rounded-lg px-3 py-2 max-h-60 overflow-y-auto"
          style={{
            maxHeight: '240px',
            overflowY: 'auto'
          }}
          value={selectedOutlet}
          onChange={(e) => setSelectedOutlet(e.target.value)}
        >
          <option value="">Semua Outlet</option>
          {outlets.map((o) => (
            <option key={o.id} value={o.id}>{o.name}</option>
          ))}
        </select>
        <select className="border rounded-lg px-3 py-2" value={dateRange} onChange={(e) => setDateRange(e.target.value)}>
          <option value="all">Semua Waktu</option>
          <option value="7">7 Hari</option>
          <option value="30">30 Hari</option>
          <option value="90">90 Hari</option>
        </select>
        <button className="border rounded-lg px-3 py-2 flex items-center gap-2"><FilterIcon className="w-4 h-4" />Filter</button>
      </div>

      <div className="bg-white rounded-xl shadow-sm overflow-auto">
        <table className="min-w-full text-sm">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-4 py-2 text-left">Tanggal</th>
              <th className="px-4 py-2 text-left">Gudang</th>
              <th className="px-4 py-2 text-left">Outlet</th>
              <th className="px-4 py-2 text-right">Item</th>
              <th className="px-4 py-2 text-right">Qty</th>
              <th className="px-4 py-2 text-right">Total</th>
              <th className="px-4 py-2 text-left">Status</th>
              <th className="px-4 py-2 text-left">Aksi</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr><td className="px-4 py-6" colSpan={8}>Memuat...</td></tr>
            ) : filtered.length === 0 ? (
              <tr><td className="px-4 py-6" colSpan={8}>Tidak ada data</td></tr>
            ) : (
              filtered.map((r) => (
                <tr key={r.id} className="border-t hover:bg-[#f9fbff]">
                  <td className="px-4 py-2">{r.issued_at ? new Date(r.issued_at).toLocaleString() : "-"}</td>
                  <td className="px-4 py-2">{r.warehouse_name || "-"}</td>
                  <td className="px-4 py-2">{r.outlet_name || "-"}</td>
                  <td className="px-4 py-2 text-right">{r.total_items}</td>
                  <td className="px-4 py-2 text-right">{r.total_qty}</td>
                  <td className="px-4 py-2 text-right">{Number(r.total_amount || 0).toLocaleString()}</td>
                  <td className="px-4 py-2">{r.status || "-"}</td>
                  <td className="px-4 py-2 flex gap-2">
                    <button
                      className="px-3 py-1.5 rounded bg-[#1283e3] text-white text-xs hover:bg-[#0f6bb8]"
                      onClick={async () => {
                        setDetailRow(r);
                        setDetailOpen(true);
                        setDetailLoading(true);
                        setDetailItems([]);
                        try {
                          const res = await fetch(`/api/warehouse-sale-item?warehouse_sale_id=${encodeURIComponent(r.id)}`, { cache: 'no-store' });
                          const json = await res.json().catch(() => []);
                          const items: any[] = Array.isArray(json) ? json : Array.isArray(json?.data) ? json.data : [];
                          setDetailItems(items.map((it) => ({
                            id: it.id,
                            item_name: it.item_name ?? null,
                            qty: it.qty ?? it.qty_issued ?? null,
                            unit_cost: it.unit_cost ?? it.unit_price ?? null,
                            batch_number: it.batch_number ?? null,
                          })));
                        } finally {
                          setDetailLoading(false);
                        }
                      }}
                    >
                      Detail
                    </button>
                    <button
                      className="px-3 py-1.5 rounded bg-red-600 text-white text-xs hover:bg-red-700"
                      onClick={() => handleDelete(r)}
                      title="Hapus"
                    >
                      <TrashIcon className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {detailOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl w-full max-w-3xl max-h-[90vh] overflow-auto">
            <div className="flex items-center justify-between px-5 py-4 border-b">
              <div className="font-semibold text-lg">Detail Penjualan WH</div>
              <button className="text-gray-500 hover:text-red-600" onClick={() => setDetailOpen(false)}>✕</button>
            </div>
            <div className="p-5 space-y-3 text-sm">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <div className="text-gray-500">Tanggal</div>
                  <div className="font-medium">{detailRow?.issued_at ? new Date(detailRow.issued_at).toLocaleString() : '-'}</div>
                </div>
                <div>
                  <div className="text-gray-500">Status</div>
                  <div className="font-medium">{detailRow?.status || '-'}</div>
                </div>
                <div>
                  <div className="text-gray-500">Gudang</div>
                  <div className="font-medium">{detailRow?.warehouse_name || '-'}</div>
                </div>
                <div>
                  <div className="text-gray-500">Outlet</div>
                  <div className="font-medium">{detailRow?.outlet_name || '-'}</div>
                </div>
                <div>
                  <div className="text-gray-500">Total</div>
                  <div className="font-medium">{Number(detailRow?.total_amount || 0).toLocaleString()}</div>
                </div>
                <div className="col-span-1 md:col-span-1">
                  <div className="text-gray-500">Catatan</div>
                  <div className="font-medium">{detailRow?.note || '-'}</div>
                </div>
              </div>

              <div className="mt-2">
                <div className="font-semibold mb-2">Item</div>
                <div className="overflow-x-auto border rounded">
                  <table className="w-full text-sm">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="p-2 text-left">Nama Item</th>
                        <th className="p-2 text-right">Qty</th>
                        <th className="p-2 text-right">Unit Cost</th>
                        <th className="p-2 text-right">Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {detailLoading ? (
                        <tr><td className="p-3" colSpan={4}>Memuat...</td></tr>
                      ) : detailItems.length === 0 ? (
                        <tr><td className="p-3" colSpan={4}>Tidak ada item</td></tr>
                      ) : (
                        detailItems.map((it) => (
                          <tr key={it.id} className="border-t">
                            <td className="p-2">{it.item_name || '-'}</td>
                            <td className="p-2 text-right">{Number(it.qty || 0)}</td>
                            <td className="p-2 text-right">{Number(it.unit_cost || 0).toLocaleString()}</td>
                            <td className="p-2 text-right">{Number((it.qty || 0) * (it.unit_cost || 0)).toLocaleString()}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
