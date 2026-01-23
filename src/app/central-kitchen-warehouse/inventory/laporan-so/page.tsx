"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import ModalBase from "../../components/ModalBase";

type ItemOption = {
  warehouse_item_id: string;
  nama: string;
  satuan: string;
  sku?: string | null;
};

type Row = {
  warehouse_item_id: string;
  nama: string;
  satuan: string;
  jumlah: number;
  rusak: number;
};

export default function LaporanSOPage() {
  const [rows, setRows] = useState<Row[]>([]);
  const [note, setNote] = useState("");
  const [period, setPeriod] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);

  // Batasi tanggal stock opname: hanya hari ini dan hari-hari sebelumnya yang boleh dipilih
  const todayStr = useMemo(() => {
    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, "0");
    const day = String(today.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }, []);

  const [allItems, setAllItems] = useState<ItemOption[]>([]);
  const [isLoadingItems, setIsLoadingItems] = useState(false);
  const [isAturBarangOpen, setIsAturBarangOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const draftHydratedRef = useRef(false);
  const hasSkippedFirstSaveRef = useRef(false);

  // Load daftar item gudang
  useEffect(() => {
    const loadItems = async () => {
      try {
        setIsLoadingItems(true);
        const res = await fetch("/api/warehouse/warehouse-item");
        const json = await res.json();
        if (res.ok && json?.success && Array.isArray(json.data)) {
          const mapped: ItemOption[] = json.data.map((it: any) => ({
            warehouse_item_id: it.warehouse_item_id,
            nama: it.item_name,
            satuan: it.unit_name || "",
            sku: it.sku || null,
          }));
          setAllItems(mapped);
        } else {
          setAllItems([]);
        }
      } catch {
        setAllItems([]);
      } finally {
        setIsLoadingItems(false);
        draftHydratedRef.current = true;
      }
    };

    loadItems();
  }, []);

  // Load draft stock opname dari localStorage saat pertama kali mount
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const raw = window.localStorage.getItem("ckw-laporan-so-draft");
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object") return;

      if (typeof parsed.period === "string") {
        setPeriod(parsed.period);
      }
      if (typeof parsed.note === "string") {
        setNote(parsed.note);
      }
      if (Array.isArray(parsed.rows)) {
        const restored: Row[] = parsed.rows
          .filter((r: any) => r && r.warehouse_item_id)
          .map((r: any) => ({
            warehouse_item_id: String(r.warehouse_item_id),
            nama: String(r.nama || ""),
            satuan: String(r.satuan || ""),
            jumlah: Number(r.jumlah || 0),
            rusak: Number(r.rusak || 0),
          }));
        setRows(restored);
        // Pastikan barang yang sudah ada di tabel tampil sebagai terpilih di popup Atur Barang
        setSelectedIds(restored.map((r) => r.warehouse_item_id));
      }
    } catch {}
    finally {
      draftHydratedRef.current = true;
    }
  }, []);

  // Simpan draft ke localStorage setiap ada perubahan
  useEffect(() => {
    if (typeof window === "undefined") return;
    // Hindari overwrite draft lama dengan state kosong pada render pertama
    if (!hasSkippedFirstSaveRef.current) {
      hasSkippedFirstSaveRef.current = true;
      return;
    }
    // Jika ingin tetap pakai flag hydrated, bisa aktifkan ini juga
    // if (!draftHydratedRef.current) return;
    try {
      const payload = {
        period,
        note,
        rows,
      };
      window.localStorage.setItem(
        "ckw-laporan-so-draft",
        JSON.stringify(payload)
      );
    } catch {}
  }, [period, note, rows]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return allItems;
    return allItems.filter((it) =>
      it.nama.toLowerCase().includes(q) ||
      (it.sku || "").toLowerCase().includes(q) ||
      it.satuan.toLowerCase().includes(q)
    );
  }, [allItems, searchQuery]);

  const allVisibleSelected =
    filteredItems.length > 0 &&
    filteredItems.every((it) => selectedIds.includes(it.warehouse_item_id));

  const toggleSelectAllVisible = () => {
    if (allVisibleSelected) {
      // hilangkan item visible dari selected
      setSelectedIds((prev) =>
        prev.filter((id) =>
          !filteredItems.some((it) => it.warehouse_item_id === id)
        )
      );

    } else {
      // tambahkan semua visible ke selected
      setSelectedIds((prev) => {
        const set = new Set(prev);
        filteredItems.forEach((it) => set.add(it.warehouse_item_id));
        return Array.from(set);
      });

    }
  };

  const toggleItem = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]

    );
  };

  const handleSaveSelection = () => {
    const selectedItems = allItems.filter((it) =>
      selectedIds.includes(it.warehouse_item_id)
    );
    const newRows: Row[] = selectedItems.map((it) => ({
      warehouse_item_id: it.warehouse_item_id,
      nama: it.nama,
      satuan: it.satuan,
      jumlah: 0,
      rusak: 0,

    }));
    setRows(newRows);
    setIsAturBarangOpen(false);
  };

  return (
    <div className="p-4 md:p-6 lg:p-8 flex flex-col gap-4">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-2 md:gap-4">
        <div className="flex text-xl font-semibold flex-col text-black gap-1">
          Stok Opname
        </div>

        {/* Popup Atur Barang */}
        {isAturBarangOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
            <div className="w-full max-w-lg bg-white rounded-lg shadow-lg p-4 md:p-5">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm md:text-base font-semibold text-gray-800">
                  Atur Barang Stock Opname
                </h2>
                <button
                  type="button"
                  onClick={() => setIsAturBarangOpen(false)}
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
                    checked={allVisibleSelected}
                    onChange={toggleSelectAllVisible}
                  />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cari nama barang atau SKU..."
                    className="flex-1 h-full border-none outline-none bg-transparent text-xs md:text-sm text-gray-700 placeholder:text-gray-400"
                  />
                </div>
              </div>

              <div className="border rounded-md max-h-64 overflow-auto">
                {isLoadingItems ? (
                  <div className="px-3 py-4 text-center text-xs md:text-sm text-gray-500">
                    Memuat daftar barang...
                  </div>
                ) : filteredItems.length === 0 ? (
                  <div className="px-3 py-4 text-center text-xs md:text-sm text-gray-500">
                    Tidak ada barang yang cocok dengan pencarian.
                  </div>
                ) : (
                  <ul className="divide-y divide-gray-100">
                    {filteredItems.map((item) => {
                      const checked = selectedIds.includes(
                        item.warehouse_item_id
                      );
                      return (
                        <li
                          key={item.warehouse_item_id}
                          className="flex items-center gap-2 px-3 py-2 text-xs md:text-sm text-gray-800 cursor-pointer hover:bg-gray-50"
                          onClick={() => toggleItem(item.warehouse_item_id)}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onClick={(e) => e.stopPropagation()}
                            onChange={() => toggleItem(item.warehouse_item_id)}
                            className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                          />
                          <div className="flex-1 flex flex-col min-w-0">
                            <span className="font-medium truncate">
                              {item.nama}
                            </span>
                            <span className="text-[11px] text-gray-500 truncate">
                              SKU: {item.sku || "-"}
                            </span>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>

              <div className="mt-3 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsAturBarangOpen(false)}
                  className="px-3 py-1.5 rounded-md border text-xs md:text-sm text-gray-700 hover:bg-gray-50"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleSaveSelection}
                  className="px-3 py-1.5 rounded-md bg-blue-600 text-white text-xs md:text-sm font-semibold hover:bg-blue-700"
                >
                  Simpan
                </button>
              </div>
            </div>
          </div>
        )}

        <div className="flex items-center justify-end gap-2 md:gap-3">
          <button
            type="button"
            className="px-3 py-1.5 rounded-md bg-blue-600 text-white text-xs md:text-sm font-semibold hover:bg-blue-700"
            onClick={() => setIsAturBarangOpen(true)}
          >
            Atur Barang
          </button>

          <input
            type="date"
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
            max={todayStr}
            className="h-9 px-2 rounded-md border border-gray-300 bg-white text-xs md:text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          />
        </div>
      </div>

      <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full text-xs md:text-sm text-gray-800">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="px-3 py-2 text-center font-semibold">
                  Nama Barang
                </th>
                <th className="px-3 py-2 text-center font-semibold">Satuan</th>
                <th className="px-3 py-2 text-center font-semibold">Rusak</th>
                <th className="px-3 py-2 text-center font-semibold">Jumlah</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td
                    colSpan={4}
                    className="px-3 py-6 text-center text-xs md:text-sm text-gray-500"
                  >
                    Belum ada data stock opname untuk ditampilkan.
                  </td>
                </tr>
              ) : (
                rows.map((row, idx) => (
                  <tr
                    key={row.warehouse_item_id}
                    className={idx % 2 === 0 ? "bg-white" : "bg-gray-50"}
                  >
                    <td className="px-3 py-2 border-t border-gray-100 text-center">
                      {row.nama}
                    </td>
                    <td className="px-3 py-2 border-t border-gray-100 text-center">
                      {row.satuan}
                    </td>
                    <td className="px-3 py-2 border-t border-gray-100 text-center">
                      <input
                        type="number"
                        min={0}
                        className="w-20 md:w-24 lg:w-28 text-center border border-gray-300 rounded-md px-2 py-1 text-xs md:text-sm focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500"
                        value={row.rusak === 0 ? "" : row.rusak}
                        onChange={(e) => {
                          const raw = e.target.value;
                          const value = raw === "" ? 0 : Number(raw);
                          setRows((prev) =>
                            prev.map((r) =>
                              r.warehouse_item_id === row.warehouse_item_id
                                ? { ...r, rusak: isNaN(value) ? 0 : value }
                                : r
                            )
                          );
                        }}
                      />
                    </td>
                    <td className="px-3 py-2 border-t border-gray-100 text-center">
                      <input
                        type="number"
                        min={0}
                        className="w-24 md:w-28 lg:w-32 text-center border border-gray-300 rounded-md px-2 py-1 text-xs md:text-sm focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500"
                        value={row.jumlah === 0 ? "" : row.jumlah}
                        onChange={(e) => {
                          const raw = e.target.value;
                          const value = raw === "" ? 0 : Number(raw);
                          setRows((prev) =>
                            prev.map((r) =>
                              r.warehouse_item_id === row.warehouse_item_id
                                ? { ...r, jumlah: isNaN(value) ? 0 : value }
                                : r
                            )
                          );
                        }}
                      />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="p-4 border-t border-gray-100 bg-gray-50/50">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="flex-1">
              <label className="block text-xs md:text-sm font-semibold text-gray-700 mb-1.5 ml-1">
                Catatan
              </label>
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="w-full max-w-md rounded-xl border resize-none border-gray-200 bg-white px-4 py-2.5 text-xs md:text-sm text-gray-700 shadow-sm transition-all focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 placeholder:text-gray-400"
                placeholder=""
              />
            </div>
            <div className="flex items-end justify-end gap-3 mt-2 md:mt-0">
              <button
                type="button"
                disabled={isSaving}
                onClick={() => {
                  setPeriod("");
                  setNote("");
                  setRows([]);
                  setSelectedIds([]);
                }}
                className="px-5 py-2.5 rounded-xl border border-gray-300 bg-white text-xs md:text-sm font-bold text-gray-600 shadow-sm hover:bg-gray-50 hover:border-gray-400 transition-all active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Reset
              </button>
              <button
                type="button"
                disabled={isSaving}
                onClick={async () => {
                  if (!period) { 
                    alert("Tanggal stock opname wajib diisi."); 
                    return; 
                  }
                  if (rows.length === 0) { 
                    alert("Pilih minimal 1 barang."); 
                    return; 
                  }
                  
                  const itemsPayload = rows
                    .filter((r) => r.jumlah && r.jumlah > 0)
                    .map((r) => ({
                      warehouse_item_id: r.warehouse_item_id,
                      qty: r.jumlah,
                      damaged: r.rusak || 0,
                    }));

                  if (itemsPayload.length === 0) { 
                    alert("Isi jumlah (qty) minimal 1 barang."); 
                    return; 
                  }

                  try {
                    setIsSaving(true);
                    const res = await fetch("/api/warehouse/so-warehouse", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ period, note: note || null, items: itemsPayload }),
                    });
                    const json = await res.json();
                    if (!res.ok || !json?.success) {
                      alert(json?.error || "Gagal menyimpan.");
                      return;
                    }
                    setRows([]);
                    setNote("");
                    setPeriod("");
                    setSelectedIds([]);
                    setShowSuccessModal(true);
                  } catch (err) {
                    alert("Terjadi kesalahan sistem.");
                  } finally {
                    setIsSaving(false);
                  }
                }}
                className="px-6 py-2.5 rounded-xl bg-emerald-600 text-white text-xs md:text-sm font-bold shadow-lg shadow-emerald-200 hover:bg-emerald-700 transition-all active:scale-95 disabled:bg-emerald-400 disabled:shadow-none disabled:cursor-not-allowed"
              >
                {isSaving ? (
                  <span className="flex items-center gap-2">
                    <svg className="animate-spin h-4 w-4 text-white" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                    </svg>
                    Menyimpan...
                  </span>
                ) : (
                  "Simpan Stock Opname"
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
      <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-3">
        <div className="w-full md:w-1/2">
        </div>
        <div className="w-full md:w-auto flex items-end justify-start md:justify-end mt-2 md:mt-0">
        </div>
      </div>
      {/* Success Modal */}
      <ModalBase
        show={showSuccessModal}
        zIndex={80}
        onBackdropClick={() => setShowSuccessModal(false)}
      >
        <div className="bg-white rounded-xl w-full p-6 shadow-2xl">
          <div className="flex justify-center mb-4">
            <div className="w-16 h-16 bg-emerald-100 rounded-full flex items-center justify-center">
              <svg
                className="w-8 h-8 text-emerald-600"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M5 13l4 4L19 7"
                />
              </svg>
            </div>
          </div>

          <div className="text-center mb-5">
            <h2 className="text-lg font-semibold text-gray-900 mb-1">
              Stok Opname berhasil
            </h2>
          </div>

          <div className="flex justify-center">
            <button
              type="button"
              onClick={() => setShowSuccessModal(false)}
              className="px-4 py-2.5 rounded-lg bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-1"
            >
              Tutup
            </button>
          </div>
        </div>
      </ModalBase>
    </div>
  );
}