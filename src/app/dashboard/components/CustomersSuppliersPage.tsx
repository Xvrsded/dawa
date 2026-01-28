"use client";

import { useEffect, useState } from "react";

interface CustomersSuppliersPageProps {
  initialTab?: "pelanggan" | "tipe" | "ulasan" | "kepuasan" | "supplier";
  onTabChange?: (tab: "pelanggan" | "tipe" | "ulasan" | "kepuasan" | "supplier") => void;
}

export default function CustomersSuppliersPage({ initialTab = "pelanggan", onTabChange }: CustomersSuppliersPageProps) {
  const [tab, setTab] = useState(initialTab);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [viewMode, setViewMode] = useState<"top10" | "all">("top10");
  const [selectedOutlet, setSelectedOutlet] = useState<string>("all");
  const [dateRange, setDateRange] = useState<{ start: string; end: string }>({ start: "", end: "" });
  const [customers, setCustomers] = useState<
    Array<{
      id: string;
      full_name: string;
      wa_number?: string;
      created_at?: string;
      // optional extended fields from API
      total_spent?: number; // total belanja pelanggan
      outlet_name?: string; // lokasi outlet pendaftaran member
      registration_outlet_name?: string;
      [key: string]: any;
    }>
  >([]);

  const [customerTotals, setCustomerTotals] = useState<
    Record<string, { total: number; outlet_id?: string }>
  >({});
  const [outletMap, setOutletMap] = useState<Record<string, string>>({});

  const makeCustomerGroupKey = (c: { wa_number?: string; full_name?: string; id?: string }) => {
    const wa = (c.wa_number || "").trim();
    if (wa) return `wa:${wa}`;
    const name = (c.full_name || "").trim().toLowerCase();
    if (name) return `name:${name}`;
    return `id:${String(c.id || "")}`;
  };

  const TabButton = ({ k, label, locked = false }: { k: typeof tab; label: string; locked?: boolean }) => (
    <button
      onClick={() => {
        if (locked) return;
        setTab(k);
        onTabChange?.(k);
      }}
      className={`px-5 py-3 border-b-2 text-sm font-medium transition-colors ${
        tab === k ? "border-[#1283e3] text-[#1283e3] bg-[#e9f6ff]" : "border-transparent text-[#7a8190] hover:text-[#1d2430] hover:bg-[#f8fafc]"
      } ${locked ? "opacity-60 cursor-not-allowed" : ""}`}
    >
      {label} {locked ? "🔒" : ""}
    </button>
  );

  useEffect(() => {
    let stop = false;
    const run = async () => {
      try {
        setIsLoading(true);
        setError(null);

        const [custRes, trxRes, outletRes] = await Promise.all([
          fetch(`/api/customer?page=1&limit=100`),
          fetch(`/api/transaction`),
          fetch(`/api/outlet`),
        ]);

        // Pelanggan
        const custJson = await custRes.json();
        const custRows = Array.isArray(custJson?.data) ? custJson.data : Array.isArray(custJson) ? custJson : [];

        // Transaksi
        // Note: /api/transaction mengembalikan 1 baris per item (karena join transaction_item).
        // Jadi perlu dedupe per transaction_id supaya total_amount tidak dobel.
        let totals: Record<string, { total: number; outlet_id?: string; last_tx_at?: number }> = {};
        try {
          const trxJson = await trxRes.json();
          const trxRows = Array.isArray(trxJson?.data) ? trxJson.data : Array.isArray(trxJson) ? trxJson : [];

          const seenTx = new Set<string>();
          trxRows.forEach((tx: any) => {
            const customerId = (tx.customer_id ?? tx?.customer?.id) as
              | string
              | null
              | undefined;
            if (!customerId) return;

            const transactionId = String(tx.transaction_id ?? tx.id ?? "");
            if (!transactionId) return;

            const createdAtMs = tx.created_at ? new Date(tx.created_at).getTime() : 0;

            const outletId = (tx.outlet_id ?? tx?.outlet?.id) as
              | string
              | null
              | undefined;

            if (!totals[customerId]) {
              totals[customerId] = {
                total: 0,
                outlet_id: outletId ?? undefined,
                last_tx_at: createdAtMs,
              };
            }

            // sum total_amount hanya sekali per transaksi
            if (!seenTx.has(transactionId)) {
              const amount = Number(tx.total_amount ?? 0);
              totals[customerId].total += isNaN(amount) ? 0 : amount;
              seenTx.add(transactionId);
            }

            // outlet_id ambil dari transaksi terbaru untuk customer tsb
            const prevMs = totals[customerId].last_tx_at ?? 0;
            if (createdAtMs >= prevMs) {
              totals[customerId].last_tx_at = createdAtMs;
              if (outletId) {
                totals[customerId].outlet_id = String(outletId);
              }
            }
          });
        } catch (e) {
          // kalau gagal baca transaksi, biarkan totals kosong
          totals = {};
        }

        // Outlet
        let outletMapLocal: Record<string, string> = {};
        try {
          const outletJson = await outletRes.json();
          const outletRows = Array.isArray(outletJson?.data)
            ? outletJson.data
            : Array.isArray(outletJson)
            ? outletJson
            : [];

          outletRows.forEach((o: any) => {
            if (!o?.id) return;
            const name = (o.name as string | undefined) ?? (o.outlet_name as string | undefined) ?? "-";
            outletMapLocal[o.id] = name;
          });
        } catch (e) {
          outletMapLocal = {};
        }

        if (!stop) {
          // Gabungkan pelanggan yang duplikat (mis. nama/WA sama), supaya 1 pelanggan hanya 1 baris.
          // Key utama: wa_number. Fallback: full_name.
          // Total belanja dijumlahkan dari semua customer_id yang masuk grup tsb.
          const grouped = new Map<
            string,
            {
              rep: any;
              customerIds: Set<string>;
              earliestCreatedAtMs: number;
            }
          >();

          (custRows as any[]).forEach((c: any) => {
            const key = makeCustomerGroupKey(c);
            const createdAtMs = c?.created_at ? new Date(c.created_at).getTime() : Number.POSITIVE_INFINITY;
            const customerId = String(c?.id ?? "");

            if (!grouped.has(key)) {
              const rep = { ...c, id: key };
              const ids = new Set<string>();
              if (customerId) ids.add(customerId);
              grouped.set(key, {
                rep,
                customerIds: ids,
                earliestCreatedAtMs: createdAtMs,
              });
              return;
            }

            const g = grouped.get(key)!;
            if (customerId) g.customerIds.add(customerId);

            // Pilih representatif: created_at paling awal
            if (createdAtMs < g.earliestCreatedAtMs) {
              g.earliestCreatedAtMs = createdAtMs;
              g.rep = { ...c, id: key };
            }
          });

          const groupedCustomers = Array.from(grouped.values())
            .sort((a, b) => a.earliestCreatedAtMs - b.earliestCreatedAtMs)
            .map((g) => g.rep);

          const cleanedTotals: Record<string, { total: number; outlet_id?: string }> = {};

          grouped.forEach((g, key) => {
            let sum = 0;
            let latestOutletId: string | undefined = undefined;
            let latestMs = 0;

            g.customerIds.forEach((cid) => {
              const t = totals[cid];
              if (!t) return;
              sum += Number(t.total || 0);
              const ms = Number(t.last_tx_at || 0);
              if (ms >= latestMs) {
                latestMs = ms;
                if (t.outlet_id) latestOutletId = String(t.outlet_id);
              }
            });

            cleanedTotals[key] = { total: sum, outlet_id: latestOutletId };
          });

          setCustomers(groupedCustomers);
          setCustomerTotals(cleanedTotals);
          setOutletMap(outletMapLocal);
        }
      } catch (e: any) {
        if (!stop) setError("Gagal memuat pelanggan");
      } finally {
        if (!stop) setIsLoading(false);
      }
    };

    run();
    return () => {
      stop = true;
    };
  }, []);

  // Data yang difilter untuk tabel (dipengaruhi search, outlet, dan tanggal)
  const filteredTableCustomers = customers.filter((c) => {
    const q = search.toLowerCase();
    if (q) {
      const name = (c.full_name || "").toLowerCase();
      const wa = (c.wa_number || "").toLowerCase();
      const agg = customerTotals[c.id];
      const outletNameFromAgg = agg?.outlet_id ? outletMap[agg.outlet_id] : undefined;
      const outletName = (
        (c.outlet_name as string | undefined) ||
        (c.registration_outlet_name as string | undefined) ||
        outletNameFromAgg ||
        ""
      ).toLowerCase();

      if (!(name.includes(q) || wa.includes(q) || outletName.includes(q))) {
        return false;
      }
    }

    // Filter outlet
    if (selectedOutlet !== "all") {
      const agg = customerTotals[c.id];
      const outletNameFromAgg = agg?.outlet_id ? outletMap[agg.outlet_id] : undefined;
      const outletName = (
        (c.outlet_name as string | undefined) ||
        (c.registration_outlet_name as string | undefined) ||
        outletNameFromAgg ||
        ""
      );
      
      const customerOutletId = agg?.outlet_id || "";
      if (customerOutletId !== selectedOutlet) {
        return false;
      }
    }

    // Filter tanggal
    if (dateRange.start || dateRange.end) {
      const joinDate = c.created_at ? new Date(c.created_at) : null;
      if (!joinDate) return false;
      
      if (dateRange.start) {
        const startDate = new Date(dateRange.start);
        if (joinDate < startDate) return false;
      }
      
      if (dateRange.end) {
        const endDate = new Date(dateRange.end);
        endDate.setHours(23, 59, 59, 999);
        if (joinDate > endDate) return false;
      }
    }

    return true;
  });

  // Data untuk ranking Top 10 (tidak terpengaruh search, outlet, dan tanggal)
  // Filter out customers with empty names or dashes
  const rankedTop10 = [...customers]
    .filter((c) => {
      const name = (c.full_name || "").trim();
      return name && name !== "-" && name !== "";
    })
    .map((c) => {
      const agg = customerTotals[c.id];
      const totalBelanja = agg
        ? agg.total
        : Number(
            (c.total_spent as number | undefined) ??
              (c.total_amount as number | undefined) ??
              0
          );

      const outletNameFromAgg = agg?.outlet_id ? outletMap[agg.outlet_id] : undefined;
      const outletName =
        (c.outlet_name as string | undefined) ??
        (c.registration_outlet_name as string | undefined) ??
        outletNameFromAgg ??
        "-";

      return { ...c, totalBelanja, outletName };
    })
    .sort((a, b) => b.totalBelanja - a.totalBelanja)
    .slice(0, 10);

  const maxTotalBelanja = rankedTop10.length
    ? Math.max(...rankedTop10.map((c) => Number(c.totalBelanja || 0)))
    : 0;

  return (
    <div className="bg-white rounded-lg border border-[#e6eef7]">
      {/* Tabs */}
      <div className="flex border-b border-[#e6eef7]">
        <TabButton k="pelanggan" label="Pelanggan" />
      </div>

      {/* Content: Pelanggan only */}
      <div className="px-4 pb-6">
        {/* View selector */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-end gap-3 mb-4">
          <div className="flex items-center gap-2">
            <span className="text-sm text-[#1d2430] mr-1">Pilih Tampilan</span>
            <button
              type="button"
              onClick={() => setViewMode("top10")}
              className={`px-4 py-2 rounded-md text-sm border transition-colors cursor-pointer ${
                viewMode === "top10"
                  ? "bg-[#1283e3] text-white border-[#1283e3]"
                  : "bg-white text-[#1d2430] border-[#d0d7e2] hover:bg-[#f3f6fc]"
              }`}
            >
              Ranking Top 10
            </button>
            <button
              type="button"
              onClick={() => setViewMode("all")}
              className={`px-4 py-2 rounded-md text-sm border transition-colors cursor-pointer ${
                viewMode === "all"
                  ? "bg-[#1283e3] text-white border-[#1283e3]"
                  : "bg-white text-[#1d2430] border-[#d0d7e2] hover:bg-[#f3f6fc]"
              }`}
            >
              Database Pelanggan
            </button>
          </div>
        </div>

        {isLoading ? (
          <div className="rounded-xl border border-[#e6eef7] bg-white p-8 text-center text-[#6e7787]">
            Memuat data pelanggan...
          </div>
        ) : error ? (
          <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-red-700 text-sm">{error}</div>
        ) : customers.length === 0 ? (
          <div className="rounded-xl border border-[#e6eef7] bg-white p-8 text-center text-[#6e7787]">
            <div className="mx-auto mb-4 w-28 h-28 rounded-full bg-[#eaf2ff] flex items-center justify-center text-4xl text-[#1283e3]">
              👥
            </div>
            <div className="text-lg font-medium mb-1">Eh, belum ada Pelanggan.</div>
          </div>
        ) : viewMode === "top10" ? (
          <div className="space-y-5">
            {/* Panel Bar Chart */}
            <div className="rounded-2xl border border-[#e6eef7] bg-[#f8fbff] p-5 md:p-6">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <span className="text-xl">🏆</span>
                  <div>
                    <div className="font-semibold text-[#1d2430]">Visualisasi Top 10 Pelanggan</div>
                    <div className="text-xs text-[#6e7787]">Berdasarkan total nilai belanja</div>
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                {rankedTop10.map((c, index) => {
                  const ratio = maxTotalBelanja > 0 ? Number(c.totalBelanja || 0) / maxTotalBelanja : 0;
                  const widthPercent = `${Math.max(ratio * 100, 5)}%`;
                  return (
                    <div key={c.id} className="flex items-center gap-3">
                      <div className="w-6 text-xs text-right text-[#7a8190]">{index + 1}</div>
                      <div className="flex-1">
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-xs md:text-sm text-[#1d2430] truncate">{c.full_name || "-"}</span>
                          <span className="text-xs font-semibold text-[#1283e3]">
                            Rp {Number(c.totalBelanja || 0).toLocaleString("id-ID")}
                          </span>
                        </div>
                        <div className="h-4 rounded-full bg-[#e3eeff] overflow-hidden">
                          <div
                            className={`h-full rounded-full ${index < 3 ? "bg-[#1769ff]" : "bg-[#8bb5ff]"}`}
                            style={{ width: widthPercent }}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Panel Kartu Ranking 1-10 */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {rankedTop10.map((c, index) => {
                const isTop3 = index < 3;
                const badgeColors = [
                  "bg-[#fffbec] text-[#b8860b]",
                  "bg-[#eef4ff] text-[#304ffe]",
                  "bg-[#fff3ec] text-[#ff6f00]",
                ];
                return (
                  <div
                    key={c.id}
                    className="border border-[#e6eef7] rounded-xl bg-white px-4 py-3 flex items-center gap-3 shadow-[0_4px_10px_rgba(15,23,42,0.03)]"
                  >
                    <div
                      className={`flex items-center justify-center w-8 h-8 rounded-full text-xs font-bold ${
                        isTop3 ? badgeColors[index] : "bg-[#f4f6fb] text-[#4b5563]"
                      }`}
                    >
                      {index + 1}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-[#111827] truncate">
                            {c.full_name || "-"}
                          </div>
                          <div className="text-[11px] text-[#6b7280] truncate">
                            {c.outletName || "-"}
                          </div>
                        </div>
                        <div className="text-xs font-semibold text-[#1283e3] whitespace-nowrap ml-1">
                          Rp {Number(c.totalBelanja || 0).toLocaleString("id-ID")}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-[#e6eef7] bg-white overflow-hidden">
            {/* Header Data Keseluruhan + Search + Filters */}
            <div className="flex flex-col gap-4 px-4 pt-4 pb-3 border-b border-[#e6eef7]">
              <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
                <div className="flex items-center gap-2">
                  <span className="text-[#1283e3] text-lg">📋</span>
                  <div>
                    <div className="text-sm font-semibold text-[#1d2430]">Data Keseluruhan</div>
                    <div className="text-xs text-[#6e7787]">Daftar semua pelanggan terdaftar</div>
                  </div>
                </div>
                <div className="w-full md:w-64 h-10 flex items-center rounded-md border border-[#dfe7f3] bg-white">
                  <div className="px-3 text-[#97a1b2]">🔍</div>
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Cari nama, lokasi, atau nomor..."
                    className="outline-none flex-1 h-full pr-3 text-xs md:text-sm"
                  />
                </div>
              </div>
              
              {/* Filters */}
              <div className="flex flex-col sm:flex-row gap-3">
                {/* Outlet Filter */}
                <div className="flex items-center gap-2">
                  <label className="text-xs font-medium text-[#4a5260]">Outlet:</label>
                  <select
                    value={selectedOutlet}
                    onChange={(e) => setSelectedOutlet(e.target.value)}
                    className="px-3 py-2 text-xs border border-[#dfe7f3] rounded-md bg-white outline-none focus:border-[#1283e3]"
                  >
                    <option value="all">Semua Outlet</option>
                    {Object.entries(outletMap).map(([id, name]) => (
                      <option key={id} value={id}>
                        {name}
                      </option>
                    ))}
                  </select>
                </div>
                
                {/* Date Range Filter */}
                <div className="flex items-center gap-2">
                  <label className="text-xs font-medium text-[#4a5260]">Tanggal:</label>
                  <input
                    type="date"
                    value={dateRange.start}
                    onChange={(e) => setDateRange(prev => ({ ...prev, start: e.target.value }))}
                    className="px-3 py-2 text-xs border border-[#dfe7f3] rounded-md bg-white outline-none focus:border-[#1283e3]"
                    placeholder="Dari"
                  />
                  <span className="text-xs text-[#6e7787]">s/d</span>
                  <input
                    type="date"
                    value={dateRange.end}
                    onChange={(e) => setDateRange(prev => ({ ...prev, end: e.target.value }))}
                    className="px-3 py-2 text-xs border border-[#dfe7f3] rounded-md bg-white outline-none focus:border-[#1283e3]"
                    placeholder="Sampai"
                  />
                  {(dateRange.start || dateRange.end) && (
                    <button
                      onClick={() => setDateRange({ start: "", end: "" })}
                      className="px-2 py-1 text-xs bg-red-50 text-red-600 border border-red-200 rounded-md hover:bg-red-100"
                    >
                      Reset
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead className="bg-[#f5f7fb] text-left text-xs font-semibold text-[#4a5260] uppercase tracking-wide">
                  <tr>
                    <th className="px-4 py-3">No.</th>
                    <th className="px-4 py-3">Nama pelanggan</th>
                    <th className="px-4 py-3">Nomor / ID</th>
                    <th className="px-4 py-3">Lokasi outlet</th>
                    <th className="px-4 py-3">Tanggal join member</th>
                    <th className="px-4 py-3">Nilai belanja total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ecf0f8]">
                  {filteredTableCustomers.length === 0 && customers.length > 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-6 text-center text-xs md:text-sm text-[#6e7787]">
                        Tidak ada hasil untuk pencarian ini.
                      </td>
                    </tr>
                  ) : null}
                  {filteredTableCustomers.map((c, index) => {
                  const agg = customerTotals[c.id];
                  const totalBelanja = agg
                    ? agg.total
                    : Number(
                        (c.total_spent as number | undefined) ??
                          (c.total_amount as number | undefined) ??
                          0
                      );

                  const outletNameFromAgg = agg?.outlet_id ? outletMap[agg.outlet_id] : undefined;
                  const outletName =
                    (c.outlet_name as string | undefined) ??
                    (c.registration_outlet_name as string | undefined) ??
                    outletNameFromAgg ??
                    "-";

                  const joinDate = c.created_at
                    ? new Date(c.created_at).toLocaleDateString("id-ID", {
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
                      })
                    : "-";

                  return (
                    <tr key={c.id} className={index % 2 === 0 ? "bg-white" : "bg-[#f9fbff]"}>
                      <td className="px-4 py-3 align-top text-[#4a5260] text-xs md:text-sm">{index + 1}</td>
                      <td className="px-4 py-3 align-top text-[#1d2430] text-xs md:text-sm font-medium">{c.full_name || "-"}</td>
                      <td className="px-4 py-3 align-top text-[#4a5260] text-xs md:text-sm">{c.wa_number || "-"}</td>
                      <td className="px-4 py-3 align-top text-[#4a5260] text-xs md:text-sm">{outletName}</td>
                      <td className="px-4 py-3 align-top text-[#4a5260] text-xs md:text-sm">{joinDate}</td>
                      <td className="px-4 py-3 align-top text-[#1d2430] text-xs md:text-sm font-semibold">Rp {totalBelanja.toLocaleString("id-ID")}</td>
                    </tr>
                  );
                })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}


