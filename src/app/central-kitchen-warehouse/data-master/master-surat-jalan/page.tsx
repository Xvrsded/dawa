"use client";

import { useEffect, useMemo, useRef, useState } from "react";

type OutletRow = {
  id: string;
  name: string;
  code?: string | null;
  domicile?: string | null;
  headerBackgroundColor?: string;
  headerTextColor?: string;
};

// Sementara: data outlet dummy, nanti bisa diganti fetch dari API
const DUMMY_OUTLETS: OutletRow[] = [
  {
    id: "1",
    name: "Outlet A",
    code: "OUT-A",
    domicile: "Jakarta",
    headerBackgroundColor: "#ffffff",
    headerTextColor: "#000000",
  },
  {
    id: "2",
    name: "Outlet B",
    code: "OUT-B",
    domicile: "Bandung",
    headerBackgroundColor: "#ffffff",
    headerTextColor: "#000000",
  },
  {
    id: "3",
    name: "Outlet C",
    code: "OUT-C",
    domicile: "Surabaya",
    headerBackgroundColor: "#ffffff",
    headerTextColor: "#000000",
  },
];

export default function MasterSuratJalanPage() {
  const [rows, setRows] = useState<OutletRow[]>(DUMMY_OUTLETS);

  const [saving, setSaving] = useState(false);
  // Filter outlet: multi select, sama pola dengan halaman forecasting
  const [selectedOutletIds, setSelectedOutletIds] = useState<string[]>([]);
  const [showOutletFilter, setShowOutletFilter] = useState(false);
  const [outletSearch, setOutletSearch] = useState("");
  const outletFilterRef = useRef<HTMLDivElement | null>(null);

  const handleChangeColor = (
    id: string,
    field: "headerBackgroundColor" | "headerTextColor",
    value: string
  ) => {
    setRows((prev) =>
      prev.map((r) =>
        r.id === id
          ? {
              ...r,
              [field]: value,
            }
          : r
      )
    );
  };

  const filteredRows = useMemo(() => {
    if (!selectedOutletIds.length) return rows;
    return rows.filter((r) => selectedOutletIds.includes(r.id));
  }, [rows, selectedOutletIds]);

  const handleSave = () => {
    // Nanti dihubungkan ke API / localStorage
    setSaving(true);
    setTimeout(() => {
      setSaving(false);
      alert("UI hanya simulasi: data background belum disimpan ke server.");
    }, 600);
  };

  // Tutup popover filter outlet jika klik di luar
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (!showOutletFilter) return;
      if (
        outletFilterRef.current &&
        outletFilterRef.current.contains(e.target as Node)
      ) {
        return;
      }
      setShowOutletFilter(false);
    };

    document.addEventListener("click", handleClickOutside);
    return () => document.removeEventListener("click", handleClickOutside);
  }, [showOutletFilter]);

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      {/* Header + Filter (samakan pola layout dengan forecasting: kiri judul, kanan filter) */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-3">
        <h1 className="text-base sm:text-lg font-semibold text-gray-800">
          Master Surat Jalan
        </h1>
        {/* Filter Outlet: tombol + popover seperti forecasting */}
        <div className="flex items-center gap-2 text-[11px] sm:text-xs md:text-sm text-gray-700">
          <div className="relative" ref={outletFilterRef}>
            <button
              type="button"
              onClick={() => setShowOutletFilter((prev) => !prev)}
              className="inline-flex items-center justify-center px-3 sm:px-4 py-1.5 rounded-md border border-gray-300 text-[11px] sm:text-xs font-semibold text-gray-700 bg-stone-50 hover:bg-stone-100 whitespace-nowrap"
            >
              Filter Outlet
              {selectedOutletIds.length > 0 && (
                <span className="ml-2 inline-flex items-center justify-center px-1.5 rounded-full bg-emerald-100 text-emerald-700 text-[10px]">
                  {selectedOutletIds.length}
                </span>
              )}
            </button>

            {showOutletFilter && (
              <div className="absolute right-0 mt-2 w-64 sm:w-72 bg-white border border-gray-200 rounded-lg shadow-xl z-40 p-3 space-y-2">
                <div className="text-xs font-semibold text-gray-800 mb-1">
                  Pilih Outlet
                </div>
                <div className="relative">
                  {/* Checkbox pilih semua di dalam search bar */}
                  <input
                    type="checkbox"
                    className="h-3.5 w-3.5 rounded border-gray-300 text-emerald-500 focus:ring-emerald-500 absolute left-2 top-1/2 -translate-y-1/2"
                    checked={
                      rows.length > 0 &&
                      rows.every((r) => selectedOutletIds.includes(r.id))
                    }
                    onChange={(e) => {
                      if (e.target.checked) {
                        setSelectedOutletIds(rows.map((r) => r.id));
                      } else {
                        setSelectedOutletIds([]);
                      }
                    }}
                  />
                  <input
                    type="text"
                    value={outletSearch}
                    onChange={(e) => setOutletSearch(e.target.value)}
                    className="w-full pl-8 pr-3 py-1.5 border rounded-md text-xs sm:text-sm text-gray-800"
                    placeholder="Cari outlet..."
                  />
                </div>

                <div className="border rounded-md max-h-64 overflow-auto mt-2">
                  {(() => {
                    const q = outletSearch.trim().toLowerCase();
                    const filtered = q
                      ? rows.filter((r) =>
                          (r.name || "").toLowerCase().includes(q)
                        )
                      : rows;

                    if (filtered.length === 0) {
                      return (
                        <div className="px-3 py-3 text-[11px] text-gray-500 text-center">
                          Tidak ada outlet yang cocok dengan filter.
                        </div>
                      );
                    }

                    return (
                      <ul className="divide-y divide-gray-100">
                        {filtered.map((row) => {
                          const checked = selectedOutletIds.includes(row.id);
                          return (
                            <li
                              key={row.id}
                              className="px-3 py-2 text-[11px] sm:text-xs flex items-center justify-between gap-2 cursor-pointer hover:bg-gray-50"
                              onClick={() => {
                                setSelectedOutletIds((prev) =>
                                  prev.includes(row.id)
                                    ? prev.filter((v) => v !== row.id)
                                    : [...prev, row.id]
                                );
                              }}
                            >
                              <div className="flex items-center gap-2">
                                <input
                                  type="checkbox"
                                  className="h-3.5 w-3.5 rounded border-gray-300 text-emerald-500 focus:ring-emerald-500"
                                  checked={checked}
                                  onChange={() => {
                                    setSelectedOutletIds((prev) =>
                                      prev.includes(row.id)
                                        ? prev.filter((v) => v !== row.id)
                                        : [...prev, row.id]
                                    );
                                  }}
                                />
                                <span className="text-gray-800">{row.name}</span>
                              </div>
                            </li>
                          );
                        })}
                      </ul>
                    );
                  })()}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Card */}
      <div className="max-w-full mx-auto bg-white rounded-lg shadow border border-gray-200">
        <div className="p-3 sm:p-4 flex flex-col gap-4">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200 text-xs sm:text-sm">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-3 py-3 text-left font-semibold text-gray-700 uppercase tracking-wider w-12">
                    No
                  </th>
                  <th className="px-3 py-3 text-left font-semibold text-gray-700 uppercase tracking-wider">
                    Outlet
                  </th>
                  <th className="px-3 py-3 text-left font-semibold text-gray-700 uppercase tracking-wider">
                    Domisili
                  </th>
                  <th className="px-3 py-3 text-left font-semibold text-gray-700 uppercase tracking-wider">
                    Background Color
                  </th>
                  <th className="px-3 py-3 text-left font-semibold text-gray-700 uppercase tracking-wider">
                    Text Color
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filteredRows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-3 py-6 text-center text-gray-500 text-sm"
                    >
                      Tidak ada outlet yang cocok dengan filter.
                    </td>
                  </tr>
                ) : (
                  filteredRows.map((row, index) => (
                    <tr key={row.id} className="hover:bg-gray-50">
                      <td className="px-3 py-2 align-top text-gray-700 whitespace-nowrap">
                        {index + 1}
                      </td>
                      <td className="px-3 py-2 align-top text-black whitespace-nowrap">
                        {row.name}
                      </td>
                      <td className="px-3 py-2 align-top text-black whitespace-nowrap">
                        {row.domicile || "-"}
                      </td>
                      <td className="px-3 py-2 align-top text-black min-w-[180px]">
                        <div className="flex items-center gap-3">
                          <input
                            type="color"
                            className="h-7 w-10 rounded cursor-pointer border border-gray-300 bg-white"
                            value={row.headerBackgroundColor || "#ffffff"}
                            onChange={(e) =>
                              handleChangeColor(
                                row.id,
                                "headerBackgroundColor",
                                e.target.value
                              )
                            }
                          />
                          <span className="text-[11px] sm:text-xs text-gray-600">
                            {row.headerBackgroundColor || "#ffffff"}
                          </span>
                        </div>
                      </td>
                      <td className="px-3 py-2 align-top text-black min-w-[180px]">
                        <div className="flex items-center gap-3">
                          <input
                            type="color"
                            className="h-7 w-10 rounded cursor-pointer border border-gray-300 bg-white"
                            value={row.headerTextColor || "#000000"}
                            onChange={(e) =>
                              handleChangeColor(
                                row.id,
                                "headerTextColor",
                                e.target.value
                              )
                            }
                          />
                          <span className="text-[11px] sm:text-xs text-gray-600">
                            {row.headerTextColor || "#000000"}
                          </span>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className={`inline-flex items-center px-3 py-1.5 rounded-md text-xs sm:text-sm font-semibold shadow-sm ${
                saving
                  ? "bg-gray-300 text-gray-600 cursor-not-allowed"
                  : "bg-blue-600 hover:bg-blue-700 text-white cursor-pointer"
              }`}
            >
              {saving ? "Menyimpan..." : "Simpan"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}