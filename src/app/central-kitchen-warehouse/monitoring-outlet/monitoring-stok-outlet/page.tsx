"use client";

import { useEffect, useRef, useState } from "react";

export default function MonitoringStokOutletPage() {
  const [rows, setRows] = useState<any[]>([]);
  // Mulai dengan loading = true supaya loading tampil duluan sebelum data
  const [loading, setLoading] = useState<boolean>(true);
  const [isInitializing, setIsInitializing] = useState<boolean>(true);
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

  // Fetch data saat filter outlet berubah (bukan inisialisasi pertama)
  const isFirstLoad = useRef(true);
  useEffect(() => {
    if (selectedOutletIds.length === 0) return;
    // Skip fetch pertama kali karena data sudah di-set oleh detectOutletWithData
    if (isFirstLoad.current) {
      isFirstLoad.current = false;
      return;
    }
    fetchStock();
  }, [selectedOutletIds]);


  // Auto-select SEMUA outlet yang punya data stok
  const hasAutoSelected = useRef(false);
  useEffect(() => {
    if (hasAutoSelected.current) return;
    if (outletList.length === 0) return;

    const detectOutletWithData = async () => {
      try {
        setLoading(true);
        const res = await fetch("/api/warehouse/estimate-stok");
        if (!res.ok) return;
        const json = await res.json().catch(() => null);
        const data: any[] = Array.isArray(json?.data) ? json.data : [];

        // Langsung set rows dari data ini — tidak perlu fetch kedua kali!
        setRows(data);

        // Hanya pilih outlet yang punya MINIMAL 1 item dengan sisa stok > 0
        const outletIdsWithRealStock = Array.from(
          new Set(
            data
              .filter((r: any) => {
                const id = String(r.outlet_id);
                const stock = Number(r.remaining_stock ?? 0);
                return id && id !== 'null' && stock > 0;
              })
              .map((r: any) => String(r.outlet_id))
          )
        );

        const validIds = outletIdsWithRealStock.filter(id =>
          outletList.some((o: any) => String(o.id) === id)
        );

        if (validIds.length > 0) {
          setSelectedOutletIds(validIds);
          hasAutoSelected.current = true;
        }
      } catch {
        // silent fail
      } finally {
        setIsInitializing(false);
        setLoading(false);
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

  // Label tanggal sistem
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

  // ─── Loading Screen (saat inisialisasi pertama kali) ───────────────────────
  const showFullPageLoading = isInitializing || (loading && rows.length === 0 && selectedOutletIds.length === 0);

  if (showFullPageLoading) {
    return (
      <div className="p-4 sm:p-6 lg:p-8">
        <div className="flex flex-col items-center justify-center min-h-[60vh] gap-6">
          {/* Animated spinner */}
          <div className="relative w-20 h-20">
            <div className="absolute inset-0 rounded-full border-4 border-gray-100" />
            <div className="absolute inset-0 rounded-full border-4 border-transparent border-t-[#1283e3] animate-spin" />
            <div className="absolute inset-2 rounded-full border-4 border-transparent border-t-[#82bdf2] animate-spin" style={{ animationDuration: '1.5s', animationDirection: 'reverse' }} />
          </div>

          {/* Pulsing dots */}
          <div className="flex items-center gap-2">
            {[0, 1, 2].map((i) => (
              <span
                key={i}
                className="w-2.5 h-2.5 rounded-full bg-[#1283e3] animate-bounce"
                style={{ animationDelay: `${i * 0.15}s` }}
              />
            ))}
          </div>

          <div className="text-center space-y-1">
            <p className="text-base font-semibold text-gray-700">Memuat Monitoring Outlet / Estimasi Stock</p>
            <p className="text-sm text-gray-400">Sedang mengambil data dari semua outlet...</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2">
        <h1 className="text-lg sm:text-xl font-semibold text-gray-900">
          Monitoring Outlet / Estimasi Stock
        </h1>

        <div className="flex items-center justify-end" ref={outletFilterRef}>
          <button
            type="button"
            onClick={() => {
              setTempSelectedOutletIds(selectedOutletIds);
              setShowOutletFilter((prev) => !prev);
            }}
            className="inline-flex items-center justify-center px-3 sm:px-4 py-1.5 rounded-md border border-gray-300 text-[11px] sm:text-sm font-semibold text-gray-700 bg-stone-50 hover:bg-stone-100 whitespace-nowrap"
          >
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
                                  e.stopPropagation();
                                  toggleTempOutlet(id);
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

      <div className="bg-white rounded-lg border shadow-sm p-4 sm:p-5">
        <div className="mb-3 flex items-center justify-center">
          <div className="text-[11px] font-bold sm:text-lg text-black text-center">
            {systemDateLabel}
          </div>
        </div>

        {/* Loading saat ganti filter outlet (bukan inisialisasi) */}
        {loading && selectedOutletIds.length > 0 ? (
          <div className="mt-3 flex flex-col items-center justify-center gap-3 py-10">
            <div className="relative w-12 h-12">
              <div className="absolute inset-0 rounded-full border-4 border-gray-100" />
              <div className="absolute inset-0 rounded-full border-4 border-transparent border-t-[#1283e3] animate-spin" />
            </div>
            <p className="text-sm text-gray-500 animate-pulse">Memuat data stok...</p>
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
              // Hanya filter berdasarkan outlet_id, tampilkan semua item
              return String(row.outlet_id) === String(outletId);
            });


            // Agregasi item yang duplikat (nama sama TAPI PINTAR mengatasi Gram - KG)
            const aggregatedMap = new Map();
            rawOutletRows.forEach((row: any) => {
              const name = (row.item_name || "(Tanpa nama)").trim();
              const key = name.toLowerCase();
              const currentStock = Math.max(0, Number(row.remaining_stock ?? 0));
              let rowUnit = (row.unit_name || row.unit || "-").trim().toLowerCase();
              
              // Standardize gram to gr
              if (rowUnit === 'gram') rowUnit = 'gr';

              if (aggregatedMap.has(key)) {
                const existing = aggregatedMap.get(key);
                let extUnit = (existing.unit_name || "-").trim().toLowerCase();
                if (extUnit === 'gram') extUnit = 'gr';

                if (extUnit === 'gr' && rowUnit === 'kg') {
                  existing.remaining_stock += (currentStock * 1000);
                } else if (extUnit === 'kg' && rowUnit === 'gr') {
                  existing.remaining_stock = (existing.remaining_stock * 1000) + currentStock;
                  existing.unit_name = 'gr'; // Turunkan ke gr
                } else if (extUnit === 'ml' && rowUnit === 'liter') {
                  existing.remaining_stock += (currentStock * 1000);
                } else if (extUnit === 'liter' && rowUnit === 'ml') {
                  existing.remaining_stock = (existing.remaining_stock * 1000) + currentStock;
                  existing.unit_name = 'ml'; // Turunkan ke ml
                } else {
                  // Jika sama atau tidak diketahui konversinya, gabung saja
                  existing.remaining_stock += currentStock;
                }
              } else {
                aggregatedMap.set(key, { 
                  ...row, 
                  item_name: name, 
                  unit_name: rowUnit === 'gr' ? 'gr' : (row.unit_name || row.unit || "-").trim(), 
                  remaining_stock: currentStock 
                });
              }
            });

            const outletRows = Array.from(aggregatedMap.values());
            outletRows.sort((a: any, b: any) => a.item_name.localeCompare(b.item_name));

            // Kategorikan data by item_category_name
            const bahanBaku = outletRows.filter(r => (r.item_category_name || "").toLowerCase().includes("bahan"));
            const peralatan = outletRows.filter(r => (r.item_category_name || "").toLowerCase().includes("alat"));
            const lainnya = outletRows.filter(r => {
              const cat = (r.item_category_name || "").toLowerCase();
              return !cat.includes("bahan") && !cat.includes("alat");
            });

            const renderTable = (title: string, dataRows: any[]) => {
              if (dataRows.length === 0) return null;
              return (
                <div className="mt-4">
                  <h3 className="text-sm font-semibold text-gray-700 mb-2 px-1 border-l-4 border-[#1283e3] pl-2">{title}</h3>
                  <div className="relative overflow-x-auto bg-white shadow-xs rounded-md border border-neutral-200">
                    <table className="w-full text-xs sm:text-sm text-left text-body">
                      <thead className="text-xs sm:text-sm text-neutral-600 bg-stone-200 border-b border-default">
                        <tr>
                          <th className="px-3 py-2 text-center w-16">No</th>
                          <th className="px-3 py-2 text-left">Nama Barang</th>
                          <th className="px-3 py-2 text-center w-24">Sisa Stok</th>
                          <th className="px-3 py-2 text-center w-24">Satuan</th>
                        </tr>
                      </thead>
                      <tbody>
                        {dataRows.map((row: any, idx: number) => (
                          <tr key={row.id || `${row.outlet_id || "-"}-${idx}`} className="bg-white border-b last:border-b-0 border-neutral-200">
                            <td className="px-3 py-2 text-center text-neutral-700">{idx + 1}</td>
                            <td className="px-3 py-2 text-neutral-800 text-left">{row.item_name || "(Tanpa nama)"}</td>
                            <td className="px-3 py-2 text-center text-neutral-800">{Number(row.remaining_stock ?? 0)}</td>
                            <td className="px-3 py-2 text-center text-neutral-800">{row.unit_name || row.unit || "-"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            };

            return (
              <div
                key={outletId}
                className="mt-3 bg-neutral-primary-soft border border-neutral-200 rounded-lg p-3 sm:p-4 space-y-2"
              >
                <div className="flex items-center justify-between text-xs sm:text-sm text-gray-800 border-b border-neutral-200 pb-2">
                  <div>
                    <span className="font-semibold text-base">Outlet:</span>{" "}
                    <span className="text-base">{outletName}</span>
                  </div>
                </div>

                {bahanBaku.length === 0 && peralatan.length === 0 && lainnya.length === 0 ? (
                  <div className="text-center text-gray-500 py-4 text-sm">Tidak ada data stok untuk outlet ini.</div>
                ) : (
                  <>
                    {renderTable("Bahan Baku", bahanBaku)}
                    {renderTable("Peralatan", peralatan)}
                    {renderTable("Lainnya", lainnya)}
                  </>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
