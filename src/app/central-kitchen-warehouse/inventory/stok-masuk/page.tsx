"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import * as XLSX from "xlsx";
import { useCashierState } from "../../StateContext";

type Warehouse = {
  id: string;
  name: string;
};

type WarehouseItem = {
  item_id: string;
  item_name: string;
  unit_name: string | null;
  qty?: number | null;
  base_cost?: number | null;
  transfer_price?: number | null;
  cost_per_qty?: number | null;
};

type StokMasukRow = {
  item_id: string | null;
  item_name: string | null;
  unit_name: string | null;
  qty: number;
  purchase_price: number;
  total_price: number;
  supplier_id: string | null;
};

type TransferItem = {
  item_id: string;
  item_name: string;
  qty: number;
  unit: string | null;
};

type WarehouseTransactionItem = {
  item_id: string | null;
  item_name: string | null;
  qty: number | null;
  unit_id: string | null;
  unit_name: string | null;
  unit_price: number | null;
  total_price: number | null;
  warehouse_item_id: string | null;
  transfer_price: number | null;
  sku?: string | null;
  safety_stock?: number | null;
};

type WarehouseTransaction = {
  id: string;
  warehouse_id?: string | null;
  warehouse_name: string | null;
  supplier_name: string | null;
  invoice_number: string | null;
  created_at: string;
  total_amount: number | null;
  items: WarehouseTransactionItem[];
  type: "masuk" | "keluar";
  batchCode: string;
  note?: string | null;
};

export default function TransaksiPage() {
  const { activeWarehouseId } = useCashierState();
  const router = useRouter();
  const [isTransferMode, setIsTransferMode] = useState(false);
  const [originWarehouse, setOriginWarehouse] = useState("");
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [destinationWarehouseId, setDestinationWarehouseId] = useState("");
  const [items, setItems] = useState<WarehouseItem[]>([]);
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [isAddItemModalOpen, setIsAddItemModalOpen] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [manualNote, setManualNote] = useState<string>("");
  const [rows, setRows] = useState<StokMasukRow[]>([
    {
      item_id: null,
      item_name: null,
      unit_name: null,
      qty: 0,
      purchase_price: 0,
      total_price: 0,
      supplier_id: null,
    },
  ]);
  const [rowSearch, setRowSearch] = useState<string[]>([""]);
  const [rowShowDropdown, setRowShowDropdown] = useState<boolean[]>([false]);
  const [transferItems, setTransferItems] = useState<TransferItem[]>([]);
  const [transactionsLoading, setTransactionsLoading] = useState(false);
  const [warehouseId, setWarehouseId] = useState<string | null>(null);
  const [transactions, setTransactions] = useState<WarehouseTransaction[]>([]);
  const [showPoSuccessModal, setShowPoSuccessModal] = useState(false);
  const [dateRange, setDateRange] = useState<0 | 2 | 7 | 30>(2);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [sortField, setSortField] = useState<
    "code" | "item" | "date" | "warehouse" | "total" | null
  >(null);
  const [sortDirection, setSortDirection] = useState<"asc" | "desc" | "none">(
    "none"
  );
  const [detailTransaction, setDetailTransaction] =
    useState<WarehouseTransaction | null>(null);

  // Import Excel modal state
  const [showImportModal, setShowImportModal] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [stokEntryMode, setStokEntryMode] = useState<"manual" | "po">("manual");
  const [poOptions, setPoOptions] = useState<any[]>([]);
  const [poOptionsLoading, setPoOptionsLoading] = useState(false);
  const [poOptionsError, setPoOptionsError] = useState<string | null>(null);
  const [selectedPoId, setSelectedPoId] = useState<string>("");
  const [poReceiveRows, setPoReceiveRows] = useState<
    {
      item_id: string;
      item_name: string;
      qty_ordered: number;
      qty_received: number;
      unit_cost: number;
      purchase_order_item_id: string;
    }[]
  >([]);
  const [rowSupplierOptions, setRowSupplierOptions] = useState<any[][]>([]);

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

  const handleImportFile = (file: File) => {
    if (!file.name.toLowerCase().endsWith(".xlsx")) {
      alert("Hanya file Excel (.xlsx) yang diperbolehkan");
      return;
    }

    setImportError(null);
    setImportFile(file);
  };

  // Generate template Excel stok masuk dengan format:
  // Header: Nama Prod, Jumlah, Satuan, Supplier, Harga Beli
  // Baris-baris berikutnya terisi nama produk, satuan, dan harga beli awal (base_cost)
  // Area "Catatan" disediakan terpisah di bawah tabel (merge beberapa sel)
  const handleDownloadTemplate = () => {
    try {
      if (!items || items.length === 0) {
        alert(
          "Data barang gudang belum tersedia. Pastikan master barang sudah terisi terlebih dahulu."
        );
        return;
      }

      const header = [
        "Nama Produk",
        "Jumlah",
        "Satuan",
        "Supplier",
        "Harga Beli",
      ];

      const rowsAoA = items.map((it) => {
        const existingBaseCost = (it as any)?.base_cost;
        const hasBaseCost =
          existingBaseCost !== null &&
          existingBaseCost !== undefined &&
          !isNaN(Number(existingBaseCost)) &&
          Number(existingBaseCost) > 0;

        return [
          it.item_name || "",
          "", // Jumlah diisi manual saat import
          it.unit_name || "",
          "", // Supplier diisi manual / disesuaikan saat import
          hasBaseCost ? Number(existingBaseCost) : "", // Harga Beli default dari master gudang jika sudah ada
        ];
      });

      const worksheet = XLSX.utils.aoa_to_sheet([header, ...rowsAoA]);

      // Tambahkan area catatan di bawah tabel utama: 2 kolom (A-B) dan beberapa baris
      const totalRows = 1 + rowsAoA.length; // 1 header + N baris data
      const startNoteRow = totalRows + 2; // sisakan 1 baris kosong
      const endNoteRow = startNoteRow + 2; // total 3 baris untuk catatan

      // Label "Catatan" di sel A{startNoteRow}
      const noteCellRef = `A${startNoteRow}`;
      (worksheet as any)[noteCellRef] = {
        t: "s",
        v: "Catatan",
      };

      // Merge area beberapa baris x 2 kolom (A{startNoteRow}:B{endNoteRow}) untuk catatan bebas
      const merges = (worksheet as any)["!merges"] || [];
      merges.push({
        s: { r: startNoteRow - 1, c: 0 }, // A{startNoteRow}
        e: { r: endNoteRow - 1, c: 1 },   // B{endNoteRow}
      });
      (worksheet as any)["!merges"] = merges;

      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, "Template");

      XLSX.writeFile(workbook, "Template Stok Masuk.xlsx");
    } catch (err) {
      console.error("Gagal membuat template stok masuk:", err);
      alert("Gagal membuat template stok masuk. Silakan coba lagi.");
    }
  };

  // (Legacy) Simpan nama gudang terakhir ke localStorage untuk keperluan lain
  useEffect(() => {
    try {
      const saved =
        typeof window !== "undefined"
          ? localStorage.getItem("warehouseName")
          : null;
      if (saved) {
        setOriginWarehouse(saved);
      }
    } catch {}
  }, []);

  // Ambil warehouse_id aktif untuk user ini dari /api/warehouse/admin
  useEffect(() => {
    const loadWarehouseForUser = async () => {
      try {
        const res = await fetch("/api/warehouse/admin");
        const json = await res.json().catch(() => null);
        const rows = json?.data || json;
        if (Array.isArray(rows) && rows.length > 0) {
          const first = rows[0];
          const wid = first?.warehouse_id || first?.id || null;
          if (wid) {
            setWarehouseId(String(wid));
          }
        }
      } catch (e) {
        console.error("Failed to load warehouse for stok-masuk:", e);
      }
    };

    loadWarehouseForUser();
  }, []);

  // Sinkronkan nama gudang origin dari activeWarehouseId (jika sudah pernah disimpan)
  useEffect(() => {
    if (!activeWarehouseId) return;
    try {
      if (typeof window !== "undefined") {
        const savedName = localStorage.getItem("warehouseName");
        if (savedName) {
          setOriginWarehouse(savedName);
        }
      }
    } catch {}
  }, [activeWarehouseId]);

  useEffect(() => {
    if (!activeWarehouseId) return;
    const loadItems = async () => {
      try {
        const res = await fetch(
          `/api/warehouse/warehouse-item?warehouse_id=${encodeURIComponent(activeWarehouseId)}`,
          { cache: "no-store" }
        );
        if (!res.ok) return;
        const data = await res.json();
        if (data && data.success && Array.isArray(data.data)) {
          setItems(data.data as WarehouseItem[]);
        }
      } catch {}
    };

    loadItems();
  }, [activeWarehouseId]);

  // Muat daftar supplier untuk dipilih di drawer + Barang
  useEffect(() => {
    const loadSuppliers = async () => {
      try {
        const res = await fetch("/api/supplier");
        if (!res.ok) return;
        const json = await res.json().catch(() => null);
        const list = Array.isArray(json?.data) ? json.data : Array.isArray(json) ? json : [];
        setSuppliers(list);
      } catch {}
    };

    loadSuppliers();
  }, []);

  // (Opsional) Jika nanti ingin menampilkan transaksi keluar lagi,
  // logic pemuatan dari /api/warehouse-transaction-history bisa dikembalikan di sini.

  // Muat transaksi masuk (supplier -> gudang) dari goods_receipt + goods_receipt_item
  useEffect(() => {
    const loadGoodsReceipts = async () => {
      try {
        setTransactionsLoading(true);

        const res = await fetch("/api/goods-receipt");
        if (!res.ok) return;
        const receipts = await res.json();
        if (!Array.isArray(receipts)) return;

        // Ambil goods_receipt yang berasal dari:
        // - import Excel
        // - input manual gudang dari halaman Data Barang (+ Barang)
        // - stok masuk manual dari halaman ini (status 'received' dengan note apapun)
        const relevantReceipts = (receipts as any[]).filter((gr) => {
          if (activeWarehouseId && (gr as any).warehouse_id !== activeWarehouseId) {
            return false;
          }
          const status = (gr as any).status || "";
          const note = (gr as any).note || "";

          const isImportExcel =
            status === "import_excel" ||
            (typeof note === "string" && note.includes("Import Excel Data Barang"));

          const isManualInitialStock =
            status === "manual" &&
            typeof note === "string" &&
            note.includes("Input awal gudang");

          // Transaksi stok masuk manual dari drawer + Barang halaman ini
          // Sekarang menggunakan status 'received' dengan note bebas
          const isManualStokMasuk =
            status === "manual_stok_masuk" ||
            status === "received" ||
            (typeof note === "string" && note.includes("Stok Masuk Manual"));

          return isImportExcel || isManualInitialStock || isManualStokMasuk;
        });

        const mappedReceipts: WarehouseTransaction[] = [];

        for (const gr of relevantReceipts as any[]) {
          const itemsRes = await fetch(
            `/api/goods-receipt-item?goods_receipt_id=${gr.id}`
          );
          let items: WarehouseTransactionItem[] = [];
          let totalQty = 0;
          let batchNumber = "";

          if (itemsRes.ok) {
            const rows = await itemsRes.json();
            if (Array.isArray(rows)) {
              items = rows.map((row: any) => {
                const qty = Number(row.qty || 0);
                totalQty += qty;
                if (!batchNumber && row.batch_number) {
                  batchNumber = String(row.batch_number);
                }
                return {
                  item_id: row.item_id ?? null,
                  item_name: row.item_name ?? null,
                  qty,
                  unit_id: null,
                  unit_name: row.unit_name ?? null,
                  unit_price:
                    row.unit_cost !== undefined && row.unit_cost !== null
                      ? Number(row.unit_cost)
                      : null,
                  total_price: null,
                  warehouse_item_id: null,
                  transfer_price: null,
                  // tambahan untuk tampilan detail
                  sku:
                    (row.item_sku as string | null) ??
                    (row.sku as string | null) ??
                    null,
                  safety_stock:
                    row.safety_stock !== undefined &&
                    row.safety_stock !== null
                      ? Number(row.safety_stock)
                      : null,
                } as WarehouseTransactionItem & {
                  sku?: string | null;
                  safety_stock?: number | null;
                };
              }) as WarehouseTransactionItem[];
            }
          }

          // Lewati goods_receipt yang tidak punya item
          if (!items || items.length === 0) {
            continue;
          }

          mappedReceipts.push({
            id: gr.id,
            warehouse_id: (gr as any).warehouse_id ?? null,
            warehouse_name: (gr as any).warehouse_name ?? null,
            supplier_name: (gr as any).supplier_name ?? null,
            invoice_number: (gr as any).invoice_number ?? null,
            created_at: gr.received_at || gr.created_at,
            total_amount: totalQty,
            items,
            type: "masuk",
            batchCode: batchNumber || "",
            note: (gr as any).note ?? null,
          });
        }

        // Saat ini kita hanya butuh transaksi masuk dari import Excel.
        // Gunakan batchCode yang diambil dari batch_number di goods_receipt_item.
        setTransactions(mappedReceipts);
      } catch {
      } finally {
        setTransactionsLoading(false);
      }
    };

    loadGoodsReceipts();
  }, [activeWarehouseId]);

  useEffect(() => {
    const loadPoOptions = async () => {
      if (!isAddItemModalOpen || stokEntryMode !== "po") return;

      try {
        setPoOptionsLoading(true);
        setPoOptionsError(null);
        const params = new URLSearchParams();
        const wid = activeWarehouseId || warehouseId;
        if (wid) params.set("warehouse_id", wid);
        params.set("status", "sent,partial_received");
        const res = await fetch(`/api/warehouse/purchase-orders?${params.toString()}`);
        const json = await res.json().catch(() => null);
        if (!res.ok || json?.success === false) {
          throw new Error(json?.message || `HTTP ${res.status}`);
        }
        const data: any[] = Array.isArray(json?.data) ? json.data : [];
        setPoOptions(data);
      } catch (e: any) {
        console.error("Gagal memuat daftar PO untuk stok masuk", e);
        setPoOptions([]);
        setPoOptionsError(e?.message || "Gagal memuat daftar PO");
      } finally {
        setPoOptionsLoading(false);
      }
    };

    loadPoOptions();
  }, [isAddItemModalOpen, stokEntryMode, warehouseId]);

  const handleSort = (
    field: "code" | "item" | "date" | "warehouse" | "total"
  ) => {
    if (sortField !== field) {
      setSortField(field);
      setSortDirection("asc");
      return;
    }

    setSortDirection((prev) => {
      if (prev === "asc") return "desc";
      if (prev === "desc") return "none";
      return "asc";
    });
  };

  const getSortIcon = (
    field: "code" | "item" | "date" | "warehouse" | "total"
  ) => {
    if (sortField !== field || sortDirection === "none") return "⇅";
    if (sortDirection === "asc") return "↑";
    return "↓";
  };

  // Hitung ulang total per baris saat qty atau harga beli berubah
  useEffect(() => {
    setRows((prev) =>
      prev.map((row) => ({
        ...row,
        total_price:
          row.qty > 0 && row.purchase_price > 0
            ? row.qty * row.purchase_price
            : 0,
      }))
    );
  }, []);

  const handleCloseTransfer = () => {
    setTransferItems([]);
    setDestinationWarehouseId("");
    setIsTransferMode(false);
  };

  const handleOpenAddItemModal = () => {
    setIsAddItemModalOpen(true);
  };

  // Saat drawer tambah stok dibuka, refresh master barang gudang agar harga beli (base_cost)
  // selalu menggunakan data terbaru dari gudang aktif.
  useEffect(() => {
    const wid = activeWarehouseId || warehouseId;
    if (!isAddItemModalOpen || !wid) return;

    const refreshItems = async () => {
      try {
        const res = await fetch(
          `/api/warehouse/warehouse-item?warehouse_id=${encodeURIComponent(wid)}`,
          { cache: "no-store" }
        );
        if (!res.ok) return;
        const data = await res.json().catch(() => null as any);
        if (data && data.success && Array.isArray(data.data)) {
          setItems(data.data as WarehouseItem[]);
        }
      } catch {}
    };

    refreshItems();
  }, [isAddItemModalOpen, activeWarehouseId, warehouseId]);

  const handleCloseAddItemModal = () => {
    // Optional: reset ke satu baris kosong saat drawer ditutup
    setRows([
      {
        item_id: null,
        item_name: null,
        unit_name: null,
        qty: 0,
        purchase_price: 0,
        total_price: 0,
        supplier_id: null,
      },
    ]);
    setRowSearch([""]);
    setRowShowDropdown([false]);
    setRowSupplierOptions([]);
    setManualNote("");
    setStokEntryMode("manual");
    setSelectedPoId("");
    setPoReceiveRows([]);
    setIsAddItemModalOpen(false);
  };

  const handleAddRow = () => {
    setRows((prev) => [
      ...prev,
      {
        item_id: null,
        item_name: null,
        unit_name: null,
        qty: 0,
        purchase_price: 0,
        total_price: 0,
        supplier_id: null,
      },
    ]);
    setRowSearch((prev) => [...prev, ""]);
    setRowShowDropdown((prev) => [...prev, false]);
    setRowSupplierOptions((prev) => [...prev, []]);
  };

  const handleRemoveRow = (index: number) => {
    setRows((prev) => prev.filter((_, i) => i !== index));
    setRowSearch((prev) => prev.filter((_, i) => i !== index));
    setRowShowDropdown((prev) => prev.filter((_, i) => i !== index));
    setRowSupplierOptions((prev) => prev.filter((_, i) => i !== index));
  };

  const updateRow = (index: number, patch: Partial<StokMasukRow>) => {
    setRows((prev) => {
      const next = [...prev];
      next[index] = {
        ...next[index],
        ...patch,
      };
      // Recompute total for that row
      const r = next[index];
      next[index] = {
        ...r,
        total_price:
          (patch.qty !== undefined || patch.purchase_price !== undefined)
            ? ((patch.qty ?? r.qty) || 0) * ((patch.purchase_price ?? r.purchase_price) || 0)
            : r.total_price,
      };
      return next;
    });
  };

  const loadSuppliersForItem = async (itemId: string, rowIndex: number) => {
    try {
      const res = await fetch(`/api/warehouse/supplier-items?item_id=${encodeURIComponent(itemId)}`);
      const json = await res.json().catch(() => null as any);
      if (!res.ok || json?.success === false) {
        throw new Error(json?.message || `HTTP ${res.status}`);
      }
      const data: any[] = Array.isArray(json?.data) ? json.data : [];
      setRowSupplierOptions((prev) => {
        const next = [...prev];
        next[rowIndex] = data.map((row) => ({ id: row.supplier_id, name: row.supplier_name }));
        return next;
      });
    } catch (e) {
      console.error("Gagal memuat supplier untuk item", itemId, e);
      setRowSupplierOptions((prev) => {
        const next = [...prev];
        next[rowIndex] = [];
        return next;
      });
    }
  };

  const saveRows = async (sourceRows: StokMasukRow[]) => {
    try {
      // Hanya baris yang punya item, nama, qty > 0 yang diproses
      const validRows = sourceRows.filter(
        (r) => r.item_id && r.item_name && r.qty > 0
      );
      if (validRows.length === 0) {
        setIsAddItemModalOpen(false);
        return;
      }

      // Pastikan setiap baris valid punya supplier
      const rowsMissingSupplier = validRows.filter(
        (r) => !r.supplier_id || r.supplier_id === ""
      );
      if (rowsMissingSupplier.length > 0) {
        window.alert("Setiap baris yang punya barang & qty wajib memilih supplier.");
        return;
      }

      // Group baris per supplier_id
      const rowsBySupplier = new Map<string, StokMasukRow[]>();
      for (const row of validRows) {
        const sid = row.supplier_id as string;
        const existing = rowsBySupplier.get(sid) || [];
        existing.push(row);
        rowsBySupplier.set(sid, existing);
      }

      // Generate satu invoice_number untuk seluruh batch simpan ini
      const randomSuffix = String(Math.floor(10000 + Math.random() * 90000));
      const invoiceNumber = `INV-${randomSuffix}`;

      // Untuk setiap supplier, buat goods_receipt sendiri dan detail itemnya,
      // tetapi semua menggunakan invoice_number yang sama
      for (const [supplierId, supplierRows] of Array.from(rowsBySupplier.entries())) {
        // Gabungkan qty per item_id untuk supplier ini
        const perItemMap = new Map<
          string,
          { item_name: string; totalQty: number; purchase_price: number }
        >();

        for (const row of supplierRows) {
          if (!row.item_id || !row.item_name) continue;
          const key = row.item_id;
          const existing = perItemMap.get(key);
          const qtyToAdd = Number(row.qty) || 0;
          const price = Number(row.purchase_price) || 0;

          if (!existing) {
            perItemMap.set(key, {
              item_name: row.item_name,
              totalQty: qtyToAdd,
              purchase_price: price,
            });
          } else {
            perItemMap.set(key, {
              item_name: existing.item_name,
              totalQty: existing.totalQty + qtyToAdd,
              // Jika ada beberapa baris untuk item yang sama, pakai harga beli terakhir
              purchase_price: price || existing.purchase_price,
            });
          }
        }

        if (perItemMap.size === 0) {
          continue;
        }

        const grBody = {
          warehouse_id: activeWarehouseId || warehouseId || null,
          supplier_id: supplierId,
          invoice_number: invoiceNumber,
          received_at: new Date().toISOString(),
          status: "received",
          note:
            manualNote && manualNote.trim().length > 0
              ? manualNote.trim()
              : "Stok Masuk Manual dari halaman Stok Masuk",
          source_type: "MANUAL",
          purchase_order_id: null,
        };

        const grRes = await fetch("/api/warehouse/stok-masuk", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(grBody),
        });

        if (!grRes.ok) {
          const txt = await grRes.text().catch(() => "");
          console.error("Gagal membuat goods_receipt:", txt);
          window.alert(
            "Gagal membuat header stok masuk (goods_receipt) untuk salah satu supplier. Coba lagi."
          );
          return;
        }

        const grJson = await grRes.json().catch(() => null as any);
        const goodsReceiptId = grJson?.id as string | undefined;
        if (!goodsReceiptId) {
          window.alert(
            "Gagal mendapatkan ID goods_receipt dari server untuk salah satu supplier."
          );
          return;
        }

        // 2) Untuk tiap item: update stok dan buat goods_receipt_item.
        //    base_cost (harga beli master) hanya diisi sekali saat awal barang diinput.
        for (const [itemId, info] of Array.from(perItemMap.entries())) {
          const current = items.find((it) => it.item_id === itemId);
          const currentQty = Number(current?.qty ?? 0) || 0;
          const newQty = currentQty + info.totalQty;

          // Cek apakah barang ini sudah punya HARGA BELI (base_cost saja)
          const existingBaseCost = (current as any)?.base_cost ?? null;
          const hasExistingBaseCost =
            existingBaseCost !== null &&
            existingBaseCost !== undefined &&
            !isNaN(Number(existingBaseCost)) &&
            Number(existingBaseCost) > 0;

          const payload: any = {
            id: itemId,
            name: info.item_name,
            // Set stok baru = stok lama + stok tambahan dari drawer
            qty: newQty,
            warehouse_id: activeWarehouseId || warehouseId || null,
          };

          // Hanya set base_cost jika barang belum punya harga beli sebelumnya
          if (!hasExistingBaseCost && info.purchase_price > 0) {
            payload.base_cost = info.purchase_price;
          }

          await fetch("/api/warehouse/warehouse-item", {
            method: "PUT",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify(payload),
          });

          // Buat detail goods_receipt_item
          await fetch("/api/goods-receipt-item", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              goods_receipt_id: goodsReceiptId,
              item_id: itemId,
              qty: info.totalQty,
              unit_cost:
                info.purchase_price > 0 ? info.purchase_price : existingBaseCost,
              batch_number: null,
              purchase_order_item_id: null,
            }),
          });
        }
      }

      handleCloseAddItemModal();
      try {
        const res = await fetch("/api/goods-receipt");
        if (res.ok) {
          const receipts = await res.json();
          if (Array.isArray(receipts)) {
            const relevantReceipts = (receipts as any[]).filter((gr) => {
              if (activeWarehouseId && (gr as any).warehouse_id !== activeWarehouseId) {
                return false;
              }
              const status = (gr as any).status || "";
              const note = (gr as any).note || "";

              const isImportExcel =
                status === "import_excel" ||
                (typeof note === "string" && note.includes("Import Excel Data Barang"));

              const isManualInitialStock =
                status === "manual" &&
                typeof note === "string" &&
                note.includes("Input awal gudang");

              const isPoStokMasuk =
                typeof note === "string" && note.includes("Stok Masuk dari PO");

              const isManualStokMasuk =
                status === "manual_stok_masuk" ||
                status === "received" ||
                (typeof note === "string" && note.includes("Stok Masuk Manual")) ||
                isPoStokMasuk;

              return isImportExcel || isManualInitialStock || isManualStokMasuk;
            });

            const mappedReceipts: WarehouseTransaction[] = [];

            for (const gr of relevantReceipts as any[]) {
              const itemsRes = await fetch(
                `/api/goods-receipt-item?goods_receipt_id=${gr.id}`
              );
              let items: WarehouseTransactionItem[] = [];
              let totalQty = 0;
              let batchNumber = "";

              if (itemsRes.ok) {
                const rows = await itemsRes.json();
                if (Array.isArray(rows)) {
                  items = rows.map((row: any) => {
                    const qty = Number(row.qty || 0);
                    totalQty += qty;
                    if (!batchNumber && row.batch_number) {
                      batchNumber = String(row.batch_number);
                    }
                    return {
                      item_id: row.item_id ?? null,
                      item_name: row.item_name ?? null,
                      qty,
                      unit_id: null,
                      unit_name: row.unit_name ?? null,
                      unit_price:
                        row.unit_cost !== undefined && row.unit_cost !== null
                          ? Number(row.unit_cost)
                          : null,
                      total_price: null,
                      warehouse_item_id: null,
                      transfer_price: null,
                      sku:
                        (row.item_sku as string | null) ??
                        (row.sku as string | null) ??
                        null,
                      safety_stock:
                        row.safety_stock !== undefined &&
                        row.safety_stock !== null
                          ? Number(row.safety_stock)
                          : null,
                    } as WarehouseTransactionItem & {
                      sku?: string | null;
                      safety_stock?: number | null;
                    };
                  }) as WarehouseTransactionItem[];
                }
              }

              if (!items || items.length === 0) {
                continue;
              }

              mappedReceipts.push({
                id: gr.id,
                warehouse_id: (gr as any).warehouse_id ?? null,
                warehouse_name: (gr as any).warehouse_name ?? null,
                supplier_name: (gr as any).supplier_name ?? null,
                invoice_number: (gr as any).invoice_number ?? null,
                created_at: gr.received_at || gr.created_at,
                total_amount: totalQty,
                items,
                type: "masuk",
                batchCode: batchNumber || "",
                note: (gr as any).note ?? null,
              });
            }

            setTransactions(mappedReceipts);
          }
        }
      } catch {}
    } catch (err) {
      console.error("Error saving purchase prices & stock:", err);
      window.alert("Gagal menyimpan data stok masuk. Coba lagi.");
    }
  };

  const handleSaveRows = async () => {
    await saveRows(rows);
  };

  const handleSaveFromPo = async () => {
    if (!selectedPoId || poReceiveRows.length === 0) {
      window.alert("Pilih PO terlebih dahulu dan isi Qty Received.");
      return;
    }

    const invalidCostRows = poReceiveRows
      .filter((r) => r.qty_received > 0)
      .filter((r) => !Number.isFinite(Number(r.unit_cost)) || Number(r.unit_cost) <= 0);
    if (invalidCostRows.length > 0) {
      window.alert(
        "Harga Beli wajib diisi untuk item yang diterima. Periksa item:\n- " +
          invalidCostRows.map((r) => r.item_name).join("\n- ")
      );
      return;
    }

    const po = poOptions.find((p) => p.id === selectedPoId);
    const effectiveSupplierId: string | null = po?.supplier_id ? String(po.supplier_id) : null;

    try {
      const grBody = {
        warehouse_id: activeWarehouseId || warehouseId || null,
        supplier_id: effectiveSupplierId,
        purchase_order_id: selectedPoId,
        source_type: "PO",
        invoice_number: po?.po_number || null,
        received_at: new Date().toISOString(),
        status: "received",
        note:
          manualNote && manualNote.trim().length > 0
            ? manualNote.trim()
            : `Stok Masuk dari PO ${po?.po_number || ""}`.trim(),
      };

      const grRes = await fetch("/api/warehouse/stok-masuk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(grBody),
      });

      if (!grRes.ok) {
        const txt = await grRes.text().catch(() => "");
        console.error("Gagal membuat goods_receipt dari PO:", txt);
        window.alert("Gagal membuat header stok masuk dari PO.");
        return;
      }

      const grJson = await grRes.json().catch(() => null as any);
      const goodsReceiptId = grJson?.id as string | undefined;
      if (!goodsReceiptId) {
        window.alert("Gagal mendapatkan ID goods_receipt dari server untuk PO.");
        return;
      }

      const itemsToSave = poReceiveRows.filter((r) => r.qty_received > 0);
      for (const row of itemsToSave) {
        // 1) Simpan detail barang yang diterima ke goods_receipt_item
        await fetch("/api/goods-receipt-item", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            goods_receipt_id: goodsReceiptId,
            item_id: row.item_id,
            qty: row.qty_received,
            unit_cost: Number(row.unit_cost) || null,
            batch_number: null,
            purchase_order_item_id: row.purchase_order_item_id,
          }),
        });

        // 2) Update stok gudang (warehouse_item.qty) untuk item ini
        try {
          const current = items.find((it) => it.item_id === row.item_id);
          const currentQty = Number(current?.qty ?? 0) || 0;
          const newQty = currentQty + Number(row.qty_received || 0);

          await fetch("/api/warehouse/warehouse-item", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              id: row.item_id,
              name: (current as any)?.item_name ?? row.item_name,
              qty: newQty,
              warehouse_id: activeWarehouseId || warehouseId || null,
            }),
          });
        } catch (e) {
          console.error("Gagal mengupdate stok gudang untuk item dari PO", row.item_id, e);
        }
      }

      // Recompute status purchase order setelah semua item dari PO disimpan
      try {
        await fetch("/api/warehouse/order-supplier-list", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ purchase_order_id: selectedPoId }),
        });
      } catch (e) {
        console.error("Gagal memperbarui status purchase order setelah stok masuk dari PO", e);
      }

      // Tampilkan popup sukses dan tutup panel input dari PO
      handleCloseAddItemModal();
      setShowPoSuccessModal(true);

      // 3) Refresh data stok gudang di state items agar tampilan lain ikut ter-update
      try {
        const resItems = activeWarehouseId
          ? await fetch(
              `/api/warehouse/warehouse-item?warehouse_id=${encodeURIComponent(
                activeWarehouseId
              )}`,
              { cache: "no-store" }
            )
          : await fetch("/api/warehouse/warehouse-item", { cache: "no-store" });
        if (resItems.ok) {
          const data = await resItems.json().catch(() => null as any);
          if (data && data.success && Array.isArray(data.data)) {
            setItems(data.data as WarehouseItem[]);
          }
        }
      } catch (e) {
        console.error("Gagal me-refresh data stok gudang setelah stok masuk dari PO", e);
      }

      // 4) Reload histori goods_receipt agar tabel Stok Masuk di atas ikut ter-update
      try {
        const res = await fetch("/api/goods-receipt");
        if (res.ok) {
          const receipts = await res.json();
          if (Array.isArray(receipts)) {
            const relevantReceipts = (receipts as any[]).filter((gr) => {
              const status = (gr as any).status || "";
              const note = (gr as any).note || "";

              const isImportExcel =
                status === "import_excel" ||
                (typeof note === "string" && note.includes("Import Excel Data Barang"));

              const isManualInitialStock =
                status === "manual" &&
                typeof note === "string" &&
                note.includes("Input awal gudang");

              const isManualStokMasuk =
                status === "manual_stok_masuk" ||
                status === "received" ||
                (typeof note === "string" && note.includes("Stok Masuk Manual"));

              return isImportExcel || isManualInitialStock || isManualStokMasuk;
            });

            const mappedReceipts: WarehouseTransaction[] = [];

            for (const gr of relevantReceipts as any[]) {
              const itemsRes = await fetch(
                `/api/goods-receipt-item?goods_receipt_id=${gr.id}`
              );
              let items: WarehouseTransactionItem[] = [];
              let totalQty = 0;
              let batchNumber = "";

              if (itemsRes.ok) {
                const rows = await itemsRes.json();
                if (Array.isArray(rows)) {
                  items = rows.map((row: any) => {
                    const qty = Number(row.qty || 0);
                    totalQty += qty;
                    if (!batchNumber && row.batch_number) {
                      batchNumber = String(row.batch_number);
                    }
                    return {
                      item_id: row.item_id ?? null,
                      item_name: row.item_name ?? null,
                      qty,
                      unit_id: null,
                      unit_name: row.unit_name ?? null,
                      unit_price:
                        row.unit_cost !== undefined && row.unit_cost !== null
                          ? Number(row.unit_cost)
                          : null,
                      total_price: null,
                      warehouse_item_id: null,
                      transfer_price: null,
                      sku:
                        (row.item_sku as string | null) ??
                        (row.sku as string | null) ??
                        null,
                      safety_stock:
                        row.safety_stock !== undefined &&
                        row.safety_stock !== null
                          ? Number(row.safety_stock)
                          : null,
                    } as WarehouseTransactionItem & {
                      sku?: string | null;
                      safety_stock?: number | null;
                    };
                  }) as WarehouseTransactionItem[];
                }
              }

              if (!items || items.length === 0) {
                continue;
              }

              mappedReceipts.push({
                id: gr.id,
                warehouse_id: (gr as any).warehouse_id ?? null,
                warehouse_name: (gr as any).warehouse_name ?? null,
                supplier_name: (gr as any).supplier_name ?? null,
                invoice_number: (gr as any).invoice_number ?? null,
                created_at: gr.received_at || gr.created_at,
                total_amount: totalQty,
                items,
                type: "masuk",
                batchCode: batchNumber || "",
                note: (gr as any).note ?? null,
              });
            }

            setTransactions(mappedReceipts);
          }
        }
      } catch (e) {
        console.error("Gagal me-refresh histori goods_receipt setelah stok masuk dari PO", e);
      }
    } catch (e) {
      console.error("Error menyimpan stok masuk dari PO", e);
      window.alert("Terjadi kesalahan saat menyimpan stok masuk dari PO.");
    }
  };

  const now = typeof window !== "undefined" ? new Date() : new Date();
  const msPerDay = 24 * 60 * 60 * 1000;
  const maxAgeMs = dateRange > 0 ? dateRange * msPerDay : null;

  // Hanya tampilkan transaksi masuk
  const filteredTransactions = transactions.filter((tx) => {
    if (tx.type !== "masuk") return false;
    if (!tx.created_at) return false;

    // Filter berdasarkan warehouse_id jika ada warehouse aktif
    // Jika activeWarehouseId sudah diketahui, hanya tampilkan transaksi
    // yang warehouse_id-nya persis sama. Transaksi tanpa warehouse_id
    // (null/undefined) tidak ditampilkan di gudang mana pun.
    if (activeWarehouseId && tx.warehouse_id !== activeWarehouseId) {
      return false;
    }

    // Filter berdasarkan rentang tanggal
    const txTime = new Date(tx.created_at).getTime();
    const ageMs = now.getTime() - txTime;
    if (maxAgeMs !== null && ageMs > maxAgeMs) return false;

    // Filter berdasarkan search (invoice atau nama supplier)
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;

    const invoice = (tx.invoice_number || "").toLowerCase();
    const supplier = (tx.supplier_name || "").toLowerCase();

    return invoice.includes(q) || supplier.includes(q);
  });

  const sortedTransactions = [...filteredTransactions].sort((a, b) => {
    if (!sortField || sortDirection === "none") return 0;

    let cmp = 0;

    if (sortField === "code") {
      const aCode =
        a.items && a.items.length > 0 && a.items[0].item_id
          ? a.items[0].item_id
          : "";
      const bCode =
        b.items && b.items.length > 0 && b.items[0].item_id
          ? b.items[0].item_id
          : "";
      cmp = aCode.localeCompare(bCode);
    } else if (sortField === "item") {
      const aName =
        a.items && a.items.length > 0 && a.items[0].item_name
          ? a.items[0].item_name
          : "";
      const bName =
        b.items && b.items.length > 0 && b.items[0].item_name
          ? b.items[0].item_name
          : "";
      cmp = aName.localeCompare(bName, "id-ID");
    } else if (sortField === "date") {
      const aTime = a.created_at ? new Date(a.created_at).getTime() : 0;
      const bTime = b.created_at ? new Date(b.created_at).getTime() : 0;
      cmp = aTime - bTime;
    } else if (sortField === "warehouse") {
      const aName = a.warehouse_name || "";
      const bName = b.warehouse_name || "";
      cmp = aName.localeCompare(bName, "id-ID");
    } else if (sortField === "total") {
      const aTotal = a.total_amount ?? 0;
      const bTotal = b.total_amount ?? 0;
      cmp = aTotal - bTotal;
    }

    return sortDirection === "desc" ? -cmp : cmp;
  });

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-4">
      {/* Header utama */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between w-full">
        <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3 w-full sm:w-auto min-w-0">
          <div className="text-lg sm:text-xl font-semibold text-black truncate max-w-full">
            Stok Masuk
          </div>
          <input
            type="text"
            className="h-8 w-full sm:w-56 px-2 rounded-lg border border-gray-300 bg-white text-xs sm:text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            placeholder="Cari invoice / supplier"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

      {/* Import Excel Modal */}
      {showImportModal && (
        <div
          className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4"
          onClick={() => {
            setShowImportModal(false);
            setImportFile(null);
            setIsDragging(false);
            setImportError(null);
          }}
        >
          <div
            className="bg-white rounded-lg max-w-md w-full shadow-lg"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-gray-200 flex items-center justify-between">
              <h3 className="text-sm sm:text-base font-semibold text-gray-900">
                Import Stok Masuk
              </h3>
              <button
                onClick={() => {
                  setShowImportModal(false);
                  setImportFile(null);
                  setIsDragging(false);
                  setImportError(null);
                }}
                className="text-gray-400 hover:text-red-600"
              >
                <svg
                  className="w-5 h-5"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M6 18L18 6M6 6l12 12"
                  />
                </svg>
              </button>
            </div>

            <div className="px-5 py-4 space-y-4 text-sm text-gray-700">
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragging(false);

                  const file = e.dataTransfer.files?.[0];
                  if (file) {
                    handleImportFile(file);
                  }
                }}
                className={`border-2 border-dashed rounded-lg p-6 text-center cursor-pointer transition
                  ${
                    isDragging
                      ? "border-blue-500 bg-blue-50"
                      : "border-gray-300 hover:border-blue-400"
                  }`}
                onClick={() => document.getElementById("stok-masuk-input")?.click()}
              >
                <input
                  id="stok-masuk-input"
                  type="file"
                  accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      handleImportFile(file);
                    }
                  }}
                />

                <div className="flex flex-col items-center gap-2 text-sm text-gray-600">
                  {importFile ? (
                    <span className="font-semibold text-blue-600">
                      {importFile.name}
                    </span>
                  ) : (
                    <>
                      <span className="font-semibold">
                        Drag & drop file Excel di sini
                      </span>
                      <span className="text-xs text-gray-400">
                        atau klik untuk pilih file
                      </span>
                    </>
                  )}

                  {/* Modal sukses stok masuk dari PO */}
                  {showPoSuccessModal && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
                      <div className="bg-white rounded-lg shadow-lg max-w-sm w-full mx-4">
                        <div className="px-4 py-3 border-b flex justify-between items-center">
                          <h2 className="text-sm sm:text-base font-semibold text-gray-800">Berhasil</h2>
                        </div>
                        <div className="px-4 py-4 text-xs sm:text-sm text-gray-700">
                          <p>Stok masuk dari PO berhasil dicatat.</p>
                        </div>
                        <div className="px-4 py-3 border-t flex justify-end">
                          <button
                            type="button"
                            className="px-4 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-semibold"
                            onClick={() => setShowPoSuccessModal(false)}
                          >
                            Tutup
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {importError && (
                <p className="mt-2 text-xs text-red-600 px-1">
                  {importError}
                </p>
              )}

              <div className="mt-4 mb-4 rounded-lg px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <button
                  type="button"
                  onClick={handleDownloadTemplate}
                  className="inline-flex items-center justify-center px-4 py-2 rounded-full bg-green-500 hover:bg-green-600 text-white text-xs sm:text-sm font-semibold whitespace-nowrap"
                >
                  Download Template Stok Masuk
                </button>
              </div>
            </div>

            <div className="px-5 py-3 border-t border-gray-200 flex justify-end gap-2">
              <button
                onClick={() => {
                  setShowImportModal(false);
                  setImportFile(null);
                  setIsDragging(false);
                  setImportError(null);
                }}
                className="px-3 py-1.5 rounded-md text-xs font-semibold text-gray-700 bg-gray-100 hover:bg-gray-200"
              >
                Tutup
              </button>
              <button
                onClick={async () => {
                  if (!importFile) return;

                  try {
                    const formData = new FormData();
                    formData.append("file", importFile);

                    const res = await fetch("/api/warehouse/stok-masuk", {
                      method: "POST",
                      body: formData,
                    });

                    const json = await res.json().catch(() => null);

                    if (!res.ok || json?.success === false) {
                      const msg =
                        json?.message ||
                        json?.error ||
                        "Import stok masuk gagal. Periksa format file Anda.";
                      setImportError(msg);
                      window.alert(msg);
                      return;
                    }

                    const importedRows: any[] = Array.isArray(json?.rows)
                      ? json.rows
                      : [];

                    if (!importedRows.length) {
                      window.alert(
                        "File import stok masuk berhasil dibaca, tetapi tidak ada baris data yang valid."
                      );
                      return;
                    }

                    const mappedRows: StokMasukRow[] = [];
                    let unmatchedCount = 0;

                    for (const r of importedRows) {
                      const namaProduk = (r.nama_produk ?? "")
                        .toString()
                        .trim();
                      const qty = Number(r.jumlah ?? 0) || 0;
                      const supplierRaw = (r.supplier ?? "").toString().trim();
                      const hargaBeliRaw = Number(r.harga_beli ?? 0) || 0;
                      const hasAnyDetail =
                        qty > 0 || supplierRaw.length > 0 || hargaBeliRaw > 0;

                      if (!namaProduk || !hasAnyDetail) {
                        continue;
                      }

                      const foundItem = items.find((it) =>
                        (it.item_name || "")
                          .toString()
                          .trim()
                          .toLowerCase()
                          .includes(namaProduk.toLowerCase())
                      );

                      if (!foundItem) {
                        unmatchedCount++;
                        continue;
                      }

                      const existingBaseCost = (foundItem as any)?.base_cost ?? null;
                      const hasExistingBaseCost =
                        existingBaseCost !== null &&
                        existingBaseCost !== undefined &&
                        !isNaN(Number(existingBaseCost)) &&
                        Number(existingBaseCost) > 0;

                      const hargaBeliFile = hargaBeliRaw;
                      const effectivePurchasePrice = hasExistingBaseCost
                        ? Number(existingBaseCost)
                        : hargaBeliFile;

                      const supplierName = (r.supplier ?? "")
                        .toString()
                        .trim()
                        .toLowerCase();
                      let supplierId: string | null = null;
                      if (supplierName) {
                        const foundSup = suppliers.find((sup: any) =>
                          (sup?.name || "")
                            .toString()
                            .trim()
                            .toLowerCase()
                            .includes(supplierName)
                        );
                        if (foundSup?.id !== undefined && foundSup?.id !== null) {
                          supplierId = String(foundSup.id);
                        }
                      }

                      mappedRows.push({
                        item_id: foundItem.item_id,
                        item_name: foundItem.item_name,
                        unit_name: foundItem.unit_name,
                        qty,
                        purchase_price: effectivePurchasePrice,
                        total_price:
                          qty > 0 && effectivePurchasePrice > 0
                            ? qty * effectivePurchasePrice
                            : 0,
                        supplier_id: supplierId,
                      });
                    }

                    if (!mappedRows.length) {
                      window.alert(
                        "Import berhasil dibaca, tetapi tidak ada baris yang bisa dicocokkan dengan master barang gudang. Pastikan kolom 'Nama Produk' sesuai dengan nama di Master Barang."
                      );
                      return;
                    }

                    setRows(mappedRows);
                    setRowSearch(
                      mappedRows.map((r) => (r.item_name ?? "").toString())
                    );
                    setRowShowDropdown(new Array(mappedRows.length).fill(false));

                    if (!manualNote) {
                      let noteFromFile: string | null = null;

                      // 1) Prioritas utama: kolom "Catatan" jika ada
                      for (const r of importedRows) {
                        const rawCatatan = (r.catatan ?? r.Catatan ?? "")
                          .toString()
                          .trim();
                        if (rawCatatan) {
                          noteFromFile = rawCatatan;
                          break;
                        }
                      }

                      if (!noteFromFile) {
                        for (const r of importedRows) {
                          const namaProdukNote = (r.nama_produk ?? "")
                            .toString()
                            .trim();
                          const qtyNote = Number(r.jumlah ?? 0) || 0;
                          const supplierNote = (r.supplier ?? "")
                            .toString()
                            .trim();
                          const hargaNote = Number(r.harga_beli ?? 0) || 0;

                          const isPureNoteRow =
                            namaProdukNote &&
                            qtyNote === 0 &&
                            supplierNote.length === 0 &&
                            hargaNote === 0;

                          if (isPureNoteRow) {
                            noteFromFile = namaProdukNote;
                            break;
                          }
                        }
                      }

                      if (noteFromFile) {
                        setManualNote(noteFromFile);
                      } else {
                        const fileName = json?.file?.name || importFile.name;
                        setManualNote(
                          `Import stok masuk dari file ${fileName}`.trim()
                        );
                      }
                    }

                    setShowImportModal(false);
                    setImportFile(null);
                    await saveRows(mappedRows);

                    if (unmatchedCount > 0) {
                      window.alert(
                        `Beberapa baris (${unmatchedCount}) tidak bisa dicocokkan dengan master barang dan dilewati. Periksa kembali nama produk di file.`
                      );
                    }
                  } catch (err) {
                    console.error("Error uploading stok-masuk import file:", err);
                    window.alert(
                      "Terjadi kesalahan saat mengunggah file. Coba lagi beberapa saat lagi."
                    );
                  }
                }}
                disabled={!importFile}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:bg-gray-300 disabled:text-gray-500`}
              >
                Import
              </button>
            </div>
          </div>
        </div>
      )}
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3 w-full sm:w-auto">
          <div className="flex flex-col gap-2 sm:flex-row">
            <button
              onClick={() => setShowImportModal(true)}
              className="h-9 px-3 w-full sm:w-auto rounded-lg border border-blue-600 text-blue-600 text-xs sm:text-sm"
            >
              Import
            </button>
            <button
              type="button"
              onClick={handleOpenAddItemModal}
              className="h-9 px-3 w-full sm:w-auto rounded-lg bg-blue-600 text-white text-xs sm:text-sm"
            >
              + Stok
            </button>
          </div>
          <select
            className="h-9 px-2 w-full sm:w-auto rounded-lg border text-xs sm:text-sm"
            value={dateRange}
            onChange={(e) => setDateRange(Number(e.target.value) as 0 | 2 | 7 | 30)}
          >
            <option value={0}>Semua</option>
            <option value={2}>2 Hari</option>
            <option value={7}>7 Hari</option>
            <option value={30}>30 Hari</option>
          </select>
        </div>
      </div>

      {/* Konten utama: daftar stok masuk dari goods_receipt */}
      <div className="bg-white rounded-lg border-none shadow-sm overflow-hidden">
        <div className="relative overflow-x-auto xl:overflow-x-visible">
          {/* Header tabel: Invoice, Supplier, Tanggal, Detail */}
          <div className="grid grid-cols-4 gap-4 px-4 py-2 min-w-[800px] text-xs font-semibold text-black border-none text-center">
            <div>Invoice</div>
            <div>Supplier</div>
            <div>Tanggal</div>
            <div>Detail</div>
          </div>

          {transactionsLoading ? (
            <div className="px-4 py-8 text-center text-sm text-gray-500">
              Sedang memuat riwayat stok masuk...
            </div>
          ) : sortedTransactions.length === 0 ? (
            <div className="px-4 py-8 text-center text-sm text-gray-500">
              Stok masuk kosong.
            </div>
          ) : (
            <div className="divide-y border-b border-gray-100">
              {sortedTransactions.map((tx) => {
                const tanggalText = tx.created_at
                  ? (() => {
                      const d = new Date(tx.created_at);
                      return d.toLocaleDateString("id-ID", {
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
                      });
                    })()
                  : "-";

                const invoiceText = tx.invoice_number
                  ? tx.invoice_number.startsWith("INV-")
                    ? tx.invoice_number
                    : `INV-${tx.invoice_number}`
                  : "-";

                const supplierText = tx.supplier_name || "-";

                return (
                  <div
                    key={tx.id}
                    className="grid grid-cols-4 gap-4 px-4 py-3 min-w-[800px] text-xs md:text-sm text-gray-800 border-none text-center"
                  >
                    {/* Invoice */}
                    <div className="flex items-center justify-center break-all">
                      {invoiceText}
                    </div>

                    {/* Supplier */}
                    <div className="flex items-center justify-center">
                      {supplierText}
                    </div>

                    {/* Tanggal transaksi (received_at/created_at) */}
                    <div className="flex items-center justify-center text-xs md:text-sm text-gray-700">
                      {tanggalText}
                    </div>

                    {/* Tombol detail */}
                    <div className="flex items-center justify-center">
                      <button
                        type="button"
                        onClick={() => setDetailTransaction(tx)}
                        className="text-xs text-blue-600 hover:underline font-medium"
                      >
                        Detail
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Modal detail batch import */}
      {detailTransaction && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40"
          onClick={() => setDetailTransaction(null)}
        >
          <div
            className="w-full max-w-2xl bg-white rounded-lg shadow-lg p-4 sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-3">
              <div className="flex-1 mr-4">
                <h2 className="text-sm sm:text-base font-semibold text-gray-900">
                  Detail Stok Masuk
                </h2>
                {detailTransaction.note && detailTransaction.note.trim().length > 0 && (
                  <p className="mt-1 text-xs sm:text-sm text-gray-600">Catatan: 
                    {detailTransaction.note}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setDetailTransaction(null)}
                className="text-gray-400 hover:text-gray-600 text-xl leading-none"
              >
                &times;
              </button>
            </div>

            {(!detailTransaction.items || detailTransaction.items.length === 0) ? (
              <div className="py-6 text-center text-sm text-gray-500">
                Tidak ada detail barang untuk batch ini.
              </div>
            ) : (
              <div className="overflow-hidden border border-gray-200 rounded-xl shadow-sm">
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-gray-200 text-sm">
                    <thead className="bg-gray-200">
                      <tr>
                        <th className="px-4 py-3.5 text-left font-semibold text-gray-900">Nama Barang</th>
                        <th className="px-4 py-3.5 text-right font-semibold text-gray-900">Jumlah</th>
                        <th className="px-4 py-3.5 text-right font-semibold text-gray-900">Harga</th>
                        <th className="px-4 py-3.5 text-right font-semibold text-gray-900">Subtotal</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 bg-white">
                      {detailTransaction.items.length > 0 ? (
                        detailTransaction.items.map((item, idx) => {
                          const extended = item as WarehouseTransactionItem & {
                            sku?: string | null;
                            safety_stock?: number | null;
                          };

                          const qty = Number(extended.qty ?? 0) || 0;
                          const unitPrice = Number(extended.unit_price ?? 0);
                          const subtotal = qty * unitPrice;

                          return (
                            <tr key={idx} className="hover:bg-blue-50/30 transition-colors">
                              <td className="px-4 py-4">
                                <div className="font-medium text-gray-900">
                                  {extended.item_name || "-"}
                                </div>
                                {extended.sku && (
                                  <div className="text-xs text-gray-500 mt-0.5 uppercase tracking-wider">
                                    SKU: {extended.sku}
                                  </div>
                                )}
                              </td>
                              <td className="px-4 py-4 text-right tabular-nums text-gray-600">
                                {qty.toLocaleString("id-ID")}
                              </td>
                              <td className="px-4 py-4 text-right tabular-nums text-gray-600">
                                {unitPrice > 0 ? `Rp ${unitPrice.toLocaleString("id-ID")}` : "-"}
                              </td>
                              <td className="px-4 py-4 text-right tabular-nums font-semibold text-blue-600">
                                {subtotal > 0 ? `Rp ${subtotal.toLocaleString("id-ID")}` : "-"}
                              </td>
                            </tr>
                          );
                        })
                      ) : (
                        <tr>
                          <td colSpan={4} className="px-4 py-10 text-center text-gray-400 italic">
                            Tidak ada item transaksi
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={() => setDetailTransaction(null)}
                className="px-3 py-1.5 rounded-lg border text-xs sm:text-sm font-medium text-gray-700 hover:bg-gray-100"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Drawer tambah barang ke stok masuk */}
      <div
        className={`fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-sm transition-opacity duration-300 ${
          isAddItemModalOpen ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
        }`}
        onClick={handleCloseAddItemModal}
      >
        <div
          className={`h-full w-full max-w-5xl bg-slate-50 shadow-2xl overflow-hidden flex flex-col transform transition-transform duration-300 ease-out ${
            isAddItemModalOpen ? "translate-x-0" : "translate-x-full"
          }`}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header Drawer */}
          <div className="px-6 py-4 bg-white border-b flex justify-between items-center">
            <h2 className="text-lg font-bold text-gray-800">Tambah Stok Masuk</h2>
            <button onClick={handleCloseAddItemModal} className="text-gray-400 hover:text-gray-600 transition-colors">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" /></svg>
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-6">
            <div className="mb-4 inline-flex rounded-full border border-gray-200 bg-gray-100 p-1 text-xs font-medium text-gray-600">
              <button
                type="button"
                className={`px-3 py-1 rounded-full transition-colors ${
                  stokEntryMode === "manual"
                    ? "bg-white text-blue-600 shadow-sm border border-blue-100"
                    : "text-gray-600"
                }`}
                onClick={() => setStokEntryMode("manual")}
              >
                Manual
              </button>
              <button
                type="button"
                className={`px-3 py-1 rounded-full transition-colors ${
                  stokEntryMode === "po"
                    ? "bg-white text-blue-600 shadow-sm border border-blue-100"
                    : "text-gray-600"
                }`}
                onClick={() => setStokEntryMode("po")}
              >
                Dari PO
              </button>
            </div>

            {/* Field catatan */}
            <div className="mb-6 bg-white p-4 w-1/2 rounded-xl border border-gray-200 shadow-sm">
              <label className="block mb-2 text-sm font-semibold text-gray-700">Catatan</label>
              <textarea
                className="w-full rounded-lg border-gray-200 text-black border px-3 py-2 text-sm text-gray-900 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all outline-none resize-none min-h-[42px]"
                rows={1}
                value={manualNote}
                onChange={(e) => {
                  const el = e.target;
                  el.style.height = "auto";
                  el.style.height = `${el.scrollHeight}px`;
                  setManualNote(e.target.value);
                }}
                placeholder=""
              />
            </div>

            {stokEntryMode === "manual" && (
              <>
                {/* Grid Sistem (Bukan Tabel Kaku) */}
                <div className="space-y-4">
                  {rows.map((row, index) => {
                    const selected = row.item_id && items.length ? items.find((i) => i.item_id === row.item_id) || null : null;
                    const search = rowSearch[index] ?? "";
                    const showDropdown = rowShowDropdown[index] ?? false;
                    const suggestions = search
                      ? items.filter((it) =>
                          (it.item_name || "")
                            .toString()
                            .toLowerCase()
                            .includes(search.toLowerCase())
                        )
                      : items;

                    return (
                      <div key={index} className="relative group bg-white rounded-xl border border-gray-200 shadow-sm p-4 hover:border-blue-300 transition-all">
                    <div className="grid grid-cols-12 gap-3 items-end">
                      {/* Baris Atas: Produk & Supplier */}
                      <div className="col-span-12 lg:col-span-3 relative">
                        <label className="block text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-1">Nama Produk</label>
                        <input
                          type="text"
                          className="w-full rounded-lg text-black border-gray-200 border px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
                          placeholder="Cari produk..."
                          value={search}
                          onFocus={() => {
                            const n = rowShowDropdown.map(() => false);
                            n[index] = true;
                            setRowShowDropdown(n);
                          }}
                          onChange={(e) => {
                            setRowSearch(prev => { const n = [...prev]; n[index]=e.target.value; return n; });
                            setRowShowDropdown(prev => { const n = [...prev]; n[index]=true; return n; });
                          }}
                        />
                        {/* BAGIAN YANG DIUBAH: Dropdown & Overlay */}
                        {showDropdown && (
                          <>
                            {/* Overlay transparan penangkap klik luar */}
                            <div 
                              className="fixed inset-0 z-[40]" 
                              onClick={() => setRowShowDropdown(prev => {
                                const n = [...prev];
                                n[index] = false;
                                return n;
                              })}
                            />
                            
                            {/* Panel List Barang */}
                            <div className="absolute left-0 right-0 mt-2 max-h-48 overflow-auto bg-white border rounded-xl shadow-xl z-[50] py-1 border-gray-100">
                              {suggestions.length > 0 ? (
                                suggestions.map((it) => (
                                  <button
                                    key={it.item_id}
                                    type="button" // Pastikan type button agar tidak trigger submit form
                                    className="w-full text-left px-4 py-2 text-sm hover:bg-blue-50 transition-colors"
                                    onClick={() => {
                                      const cost = Number((it as any)?.base_cost ?? 0);
                                      updateRow(index, { 
                                        item_id: it.item_id, 
                                        item_name: it.item_name, 
                                        unit_name: it.unit_name, 
                                        purchase_price: cost 
                                      });
                                      setRowSearch(prev => { const n = [...prev]; n[index] = it.item_name; return n; });
                                      setRowShowDropdown(prev => { const n = [...prev]; n[index] = false; return n; });
                                      // Muat supplier yang sesuai dengan item ini berdasarkan master supplier
                                      loadSuppliersForItem(String(it.item_id), index);
                                    }}
                                  >
                                    <div className="font-medium text-gray-800">{it.item_name}</div>
                                    <div className="text-[10px] text-gray-400">Stok: {it.qty || 0} {it.unit_name}</div>
                                  </button>
                                ))
                              ) : (
                                <div className="px-4 py-3 text-xs text-gray-400 italic text-center">
                                  Produk tidak ditemukan
                                </div>
                              )}
                            </div>
                          </>
                        )}
                      </div>

                      <div className="col-span-12 lg:col-span-3">
                        <label className="block text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-1">Supplier</label>
                        <select
                          className="w-full rounded-lg text-black border-gray-200 border px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none appearance-none bg-white"
                          disabled={!row.item_id}
                          value={row.supplier_id ?? ""}
                          onChange={(e) => updateRow(index, { supplier_id: e.target.value || null })}
                        >
                          <option value="">{row.item_id ? "Pilih Supplier" : "Pilih item terlebih dahulu"}</option>
                          {(rowSupplierOptions[index] ?? []).map((sup: any) => (
                            <option key={sup.id} value={sup.id}>{sup.name}</option>
                          ))}
                        </select>
                      </div>

                      {/* Baris Bawah: Detail Angka */}
                      <div className="col-span-4 lg:col-span-2">
                        <label className="block text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-1">Jumlah</label>
                        <div className="flex items-center gap-2">
                          <input
                            type="number"
                            className="w-full rounded-lg text-black border-gray-200 border px-3 py-2 text-sm text-center focus:ring-2 focus:ring-blue-500/20 outline-none"
                            value={row.qty || ""}
                            onChange={(e) => updateRow(index, { qty: Number(e.target.value) || 0 })}
                          />
                          <span className="text-xs text-gray-400 font-medium whitespace-nowrap">{row.unit_name || selected?.unit_name || "-"}</span>
                        </div>
                      </div>

                      <div className="col-span-8 lg:col-span-4">
                        <label className="block text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-1">Harga Beli</label>
                        <div className="relative">
                          <span className="absolute left-3 top-2 text-gray-400 text-sm font-medium">Rp</span>
                          <input
                            type="number"
                            className="w-full rounded-lg text-black border-gray-200 border pl-9 pr-3 py-2 text-sm focus:ring-2 focus:ring-blue-500/20 outline-none disabled:bg-gray-50 disabled:text-gray-400"
                            disabled={Number((selected as any)?.base_cost) > 0}
                            value={row.purchase_price || ""}
                            onChange={(e) => updateRow(index, { purchase_price: Number(e.target.value) || 0 })}
                          />
                        </div>
                      </div>

                      <div className="col-span-12 lg:col-span-4">
                        <label className="block text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-1">Subtotal</label>
                        <div className="w-full rounded-lg text-black border-gray-100 bg-gray-100 px-3 py-2 text-sm font-bold text-blue-600 text-right">
                          Rp {((row.qty || 0) * (row.purchase_price || 0)).toLocaleString("id-ID")}
                        </div>
                      </div>

                      <div className="col-span-12 lg:col-span-8 text-right">
                        {rows.length > 1 && (
                          <button onClick={() => handleRemoveRow(index)} className="text-red-400 hover:text-red-600 text-xs font-medium px-2 py-1 transition-colors">
                            Hapus Item
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                    );
                  })}
                </div>

                <button
                  type="button"
                  className="mt-4 flex items-center gap-2 text-sm text-blue-600 hover:text-blue-800 font-semibold py-2 px-4 rounded-lg hover:bg-blue-50 transition-all"
                  onClick={handleAddRow}
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4" /></svg>
                  Tambah Item Baru
                </button>
              </>
            )}

            {stokEntryMode === "po" && (
              <div className="space-y-4">
                <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm">
                  <label className="block mb-2 text-sm font-semibold text-gray-700">Pilih PO</label>
                  <select
                    className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                    value={selectedPoId}
                    onChange={(e) => {
                      const poId = e.target.value;
                      setSelectedPoId(poId);
                      const po = poOptions.find((p) => p.id === poId);
                      if (po && Array.isArray(po.items)) {
                        const rows = po.items
                          .map((it: any) => {
                            const ordered = Number(it.qty_ordered || 0);
                            const alreadyReceived = Number(it.qty_received || 0);
                            const remaining = ordered - alreadyReceived;

                            if (remaining <= 0) {
                              return null; // item sudah sepenuhnya diterima, tidak perlu muncul lagi
                            }

                            return {
                              item_id: String(it.item_id),
                              item_name: String(it.item_name),
                              // qty_ordered di input adalah sisa qty yang belum diterima
                              qty_ordered: remaining,
                              qty_received: 0,
                              unit_cost:
                                it.unit_cost !== undefined && it.unit_cost !== null
                                  ? Number(it.unit_cost) || 0
                                  : 0,
                              purchase_order_item_id: String(it.id),
                            };
                          })
                          .filter((row: any) => row !== null);

                        setPoReceiveRows(rows as any);
                      } else {
                        setPoReceiveRows([]);
                      }
                    }}
                  >
                    <option value="">Pilih ID PO</option>
                    {poOptionsLoading && <option value="">Memuat PO...</option>}
                    {!poOptionsLoading &&
                      poOptions.map((po) => (
                        <option key={po.id} value={po.id}>
                          {po.po_number} - {po.supplier_name || "Tanpa supplier"}
                        </option>
                      ))}
                  </select>
                  {poOptionsError && (
                    <p className="mt-1 text-xs text-red-600">{poOptionsError}</p>
                  )}
                </div>

                {selectedPoId && poReceiveRows.length > 0 && (
                  <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="min-w-full divide-y divide-gray-200 text-xs sm:text-sm">
                        <thead className="bg-gray-50">
                          <tr>
                            <th className="px-3 py-2 text-left font-semibold text-gray-600">Item</th>
                            <th className="px-3 py-2 text-right font-semibold text-gray-600">Qty Order</th>
                            <th className="px-3 py-2 text-right font-semibold text-gray-600">Qty Received</th>
                            <th className="px-3 py-2 text-right font-semibold text-gray-600">Harga Beli</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 bg-white">
                          {poReceiveRows.map((row, idx) => (
                            <tr key={row.item_id + idx}>
                              <td className="px-3 py-2 text-gray-800 whitespace-nowrap">{row.item_name}</td>
                              <td className="px-3 py-2 text-right text-gray-700 whitespace-nowrap">{row.qty_ordered.toLocaleString("id-ID")}</td>
                              <td className="px-2 py-2 text-right whitespace-nowrap">
                                <input
                                  type="number"
                                  min={0}
                                  className="w-20 sm:w-24 px-2 py-1 border border-gray-300 rounded-md text-[11px] sm:text-xs text-gray-800 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                                  placeholder="0"
                                  value={row.qty_received === 0 ? "" : row.qty_received}
                                  onChange={(e) => {
                                    const raw = Number(e.target.value);
                                    const safe = !isNaN(raw) && raw > 0 ? raw : 0;
                                    setPoReceiveRows((prev) => {
                                      const next = [...prev];
                                      next[idx] = {
                                        ...next[idx],
                                        qty_received: safe,
                                      };
                                      return next;
                                    });
                                  }}
                                />
                              </td>
                              <td className="px-2 py-2 text-right whitespace-nowrap">
                                <input
                                  type="number"
                                  min={0}
                                  className="w-24 sm:w-28 px-2 py-1 border border-gray-300 rounded-md text-[11px] sm:text-xs text-gray-800 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                                  placeholder="0"
                                  value={row.unit_cost === 0 ? "" : row.unit_cost}
                                  onChange={(e) => {
                                    const raw = Number(e.target.value);
                                    const safe = !isNaN(raw) && raw > 0 ? raw : 0;
                                    setPoReceiveRows((prev) => {
                                      const next = [...prev];
                                      next[idx] = {
                                        ...next[idx],
                                        unit_cost: safe,
                                      };
                                      return next;
                                    });
                                  }}
                                />
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Footer Drawer */}
          <div className="px-6 py-4 bg-white border-t flex justify-end gap-3 shadow-[0_-4px_6px_-1px_rgba(0,0,0,0.05)]">
            <button
              type="button"
              onClick={handleCloseAddItemModal}
              className="px-6 py-2 rounded-xl border border-gray-300 text-sm font-semibold text-gray-600 hover:bg-gray-50 transition-all"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={stokEntryMode === "manual" ? handleSaveRows : handleSaveFromPo}
              className="px-8 py-2 rounded-xl bg-blue-600 text-white text-sm font-bold hover:bg-blue-700 shadow-lg shadow-blue-500/30 transition-all active:scale-95"
            >
              Simpan Transaksi
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
