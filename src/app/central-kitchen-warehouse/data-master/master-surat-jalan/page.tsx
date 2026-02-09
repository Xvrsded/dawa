"use client";

import { useEffect, useMemo, useRef, useState } from "react";

type DomisiliOption = {
  type: "Kota" | "Kabupaten";
  name: string;
};

type OutletRow = {
  id: string;
  name: string;
  code?: string | null;
  headerBackgroundColor?: string;
  headerTextColor?: string;
  domisiliText?: string;
  domisiliType?: string;
  domisiliName?: string;
};

export default function MasterSuratJalanPage() {
  const [rows, setRows] = useState<OutletRow[]>([]);
  const [domisiliOptions, setDomisiliOptions] = useState<DomisiliOption[]>([]);
  const [domisiliEditOutletId, setDomisiliEditOutletId] = useState<string | null>(
    null
  );
  const [domisiliSearch, setDomisiliSearch] = useState("");
  const [domisiliSelected, setDomisiliSelected] = useState<DomisiliOption | null>(
    null
  );
  const [pendingDomisiliOutletId, setPendingDomisiliOutletId] = useState<
    string | null
  >(null);
  const [pendingDomisiliValue, setPendingDomisiliValue] = useState<
    DomisiliOption | null
  >(null);
  const [showConfirmDomisiliFirst, setShowConfirmDomisiliFirst] =
    useState(false);
  const [showConfirmDomisiliFinal, setShowConfirmDomisiliFinal] =
    useState(false);
  const [savingDomisili, setSavingDomisili] = useState(false);

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showConfirmSave, setShowConfirmSave] = useState(false);
  const [showSuccessSave, setShowSuccessSave] = useState(false);

  // Filter outlet: multi select, sama pola dengan halaman forecasting
  const [selectedOutletIds, setSelectedOutletIds] = useState<string[]>([]);
  const [showOutletFilter, setShowOutletFilter] = useState(false);
  const [outletSearch, setOutletSearch] = useState("");
  const [topSearch, setTopSearch] = useState("");
  const outletFilterRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let cancelled = false;

    const fetchData = async () => {
      try {
        setLoading(true);
        const res = await fetch("/api/warehouse/surat-jalan", {
          method: "GET",
        });

        if (!res.ok) {
          console.error("Gagal fetch data surat jalan:", await res.text());
          return;
        }

        const json = await res.json().catch(() => null);
        if (!json || !json.success || !Array.isArray(json.data)) {
          console.error("Respons tidak valid untuk data surat jalan", json);
          return;
        }

        if (cancelled) return;

        const mapped: OutletRow[] = json.data.map((r: any) => {
          const domName = (r.domisili_name as string | null) ?? null;
          const domType = (r.domisili_type as string | null) ?? null;
          const hasDom = domName && domType;
          return {
            id: r.id,
            name: r.name,
            code: r.code ?? null,
            headerBackgroundColor: r.header_background_color || "#FFFFFF",
            headerTextColor: r.header_text_color || "#000000",
            domisiliName: domName || undefined,
            domisiliType: domType || undefined,
            domisiliText: hasDom ? `${domType} ${domName}` : undefined,
          };
        });

        setRows(mapped);
      } catch (err) {
        console.error("Error fetch data surat jalan:", err);
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    fetchData();

    return () => {
      cancelled = true;
    };
  }, []);

  // Load master domisili list via API (membaca src/app/data/domisili.json di server)
  useEffect(() => {
    const loadDomisili = async () => {
      try {
        const res = await fetch("/api/warehouse/domisili");
        if (!res.ok) {
          console.error("Gagal fetch daftar domisili:", await res.text());
          return;
        }
        const json = await res.json().catch(() => null);
        if (!json || !json.success || !Array.isArray(json.data)) {
          console.error("Respons tidak valid untuk daftar domisili", json);
          return;
        }
        setDomisiliOptions(json.data as DomisiliOption[]);
      } catch (err) {
        console.error("Gagal memuat data domisili:", err);
      }
    };
    loadDomisili();
  }, []);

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
    let base = rows;
    if (selectedOutletIds.length) {
      base = base.filter((r) => selectedOutletIds.includes(r.id));
    }

    const q = topSearch.trim().toLowerCase();
    if (!q) return base;

    return base.filter((r) => {
      const name = (r.name || "").toLowerCase();
      const dom = ((r as any).domisiliText || "").toLowerCase();
      return name.includes(q) || dom.includes(q);
    });
  }, [rows, selectedOutletIds, topSearch]);

  const resetDomisiliEditState = () => {
    setDomisiliEditOutletId(null);
    setDomisiliSearch("");
    setDomisiliSelected(null);
    setPendingDomisiliOutletId(null);
    setPendingDomisiliValue(null);
    setShowConfirmDomisiliFirst(false);
    setShowConfirmDomisiliFinal(false);
    setSavingDomisili(false);
  };

  const handleOpenDomisiliEdit = (outletId: string) => {
    if (savingDomisili) return;
    const currentRow = rows.find((r) => r.id === outletId) as any;
    if (currentRow && currentRow.domisiliText) {
      return;
    }
    setDomisiliEditOutletId(outletId);
    setDomisiliSearch("");
    setDomisiliSelected(null);
  };

  const filteredDomisiliOptions = useMemo(() => {
    const q = domisiliSearch.trim().toLowerCase();
    if (!q) return domisiliOptions;
    return domisiliOptions.filter((opt) => {
      const label = `${opt.type} ${opt.name}`.toLowerCase();
      return label.includes(q);
    });
  }, [domisiliOptions, domisiliSearch]);

  const handleClickSimpanDomisili = (outletId: string) => {
    if (!domisiliSelected) return;
    setPendingDomisiliOutletId(outletId);
    setPendingDomisiliValue(domisiliSelected);
    setShowConfirmDomisiliFirst(true);
  };

  const applyDomisiliToRowState = () => {
    if (!pendingDomisiliOutletId || !pendingDomisiliValue) return;
    const label = `${pendingDomisiliValue.type} ${pendingDomisiliValue.name}`;
    setRows((prev) =>
      prev.map((r: any) =>
        r.id === pendingDomisiliOutletId
          ? {
              ...r,
              domisiliText: label,
              domisiliType: pendingDomisiliValue.type,
              domisiliName: pendingDomisiliValue.name,
            }
          : r
      )
    );
  };

  const handleConfirmFinalDomisili = async () => {
    if (!pendingDomisiliOutletId || !pendingDomisiliValue) return;
    try {
      setSavingDomisili(true);
      const res = await fetch("/api/warehouse/domisili", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          outletId: pendingDomisiliOutletId,
          domisiliName: pendingDomisiliValue.name,
          domisiliType: pendingDomisiliValue.type,
        }),
      });

      if (!res.ok) {
        const txt = await res.text().catch(() => "");
        console.error("Gagal menyimpan domisili:", txt);
        alert("Gagal menyimpan domisili outlet.");
        resetDomisiliEditState();
        return;
      }

      const json = await res.json().catch(() => null);
      if (!json || !json.success) {
        console.error("Respons gagal simpan domisili:", json);
        alert("Gagal menyimpan domisili outlet.");
        resetDomisiliEditState();
        return;
      }

      applyDomisiliToRowState();
      resetDomisiliEditState();
    } catch (err) {
      console.error("Error simpan domisili:", err);
      alert("Terjadi kesalahan saat menyimpan domisili outlet.");
      resetDomisiliEditState();
    }
  };

  const handleSave = async () => {
    if (!rows.length) return;

    try {
      setSaving(true);

      const payload = {
        settings: rows.map((r) => ({
          outletId: r.id,
          headerBackgroundColor: r.headerBackgroundColor || "#FFFFFF",
          headerTextColor: r.headerTextColor || "#000000",
        })),
      };

      const res = await fetch("/api/warehouse/surat-jalan", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        console.error("Gagal menyimpan pengaturan surat jalan:", await res.text());
        alert("Gagal menyimpan pengaturan Surat Jalan.");
        return;
      }

      const json = await res.json().catch(() => null);
      if (!json || !json.success) {
        console.error("Respons gagal saat menyimpan pengaturan surat jalan", json);
        alert("Gagal menyimpan pengaturan Surat Jalan.");
        return;
      }

      setShowSuccessSave(true);
    } catch (err) {
      console.error("Error menyimpan pengaturan surat jalan:", err);
      alert("Terjadi kesalahan saat menyimpan pengaturan Surat Jalan.");
    } finally {
      setSaving(false);
    }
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
        <h1 className="text-base sm:text-lg font-semibold text-gray-800 truncate">
          Master Surat Jalan
        </h1>
        {/* Filter Outlet + Search */}
        <div className="flex items-center gap-2 text-[11px] sm:text-xs md:text-sm text-gray-700">
          <div className="hidden sm:block">
            <input
              type="text"
              value={topSearch}
              onChange={(e) => setTopSearch(e.target.value)}
              placeholder="Cari outlet / domisili..."
              className="w-48 md:w-64 px-2 py-1.5 border border-gray-300 rounded-md text-[11px] sm:text-xs text-gray-800 focus:outline-none focus:ring-1 focus:ring-emerald-500"
            />
          </div>
          <div className="relative [@media(max-width:440px)]:hidden" ref={outletFilterRef}>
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
              <div className="absolute right-0 mt-3 w-72 sm:w-80 bg-white border border-gray-100 rounded-2xl shadow-2xl z-50 p-4 animate-in fade-in zoom-in duration-200">
                {/* Header Section */}
                <div className="flex items-center justify-between mb-3 px-1">
                  <h3 className="text-sm font-bold text-gray-900">Pilih Outlet</h3>
                  <span className="text-[10px] font-medium px-2 py-0.5 bg-emerald-50 text-emerald-600 rounded-full">
                    {selectedOutletIds.length} Terpilih
                  </span>
                </div>

                {/* Search & Select All Group */}
                <div className="relative group">
                  <div className="absolute left-3 top-1/2 -translate-y-1/2 flex items-center gap-2">
                    <input
                      type="checkbox"
                      className="h-4 w-4 rounded border-gray-300 text-emerald-500 focus:ring-emerald-500 transition-all cursor-pointer"
                      checked={rows.length > 0 && rows.every((r) => selectedOutletIds.includes(r.id))}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setSelectedOutletIds(rows.map((r) => r.id));
                        } else {
                          setSelectedOutletIds([]);
                        }
                      }}
                    />
                    <div className="h-4 w-[1px] bg-gray-200 ml-1"></div>
                  </div>
                  <input
                    type="text"
                    value={outletSearch}
                    onChange={(e) => setOutletSearch(e.target.value)}
                    className="w-full pl-12 pr-4 py-2 bg-gray-50 border-none rounded-xl text-sm text-gray-800 placeholder:text-gray-400 focus:ring-2 focus:ring-emerald-500/20 transition-all"
                    placeholder="Cari outlet..."
                  />
                </div>

                {/* List Section */}
                <div className="mt-3 max-h-60 overflow-y-auto custom-scrollbar pr-1">
                  {(() => {
                    const q = outletSearch.trim().toLowerCase();
                    const filtered = q
                      ? rows.filter((r) => (r.name || "").toLowerCase().includes(q))
                      : rows;

                    if (filtered.length === 0) {
                      return (
                        <div className="flex flex-col items-center justify-center py-8">
                          <div className="bg-gray-50 p-2 rounded-full mb-2">
                            <svg className="w-6 h-6 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="捲21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                            </svg>
                          </div>
                          <p className="text-xs text-gray-500">Outlet tidak ditemukan</p>
                        </div>
                      );
                    }

                    return (
                      <div className="space-y-1 bg-neutral-100 rounded-xl">
                        {filtered.map((row) => {
                          const isChecked = selectedOutletIds.includes(row.id);
                          return (
                            <label
                              key={row.id}
                              className={`flex items-center gap-3 px-3 py-2.5 rounded-xl cursor-pointer transition-all duration-200 ${
                                isChecked 
                                  ? "bg-emerald-50/50" 
                                  : "hover:bg-gray-50"
                              }`}
                            >
                              <input
                                type="checkbox"
                                className="h-4 w-4 rounded border-gray-300 text-emerald-600 focus:ring-emerald-500 transition-all"
                                checked={isChecked}
                                onChange={() => {
                                  setSelectedOutletIds((prev) =>
                                    prev.includes(row.id)
                                      ? prev.filter((v) => v !== row.id)
                                      : [...prev, row.id]
                                  );
                                }}
                              />
                              <span className={`text-sm transition-colors ${isChecked ? "text-emerald-700 font-medium" : "text-gray-700"}`}>
                                {row.name}
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    );
                  })()}
                </div>

                {/* Footer Action (Optional) */}
                {selectedOutletIds.length > 0 && (
                    <div className="mt-3 pt-3 border-t border-gray-50 flex justify-end">
                        <button 
                            onClick={() => setSelectedOutletIds([])}
                            className="text-[11px] font-semibold text-gray-400 hover:text-red-500 transition-colors"
                        >
                            Reset Pilihan
                        </button>
                    </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Card */}
      <div className="max-w-full mx-auto bg-white rounded-lg shadow border border-gray-200">
        <div className="p-3 sm:p-4 flex flex-col gap-4">
          <div className="relative overflow-x-auto 3xl:overflow-x-visible">
            <table className="min-w-[1100px] w-full divide-y divide-gray-200 text-xs sm:text-sm">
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
                {loading ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-3 py-6 text-center text-gray-500 text-sm"
                    >
                      Memuat data outlet...
                    </td>
                  </tr>
                ) : filteredRows.length === 0 ? (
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
                      <td className="px-3 py-2 align-top text-black min-w-[220px]">
                        {(() => {
                          const anyRow: any = row as any;
                          const label = anyRow.domisiliText;
                          if (label) {
                            return (
                              <span className="inline-flex items-center px-2 py-1 rounded-full bg-emerald-50 text-emerald-700 text-[11px] sm:text-xs border border-emerald-200">
                                {label}
                              </span>
                            );
                          }

                          const isEditing = domisiliEditOutletId === row.id;
                          if (!isEditing) {
                            return (
                              <button
                                type="button"
                                onClick={() => handleOpenDomisiliEdit(row.id)}
                                className="inline-flex items-center px-2.5 py-1 rounded-full border border-amber-300 bg-amber-50 text-amber-700 text-[11px] sm:text-xs font-semibold hover:bg-amber-100"
                              >
                                Belum Ditentukan
                              </button>
                            );
                          }

                          return (
                            <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                              <div className="flex-1 min-w-[140px] relative">
                                <input
                                  type="text"
                                  value={domisiliSearch}
                                  onChange={(e) => setDomisiliSearch(e.target.value)}
                                  className="w-full px-2 py-1 border border-gray-300 rounded-md text-[11px] sm:text-xs"
                                  placeholder="Cari kota / kabupaten..."
                                />
                                <div className="absolute left-0 right-0 mt-1 max-h-40 overflow-auto border border-gray-200 rounded-md bg-white z-50 shadow-lg text-[11px] sm:text-xs">
                                  {filteredDomisiliOptions.length === 0 ? (
                                    <div className="px-2 py-2 text-gray-500 text-center">
                                      Tidak ada hasil.
                                    </div>
                                  ) : (
                                    <ul>
                                      {filteredDomisiliOptions.map((opt, idx) => {
                                        const optLabel = `${opt.type} ${opt.name}`;
                                        const selected =
                                          domisiliSelected &&
                                          domisiliSelected.type === opt.type &&
                                          domisiliSelected.name === opt.name;
                                        return (
                                          <li
                                            key={idx}
                                            className={`px-2 py-1 cursor-pointer hover:bg-emerald-50 flex items-center justify-between ${
                                              selected ? "bg-emerald-50" : ""
                                            }`}
                                            onClick={() => setDomisiliSelected(opt)}
                                          >
                                            <span>{optLabel}</span>
                                            {selected && (
                                              <span className="text-emerald-600 text-[10px] font-semibold">
                                                Dipilih
                                              </span>
                                            )}
                                          </li>
                                        );
                                      })}
                                    </ul>
                                  )}
                                </div>
                              </div>
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() =>
                                    domisiliSelected
                                      ? handleClickSimpanDomisili(row.id)
                                      : null
                                  }
                                  disabled={!domisiliSelected || savingDomisili}
                                  className={`px-2.5 py-1 rounded-md text-[11px] sm:text-xs font-semibold text-white ${
                                    domisiliSelected && !savingDomisili
                                      ? "bg-emerald-600 hover:bg-emerald-700"
                                      : "bg-gray-300 text-gray-600 cursor-not-allowed"
                                  }`}
                                >
                                  Simpan
                                </button>
                                <button
                                  type="button"
                                  onClick={resetDomisiliEditState}
                                  className="px-2.5 py-1 rounded-md border border-gray-300 text-[11px] sm:text-xs text-gray-700 bg-white hover:bg-gray-50"
                                >
                                  Batal
                                </button>
                              </div>
                            </div>
                          );
                        })()}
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
              onClick={() => {
                if (!rows.length || saving) return;
                setShowConfirmSave(true);
              }}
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
      {showConfirmDomisiliFirst && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="bg-white rounded-lg shadow-xl max-w-sm w-full mx-4 p-4">
            <div className="text-lg font-semibold text-gray-800 mb-2 text-center">
              Yakin dengan pilihan?
            </div>
            <div className="flex justify-between gap-2 mt-4 text-xs sm:text-sm">
              <button
                type="button"
                className="px-3 py-1.5 rounded-md border border-gray-300 text-gray-700 bg-white hover:bg-gray-50"
                onClick={resetDomisiliEditState}
                disabled={savingDomisili}
              >
                Batal
              </button>
              <button
                type="button"
                className="px-3 py-1.5 rounded-md bg-blue-600 hover:bg-blue-700 text-white font-semibold disabled:bg-blue-300 disabled:cursor-not-allowed"
                onClick={() => {
                  setShowConfirmDomisiliFirst(false);
                  setShowConfirmDomisiliFinal(true);
                }}
                disabled={savingDomisili}
              >
                Iya
              </button>
            </div>
          </div>
        </div>
      )}
      {showConfirmDomisiliFinal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="bg-white rounded-lg shadow-xl max-w-sm w-full mx-4 p-4">
            <div className="text-lg font-semibold text-gray-800 mb-2 text-center">
              Tindakan ini hanya bisa dilakukan sekali, sudah yakin?
            </div>
            <div className="flex justify-between gap-2 mt-4 text-xs sm:text-sm">
              <button
                type="button"
                className="px-3 py-1.5 rounded-md border border-gray-300 text-gray-700 bg-white hover:bg-gray-50"
                onClick={resetDomisiliEditState}
                disabled={savingDomisili}
              >
                Batal
              </button>
              <button
                type="button"
                className="px-3 py-1.5 rounded-md bg-blue-600 hover:bg-blue-700 text-white font-semibold disabled:bg-blue-300 disabled:cursor-not-allowed"
                onClick={handleConfirmFinalDomisili}
                disabled={savingDomisili}
              >
                Iya
              </button>
            </div>
          </div>
        </div>
      )}
      {showConfirmSave && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="bg-white rounded-lg shadow-xl max-w-sm w-full mx-4 p-4">
            <div className="text-sm font-semibold text-gray-800 mb-2 text-center">
              Yakin ingin menyimpan pengaturan Surat Jalan?
            </div>
            <div className="flex justify-end gap-2 mt-4 text-xs sm:text-sm">
              <button
                type="button"
                className="px-3 py-1.5 rounded-md border border-gray-300 text-gray-700 bg-white hover:bg-gray-50"
                onClick={() => setShowConfirmSave(false)}
                disabled={saving}
              >
                Batal
              </button>
              <button
                type="button"
                className="px-3 py-1.5 rounded-md bg-blue-600 hover:bg-blue-700 text-white font-semibold disabled:bg-blue-300 disabled:cursor-not-allowed"
                onClick={async () => {
                  setShowConfirmSave(false);
                  await handleSave();
                }}
                disabled={saving}
              >
                Iya
              </button>
            </div>
          </div>
        </div>
      )}
      {showSuccessSave && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="bg-white rounded-lg shadow-xl max-w-sm w-full mx-4 p-4">
            <div className="text-sm font-semibold text-gray-800 mb-2 text-center">
              Pengaturan Surat Jalan berhasil disimpan.
            </div>
            <div className="flex justify-center mt-4">
              <button
                type="button"
                className="px-4 py-1.5 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-semibold"
                onClick={() => setShowSuccessSave(false)}
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}