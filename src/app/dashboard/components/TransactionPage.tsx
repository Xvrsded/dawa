"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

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
  reciept_url: string | null;
  note: string | null;
  status: string;
  created_at: string;
  updated_at: string;
  customer?: { id: string; name: string | null; wa_number: string | null };
  outlet?: { id: string; name: string | null };
  items: TxItem[];
  cash_received?: number;
  change?: number;
};

export default function TransactionPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<Tx[]>([]);
  const [detail, setDetail] = useState<Tx | null>(null);
  const [outlets, setOutlets] = useState<Array<{ id: string; name: string }>>([]);
  const [selectedOutlet, setSelectedOutlet] = useState<string>("all");
  const [search, setSearch] = useState<string>("");
  const [startDate, setStartDate] = useState<string>("");
  const [endDate, setEndDate] = useState<string>("");
  const router = useRouter();

  const formatRp = (n: number | string | null | undefined) =>
    `Rp ${Number(n || 0).toLocaleString("id-ID")}`;

  useEffect(() => {
    let mounted = true;
    const run = async () => {
      setLoading(true);
      setError(null);
      try {
        const url = new URL(typeof window !== 'undefined' ? window.location.origin + "/api/transaction" : "http://localhost/api/transaction");
        if (selectedOutlet !== "all") url.searchParams.set("outlet_id", selectedOutlet);
        const res = await fetch(url.toString(), { cache: "no-store", credentials: "include" });
        const json = await res.json().catch(() => ({}));
        if (res.status === 401) {
          if (mounted) router.push('/login');
          return;
        }
        if (!res.ok) throw new Error(json?.message || `HTTP ${res.status}`);
        const list: Tx[] = Array.isArray(json?.data)
          ? json.data
          : Array.isArray(json)
          ? json
          : [];
        if (mounted) setData(list);
      } catch (e: any) {
        if (mounted) setError(e?.message || "Gagal memuat data");
      } finally {
        if (mounted) setLoading(false);
      }
    };
    run();
    return () => {
      mounted = false;
    };
  }, [selectedOutlet]);

  // Fetch outlets for filter
  useEffect(() => {
    let mounted = true;
    const loadOutlets = async () => {
      try {
        const res = await fetch('/api/outlet', { cache: 'no-store', credentials: 'include' });
        if (res.status === 401) {
          if (mounted) router.push('/login');
          return;
        }
        const json = await res.json().catch(() => ({}));
        const rows: any[] = Array.isArray(json?.data) ? json.data : Array.isArray(json) ? json : [];
        const opt = rows.map((o) => ({ id: o.id, name: o.name || '-' }));
        if (mounted) setOutlets(opt);
      } catch {
        // ignore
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

    return list;
  }, [data, search, startDate, endDate]);

  const totalTransaksi = filteredData.length;
  const totalNominal = useMemo(
    () => filteredData.reduce((s, t) => s + Number(t.total_amount || 0), 0),
    [filteredData]
  );

  return (
    <div className="flex flex-col">
      <div className="text-xl font-semibold text-[#1d2430] mb-2">Transaksi</div>
      <div className="text-sm text-[#7a8190] mb-3">{totalTransaksi} Transaksi</div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-4">
        <div className="bg-white rounded-lg border p-4">
          <div className="text-sm text-[#7a8190]">Total Transaksi</div>
          <div className="text-2xl font-bold text-[#1d2430]">{totalTransaksi}</div>
        </div>
        <div className="bg-white rounded-lg border p-4">
          <div className="text-sm text-[#7a8190]">Total Nominal</div>
          <div className="text-2xl font-bold text-[#1d2430]">{formatRp(totalNominal)}</div>
        </div>
        <div className="bg-white rounded-lg border p-4">
          <div className="text-sm text-[#7a8190]">Dgn Item</div>
          <div className="text-2xl font-bold text-[#1d2430]">{data.reduce((s,t)=> s + (t.items?.length||0), 0)}</div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3 mb-2">
        <div className="h-10 px-3 rounded-md bg-white border border-[#dfe7f3] flex items-center gap-2">
          <span className="text-[#7a8190]">🔍</span>
          <input
            placeholder="Cari No. Order / Keterangan / Outlet"
            className="outline-none flex-1 h-full pr-3 text-sm"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="h-10 flex items-center gap-2">
          <select
            className="h-10 px-3 rounded-md bg-white border border-[#dfe7f3] text-sm"
            value={selectedOutlet}
            onChange={(e) => setSelectedOutlet(e.target.value)}
          >
            <option value="all">Semua Outlet</option>
            {outlets.map((o) => (
              <option key={o.id} value={o.id}>{o.name}</option>
            ))}
          </select>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="date"
            className="h-10 px-3 rounded-md bg-white border border-[#dfe7f3] text-sm"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
          />
          <span className="text-[#7a8190] text-sm">sampai</span>
          <input
            type="date"
            className="h-10 px-3 rounded-md bg-white border border-[#dfe7f3] text-sm"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
          />
        </div>
      </div>
      <div className="mb-3 text-xs text-[#7a8190]">
        Klik baris transaksi untuk melihat detail transaksi.
      </div>

      <div className="rounded-xl border border-[#e6eef7] bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <div className="min-w-[720px]">
            <div className="grid grid-cols-[200px_160px_1fr_160px_120px_120px] px-4 py-3 text-[#1d2430] font-medium border-b border-[#eef2f7] text-sm">
              <div>No. Order</div>
              <div>Waktu</div>
              <div>Keterangan</div>
              <div>Outlet</div>
              <div className="text-right pr-2">Metode</div>
              <div className="text-right pr-2">Total</div>
            </div>
            {loading && <div className="p-8 text-center text-[#7a8190]">Memuat...</div>}
            {!loading && error && (
              <div className="p-8 text-center text-red-600">
                {error} {" "}
                <a href="/login" className="underline">Login</a>
              </div>
            )}
            {!loading && !error && filteredData.length === 0 && (
              <div className="p-8 text-center text-[#7a8190]">
                Data tidak ditemukan. Jika data Anda hilang, harap login kembali untuk sinkronisasi. {" "}
                <a href="/login" className="text-[#1283e3] underline">Login</a>
              </div>
            )}
            {!loading && !error && filteredData.length > 0 && (
              <div>
                {filteredData.map((t) => (
                  <button
                    key={t.id}
                    onClick={() => setDetail(t)}
                    className="w-full grid grid-cols-[200px_160px_1fr_160px_120px_120px] px-4 py-3 border-b border-[#eef2f7] text-sm text-left hover:bg-[#f9fbff]"
                  >
                    <div className="truncate" title={t.order_number || "-"}>{t.order_number || "-"}</div>
                    <div>{new Date(t.created_at).toLocaleString("id-ID")}</div>
                    <div className="text-[#525a69] truncate">{t.note || "-"}</div>
                    <div className="truncate" title={t.outlet?.name || t.outlet?.id || "-"}>{t.outlet?.name || "-"}</div>
                    <div className="text-right pr-2">{t.payment_method || "-"}</div>
                    <div className="text-right pr-2 font-semibold">{formatRp(t.total_amount)}</div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {detail && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl w-full max-w-3xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between px-5 py-4 border-b">
              <div className="font-semibold text-lg">Detail Transaksi</div>
              <button className="text-[#7a8190] hover:text-red-600" onClick={() => setDetail(null)}>✕</button>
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
                  <div className="font-medium">{detail.payment_method || "-"}</div>
                </div>
              </div>

              <div>
                <div className="text-[#1d2430] font-semibold mb-2">Item</div>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm border">
                    <thead className="bg-[#f6f8fb]">
                      <tr>
                        <th className="p-2 border">Nama Produk</th>
                        <th className="p-2 border text-right">Harga</th>
                        <th className="p-2 border text-right">Qty</th>
                        <th className="p-2 border text-right">Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(detail.items || []).map((it) => (
                        <tr key={it.id}>
                          <td className="p-2 border">{it.menu_name || "-"}</td>
                          <td className="p-2 border text-right">{formatRp(it.unit_price)}</td>
                          <td className="p-2 border text-right">{Number(it.qty || 0)}</td>
                          <td className="p-2 border text-right">{formatRp(it.line_total)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3 bg-gray-50 rounded border flex items-center justify-between">
                  <span className="font-semibold text-gray-700">Grand Total</span>
                  <span className="font-bold text-gray-900">{formatRp(detail.total_amount)}</span>
                </div>
                <div className="p-3 bg-gray-50 rounded border flex items-center justify-between">
                  <span className="font-semibold text-gray-700">Kembalian</span>
                  <span className="font-bold text-gray-900">{formatRp(detail.change)}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
