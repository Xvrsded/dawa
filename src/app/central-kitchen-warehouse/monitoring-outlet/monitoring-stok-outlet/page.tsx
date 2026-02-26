"use client";

import { useEffect, useRef, useState } from "react";

export default function MonitoringStokOutletPage() {
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [outletList, setOutletList] = useState<any[]>([]);
  const [selectedOutletIds, setSelectedOutletIds] = useState<string[]>([]);
  const [outletSearch, setOutletSearch] = useState("");
  const [showOutletFilter, setShowOutletFilter] = useState(false);
  const outletFilterRef = useRef<HTMLDivElement | null>(null);
  const [tempSelectedOutletIds, setTempSelectedOutletIds] = useState<string[]>([]);

  const fetchStock = async (opts?: { silent?: boolean }) => {
    const silent = !!opts?.silent;
    try {
      if (!silent) setLoading(true);

      const params = new URLSearchParams();
      // Jika hanya satu outlet dipilih, gunakan filter outlet_id di API.
      // Jika 0 atau >1 outlet dipilih, ambil semua dari backend lalu filter di frontend.
      if (selectedOutletIds.length === 1) {
        params.set("outlet_id", selectedOutletIds[0]);
      }

      const qs = params.toString();
      const url = qs
        ? `/api/warehouse/estimate-stok?${qs}`
        : "/api/warehouse/estimate-stok";

      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json().catch(() => null);
      const data = Array.isArray(json?.data) ? json.data : [];
      setRows(data);
    } catch (err) {
      console.error("Gagal memuat estimate stok outlet:", err);
      setRows([]);
    } finally {
      if (!silent) setLoading(false);
    }
  };

  // Fetch data estimate stok dari API
  useEffect(() => {
    // Jangan fetch sama sekali kalau belum ada outlet dipilih
    if (selectedOutletIds.length === 0) return;
    fetchStock();
  }, [selectedOutletIds]);


  // Auto-select SEMUA outlet yang punya data stok
  const hasAutoSelected = useRef(false);
  useEffect(() => {
    if (hasAutoSelected.current) return;
    if (outletList.length === 0) return;

    const detectOutletWithData = async () => {
      try {
        const res = await fetch("/api/warehouse/estimate-stok");
        if (!res.ok) return;
        const json = await res.json().catch(() => null);
        const data: any[] = Array.isArray(json?.data) ? json.data : [];

        const outletIdsWithData = Array.from(
          new Set(data.map((r: any) => String(r.outlet_id)).filter(id => id && id !== 'null'))
        );

        if (outletIdsWithData.length === 0) return;

        // Select SEMUA outlet yang terdaftar di outletList dan benar-benar punya data
        const validIds = outletIdsWithData.filter(id =>
          outletList.some((o: any) => String(o.id) === id)
        );

        if (validIds.length > 0) {
          setSelectedOutletIds(validIds);
          hasAutoSelected.current = true;
        }
      } catch {
        // silent fail — user masih bisa pilih manual
      }
    };

    detectOutletWithData();
  }, [outletList]);




  useEffect(() => {
    let intervalId: number | undefined;

    const tick = async () => {
      if (typeof document !== "undefined" && document.hidden) return;
      await fetchStock({ silent: true });
    };

    intervalId = window.setInterval(() => {
      tick();
    }, 60000);

    const onVisibilityChange = () => {
      if (document.hidden) return;
      tick();
    };

    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      if (intervalId) window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [selectedOutletIds]);

  // Load daftar outlet untuk filter
  useEffect(() => {
    const fetchOutlets = async () => {
      try {
        const res = await fetch("/api/outlet?page=1&limit=200");
        if (!res.ok) return;
        const json = await res.json().catch(() => null);
        const data = Array.isArray(json?.data) ? json.data : [];
        setOutletList(data);
      } catch (err) {
        console.error("Gagal memuat daftar outlet:", err);
        setOutletList([]);
      }
    };

    fetchOutlets();
  }, []);



  // Label tanggal sistem (hari ini) hanya untuk informasi tampilan, data tetap mengikuti backend
  const systemDateLabel = new Date().toLocaleDateString("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

  const toggleTempOutlet = (id: string) => {
    setTempSelectedOutletIds((prev) =>
      prev.includes(id)
        ? prev.filter((v) => v !== id)
        : [...prev, id]
    );
  };

  // Tutup popover filter outlet jika klik di luar
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (!showOutletFilter) return;
      const target = event.target as Node | null;
      if (outletFilterRef.current && target && outletFilterRef.current.contains(target)) {
        return;
      }
      setShowOutletFilter(false);
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [showOutletFilter]);


  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2">
        <h1 className="text-lg sm:text-xl font-semibold text-gray-900">
          Estimate Stok BB
        </h1>

        <div className="flex items-center justify-end" ref={outletFilterRef}>
          <button
            type="button"
            onClick={() => {
              // Saat membuka filter, sinkronkan pilihan sementara dengan pilihan aktif
              setTempSelectedOutletIds(selectedOutletIds);
              setShowOutletFilter((prev) => !prev);
            }}
            className="inline-flex items-center justify-center px-3 sm:px-4 py-1.5 rounded-md border border-gray-300 text-[11px] sm:text-sm font-semibold text-gray-700 bg-stone-50 hover:bg-stone-100 whitespace-nowrap"
          >
            {/* Label tombol: Filter Outlet + ringkasan pilihan */}
            <span className="mr-1">Filter Outlet</span>
            {selectedOutletIds.length === 0 ? (
              <span className="text-gray-500"></span>
            ) : selectedOutletIds.length === outletList.length ? (
              <span className="text-gray-700">(Semua outlet)</span>
            ) : selectedOutletIds.length === 1 ? (
              <span className="text-gray-700">
                ({(() => {
                  const found = outletList.find(
                    (o: any) => String(o.id) === String(selectedOutletIds[0])
                  );
                  return found?.name || "1 outlet";
                })()})
              </span>
            ) : (
              <span className="text-gray-700">({selectedOutletIds.length} outlet)</span>
            )}
          </button>

          {showOutletFilter && (
            <div className="absolute right-4 top-14 sm:top-16 w-72 sm:w-80 bg-white border border-gray-200 rounded-lg shadow-xl z-40 p-3 space-y-2">
              <div className="text-xs font-semibold text-gray-800 mb-1">
                Pilih Outlet
              </div>
              <div className="relative">
                {/* Checkbox pilih semua di dalam search bar */}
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
                  <div className="px-3 py-3 text-[11px] text-gray-500 text-center">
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
                      <div className="px-3 py-3 text-[11px] text-gray-500 text-center">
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
                            onClick={() => toggleTempOutlet(id)}
                          >
                            <div className="flex items-center gap-2 flex-1 min-w-0">
                              <input
                                type="checkbox"
                                checked={checked}
                                onClick={(e) => {
                                  e.stopPropagation();      // ⛔ cegah bubble ke <li>
                                  toggleTempOutlet(id);     // ✅ toggle DI SINI
                                }}
                                readOnly
                                className="h-3.5 w-3.5 rounded border-gray-300 text-emerald-500 focus:ring-emerald-500 flex-shrink-0"
                              />
                              <div className="flex-1 min-w-0">
                                <div className="font-medium text-gray-800 truncate">
                                  {o.name || "(Tanpa nama)"}
                                </div>
                                <div className="text-[10px] text-gray-500 truncate">
                                  Kode: {o.code || o.outlet_code || "-"}
                                </div>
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
                    setSelectedOutletIds(tempSelectedOutletIds); // [] pun valid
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

      <div className="bg-white rounded-lg border shadow-sm p-4 sm:p-5">
        <div className="mb-3 flex items-center justify-center">
          <div className="text-[11px] font-bold sm:text-lg text-black text-center">
            {systemDateLabel}
          </div>
        </div>

        {/* Panel stok per outlet */}
        {loading && selectedOutletIds.length > 0 ? (
          <div className="mt-3 bg-neutral-primary-soft border border-neutral-200 rounded-lg p-4 text-center text-sm text-gray-500">
            Memuat data stok outlet...
          </div>
        ) : selectedOutletIds.length === 0 ? (
          <div className="mt-3 bg-neutral-primary-soft border border-neutral-200 rounded-lg p-4 text-center text-sm text-gray-500">
            Pilih outlet dulu untuk melihat stok.
          </div>
        ) : rows.length === 0 ? (
          <div className="mt-3 bg-neutral-primary-soft border border-neutral-200 rounded-lg p-4 text-center text-sm text-gray-500">
            Belum ada data stok untuk outlet yang dipilih.
          </div>
        ) : (
          selectedOutletIds.map((outletId) => {
            const outlet = outletList.find(
              (o: any) => String(o.id) === String(outletId)
            );
            const outletName = outlet?.name || "(Tanpa nama)";

            const rawOutletRows = rows.filter((row: any) => {
              if (String(row.outlet_id) !== String(outletId)) return false;

              const cat = (row.item_category_name || "").toLowerCase();
              const isBB =
                cat.includes("bahan baku") ||
                cat.includes("bb") ||
                cat.includes("raw material") ||
                cat === "ingredients"; // jaga-jaga bahasa inggris

              return isBB;
            });

            // Agregasi item yang duplikat (nama sama & satuan sama)
            const aggregatedMap = new Map();
            rawOutletRows.forEach((row: any) => {
              const name = (row.item_name || "(Tanpa nama)").trim();
              const unit = (row.unit_name || row.unit || "-").trim();
              const key = `${name.toLowerCase()}_${unit.toLowerCase()}`;

              const currentStock = Math.max(0, Number(row.remaining_stock ?? 0));

              if (aggregatedMap.has(key)) {
                aggregatedMap.get(key).remaining_stock += currentStock;
              } else {
                aggregatedMap.set(key, { ...row, item_name: name, unit_name: unit, remaining_stock: currentStock });
              }
            });

            const outletRows = Array.from(aggregatedMap.values());
            // Sort alphabet berdasarkan nama barang supaya rapi
            outletRows.sort((a: any, b: any) => a.item_name.localeCompare(b.item_name));

            return (
              <div
                key={outletId}
                className="mt-3 bg-neutral-primary-soft border border-neutral-200 rounded-lg p-3 sm:p-4 space-y-2"
              >
                <div className="flex items-center justify-between text-xs sm:text-sm text-gray-800">
                  <div>
                    <span className="font-semibold">Outlet:</span>{" "}
                    <span>{outletName}</span>
                  </div>
                </div>

                <div className="relative overflow-x-auto bg-white shadow-xs rounded-md border border-neutral-200 mt-1">
                  <table className="w-full text-xs sm:text-sm text-left text-body">
                    <thead className="text-xs sm:text-sm text-neutral-600 bg-stone-200 border-b border-default">
                      <tr>
                        <th className="px-3 py-2 text-center">No</th>
                        <th className="px-3 py-2 text-center ">Nama Barang</th>
                        <th className="px-3 py-2 text-center">Sisa Stok</th>
                        <th className="px-3 py-2 text-center">Satuan</th>
                      </tr>
                    </thead>
                    <tbody>
                      {outletRows.length === 0 ? (
                        <tr className="bg-white">
                          <td
                            colSpan={4}
                            className="px-3 py-4 text-center text-gray-500"
                          >
                            Tidak ada data bahan baku stok untuk outlet ini.
                          </td>
                        </tr>
                      ) : (
                        outletRows.map((row: any, idx: number) => (
                          <tr
                            key={row.id || `${row.outlet_id || "-"}-${row.item_id || idx}`}
                            className="bg-white border-b last:border-b-0 border-neutral-200"
                          >
                            <td className="px-3 py-2 text-center text-neutral-700">
                              {idx + 1}
                            </td>
                            <td className="px-3 py-2 text-neutral-800">
                              {row.item_name || "(Tanpa nama)"}
                            </td>
                            <td className="px-3 py-2 text-center text-neutral-800">
                              {Number(row.remaining_stock ?? 0)}
                            </td>
                            <td className="px-3 py-2 text-center text-neutral-800">
                              {row.unit_name || row.unit || "-"}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
