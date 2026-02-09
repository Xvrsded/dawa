"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Listbox, ListboxButton, ListboxOption, ListboxOptions } from "@headlessui/react";

interface OutletItem {
  id: string;
  kode: string;
  namaBarang: string;
  satuan: string;
  limitStok: number;
  kategori?: string;
}

const categoryOptions = [
    { id: "all", label: "Semua Kategori", value: "" },
    { id: "bb", label: "Bahan Baku", value: "Bahan Baku" },
    { id: "prt", label: "Peralatan", value: "Peralatan" },
  ];

export default function MasterBarangOutletPage() {
  const [itemsByOutlet, setItemsByOutlet] = useState<Record<string, OutletItem[]>>({});
  const [loadingByOutlet, setLoadingByOutlet] = useState<Record<string, boolean>>({});
  const [error, setError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingValue, setEditingValue] = useState<string>("");
  const [savingId, setSavingId] = useState<string | null>(null);
  const [outletList, setOutletList] = useState<any[]>([]);
  const [selectedOutletIds, setSelectedOutletIds] = useState<string[]>([]);
  const [tempSelectedOutletIds, setTempSelectedOutletIds] = useState<string[]>([]);
  const [outletSearch, setOutletSearch] = useState("");
  const [showOutletFilter, setShowOutletFilter] = useState(false);
  const [itemSearch, setItemSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("");
  const outletFilterRef = useRef<HTMLDivElement | null>(null);

  const selectedCategoryObj =
    categoryOptions.find((c) => c.value === selectedCategory) ||
    categoryOptions[0];

  const [latestSOMap, setLatestSOMap] = useState<
    Record<string, { opname_date: string | null } | null>
  >({});

  type SortField = "kode" | "namaBarang" | "satuan" | "limitStok";
  type SortDirection = "none" | "asc" | "desc";

  const [sortStateByOutlet, setSortStateByOutlet] = useState<
    Record<string, { field: SortField | null; direction: SortDirection }>
  >({});

  const formatDateID = (value?: string | Date | null) => {
    if (!value) return "-";

    const d = value instanceof Date ? value : new Date(value);
    if (isNaN(d.getTime())) return "-";

    return d.toLocaleDateString("id-ID", {
      timeZone: "Asia/Jakarta",
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  };

  const fetchItems = async (outletId: string | null) => {
    if (!outletId) return;
    try {
      setLoadingByOutlet((prev) => ({ ...prev, [outletId]: true }));
      setError(null);
      const params = new URLSearchParams({ outlet_id: outletId });
      const res = await fetch(`/api/warehouse/raw-material-outlet?${params.toString()}`);
      if (!res.ok) {
        const json = await res.json().catch(() => null);
        throw new Error(json?.message || "Gagal mengambil data barang outlet");
      }
      const json = await res.json().catch(() => null);
      const rows: any[] = Array.isArray(json?.data) ? json.data : [];

      // Mapping mentah dari response ke OutletItem
      const rawMapped: OutletItem[] = rows.map((r) => {
        const rawCategory = (r.category_name || "").toString().trim().toLowerCase();
        let mappedCategory = "";

        if (rawCategory) {
          if (
            rawCategory === "bahan baku" ||
            rawCategory === "bahan_baku" ||
            rawCategory.includes("bahan baku")
          ) {
            mappedCategory = "Bahan Baku";
          } else if (
            rawCategory === "peralatan" ||
            rawCategory.includes("peralatan")
          ) {
            mappedCategory = "Peralatan";
          }
        }

        return {
          id: String(r.item_id || r.id),
          kode: r.sku || "",
          namaBarang: r.item_name || r.name || "",
          satuan: r.unit_name || "",
          kategori: mappedCategory,
          limitStok:
            r.safety_stock_outlet !== undefined && r.safety_stock_outlet !== null
              ? Number(r.safety_stock_outlet) || 0
              : 0,
        } as OutletItem;
      });

      // Dedup di sisi UI: hanya satu baris per SKU yang ditampilkan.
      // Jika ada beberapa item dengan SKU sama, kita ambil entry pertama
      // sesuai urutan data dari API.
      const seenBySku = new Map<string, OutletItem>();
      for (const it of rawMapped) {
        const key = (it.kode || "").trim();
        if (!key) {
          // Jika SKU kosong, biarkan apa adanya (tidak didedup).
          const fallbackKey = `__NO_SKU__${it.id}`;
          seenBySku.set(fallbackKey, it);
          continue;
        }

        if (!seenBySku.has(key)) {
          seenBySku.set(key, it);
        }
      }

      const deduped: OutletItem[] = Array.from(seenBySku.values());

      setItemsByOutlet((prev) => ({ ...prev, [outletId]: deduped }));
    } catch (err: any) {
      console.error("[master-barang-outlet] fetchItems error:", err);
      setError(err?.message || "Terjadi kesalahan saat memuat data");
    } finally {
      setLoadingByOutlet((prev) => ({ ...prev, [outletId]: false }));
    }
  };

  // Load outlets once
  useEffect(() => {
    fetchOutlets();
  }, []);

  // When selected outlets change, load data for any newly-selected outlet (on demand per panel)
  useEffect(() => {
    selectedOutletIds.forEach((outletId) => {
      if (!itemsByOutlet[outletId]) {
        fetchItems(outletId);
      }
    });
  }, [selectedOutletIds, itemsByOutlet]);

  // Ambil tanggal stok opname terakhir per outlet (jenis bahan_baku) untuk ditampilkan di header kartu outlet
  useEffect(() => {
    const fetchLatestSO = async () => {
      if (!selectedOutletIds.length) {
        setLatestSOMap({});
        return;
      }

      const newMap: Record<string, { opname_date: string | null } | null> = {};

      for (const outletId of selectedOutletIds) {
        try {
          const params = new URLSearchParams({
            outlet_id: outletId,
            opname_type: "bahan_baku",
          });

          const res = await fetch(
            `/api/warehouse/monitor-so-outlet?${params.toString()}`
          );
          const json = await res.json().catch(() => null);

          if (!res.ok || json?.success === false) {
            newMap[outletId] = null;
            continue;
          }

          const data = json?.data || null;
          newMap[outletId] = data
            ? { opname_date: (data as any).opname_date || null }
            : null;
        } catch {
          newMap[outletId] = null;
        }
      }

      setLatestSOMap(newMap);
    };

    fetchLatestSO();
  }, [selectedOutletIds]);

  const fetchOutlets = async () => {
    try {
      const res = await fetch("/api/outlet?limit=200&page=1");
      if (!res.ok) return;
      const json = await res.json().catch(() => null);
      const rows: any[] = Array.isArray(json?.data) ? json.data : [];
      setOutletList(rows);

      if (rows.length > 0 && selectedOutletIds.length === 0) {
        setSelectedOutletIds([String(rows[0].id)]);
      }
    } catch (err) {
      console.error("[master-barang-outlet] fetchOutlets error:", err);
    }
  };

  useEffect(() => {
    if (!showOutletFilter) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (outletFilterRef.current && !outletFilterRef.current.contains(event.target as Node)) {
        setShowOutletFilter(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [showOutletFilter]);


  const toggleSort = (outletId: string, field: SortField) => {
    setSortStateByOutlet((prev) => {
      const current =
        prev[outletId] || ({ field: null, direction: "none" } as const);

      // Jika ganti field, mulai dari ascending
      if (current.field !== field) {
        return {
          ...prev,
          [outletId]: { field, direction: "asc" },
        };
      }

      // Siklus direction: none -> asc -> desc -> none
      const nextDirection: SortDirection =
        current.direction === "none"
          ? "asc"
          : current.direction === "asc"
          ? "desc"
          : "none";

      return {
        ...prev,
        [outletId]: {
          field: nextDirection === "none" ? null : field,
          direction: nextDirection,
        },
      };
    });
  };

  const renderSortIcon = (outletId: string, field: SortField) => {
    const state =
      sortStateByOutlet[outletId] || ({ field: null, direction: "none" } as const);
    const mode: SortDirection = state.field === field ? state.direction : "none";

    if (mode === "asc") {
      return (
        <svg
          aria-hidden="true"
          xmlns="http://www.w3.org/2000/svg"
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="#000000"
          strokeWidth="1"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M4 6l7 0" />
          <path d="M4 12l7 0" />
          <path d="M4 18l9 0" />
          <path d="M15 9l3 -3l3 3" />
          <path d="M18 6l0 12" />
        </svg>
      );
    }

    if (mode === "desc") {
      return (
        <svg
          aria-hidden="true"
          xmlns="http://www.w3.org/2000/svg"
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="#000000"
          strokeWidth="1"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M4 6l9 0" />
          <path d="M4 12l7 0" />
          <path d="M4 18l7 0" />
          <path d="M15 15l3 3l3 -3" />
          <path d="M18 6l0 12" />
        </svg>
      );
    }

    return (
      <svg
        aria-hidden="true"
        xmlns="http://www.w3.org/2000/svg"
        width="14"
        height="14"
        viewBox="0 0 24 24"
        fill="none"
        stroke="#000000"
        strokeWidth="1"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M3 9l4 -4l4 4m-4 -4v14" />
        <path d="M21 15l-4 4l-4 -4m4 4v-14" />
      </svg>
    );
  };

  const startEdit = (item: OutletItem) => {
    setEditingId(item.id);
    setEditingValue(String(item.limitStok));
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditingValue("");
  };

  const handleSave = async (item: OutletItem, outletId: string | null) => {
    if (!outletId) {
      window.alert("Outlet belum dipilih.");
      return;
    }
    const valueNum = Number(editingValue.replace(/,/g, "."));
    if (Number.isNaN(valueNum)) {
      window.alert("Nilai limit stok tidak valid");
      return;
    }
    const clampedValue = valueNum < 0 ? 0 : valueNum;

    try {
      setSavingId(item.id);
      const res = await fetch("/api/warehouse/raw-material-outlet", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          item_id: item.id,
          outlet_id: outletId,
          safety_stock_outlet: clampedValue,
        }),
      });

      const json = await res.json().catch(() => null);
      if (!res.ok || json?.success === false) {
        throw new Error(json?.message || "Gagal menyimpan limit stok outlet");
      }

      // Update state lokal supaya tidak perlu reload penuh
      if (outletId) {
        setItemsByOutlet((prev) => {
          const current = prev[outletId] || [];
          const updated = current.map((row) =>
            row.id === item.id
              ? {
                  ...row,
                  limitStok: clampedValue,
                }
              : row
          );

          return { ...prev, [outletId]: updated };
        });
      }

      setEditingId(null);
      setEditingValue("");
    } catch (err: any) {
      console.error("[master-barang-outlet] handleSave error:", err);
      window.alert(err?.message || "Terjadi kesalahan saat menyimpan limit stok");
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="p-4 md:p-6 lg:p-8">
      <div className="mb-2 flex flex-wrap items-start md:items-center gap-3">
        <div className="w-full md:flex-1 min-w-0 ml-0 md:ml-4">
          <input
            type="text"
            value={itemSearch}
            onChange={(e) => setItemSearch(e.target.value)}
            placeholder="Cari kode / nama barang / satuan"
            className="w-full px-3 py-2 border border-gray-300 rounded-md text-xs sm:text-sm text-gray-800 placeholder:text-gray-400 focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500"
          />
        </div>

        <div className="flex w-full md:w-auto flex-col md:flex-row items-stretch md:items-center gap-2 mr-0 sm:mr-4 relative" ref={outletFilterRef}>
          <Listbox
            value={selectedCategoryObj}
            onChange={(opt) => setSelectedCategory(opt.value)}
          >
            <div className="relative w-full sm:w-auto">
              <ListboxButton className="relative w-full md:w-48 cursor-pointer rounded-md border border-gray-300 bg-white py-1.5 pl-3 pr-9 text-left text-xs sm:text-sm shadow-sm focus:outline-none focus:ring-1 focus:ring-blue-500">
                <span className="block truncate text-gray-800">
                  {selectedCategoryObj.label}
                </span>
                <span className="pointer-events-none absolute inset-y-0 right-2 flex items-center">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                    <path
                      d="M6 9l6 6l6 -6"
                      stroke="currentColor"
                      strokeWidth="1.5"
                    />
                  </svg>
                </span>
              </ListboxButton>

              <ListboxOptions className="absolute right-0 z-40 mt-1 max-h-60 w-full overflow-auto rounded-lg border border-gray-200 bg-white py-1 text-xs sm:text-sm shadow-lg focus:outline-none">
                {categoryOptions.map((opt) => (
                  <ListboxOption
                    key={opt.id}
                    value={opt}
                    className={({ active }) =>
                      `cursor-pointer select-none px-3 py-2 ${
                        active ? "bg-blue-50 text-blue-700" : "text-gray-800"
                      }`
                    }
                  >
                    {({ selected }) => (
                      <div className="flex items-center justify-between">
                        <span className={selected ? "font-semibold" : "font-normal"}>
                          {opt.label}
                        </span>
                        {selected && (
                          <svg
                            width="14"
                            height="14"
                            viewBox="0 0 24 24"
                            fill="none"
                          >
                            <path
                              d="M5 12l5 5l9 -9"
                              stroke="currentColor"
                              strokeWidth="2"
                            />
                          </svg>
                        )}
                      </div>
                    )}
                  </ListboxOption>
                ))}
              </ListboxOptions>
            </div>
          </Listbox>

          <button
            type="button"
            onClick={() => {
              setTempSelectedOutletIds(selectedOutletIds);
              setShowOutletFilter((prev) => !prev);
            }}
            className="w-full md:w-auto inline-flex items-center justify-center px-3 sm:px-4 py-1.5 rounded-md border border-gray-300 text-[11px] sm:text-sm font-semibold text-gray-700 bg-stone-50 hover:bg-stone-100 whitespace-nowrap"
          >
            <span className="mr-1 truncate">Filter Outlet</span>
            {selectedOutletIds.length === 0 ? (
              <span className="text-gray-500 truncate" />
            ) : selectedOutletIds.length === outletList.length ? (
              <span className="text-gray-700 truncate">(Semua outlet)</span>
            ) : selectedOutletIds.length === 1 ? (
              <span className="text-gray-700 truncate">
                ({(() => {
                  const found = outletList.find(
                    (o: any) => String(o.id) === String(selectedOutletIds[0])
                  );
                  return found?.name || "1 outlet";
                })()})
              </span>
            ) : (
              <span className="text-gray-700 truncate">({selectedOutletIds.length} outlet)</span>
            )}
          </button>

          {showOutletFilter && (
            <div className="absolute right-0 md:right-0 left-0 md:left-auto top-10 w-full md:w-80 bg-white border border-gray-200 rounded-lg shadow-xl z-40 p-3 space-y-2">
              <div className="text-xs font-semibold text-gray-800 mb-1">Pilih Outlet</div>
              <div className="relative">
                <input
                  type="checkbox"
                  className="h-3.5 w-3.5 rounded border-gray-300 text-emerald-500 focus:ring-emerald-500 absolute left-2 top-1/2 -translate-y-1/2"
                  checked={
                    outletList.length > 0 &&
                    tempSelectedOutletIds.length === outletList.length
                  }
                  onChange={(e) => {
                    if (e.target.checked) {
                      const allIds = outletList.map((o: any) => String(o.id));
                      setTempSelectedOutletIds(allIds);
                    } else {
                      setTempSelectedOutletIds([]);
                    }
                  }}
                />
                <input
                  type="text"
                  value={outletSearch}
                  onChange={(e) => setOutletSearch(e.target.value)}
                  className="w-full pl-8 pr-3 py-2 border border-gray-200 rounded-md text-xs sm:text-sm text-gray-800"
                  placeholder="Cari outlet..."
                />
              </div>

              <div className="border border-gray-200 rounded-md max-h-64 overflow-auto mt-2">
                {outletList.length === 0 ? (
                  <div className="px-3 py-3 text-center text-sm text-neutral-500 bg-neutral-50 rounded-md border border-neutral-200">
                    Tidak ada data outlet.
                  </div>
                ) : (() => {
                  const q = outletSearch.trim().toLowerCase();
                  const filtered = q
                    ? outletList.filter((o: any) => {
                        const name = (o.name || "").toString().toLowerCase();
                        const code = (o.code || o.outlet_code || "").toString().toLowerCase();
                        return name.includes(q) || code.includes(q);
                      })
                    : outletList;

                  if (filtered.length === 0) {
                    return (
                      <div className="px-3 py-3 text-center text-sm text-neutral-500 bg-neutral-50 rounded-md border border-neutral-200">
                        Tidak ada outlet yang cocok dengan filter.
                      </div>
                    );
                  }

                  return (
                    <ul className="divide-y divide-gray-100">
                      {filtered.map((o: any) => {
                        const id = String(o.id);
                        const checked = tempSelectedOutletIds.includes(id);
                        return (
                          <li
                            key={id}
                            className="px-3 py-2 text-[11px] sm:text-xs flex items-center justify-between gap-2 cursor-pointer hover:bg-gray-50"
                            onClick={() => {
                              setTempSelectedOutletIds((prev) =>
                                prev.includes(id)
                                  ? prev.filter((x) => x !== id)
                                  : [...prev, id]
                              );
                            }}
                          >
                            <div className="flex items-center gap-2 flex-1 min-w-0">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={(e) => {
                                  const isOn = e.target.checked;
                                  setTempSelectedOutletIds((prev) =>
                                    isOn
                                      ? prev.includes(id)
                                        ? prev
                                        : [...prev, id]
                                      : prev.filter((x) => x !== id)
                                  );
                                }}
                                className="h-3.5 w-3.5 rounded border-gray-300 text-emerald-500 focus:ring-emerald-500"
                              />
                              <div className="flex flex-col min-w-0">
                                <span className="font-medium text-gray-800 truncate">
                                  {o.name || "(Tanpa nama)"}
                                </span>
                                <span className="text-[10px] text-gray-500 truncate">
                                  {o.code || o.outlet_code || ""}
                                </span>
                              </div>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  );
                })()}
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedOutletIds(tempSelectedOutletIds);
                    setShowOutletFilter(false);
                  }}
                  className="px-3 py-1.5 rounded-md text-xs sm:text-sm font-semibold shadow-sm border bg-emerald-500 border-emerald-600 text-white hover:bg-emerald-600"
                >
                  Terapkan
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {error && (
        <div className="px-4 py-2 text-sm text-red-600 border-b border-red-100 bg-red-50">
          {error}
        </div>
      )}

      <div className="p-4 space-y-3">
        {selectedOutletIds.length === 0 && (
          <div className="px-3 py-4 text-center text-sm text-neutral-500 bg-neutral-50 rounded-md border border-neutral-200">
            Pilih outlet terlebih dahulu untuk mengatur limit stok.
          </div>
        )}

        {selectedOutletIds.length > 0 && (
          <div className="space-y-3">
            {selectedOutletIds.map((outletId) => {
              const outlet = outletList.find(
                (o: any) => String(o.id) === String(outletId)
              );
              const outletName = outlet?.name || "(Tanpa nama)";

              const outletItems: OutletItem[] = itemsByOutlet[outletId] || [];
              const filteredOutletItems: OutletItem[] = (() => {
                const q = itemSearch.trim().toLowerCase();

                const bySearch = !q
                  ? outletItems
                  : outletItems.filter((it) => {
                      const kode = (it.kode || "").toLowerCase();
                      const nama = (it.namaBarang || "").toLowerCase();
                      const satuan = (it.satuan || "").toLowerCase();
                      return (
                        kode.includes(q) ||
                        nama.includes(q) ||
                        satuan.includes(q)
                      );
                    });

                const byCategory = !selectedCategory
                  ? bySearch
                  : bySearch.filter(
                      (it) => (it.kategori || "").trim() === selectedCategory
                    );
                const outletSortState =
                  sortStateByOutlet[outletId] ||
                  ({ field: null, direction: "none" } as const);
                const sortField = outletSortState.field;
                const sortDirection = outletSortState.direction;

                if (!sortField || sortDirection === "none") return byCategory;

                const sorted = [...byCategory].sort((a, b) => {
                  let av: string | number = "";
                  let bv: string | number = "";

                  if (sortField === "kode") {
                    av = (a.kode || "").toString();
                    bv = (b.kode || "").toString();
                  } else if (sortField === "namaBarang") {
                    av = (a.namaBarang || "").toString();
                    bv = (b.namaBarang || "").toString();
                  } else if (sortField === "satuan") {
                    av = (a.satuan || "").toString();
                    bv = (b.satuan || "").toString();
                  } else if (sortField === "limitStok") {
                    av = Number(a.limitStok || 0);
                    bv = Number(b.limitStok || 0);
                  }

                  if (typeof av === "string" && typeof bv === "string") {
                    const aLower = av.toLowerCase();
                    const bLower = bv.toLowerCase();
                    if (aLower < bLower) return sortDirection === "asc" ? -1 : 1;
                    if (aLower > bLower) return sortDirection === "asc" ? 1 : -1;
                    return 0;
                  }

                  const aNum = Number(av) || 0;
                  const bNum = Number(bv) || 0;
                  if (aNum < bNum) return sortDirection === "asc" ? -1 : 1;
                  if (aNum > bNum) return sortDirection === "asc" ? 1 : -1;
                  return 0;
                });

                return sorted;
              })();
              const outletLoading = !!loadingByOutlet[outletId];
              const latestSO = latestSOMap[outletId] || null;

              return (
                <div
                  key={outletId}
                  className="bg-white rounded-lg shadow border border-neutral-200"
                >
                  <div className="px-4 py-3 border-neutral-200 flex items-center justify-between text-xs sm:text-sm">
                    <div className="truncate max-w-[200px] sm:max-w-full">
                      <span className="font-semibold text-neutral-900">Outlet:</span>{" "}
                      <span className="font-semibold text-neutral-900">{outletName}</span>
                    </div>
                    <div className="text-[11px] sm:text-xs text-neutral-900 text-right truncate">
                      {outletLoading
                        ? "Memuat data barang outlet..."
                        : latestSO && latestSO.opname_date
                        ? `Terakhir SO: ${formatDateID(latestSO.opname_date)}`
                        : "Terakhir SO: -"}
                    </div>
                  </div>

                  <div className="relative overflow-x-auto bg-white shadow-xs rounded-md border border-neutral-200 mt-1">
                    <table className="w-full text-xs sm:text-sm text-left min-w-[500px]">
                      <thead className="text-xs sm:text-sm text-neutral-600 bg-stone-200 border-b border-neutral-300">
                        <tr>
                          <th className="px-3 py-2 text-center w-12">No</th>
                          <th className="px-3 py-2 w-28">
                            <button
                              type="button"
                              onClick={() => toggleSort(outletId, "kode")}
                              className="inline-flex items-center gap-1 cursor-pointer select-none"
                            >
                              <span>Kode</span>
                              {renderSortIcon(outletId, "kode")}
                            </button>
                          </th>
                          <th className="px-3 py-2">
                            <button
                              type="button"
                              onClick={() => toggleSort(outletId, "namaBarang")}
                              className="inline-flex items-center gap-1 cursor-pointer select-none"
                            >
                              <span>Nama Barang</span>
                              {renderSortIcon(outletId, "namaBarang")}
                            </button>
                          </th>
                          <th className="px-3 py-2 w-24">
                            <button
                              type="button"
                              onClick={() => toggleSort(outletId, "satuan")}
                              className="inline-flex items-center gap-1 cursor-pointer select-none"
                            >
                              <span>Satuan</span>
                              {renderSortIcon(outletId, "satuan")}
                            </button>
                          </th>
                          <th className="px-3 py-2 text-center w-32">
                            <button
                              type="button"
                              onClick={() => toggleSort(outletId, "limitStok")}
                              className="inline-flex items-center justify-center gap-1 cursor-pointer select-none w-full"
                            >
                              <span>Limit Stok</span>
                              {renderSortIcon(outletId, "limitStok")}
                            </button>
                          </th>
                          <th className="px-3 py-2 text-center w-28">Aksi</th>
                        </tr>
                      </thead>

                      <tbody>
                        {filteredOutletItems.length === 0 && !outletLoading && (
                          <tr>
                            <td
                              colSpan={6}
                              className="px-3 py-3 text-center text-neutral-500"
                            >
                              {itemSearch.trim()
                                ? "Tidak ada barang yang cocok dengan pencarian."
                                : "Belum ada data barang outlet."}
                            </td>
                          </tr>
                        )}

                        {filteredOutletItems.map((item, index) => {
                          const isEditing = editingId === item.id;
                          const isSaving = savingId === item.id;

                          return (
                            <tr
                              key={`${outletId}-${item.id}`}
                              className="bg-white border-b last:border-b-0 border-neutral-200"
                            >
                              <td className="px-3 py-2 text-center text-neutral-800">
                                {index + 1}
                              </td>
                              <td className="px-3 py-2 text-neutral-800 whitespace-nowrap">
                                {item.kode || "-"}
                              </td>
                              <td className="px-3 py-2 text-neutral-800 truncate max-w-[120px]">
                                {item.namaBarang}
                              </td>
                              <td className="px-3 py-2 text-neutral-800 whitespace-nowrap">
                                {item.satuan || "-"}
                              </td>
                              <td className="px-3 py-2 text-center text-neutral-800">
                                {isEditing ? (
                                  <input
                                    type="number"
                                    min={0}
                                    className="w-full border border-neutral-300 rounded px-2 py-1 text-right text-sm focus:outline-none focus:ring-1 focus:ring-blue-500"
                                    value={editingValue}
                                    onChange={(e) => setEditingValue(e.target.value)}
                                  />
                                ) : (
                                  item.limitStok
                                )}
                              </td>
                              <td className="px-3 py-2 text-center text-neutral-800">
                                {isEditing ? (
                                  <button
                                    type="button"
                                    onClick={() => handleSave(item, outletId)}
                                    disabled={isSaving}
                                    className="inline-flex items-center justify-center px-3 py-1 rounded bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 disabled:opacity-60 disabled:cursor-not-allowed"
                                  >
                                    {isSaving ? "Menyimpan..." : "Simpan"}
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => startEdit(item)}
                                    className="inline-flex items-center justify-center px-3 py-1 rounded text-neutral-800 text-xs font-semibold"
                                  >
                                    <svg
                                      aria-hidden="true"
                                      xmlns="http://www.w3.org/2000/svg"
                                      width="20"
                                      height="20"
                                      viewBox="0 0 24 24"
                                      fill="none"
                                      stroke="#000000"
                                      strokeWidth="1"
                                      strokeLinecap="round"
                                      strokeLinejoin="round"
                                    >
                                      <path d="M7 7h-1a2 2 0 0 0 -2 2v9a2 2 0 0 0 2 2h9a2 2 0 0 0 2 -2v-1" />
                                      <path d="M20.385 6.585a2.1 2.1 0 0 0 -2.97 -2.97l-8.415 8.385v3h3l8.385 -8.415z" />
                                      <path d="M16 5l3 3" />
                                    </svg>
                                  </button>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}