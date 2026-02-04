"use client";

import { useEffect, useState } from "react";
import dayjs from "dayjs";

interface ForecastDetailItem {
  id: string;
  bahanBaku: string;
  penggunaanMingguan: number;
  sisaStokOpname: number;
  rekomendasiKirim: number;
  stokGudang: number;
}

interface OrderRow {
  id: string;
  bahanBaku: string;
  stokGudang: number;
  qtyDisarankan: number;
  qtyOrder: number;
  supplier: string;
}

interface PoRow {
  id: string;
  poNumber: string;
  supplier: string;
  supplierId: string;
  orderDate: string;
  totalQty: number;
  status: string;
  source: "manual" | "forecast";
  note?: string | null;
  items: { item_id: string; item_name: string; qty_ordered: number; qty_received?: number }[];
}

interface SupplierOption {
  id: string;
  name: string;
}

export default function OrderSupplierListPage() {
  const [rows, setRows] = useState<OrderRow[]>([]);
  const [forecastRows, setForecastRows] = useState<OrderRow[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [showCreatePanel, setShowCreatePanel] = useState<boolean>(false);
  const [headerSupplier, setHeaderSupplier] = useState<string>("");
  const [leadTimeDate, setLeadTimeDate] = useState<string>("");
  const [poNote, setPoNote] = useState<string>("");
  const [orderSource, setOrderSource] = useState<"manual" | "forecast">("forecast");
  const [approved, setApproved] = useState<boolean>(false); // hanya untuk UI; handleOrder pakai status eksplisit

  const [suppliers, setSuppliers] = useState<SupplierOption[]>([]);
  const [allowedItemIds, setAllowedItemIds] = useState<Set<string>>(new Set());
  const [supplierItems, setSupplierItems] = useState<{ id: string; name: string }[]>([]);
  const [warehouseItems, setWarehouseItems] = useState<{ item_id: string; qty: number }[]>([]);
  const [poList, setPoList] = useState<PoRow[]>([]);
  const [actionMenuPoId, setActionMenuPoId] = useState<string | null>(null);
  const [activeWarehouseId, setActiveWarehouseId] = useState<string | null>(null);
  const [editingPoId, setEditingPoId] = useState<string | null>(null);
  const [viewPo, setViewPo] = useState<PoRow | null>(null);
  const [pendingStatus, setPendingStatus] = useState<"draft" | "approved" | null>(null);
  const [successStatus, setSuccessStatus] = useState<"draft" | "approved" | null>(null);

  const getStatusLabel = (status: string): string => {
    switch (status) {
      case "partial_received":
        return "Diterima sebagian";
      case "received":
        return "Diterima";
      case "sent":
        return "Dikirim";
      case "approved":
        return "Disetujui";
      case "cancelled":
        return "Dibatalkan";
      default:
        return status;
    }
  };

  const loadPoList = async () => {
    try {
      const res = await fetch("/api/warehouse/purchase-orders");
      const json = await res.json().catch(() => null);
      if (!res.ok || json?.success === false) {
        throw new Error(json?.message || `HTTP ${res.status}`);
      }
      const data: any[] = Array.isArray(json?.data) ? json.data : [];
      const mapped: PoRow[] = data.map((po) => {
        const orderDateFormatted = po.order_date
          ? dayjs(po.order_date).format("D MMM YYYY")
          : "-";
        const receivedAtFormatted = po.latest_received_at
          ? dayjs(po.latest_received_at).format("D MMM YYYY")
          : "-";
        const combinedDate = `${orderDateFormatted} - ${receivedAtFormatted}`;

        return {
          id: po.id as string,
          poNumber: po.po_number as string,
          supplier: (po.supplier_name as string) || "-",
          supplierId: (po.supplier_id as string) || "",
          orderDate: combinedDate,
          totalQty: Array.isArray(po.items)
            ? po.items.reduce(
                (sum: number, it: any) => sum + Number(it.qty_ordered || 0),
                0
              )
            : 0,
          status: po.status as string,
          source: (po.source_type as "manual" | "forecast") || "manual",
          note: (po.note as string | null) ?? null,
          items: Array.isArray(po.items)
            ? po.items.map((it: any) => ({
                item_id: String(it.item_id),
                item_name: String(it.item_name || ""),
                qty_ordered: Number(it.qty_ordered || 0),
                qty_received:
                  it.qty_received !== undefined && it.qty_received !== null
                    ? Number(it.qty_received)
                    : undefined,
              }))
            : [],
        };
      });
      setPoList(mapped);
    } catch (e) {
      console.error("Gagal memuat daftar purchase order", e);
      setPoList([]);
    }
  };

  const openEditPo = (po: PoRow) => {
    setEditingPoId(po.id);
    // Prefill header
    if (po.supplierId) {
      setHeaderSupplier(po.supplierId);
    }
    setOrderSource(po.source);
    setPoNote(po.note || "");
    setApproved(false);

    // Prefill daftar item & Qty Order berdasarkan PO yang dipilih
    setRows(
      po.items.map((it) => {
        const wh = warehouseItems.find((w) => w.item_id === it.item_id);
        const qtyOrdered = Number(it.qty_ordered || 0);
        return {
          id: String(it.item_id),
          bahanBaku: String(it.item_name || ""),
          stokGudang: wh?.qty || 0,
          qtyDisarankan: qtyOrdered,
          qtyOrder: qtyOrdered,
          supplier: po.supplierId,
        } as OrderRow;
      })
    );

    setShowCreatePanel(true);
  };

  const loadWarehouseItems = async () => {
    try {
      const res = await fetch("/api/warehouse/warehouse-item");
      if (!res.ok) return;
      const json = await res.json().catch(() => null as any);
      const data: any[] = Array.isArray(json?.data) ? json.data : Array.isArray(json) ? json : [];
      setWarehouseItems(
        data.map((it) => ({
          item_id: String(it.item_id),
          qty: Number(it.qty ?? 0) || 0,
        }))
      );
    } catch {
      // jika gagal, biarkan warehouseItems kosong
    }
  };

  const updatePoStatus = async (poId: string, newStatus: string) => {
    try {
      const res = await fetch("/api/warehouse/purchase-orders", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: poId, status: newStatus }),
      });
      const json = await res.json().catch(() => null as any);
      if (!res.ok || json?.success === false) {
        throw new Error(json?.message || `Gagal mengubah status PO (HTTP ${res.status})`);
      }
      await loadPoList();
    } catch (e: any) {
      console.error("Gagal mengubah status PO:", e);
      window.alert(e?.message || "Gagal mengubah status PO. Coba lagi.");
    }
  };

  useEffect(() => {
    const loadSuppliers = async () => {
      try {
        const res = await fetch("/api/warehouse/supplier-manage");
        const json = await res.json().catch(() => null);
        if (!res.ok || json?.success === false) {
          throw new Error(json?.message || `HTTP ${res.status}`);
        }
        const data: any[] = Array.isArray(json?.data) ? json.data : [];
        setSuppliers(
          data.map((s) => ({ id: s.id as string, name: s.name as string }))
        );
      } catch (e) {
        console.error("Gagal memuat supplier untuk Order Supplier List", e);
      }
    };

    const loadActiveWarehouse = async () => {
      try {
        const res = await fetch("/api/warehouse/profile");
        const json = await res.json().catch(() => null as any);
        if (!res.ok || !json?.success || !json.data) return;

        const wid = (json.data.warehouse_id as string) || null;
        if (wid) {
          setActiveWarehouseId(wid);
        }
      } catch {
        // abaikan error, biarkan backend fallback
      }
    };

    loadSuppliers();
    loadPoList();
    loadActiveWarehouse();
    loadWarehouseItems();

    const loadRecommendations = async () => {
      try {
        setLoading(true);
        setError(null);

        const res = await fetch("/api/warehouse/forecasting-warehouse?multiplier=1.0");
        const json = await res.json().catch(() => null);

        if (!res.ok || !json?.success || !json.data?.current?.details) {
          throw new Error(json?.message || "Gagal mengambil rekomendasi forecast warehouse");
        }

        const details: ForecastDetailItem[] = json.data.current.details;

        const recommended = details.filter((d) => (d.rekomendasiKirim || 0) > 0);

        const mapped: OrderRow[] = recommended.map((d) => ({
          id: d.id,
          bahanBaku: d.bahanBaku,
          stokGudang: d.stokGudang,
          qtyDisarankan: d.rekomendasiKirim,
          qtyOrder: d.rekomendasiKirim,
          supplier: "",
        }));

        setRows(mapped);
        setForecastRows(mapped);
      } catch (e: any) {
        setError(e?.message || "Gagal memuat rekomendasi");
        setRows([]);
      } finally {
        setLoading(false);
      }
    };

    loadRecommendations();
  }, []);

  useEffect(() => {
    const loadSupplierItems = async () => {
      if (!headerSupplier) {
        setAllowedItemIds(new Set());
        setSupplierItems([]);
        return;
      }

      try {
        const res = await fetch(
          `/api/warehouse/supplier-items?supplier_id=${encodeURIComponent(headerSupplier)}`
        );
        const json = await res.json().catch(() => null);
        if (!res.ok || json?.success === false) {
          throw new Error(json?.message || `HTTP ${res.status}`);
        }
        const data: any[] = Array.isArray(json?.data) ? json.data : [];
        const ids = new Set<string>(data.map((row) => row.item_id as string));
        setAllowedItemIds(ids);
        setSupplierItems(
          data.map((row) => ({
            id: String(row.item_id),
            name: String(row.item_name ?? ""),
          }))
        );

        // Jika sedang di mode manual dan SEDANG BUAT PO BARU (bukan edit),
        // item di tabel mengikuti master supplier.
        // Saat edit PO (editingPoId terisi), biarkan rows mengikuti data PO existing.
        if (orderSource === "manual" && !editingPoId) {
          setRows(
            data.map((row) => {
              const wid = String(row.item_id);
              const wh = warehouseItems.find((w) => w.item_id === wid);
              return {
                id: wid,
                bahanBaku: String(row.item_name ?? ""),
                // stok gudang murni dari master barang
                stokGudang: wh?.qty || 0,
                qtyDisarankan: 0,
                qtyOrder: 0,
                supplier: "",
              } as OrderRow;
            })
          );
        }
      } catch (e) {
        console.error("Gagal memuat item supplier", e);
        setAllowedItemIds(new Set());
      }
    };

    loadSupplierItems();
  }, [headerSupplier]);

  const updateQtyOrder = (id: string, value: number) => {
    setRows((prev) =>
      prev.map((row) => (row.id === id ? { ...row, qtyOrder: value } : row))
    );
  };

  const updateSupplier = (id: string, supplier: string) => {
    setRows((prev) =>
      prev.map((row) => (row.id === id ? { ...row, supplier } : row))
    );
  };

  const handleOrder = async (targetStatus: "draft" | "approved") => {
    if (!headerSupplier) {
      window.alert("Pilih supplier terlebih dahulu.");
      return;
    }

    try {
      const isApproved = targetStatus === "approved";
      if (editingPoId) {
        // Mode edit: update status/note/source_type dari PO existing (tanpa ubah item dulu)
        const patchBody = {
          id: editingPoId,
          status: isApproved ? "approved" : "draft",
          source_type: orderSource,
          note: poNote && poNote.trim().length > 0 ? poNote.trim() : null,
        };

        const patchRes = await fetch("/api/warehouse/purchase-orders", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(patchBody),
        });

        const patchJson = await patchRes.json().catch(() => null as any);
        if (!patchRes.ok || patchJson?.success === false) {
          throw new Error(patchJson?.message || `Gagal mengubah purchase order (HTTP ${patchRes.status})`);
        }
      } else {
        // Mode create baru
        const itemsForPo = rows
          .filter((r) => r.qtyOrder > 0)
          .filter((r) => {
            // Jika belum pilih supplier, tidak ada item yang boleh ikut PO
            if (!headerSupplier) return false;
            // Jika supplier sudah dipilih tapi belum punya mapping item, juga tidak ada item
            if (allowedItemIds.size === 0) return false;
            // Hanya item yang sudah dimapping ke supplier
            return allowedItemIds.has(r.id);
          })
          .map((r) => ({ item_id: r.id, qty_ordered: r.qtyOrder }));

        if (itemsForPo.length === 0) {
          window.alert("Isi minimal satu Qty Order untuk membuat PO.");
          return;
        }

        const today = new Date().toISOString().slice(0, 10);
        const poBody = {
          warehouse_id: activeWarehouseId,
          supplier_id: headerSupplier,
          order_date: today,
          status: isApproved ? "approved" : "draft",
          source_type: orderSource,
          note: poNote && poNote.trim().length > 0 ? poNote.trim() : null,
        };

        const poRes = await fetch("/api/warehouse/purchase-orders", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(poBody),
        });

        const poJson = await poRes.json().catch(() => null as any);
        if (!poRes.ok || poJson?.success === false) {
          throw new Error(poJson?.message || `Gagal membuat purchase order (HTTP ${poRes.status})`);
        }

        const poId: string | undefined = poJson?.data?.id;
        if (!poId) {
          throw new Error("Response server tidak mengembalikan ID purchase_order.");
        }

        const itemsBody = {
          purchase_order_id: poId,
          items: itemsForPo.map((it) => ({
            item_id: it.item_id,
            qty_ordered: it.qty_ordered,
            unit_cost: 0,
          })),
        };

        const itemsRes = await fetch("/api/warehouse/purchase-order-items", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(itemsBody),
        });

        const itemsJson = await itemsRes.json().catch(() => null as any);
        if (!itemsRes.ok || itemsJson?.success === false) {
          throw new Error(itemsJson?.message || `Gagal menyimpan item PO (HTTP ${itemsRes.status})`);
        }
      }
      await loadPoList();

      // Reset dan tutup panel Buat PO
      setShowCreatePanel(false);
      setApproved(false);
      setHeaderSupplier("");
      setPoNote("");
      setOrderSource("forecast");
      setEditingPoId(null);
      setRows((prev) =>
        prev.map((r) => ({
          ...r,
          qtyOrder: r.qtyDisarankan,
        }))
      );
    } catch (e: any) {
      console.error("Gagal membuat PO:", e);
      window.alert(e?.message || "Gagal membuat purchase order. Coba lagi.");
    }
  };

  return (
    <div className="min-h-screen w-full bg-gray-100 p-4 sm:p-6 lg:p-8 flex flex-col">
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-lg sm:text-xl font-semibold text-gray-900">
          Order Supplier List
        </h1>
        <button
          type="button"
          className="px-3 sm:px-4 py-2 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-semibold shadow-sm"
          onClick={() => {
            setShowCreatePanel((prev) => {
              const next = !prev;
              if (next) {
                // Buka panel Buat PO dalam keadaan kosong
                setApproved(false);
                setHeaderSupplier("");
                setPoNote("");
                setOrderSource("manual");
                setEditingPoId(null);
                setRows((prevRows) =>
                  prevRows.map((r) => ({
                    ...r,
                    qtyOrder: 0,
                  }))
                );
              }
              return next;
            });
          }}
        >
          Buat PO
        </button>
      </div>

      {/* Panel 1: Daftar PO */}
      <div className="bg-white shadow-sm rounded-lg border border-gray-200 p-4 sm:p-6 mb-4">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200 text-xs sm:text-sm">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-3 py-2 text-left font-semibold text-gray-600 whitespace-nowrap">PO No</th>
                <th className="px-3 py-2 text-left font-semibold text-gray-600 whitespace-nowrap">Supplier</th>
                <th className="px-3 py-2 text-center font-semibold text-gray-600 whitespace-nowrap">Tanggal Pesanan</th>
                <th className="px-3 py-2 text-center font-semibold text-gray-600 whitespace-nowrap">Total Qty</th>
                <th className="px-3 py-2 text-center font-semibold text-gray-600 whitespace-nowrap">Status</th>
                <th className="px-3 py-2 text-center font-semibold text-gray-600 whitespace-nowrap">Source</th>
                <th className="px-3 py-2 text-center font-semibold text-gray-600 whitespace-nowrap">Aksi</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-100">
              {poList.map((po) => (
                <tr key={po.poNumber}>
                  <td className="px-3 py-2 text-gray-800 whitespace-nowrap">{po.poNumber}</td>
                  <td className="px-3 py-2 text-gray-700 whitespace-nowrap">{po.supplier}</td>
                  <td className="px-3 py-2 text-center text-gray-700 whitespace-nowrap">{po.orderDate}</td>
                  <td className="px-3 py-2 text-center text-gray-700 whitespace-nowrap">{po.totalQty.toLocaleString("id-ID")}</td>
                  <td className="px-3 py-2 text-center text-gray-700 whitespace-nowrap">{getStatusLabel(po.status)}</td>
                  <td className="px-3 py-2 text-center text-gray-700 whitespace-nowrap capitalize">{po.source}</td>
                  <td className="px-3 py-2 text-center whitespace-nowrap">
                    {po.status === "draft" && (
                      <div className="flex items-center justify-center gap-1">
                        <button
                          type="button"
                          className="px-2 py-1 rounded-md border border-emerald-500 text-emerald-700 bg-emerald-50 hover:bg-emerald-100 text-[10px] sm:text-xs font-semibold"
                          onClick={() => {
                            openEditPo(po);
                          }}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="px-2 py-1 rounded-md border border-red-500 text-red-700 bg-red-50 hover:bg-red-100 text-[10px] sm:text-xs font-semibold"
                          onClick={() => {
                            if (window.confirm("Batalkan PO ini?")) {
                              updatePoStatus(po.id, "cancelled");
                            }
                          }}
                        >
                          Cancel
                        </button>
                      </div>
                    )}

      {/* Modal konfirmasi untuk Save Draft / Approve */}
      {pendingStatus && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="bg-white rounded-lg shadow-lg max-w-sm w-full mx-4">
            <div className="px-4 py-3 border-b flex justify-between items-center">
              <h2 className="text-sm sm:text-base font-semibold text-gray-800">Konfirmasi</h2>
            </div>
            <div className="px-4 py-4 text-xs sm:text-sm text-gray-700">
              {pendingStatus === "draft" && (
                <p>PO yang dibuat akan masuk ke draft?</p>
              )}
              {pendingStatus === "approved" && (
                <p>PO yang dibuat akan diapprove?</p>
              )}
            </div>
            <div className="px-4 py-3 border-t flex justify-end gap-2">
              <button
                type="button"
                className="px-3 sm:px-4 py-1.5 rounded-md border border-gray-300 text-gray-700 bg-white hover:bg-gray-50 text-xs sm:text-sm font-semibold"
                onClick={() => setPendingStatus(null)}
              >
                Batal
              </button>
              <button
                type="button"
                className="px-3 sm:px-4 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-semibold"
                onClick={async () => {
                  const status = pendingStatus;
                  if (!status) return;
                  setPendingStatus(null);
                  try {
                    await handleOrder(status);
                    setSuccessStatus(status);
                  } catch (e) {
                    // handleOrder sudah menampilkan alert error jika perlu
                  }
                }}
              >
                Iya
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal sukses setelah Save Draft / Approve */}
      {successStatus && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="bg-white rounded-lg shadow-lg max-w-sm w-full mx-4">
            <div className="px-4 py-3 border-b flex justify-between items-center">
              <h2 className="text-sm sm:text-base font-semibold text-gray-800">Berhasil</h2>
            </div>
            <div className="px-4 py-4 text-xs sm:text-sm text-gray-700">
              {successStatus === "draft" && <p>PO berhasil masuk ke draft</p>}
              {successStatus === "approved" && <p>PO berhasil diapprove</p>}
            </div>
            <div className="px-4 py-3 border-t flex justify-end">
              <button
                type="button"
                className="px-4 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-semibold"
                onClick={() => setSuccessStatus(null)}
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
                    {po.status === "approved" && (
                      <div className="flex items-center justify-center gap-1">
                        <button
                          type="button"
                          className="px-2 py-1 rounded-md border border-emerald-500 text-emerald-700 bg-emerald-50 hover:bg-emerald-100 text-[10px] sm:text-xs font-semibold"
                          onClick={() => updatePoStatus(po.id, "sent")}
                        >
                          Send
                        </button>
                        <button
                          type="button"
                          className="px-2 py-1 rounded-md border border-red-500 text-red-700 bg-red-50 hover:bg-red-100 text-[10px] sm:text-xs font-semibold"
                          onClick={() => updatePoStatus(po.id, "cancelled")}
                        >
                          Cancel
                        </button>
                      </div>
                    )}
                    {(po.status === "sent" || po.status === "partial_received" || po.status === "received") && (
                      <button
                        type="button"
                        className="px-2 py-1 rounded-md border border-gray-300 text-gray-700 bg-white hover:bg-gray-50 text-[10px] sm:text-xs font-semibold"
                        onClick={() => setViewPo(po)}
                      >
                        View
                      </button>
                    )}
                    {po.status !== "draft" &&
                      po.status !== "approved" &&
                      po.status !== "sent" &&
                      po.status !== "partial_received" &&
                      po.status !== "received" && (
                        <span className="text-[10px] sm:text-xs text-gray-400">-</span>
                      )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Panel 2: Buat / Edit PO */}
      {showCreatePanel && (
        <div className="bg-white shadow-sm rounded-lg border border-gray-200 p-4 sm:p-6 flex flex-col gap-4">
          <div className="flex flex-col lg:flex-row gap-4">
            {/* Kiri: Info PO */}
            <div className="flex-1 space-y-3">
              <div>
                <label className="block text-xs sm:text-sm font-medium text-gray-700 mb-1">Supplier</label>
                <select
                  className="w-full px-2 py-2 border border-gray-300 rounded-md bg-white text-xs sm:text-sm text-gray-800 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                  value={headerSupplier}
                  onChange={(e) => setHeaderSupplier(e.target.value)}
                >
                  <option value="">Pilih Supplier</option>
                  {suppliers.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs sm:text-sm font-medium text-gray-700 mb-1">Tanggal Pesanan</label>
                  <input
                    type="date"
                    readOnly
                    className="w-full px-2 py-2 border border-gray-300 rounded-md bg-gray-100 text-xs sm:text-sm text-gray-700"
                    value={new Date().toISOString().slice(0, 10)}
                  />
                </div>
                <div>
                  <label className="block text-xs sm:text-sm font-medium text-gray-700 mb-1">Source</label>
                  <select
                    className="w-full px-2 py-2 border border-gray-300 rounded-md bg-white text-xs sm:text-sm text-gray-800 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                    value={orderSource}
                    onChange={(e) => {
                      const value = e.target.value === "manual" ? "manual" : "forecast";
                      setOrderSource(value);

                      if (value === "manual") {
                        // Mode manual: daftar item ikut master supplier untuk supplier terpilih
                        if (supplierItems.length > 0) {
                          setRows(
                            supplierItems.map((it) => {
                              const wh = warehouseItems.find((w) => w.item_id === it.id);
                              return {
                                id: it.id,
                                bahanBaku: it.name,
                                // stok gudang murni dari master barang
                                stokGudang: wh?.qty || 0,
                                qtyDisarankan: 0,
                                qtyOrder: 0,
                                supplier: "",
                              } as OrderRow;
                            })
                          );
                        } else {
                          setRows([]);
                        }
                      } else {
                        // Mode forecast: kembali ke rekomendasi forecast awal
                        setRows(
                          forecastRows.map((r) => ({
                            ...r,
                            qtyOrder: r.qtyDisarankan,
                          }))
                        );
                      }
                    }}
                  >
                    <option value="forecast">Forecast</option>
                    <option value="manual">Manual</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs sm:text-sm font-medium text-gray-700 mb-1">Catatan</label>
                <textarea
                  className="w-full px-2 py-2 border border-gray-300 rounded-md bg-white text-xs resize-none sm:text-sm text-gray-800 focus:outline-none focus:ring-1 focus:ring-emerald-500 min-h-[60px]"
                  placeholder="Tambahkan catatan untuk PO (opsional)"
                  value={poNote}
                  onChange={(e) => setPoNote(e.target.value)}
                />
              </div>
            </div>

            {/* Kanan: Tabel item */}
            <div className="flex-[2] border border-gray-200 rounded-lg p-3 overflow-x-auto">
              {loading ? (
                <div className="text-xs text-gray-500">Memuat rekomendasi dari Forecast Warehouse...</div>
              ) : error ? (
                <div className="text-xs text-red-600">{error}</div>
              ) : rows.length === 0 ? (
                <div className="text-xs text-gray-500">Belum ada rekomendasi kirim dari Forecast Warehouse.</div>
              ) : (
                <table className="min-w-full divide-y divide-gray-200 text-[11px] sm:text-xs">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-2 py-2 text-left font-semibold text-gray-600 whitespace-nowrap">Item</th>
                      <th className="px-2 py-2 text-center font-semibold text-gray-600 whitespace-nowrap">Stok Gudang</th>
                      {orderSource === "forecast" && (
                        <th className="px-2 py-2 text-center font-semibold text-gray-600 whitespace-nowrap">Suggested</th>
                      )}
                      <th className="px-2 py-2 text-center font-semibold text-gray-600 whitespace-nowrap">Qty Order</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-100">
                    {rows
                      .filter((row) => {
                        // Jika belum pilih supplier, sembunyikan semua item di tabel
                        if (!headerSupplier) return false;
                        // Jika supplier belum punya mapping item, juga kosong
                        if (allowedItemIds.size === 0) return false;
                        return allowedItemIds.has(row.id);
                      })
                      .map((row) => (
                        <tr key={row.id}>
                          <td className="px-2 py-2 text-gray-800 whitespace-nowrap">{row.bahanBaku}</td>
                          <td className="px-2 py-2 text-center text-gray-700 whitespace-nowrap">
                            {row.stokGudang.toLocaleString("id-ID")}
                          </td>
                          {orderSource === "forecast" && (
                            <td className="px-2 py-2 text-center text-blue-700 font-semibold whitespace-nowrap">
                              {row.qtyDisarankan.toLocaleString("id-ID")}
                            </td>
                          )}
                          <td className="px-2 py-2 text-center whitespace-nowrap">
                            <input
                              type="number"
                              min={0}
                              className="w-20 sm:w-24 px-2 py-1 border border-gray-300 rounded-md text-[11px] sm:text-xs text-gray-800 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                              placeholder="0"
                              value={row.qtyOrder === 0 ? "" : row.qtyOrder}
                              onChange={(e) => {
                                const raw = Number(e.target.value);
                                const safe = !isNaN(raw) && raw > 0 ? raw : 0;
                                updateQtyOrder(row.id, safe);
                              }}
                            />
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>

          {/* Footer panel: aksi PO */}
          <div className="mt-4 flex justify-end gap-2">
            {!editingPoId && (
              <button
                type="button"
                className="px-3 sm:px-4 py-2 rounded-md border border-gray-300 text-gray-700 bg-white hover:bg-gray-50 text-xs sm:text-sm font-semibold"
                onClick={() => setPendingStatus("draft")}
              >
                Save Draft
              </button>
            )}
            <button
              type="button"
              className="px-3 sm:px-4 py-2 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-semibold shadow-sm"
              onClick={() => setPendingStatus("approved")}
            >
              Approve
            </button>
          </div>
        </div>
      )}
      {/* Modal View PO */}
      {viewPo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="bg-white rounded-lg shadow-lg max-w-lg w-full mx-4">
            <div className="px-4 py-3 border-b flex justify-between items-center">
              <h2 className="text-sm sm:text-base font-semibold text-gray-800">Detail Purchase Order</h2>
              <button
                type="button"
                className="text-gray-400 hover:text-gray-600 text-sm"
                onClick={() => setViewPo(null)}
              >
                ✕
              </button>
            </div>
            <div className="px-4 py-3 space-y-2 text-xs sm:text-sm text-gray-700">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <div className="text-gray-400 text-[11px] uppercase tracking-wide">PO No</div>
                  <div className="font-semibold">{viewPo.poNumber}</div>
                </div>
                <div>
                  <div className="text-gray-400 text-[11px] uppercase tracking-wide">Supplier</div>
                  <div>{viewPo.supplier}</div>
                </div>
                <div>
                  <div className="text-gray-400 text-[11px] uppercase tracking-wide">Tanggal</div>
                  <div>{viewPo.orderDate}</div>
                </div>
                <div>
                  <div className="text-gray-400 text-[11px] uppercase tracking-wide">Status</div>
                  <div className="capitalize">{viewPo.status}</div>
                </div>
                <div>
                  <div className="text-gray-400 text-[11px] uppercase tracking-wide">Source</div>
                  <div className="capitalize">{viewPo.source}</div>
                </div>
                <div>
                  <div className="text-gray-400 text-[11px] uppercase tracking-wide">Total Qty</div>
                  <div>{viewPo.totalQty.toLocaleString("id-ID")}</div>
                </div>
              </div>
              {viewPo.note && (
                <div>
                  <div className="text-gray-400 text-[11px] uppercase tracking-wide mb-1">Catatan</div>
                  <div className="text-gray-700 whitespace-pre-wrap">{viewPo.note}</div>
                </div>
              )}
              <div className="mt-2 border-t pt-2">
                <div className="text-gray-400 text-[11px] uppercase tracking-wide mb-1">Items</div>
                {viewPo.items.length === 0 ? (
                  <div className="text-xs text-gray-400 italic">Tidak ada item di PO ini.</div>
                ) : (
                  <div className="max-h-48 overflow-auto">
                    <table className="min-w-full text-[11px] sm:text-xs">
                      <thead>
                        <tr className="text-left text-gray-500">
                          <th className="px-2 py-1">Item</th>
                          <th className="px-2 py-1 text-right">Qty Order</th>
                          {viewPo.status === "partial_received" && (
                            <th className="px-2 py-1 text-right">Qty Received</th>
                          )}
                        </tr>
                      </thead>
                      <tbody>
                        {viewPo.items.map((it) => (
                          <tr key={it.item_id}>
                            <td className="px-2 py-1 text-gray-800 whitespace-nowrap">{it.item_name}</td>
                            <td className="px-2 py-1 text-right text-gray-700 whitespace-nowrap">
                              {it.qty_ordered.toLocaleString("id-ID")}
                              {(() => {
                                const received =
                                  it.qty_received !== undefined && it.qty_received !== null
                                    ? Number(it.qty_received)
                                    : 0;
                                const ordered = Number(it.qty_ordered) || 0;
                                const over = received - ordered;
                                if (over > 0) {
                                  return ` (+${over.toLocaleString("id-ID")})`;
                                }
                                return null;
                              })()}
                            </td>
                            {viewPo.status === "partial_received" && (
                              <td className="px-2 py-1 text-right text-gray-700 whitespace-nowrap">
                                {(
                                  it.qty_received !== undefined && it.qty_received !== null
                                    ? it.qty_received
                                    : 0
                                ).toLocaleString("id-ID")}
                              </td>
                            )}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
            <div className="px-4 py-3 border-t flex justify-end">
              <button
                type="button"
                className="px-4 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-semibold"
                onClick={() => setViewPo(null)}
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
