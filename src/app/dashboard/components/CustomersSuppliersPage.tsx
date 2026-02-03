"use client";

import { useEffect, useState } from "react";
import { TrashIcon, AlertTriangleIcon, XIcon, CheckIcon } from "../../components/Icons";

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
  const [phoneFilter, setPhoneFilter] = useState<"all" | "has" | "none">("all");
  const useDummy = process.env.NEXT_PUBLIC_USE_DUMMY_CUSTOMERS === "1";
  const [customers, setCustomers] = useState<
    Array<{
      id: string;
      full_name: string;
      wa_number?: string;
      created_at?: string;
      original_id?: string; // Menyimpan ID asli database (UUID) karena field id dipakai untuk group key
      // optional extended fields from API
      total_spent?: number; // total belanja pelanggan
      outlet_name?: string; // lokasi outlet pendaftaran member
      registration_outlet_name?: string;
      [key: string]: any;
    }>
  >([]);

  const [uniqueTransactions, setUniqueTransactions] = useState<
    Array<{
      transaction_id: string;
      customer_id: string;
      outlet_id?: string;
      created_at?: string;
      created_at_ms: number;
      total_amount: number;
    }>
  >([]);



  const [refreshKey, setRefreshKey] = useState(0);
  const [confirmDelete, setConfirmDelete] = useState<{ id: string; name: string } | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteMessage, setDeleteMessage] = useState<string | null>(null);

  const [customerIdToGroupKey, setCustomerIdToGroupKey] = useState<Record<string, string>>({});

  const [customerTotals, setCustomerTotals] = useState<
    Record<string, { total: number; outlet_id?: string }>
  >({});
  const [outletMap, setOutletMap] = useState<Record<string, string>>({});

  const OutletDropdown = ({
    value,
    onChange,
  }: {
    value: string;
    onChange: (v: string) => void;
  }) => {
    const [open, setOpen] = useState(false);

    const selectedLabel =
      value === "all" ? "Semua Outlet" : outletMap[value] ? outletMap[value] : "-";

    useEffect(() => {
      if (!open) return;
      const onDocClick = () => setOpen(false);
      document.addEventListener("click", onDocClick);
      return () => document.removeEventListener("click", onDocClick);
    }, [open]);

    return (
      <div className="relative" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="min-w-[160px] px-3 py-2 text-xs border border-[#dfe7f3] rounded-md bg-white outline-none focus:border-[#1283e3] flex items-center justify-between gap-2"
        >
          <span className="truncate">{selectedLabel}</span>
          <span className="text-[#6e7787]">▾</span>
        </button>

        {open && (
          <div className="absolute z-50 mt-1 w-full rounded-md border border-[#dfe7f3] bg-white shadow-[0_8px_20px_rgba(15,23,42,0.10)]">
            <div className="max-h-56 overflow-auto py-1">
              <button
                type="button"
                onClick={() => {
                  onChange("all");
                  setOpen(false);
                }}
                className={`w-full text-left px-3 py-2 text-xs hover:bg-[#f3f6fc] ${
                  value === "all" ? "bg-[#e9f6ff] text-[#1283e3]" : "text-[#1d2430]"
                }`}
              >
                Semua Outlet
              </button>

              {Object.entries(outletMap).map(([id, name]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    onChange(id);
                    setOpen(false);
                  }}
                  className={`w-full text-left px-3 py-2 text-xs hover:bg-[#f3f6fc] ${
                    value === id ? "bg-[#e9f6ff] text-[#1283e3]" : "text-[#1d2430]"
                  }`}
                >
                  {name}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  };

  const makeCustomerGroupKey = (c: { wa_number?: string; full_name?: string; id?: string }) => {
    const wa = (c.wa_number || "").trim();
    if (wa) return `wa:${wa}`;
    const name = (c.full_name || "").trim().toLowerCase();
    if (name) return `name:${name}`;
    return `id:${String(c.id || "")}`;
  };

  const isInvalidCustomerName = (name?: string) => {
    const v = (name || "").trim();
    if (!v) return true;
    // nama yang hanya berisi tanda strip/dash
    return /^[\-\–\—_\s]+$/.test(v);
  };

  const hasPhoneNumber = (wa?: string) => {
    const v = String(wa || "").trim();
    if (!v) return false;
    if (v === "-") return false;
    return true;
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

        if (useDummy) {
          const now = Date.now();

          const outletMapLocal: Record<string, string> = {
          };

          for (let i = 1; i <= 30; i++) {
            outletMapLocal[`o${i}`] = `Outlet ${i}`;
          }

          const custRows: any[] = [
            { id: "c1", full_name: "Tyo", wa_number: "081000000001", created_at: new Date(now - 12 * 86400000).toISOString() },
            { id: "c2", full_name: "Susi", wa_number: "081000000002", created_at: new Date(now - 10 * 86400000).toISOString() },
            { id: "c3", full_name: "Haidar", wa_number: "081000000003", created_at: new Date(now - 9 * 86400000).toISOString() },
            { id: "c4", full_name: "Wendy", wa_number: "081000000004", created_at: new Date(now - 8 * 86400000).toISOString() },
            { id: "c5", full_name: "Dicky", wa_number: "081000000005", created_at: new Date(now - 7 * 86400000).toISOString() },
            { id: "c6", full_name: "Anty", wa_number: "081000000006", created_at: new Date(now - 6 * 86400000).toISOString() },
            { id: "c7", full_name: "Budi", wa_number: "081000000007", created_at: new Date(now - 5 * 86400000).toISOString() },
            { id: "c8", full_name: "Clara", wa_number: "081000000008", created_at: new Date(now - 4 * 86400000).toISOString() },
            { id: "c9", full_name: "Dewi", wa_number: "081000000009", created_at: new Date(now - 3 * 86400000).toISOString() },
            { id: "c10", full_name: "Eko", wa_number: "081000000010", created_at: new Date(now - 2 * 86400000).toISOString() },
            { id: "c11", full_name: "-", wa_number: "081000000011", created_at: new Date(now - 2 * 86400000).toISOString() },
            { id: "c12", full_name: "—", wa_number: "081000000012", created_at: new Date(now - 1 * 86400000).toISOString() },
          ];

          const trxRows: any[] = [
            { id: "t1", transaction_id: "t1", customer_id: "c1", outlet_id: "o1", created_at: new Date(now - 2 * 86400000).toISOString(), total_amount: 997000 },
            { id: "t2", transaction_id: "t2", customer_id: "c2", outlet_id: "o2", created_at: new Date(now - 2 * 86400000).toISOString(), total_amount: 95000 },
            { id: "t3", transaction_id: "t3", customer_id: "c3", outlet_id: "o3", created_at: new Date(now - 1 * 86400000).toISOString(), total_amount: 450000 },
            { id: "t4", transaction_id: "t4", customer_id: "c4", outlet_id: "o4", created_at: new Date(now - 1 * 86400000).toISOString(), total_amount: 350000 },
            { id: "t5", transaction_id: "t5", customer_id: "c5", outlet_id: "o5", created_at: new Date(now - 6 * 3600000).toISOString(), total_amount: 250000 },
            { id: "t6", transaction_id: "t6", customer_id: "c6", outlet_id: "o6", created_at: new Date(now - 4 * 3600000).toISOString(), total_amount: 150000 },
            { id: "t7", transaction_id: "t7", customer_id: "c7", outlet_id: "o7", created_at: new Date(now - 3 * 3600000).toISOString(), total_amount: 120000 },
            { id: "t8", transaction_id: "t8", customer_id: "c8", outlet_id: "o8", created_at: new Date(now - 2 * 3600000).toISOString(), total_amount: 110000 },
            { id: "t9", transaction_id: "t9", customer_id: "c9", outlet_id: "o9", created_at: new Date(now - 90 * 60000).toISOString(), total_amount: 90000 },
            { id: "t10", transaction_id: "t10", customer_id: "c10", outlet_id: "o10", created_at: new Date(now - 60 * 60000).toISOString(), total_amount: 80000 },
            { id: "t11", transaction_id: "t11", customer_id: "c11", outlet_id: "o1", created_at: new Date(now - 2 * 86400000).toISOString(), total_amount: 999999 },
          ];

          let totals: Record<string, { total: number; outlet_id?: string; last_tx_at?: number }> = {};
          let uniqueTxLocal: Array<{
            transaction_id: string;
            customer_id: string;
            outlet_id?: string;
            created_at?: string;
            created_at_ms: number;
            total_amount: number;
          }> = [];

          const seenTx = new Set<string>();
          trxRows.forEach((tx) => {
            const customerId = String(tx.customer_id || "");
            if (!customerId) return;
            const transactionId = String(tx.transaction_id ?? tx.id ?? "");
            if (!transactionId) return;
            const createdAtMs = tx.created_at ? new Date(tx.created_at).getTime() : 0;
            const outletId = tx.outlet_id ? String(tx.outlet_id) : undefined;

            if (!totals[customerId]) {
              totals[customerId] = {
                total: 0,
                outlet_id: outletId,
                last_tx_at: createdAtMs,
              };
            }

            if (!seenTx.has(transactionId)) {
              const amount = Number(tx.total_amount ?? 0);
              totals[customerId].total += isNaN(amount) ? 0 : amount;
              seenTx.add(transactionId);
              uniqueTxLocal.push({
                transaction_id: transactionId,
                customer_id: String(customerId),
                outlet_id: outletId,
                created_at: tx.created_at ? String(tx.created_at) : undefined,
                created_at_ms: createdAtMs,
                total_amount: isNaN(amount) ? 0 : amount,
              });
            }

            const prevMs = totals[customerId].last_tx_at ?? 0;
            if (createdAtMs >= prevMs) {
              totals[customerId].last_tx_at = createdAtMs;
              if (outletId) totals[customerId].outlet_id = outletId;
            }
          });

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
              const rep = { ...c, id: key, original_id: c.id };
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
            if (createdAtMs < g.earliestCreatedAtMs) {
              g.earliestCreatedAtMs = createdAtMs;
              g.rep = { ...c, id: key, original_id: c.id };
            }
          });

          const groupedCustomers = Array.from(grouped.values())
            .sort((a, b) => a.earliestCreatedAtMs - b.earliestCreatedAtMs)
            .map((g) => g.rep);

          const cleanedTotals: Record<string, { total: number; outlet_id?: string }> = {};
          const customerIdToGroupKeyLocal: Record<string, string> = {};

          grouped.forEach((g, key) => {
            g.customerIds.forEach((cid) => {
              if (!cid) return;
              customerIdToGroupKeyLocal[String(cid)] = key;
            });
          });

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

          if (!stop) {
            setCustomers(groupedCustomers);
            setCustomerTotals(cleanedTotals);
            setOutletMap(outletMapLocal);
            setUniqueTransactions(uniqueTxLocal);
            setCustomerIdToGroupKey(customerIdToGroupKeyLocal);
          }

          return;
        }

        const [custRes, trxRes, outletRes] = await Promise.all([
          fetch(`/api/customer?page=1&limit=200`),
          fetch(`/api/transaction`),
          fetch(`/api/outlet?page=1&limit=200`),
        ]);

        // Pelanggan (ambil semua halaman, karena default API limit=10)
        let custRows: any[] = [];
        try {
          const firstCustJson = await custRes.json();
          const firstCustRows = Array.isArray(firstCustJson?.data)
            ? firstCustJson.data
            : Array.isArray(firstCustJson)
            ? firstCustJson
            : [];
          custRows = [...firstCustRows];

          const totalCustomerPages = Number(firstCustJson?.pagination?.totalPages || 1);
          for (let page = 2; page <= totalCustomerPages; page++) {
            const res = await fetch(`/api/customer?page=${page}&limit=200`);
            const json = await res.json().catch(() => ({}));
            const rows = Array.isArray(json?.data) ? json.data : Array.isArray(json) ? json : [];
            custRows.push(...rows);
          }
        } catch (e) {
          custRows = [];
        }

        // Transaksi
        // Note: /api/transaction mengembalikan 1 baris per item (karena join transaction_item).
        // Jadi perlu dedupe per transaction_id supaya total_amount tidak dobel.
        let totals: Record<string, { total: number; outlet_id?: string; last_tx_at?: number }> = {};
        let uniqueTxLocal: Array<{
          transaction_id: string;
          customer_id: string;
          outlet_id?: string;
          created_at?: string;
          created_at_ms: number;
          total_amount: number;
        }> = [];
        let outletNameByIdFromTx: Record<string, string> = {};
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

            const outletNameFromTx = (tx.outlet_name ?? tx?.outlet?.name) as string | null | undefined;
            if (outletId && outletNameFromTx) {
              outletNameByIdFromTx[String(outletId)] = String(outletNameFromTx);
            }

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

              uniqueTxLocal.push({
                transaction_id: transactionId,
                customer_id: String(customerId),
                outlet_id: outletId ? String(outletId) : undefined,
                created_at: tx.created_at ? String(tx.created_at) : undefined,
                created_at_ms: createdAtMs,
                total_amount: isNaN(amount) ? 0 : amount,
              });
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
          uniqueTxLocal = [];
          outletNameByIdFromTx = {};
        }

        // Outlet (ambil semua halaman, karena default API limit=10)
        let outletMapLocal: Record<string, string> = {};
        try {
          const firstJson = await outletRes.json();
          const firstRows = Array.isArray(firstJson?.data)
            ? firstJson.data
            : Array.isArray(firstJson)
            ? firstJson
            : [];

          firstRows.forEach((o: any) => {
            if (!o?.id) return;
            const name = (o.name as string | undefined) ?? (o.outlet_name as string | undefined) ?? "-";
            outletMapLocal[o.id] = name;
          });

          const totalPages = Number(firstJson?.pagination?.totalPages || 1);
          for (let page = 2; page <= totalPages; page++) {
            const res = await fetch(`/api/outlet?page=${page}&limit=200`);
            const json = await res.json().catch(() => ({}));
            const rows = Array.isArray(json?.data) ? json.data : Array.isArray(json) ? json : [];
            rows.forEach((o: any) => {
              if (!o?.id) return;
              const name = (o.name as string | undefined) ?? (o.outlet_name as string | undefined) ?? "-";
              outletMapLocal[o.id] = name;
            });
          }
        } catch (e) {
          outletMapLocal = {};
        }

        // Merge fallback outlet name from transactions (covers outlets not returned by /api/outlet)
        Object.entries(outletNameByIdFromTx).forEach(([id, name]) => {
          if (!outletMapLocal[id] && name) outletMapLocal[id] = name;
        });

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
              const rep = { ...c, id: key, original_id: c.id };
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
              g.rep = { ...c, id: key, original_id: c.id };
            }
          });

          const groupedCustomers = Array.from(grouped.values())
            .sort((a, b) => a.earliestCreatedAtMs - b.earliestCreatedAtMs)
            .map((g) => g.rep);

          const cleanedTotals: Record<string, { total: number; outlet_id?: string }> = {};

          const customerIdToGroupKeyLocal: Record<string, string> = {};
          grouped.forEach((g, key) => {
            g.customerIds.forEach((cid) => {
              if (!cid) return;
              customerIdToGroupKeyLocal[String(cid)] = key;
            });
          });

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
          setUniqueTransactions(uniqueTxLocal);
          setCustomerIdToGroupKey(customerIdToGroupKeyLocal);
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
  }, [refreshKey]);

  const handleDelete = async () => {
    if (!confirmDelete) return;
    setIsDeleting(true);
    try {
      const res = await fetch(`/api/customer?id=${confirmDelete.id}`, { method: 'DELETE' });
      const json = await res.json();
      if (json.success) {
        setDeleteMessage("Pelanggan berhasil dihapus");
        setTimeout(() => setDeleteMessage(null), 3000);
        setRefreshKey(prev => prev + 1);
        setConfirmDelete(null);
      } else {
        alert('Gagal menghapus: ' + (json.error || json.message));
      }
    } catch (e) {
      alert('Gagal menghapus pelanggan');
    } finally {
      setIsDeleting(false);
    }
  };

  // Data yang difilter untuk tabel (dipengaruhi search, outlet, dan tanggal)
  const filteredTableCustomers = customers.filter((c) => {
    if (isInvalidCustomerName(c.full_name)) return false;

    // Filter nomor HP
    if (phoneFilter !== "all") {
      const hasPhone = hasPhoneNumber(c.wa_number);
      if (phoneFilter === "has" && !hasPhone) return false;
      if (phoneFilter === "none" && hasPhone) return false;
    }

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

  const exportFilteredCustomersToExcel = () => {
    try {
      const rows = filteredTableCustomers.map((c, index) => {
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

        return {
          No: index + 1,
          "Nama Pelanggan": c.full_name || "-",
          "Nomor / ID": c.wa_number || "-",
          "Lokasi Outlet": outletName,
          "Tanggal Join Member": joinDate,
          "Nilai Belanja Total": totalBelanja,
        };
      });

      const ws = XLSX.utils.json_to_sheet(rows);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Database Pelanggan");

      const outletLabel = selectedOutlet === "all" ? "SemuaOutlet" : outletMap[selectedOutlet] || selectedOutlet;
      const phoneLabel = phoneFilter === "all" ? "SemuaNomor" : phoneFilter === "has" ? "AdaNomor" : "TidakAdaNomor";
      const startLabel = dateRange.start ? dateRange.start : "SemuaTanggal";
      const endLabel = dateRange.end ? dateRange.end : "SemuaTanggal";
      const fileName = `database_pelanggan_${outletLabel}_${phoneLabel}_${startLabel}_sd_${endLabel}.xlsx`;

      XLSX.writeFile(wb, fileName);
    } catch (e) {
      console.error(e);
    }
  };

  // Data untuk ranking Top 10 (tidak terpengaruh search, outlet, dan tanggal)
  // Filter out customers with empty names or dashes
  const rankedTop10 = (() => {
    const startMs = dateRange.start ? new Date(dateRange.start).setHours(0, 0, 0, 0) : null;
    const endMs = dateRange.end ? new Date(dateRange.end).setHours(23, 59, 59, 999) : null;

    const hasActiveFilter =
      selectedOutlet !== "all" || Boolean(dateRange.start) || Boolean(dateRange.end);

    const totalsByGroup: Record<string, { total: number; outlet_id?: string; last_tx_at?: number }> = {};
    uniqueTransactions.forEach((tx) => {
      if (selectedOutlet !== "all" && String(tx.outlet_id || "") !== selectedOutlet) return;
      if (startMs !== null && tx.created_at_ms < startMs) return;
      if (endMs !== null && tx.created_at_ms > endMs) return;

      const gk = customerIdToGroupKey[tx.customer_id];
      if (!gk) return;
      if (!totalsByGroup[gk]) {
        totalsByGroup[gk] = { total: 0, outlet_id: tx.outlet_id, last_tx_at: tx.created_at_ms };
      }
      totalsByGroup[gk].total += Number(tx.total_amount || 0);
      const prevMs = totalsByGroup[gk].last_tx_at ?? 0;
      if (tx.created_at_ms >= prevMs) {
        totalsByGroup[gk].last_tx_at = tx.created_at_ms;
        if (tx.outlet_id) totalsByGroup[gk].outlet_id = String(tx.outlet_id);
      }
    });

    return [...customers]
      .filter((c) => {
        return !isInvalidCustomerName(c.full_name);
      })
      .map((c) => {
        const aggFiltered = totalsByGroup[c.id];
        const fallbackAgg = customerTotals[c.id];

        const totalBelanja = hasActiveFilter
          ? Number(aggFiltered?.total || 0)
          : aggFiltered
          ? aggFiltered.total
          : fallbackAgg
          ? fallbackAgg.total
          : Number(
              (c.total_spent as number | undefined) ??
                (c.total_amount as number | undefined) ??
                0
            );

        const outletId = aggFiltered?.outlet_id ?? fallbackAgg?.outlet_id;
        const outletNameFromAgg = outletId ? outletMap[outletId] : undefined;
        const outletName =
          (c.outlet_name as string | undefined) ??
          (c.registration_outlet_name as string | undefined) ??
          outletNameFromAgg ??
          "-";

        return { ...c, totalBelanja, outletName };
      })
      .filter((c) => {
        if (!hasActiveFilter) return true;
        return Number(c.totalBelanja || 0) > 0;
      })
      .sort((a, b) => b.totalBelanja - a.totalBelanja)
      .slice(0, 10);
  })();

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
            {/* Filters */}
            <div className="flex flex-col sm:flex-row gap-3">
              {/* Outlet Filter */}
              <div className="flex items-center gap-2">
                <label className="text-xs font-medium text-[#4a5260]">Outlet:</label>
                <OutletDropdown value={selectedOutlet} onChange={setSelectedOutlet} />
              </div>

              {/* Date Range Filter */}
              <div className="flex items-center gap-2">
                <label className="text-xs font-medium text-[#4a5260]">Tanggal:</label>
                <input
                  type="date"
                  value={dateRange.start}
                  onChange={(e) => setDateRange((prev) => ({ ...prev, start: e.target.value }))}
                  className="px-3 py-2 text-xs border border-[#dfe7f3] rounded-md bg-white outline-none focus:border-[#1283e3]"
                  placeholder="Dari"
                />
                <span className="text-xs text-[#6e7787]">s/d</span>
                <input
                  type="date"
                  value={dateRange.end}
                  onChange={(e) => setDateRange((prev) => ({ ...prev, end: e.target.value }))}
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
              {deleteMessage && (
                <div className="mb-2 p-3 bg-green-50 border border-green-200 rounded-lg flex items-center gap-2 text-green-700 text-sm">
                  <CheckIcon className="w-4 h-4" />
                  {deleteMessage}
                </div>
              )}
              <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
                <div className="flex items-center gap-2">
                  <span className="text-[#1283e3] text-lg">📋</span>
                  <div>
                    <div className="text-sm font-semibold text-[#1d2430]">Data Keseluruhan</div>
                    <div className="text-xs text-[#6e7787]">Daftar semua pelanggan terdaftar</div>
                  </div>
                </div>
                <div className="flex flex-col sm:flex-row gap-2 w-full md:w-auto">
                  <div className="w-full md:w-64 h-10 flex items-center rounded-md border border-[#dfe7f3] bg-white">
                    <div className="px-3 text-[#97a1b2]">🔍</div>
                    <input
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Cari nama, lokasi, atau nomor..."
                      className="w-full h-full text-xs outline-none pr-3"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={exportFilteredCustomersToExcel}
                    className="h-10 px-4 rounded-md text-sm border transition-colors cursor-pointer bg-[#1283e3] text-white border-[#1283e3] hover:bg-[#0f6bb8]"
                  >
                    Export Excel
                  </button>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-3">
                {/* Outlet Filter */}
                <div className="flex items-center gap-2">
                  <label className="text-xs font-medium text-[#4a5260]">Outlet:</label>
                  <OutletDropdown value={selectedOutlet} onChange={setSelectedOutlet} />
                </div>

                {/* Phone Filter */}
                <div className="flex items-center gap-2">
                  <label className="text-xs font-medium text-[#4a5260]">Nomor HP:</label>
                  <select
                    value={phoneFilter}
                    onChange={(e) => setPhoneFilter(e.target.value as any)}
                    className="px-3 py-2 text-xs border border-[#dfe7f3] rounded-md bg-white outline-none focus:border-[#1283e3]"
                  >
                    <option value="all">Semua</option>
                    <option value="has">Ada nomor</option>
                    <option value="none">Tidak ada</option>
                  </select>
                </div>

                {/* Date Range Filter */}
                <div className="flex items-center gap-2">
                  <label className="text-xs font-medium text-[#4a5260]">Tanggal:</label>
                  <input
                    type="date"
                    value={dateRange.start}
                    onChange={(e) => setDateRange((prev) => ({ ...prev, start: e.target.value }))}
                    className="px-3 py-2 text-xs border border-[#dfe7f3] rounded-md bg-white outline-none focus:border-[#1283e3]"
                    placeholder="Dari"
                  />
                  <span className="text-xs text-[#6e7787]">s/d</span>
                  <input
                    type="date"
                    value={dateRange.end}
                    onChange={(e) => setDateRange((prev) => ({ ...prev, end: e.target.value }))}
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
                    <th className="px-4 py-3 text-right">Aksi</th>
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
                      <td className="px-4 py-3 align-top text-right">
                        <button
                          onClick={() => setConfirmDelete({ id: c.original_id || c.id, name: c.full_name })}
                          className="p-1.5 hover:bg-red-50 text-gray-400 hover:text-red-500 rounded-lg transition-colors"
                          title="Hapus Pelanggan"
                        >
                          <TrashIcon className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Delete Modal */}
      {confirmDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md overflow-hidden">
            <div className="p-6">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-full bg-red-50 flex items-center justify-center">
                  <AlertTriangleIcon className="w-6 h-6 text-red-500" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-gray-900">Hapus Pelanggan?</h3>
                  <p className="text-sm text-gray-500">Tindakan ini akan memindahkan data ke Recycle Bin.</p>
                </div>
              </div>
              
              <div className="bg-gray-50 rounded-lg p-3 mb-6 border border-gray-100">
                <div className="text-sm text-gray-500 mb-1">Nama Pelanggan:</div>
                <div className="font-semibold text-gray-900">{confirmDelete.name}</div>
              </div>

              <div className="flex items-center justify-end gap-3">
                <button
                  onClick={() => setConfirmDelete(null)}
                  disabled={isDeleting}
                  className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50"
                >
                  Batal
                </button>
                <button
                  onClick={handleDelete}
                  disabled={isDeleting}
                  className="px-4 py-2 text-sm font-medium text-white bg-red-600 rounded-lg hover:bg-red-700 disabled:opacity-50 flex items-center gap-2"
                >
                  {isDeleting ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>Menghapus...</span>
                    </>
                  ) : (
                    "Hapus"
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}


