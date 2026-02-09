"use client";

import { useEffect, useState } from "react";
import { Listbox, ListboxButton, ListboxOption, ListboxOptions } from "@headlessui/react";

// Kode kategori SO sesuai master_stock_opname_category.code
type JenisSOOption =
  | "bahan_baku_harian"
  | "bahan_baku_mingguan"
  | "peralatan_bulanan"
  | "besar_rutin"
  | "besar_khusus";

type LatestSOItem = {
  id: string;
  item_id: string;
  item_name: string;
  item_category: string | null;
  unit_id: string | null;
  unit_name: string | null;
  qty: number;
  lost: number | null;
  damaged: number | null;
  safety_stock_outlet?: number | null;
  description: string | null;
};

type LatestSOResponse = {
  stock_opname_id: string;
  opname_type: string;
  opname_date: string | null;
  note: string | null;
  outlet_id: string;
  outlet_name: string | null;
  special_category_id?: string | null;
  special_category_name?: string | null;
  items: LatestSOItem[];
} | null;

export default function MonitoringSOOutletPage() {
  const [jenisSO, setJenisSO] = useState<JenisSOOption>("bahan_baku_harian");
  const [outletList, setOutletList] = useState<any[]>([]);
  const [selectedOutletIds, setSelectedOutletIds] = useState<string[]>([]);
  const [showOutletFilter, setShowOutletFilter] = useState(false);
  const [outletSearch, setOutletSearch] = useState("");
  const [tempSelectedOutletIds, setTempSelectedOutletIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [latestSOMap, setLatestSOMap] = useState<Record<string, LatestSOResponse | null>>({});
  const [outletFilter, setOutletFilter] = useState<string[]>([]);

  const JENIS_SO_OPTIONS: {
    value: JenisSOOption;
    label: string;
  }[] = [
    { value: "bahan_baku_harian", label: "Bahan Baku Harian" },
    { value: "bahan_baku_mingguan", label: "Bahan Baku Mingguan" },
    { value: "peralatan_bulanan", label: "Peralatan Bulanan" },
    { value: "besar_rutin", label: "Besar Rutin" },
    { value: "besar_khusus", label: "Besar Khusus" },
  ];

  const toggleTempOutletSelection = (idStr: string) => {
    setTempSelectedOutletIds((prev) =>
      prev.includes(idStr)
        ? prev.filter((id) => id !== idStr)
        : [...prev, idStr]
    );
  };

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

  const currentJenisSO: JenisSOOption = jenisSO;

  const handleChangeJenisSO = (value: JenisSOOption) => {
    setJenisSO(value);
  };

  // Ambil daftar outlet untuk dropdown
  useEffect(() => {
    const fetchOutlets = async () => {
      try {
        const res = await fetch("/api/outlet?page=1&limit=200");
        if (!res.ok) return;
        const json = await res.json().catch(() => null);
        const data = Array.isArray(json?.data) ? json.data : [];
        setOutletList(data);
      } catch (err) {
        console.error("Gagal memuat daftar outlet untuk monitoring SO:", err);
        setOutletList([]);
      }
    };

    fetchOutlets();
  }, []);

  // Tentukan opname_type untuk API berdasarkan pilihan Jenis SO (langsung pakai kode DB)
  const currentOpnameType: JenisSOOption = jenisSO;

  // Fetch SO terakhir untuk setiap outlet terpilih saat filter / kategori berubah
  useEffect(() => {
    const fetchLatestSOForOutlets = async () => {
      if (!selectedOutletIds.length) {
        setLatestSOMap({});
        return;
      }

      setLoading(true);
      setError(null);

      const newMap: Record<string, LatestSOResponse | null> = {};

      try {
        for (const outletId of selectedOutletIds) {
          const params = new URLSearchParams({
            outlet_id: outletId,
            opname_type: currentOpnameType,
          });

          try {
            const res = await fetch(
              `/api/warehouse/monitor-so-outlet?${params.toString()}`
            );
            const json = await res.json().catch(() => null);

            if (!res.ok || json?.success === false) {
              console.error(
                "Gagal mengambil data monitoring SO untuk outlet",
                outletId,
                json
              );
              newMap[outletId] = null;
              continue;
            }

            const data = (json?.data || null) as LatestSOResponse;
            newMap[outletId] = data;
          } catch (innerErr) {
            console.error(
              "Error fetch monitor SO outlet (per-outlet):",
              outletId,
              innerErr
            );
            newMap[outletId] = null;
          }
        }

        setLatestSOMap(newMap);
      } catch (err: any) {
        console.error("Error fetch monitor SO outlet (global):", err);
        setError(String(err?.message || err));
        setLatestSOMap({});
      } finally {
        setLoading(false);
      }
    };

    fetchLatestSOForOutlets();
  }, [selectedOutletIds, currentOpnameType]);

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-2">
        <h1 className="text-lg sm:text-xl font-semibold text-gray-900">
          Monitoring SO 
        </h1>

        <div className="flex flex-row items-center gap-2">
          <Listbox value={currentJenisSO} onChange={handleChangeJenisSO}>
            <div className="relative">
              <ListboxButton
                className="
                  inline-flex items-center justify-between
                  min-w-[190px]
                  px-3 sm:px-4 py-1.5
                  rounded-lg
                  border border-gray-300
                  bg-white
                  text-[11px] sm:text-sm
                  font-semibold
                  text-gray-800
                  shadow-sm
                  hover:border-gray-400
                  focus:outline-none
                  focus:ring-2
                  focus:ring-blue-500
                "
              >
                <span>
                  {
                    JENIS_SO_OPTIONS.find(
                      (o) => o.value === currentJenisSO
                    )?.label
                  }
                </span>

                <svg
                  className="ml-2 h-4 w-4 text-gray-400"
                  viewBox="0 0 20 20"
                  fill="currentColor"
                >
                  <path
                    fillRule="evenodd"
                    d="M5.23 7.21a.75.75 0 011.06.02L10 10.94l3.71-3.71a.75.75 0 111.06 1.06l-4.24 4.24a.75.75 0 01-1.06 0L5.21 8.29a.75.75 0 01.02-1.08z"
                    clipRule="evenodd"
                  />
                </svg>
              </ListboxButton>

              <ListboxOptions
                className="
                  absolute z-50 mt-2 w-full
                  rounded-xl
                  bg-white
                  border border-gray-200
                  shadow-lg
                  overflow-hidden
                "
              >
                {JENIS_SO_OPTIONS.map((opt) => (
                  <ListboxOption
                    key={opt.value}
                    value={opt.value}
                    className={({ active, selected }) =>
                      `
                      cursor-pointer px-4 py-2
                      text-xs sm:text-sm
                      ${
                        active
                          ? "bg-blue-50 text-blue-700"
                          : "text-gray-700"
                      }
                      ${
                        selected ? "font-semibold" : "font-normal"
                      }
                      `
                    }
                  >
                    {opt.label}
                  </ListboxOption>
                ))}
              </ListboxOptions>
            </div>
          </Listbox>

          <button
            type="button"
            onClick={() => {
              setTempSelectedOutletIds(selectedOutletIds);
              setOutletSearch("");
              setShowOutletFilter(true);
            }}
            className="inline-flex items-center justify-center px-3 sm:px-4 py-1.5 rounded-md border border-gray-300 text-[11px] sm:text-sm font-semibold text-gray-700 bg-stone-50 hover:bg-stone-100 whitespace-nowrap"
          >
            {selectedOutletIds.length === 0
              ? "Filter Outlet"
              : selectedOutletIds.length === 1
              ? (() => {
                  const found = outletList.find(
                    (o: any) => String(o.id) === String(selectedOutletIds[0])
                  );
                  return found?.name || "1 outlet dipilih";
                })()
              : `${selectedOutletIds.length} outlet dipilih`}
          </button>
        </div>
      </div>

      {showOutletFilter && (
        <div className="relative z-40">
          <div className="absolute right-0 mt-1 w-80 sm:w-96 bg-white rounded-lg shadow-lg border border-gray-200 p-4 sm:p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm sm:text-base font-semibold text-gray-800">
                Filter Outlet
              </h2>
              <button
                type="button"
                onClick={() => setShowOutletFilter(false)}
                className="text-gray-500 hover:text-gray-700 text-lg"
              >
                &times;
              </button>
            </div>

            <div className="mb-3">
              <div className="flex items-center gap-2 h-9 px-3 rounded-md border border-gray-300 bg-white focus-within:ring-2 focus-within:ring-blue-500 focus-within:border-blue-500">
                <input
                  type="checkbox"
                  className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500 flex-shrink-0"
                  checked={
                    outletList.length > 0 &&
                    outletList.every((o: any) =>
                      tempSelectedOutletIds.includes(String(o.id))
                    )
                  }
                  onChange={(e) => {
                    const checked = e.target.checked;
                    if (checked) {
                      setTempSelectedOutletIds(
                        outletList.map((o: any) => String(o.id)).filter(Boolean)
                      );
                    } else {
                      setTempSelectedOutletIds([]);
                    }
                  }}
                />
                <input
                  type="text"
                  value={outletSearch}
                  onChange={(e) => setOutletSearch(e.target.value)}
                  placeholder="Cari outlet..."
                  className="flex-1 h-full border-none outline-none bg-transparent text-xs sm:text-sm text-gray-700 placeholder:text-gray-400"
                />
              </div>
            </div>

            <div className="border border-gray-300 rounded-md max-h-64 overflow-auto mb-3">
              {outletList.length === 0 ? (
                <div className="px-3 py-4 text-center text-xs sm:text-sm text-gray-500">
                  Tidak ada data outlet.
                </div>
              ) : (
                <ul className="divide-y divide-gray-100">
                  {outletList
                    .filter((o: any) => {
                      const q = outletSearch.trim().toLowerCase();
                      if (!q) return true;
                      const name = String(o.name || "").toLowerCase();
                      const code = String(o.code || "").toLowerCase();
                      return name.includes(q) || code.includes(q);
                    })
                    .map((o: any) => {
                      const idStr = String(o.id);
                      const checked = tempSelectedOutletIds.includes(idStr);
                      return (
                        <li
                          key={o.id}
                          onClick={() => toggleTempOutletSelection(idStr)}
                          className="flex items-center gap-2 px-3 py-2 text-xs sm:text-sm text-gray-800 hover:bg-gray-50 cursor-pointer select-none"
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            readOnly
                            className="h-4 w-4 rounded border-gray-300 text-blue-600 pointer-events-none"
                          />

                          <div className="flex-1 flex flex-col min-w-0">
                            <span className="font-medium truncate">
                              {o.name || "(Tanpa nama)"}
                            </span>
                            {o.code && (
                              <span className="text-[11px] text-gray-500 truncate">
                                Kode: {o.code}
                              </span>
                            )}
                          </div>
                        </li>
                      );
                    })}
                </ul>
              )}
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowOutletFilter(false)}
                className="px-3 py-1.5 rounded-md border text-xs sm:text-sm text-gray-700 hover:bg-gray-50"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectedOutletIds(tempSelectedOutletIds);
                  setShowOutletFilter(false);
                }}
                className="px-3 py-1.5 rounded-md bg-blue-600 text-white text-xs sm:text-sm font-semibold hover:bg-blue-700 disabled:opacity-60 disabled:cursor-not-allowed"
              >
                Terapkan
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Konten monitoring multi-outlet */}
      <div className="space-y-4">
        {(() => {
          if (!selectedOutletIds.length) {
            return (
              <div className="bg-white rounded-lg shadow-sm p-4 sm:p-5 text-sm text-gray-700 space-y-3 border border-gray-200">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs sm:text-sm text-gray-800">
                  <div>
                    <span className="font-semibold">Outlet:</span>{" "}
                    <span>-</span>
                  </div>
                  <div className="text-right">
                    <span className="font-semibold">Tanggal SO:</span>{" "}
                    <span>-</span>
                  </div>
                </div>

                <div className="relative overflow-x-auto bg-neutral-primary-soft shadow-xs rounded-xl ">
                  <table className="w-full text-xs sm:text-sm text-left text-body">
                    <thead className="text-xs sm:text-sm text-neutral-600 border-b border-gray-300 border-default">
                      <tr>
                        <th className="px-3 py-2 text-center">No</th>
                        <th className="px-3 py-2">Nama Barang</th>
                        <th className="px-3 py-2 text-center">Kategori</th>
                        <th className="px-3 py-2 text-center">Satuan</th>
                        <th className="px-3 py-2 text-center">Qty</th>
                        <th className="px-3 py-2 text-center">Rusak</th>
                        <th className="px-3 py-2 text-center">Qty Warning</th>
                        <th className="px-3 py-2 text-center">Status</th>
                        <th className="px-3 py-2">Keterangan</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr className="bg-white">
                        <td
                          colSpan={9}
                          className="px-3 py-4 text-center text-gray-500"
                        >
                          Pilih satu atau lebih outlet untuk melihat SO terakhir.
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            );
          }

          if (loading && !Object.keys(latestSOMap).length) {
            return (
              <div className="bg-white rounded-lg shadow-sm p-4 sm:p-5 text-sm text-gray-700">
                <p className="text-gray-500 text-sm">Memuat data SO terakhir...</p>
              </div>
            );
          }

          if (error) {
            return (
              <div className="bg-white rounded-lg shadow-sm p-4 sm:p-5 text-sm text-gray-700">
                <p className="text-red-600 text-sm">{error}</p>
              </div>
            );
          }

          return selectedOutletIds.map((outletId) => {
            const data = latestSOMap[outletId] || null;

            const outletNameFromList = (() => {
              const found = outletList.find(
                (o: any) => String(o.id) === String(outletId)
              );
              return found?.name as string | undefined;
            })();

            const resolvedOutletName =
              (data && data.outlet_name) || outletNameFromList || "(Tanpa nama)";

            return (
              <div
                key={outletId}
                className="bg-white rounded-lg shadow-sm p-4 sm:p-5 text-sm text-gray-700 space-y-3 border border-gray-200"
              >
                {/* Ringkasan header SO per outlet */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs sm:text-sm text-gray-800">
                  <div>
                    <span className="font-semibold">Outlet:</span>{" "}
                    <span>{resolvedOutletName}</span>
                  </div>

                  <div className="text-right">
                    <span className="font-semibold">Tanggal SO:</span>{" "}
                    <span>{data ? formatDateID(data.opname_date) : "-"}</span>
                  </div>
                </div>

                {/* Tabel item SO terakhir per outlet */}
                <div className="relative overflow-x-auto bg-neutral-primary-soft shadow-xsmt-2">
                  <table className="w-full text-xs sm:text-sm text-left text-body">
                    <thead className="text-xs sm:text-sm text-neutral-600 border-b border-gray-300">
                      <tr>
                        <th className="px-3 py-2 text-center">No</th>
                        <th className="px-3 py-2">Nama Barang</th>
                        <th className="px-3 py-2 text-center">Kategori</th>
                        <th className="px-3 py-2 text-center">Satuan</th>
                        <th className="px-3 py-2 text-center">Qty</th>
                        <th className="px-3 py-2 text-center">Rusak</th>
                        <th className="px-3 py-2 text-center">Qty Warning</th>
                        <th className="px-3 py-2 text-center">Status</th>
                        <th className="px-3 py-2">Keterangan</th>
                      </tr>
                    </thead>
                    <tbody>
                      {loading && !data ? (
                        <tr className="bg-white">
                          <td
                            colSpan={9}
                            className="px-3 py-4 text-center text-gray-500"
                          >
                            Memuat data SO terakhir...
                          </td>
                        </tr>
                      ) : !data ? (
                        <tr className="bg-white">
                          <td
                            colSpan={9}
                            className="px-3 py-4 text-center text-gray-500"
                          >
                            Belum ada data stock opname untuk kombinasi outlet dan kategori
                            ini.
                          </td>
                        </tr>
                      ) : !data.items || data.items.length === 0 ? (
                        <tr className="bg-white">
                          <td
                            colSpan={9}
                            className="px-3 py-4 text-center text-gray-500"
                          >
                            Tidak ada item di SO terakhir.
                          </td>
                        </tr>
                      ) : (
                        data.items.map((item, idx) => {
                          const limit = Number(item.safety_stock_outlet ?? 0) || 0;
                          const qty = Number(item.qty ?? 0) || 0;
                          const isNotSafe = qty <= limit;
                          const statusLabel = isNotSafe ? "Tidak Aman" : "Aman";

                          return (
                            <tr
                              key={item.id}
                              className={
                                "border-b last:border-b-0 border-neutral-200 " +
                                (isNotSafe ? "bg-red-200" : "bg-white")
                              }
                            >
                              <td className="px-3 py-2 text-center text-neutral-700">
                                {idx + 1}
                              </td>
                              <td className="px-3 py-2 text-neutral-800">
                                {item.item_name || "(Tanpa nama)"}
                              </td>
                              <td className="px-3 py-2 text-center text-neutral-800">
                                {item.item_category || "-"}
                              </td>
                              <td className="px-3 py-2 text-center text-neutral-800">
                                {item.unit_name || "-"}
                              </td>
                              <td className="px-3 py-2 text-center text-neutral-800">
                                {qty}
                              </td>
                              <td className="px-3 py-2 text-center text-neutral-800">
                                {item.damaged ?? 0}
                              </td>
                              <td className="px-3 py-2 text-center text-neutral-800">
                                {limit}
                              </td>
                              <td className="px-3 py-2 text-center text-neutral-800">
                                {statusLabel}
                              </td>
                              <td className="px-3 py-2 text-neutral-800">
                                {item.description || "-"}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          });
        })()}
      </div>
    </div>
  );
}

