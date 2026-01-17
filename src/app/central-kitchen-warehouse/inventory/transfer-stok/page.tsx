"use client";

import React, { useEffect, useState } from "react";

type TransferItem = {
  item_name: string | null;
  qty: number | null;
  item_note: string | null;
};

type TransferRow = {
  id: string;
  transfer_code: string;
  warehouse_from_name: string;
  warehouse_to_name: string;
  status: string;
  transfer_date: string;
  notes?: string | null;
  delivery_note_file?: string | null;
  warehouse_from_id?: string;
  warehouse_to_id?: string;
  user_role?: "from" | "to";
  items: TransferItem[];
};

type WarehouseItemOption = {
  warehouse_item_id: string;
  item_name: string;
  unit_name: string | null;
};

type WarehouseRef = {
  id: string;
  name: string;
};

type FormItemRow = {
  warehouse_item_id: string;
  search: string;
  item_name: string;
  unit_name: string;
  qty: string;
  item_note: string;
  showDropdown: boolean;
};

export default function TransferStokPage() {
  const [transfers, setTransfers] = useState<TransferRow[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedTransfer, setSelectedTransfer] = useState<TransferRow | null>(null);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [showCreateDrawer, setShowCreateDrawer] = useState(false);
  const [warehouses, setWarehouses] = useState<WarehouseRef[]>([]);
  const [warehouseFromName, setWarehouseFromName] = useState<string>("Gudang utama");
  const [warehouseToId, setWarehouseToId] = useState<string>("");
  const [transferNotes, setTransferNotes] = useState<string>("");
  const [saving, setSaving] = useState(false);
  const [errorModal, setErrorModal] = useState<string | null>(null);
  const [itemOptions, setItemOptions] = useState<WarehouseItemOption[]>([]);
  const [itemRows, setItemRows] = useState<FormItemRow[]>([
    {
      warehouse_item_id: "",
      search: "",
      item_name: "",
      unit_name: "",
      qty: "",
      item_note: "",
      showDropdown: false,
    },
  ]);

  const [searchQuery, setSearchQuery] = useState("");

  const formatDateTime = (value?: string | Date | null) => {
    if (!value) return "-";

    const d = value instanceof Date ? value : new Date(value);
    if (isNaN(d.getTime())) return "-";

    const date = d.toLocaleDateString("id-ID", {
      timeZone: "Asia/Jakarta",
      day: "2-digit",
      month: "short",
      year: "numeric",
    });

    const time = d.toLocaleTimeString("id-ID", {
      timeZone: "Asia/Jakarta",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });

    return `${date} ${time}`;
  };


  const fetchTransfers = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await fetch("/api/warehouse/tf-stock", { cache: "no-store" });
      if (!res.ok) {
        throw new Error("Gagal mengambil data transfer stok");
      }
      const json = await res.json();
      if (json?.success && Array.isArray(json.data)) {
        setTransfers(json.data as TransferRow[]);
      } else {
        setTransfers([]);
      }
    } catch (err: any) {
      console.error("Error fetching transfer stok:", err);
      setError(err?.message || "Gagal memuat data transfer stok");
      setTransfers([]);
    } finally {
      setLoading(false);
    }
  };

  const filteredTransfers = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return transfers;

    return transfers.filter((t) => {
      const code = (t.transfer_code || "").toLowerCase();
      const from = (t.warehouse_from_name || "").toLowerCase();
      const to = (t.warehouse_to_name || "").toLowerCase();
      const note = (t.notes || "").toLowerCase();

      return (
        code.includes(q) ||
        from.includes(q) ||
        to.includes(q) ||
        note.includes(q)
      );
    });
  }, [transfers, searchQuery]);

  useEffect(() => {
    fetchTransfers();
  }, []);

  useEffect(() => {
    const loadRefs = async () => {
      try {
        const [whRes, itemRes, profileRes] = await Promise.all([
          fetch("/api/warehouse"),
          fetch("/api/warehouse/warehouse-item"),
          fetch("/api/warehouse/profile"),
        ]);

        if (whRes.ok) {
          const whJson = await whRes.json().catch(() => null);
          const whData: any[] = Array.isArray(whJson)
            ? whJson
            : Array.isArray(whJson?.data)
            ? whJson.data
            : [];
          setWarehouses(
            whData.map((w) => ({ id: String(w.id), name: w.name || "(Tanpa nama)" }))
          );
        }

        if (itemRes.ok) {
          const itemJson = await itemRes.json().catch(() => null);
          const itemData: any[] = Array.isArray(itemJson?.data)
            ? itemJson.data
            : [];
          setItemOptions(
            itemData.map((it) => ({
              warehouse_item_id: String(it.warehouse_item_id || it.id),
              item_name: it.item_name || it.name || "(Tanpa nama)",
              unit_name: it.unit_name || it.unit || null,
            }))
          );
        }

        if (profileRes.ok) {
          const profileJson = await profileRes.json().catch(() => null);
          if (profileJson?.success && profileJson?.data?.warehouse_name) {
            setWarehouseFromName(profileJson.data.warehouse_name as string);
          }
        }
      } catch (err) {
        console.error("[transfer-stok] Gagal memuat referensi gudang / barang:", err);
      }
    };

    loadRefs();
  }, []);

  const openDetail = (row: TransferRow) => {
    setSelectedTransfer(row);
    setShowDetailModal(true);
  };

  const closeDetail = () => {
    setShowDetailModal(false);
    setSelectedTransfer(null);
  };

  const resetForm = () => {
    setWarehouseToId("");
    setTransferNotes("");
    setItemRows([
      {
        warehouse_item_id: "",
        search: "",
        item_name: "",
        unit_name: "",
        qty: "",
        item_note: "",
        showDropdown: false,
      },
    ]);
  };

  const handleOpenCreate = () => {
    resetForm();
    setShowCreateDrawer(true);
  };

  const handleCloseCreate = () => {
    setShowCreateDrawer(false);
  };

  const updateItemRow = (index: number, patch: Partial<FormItemRow>) => {
    setItemRows((prev) =>
      prev.map((row, idx) => (idx === index ? { ...row, ...patch } : row))
    );
  };

  const addItemRow = () => {
    setItemRows((prev) => [
      ...prev,
      {
        warehouse_item_id: "",
        search: "",
        item_name: "",
        unit_name: "",
        qty: "",
        item_note: "",
        showDropdown: false,
      },
    ]);
  };

  const removeItemRow = (index: number) => {
    setItemRows((prev) => (prev.length <= 1 ? prev : prev.filter((_, i) => i !== index)));
  };

  const handleSaveTransfer = async () => {
    try {
      setSaving(true);

      const payloadItems = itemRows
        .map((row) => ({
          warehouse_item_id: row.warehouse_item_id,
          qty: Number(row.qty || 0),
          notes: row.item_note || null,
        }))
        .filter((it) => it.warehouse_item_id && it.qty > 0);

      const res = await fetch("/api/warehouse/tf-stock", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          warehouse_to_id: warehouseToId || undefined,
          notes: transferNotes || null,
          items: payloadItems,
        }),
      });

      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        setErrorModal(json?.message || "");
        return;
      }

      await fetchTransfers();
      handleCloseCreate();
    } catch (err) {
      console.error("[transfer-stok] Error saat menyimpan transfer:", err);
      setErrorModal("Terjadi kesalahan saat menyimpan transfer stok");
    } finally {
      setSaving(false);
    }
  };

  const handleChangeStatus = async (transfer: TransferRow, newStatus: string) => {
    if (!newStatus || newStatus === transfer.status) return;

    try {
      const res = await fetch("/api/warehouse/tf-stock", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: transfer.id, next_status: newStatus }),
      });

      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        console.error("[transfer-stok] Gagal mengubah status transfer:", json?.message);
        return;
      }

      await fetchTransfers();
    } catch (err) {
      console.error("[transfer-stok] Gagal mengubah status transfer:", err);
    }
  };

  return (
    <div className="min-h-screen bg-gray-100 flex flex-col gap-4 p-4 md:p-6 lg:p-8">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 w-full">
          <h1 className="text-xl sm:text-xl font-bold text-gray-900 whitespace-nowrap">
            Transfer Stok
          </h1>
          <div className="relative w-full sm:w-72">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari kode, gudang, atau catatan..."
              className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs sm:text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500 pr-8"
            />
            <span className="absolute inset-y-0 right-2 flex items-center text-gray-400">
              <svg
                className="h-4 w-4"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M21 21l-4.35-4.35M11 18a7 7 0 100-14 7 7 0 000 14z"
                />
              </svg>
            </span>
          </div>
        </div>

        {/* Kanan: Tombol */}
        <button
          type="button"
          onClick={handleOpenCreate}
          className="inline-flex items-center px-4 py-2 rounded-lg bg-blue-600 text-white text-xs sm:text-sm font-semibold shadow-sm hover:bg-blue-700 transition-colors whitespace-nowrap"
        >
          Tambah Transfer Stok
        </button>
      </div>

      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4 md:p-6">
        <div className="flex flex-col gap-3">
          <h2 className="text-base md:text-lg font-medium text-gray-800">
            Riwayat Transfer Stok
          </h2>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-xs sm:text-sm text-gray-800 border border-gray-200 rounded-lg overflow-hidden">
              <thead className="bg-gray-50">
                <tr className="text-left text-gray-600">
                  <th className="px-3 py-2 border-b">ID Transfer</th>
                  <th className="px-3 py-2 border-b hidden sm:table-cell">Warehouse Asal</th>
                  <th className="px-3 py-2 border-b hidden sm:table-cell">Warehouse Tujuan</th>
                  <th className="px-3 py-2 border-b text-center">Detail</th>
                  <th className="px-3 py-2 border-b text-center">Status</th>
                  <th className="px-3 py-2 border-b text-gray-700 max-w-xs truncate hidden sm:table-cell">
                    Catatan
                  </th>
                  <th className="px-3 py-2 border-b whitespace-nowrap hidden sm:table-cell">
                    Tanggal Transfer
                  </th>
                </tr>
              </thead>

              <tbody>
                {loading ? (
                  <tr>
                    <td
                      className="px-3 py-4 text-center text-gray-500 text-sm"
                      colSpan={8}
                    >
                      Memuat data transfer stok...
                    </td>
                  </tr>
                ) : error ? (
                  <tr>
                    <td
                      className="px-3 py-4 text-center text-red-500 text-sm"
                      colSpan={8}
                    >
                      {error}
                    </td>
                  </tr>
                ) : filteredTransfers.length === 0 ? (
                  <tr>
                    <td
                      className="px-3 py-4 text-center text-gray-500 text-sm"
                      colSpan={8}
                    >
                      Tidak ada data transfer stok yang sesuai pencarian.
                    </td>
                  </tr>
                ) : (
                  filteredTransfers.map((t) => (
                    <tr key={t.id} className="border-t last:border-b">
                      <td className="px-3 py-2 align-top whitespace-nowrap">
                        {t.transfer_code}
                      </td>
                      <td className="px-3 py-2 align-top hidden sm:table-cell">
                        {t.warehouse_from_name}
                      </td>
                      <td className="px-3 py-2 align-top hidden sm:table-cell">
                        {t.warehouse_to_name}
                      </td>
                      <td className="px-3 py-2 align-top text-center">
                        <button
                          type="button"
                          onClick={() => openDetail(t)}
                          className="inline-flex items-center gap-2 px-3 py-1.5 hover:border-blue-500 hover:text-blue-600 text-gray-700 text-sm font-medium rounded-md transition-all"
                        >
                          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                          </svg>
                          Lihat
                        </button>
                      </td>
                      <td className="px-3 py-2 align-top text-center capitalize">
                        {(() => {
                          const role = t.user_role;
                          const status = t.status;

                          // Gudang asal: boleh ubah draft -> sent / cancelled
                          if (role === "from" && status === "draft") {
                            return (
                              <select
                                value={status}
                                onChange={(e) => handleChangeStatus(t, e.target.value)}
                                className="border rounded-md px-2 py-1.5 text-xs sm:text-sm capitalize"
                              >
                                <option value="draft">draft</option>
                                <option value="sent">sedang dikirim</option>
                                <option value="cancelled">dibatalkan</option>
                              </select>
                            );
                          }

                          // Gudang tujuan: boleh ubah sent -> received
                          if (role === "to" && status === "sent") {
                            return (
                              <select
                                value={status}
                                onChange={(e) => handleChangeStatus(t, e.target.value)}
                                className="border rounded-md px-2 py-1.5 text-xs sm:text-sm capitalize"
                              >
                                <option value="sent">sedang dikirim</option>
                                <option value="received">diterima</option>
                              </select>
                            );
                          }

                          // Selain itu status hanya tampil sebagai teks
                          if (status === "sent") return "sedang dikirim";
                          if (status === "received") return "diterima";
                          if (status === "cancelled") return "dibatalkan";
                          return status || "-";
                        })()}
                      </td>
                      <td className="px-3 py-2 align-top text-gray-700 max-w-xs truncate hidden sm:table-cell">
                        {t.notes || "-"}
                      </td>
                      <td className="px-3 py-2 align-top whitespace-nowrap hidden sm:table-cell">
                        {formatDateTime(t.transfer_date)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {showDetailModal && selectedTransfer && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onClick={closeDetail}
        >
          <div
            className="w-full max-w-2xl bg-white rounded-xl shadow-xl p-4 sm:p-6 max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-sm sm:text-base font-semibold text-gray-900">
                  Detail Transfer
                </h3>
                <p className="text-xs sm:text-sm text-gray-600 mt-1">
                  {selectedTransfer.warehouse_from_name}{" "}
                  <span className="mx-1">→</span>
                  {selectedTransfer.warehouse_to_name}
                </p>
              </div>
              <button
                type="button"
                onClick={closeDetail}
                className="text-gray-400 hover:text-gray-600 text-xl leading-none"
              >
                &times;
              </button>
            </div>

            {/* Info ringkas transfer */}
            <div className="mb-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs sm:text-sm">
              <div className="space-y-0.5">
                <p className="text-gray-500">Warehouse Asal</p>
                <p className="font-medium text-gray-800">
                  {selectedTransfer.warehouse_from_name || "-"}
                </p>
              </div>
              <div className="space-y-0.5">
                <p className="text-gray-500">Warehouse Tujuan</p>
                <p className="font-medium text-gray-800">
                  {selectedTransfer.warehouse_to_name || "-"}
                </p>
              </div>
              <div className="space-y-0.5">
                <p className="text-gray-500">Tanggal Transfer</p>
                <p className="font-medium text-gray-800">
                  {formatDateTime(selectedTransfer.transfer_date)}
                </p>
              </div>
              <div className="space-y-0.5">
                <p className="text-gray-500">Catatan</p>
                <p className="font-medium text-gray-800 break-words">
                  {selectedTransfer.notes || "-"}
                </p>
              </div>
            </div>

            <div className="bg-white border border-gray-200 rounded-xl shadow-sm overflow-hidden">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-200 backdrop-blur-sm">
                  <tr>
                    <th scope="col" className="px-4 py-3 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">
                      Nama Barang
                    </th>
                    <th scope="col" className="px-4 py-3 text-center text-xs font-bold text-gray-500 uppercase tracking-wider">
                      Jumlah
                    </th>
                    <th scope="col" className="px-4 py-3 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">
                      Catatan
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-100">
                  {(!selectedTransfer.items || selectedTransfer.items.length === 0) ? (
                    <tr>
                      <td colSpan={3} className="px-4 py-10 text-center">
                        <div className="flex flex-col items-center justify-center text-gray-400">
                          <svg className="w-8 h-8 mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4" />
                          </svg>
                          <p className="text-sm italic">Tidak ada item dalam daftar ini</p>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    selectedTransfer.items.map((it, idx) => (
                      <tr 
                        key={idx} 
                        className="hover:bg-blue-50/50 transition-colors duration-200 group"
                      >
                        <td className="px-4 py-4 whitespace-nowrap">
                          <div className="text-sm font-semibold text-gray-900 group-hover:text-blue-600 transition-colors">
                            {it.item_name || "-"}
                          </div>
                        </td>
                        <td className="px-4 py-4 text-center whitespace-nowrap">
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                            {it.qty ?? "0"} Unit
                          </span>
                        </td>
                        <td className="px-4 py-4">
                          <p className="text-sm text-gray-500 line-clamp-1 group-hover:line-clamp-none transition-all">
                            {it.item_note || "-"}
                          </p>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={closeDetail}
                className="px-3 py-1.5 rounded-lg border text-xs sm:text-sm font-medium text-gray-700 hover:bg-gray-100"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      <div
  className={`fixed inset-0 z-40 flex justify-end bg-slate-900/40 backdrop-blur-sm transition-opacity duration-300 ${
    showCreateDrawer ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
  }`}
  onClick={() => setShowCreateDrawer(false)}
>
  <div
    className={`h-full w-full max-w-3xl bg-white shadow-2xl flex flex-col transform transition-transform duration-500 ease-out ${
      showCreateDrawer ? "translate-x-0" : "translate-x-full"
    }`}
    onClick={(e) => e.stopPropagation()}
  >
    {/* Header Drawer */}
    <div className="px-6 py-5 border-b border-gray-100 flex items-center justify-between bg-white sticky top-0 z-10">
      <div>
        <h2 className="text-xl font-bold text-gray-900">Transfer Barang</h2>
        <p className="text-xs text-gray-500 mt-0.5">Buat permintaan transfer stok antar gudang</p>
      </div>
      <button 
        onClick={() => setShowCreateDrawer(false)}
        className="p-2 rounded-full hover:bg-gray-100 text-gray-400 transition-colors"
      >
        <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
        </svg>
      </button>
    </div>

    {/* Content Area */}
    <div className="flex-1 overflow-y-auto p-6 space-y-8">
      
      {/* Section: Informasi Gudang (Stacked Vertically) */}
      <section className="space-y-4 p-5 bg-slate-50 rounded-2xl border border-slate-100 w-1/2">
        {/* Gudang Asal */}
        <div className="space-y-2">
          <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-2">
            <div className="w-1.5 h-1.5 rounded-full bg-blue-500"></div>
            Gudang Asal
          </label>
          <div className="flex items-center gap-3 px-4 py-3 bg-white border border-slate-200 rounded-xl text-sm font-semibold text-slate-700 shadow-sm ring-1 ring-black/5">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
            </svg>
            {warehouseFromName}
          </div>
        </div>

        

        {/* Gudang Tujuan */}
        <div className="space-y-2">
          <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-2">
            <div className="w-1.5 h-1.5 rounded-full bg-emerald-500"></div>
            Gudang Tujuan
          </label>
          <div className="relative">
            <select
              value={warehouseToId}
              onChange={(e) => setWarehouseToId(e.target.value)}
              className="w-full appearance-none text-black px-4 py-3 bg-white border border-slate-200 rounded-xl text-sm font-medium focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 outline-none transition-all cursor-pointer shadow-sm pr-10"
            >
              <option value="">Pilih gudang tujuan</option>
              {warehouses.map((w) => (
                <option key={w.id} value={w.id}>{w.name}</option>
              ))}
            </select>
            {/* Icon dropdown kustom agar lebih cantik */}
            <div className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none text-slate-400">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
              </svg>
            </div>
          </div>
        </div>
      </section>

      {/* Section: Catatan */}
      <section className="space-y-2">
        <label className="text-sm font-semibold text-gray-700">Catatan Transfer</label>
        <textarea
          className="w-full rounded-xl border text-black border-gray-200 p-3 text-sm focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 outline-none transition-all resize-none bg-gray-50/30"
          rows={2}
          placeholder="Tulis alasan atau keterangan transfer di sini..."
          value={transferNotes}
          onChange={(e) => setTransferNotes(e.target.value)}
        />
      </section>

      {/* Section: Daftar Barang */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h3 className="text-lg font-bold text-gray-800">Daftar Barang</h3>
          </div>
        </div>

        <div className="overflow-visible rounded-2xl border border-gray-200 shadow-sm bg-white">
          <table className="w-full text-left border-collapse">
            <thead className="bg-slate-50 border-b border-gray-200 text-slate-500">
              <tr className="text-[13px] textuppercase tracking-wider font-bold">
                <th className="px-4 py-3 w-[40%]">Nama Barang</th>
                <th className="px-4 py-3 text-center">Jumlah</th>
                <th className="px-4 py-3 text-center">Satuan</th>
                <th className="px-4 py-3">Catatan</th>
                <th className="px-2 py-3 w-10"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50 text-black text-sm">
              {itemRows.map((row, idx) => {
                const suggestions = row.search
                  ? itemOptions.filter((opt) => opt.item_name.toLowerCase().includes(row.search.toLowerCase()))
                  : itemOptions.slice(0, 10);

                return (
                  <tr key={idx} className="group hover:bg-slate-50/50 transition-colors text-black">
                    <td className="px-3 py-3 relative">
                      <input
                        type="text"
                        className="w-full bg-transparent border-none focus:ring-0 text-sm p-1"
                        placeholder="Cari barang..."
                        value={row.search}
                        onChange={(e) => setItemRows(prev => prev.map((r, j) => j === idx ? { ...r, search: e.target.value, showDropdown: true } : { ...r, showDropdown: false }))}
                        onFocus={() => setItemRows(prev => prev.map((r, j) => j === idx ? { ...r, showDropdown: true } : { ...r, showDropdown: false }))}
                      />
                      {row.showDropdown && suggestions.length > 0 && (
                        <div className="absolute left-0 top-full mt-1 w-full max-h-48 overflow-auto bg-white border border-gray-200 rounded-xl shadow-xl z-50 py-1 animate-in fade-in zoom-in-95">
                          {suggestions.map((opt) => (
                            <button
                              key={opt.warehouse_item_id}
                              type="button"
                              className="w-full text-left px-4 py-2 hover:bg-blue-50 text-sm transition-colors"
                              onClick={() => updateItemRow(idx, { warehouse_item_id: opt.warehouse_item_id, item_name: opt.item_name, unit_name: opt.unit_name || "", search: opt.item_name, showDropdown: false })}
                            >
                              {opt.item_name}
                            </button>
                          ))}
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-3">
                      <input
                        type="number"
                        className="w-full bg-slate-100/50 rounded-lg border-transparent px-2 py-1.5 text-center focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-500/10 outline-none transition-all"
                        value={row.qty}
                        onChange={(e) => updateItemRow(idx, { qty: e.target.value })}
                      />
                    </td>
                    <td className="px-3 py-3 text-center text-gray-400 font-medium">
                      {row.unit_name || "-"}
                    </td>
                    <td className="px-3 py-3">
                      <input
                        type="text"
                        className="w-full bg-transparent border-none focus:ring-0 text-sm p-1"
                        placeholder="..."
                        value={row.item_note}
                        onChange={(e) => updateItemRow(idx, { item_note: e.target.value })}
                      />
                    </td>
                    <td className="px-2 py-3">
                      {itemRows.length > 1 && (
                        <button
                          onClick={() => removeItemRow(idx)}
                          className="p-1.5 text-gray-300 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all"
                        >
                          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                            <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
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

        <button
          type="button"
          onClick={addItemRow}
          className="w-full py-3 border-2 border-dashed border-gray-200 rounded-2xl text-gray-500 text-sm font-medium hover:border-blue-400 hover:text-blue-500 hover:bg-blue-50 transition-all flex items-center justify-center gap-2"
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          Tambah Baris Baru
        </button>
      </section>
    </div>

    {/* Footer Drawer */}
    <div className="p-6 border-t border-gray-100 bg-gray-50/50 flex items-center justify-end gap-3">
      <button
        type="button"
        onClick={handleCloseCreate}
        className="px-5 py-2.5 rounded-xl text-sm font-bold text-gray-600 hover:bg-gray-200 transition-all"
      >
        Batal
      </button>
      <button
        type="button"
        onClick={handleSaveTransfer}
        disabled={saving}
        className="px-8 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-bold hover:bg-blue-700 shadow-lg shadow-blue-500/30 disabled:opacity-50 transition-all transform active:scale-95"
      >
        {saving ? "Memproses..." : "Simpan Transfer"}
      </button>
    </div>
  </div>
</div>

      {errorModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-sm bg-white rounded-lg shadow-xl p-4 sm:p-5 flex flex-col">
            <h3 className="text-sm sm:text-base font-semibold text-red-600 mb-2">
              Gagal membuat transfer stok
            </h3>
            <div className="mt-auto flex justify-end">
              <button
                type="button"
                onClick={() => {
                  setErrorModal(null);
                  resetForm();
                  setShowCreateDrawer(false);
                }}
                className="px-3 py-1.5 rounded-lg border text-xs sm:text-sm font-medium text-gray-700 hover:bg-gray-100"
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