"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import * as XLSX from "xlsx";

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
  // Halaman ini sekarang hanya menampilkan transaksi masuk saja
  const router = useRouter();
  const [isTransferMode, setIsTransferMode] = useState(false);
  const [originWarehouse, setOriginWarehouse] = useState("");
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [activeWarehouseId, setActiveWarehouseId] = useState<string | null>(null);
  const [destinationWarehouseId, setDestinationWarehouseId] = useState("");
  const [items, setItems] = useState<WarehouseItem[]>([]);
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [isAddItemModalOpen, setIsAddItemModalOpen] = useState(false);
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


  // Generate template Excel stok masuk berbasis master barang (warehouse-item)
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

      const rowsAoA = items.map((it) => [
        it.item_name || "",
        "",
        it.unit_name || "",
        "",
        "",
      ]);

      const worksheet = XLSX.utils.aoa_to_sheet([header, ...rowsAoA]);

      // Tambahkan area catatan di bawah tabel utama: 4 baris x 2 kolom
      const totalRows = 1 + rowsAoA.length; // 1 header + N baris data
      const startNoteRow = totalRows + 2; // sisakan 1 baris kosong
      const endNoteRow = startNoteRow + 3; // total 4 baris untuk catatan

      // Label "Catatan" di sel A{startNoteRow}
      const noteCellRef = `A${startNoteRow}`;
      (worksheet as any)[noteCellRef] = {
        t: "s",
        v: "Catatan",
      };

      // Merge area 4 baris x 2 kolom (A{startNoteRow}:B{endNoteRow}) untuk catatan bebas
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
        // API ini mengembalikan daftar warehouse yang bisa diakses user.
        // Ambil warehouse pertama sebagai gudang aktif.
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

  // Tentukan warehouse aktif berdasarkan profile user (warehouse_admin)
  useEffect(() => {
    const loadActiveWarehouse = async () => {
      try {
        const res = await fetch("/api/warehouse/profile");
        const json = await res.json().catch(() => null as any);
        if (!res.ok || !json?.success || !json.data) return;

        const wid = (json.data.warehouse_id as string) || null;
        const wname = (json.data.warehouse_name as string) || "";
        if (wid) {
          setActiveWarehouseId(wid);
        }
        if (wname) {
          setOriginWarehouse(wname);
          try {
            if (typeof window !== "undefined") {
              localStorage.setItem("warehouseName", wname);
            }
          } catch {}
        }
      } catch {}
    };

    loadActiveWarehouse();
  }, []);

  useEffect(() => {
    const loadItems = async () => {
      try {
        const res = await fetch("/api/warehouse/warehouse-item");
        if (!res.ok) return;
        const data = await res.json();
        if (data && data.success && Array.isArray(data.data)) {
          setItems(data.data as WarehouseItem[]);
        }
      } catch {}
    };

    loadItems();
  }, []);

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
            // Total = total jumlah barang masuk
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
  }, []);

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
  };

  const handleRemoveRow = (index: number) => {
    setRows((prev) => prev.filter((_, i) => i !== index));
    setRowSearch((prev) => prev.filter((_, i) => i !== index));
    setRowShowDropdown((prev) => prev.filter((_, i) => i !== index));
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

  const handleSaveRows = async () => {
    try {
      // Hanya baris yang punya item, nama, qty > 0 yang diproses
      const validRows = rows.filter((r) => r.item_id && r.item_name && r.qty > 0);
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
          warehouse_id: warehouseId || null,
          supplier_id: supplierId,
          invoice_number: invoiceNumber,
          received_at: new Date().toISOString(),
          status: "received",
          note:
            manualNote && manualNote.trim().length > 0
              ? manualNote.trim()
              : "Stok Masuk Manual dari halaman Stok Masuk",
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

        // 2) Untuk tiap item: update harga beli/stok dan buat goods_receipt_item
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
            }),
          });
        }
      }

      // Tutup drawer dan refresh daftar transaksi masuk supaya batch baru tampil
      setIsAddItemModalOpen(false);
      // Muat ulang daftar goods_receipt tanpa full reload halaman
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
      } catch {}
    } catch (err) {
      console.error("Error saving purchase prices & stock:", err);
      window.alert("Gagal menyimpan data stok masuk. Coba lagi.");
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
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2 sm:gap-3">

          <input
            type="text"
            className="h-8 w-40 sm:w-56 px-2 rounded-lg border border-gray-300 bg-white text-xs sm:text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            placeholder="Cari invoice / supplier"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

      {/* Import Excel Modal */}
      {showImportModal && (
        <div
          className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4"
          onClick={() => setShowImportModal(false)}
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
                onClick={() => setShowImportModal(false)}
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
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  File (.xlsx)
                </label>
                <input
                  type="file"
                  accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                  onChange={(e) => {
                    const file = e.target.files?.[0] || null;
                    setImportFile(file);
                  }}
                  className="block w-full text-xs text-gray-700 file:mr-3 file:py-1.5 file:px-3 file:rounded-md file:border-0 file:text-xs file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 cursor-pointer"
                />
                {importFile && (
                  <p className="mt-1 text-[11px] text-gray-500 truncate">
                    File terpilih: {importFile.name}
                  </p>
                )}
              </div>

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
                onClick={() => setShowImportModal(false)}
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
                      window.alert(msg);
                      return;
                    }

                    window.alert(
                      "File import stok masuk berhasil dikirim. Data akan diproses sesuai pengaturan sistem."
                    );
                    setShowImportModal(false);
                    setImportFile(null);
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
        <div className="flex items-center gap-2 sm:gap-3">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowImportModal(true)}
              className="h-9 px-3 rounded-lg border border-blue-600 text-blue-600 text-xs sm:text-sm font-semibold bg-white hover:bg-blue-50"
            >
              Import
            </button>
            <button
              type="button"
              onClick={handleOpenAddItemModal}
              className="h-9 px-3 rounded-lg bg-blue-600 text-white text-xs sm:text-sm font-semibold hover:bg-blue-700"
            >
              + Stok
            </button>
          </div>
          <select
            className="h-9 px-2 sm:px-3 rounded-lg border border-gray-300 bg-white text-xs sm:text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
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
      <div className="bg-white rounded-lg border shadow-sm overflow-hidden">

          {/* Header tabel: Invoice, Supplier, Tanggal, Detail */}
          <div className="grid grid-cols-4 gap-4 px-4 py-2 bg-white text-xs font-semibold text-black border-b border-gray-200 text-center">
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
                        month: "2-digit",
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
                    className="grid grid-cols-4 gap-4 px-4 py-3 border-b border-gray-100 text-xs md:text-sm text-gray-800 text-center"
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
              <div className="border rounded-md max-h-80 overflow-auto">
                <table className="min-w-full text-xs sm:text-sm text-gray-800">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-3 py-2 border text-left">Nama Barang</th>
                      <th className="px-3 py-2 border text-right">Jumlah</th>
                      <th className="px-3 py-2 border text-right">Harga</th>
                      <th className="px-3 py-2 border text-right">Subtotal</th>
                    </tr>
                  </thead>
                  <tbody>
                    {detailTransaction.items.map((item, idx) => {
                      const extended = item as WarehouseTransactionItem & {
                        sku?: string | null;
                        safety_stock?: number | null;
                      };

                      const qty = Number(extended.qty ?? 0) || 0;
                      const unitPrice =
                        extended.unit_price !== null &&
                        extended.unit_price !== undefined
                          ? Number(extended.unit_price)
                          : 0;
                      const subtotal = qty * unitPrice;

                      const hargaText =
                        unitPrice > 0
                          ? unitPrice.toLocaleString("id-ID")
                          : "-";

                      const subtotalText =
                        subtotal > 0
                          ? subtotal.toLocaleString("id-ID")
                          : "-";

                      return (
                        <tr
                          key={idx}
                          className={idx % 2 === 0 ? "bg-white" : "bg-gray-50"}
                        >
                          <td className="px-3 py-2 border">
                            {extended.item_name || "-"}
                          </td>
                          <td className="px-3 py-2 border text-right">
                            {qty}
                          </td>
                          <td className="px-3 py-2 border">
                            {hargaText}
                          </td>
                          <td className="px-3 py-2 border text-right">
                            {subtotalText}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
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

      {/* Drawer tambah barang ke stok masuk (slide dari kanan, dengan transisi halus) */}
      <div
        className={`fixed inset-0 z-50 flex justify-end bg-black/40 transition-opacity duration-300 ${
          isAddItemModalOpen ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
        }`}
        onClick={handleCloseAddItemModal}
      >
        <div
          className={`h-full w-full max-w-4xl bg-white shadow-xl border-l border-gray-200 p-4 sm:p-6 overflow-y-auto transform transition-transform duration-300 ease-out ${
            isAddItemModalOpen ? "translate-x-0" : "translate-x-full"
          }`}
          onClick={(e) => e.stopPropagation()}
        >

            {/* Field catatan untuk batch stok masuk */}
            <div className="mb-3 text-xs sm:text-sm">
              <label className="block mb-1 text-gray-700">Catatan</label>
              <textarea
                className="w-full rounded-md border px-2 py-1.5 text-xs sm:text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                rows={1}
                value={manualNote}
                onChange={(e) => {
                  const el = e.target;
                  // reset height lalu sesuaikan ke konten supaya auto memanjang ke bawah
                  el.style.height = "auto";
                  el.style.height = `${el.scrollHeight}px`;
                  setManualNote(e.target.value);
                }}
                placeholder=""
              />
            </div>

            {/* Layout baris produk seperti tabel, multi-baris */}
            <div className="text-xs sm:text-sm">
              <div className="rounded-t-lg border border-gray-200 overflow-visible">
                {/* Header */}
                <div className="grid grid-cols-12 bg-blue-500 text-white font-semibold">
                  <div className="px-3 py-2 col-span-2">Nama Produk</div>
                  <div className="px-3 py-2 col-span-2 text-center">Jumlah</div>
                  <div className="px-3 py-2 col-span-1 text-center">Satuan</div>
                  <div className="px-3 py-2 col-span-3 text-center">Supplier</div>
                  <div className="px-3 py-2 col-span-2 text-center">Harga Beli</div>
                  <div className="px-3 py-2 col-span-2 text-center">Total Harga Beli</div>
                </div>

                {/* Rows */}
                {rows.map((row, index) => {
                  const selected =
                    row.item_id && items.length
                      ? items.find((i) => i.item_id === row.item_id) || null
                      : null;

                  const search = rowSearch[index] ?? "";
                  const showDropdown = rowShowDropdown[index] ?? false;
                  const suggestions = search
                    ? items.filter((it) =>
                        (it.item_name || "")
                          .toString()
                          .toLowerCase()
                          .includes(search.toLowerCase())
                      )
                    : items.slice(0, 20);

                  return (
                    <div
                      key={index}
                      className="grid grid-cols-12 border-t border-gray-200 bg-white items-stretch"
                    >
                      {/* Nama Produk */}
                      <div className="col-span-2 border-r border-gray-200 px-2 py-2 flex flex-col gap-1 item-search-area">
                        <div className="relative">
                          <input
                            type="text"
                            className="w-full rounded-md border px-2 py-1.5 text-xs sm:text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                            placeholder="Cari / pilih produk"
                            value={search}
                            onChange={(e) => {
                              const val = e.target.value;
                              setRowSearch((prev) => {
                                const next = [...prev];
                                next[index] = val;
                                return next;
                              });
                              setRowShowDropdown((prev) => {
                                const next = [...prev];
                                next[index] = true;
                                return next;
                              });
                            }}
                            onFocus={() => {
                              setRowShowDropdown((prev) => {
                                const next = prev.map(() => false);
                                next[index] = true;
                                return next;
                              });
                            }}
                          />
                          {showDropdown && suggestions.length > 0 && (
                            <div className="absolute left-0 right-0 mt-1 max-h-56 overflow-auto bg-white border border-gray-200 rounded-md shadow-lg text-xs sm:text-sm z-20">
                              {suggestions.map((it) => (
                                <button
                                  key={it.item_id}
                                  type="button"
                                  className="w-full text-left px-2 py-1 hover:bg-blue-50 text-black"
                                  onClick={() => {
                                    // Jika barang sudah punya base_cost (harga beli existing),
                                    // gunakan sebagai default purchase_price di baris ini supaya
                                    // total_price bisa langsung dihitung.
                                    const existingBaseCostRaw = (it as any)?.base_cost ?? null;
                                    const existingBaseCost =
                                      existingBaseCostRaw !== null && existingBaseCostRaw !== undefined
                                        ? Number(existingBaseCostRaw)
                                        : 0;

                                    updateRow(index, {
                                      item_id: it.item_id,
                                      item_name: it.item_name,
                                      unit_name: it.unit_name,
                                      purchase_price: existingBaseCost > 0 ? existingBaseCost : 0,
                                    });
                                    setRowSearch((prev) => {
                                      const next = [...prev];
                                      next[index] = it.item_name;
                                      return next;
                                    });
                                    setRowShowDropdown((prev) => {
                                      const next = [...prev];
                                      next[index] = false;
                                      return next;
                                    });
                                  }}
                                >
                                  {it.item_name}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Jumlah */}
                      <div className="col-span-2 border-r border-gray-200 px-2 py-2 flex items-center">
                        <input
                          type="number"
                          min={0}
                          value={row.qty === 0 ? "" : row.qty}
                          onChange={(e) =>
                            updateRow(index, {
                              qty: Number(e.target.value) || 0,
                            })
                          }
                          className="w-full rounded-md border px-2 py-1.5 text-xs sm:text-sm text-gray-900 text-center focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                      </div>

                      {/* Satuan */}
                      <div className="col-span-1 border-r border-gray-200 px-2 py-2 flex items-center">
                        <input
                          type="text"
                          disabled
                          value={row.unit_name || selected?.unit_name || "-"}
                          className="w-full rounded-md border px-2 py-1.5 text-xs sm:text-sm text-gray-500 bg-gray-50 text-center"
                        />
                      </div>

                      {/* Supplier */}
                      <div className="col-span-3 border-r border-gray-200 px-2 py-2 flex items-center">
                        <select
                          value={row.supplier_id ?? ""}
                          onChange={(e) =>
                            updateRow(index, {
                              supplier_id: e.target.value || null,
                            })
                          }
                          className="w-full rounded-md border px-2 py-1.5 text-xs sm:text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                        >
                          <option value="">Pilih supplier</option>
                          {suppliers.map((sup: any) => (
                            <option key={String(sup.id)} value={String(sup.id)}>
                              {sup.name}
                            </option>
                          ))}
                        </select>
                      </div>

                      {/* Harga Beli */}
                      <div className="col-span-2 border-r border-gray-200 px-2 py-2 flex items-center">
                        {(() => {
                          const current =
                            row.item_id && items.length
                              ? items.find((i) => i.item_id === row.item_id) || null
                              : null;
                          // Hanya lihat base_cost sebagai harga beli yang sudah pernah diisi
                          const existingBaseCostRaw = (current as any)?.base_cost ?? null;
                          const existingBaseCost =
                            existingBaseCostRaw !== null && existingBaseCostRaw !== undefined
                              ? Number(existingBaseCostRaw)
                              : 0;
                          const hasExistingBaseCost = existingBaseCost > 0;

                          return (
                            <input
                              type="number"
                              min={0}
                              step={100}
                              disabled={hasExistingBaseCost}
                              value={
                                hasExistingBaseCost
                                  ? existingBaseCost
                                  : row.purchase_price || ""
                              }
                              onChange={(e) =>
                                updateRow(index, {
                                  purchase_price:
                                    e.target.value === ""
                                      ? 0
                                      : Number(e.target.value) || 0,
                                })
                              }
                              className="w-full rounded-md border px-2 py-1.5 text-xs sm:text-sm text-gray-900 text-right focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-gray-50 disabled:text-gray-500"
                            />
                          );
                        })()}
                      </div>

                      {/* Total Harga Beli */}
                      <div className="col-span-2 px-2 py-2 flex items-center justify-between gap-2">
                        <input
                          type="text"
                          disabled
                          value={(() => {
                            const effectiveTotal =
                              row.total_price && row.total_price > 0
                                ? row.total_price
                                : row.purchase_price && row.purchase_price > 0
                                ? row.purchase_price
                                : 0;

                            return effectiveTotal > 0
                              ? String(Number(effectiveTotal).toLocaleString("id-ID"))
                              : "0";
                          })()}
                          className="w-full rounded-md border px-2 py-1.5 text-xs sm:text-sm text-gray-600 bg-gray-50 text-right"
                        />

                        {/* Hapus baris */}
                        {rows.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveRow(index)}
                            className="text-red-500 hover:text-red-700 text-lg leading-none px-2"
                            title="Hapus baris"
                          >
                            ×
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              <button
                type="button"
                className="mt-2 text-[11px] sm:text-xs text-blue-600 hover:text-blue-800 font-medium"
                onClick={handleAddRow}
              >
                + Tambah Produk
              </button>
            </div>

            <div className="mt-4 flex justify-end gap-2 pb-2">
              <button
                type="button"
                onClick={handleCloseAddItemModal}
                className="px-3 py-1.5 rounded-lg border text-xs sm:text-sm font-medium text-gray-700 hover:bg-gray-100"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleSaveRows}
                className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs sm:text-sm font-semibold hover:bg-blue-700"
              >
                Simpan
              </button>
            </div>
          </div>
        </div>
      </div>
  );
}
