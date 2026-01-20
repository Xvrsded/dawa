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
  const router = useRouter();

  const formatRp = (n: number | string | null | undefined) =>
    `Rp ${Number(n || 0).toLocaleString("id-ID")}`;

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
        const list: Tx[] = Array.isArray(json?.data)
          ? json.data.filter((item: any) => item.status !== 'draft')
          : Array.isArray(json)
          ? json.filter((item: any) => item.status !== 'draft')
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
  }, [selectedOutlet, selectedStatus]);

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

    return list;
  }, [data, search, startDate, endDate]);

  const totalTransaksi = filteredData.length;
  const totalNominal = useMemo(
    () => filteredData.reduce((s, t) => s + Number(t.total_amount || 0), 0),
    [filteredData]
  );
  const totalItems = useMemo(
    () => filteredData.reduce((s, t) => s + (t.items?.length || 0), 0),
    [filteredData]
  );

  return (
    <div className="flex flex-col">
      <div className="text-xl font-semibold text-[#1d2430] mb-2">Transaksi</div>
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
          <div className="text-sm text-[#7a8190]">Dengan Jumlah Item</div>
          <div className="text-2xl font-bold text-[#1d2430]">{totalItems}</div>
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
            onFocus={() => setIsSearchFocused(true)}
            onBlur={() => setIsSearchFocused(false)}
          />
        </div>
        <div className="h-10 flex items-center gap-2">
          <select
            className="h-10 px-3 rounded-md bg-white border border-[#dfe7f3] text-sm"
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
          >
            <option value="all">Semua</option>
            <option value="success">Sukses</option>
            <option value="cancelled">Batal</option>
            <option value="failed">Gagal</option>
          </select>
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
                {!loading && !error && filteredData.length > 0 && (
                  filteredData.map((t) => (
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
                        <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                          t.status === 'success' ? 'bg-green-100 text-green-800' :
                          t.status === 'cancelled' ? 'bg-red-100 text-red-800' :
                          t.status === 'failed' ? 'bg-yellow-100 text-yellow-800' :
                          'bg-gray-100 text-gray-800'
                        }`}>
                          {t.status || "-"}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center pr-2">{t.payment_method_name || "-"}</td>
                      <td className="px-4 py-3 text-center pr-2 font-semibold">{formatRp(t.total_amount)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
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
                                    <span className={`px-2 py-1 rounded text-xs font-medium ${
                                      it.item_type === 'PROMO' 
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
    </div>
  );
}
