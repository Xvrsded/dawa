"use client";

import { useEffect, useState, type FormEvent, useRef } from "react";
import * as XLSX from "xlsx-js-style";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { useCashierState } from "../../StateContext";

export default function MasterBarangPage() {
  const { activeWarehouseId } = useCashierState();
  const [warehouseId, setWarehouseId] = useState<string | null>(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [isEditMode, setIsEditMode] = useState(false);
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [kodeBarang, setKodeBarang] = useState("");
  const [namaBarang, setNamaBarang] = useState("");
  const [safetyStock, setSafetyStock] = useState("");
  const [hargaBeli, setHargaBeli] = useState("");
  const [hargaJual, setHargaJual] = useState("");
  const [deskripsi, setDeskripsi] = useState("");
  const [gambarFile, setGambarFile] = useState<File | null>(null);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importLoading, setImportLoading] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [previewData, setPreviewData] = useState<any[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [kategoriList, setKategoriList] = useState<any[]>([]);
  const [kategoriId, setKategoriId] = useState<string>("");
  const [subkategoriList, setSubkategoriList] = useState<any[]>([]);
  const [subkategoriId, setSubkategoriId] = useState<string>("");
  const [unitList, setUnitList] = useState<any[]>([]);
  const [unitName, setUnitName] = useState<string>("");
  const [isUnitModalOpen, setIsUnitModalOpen] = useState(false);
  const [unitModalList, setUnitModalList] = useState<any[]>([]);
  const [newUnitName, setNewUnitName] = useState("");
  const [items, setItems] = useState<any[]>([]);
  const [itemsLoading, setItemsLoading] = useState(false);
  const [itemsError, setItemsError] = useState<string | null>(null);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [itemToDelete, setItemToDelete] = useState<any | null>(null);
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [exportStep, setExportStep] = useState(0);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const [isImageDragging, setIsImageDragging] = useState(false);
  const [exportType, setExportType] = useState<"jadi" | "mentah">("jadi");
  const [exportRangeType, setExportRangeType] = useState<
    "all" | "today" | "this_month" | "custom"
  >("all");
  const [exportStartDate, setExportStartDate] = useState("");
  const [exportEndDate, setExportEndDate] = useState("");
  const [isDragging, setIsDragging] = useState(false);
  const [exportColumnsJadi, setExportColumnsJadi] = useState({
    kode: true,
    nama: true,
    satuan: true,
    harga: true,
    kategori: true,
    subkategori: true,
    stok: true,
    stokAman: true,
    keterangan: true,
  });
  const [exportJadiUnitPills, setExportJadiUnitPills] = useState({
    pcs: true,
    kg: true,
    gr: true,
    ml: true,
    ikat: true,
  });
  const [exportJadiRangePills, setExportJadiRangePills] = useState({
    hargaAwal: true,
    hargaAkhir: true,
    stokAwal: true,
    stokAkhir: true,
    stokAmanAwal: true,
    stokAmanAkhir: true,
  });
  const [exportJadiRanges, setExportJadiRanges] = useState({
    hargaAwal: "",
    hargaAkhir: "",
    stokAwal: "",
    stokAkhir: "",
    stokAmanAwal: "",
    stokAmanAkhir: "",
  });
  const [exportColumnsMentah, setExportColumnsMentah] = useState({
    kode: true,
    nama: true,
    satuan: true,
    harga: true,
    kategori: true,
    subkategori: true,
    barangMasuk: true,
    barangKeluar: true,
    stokAkhir: true,
    stokAman: true,
    keterangan: true,
  });
  const [exportMentahUnitPills, setExportMentahUnitPills] = useState({
    pcs: true,
    kg: true,
    gr: true,
    ml: true,
    ikat: true,
  });
  const [exportMentahRangePills, setExportMentahRangePills] = useState({
    hargaAwal: true,
    hargaAkhir: true,
    barangMasukAwal: true,
    barangMasukAkhir: true,
    barangKeluarAwal: true,
    barangKeluarAkhir: true,
    stokAkhirAwal: true,
    stokAkhirAkhir: true,
    stokAmanAwal: true,
    stokAmanAkhir: true,
  });
  const [exportMentahRanges, setExportMentahRanges] = useState({
    hargaAwal: "",
    hargaAkhir: "",
    barangMasukAwal: "",
    barangMasukAkhir: "",
    barangKeluarAwal: "",
    barangKeluarAkhir: "",
    stokAkhirAwal: "",
    stokAkhirAkhir: "",
    stokAmanAwal: "",
    stokAmanAkhir: "",
  });
  const [exportFormat, setExportFormat] = useState<"xlsx" | "csv" | "pdf">("xlsx");
  const [importSuccessCount, setImportSuccessCount] = useState<number | null>(null);
  const [importType, setImportType] = useState<"mentah" | "jadi" | "unknown">(
    "unknown"
  );
  const [detailItem, setDetailItem] = useState<any | null>(null);
  const [sortField, setSortField] = useState<
    | "kode"
    | "nama"
    | "satuan"
    | "hargaJual"
    | "hargaBeli"
    | "kategori"
    | "subkategori"
    | "stok"
    | "stokAman"
    | "status"
    | "keterangan"
    | "dibuat"
    | null
  >(null);
  const [sortDirection, setSortDirection] = useState<"none" | "asc" | "desc">(
    "none"
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [filterKategoriId, setFilterKategoriId] = useState<string>("");
  const [filterSubkategoriId, setFilterSubkategoriId] = useState<string>("");
  const [filterStatus, setFilterStatus] = useState<"" | "aman" | "tidak_aman">(
    ""
  );
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [showBulkConfirm, setShowBulkConfirm] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const originalOverflow = window.getComputedStyle(document.body).overflow;

    const anyModalOpen =
      isAddModalOpen ||
      isImportModalOpen ||
      deleteConfirmOpen ||
      isExportModalOpen ||
      detailItem !== null ||
      importSuccessCount !== null;

    if (anyModalOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = originalOverflow;
    }

    return () => {
      document.body.style.overflow = originalOverflow;
    };
  }, [
    isAddModalOpen,
    isImportModalOpen,
    deleteConfirmOpen,
    isExportModalOpen,
    detailItem,
    importSuccessCount,
  ]);

  const resetForm = () => {
    setKodeBarang("");
    setNamaBarang("");
    setSafetyStock("");
    setHargaBeli("");
    setHargaJual("");
    setDeskripsi("");
    setGambarFile(null);
    setKategoriId("");
    setSubkategoriId("");
    setUnitName("");
    setIsEditMode(false);
    setEditingItemId(null);
  };

  const handleImageDragEnter = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsImageDragging(true);
  };

  const handleImageDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsImageDragging(false);
  };

  const handleFileFromDrop = async (file: File) => {
    setImportFile(file);
    setImportError(null);

    const fakeEvent = {
      target: { files: [file] },
    } as unknown as React.ChangeEvent<HTMLInputElement>;

    await handleFileChange(fakeEvent);
  };

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    const file = e.dataTransfer.files?.[0];
    if (!file) return;

    await handleFileFromDrop(file);
  };


  const handleImageFile = (file: File) => {
    if (!file.type.startsWith("image/")) {
      alert("File harus berupa gambar");
      return;
    }

    setGambarFile(file);
  };

  const handleImageDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsImageDragging(false);

    const file = e.dataTransfer.files?.[0];
    if (!file) return;

    handleImageFile(file);
  };

  const handleImageDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
  };

  const fetchUnits = async () => {
    try {
      const res = await fetch("/api/unit");
      if (!res.ok) {
        setUnitList([]);
        return;
      }
      const json = await res.json().catch(() => null);
      if (Array.isArray(json)) {
        setUnitList(json);
      } else if (json?.success && Array.isArray(json.data)) {
        setUnitList(json.data);
      } else {
        setUnitList([]);
      }
    } catch (err) {
      console.error("Error fetching units untuk Master Barang:", err);
      setUnitList([]);
    }
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDragEnter = () => setIsDragging(true);
  const handleDragLeave = () => setIsDragging(false);


  const handleSaveUnits = async () => {
    try {
      const payload = {
        units: (unitModalList || []).map((u: any) => ({
          id: u.id ?? null,
          name: u.name ?? "",
          code: (u.code ?? u.name ?? "") as string,
        })),
      };

      const res = await fetch("/api/warehouse/update-unit", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        console.error("Gagal menyimpan daftar satuan:", await res.text());
      } else {
        await fetchUnits();
      }
    } catch (err) {
      console.error("Error saat menyimpan daftar satuan:", err);
    } finally {
      setIsUnitModalOpen(false);
    }
  };

  const handleOpenAddModal = () => {
    resetForm();
    setIsAddModalOpen(true);
  };

  const handleOpenImportModal = () => {
    setImportFile(null);
    setImportError(null);
    setPreviewData([]);
    setImportType("unknown");
    setIsImportModalOpen(true);
  };

  const handleDownloadImportTemplate = () => {
    try {
      const link = document.createElement("a");
      link.href = "/images/templates/Template%20Import%20Barang.xls";
      link.download = "Template Import Barang.xls";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (err) {
      console.error("Gagal membuka template import master barang:", err);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files?.[0]) return;

    const file = e.target.files[0];
    setImportFile(file);
    setImportError(null);

    const name = file.name.toLowerCase();
    if (name.includes("data-barang")) {
      setImportType("jadi");
    } else {
      setImportType("unknown");
    }

    try {
      let workbook: XLSX.WorkBook;
      if (name.endsWith(".csv")) {
        const text = await file.text();
        workbook = XLSX.read(text, { type: "string" });
      } else {
        const data = await file.arrayBuffer();
        workbook = XLSX.read(data);
      }
      const sheet = workbook.Sheets[workbook.SheetNames[0]];

      const rows: any[][] = XLSX.utils.sheet_to_json(sheet, { header: 1 }) as any[][];

      if (!rows || rows.length === 0) {
        throw new Error('File Excel kosong');
      }

      let headerRowIndex = -1;
      for (let i = 0; i < Math.min(rows.length, 10); i++) {
        const row = rows[i] || [];
        const normalizedCells = row
          .map((cell: any) => (cell ?? '').toString().toLowerCase().replace(/[^a-z0-9]/g, ''))
          .filter((v: string) => v.length > 0);

        if (normalizedCells.length === 0) continue;

        const hasKode = normalizedCells.some((v: string) => v.includes('kode'));

        if (hasKode) {
          headerRowIndex = i;
          break;
        }
      }

      if (headerRowIndex === -1) {
        throw new Error('Tidak dapat menemukan baris header (minimal harus ada kolom "Kode") di 10 baris pertama');
      }

      const headerRow = rows[headerRowIndex] || [];

      const expectedHeaderVariants = [
        [
          "Kode Barang",
          "Nama Barang",
          "Harga",
          "Satuan",
          "Kategori",
          "Stok Aman",
          "Keterangan",
        ],
        [
          "Kode Barang",
          "Nama Barang",
          "Satuan",
          "Kategori",
          "Stok Aman",
          "Harga Jual",
          "Keterangan",
        ],
      ];

      const normalizedHeader = headerRow.map((cell: any) =>
        (cell ?? "").toString().trim()
      );

      const isHeaderValid = expectedHeaderVariants.some((expected) => {
        return (
          normalizedHeader.length >= expected.length &&
          expected.every((h, idx) => normalizedHeader[idx] === h)
        );
      });

      if (!isHeaderValid) {
        throw new Error(
          'Format header tidak sesuai template. Gunakan file template "Download Template (.xls)" tanpa mengubah urutan dan nama kolom.'
        );
      }

      // Bangun array objek berdasarkan headerRow yang terdeteksi
      const dataRows = rows.slice(headerRowIndex + 1);
      const jsonData = dataRows.map((row) => {
        const obj: Record<string, any> = {};
        headerRow.forEach((headerCell: any, idx: number) => {
          const key = (headerCell ?? '').toString();
          if (!key) return;
          obj[key] = row[idx];
        });
        return obj;
      }).filter((rowObj) => {
        return Object.values(rowObj).some((v) => v !== undefined && v !== null && v !== '');
      });

      if (jsonData.length === 0) {
        throw new Error('File Excel tidak memiliki data setelah baris header');
      }

      // Normalize data for preview
      const previewData = jsonData.slice(0, 5).map((row: any) => {
        const normalizedRow: Record<string, any> = {};
        Object.entries(row).forEach(([key, value]) => {
          const normalizedKey = key.toString().toLowerCase().replace(/[^a-z0-9]/g, '');
          normalizedRow[normalizedKey] = value;
        });

        // Hitung stok:
        // - Jika ada kolom "stok" -> pakai langsung
        // - Jika tidak ada, tapi ada "barangmasuk" / "barangkeluar" -> stok = masuk - keluar
        let stokValue = 0;
        const hasStokColumn = Object.prototype.hasOwnProperty.call(normalizedRow, 'stok');
        if (hasStokColumn) {
          const rawStok = normalizedRow.stok;
          stokValue = rawStok !== undefined && rawStok !== null && rawStok !== ''
            ? Number(rawStok) || 0
            : 0;
        } else {
          const rawMasuk = normalizedRow.barangmasuk ?? normalizedRow.barang_masuk;
          const rawKeluar = normalizedRow.barangkeluar ?? normalizedRow.barang_keluar;
          const masukNum = rawMasuk !== undefined && rawMasuk !== null && rawMasuk !== ''
            ? Number(rawMasuk) || 0
            : 0;
          const keluarNum = rawKeluar !== undefined && rawKeluar !== null && rawKeluar !== ''
            ? Number(rawKeluar) || 0
            : 0;
          if (rawMasuk !== undefined || rawKeluar !== undefined) {
            stokValue = masukNum - keluarNum;
          }
        }

        // Format data untuk preview
        return {
          kode_barang: normalizedRow.kodebarang || normalizedRow.kode || '',
          nama_barang: normalizedRow.namabarang || normalizedRow.nama || '',
          harga:
            normalizedRow.harga !== undefined && normalizedRow.harga !== null
              ? normalizedRow.harga
              : normalizedRow.hargabeli !== undefined && normalizedRow.hargabeli !== null
                ? normalizedRow.hargabeli
                : normalizedRow.hargajual || 0,
          satuan: normalizedRow.satuan || 'pcs',
          kategori: normalizedRow.kategori || '',
          stok: stokValue,
          stok_aman: normalizedRow.stokaman || normalizedRow.stok_aman || 0,
          keterangan:
            normalizedRow.keterangan ||
            normalizedRow.deskripsi ||
            normalizedRow.description ||
            ''
        };
      });

      setPreviewData(previewData);
    } catch (error: any) {
      console.error('Error reading file:', error);
      setImportError(error.message || 'Gagal membaca file Excel');
      setPreviewData([]);
    }
  };

  const handleImportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!importFile) {
      setImportError('Silakan pilih file Excel');
      return;
    }

    try {
      setImportLoading(true);
      setImportError(null);

      const name = importFile.name.toLowerCase();
      let workbook: XLSX.WorkBook;
      if (name.endsWith(".csv")) {
        const text = await importFile.text();
        workbook = XLSX.read(text, { type: "string" });
      } else {
        const data = await importFile.arrayBuffer();
        workbook = XLSX.read(data);
      }
      const sheet = workbook.Sheets[workbook.SheetNames[0]];

      const rows: any[][] = XLSX.utils.sheet_to_json(sheet, { header: 1 }) as any[][];

      if (!rows || rows.length === 0) {
        throw new Error('File Excel kosong');
      }

      // Deteksi baris header di 10 baris pertama (atau sampai habis)
      let headerRowIndex = -1;
      for (let i = 0; i < Math.min(rows.length, 10); i++) {
        const row = rows[i] || [];
        const normalizedCells = row
          .map((cell: any) => (cell ?? '').toString().toLowerCase().replace(/[^a-z0-9]/g, ''))
          .filter((v: string) => v.length > 0);

        if (normalizedCells.length === 0) continue;

        const hasKode = normalizedCells.some((v: string) => v.includes('kode'));

        if (hasKode) {
          headerRowIndex = i;
          break;
        }
      }

      if (headerRowIndex === -1) {
        throw new Error('Tidak dapat menemukan baris header (minimal harus ada kolom "Kode") di 10 baris pertama');
      }

      const headerRow = rows[headerRowIndex] || [];
      const dataRows = rows.slice(headerRowIndex + 1);

      const jsonData = dataRows
        .map((row) => {
          const obj: Record<string, any> = {};
          headerRow.forEach((headerCell: any, idx: number) => {
            const key = (headerCell ?? '').toString();
            if (!key) return;
            obj[key] = row[idx];
          });
          return obj;
        })
        .filter((rowObj) => {
          return Object.values(rowObj).some(
            (v) => v !== undefined && v !== null && v !== ''
          );
        });

      if (jsonData.length === 0) {
        throw new Error('File Excel tidak memiliki data setelah baris header');
      }

      // Format data mentah dari Excel (semua kolom opsional, yang wajib hanya kode_barang)
      const rawFormattedData = jsonData.map((row: any) => {
        const normalizedRow: Record<string, any> = {};
        Object.entries(row).forEach(([key, value]) => {
          const normalizedKey = key.toString().toLowerCase().replace(/[^a-z0-9]/g, '');
          normalizedRow[normalizedKey] = value;
        });

        // Hitung stok seperti di preview:
        // - Jika ada kolom "stok" -> pakai langsung
        // - Jika tidak ada, tapi ada "barangmasuk" / "barangkeluar" -> stok = masuk - keluar
        let stokValue = 0;
        const hasStokColumn = Object.prototype.hasOwnProperty.call(normalizedRow, 'stok');
        if (hasStokColumn) {
          const rawStok = normalizedRow.stok;
          stokValue = rawStok !== undefined && rawStok !== null && rawStok !== ''
            ? Number(rawStok) || 0
            : 0;
        } else {
          const rawMasuk = normalizedRow.barangmasuk ?? normalizedRow.barang_masuk;
          const rawKeluar = normalizedRow.barangkeluar ?? normalizedRow.barang_keluar;
          const masukNum = rawMasuk !== undefined && rawMasuk !== null && rawMasuk !== ''
            ? Number(rawMasuk) || 0
            : 0;
          const keluarNum = rawKeluar !== undefined && rawKeluar !== null && rawKeluar !== ''
            ? Number(rawKeluar) || 0
            : 0;
          if (rawMasuk !== undefined || rawKeluar !== undefined) {
            stokValue = masukNum - keluarNum;
          }
        }

        return {
          kode_barang: String(normalizedRow.kodebarang || normalizedRow.kode || ''),
          nama_barang: String(normalizedRow.namabarang || normalizedRow.nama || ''),
          harga:
            Number(
              normalizedRow.harga !== undefined && normalizedRow.harga !== null
                ? normalizedRow.harga
                : normalizedRow.hargabeli !== undefined && normalizedRow.hargabeli !== null
                  ? normalizedRow.hargabeli
                  : normalizedRow.hargajual
            ) || 0,
          satuan: String(normalizedRow.satuan || 'pcs'),
          kategori: String(normalizedRow.kategori || ''),
          stok: stokValue,
          stok_aman:
            normalizedRow.stokaman !== undefined &&
              normalizedRow.stokaman !== null &&
              normalizedRow.stokaman !== ''
              ? Number(normalizedRow.stokaman) || 0
              : 0,
          keterangan: String(
            normalizedRow.keterangan ||
            normalizedRow.deskripsi ||
            normalizedRow.description ||
            ''
          ),
          // Informasi tambahan untuk deteksi supplier & invoice pada batch import
          supplier_name: String(
            normalizedRow.supplier ||
            normalizedRow.suppliername ||
            normalizedRow.namasupplier ||
            ''
          ),
          invoice_number: String(
            normalizedRow.invoicenumber ||
            normalizedRow.invoice ||
            normalizedRow.noinvoice ||
            ''
          ),
        };
      });

      // Gabungkan baris yang memiliki kode_barang sama:
      // - stok dijumlahkan
      // - field lain ditimpa oleh baris terakhir di Excel untuk kode tersebut
      const mergedMap = new Map<string, any>();
      rawFormattedData.forEach((item) => {
        const kode = (item.kode_barang || '').toString().trim();
        if (!kode) return;

        const key = kode.toLowerCase();
        const existing = mergedMap.get(key);

        if (!existing) {
          mergedMap.set(key, { ...item });
          return;
        }

        const newStok = (Number(existing.stok) || 0) + (Number(item.stok) || 0);

        mergedMap.set(key, {
          ...existing,
          ...item,
          stok: newStok,
        });
      });

      const formattedData = Array.from(mergedMap.values());

      // Deteksi supplier & nomor invoice dari data yang sudah digabung (pakai nilai pertama yang terisi)
      let detectedSupplierName = '';
      let detectedInvoiceNumber = '';

      for (const item of formattedData) {
        if (!detectedSupplierName && item.supplier_name) {
          detectedSupplierName = String(item.supplier_name).trim();
        }
        if (!detectedInvoiceNumber && item.invoice_number) {
          detectedInvoiceNumber = String(item.invoice_number).trim();
        }
        if (detectedSupplierName && detectedInvoiceNumber) {
          break;
        }
      }

      // Import Master Barang sekarang hanya mengubah data warehouse_item
      // tanpa membuat catatan goods_receipt / goods_receipt_item.

      // Ambil master barang gudang terbaru untuk deteksi SKU yang sudah ada / belum
      let existingItems: any[] = [];
      try {
        const existingRes = await fetch('/api/warehouse/warehouse-item');
        if (existingRes.ok) {
          const existingJson = await existingRes.json().catch(() => null);
          if (existingJson?.success && Array.isArray(existingJson.data)) {
            existingItems = existingJson.data;
          }
        }
      } catch (err) {
        console.error('Gagal mengambil master barang gudang sebelum import:', err);
      }

      // Kelompokkan existingItems per SKU untuk menggabungkan duplikat di database juga
      const skuGroups = new Map<string, any[]>();
      existingItems.forEach((it) => {
        const sku = (it.sku || '').toString().trim();
        if (!sku) return;
        const key = sku.toLowerCase();
        const arr = skuGroups.get(key) || [];
        arr.push(it);
        skuGroups.set(key, arr);
      });

      // skuMap hanya menyimpan satu item "utama" per SKU, dengan qty yang sudah dijumlahkan
      const skuMap = new Map<string, any>();
      const duplicateIdsToDelete: string[] = [];

      skuGroups.forEach((group, key) => {
        if (!group || group.length === 0) return;

        const primary = { ...group[0] };
        const others = group.slice(1);

        // Simpan qty existing sebagai referensi saja (kalau nanti perlu)
        const mergedQty = group.reduce((sum, g) => {
          const q = Number(g.qty ?? 0) || 0;
          return sum + q;
        }, 0);

        (primary as any)._merged_qty = mergedQty;
        skuMap.set(key, primary);

        // Tandai ID duplikat untuk dihapus setelah import selesai
        others.forEach((o) => {
          const id = o.item_id || o.id;
          if (id !== undefined && id !== null) {
            duplicateIdsToDelete.push(String(id));
          }
        });
      });

      // Kirim satu per satu ke endpoint warehouse-item (sudah digabung per kode_barang)
      for (let i = 0; i < formattedData.length; i++) {
        const item = formattedData[i];

        const rawSku = (item.kode_barang || '').toString().trim();
        if (!rawSku) {
          console.warn(`Baris ke-${i + 1} dilewati karena tidak ada kode_barang`);
          continue;
        }

        const skuKey = rawSku.toLowerCase();
        const existing = skuMap.get(skuKey);

        // Cari ID kategori berdasarkan nama (case-insensitive). Kalau tidak ketemu, biarkan null.
        let itemCategoryId: string | null = null;
        if (item.kategori) {
          const kategoriName = item.kategori.toString().trim().toLowerCase();
          const foundKategori = kategoriList.find((kat: any) => {
            const name = (kat?.name || '').toString().trim().toLowerCase();
            return name === kategoriName;
          });
          if (foundKategori?.id !== undefined && foundKategori?.id !== null) {
            itemCategoryId = String(foundKategori.id);
          }
        }

        // Cari ID unit berdasarkan nama (case-insensitive). Kalau tidak ketemu, biarkan null.
        let itemUnitId: string | null = null;
        if (item.satuan) {
          const unitName = item.satuan.toString().trim().toLowerCase();
          const foundUnit = unitList.find((u: any) => {
            const name = (u?.name || "").toString().trim().toLowerCase();
            return name === unitName;
          });
          if (foundUnit?.id !== undefined && foundUnit?.id !== null) {
            itemUnitId = String(foundUnit.id);
          }
        }

        // Jika SKU sudah ada -> update (PUT). Import TIDAK mengubah stok, hanya master data.
        if (existing) {
          const hasSafetyStockInFile =
            item.stok_aman !== undefined && item.stok_aman !== null && item.stok_aman !== 0;

          const safetyFromFile = hasSafetyStockInFile
            ? Number(item.stok_aman) || 0
            : Number(existing.safety_stock_warehouse ?? 0) || 0;

          const payload: any = {
            id: existing.item_id || existing.id,
            sku: rawSku,
            name: item.nama_barang || existing.item_name || existing.name,
            safety_stock_warehouse: safetyFromFile,
            description: item.keterangan || existing.description || null,
            transfer_price:
              item.harga ||
              existing.transfer_price ||
              existing.cost_per_qty ||
              0,
            base_cost: existing.base_cost ?? null,
            item_category_id:
              itemCategoryId !== null
                ? itemCategoryId
                : (existing.category_id !== undefined && existing.category_id !== null
                  ? String(existing.category_id)
                  : null),
            unit_id:
              itemUnitId !== null
                ? itemUnitId
                : (existing.unit_id !== undefined && existing.unit_id !== null
                  ? String(existing.unit_id)
                  : null),
          };

          const res = await fetch('/api/warehouse/warehouse-item', {
            method: 'PUT',
            headers: {
              'Content-Type': 'application/json',
              'Accept': 'application/json',
            },
            body: JSON.stringify(payload),
          });

          const contentType = res.headers.get('content-type') || '';
          let resJson: any = null;
          if (contentType.includes('application/json')) {
            resJson = await res.json().catch(() => null);
          }

          if (!res.ok || resJson?.success === false) {
            const message =
              (resJson && (resJson.message || resJson.error)) ||
              `Gagal mengimpor (update) data pada baris ke-${i + 1}`;
            throw new Error(message);
          }
        } else {
          if (!item.nama_barang || !item.nama_barang.trim()) {
            console.warn(`Baris ke-${i + 1} dilewati karena nama_barang kosong untuk SKU baru`);
            continue;
          }

          const safetyFromFile =
            item.stok_aman !== undefined && item.stok_aman !== null
              ? Number(item.stok_aman) || 0
              : 0;

          const payload: any = {
            sku: item.kode_barang || null,
            name: item.nama_barang,
            safety_stock: safetyFromFile,
            description: item.keterangan || null,
            transfer_price: item.harga,
            item_category_id: itemCategoryId,
            unit_id: itemUnitId,
          };

          const res = await fetch('/api/warehouse/warehouse-item', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Accept': 'application/json',
            },
            body: JSON.stringify(payload),
          });

          const contentType = res.headers.get('content-type') || '';
          let resJson: any = null;
          if (contentType.includes('application/json')) {
            resJson = await res.json().catch(() => null);
          }

          if (!res.ok || resJson?.success === false) {
            const message =
              (resJson && (resJson.message || resJson.error)) ||
              `Gagal mengimpor (insert) data pada baris ke-${i + 1}`;
            throw new Error(message);
          }
        }
      }

      // Hapus baris-baris duplikat lama di database (kalau ada) dengan soft delete
      for (let i = 0; i < duplicateIdsToDelete.length; i++) {
        const id = duplicateIdsToDelete[i];
        try {
          await fetch('/api/warehouse/delete-item', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({ id }),
          });
        } catch (err) {
          console.error('Gagal menghapus item duplikat (soft delete):', err);
        }
      }

      // Refresh data dan tampilkan popup sukses
      await fetchItems();
      setIsImportModalOpen(false);
      setImportSuccessCount(formattedData.length);
    } catch (error: any) {
      console.error('Import error:', error);
      setImportError(error.message || 'Terjadi kesalahan saat mengimpor data. Pastikan Anda sudah login dan memiliki akses yang sesuai.');
    } finally {
      setImportLoading(false);
    }
  };

  const handleCloseAddModal = () => {
    setIsAddModalOpen(false);
    resetForm();
  };

  // Ambil warehouse_id aktif untuk user ini dari /api/warehouse/admin
  // sebagai fallback ketika activeWarehouseId belum ter-set.
  useEffect(() => {
    const loadWarehouseForUser = async () => {
      try {
        const res = await fetch("/api/warehouse/admin");
        const json = await res.json().catch(() => null);
        const rows = (json as any)?.data || json;
        if (Array.isArray(rows) && rows.length > 0) {
          const first = rows[0];
          const wid = first?.warehouse_id || first?.id || null;
          if (wid) {
            setWarehouseId(String(wid));
          }
        }
      } catch (e) {
        console.error("Failed to load warehouse for master-barang:", e);
      }
    };

    loadWarehouseForUser();
  }, []);

  const fetchItems = async () => {
    try {
      setItemsLoading(true);
      setItemsError(null);

      const effectiveWarehouseId = activeWarehouseId || warehouseId;

      const url = effectiveWarehouseId
        ? `/api/warehouse/warehouse-item?warehouse_id=${encodeURIComponent(effectiveWarehouseId)}`
        : "/api/warehouse/warehouse-item";

      const res = await fetch(url, {
        cache: "no-store",
      });

      if (res.status === 401) {
        const json = await res.json().catch(() => null);
        const msg =
          json?.message ||
          "Sesi login Anda sudah berakhir. Silakan logout lalu login kembali untuk memuat data barang gudang.";
        console.error("Fetch warehouse items unauthorized (401):", msg);
        setItemsError(msg);
        setItems([]);
        return;
      }

      if (!res.ok) {
        const json = await res.json().catch(() => null);
        const msg =
          json?.message ||
          "Gagal mengambil data barang gudang. Pastikan Anda sudah terkonfigurasi.";
        console.error("Fetch warehouse items failed:", msg);
        setItemsError(msg);
        setItems([]);
        return;
      }

      const json = await res.json().catch(() => null);
      if (json?.success && Array.isArray(json.data)) {
        setItems(json.data);
      } else {
        setItems([]);
      }
    } catch (err) {
      console.error("Error fetching warehouse items untuk Master Barang:", err);
      setItemsError("Gagal mengambil data barang gudang. Pastikan Anda sudah terkonfigurasi.");
      setItems([]);
    } finally {
      setItemsLoading(false);
    }
  };

  const fetchCategories = async () => {
    try {
      const res = await fetch("/api/warehouse/category-item");
      if (!res.ok) {
        setKategoriList([]);
        return;
      }
      const json = await res.json().catch(() => null);
      if (json?.success && Array.isArray(json.data)) {
        setKategoriList(json.data);
      } else {
        setKategoriList([]);
      }
    } catch (err) {
      console.error("Error fetching warehouse categories:", err);
      setKategoriList([]);
    }
  };

  const fetchSubcategories = async () => {
    try {
      const res = await fetch("/api/warehouse/item-subcategory");
      if (!res.ok) {
        setSubkategoriList([]);
        return;
      }
      const json = await res.json().catch(() => null);
      if (json?.success && Array.isArray(json.data)) {
        setSubkategoriList(json.data);
      } else {
        setSubkategoriList([]);
      }
    } catch (err) {
      console.error("Error fetching item subcategories:", err);
      setSubkategoriList([]);
    }
  };

  useEffect(() => {
    fetchItems();
    fetchCategories();
    fetchSubcategories();
    fetchUnits();
  }, [activeWarehouseId, warehouseId]);

  const handleSort = (
    field:
      | "kode"
      | "nama"
      | "satuan"
      | "hargaJual"
      | "hargaBeli"
      | "kategori"
      | "subkategori"
      | "stok"
      | "stokAman"
      | "status"
      | "keterangan"
      | "dibuat"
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

  const getSortIcon = (
    field:
      | "kode"
      | "nama"
      | "satuan"
      | "hargaJual"
      | "hargaBeli"
      | "kategori"
      | "subkategori"
      | "stok"
      | "stokAman"
      | "status"
      | "keterangan"
      | "dibuat"
  ) => {
    if (sortField !== field || sortDirection === "none") return "⇅";
    if (sortDirection === "asc") return "↑";
    return "↓";
  };

  const normalizeSkuForDisplay = (sku: string | null | undefined) => {
    const raw = (sku || "").toString().trim();
    if (!raw) return "";
    const cleaned = raw.replace(/^WH-/i, "");
    return cleaned;
  };

  const filteredItems = items.filter((item) => {
    const q = searchQuery.trim().toLowerCase();

    // 1) Search text (kode/nama/kategori/subkategori)
    if (q) {
      const kode = normalizeSkuForDisplay(item.sku || "").toLowerCase();
      const nama = (item.item_name || item.name || "").toLowerCase();
      const kategori = (item.category_name || "").toLowerCase();
      const subkategori = (item.subcategory_name || "").toLowerCase();
      const ok =
        kode.includes(q) ||
        nama.includes(q) ||
        kategori.includes(q) ||
        subkategori.includes(q);
      if (!ok) return false;
    }

    // 2) Filter kategori/subkategori berdasarkan ID
    if (filterKategoriId) {
      const itemCatId = item.category_id !== undefined && item.category_id !== null
        ? String(item.category_id)
        : "";
      if (itemCatId !== filterKategoriId) return false;
    }

    if (filterSubkategoriId) {
      const itemSubId = item.item_subcategory_id !== undefined && item.item_subcategory_id !== null
        ? String(item.item_subcategory_id)
        : "";
      if (itemSubId !== filterSubkategoriId) return false;
    }

    // 3) Filter status mengikuti logic pewarnaan tabel
    if (filterStatus) {
      const qtyVal = Number(item.qty ?? 0);
      const safeVal = Number(item.safety_stock ?? 0);
      const hasSafeStock = Number.isFinite(safeVal) && safeVal > 0;
      const isLowStock = hasSafeStock ? qtyVal <= safeVal : false;

      if (filterStatus === "aman") {
        if (!hasSafeStock) return false;
        if (isLowStock) return false;
      } else if (filterStatus === "tidak_aman") {
        if (!hasSafeStock) return false;
        if (!isLowStock) return false;
      }
    }

    return true;
  });

  const sortedItems = [...filteredItems].sort((a, b) => {
    if (!sortField || sortDirection === "none") return 0;

    let aVal: any = null;
    let bVal: any = null;

    if (sortField === "kode") {
      aVal = normalizeSkuForDisplay(a.sku || "");
      bVal = normalizeSkuForDisplay(b.sku || "");
    } else if (sortField === "nama") {
      aVal = a.item_name || a.name || "";
      bVal = b.item_name || b.name || "";
    } else if (sortField === "satuan") {
      aVal = a.unit_name || "";
      bVal = b.unit_name || "";
    } else if (sortField === "hargaJual") {
      const aHargaJual =
        a.transfer_price ??
        a.cost_per_qty ??
        a.base_cost ??
        0;
      const bHargaJual =
        b.transfer_price ??
        b.cost_per_qty ??
        b.base_cost ??
        0;
      aVal = aHargaJual;
      bVal = bHargaJual;
    } else if (sortField === "hargaBeli") {
      const aHargaBeli = a.base_cost ?? 0;
      const bHargaBeli = b.base_cost ?? 0;
      aVal = aHargaBeli;
      bVal = bHargaBeli;
    } else if (sortField === "kategori") {
      aVal = a.category_name || "";
      bVal = b.category_name || "";
    } else if (sortField === "subkategori") {
      aVal = a.subcategory_name || "";
      bVal = b.subcategory_name || "";
    } else if (sortField === "stok") {
      aVal = a.qty ?? 0;
      bVal = b.qty ?? 0;
    } else if (sortField === "stokAman") {
      aVal = a.safety_stock ?? 0;
      bVal = b.safety_stock ?? 0;
    } else if (sortField === "status") {
      const aQty = Number(a.qty ?? 0);
      const aSafe = Number(a.safety_stock ?? 0);
      const bQty = Number(b.qty ?? 0);
      const bSafe = Number(b.safety_stock ?? 0);
      const aIsSafe = aQty > aSafe;
      const bIsSafe = bQty > bSafe;
      aVal = aIsSafe ? 0 : 1;
      bVal = bIsSafe ? 0 : 1;
    } else if (sortField === "keterangan") {
      aVal = a.description || "";
      bVal = b.description || "";
    } else if (sortField === "dibuat") {
      const aDate = a.updated_at || a.created_at;
      const bDate = b.updated_at || b.created_at;
      aVal = aDate ? new Date(aDate).getTime() : 0;
      bVal = bDate ? new Date(bDate).getTime() : 0;
    }

    // Khusus kolom Kode: 'asc' = kecil -> besar (A..Z), 'desc' = besar -> kecil (Z..A)
    if (sortField === "kode" && typeof aVal === "string" && typeof bVal === "string") {
      const aStr = aVal.trim();
      const bStr = bVal.trim();

      const isANumeric = /^\d+$/.test(aStr);
      const isBNumeric = /^\d+$/.test(bStr);

      if (isANumeric && isBNumeric) {
        const numA = Number(aStr) || 0;
        const numB = Number(bStr) || 0;
        const cmpNum = numA - numB;
        return sortDirection === "asc" ? cmpNum : -cmpNum;
      }

      const cmpStr = aStr.localeCompare(bStr, "id-ID");
      return sortDirection === "asc" ? cmpStr : -cmpStr;
    }

    // Khusus kolom Nama & Kategori: ascending = angka dulu (kecil->besar), lalu teks A->Z.
    // Descending = teks Z->A dulu, lalu angka besar->kecil.
    if (
      (sortField === "nama" || sortField === "kategori") &&
      typeof aVal === "string" &&
      typeof bVal === "string"
    ) {
      const aStr = aVal.trim();
      const bStr = bVal.trim();

      const isANumeric = /^\d+$/.test(aStr);
      const isBNumeric = /^\d+$/.test(bStr);

      // Jika keduanya angka murni -> urutkan numerik
      if (isANumeric && isBNumeric) {
        const numA = Number(aStr) || 0;
        const numB = Number(bStr) || 0;
        const cmpNum = numA - numB;
        return sortDirection === "asc" ? cmpNum : -cmpNum;
      }

      // Jika salah satu angka dan yang lain teks
      if (isANumeric !== isBNumeric) {
        // Ascending: angka dulu
        if (sortDirection === "asc") {
          return isANumeric ? -1 : 1;
        }
        // Descending: teks dulu
        return isANumeric ? 1 : -1;
      }

      // Keduanya teks biasa -> urutkan alfabetis
      const cmpStr = aStr.localeCompare(bStr, "id-ID");
      return sortDirection === "asc" ? cmpStr : -cmpStr;
    }

    if (typeof aVal === "string" && typeof bVal === "string") {
      const aStr = aVal.trim();
      const bStr = bVal.trim();

      const isANumeric = /^\d+$/.test(aStr);
      const isBNumeric = /^\d+$/.test(bStr);

      // Jika keduanya angka murni (hanya digit), urutkan secara numerik
      if (isANumeric && isBNumeric) {
        const numA = Number(aStr) || 0;
        const numB = Number(bStr) || 0;
        const cmpNum = numA - numB;
        // sortDirection "asc" = terbesar dulu, "desc" = terkecil dulu
        return sortDirection === "asc" ? -cmpNum : cmpNum;
      }

      // Selain itu, urutkan alfabetis biasa
      const cmpStr = aStr.localeCompare(bStr, "id-ID");
      // sortDirection "asc" = terbesar (Z) dulu, "desc" = terkecil (A) dulu
      return sortDirection === "asc" ? -cmpStr : cmpStr;
    }

    const numA = Number(aVal) || 0;
    const numB = Number(bVal) || 0;
    const cmp = numA - numB;
    // sortDirection "asc" = terbesar dulu, "desc" = terkecil dulu
    return sortDirection === "asc" ? -cmp : cmp;
  });

  const getRangeDates = () => {
    if (exportRangeType === "all") return { start: null as Date | null, end: null as Date | null };

    const today = new Date();
    const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const endOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 23, 59, 59, 999);

    if (exportRangeType === "today") {
      return { start: startOfToday, end: endOfToday };
    }

    if (exportRangeType === "this_month") {
      const start = new Date(today.getFullYear(), today.getMonth(), 1);
      const end = new Date(today.getFullYear(), today.getMonth() + 1, 0, 23, 59, 59, 999);
      return { start, end };
    }

    if (exportRangeType === "custom") {
      if (!exportStartDate && !exportEndDate) {
        return { start: null, end: null };
      }
      const start = exportStartDate
        ? new Date(exportStartDate + "T00:00:00")
        : null;
      const end = exportEndDate
        ? new Date(exportEndDate + "T23:59:59")
        : null;
      return { start, end };
    }

    return { start: null, end: null };
  };

  const isWithinRange = (dateValue: string | Date | null | undefined) => {
    const { start, end } = getRangeDates();
    if (!start && !end) return true;
    if (!dateValue) return false;
    const d = new Date(dateValue);
    if (Number.isNaN(d.getTime())) return false;
    if (start && d < start) return false;
    if (end && d > end) return false;
    return true;
  };

  const handleExportView = () => {
    if (!sortedItems.length) return;

    const inRange = (value: number, minStr?: string, maxStr?: string) => {
      const hasMin = minStr !== undefined && minStr !== null && String(minStr).trim() !== "";
      const hasMax = maxStr !== undefined && maxStr !== null && String(maxStr).trim() !== "";
      const min = hasMin ? Number(minStr) : null;
      const max = hasMax ? Number(maxStr) : null;
      if (min !== null && value < min) return false;
      if (max !== null && value > max) return false;
      return true;
    };

    const rowsAll = sortedItems
      .filter((item) => {
        const createdOrUpdated = item.updated_at ?? item.created_at;
        if (!isWithinRange(createdOrUpdated || null)) return false;

        // Filter per kolom hanya jika togglenya aktif
        // 1) Satuan
        if (exportColumnsJadi.satuan) {
          const unitName = (item.unit_name || "").toString().trim().toLowerCase();
          const activeUnits = (Object.keys(exportJadiUnitPills) as (keyof typeof exportJadiUnitPills)[]).filter(
            (u) => exportJadiUnitPills[u]
          );
          if (activeUnits.length > 0) {
            const matched = activeUnits.some((u) => unitName === u.toLowerCase());
            if (!matched) return false;
          }
        }

        // 2) Harga
        if (exportColumnsJadi.harga) {
          const price =
            item.cost_per_qty !== undefined && item.cost_per_qty !== null
              ? Number(item.cost_per_qty) || 0
              : item.base_cost !== undefined && item.base_cost !== null
                ? Number(item.base_cost) || 0
                : 0;
          if (
            !inRange(
              price,
              exportJadiRanges.hargaAwal,
              exportJadiRanges.hargaAkhir
            )
          ) {
            return false;
          }
        }

        // 3) Stok (qty)
        if (exportColumnsJadi.stok) {
          const stokVal = Number(item.qty ?? 0) || 0;
          if (!inRange(stokVal, exportJadiRanges.stokAwal, exportJadiRanges.stokAkhir)) {
            return false;
          }
        }

        // 4) Stok Aman
        if (exportColumnsJadi.stokAman) {
          const stokAmanVal = Number(item.safety_stock ?? 0) || 0;
          if (
            !inRange(
              stokAmanVal,
              exportJadiRanges.stokAmanAwal,
              exportJadiRanges.stokAmanAkhir
            )
          ) {
            return false;
          }
        }

        return true;
      })
      .map((item) => {
        const rawSku = (item.sku || "").toString().trim();
        const displaySku = rawSku
          ? `WH-${rawSku.replace(/^WH-/i, "")}`
          : "";

        const price =
          item.cost_per_qty !== undefined && item.cost_per_qty !== null
            ? Number(item.cost_per_qty) || 0
            : item.base_cost !== undefined && item.base_cost !== null
              ? Number(item.base_cost) || 0
              : 0;

        const createdOrUpdated = item.updated_at ?? item.created_at;
        const tanggal = createdOrUpdated
          ? new Date(createdOrUpdated).toLocaleDateString("id-ID")
          : "";

        return {
          Kode: displaySku,
          Nama: item.item_name || item.name || "",
          Satuan: item.unit_name || "",
          Harga: price,
          Kategori: item.category_name || "",
          Subkategori: item.subcategory_name || "",
          Stok: item.qty ?? 0,
          "Stok Aman": item.safety_stock ?? 0,
          Keterangan: item.description || "",
          Dibuat: tanggal,
        };
      });

    const selectedCols = exportColumnsJadi;

    const headersOrder = [
      "Kode",
      "Nama",
      "Satuan",
      "Harga",
      "Kategori",
      "Subkategori",
      "Stok",
      "Stok Aman",
      "Keterangan",
      "Dibuat",
    ];

    const headers = headersOrder.filter((h) => {
      if (h === "Kode") return selectedCols.kode;
      if (h === "Nama") return selectedCols.nama;
      if (h === "Satuan") return selectedCols.satuan;
      if (h === "Harga") return selectedCols.harga;
      if (h === "Stok") return selectedCols.stok;
      if (h === "Stok Aman") return selectedCols.stokAman;
      if (h === "Kategori") return selectedCols.kategori;
      if (h === "Subkategori") return selectedCols.subkategori;
      if (h === "Keterangan") return selectedCols.keterangan;
      if (h === "Dibuat") return true;
      return true;
    });

    const rows = rowsAll.map((row) => {
      const obj: Record<string, any> = {};
      headers.forEach((h) => {
        obj[h] = (row as any)[h];
      });
      return obj;
    });

    if (!rows.length) {
      window.alert("Tidak ada data dalam jangka waktu yang dipilih.");
      return;
    }

    const worksheet = XLSX.utils.json_to_sheet([]);
    // Header akan berada di baris 6, data mulai baris 7
    XLSX.utils.sheet_add_json(worksheet, rows, { origin: "E6" });

    // Tambahkan judul di baris 4 (merge-center E4:K4)
    const todayView = new Date().toLocaleDateString("id-ID");
    const titleCellViewAddr = "E4";
    (worksheet as any)[titleCellViewAddr] = {
      t: "s",
      v: `Export Master Barang - ${todayView}`,
      s: {
        font: { bold: true, sz: 16 },
        alignment: { horizontal: "center", vertical: "center" },
      },
    };
    const mergesView = (worksheet as any)["!merges"] || [];
    const lastHeaderColIndexView = 4 + headers.length - 1; // mulai dari kolom E (4)
    mergesView.push({
      s: { r: 3, c: 4 }, // E4
      e: { r: 4, c: lastHeaderColIndexView }, // baris 5, kolom terakhir header
    });
    (worksheet as any)["!merges"] = mergesView;

    // Hitung lebar kolom dinamis berdasarkan panjang header dan isi
    const headersForWidth = rows.length > 0 ? Object.keys(rows[0]) : [];
    const colWidths: number[] = headersForWidth.map((h) => String(h).length);
    for (const row of rows) {
      headersForWidth.forEach((h, idx) => {
        const val = (row as any)[h];
        const str = val === undefined || val === null ? "" : String(val);
        if (str.length > colWidths[idx]) {
          colWidths[idx] = str.length;
        }
      });
    }
    const colsForHeaders = colWidths.map((len, idx) => {
      const min = 8;
      const max = 40;
      const base = Math.min(Math.max(len + 2, min), max);
      // Khusus beberapa kolom teks panjang (Nama, Keterangan) boleh sedikit lebih lebar
      const headerName = headersForWidth[idx];
      if (headerName === "Nama" || headerName === "Keterangan") {
        return { wch: Math.min(base + 10, max) };
      }
      return { wch: base };
    });
    worksheet["!cols"] = [
      { wch: 4 }, // A (kosong)
      { wch: 4 }, // B (kosong)
      { wch: 4 }, // C (kosong)
      { wch: 4 }, // D (kosong)
      ...colsForHeaders,
    ];

    // Tebalkan dan center-align header (baris 6, mulai kolom E)
    headersForWidth.forEach((_, idx) => {
      const cellAddress = XLSX.utils.encode_cell({ r: 5, c: 4 + idx });
      const cell = (worksheet as any)[cellAddress];
      if (cell && typeof cell === "object") {
        cell.s = {
          ...(cell.s || {}),
          font: {
            ...((cell.s as any)?.font || {}),
            bold: true,
          },
          alignment: {
            ...((cell.s as any)?.alignment || {}),
            horizontal: "center",
            vertical: "center",
          },
        };
      }
    });

    // Tambahkan border hitam ke semua cell yang terisi,
    // dan pastikan area judul yang di-merge (E4:K5) ikut ter-cover
    const rangeRefView = (worksheet as any)["!ref"];
    if (rangeRefView) {
      const range = XLSX.utils.decode_range(rangeRefView);
      const titleStartRow = 3; // index 3 = Excel row 4
      const titleEndRow = 4;   // index 4 = Excel row 5
      const titleStartCol = 4; // kolom E
      const titleEndCol = 4 + headers.length - 1; // E..K dst
      for (let r = range.s.r; r <= range.e.r; r++) {
        for (let c = range.s.c; c <= range.e.c; c++) {
          const addr = XLSX.utils.encode_cell({ r, c });
          let cell = (worksheet as any)[addr];
          // Jika cell kosong tapi berada di dalam area judul yang di-merge,
          // buatkan cell kosong agar border tetap terlihat menyatu
          if (!cell && r >= titleStartRow && r <= titleEndRow && c >= titleStartCol && c <= titleEndCol) {
            (worksheet as any)[addr] = { t: "s", v: "" };
            cell = (worksheet as any)[addr];
          }
          if (!cell) continue;
          cell.s = {
            ...(cell.s || {}),
            border: {
              top: { style: "medium", color: { rgb: "000000" } },
              bottom: { style: "medium", color: { rgb: "000000" } },
              left: { style: "medium", color: { rgb: "000000" } },
              right: { style: "medium", color: { rgb: "000000" } },
            },
          };
        }
      }
    }

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Master Barang");

    if (exportFormat === "csv") {
      // Untuk CSV, buat worksheet baru tanpa padding kolom/baris,
      // dengan urutan kolom persis mengikuti headers yang dipilih (data jadi).
      const csvSheet = XLSX.utils.json_to_sheet(rows, { header: headers });
      const csv = XLSX.utils.sheet_to_csv(csvSheet, { FS: ";" });
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "data-barang.csv";
      a.click();
      URL.revokeObjectURL(url);
    } else if (exportFormat === "pdf") {
      const doc = new jsPDF("l", "mm", "a4");

      const title = `Export Master Barang - ${todayView}`;
      doc.setFontSize(14);
      const pageWidth = doc.internal.pageSize.getWidth();
      doc.text(title, pageWidth / 2, 15, { align: "center" });

      const body = rows.map((row) =>
        headers.map((h) => {
          const val = (row as any)[h];
          return val === undefined || val === null ? "" : String(val);
        })
      );

      (autoTable as any)(doc, {
        head: [headers],
        body,
        startY: 20,
        styles: {
          fontSize: 8,
        },
        headStyles: {
          fillColor: [18, 131, 227],
          textColor: 255,
          halign: "center",
        },
        bodyStyles: {
          halign: "center",
        },
        margin: { left: 10, right: 10 },
      });

      doc.save("data-barang.pdf");
    } else {
      XLSX.writeFile(workbook, "data-barang.xlsx");
    }
  };

  const handleExportRaw = async () => {
    if (!items.length) return;

    try {
      // 1) Ambil seluruh goods_receipt dan goods_receipt_item (stok masuk)
      const [grRes, griRes] = await Promise.all([
        fetch("/api/goods-receipt"),
        fetch("/api/goods-receipt-item"),
      ]);

      let receipts: any[] = [];
      if (grRes.ok) {
        const grJson = await grRes.json().catch(() => []);
        if (Array.isArray(grJson)) {
          receipts = grJson;
        }
      }

      let receiptItems: any[] = [];
      if (griRes.ok) {
        const griJson = await griRes.json().catch(() => []);
        if (Array.isArray(griJson)) {
          receiptItems = griJson;
        }
      }

      // Filter hanya goods_receipt hasil import Excel (mengikuti halaman Stok Masuk)
      const importReceiptIdsAll = new Set<string>();
      const receiptDateMap = new Map<string, string | Date | null>();

      for (const gr of receipts as any[]) {
        const status = (gr as any).status || "";
        const note = (gr as any).note || "";
        const dateValue =
          (gr as any).received_at ||
          (gr as any).created_at ||
          (gr as any).updated_at ||
          null;
        const isImport =
          status === "import_excel" ||
          (typeof note === "string" && note.includes("Import Excel Data Barang"));

        if (!isImport) continue;

        const id = (gr as any).id;
        if (!id) continue;

        const idStr = String(id);
        importReceiptIdsAll.add(idStr);
        receiptDateMap.set(idStr, dateValue);
      }

      // Hitung total barang masuk kumulatif per item_id dari semua import Excel
      const totalMasukMap = new Map<string, number>();

      for (const row of receiptItems as any[]) {
        const grId = (row as any).goods_receipt_id;
        const itemId = (row as any).item_id;
        if (!grId || !itemId) continue;
        const grIdStr = String(grId);
        if (!importReceiptIdsAll.has(grIdStr)) continue;

        const dateValue = receiptDateMap.get(grIdStr) || null;
        if (!isWithinRange(dateValue)) continue;

        const qty = Number((row as any).qty ?? 0) || 0;
        const key = String(itemId);

        totalMasukMap.set(key, (totalMasukMap.get(key) || 0) + qty);
      }

      // 2) Ambil seluruh transaksi ke outlet untuk hitung barang keluar
      const txRes = await fetch("/api/warehouse-transaction-history");
      let totalKeluarMap = new Map<string, number>();

      if (txRes.ok) {
        const txJson = await txRes.json().catch(() => ({}));
        if (txJson && txJson.success && Array.isArray(txJson.data)) {
          for (const sale of txJson.data as any[]) {
            const saleDate =
              (sale as any).created_at ||
              (sale as any).updated_at ||
              (sale as any).transaction_date ||
              null;
            if (!isWithinRange(saleDate)) continue;

            const itemsArr = Array.isArray((sale as any).items)
              ? ((sale as any).items as any[])
              : [];
            for (const it of itemsArr) {
              const itemId = (it as any).item_id;
              if (!itemId) continue;
              const qty = Number((it as any).qty ?? 0) || 0;
              const key = String(itemId);
              totalKeluarMap.set(key, (totalKeluarMap.get(key) || 0) + qty);
            }
          }
        }
      }

      // 3) Bentuk baris export per item gudang
      const inRange = (value: number, minStr?: string, maxStr?: string) => {
        const hasMin = minStr !== undefined && minStr !== null && String(minStr).trim() !== "";
        const hasMax = maxStr !== undefined && maxStr !== null && String(maxStr).trim() !== "";
        const min = hasMin ? Number(minStr) : null;
        const max = hasMax ? Number(maxStr) : null;
        if (min !== null && value < min) return false;
        if (max !== null && value > max) return false;
        return true;
      };

      const rowsAll = items.map((item) => {
        const itemId = String(item.item_id ?? item.id ?? "");
        const rawSku = (item.sku || "").toString().trim();
        const cleanedSku = rawSku.replace(/^WH-/i, "");

        const totalMasukTo = totalMasukMap.get(itemId) || 0;
        const totalKeluarTo = totalKeluarMap.get(itemId) || 0;
        const stokAman = Number(item.safety_stock ?? 0) || 0;
        const price =
          item.cost_per_qty !== undefined && item.cost_per_qty !== null
            ? Number(item.cost_per_qty) || 0
            : item.base_cost !== undefined && item.base_cost !== null
              ? Number(item.base_cost) || 0
              : 0;

        const barangMasuk = totalMasukTo;
        const barangKeluar = totalKeluarTo;
        const stokAkhir = barangMasuk - barangKeluar;

        return {
          "Kode Barang": cleanedSku,
          "Nama Barang": item.item_name || item.name || "",
          Satuan: item.unit_name || "",
          Harga: price,
          Kategori: item.category_name || "",
          Subkategori: item.subcategory_name || "",
          "Barang Masuk": barangMasuk,
          "Barang Keluar": barangKeluar,
          "Stok Akhir": stokAkhir,
          "Stok Aman": stokAman,
          Keterangan: item.description || "",
        };
      })
        .filter((row) => {
          // Filter berdasarkan unit hanya jika kolom satuan aktif
          if (exportColumnsMentah.satuan) {
            const unitName = (row.Satuan || "").toString().trim().toLowerCase();
            const activeUnits = (Object.keys(exportMentahUnitPills) as (keyof typeof exportMentahUnitPills)[]).filter(
              (u) => exportMentahUnitPills[u]
            );
            if (activeUnits.length > 0) {
              const matched = activeUnits.some((u) => unitName === u.toLowerCase());
              if (!matched) return false;
            }
          }

          // Harga
          if (exportColumnsMentah.harga) {
            const hargaVal = Number((row as any).Harga ?? 0) || 0;
            if (!inRange(hargaVal, exportMentahRanges.hargaAwal, exportMentahRanges.hargaAkhir)) {
              return false;
            }
          }

          // Barang Masuk
          if (exportColumnsMentah.barangMasuk) {
            const masukVal = Number((row as any)["Barang Masuk"] ?? 0) || 0;
            if (
              !inRange(
                masukVal,
                exportMentahRanges.barangMasukAwal,
                exportMentahRanges.barangMasukAkhir
              )
            ) {
              return false;
            }
          }

          // Barang Keluar
          if (exportColumnsMentah.barangKeluar) {
            const keluarVal = Number((row as any)["Barang Keluar"] ?? 0) || 0;
            if (
              !inRange(
                keluarVal,
                exportMentahRanges.barangKeluarAwal,
                exportMentahRanges.barangKeluarAkhir
              )
            ) {
              return false;
            }
          }

          // Stok Akhir
          if (exportColumnsMentah.stokAkhir) {
            const stokAkhirVal = Number((row as any)["Stok Akhir"] ?? 0) || 0;
            if (
              !inRange(
                stokAkhirVal,
                exportMentahRanges.stokAkhirAwal,
                exportMentahRanges.stokAkhirAkhir
              )
            ) {
              return false;
            }
          }

          // Stok Aman
          if (exportColumnsMentah.stokAman) {
            const stokAmanVal = Number((row as any)["Stok Aman"] ?? 0) || 0;
            if (
              !inRange(
                stokAmanVal,
                exportMentahRanges.stokAmanAwal,
                exportMentahRanges.stokAmanAkhir
              )
            ) {
              return false;
            }
          }

          return true;
        });

      const selectedCols = exportColumnsMentah;

      const headersOrder = [
        "Kode Barang",
        "Nama Barang",
        "Satuan",
        "Harga",
        "Kategori",
        "Subkategori",
        "Barang Masuk",
        "Barang Keluar",
        "Stok Akhir",
        "Stok Aman",
        "Keterangan",
      ];

      const headers = headersOrder.filter((h) => {
        if (h === "Nama Barang") return selectedCols.nama;
        if (h === "Satuan") return selectedCols.satuan;
        if (h === "Harga") return selectedCols.harga;
        if (h === "Barang Masuk") return selectedCols.barangMasuk;
        if (h === "Barang Keluar") return selectedCols.barangKeluar;
        if (h === "Stok Akhir") return selectedCols.stokAkhir;
        if (h === "Stok Aman") return selectedCols.stokAman;
        if (h === "Kategori") return selectedCols.kategori;
        if (h === "Subkategori") return selectedCols.subkategori;
        if (h === "Keterangan") return selectedCols.keterangan;
        return true;
      });

      const rows = rowsAll.map((row) => {
        const obj: Record<string, any> = {};
        headers.forEach((h) => {
          obj[h] = (row as any)[h];
        });
        return obj;
      });

      if (!rows.length) {
        window.alert("Tidak ada data dalam jangka waktu yang dipilih.");
        return;
      }

      const worksheet = XLSX.utils.json_to_sheet([]);
      // Header akan berada di baris 6, data mulai baris 7
      XLSX.utils.sheet_add_json(worksheet, rows, { origin: "E6" });

      // Tambahkan judul di baris 4 (merge-center E4:K4)
      const todayRaw = new Date().toLocaleDateString("id-ID");
      const titleCellRawAddr = "E4";
      (worksheet as any)[titleCellRawAddr] = {
        t: "s",
        v: `Export Master Barang - ${todayRaw}`,
        s: {
          font: { bold: true, sz: 16 },
          alignment: { horizontal: "center", vertical: "center" },
        },
      };
      const mergesRaw = (worksheet as any)["!merges"] || [];
      const lastHeaderColIndexRaw = 4 + headers.length - 1; // mulai dari kolom E (4)
      mergesRaw.push({
        s: { r: 3, c: 4 }, // E4
        e: { r: 4, c: lastHeaderColIndexRaw }, // baris 5, kolom terakhir header
      });
      (worksheet as any)["!merges"] = mergesRaw;

      // Hitung lebar kolom dinamis berdasarkan panjang header dan isi
      const headersForWidth = rows.length > 0 ? Object.keys(rows[0]) : [];
      const colWidths: number[] = headersForWidth.map((h) => String(h).length);
      for (const row of rows) {
        headersForWidth.forEach((h, idx) => {
          const val = (row as any)[h];
          const str = val === undefined || val === null ? "" : String(val);
          if (str.length > colWidths[idx]) {
            colWidths[idx] = str.length;
          }
        });
      }
      const colsForHeaders = colWidths.map((len, idx) => {
        const min = 8;
        const max = 40;
        const base = Math.min(Math.max(len + 2, min), max);
        const headerName = headers[idx];
        if (headerName === "Nama Barang") {
          return { wch: Math.min(base + 10, max) };
        }
        return { wch: base };
      });
      worksheet["!cols"] = [
        { wch: 4 }, // A (kosong)
        { wch: 4 }, // B (kosong)
        { wch: 4 }, // C (kosong)
        { wch: 4 }, // D (kosong)
        ...colsForHeaders,
      ];

      // Center-align dan tebalkan header (row 6, mulai kolom E)
      headers.forEach((_, idx) => {
        const cellAddress = XLSX.utils.encode_cell({ r: 5, c: 4 + idx });
        const cell = (worksheet as any)[cellAddress];
        if (cell && typeof cell === "object") {
          cell.s = {
            ...(cell.s || {}),
            alignment: {
              ...((cell.s as any)?.alignment || {}),
              horizontal: "center",
              vertical: "center",
            },
            font: {
              ...((cell.s as any)?.font || {}),
              bold: true,
            },
          };
        }
      });

      // Tambahkan border hitam ke semua cell yang terisi,
      // dan pastikan area judul yang di-merge (E4:K5) ikut ter-cover
      const rangeRefRaw = (worksheet as any)["!ref"];
      if (rangeRefRaw) {
        const range = XLSX.utils.decode_range(rangeRefRaw);
        const titleStartRow = 3; // index 3 = Excel row 4
        const titleEndRow = 4;   // index 4 = Excel row 5
        const titleStartCol = 4; // kolom E
        const titleEndCol = 4 + headers.length - 1;
        for (let r = range.s.r; r <= range.e.r; r++) {
          for (let c = range.s.c; c <= range.e.c; c++) {
            const addr = XLSX.utils.encode_cell({ r, c });
            let cell = (worksheet as any)[addr];
            if (!cell && r >= titleStartRow && r <= titleEndRow && c >= titleStartCol && c <= titleEndCol) {
              (worksheet as any)[addr] = { t: "s", v: "" };
              cell = (worksheet as any)[addr];
            }
            if (!cell) continue;
            cell.s = {
              ...(cell.s || {}),
              border: {
                top: { style: "medium", color: { rgb: "000000" } },
                bottom: { style: "medium", color: { rgb: "000000" } },
                left: { style: "medium", color: { rgb: "000000" } },
                right: { style: "medium", color: { rgb: "000000" } },
              },
            };
          }
        }
      }

      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, "Master Barang Mentah");

      if (exportFormat === "csv") {
        // Untuk CSV data mentah, gunakan urutan kolom yang lebih fokus ke pergerakan stok:
        // Kode, Nama, Barang Masuk, Barang Keluar, Stok Akhir, Stok Aman, lalu info pelengkap.
        const csvHeadersFull = [
          "Kode Barang",
          "Nama Barang",
          "Barang Masuk",
          "Barang Keluar",
          "Stok Akhir",
          "Stok Aman",
          "Kategori",
          "Satuan",
          "Harga",
          "Keterangan",
        ];

        const csvHeaders = csvHeadersFull.filter((h) => {
          if (h === "Kode Barang") return selectedCols.kode;
          if (h === "Nama Barang") return selectedCols.nama;
          if (h === "Satuan") return selectedCols.satuan;
          if (h === "Harga") return selectedCols.harga;
          if (h === "Barang Masuk") return selectedCols.barangMasuk;
          if (h === "Barang Keluar") return selectedCols.barangKeluar;
          if (h === "Stok Akhir") return selectedCols.stokAkhir;
          if (h === "Stok Aman") return selectedCols.stokAman;
          if (h === "Kategori") return selectedCols.kategori;
          if (h === "Keterangan") return selectedCols.keterangan;
          return true;
        });

        const csvSheet = XLSX.utils.json_to_sheet(rows, { header: csvHeaders });
        const csv = XLSX.utils.sheet_to_csv(csvSheet, { FS: ";" });
        const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "data-barang.csv";
        a.click();
        URL.revokeObjectURL(url);
      } else if (exportFormat === "pdf") {
        const doc = new jsPDF("l", "mm", "a4");

        const title = `Export Master Barang Mentah - ${todayRaw}`;
        doc.setFontSize(14);
        const pageWidth = doc.internal.pageSize.getWidth();
        doc.text(title, pageWidth / 2, 15, { align: "center" });

        const body = rows.map((row) =>
          headers.map((h) => {
            const val = (row as any)[h];
            return val === undefined || val === null ? "" : String(val);
          })
        );

        (autoTable as any)(doc, {
          head: [headers],
          body,
          startY: 20,
          styles: {
            fontSize: 8,
          },
          headStyles: {
            fillColor: [18, 131, 227],
            textColor: 255,
            halign: "center",
          },
          bodyStyles: {
            halign: "center",
          },
          margin: { left: 10, right: 10 },
        });

        doc.save("data-barang.pdf");
      } else {
        XLSX.writeFile(workbook, "data-barang.xlsx");
      }
    } catch (err) {
      console.error("Error exporting raw data-barang:", err);
      window.alert("Gagal membuat file export mentah. Coba lagi nanti.");
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    try {
      const hargaJualNumber = Number(hargaJual || 0);
      if (!hargaJual || Number.isNaN(hargaJualNumber) || hargaJualNumber <= 0) {
        window.alert("Harga jual wajib diisi dan tidak boleh 0");
        return;
      }

      if (!isEditMode) {
        if (!kodeBarang.trim()) {
          window.alert("Kode barang wajib diisi");
          return;
        }
        if (!unitName) {
          window.alert("Satuan wajib dipilih");
          return;
        }
        if (!kategoriId) {
          window.alert("Kategori wajib dipilih");
          return;
        }
        // Subkategori tidak wajib, tapi jika dipilih harus valid UUID (opsional - biarkan backend menerima null)
        const safetyNumber = Number(safetyStock || 0);
        if (!safetyStock || Number.isNaN(safetyNumber)) {
          window.alert("Stok aman wajib diisi");
          return;
        }
        if (!Number.isInteger(safetyNumber)) {
          window.alert("Stok aman harus bilangan bulat (tanpa koma)");
          return;
        }
        /*if (!gambarFile) {
          window.alert("Gambar barang wajib diupload");
          return;
        }*/
      }

      const method = isEditMode ? "PUT" : "POST";
      let imageUrl: string | null = null;
      if (gambarFile) {
        const imageBase64 = await new Promise<string | null>((resolve) => {
          const reader = new FileReader();
          reader.onloadend = () => {
            const result = reader.result;
            resolve(typeof result === "string" ? result : null);
          };
          reader.onerror = () => resolve(null);
          reader.readAsDataURL(gambarFile);
        });

        if (imageBase64) {
          try {
            const uploadRes = await fetch("/api/upload-file", {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
              },
              body: JSON.stringify({
                dataUrl: imageBase64,
                filename: gambarFile.name,
              }),
            });

            const uploadJson = await uploadRes.json().catch(() => null as any);
            if (!uploadRes.ok || !uploadJson?.success || !uploadJson?.path) {
              const msg =
                uploadJson?.error ||
                uploadJson?.message ||
                "Gagal mengupload gambar barang";
              window.alert(msg);
              return;
            }
            imageUrl = String(uploadJson.path);
          } catch (err) {
            console.error("Error uploading item image:", err);
            window.alert("Gagal mengupload gambar barang. Coba lagi.");
            return;
          }
        }
      }

      let mappedUnitId: string | null = null;
      if (unitName && unitList.length > 0) {
        const normalized = unitName.toString().trim().toLowerCase();
        const foundUnit = unitList.find((u: any) => {
          const name = (u?.name || "").toString().trim().toLowerCase();
          return name === normalized;
        });
        if (foundUnit?.id !== undefined && foundUnit?.id !== null) {
          mappedUnitId = String(foundUnit.id);
        }
      }

      const effectiveWarehouseId = activeWarehouseId || warehouseId;

      const payload: any = {
        sku: kodeBarang || null,
        name: namaBarang,
        description: deskripsi,
        transfer_price: hargaJual || null,
        base_cost: hargaBeli || null,
        item_category_id: kategoriId || null,
        item_subcategory_id: subkategoriId || null,
        unit_id: mappedUnitId,
        warehouse_id: effectiveWarehouseId || null,
      };

      const safetyValue = safetyStock ? Number(safetyStock) || 0 : 0;
      if (method === "POST") {
        // Endpoint POST warehouse-item menerima field "safety_stock"
        payload.safety_stock = safetyValue;
      } else {
        // Endpoint PUT warehouse-item menerima field "safety_stock_warehouse"
        payload.safety_stock_warehouse = safetyValue;
      }

      if (imageUrl) {
        payload.image = imageUrl;
      }
      if (isEditMode && editingItemId) {
        payload.id = editingItemId;
      }

      const res = await fetch("/api/warehouse/warehouse-item", {
        method,
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const json = await res.json().catch(() => null);
        const msg = json?.message || "Gagal menyimpan barang gudang";
        window.alert(msg);
        return;
      }

      resetForm();
      setIsAddModalOpen(false);
      fetchItems();
    } catch (err) {
      console.error("Error saving warehouse item:", err);
      window.alert("Terjadi kesalahan saat menyimpan barang gudang");
    }
  };

  const createdOrUpdated =
    detailItem?.updated_at ?? detailItem?.created_at;

  const handleEditItem = (item: any) => {
    setEditingItemId(item.item_id || item.id || null);
    setIsEditMode(true);
    setKodeBarang(item.sku || "");
    setNamaBarang(item.item_name || item.name || "");
    setSafetyStock(
      item.safety_stock !== undefined && item.safety_stock !== null
        ? String(item.safety_stock)
        : ""
    );
    setHargaBeli(
      item.base_cost !== undefined && item.base_cost !== null
        ? String(item.base_cost)
        : ""
    );
    // Harga jual utama diambil dari transfer_price; fallback ke cost_per_qty/base_cost
    const hargaUtama =
      item.transfer_price !== undefined && item.transfer_price !== null
        ? item.transfer_price
        : item.cost_per_qty !== undefined && item.cost_per_qty !== null
          ? item.cost_per_qty
          : item.base_cost !== undefined && item.base_cost !== null
            ? item.base_cost
            : "";

    setHargaBeli(
      item.base_cost !== undefined && item.base_cost !== null
        ? String(item.base_cost)
        : ""
    );
    setHargaJual(hargaUtama !== "" ? String(hargaUtama) : "");
    setDeskripsi(item.description || "");
    setKategoriId(
      item.category_id !== undefined && item.category_id !== null
        ? String(item.category_id)
        : ""
    );
    setSubkategoriId(
      item.item_subcategory_id !== undefined && item.item_subcategory_id !== null
        ? String(item.item_subcategory_id)
        : ""
    );
    setUnitName(item.unit_name || "");
    setIsAddModalOpen(true);
  };

  const handleRowDelete = (item: any) => {
    setItemToDelete(item);
    setDeleteConfirmOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!itemToDelete) return;
    const id = itemToDelete.item_id || itemToDelete.id;
    if (!id) return;

    try {
      const res = await fetch("/api/warehouse/delete-item", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ id }),
      });

      if (!res.ok) {
        const json = await res.json().catch(() => null);
        const msg = json?.message || "Gagal menghapus barang gudang";
        console.error("Delete warehouse item failed:", msg);
        return;
      }

      setDeleteConfirmOpen(false);
      setItemToDelete(null);
      fetchItems();
    } catch (err) {
      console.error("Error deleting warehouse item:", err);
    }
  };

  const handleToggleSelect = (rowId: string, checked: boolean) => {
    setSelectedIds((prev) => {
      if (checked) {
        if (prev.includes(rowId)) return prev;
        return [...prev, rowId];
      }
      return prev.filter((id) => id !== rowId);
    });
  };

  const handleBulkDelete = async () => {
    if (!selectedIds.length) return;

    try {
      for (const id of selectedIds) {
        if (!id) continue;
        try {
          const res = await fetch("/api/warehouse/delete-item", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({ id }),
          });

          if (!res.ok) {
            // Jika satu gagal, lanjutkan ke yang lain tapi log error-nya
            const json = await res.json().catch(() => null);
            const msg = json?.message || "Gagal menghapus salah satu barang";
            console.error("Delete warehouse item (bulk) failed:", msg);
          }
        } catch (err) {
          console.error("Error deleting warehouse item (bulk):", err);
        }
      }

      setSelectedIds([]);
      fetchItems();
    } catch (err) {
      console.error("Error bulk deleting warehouse items:", err);
    }
  };

  const handleBulkButtonClick = () => {
    // Klik 1x saat belum ada yang dipilih -> select all (berdasarkan sortedItems)
    if (selectedIds.length === 0) {
      if (!sortedItems.length) return;
      const allIds = sortedItems.map((item, index) =>
        String(item.item_id ?? item.id ?? item.sku ?? index)
      );
      setSelectedIds(allIds);
      return;
    }

    // Klik lagi saat sudah ada yang dipilih -> tampilkan popup konfirmasi hapus
    setShowBulkConfirm(true);
  };

  const totalItemTypes = (() => {
    const ids = items
      .map((i) => i.item_id ?? i.id)
      .filter((id) => id !== undefined && id !== null);
    const unique = new Set(ids.map((id) => String(id)));
    if (unique.size > 0) return unique.size;
    return items.length;
  })();

  const safeStockCount = items.filter((i) => {
    const qty = Number(i.qty ?? 0);
    const safe = Number(i.safety_stock ?? 0);
    if (!Number.isFinite(safe) || safe <= 0) return false; // stok aman belum disetting
    return qty > safe;
  }).length;

  const unsafeStockCount = items.filter((i) => {
    const qty = Number(i.qty ?? 0);
    const safe = Number(i.safety_stock ?? 0);
    if (!Number.isFinite(safe) || safe <= 0) return false; // stok aman belum disetting
    return qty <= safe;
  }).length;

  return (
    <div className="p-3 sm:p-6 lg:p-8 space-y-4 overflow-x-hidden">
      {/* Summary Cards */}
      <div className="grid grid-cols-3 sm:grid-cols-3 lg:grid-cols-4 gap-2 sm:gap-4">
        {/* Total Jenis Barang */}
        <div className="bg-white p-2.5 sm:p-4 rounded-xl border border-gray-100 shadow-sm flex items-start justify-between">
          <div className="flex gap-2 sm:gap-4 items-center">
            <div className="hidden sm:flex sm:w-10 sm:h-10 sm:rounded-full sm:bg-blue-100 sm:items-center sm:justify-center sm:text-blue-600 shrink-0">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                className="h-4 w-4 sm:h-5 sm:w-5"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M4 6h5v5H4V6zm0 7h5v5H4v-5zm7-7h9v5h-9V6zm0 7h9v5h-9v-5z"
                />
              </svg>
            </div>
            <div className="min-w-0">
              <p className="text-gray-500 text-[11px] sm:text-sm font-medium truncate">Total Jenis Barang</p>
              <h3 className="text-lg sm:text-2xl font-bold text-gray-800 mt-0.5 sm:mt-1">
                {totalItemTypes}
              </h3>
            </div>
          </div>
        </div>

        {/* Stok Aman */}
        <div className="bg-white p-2.5 sm:p-4 rounded-xl border border-gray-100 shadow-sm flex items-start justify-between">
          <div className="flex gap-2 sm:gap-4 items-center">
            <div className="hidden sm:flex sm:w-10 sm:h-10 sm:rounded-full sm:bg-green-100 sm:items-center sm:justify-center sm:text-green-600 shrink-0">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                className="h-4 w-4 sm:h-5 sm:w-5"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M5 13l4 4L19 7"
                />
              </svg>
            </div>
            <div className="min-w-0">
              <p className="text-gray-500 text-[11px] sm:text-sm font-medium truncate">Stok Aman</p>
              <h3 className="text-lg sm:text-2xl font-bold text-gray-800 mt-0.5 sm:mt-1">
                {safeStockCount}
              </h3>
            </div>
          </div>
        </div>

        <div className="bg-white p-2.5 sm:p-4 rounded-xl border border-gray-100 shadow-sm flex items-start justify-between">
          <div className="flex gap-2 sm:gap-4 items-center">
            <div className="hidden sm:flex sm:w-10 sm:h-10 sm:rounded-full sm:bg-red-100 sm:items-center sm:justify-center sm:text-red-600 shrink-0">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                className="h-4 w-4 sm:h-5 sm:w-5"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
                />
              </svg>
            </div>
            <div className="min-w-0">
              <p className="text-gray-500 text-[11px] sm:text-sm font-medium truncate">
                Stok Tidak Aman
              </p>
              <h3 className="text-lg sm:text-2xl font-bold text-gray-800 mt-0.5 sm:mt-1">
                {unsafeStockCount}
              </h3>
              <p className="text-red-500 text-[10px] sm:text-xs mt-0.5 sm:mt-1 font-medium truncate">
                Perlu Restock Segera
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-end mb-2">
        <div className="flex items-center gap-2 flex-wrap justify-end">
          <button
            type="button"
            onClick={() => {
              setUnitModalList(unitList || []);
              setIsUnitModalOpen(true);
            }}
            className="px-3 py-1.5 sm:px-4 sm:py-2 rounded-lg bg-indigo-500 text-white text-xs sm:text-sm font-semibold hover:bg-indigo-600 cursor-pointer"
          >
            + Satuan
          </button>
          <button
            type="button"
            onClick={handleOpenAddModal}
            className="px-3 py-1.5 sm:px-4 sm:py-2 rounded-lg bg-blue-600 text-white text-xs sm:text-sm font-semibold hover:bg-blue-700 cursor-pointer"
          >
            + Barang
          </button>
          <button
            type="button"
            onClick={handleOpenImportModal}
            className="px-3 py-1.5 sm:px-4 sm:py-2 rounded-lg bg-green-600 text-white text-xs sm:text-sm font-semibold hover:bg-green-700 cursor-pointer flex items-center gap-1"
          >
            Import Data
          </button>
          <button
            type="button"
            onClick={() => {
              // Langsung gunakan data jadi dan lompat ke langkah pilih jangka waktu
              setExportType("jadi");
              setExportStep(1);
              setIsExportModalOpen(true);
            }}
            className="px-3 py-1.5 sm:px-4 sm:py-2 rounded-lg bg-indigo-600 text-white text-xs sm:text-sm font-semibold hover:bg-indigo-700 cursor-pointer"
          >
            Export Data
          </button>
        </div>
      </div>
      <div className="bg-white rounded-lg shadow-sm p-4 sm:p-6">
        <div className="mb-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="w-full sm:w-64 max-w-md">
            <div className="relative flex items-center w-full h-10 rounded-lg focus-within:shadow-lg bg-white overflow-hidden border border-gray-300">
              <div className="grid place-items-center h-full w-10 text-gray-300">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  className="h-5 w-5"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                  />
                </svg>
              </div>

              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari kode, nama, atau kategori..."
                className="peer h-full w-full outline-none text-xs sm:text-sm text-gray-700 pr-3"
              />
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap justify-start sm:justify-end">
            <select
              value={filterKategoriId}
              onChange={(e) => {
                const next = e.target.value;
                setFilterKategoriId(next);
                // reset subkategori kalau kategori berubah (agar tidak mismatch)
                setFilterSubkategoriId("");
              }}
              className="h-10 rounded-lg border border-gray-300 bg-white px-3 text-xs sm:text-sm text-gray-900"
            >
              <option value="">Semua Kategori</option>
              {kategoriList
                .filter((kat: any) => kat && (kat.id !== undefined && kat.id !== null))
                .map((kat: any) => (
                  <option key={String(kat.id)} value={String(kat.id)}>
                    {kat.name || "(Tanpa nama)"}
                  </option>
                ))}
            </select>

            <select
              value={filterSubkategoriId}
              onChange={(e) => setFilterSubkategoriId(e.target.value)}
              className="h-10 rounded-lg border border-gray-300 bg-white px-3 text-xs sm:text-sm text-gray-900"
            >
              <option value="">Semua Subkategori</option>
              {subkategoriList
                .filter((sub: any) => {
                  if (!sub) return false;
                  if (sub.id === undefined || sub.id === null) return false;
                  // Jika struktur subkategori punya item_category_id, filter mengikuti kategori.
                  // Jika tidak ada field tsb, tampilkan semua.
                  if (!filterKategoriId) return true;
                  if (sub.item_category_id === undefined || sub.item_category_id === null) return true;
                  return String(sub.item_category_id) === String(filterKategoriId);
                })
                .map((sub: any) => (
                  <option key={String(sub.id)} value={String(sub.id)}>
                    {sub.name || "(Tanpa nama)"}
                  </option>
                ))}
            </select>

            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value as "" | "aman" | "tidak_aman")}
              className="h-10 rounded-lg border border-gray-300 bg-white px-3 text-xs sm:text-sm text-gray-900"
            >
              <option value="">Pilih Status</option>
              <option value="aman">Aman</option>
              <option value="tidak_aman">Tidak Aman</option>
            </select>
          </div>

          <div className="flex items-center gap-2 justify-start sm:justify-end">
            <button
              type="button"
              onClick={handleBulkButtonClick}
              className={`px-3 py-1.5 sm:px-4 sm:py-2 rounded-lg text-xs sm:text-sm font-semibold border transition-colors
                ${selectedIds.length === 0
                  ? "bg-gray-100 text-gray-400 border-gray-200 cursor-pointer"
                  : "bg-red-50 text-red-600 border-red-200 hover:bg-red-100 cursor-pointer"}
              `}
            >
              Hapus Semua
            </button>
          </div>

        </div>

        {itemsLoading ? (
          <div className="py-8 flex items-center justify-center text-gray-600 text-sm">
            <div className="flex items-center gap-3">
              <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-500" />
              <span>Sedang memuat data barang...</span>
            </div>
          </div>
        ) : items.length === 0 ? (
          <div className="py-8 text-center text-gray-500 text-sm">
            Belum ada data barang gudang. Import data barang melalui tombol
            <span className="font-semibold"> Import Data</span> di atas.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs sm:text-sm">
              <thead className="bg-gray-50">
                <tr className="text-left text-gray-600">
                  <th className="px-3 py-2 font-medium text-center whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => handleSort("kode")}
                      className="inline-flex items-center gap-1"
                    >
                      <span>Kode</span>
                      <span className="text-[10px]">{getSortIcon("kode")}</span>
                    </button>
                  </th>
                  {/* Kolom detail hanya muncul di mobile (width < md) */}
                  <th className="px-3 py-2 font-medium text-center md:hidden">
                    Detail
                  </th>
                  <th className="px-3 py-2 font-medium text-center hidden md:table-cell">
                    <button
                      type="button"
                      onClick={() => handleSort("nama")}
                      className="inline-flex items-center gap-1"
                    >
                      <span>Nama</span>
                      <span className="text-[10px]">{getSortIcon("nama")}</span>
                    </button>
                  </th>
                  <th className="px-3 py-2 whitespace-nowrap font-medium text-center hidden md:table-cell">
                    <button
                      type="button"
                      onClick={() => handleSort("satuan")}
                      className="inline-flex items-center gap-1"
                    >
                      <span>Satuan</span>
                      <span className="text-[10px]">{getSortIcon("satuan")}</span>
                    </button>
                  </th>
                  <th className="px-3 py-2 whitespace-nowrap font-medium text-center hidden md:table-cell">
                    <button
                      type="button"
                      onClick={() => handleSort("hargaJual")}
                      className="inline-flex items-center gap-1"
                    >
                      <span>Harga Jual</span>
                      <span className="text-[10px]">{getSortIcon("hargaJual")}</span>
                    </button>
                  </th>
                  <th className="px-3 py-2 whitespace-nowrap font-medium text-center hidden md:table-cell">
                    <button
                      type="button"
                      onClick={() => handleSort("hargaBeli")}
                      className="inline-flex items-center gap-1"
                    >
                      <span>Harga Beli</span>
                      <span className="text-[10px]">{getSortIcon("hargaBeli")}</span>
                    </button>
                  </th>
                  <th className="px-3 py-2 whitespace-nowrap font-medium text-center hidden md:table-cell">
                    <button
                      type="button"
                      onClick={() => handleSort("kategori")}
                      className="inline-flex items-center gap-1"
                    >
                      <span>Kategori</span>
                      <span className="text-[10px]">{getSortIcon("kategori")}</span>
                    </button>
                  </th>
                  <th className="px-3 py-2 whitespace-nowrap font-medium text-center hidden md:table-cell">
                    <button
                      type="button"
                      onClick={() => handleSort("subkategori")}
                      className="inline-flex items-center gap-1"
                    >
                      <span>Subkategori</span>
                      <span className="text-[10px]">{getSortIcon("subkategori")}</span>
                    </button>
                  </th>
                  <th className="px-3 py-2 whitespace-nowrap font-medium text-center hidden md:table-cell">
                    <button
                      type="button"
                      onClick={() => handleSort("stok")}
                      className="inline-flex items-center gap-1"
                    >
                      <span>Stok</span>
                      <span className="text-[10px]">{getSortIcon("stok")}</span>
                    </button>
                  </th>
                  <th className="px-3 py-2 whitespace-nowrap font-medium text-center hidden md:table-cell">
                    <button
                      type="button"
                      onClick={() => handleSort("stokAman")}
                      className="inline-flex items-center gap-1"
                    >
                      <span>Stok Aman</span>
                      <span className="text-[10px]">{getSortIcon("stokAman")}</span>
                    </button>
                  </th>
                  <th className="px-3 py-2 whitespace-nowrap font-medium text-center hidden md:table-cell">
                    <button
                      type="button"
                      onClick={() => handleSort("status")}
                      className="inline-flex items-center gap-1"
                    >
                      <span>Status</span>
                      <span className="text-[10px]">{getSortIcon("status")}</span>
                    </button>
                  </th>
                  <th className="px-3 py-2 whitespace-nowrap font-medium text-center hidden md:table-cell">
                    <button
                      type="button"
                      onClick={() => handleSort("keterangan")}
                      className="inline-flex items-center gap-1"
                    >
                      <span>Keterangan</span>
                      <span className="text-[10px]">{getSortIcon("keterangan")}</span>
                    </button>
                  </th>
                  <th className="px-3 py-2 whitespace-nowrap font-medium text-center hidden md:table-cell">
                    <button
                      type="button"
                      onClick={() => handleSort("dibuat")}
                      className="inline-flex items-center gap-1"
                    >
                      <span>Dibuat</span>
                      <span className="text-[10px]">{getSortIcon("dibuat")}</span>
                    </button>
                  </th>
                  <th className="px-3 py-2 whitespace-nowrap font-medium text-center">
                    Aksi
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {sortedItems.map((item, index) => {
                  const rowId = String(item.item_id ?? item.id ?? item.sku ?? index);
                  const qtyVal = Number(item.qty ?? 0);
                  const safeVal = Number(item.safety_stock ?? 0);
                  const hasSafeStock = Number.isFinite(safeVal) && safeVal > 0;
                  const isLowStock = hasSafeStock ? qtyVal <= safeVal : false;
                  const createdOrUpdated = item.updated_at ?? item.created_at;

                  return (
                    <tr key={rowId} className={`align-top ${isLowStock ? "bg-red-200" : ""}`}>
                      {/* Kode selalu tampil */}
                      <td className="px-3 py-2 text-gray-800 text-xs sm:text-sm text-center whitespace-nowrap">
                        {item.sku
                          ? `WH-${(item.sku || "")
                            .toString()
                            .trim()
                            .replace(/^WH-/i, "")}`
                          : "-"}
                      </td>

                      {/* Detail hanya di mobile (width < md) */}
                      <td className="px-3 py-2 text-gray-800 text-xs md:hidden align-top">
                        <span
                          role="button"
                          onClick={() => setDetailItem(item)}
                          className="mb-1 flex items-center justify-center gap-1 text-blue-600 underline text-[11px] font-semibold cursor-pointer select-none"
                        >
                          Detail
                        </span>
                      </td>

                      {/* Kolom-kolom detail versi desktop (muncul mulai md) */}
                      <td className="px-3 py-2 text-gray-900 text-xs sm:text-sm hidden md:table-cell truncate">
                        {item.item_name || item.name}
                      </td>
                      <td className="px-3 py-2 text-gray-800 text-xs sm:text-sm text-center hidden md:table-cell whitespace-nowrap">
                        {item.unit_name || "-"}
                      </td>
                      <td className="px-3 py-2 text-gray-800 text-xs sm:text-sm hidden md:table-cell">
                        {item.cost_per_qty ?? item.base_cost ?? 0}
                      </td>
                      <td className="px-3 py-2 text-gray-800 text-xs sm:text-sm hidden md:table-cell">
                        {item.base_cost ?? 0}
                      </td>
                      <td className="px-3 py-2 whitespace-nowrap text-gray-800 text-xs sm:text-sm text-center hidden md:table-cell">
                        {item.category_name || "-"}
                      </td>
                      <td className="px-3 py-2 whitespace-nowrap text-gray-800 text-xs sm:text-sm text-center hidden md:table-cell">
                        {item.subcategory_name || "-"}
                      </td>
                      <td className="px-3 py-2 whitespace-nowrap text-gray-800 text-xs sm:text-sm text-center hidden md:table-cell">
                        {item.qty ?? 0}
                      </td>
                      <td className="px-3 py-2 text-xs sm:text-sm text-center hidden md:table-cell whitespace-nowrap text-gray-800">
                        {hasSafeStock ? safeVal : "-"}
                      </td>
                      <td className="px-3 py-2 whitespace-nowrap text-xs sm:text-sm text-center hidden md:table-cell text-gray-800">
                        {!hasSafeStock
                          ? "Belum Disetting"
                          : qtyVal > safeVal
                            ? "Aman"
                            : "Tidak Aman"}
                      </td>
                      <td className="px-3 py-2 text-gray-800 text-xs sm:text-sm text-center hidden md:table-cell">
                        {item.description || "-"}
                      </td>
                      <td className="px-3 py-2 whitespace-nowrap text-gray-600 text-xs sm:text-sm text-center hidden md:table-cell">
                        {formatDateID(createdOrUpdated)}
                      </td>

                      <td className="px-3 py-2 whitespace-nowrap text-center text-xs sm:text-sm text-center">
                        <div className="inline-flex items-center gap-2">
                          <input
                            type="checkbox"
                            className="h-4 w-4 text-blue-600 border-gray-300 rounded cursor-pointer"
                            checked={selectedIds.includes(rowId)}
                            onChange={(e) => handleToggleSelect(rowId, e.target.checked)}
                          />
                          <div className="inline-flex items-center">
                            <button
                              type="button"
                              onClick={() => handleEditItem(item)}
                              className="text-white font-bold py-2 px-2 rounded hover:bg-green-100"
                            >
                              <svg aria-hidden="true"
                                xmlns="http://www.w3.org/2000/svg"
                                width="28"
                                height="28"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="#000000"
                                strokeWidth="1"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                              >
                                <path d="M7 7h-1a2 2 0 0 0 -2 2v9a2 2 0 0 0 2 2h9a2 2 0 0 0 2 -2v-1" />
                                <path d="M20.385 6.585a2.1 2.1 0 0 0 -2.97 -2.97l-8.415 8.385v3h3l8.385 -8.415z" />
                                <path d="M16 5l3 3" />
                              </svg>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRowDelete(item)}
                              className="text-white font-bold py-2 px-2 rounded hover:bg-red-100"
                            >
                              <svg aria-hidden="true"
                                xmlns="http://www.w3.org/2000/svg"
                                width="28"
                                height="28"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="#000000"
                                strokeWidth="1"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                              >
                                <path d="M4 7l16 0" />
                                <path d="M10 11l0 6" />
                                <path d="M14 11l0 6" />
                                <path d="M5 7l1 12a2 2 0 0 0 2 2h8a2 2 0 0 0 2 -2l1 -12" />
                                <path d="M9 7v-3a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v3" />
                              </svg>
                            </button>
                          </div>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showBulkConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="bg-white rounded-lg shadow-lg w-full max-w-sm mx-4 p-5">
            <h2 className="text-base sm:text-lg font-semibold text-gray-900 mb-3 text-center">
              Hapus Semua Barang Terpilih?
            </h2>
            <div className="flex justify-between gap-3 mt-2">
              <button
                type="button"
                className="px-3 py-1.5 rounded-md border border-gray-300 text-xs sm:text-sm font-semibold text-gray-700 hover:bg-gray-50"
                onClick={() => {
                  setShowBulkConfirm(false);
                  setSelectedIds([]);
                }}
              >
                Batal
              </button>
              <button
                type="button"
                className="px-3 py-1.5 rounded-md bg-red-600 hover:bg-red-700 text-white text-xs sm:text-sm font-semibold"
                onClick={async () => {
                  await handleBulkDelete();
                  setShowBulkConfirm(false);
                }}
              >
                Hapus
              </button>
            </div>
          </div>
        </div>
      )}

      {isUnitModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40"
          onClick={() => {
            setIsUnitModalOpen(false);
          }}
        >
          <div
            className="w-full max-w-md bg-white rounded-xl shadow-lg p-4 sm:p-6 max-h-[80vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >

            <div className="mb-3 flex gap-2">
              <input
                type="text"
                value={newUnitName}
                onChange={(e) => setNewUnitName(e.target.value)}
                className="flex-1 rounded-md border px-3 py-2 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500 placeholder-gray-500"
                placeholder="Tambah satuan baru (misal: pcs, kg)"
              />
              <button
                type="button"
                onClick={() => {
                  const name = newUnitName.trim();
                  if (!name) return;
                  const exists = unitModalList.some((u: any) => {
                    const n = (u?.name || "").toString().trim().toLowerCase();
                    return n === name.toLowerCase();
                  });
                  if (exists) {
                    setNewUnitName("");
                    return;
                  }
                  setUnitModalList((prev) => [
                    ...prev,
                    { id: `local-${Date.now()}`, name },
                  ]);
                  setNewUnitName("");
                }}
                className="px-3 py-2 rounded-md bg-blue-600 text-white text-xs sm:text-sm font-semibold hover:bg-blue-700"
              >
                Tambah
              </button>
            </div>

            <div className="border rounded-md max-h-60 overflow-y-auto">
              {unitModalList.length === 0 ? (
                <div className="px-3 py-3 text-xs text-gray-500 text-center">
                  Belum ada satuan.
                </div>
              ) : (
                <ul className="divide-y divide-gray-100 text-sm">
                  {unitModalList.map((u: any) => (
                    <li
                      key={String(u.id ?? u.name)}
                      className="flex items-center justify-between px-3 py-2"
                    >
                      <span className="text-gray-800">
                        {u.name || "(Tanpa nama)"}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          const id = u.id;
                          setUnitModalList((prev) =>
                            prev.filter((x: any) => (x.id ?? x.name) !== (id ?? u.name))
                          );
                        }}
                        className="text-xs text-red-600 hover:text-red-800"
                      >
                        Hapus
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={handleSaveUnits}
                className="px-3 py-1.5 rounded-md border text-xs sm:text-sm text-gray-700 hover:bg-gray-50"
              >
                Simpan
              </button>
            </div>
          </div>
        </div>
      )}

      {isAddModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40"
          onClick={() => {
            handleCloseAddModal();
          }}
        >
          <div
            className="w-100 max-w-lg bg-white rounded-xl shadow-lg p-4 sm:p-6 max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-lg sm:text-xl font-semibold mb-4 text-gray-900">
              {isEditMode ? "Edit Barang Gudang" : "Tambah Barang Gudang"}
            </h2>
            <form onSubmit={handleSubmit} className="space-y-4 text-sm">
              <div className="space-y-1">
                <label className="block text-gray-700 text-xs sm:text-sm">
                  Kode Barang
                </label>
                <input
                  type="text"
                  value={kodeBarang}
                  onChange={(e) => setKodeBarang(e.target.value)}
                  disabled={isEditMode}
                  className="w-full rounded-md border px-3 py-2 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500 placeholder-gray-600 disabled:bg-gray-100 disabled:text-gray-500"
                  placeholder="Masukkan kode barang"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-gray-700 text-xs sm:text-sm">
                  Nama Barang
                </label>
                <input type="text" value={namaBarang} onChange={(e) => setNamaBarang(e.target.value)} required className="w-full rounded-md border px-3 py-2 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500 placeholder-gray-600" placeholder="Masukkan nama barang" />
              </div>

              <div className="space-y-1">
                <label className="block text-gray-700 text-xs sm:text-sm">
                  Satuan
                </label>
                <select
                  value={unitName}
                  onChange={(e) => setUnitName(e.target.value)}
                  className="w-full rounded-md border px-3 py-2 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                >
                  <option value="">Pilih satuan</option>
                  {unitList.map((u: any) => (
                    <option key={String(u.id ?? u.name)} value={u.name || ""}>
                      {u.name || "(Tanpa nama)"}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="block text-gray-700 text-xs sm:text-sm">
                  Kategori
                </label>
                <select value={kategoriId} onChange={(e) => setKategoriId(e.target.value)} className="w-full rounded-md border px-3 py-2 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white">
                  <option value="">Pilih kategori</option>
                  {kategoriList
                    .filter(
                      (kat) =>
                        kat?.name === "Bahan Baku" || kat?.name === "Peralatan"
                    )
                    .map((kat) => (
                      <option key={kat.id} value={kat.id}>
                        {kat.name}
                      </option>
                    ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="block text-gray-700 text-xs sm:text-sm">
                  Subkategori
                </label>
                <select
                  value={subkategoriId}
                  onChange={(e) => setSubkategoriId(e.target.value)}
                  className="w-full rounded-md border px-3 py-2 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                >
                  <option value="">Pilih subkategori</option>
                  {subkategoriList.map((sub: any) => (
                    <option key={sub.id} value={sub.id}>
                      {sub.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="block text-gray-700 text-xs sm:text-sm">
                  Stok Aman
                </label>
                <input
                  type="number"
                  min={0}
                  value={safetyStock}
                  onChange={(e) => setSafetyStock(e.target.value)}
                  required
                  className="w-full rounded-md border px-3 py-2 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500 placeholder-gray-600"
                  placeholder="Masukkan jumlah safety stock"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-gray-700 text-xs sm:text-sm">
                  Harga Jual
                </label>
                <input
                  type="number"
                  min={0}
                  value={hargaJual}
                  onChange={(e) => setHargaJual(e.target.value)}
                  required
                  className="w-full rounded-md border px-3 py-2 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500 placeholder-gray-600"
                  placeholder="Masukkan harga jual"
                />
              </div>

              {isEditMode && (
                <div className="space-y-1">
                  <label className="block text-gray-700 text-xs sm:text-sm">
                    Harga Beli
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={hargaBeli}
                    onChange={(e) => setHargaBeli(e.target.value)}
                    className="w-full rounded-md border px-3 py-2 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500 placeholder-gray-600"
                    placeholder="Masukkan harga beli"
                  />
                </div>
              )}

              <div className="space-y-1">
                <label className="block text-gray-700 text-xs sm:text-sm">
                  Deskripsi
                </label>
                <textarea
                  value={deskripsi}
                  onChange={(e) => setDeskripsi(e.target.value)}
                  rows={3}
                  className="w-full rounded-md border px-3 py-2 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none placeholder-gray-600"
                  placeholder="Deskripsikan barang"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-gray-700 text-xs sm:text-sm">
                  Gambar Barang
                </label>
                <input
                  ref={imageInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    if (!e.target.files?.[0]) return;
                    handleImageFile(e.target.files[0]);
                  }}
                />

                {/* Drag & Drop Area */}
                <div
                  onClick={() => imageInputRef.current?.click()}
                  onDrop={handleImageDrop}
                  onDragOver={handleImageDragOver}
                  onDragEnter={handleImageDragEnter}
                  onDragLeave={handleImageDragLeave}
                  className={`
                    mt-2 flex flex-col items-center justify-center
                    border-2 border-dashed rounded-lg p-4 cursor-pointer
                    transition
                    ${isImageDragging
                      ? "border-blue-500 bg-blue-50"
                      : "border-gray-300 hover:border-blue-400"}
                  `}
                >
                  {gambarFile ? (
                    <>
                      <img
                        src={URL.createObjectURL(gambarFile)}
                        alt="Preview"
                        className="h-24 object-contain mb-2"
                      />
                      <p className="text-xs text-gray-600">{gambarFile.name}</p>
                    </>
                  ) : (
                    <>
                      <p className="text-sm text-gray-700 font-medium">
                        Drag & drop gambar di sini
                      </p>
                      <p className="text-xs text-gray-500">
                        atau klik untuk pilih gambar
                      </p>
                    </>
                  )}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={handleCloseAddModal}
                  className="px-3 py-1.5 rounded-lg border text-xs sm:text-sm font-medium text-gray-700 hover:bg-gray-100"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs sm:text-sm font-semibold hover:bg-blue-700"
                >
                  {isEditMode ? "Simpan Perubahan" : "Simpan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Popup sukses import master barang */}
      {importSuccessCount !== null && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40"
          onClick={() => setImportSuccessCount(null)}
        >
          <div
            className="w-full max-w-xs sm:max-w-sm bg-gray-800 text-white rounded-xl shadow-lg p-5 mx-4 text-center"
            onClick={(e) => e.stopPropagation()}
          >
            <p className="text-sm sm:text-base mb-4">
              {importSuccessCount} barang berhasil diimport
            </p>
            <button
              type="button"
              onClick={() => setImportSuccessCount(null)}
              className="mt-1 px-5 py-1.5 rounded-lg bg-white text-gray-900 text-xs sm:text-sm font-semibold hover:bg-gray-100 mx-auto"
            >
              OK
            </button>
          </div>
        </div>
      )}

      {/* Modal Detail Master Barang (untuk mobile, tapi juga bisa dipakai di desktop jika di-trigger) */}
      {detailItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40"
          onClick={() => setDetailItem(null)}
        >
          <div
            className="w-full max-w-sm sm:max-w-md bg-white rounded-xl shadow-lg p-4 sm:p-6 mx-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-base sm:text-lg font-semibold text-gray-900">
                Detail Master Barang
              </h2>
            </div>

            <div className="space-y-1.5 text-xs sm:text-sm text-gray-800">
              <div>
                <span className="font-semibold">Kode: </span>
                <span>
                  {detailItem.sku
                    ? `WH-${(detailItem.sku || "")
                      .toString()
                      .trim()
                      .replace(/^WH-/i, "")}`
                    : "-"}
                </span>
              </div>
              <div>
                <span className="font-semibold">Nama: </span>
                <span>{detailItem.item_name || detailItem.name || "-"}</span>
              </div>
              <div>
                <span className="font-semibold">Satuan: </span>
                <span>{detailItem.unit_name || "-"}</span>
              </div>
              <div>
                <span className="font-semibold">Harga: </span>
                <span>{detailItem.cost_per_qty ?? detailItem.base_cost ?? 0}</span>
              </div>
              <div>
                <span className="font-semibold">Kategori: </span>
                <span>{detailItem.category_name || "-"}</span>
              </div>
              <div>
                <span className="font-semibold">Subkategori: </span>
                <span>{detailItem.subcategory_name || "-"}</span>
              </div>
              <div>
                <span className="font-semibold">Stok: </span>
                <span>{detailItem.qty ?? 0}</span>
              </div>
              <div>
                <span className="font-semibold">Stok Aman: </span>
                <span>{detailItem.safety_stock ?? 0}</span>
              </div>
              <div>
                <span className="font-semibold">Keterangan: </span>
                <span>{detailItem.description || "-"}</span>
              </div>
              <div>
                <span className="font-semibold">Dibuat: </span>
                <span>
                  {formatDateID(createdOrUpdated)}
                </span>
              </div>
            </div>
            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={() => setDetailItem(null)}
                className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs sm:text-sm font-semibold hover:bg-blue-700"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Import Data */}
      {isImportModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40"
          onClick={() => {
            if (!importLoading) setIsImportModalOpen(false);
          }}
        >
          <div
            className="w-100 max-w-2xl bg-white rounded-xl shadow-lg p-4 sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-gray-900">
                Import Master Barang
              </h3>
              <button
                type="button"
                onClick={() => setIsImportModalOpen(false)}
                className="text-gray-400 hover:text-gray-600"
              >
                <span className="text-2xl">&times;</span>
              </button>
            </div>

            <div
              onDragOver={handleDragOver}
              onDragEnter={handleDragEnter}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`w-full cursor-pointer rounded-xl border-2 border-dashed p-6 text-center transition
                ${isDragging
                  ? "border-blue-500 bg-blue-50"
                  : "border-gray-300 hover:border-blue-400"
                }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".xls,.xlsx"
                className="hidden"
                onChange={handleFileChange}
              />
              <div className="flex flex-col items-center gap-2">
                <div className="text-sm font-medium text-gray-900">
                  {importFile ? importFile.name : "Drag & drop file di sini"}
                </div>
                <div className="text-xs text-gray-500">
                  atau klik untuk pilih file (.xls, .xlsx)
                </div>
              </div>
            </div>

            {importError && (
              <div className="mb-4 p-3 bg-red-50 text-red-700 rounded-md text-sm">
                {importError}
              </div>
            )}

            <div className="mt-4 mb-4 rounded-lg px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <button
                type="button"
                onClick={handleDownloadImportTemplate}
                className="inline-flex items-center justify-center px-4 py-2 rounded-full bg-green-500 hover:bg-green-600 text-white text-xs sm:text-sm font-semibold whitespace-nowrap"
              >
                Download Template (.xls)
              </button>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsImportModalOpen(false)}
                className="px-3 py-1.5 rounded-lg border text-xs sm:text-sm font-medium text-gray-700 hover:bg-gray-100"
                disabled={importLoading}
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleImportSubmit}
                className="px-3 py-1.5 rounded-lg bg-green-600 text-white text-xs sm:text-sm font-semibold hover:bg-green-700 flex items-center gap-1"
                disabled={importLoading || !importFile}
              >
                {importLoading ? (
                  <>
                    <span className="animate-spin">⏳</span> Memproses...
                  </>
                ) : (
                  'Import Data'
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Konfirmasi Hapus */}
      {deleteConfirmOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 sm:p-6 md:p-8"
          onClick={() => {
            setDeleteConfirmOpen(false);
            setItemToDelete(null);
          }}
        >
          <div
            className="w-full max-w-3xl bg-white rounded-xl shadow-xl p-4 sm:p-6 md:p-8 max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-2">
              <h3 className="text-base sm:text-lg font-semibold text-gray-900">
                Yakin ingin menghapus item ini?
              </h3>
              <p className="text-xs sm:text-sm text-gray-600">
                {itemToDelete?.item_name || itemToDelete?.name || ""}
              </p>
            </div>
            <div className="mt-4 flex items-center justify-between">
              <button
                type="button"
                onClick={() => {
                  setDeleteConfirmOpen(false);
                  setItemToDelete(null);
                }}
                className="px-3 py-1.5 rounded-lg border text-xs sm:text-sm font-medium text-gray-700 hover:bg-gray-100"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs sm:text-sm font-semibold hover:bg-red-700"
              >
                Hapus
              </button>
            </div>
          </div>
        </div>
      )}

      {isExportModalOpen && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-black/40"
          onClick={() => setIsExportModalOpen(false)}
        >
          <div
            className="w-full max-w-lg bg-white rounded-xl shadow-lg p-4 sm:p-6 flex flex-col gap-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-1">
              <h3 className="text-base sm:text-lg font-semibold text-gray-900">
                {exportStep === 0 && "Pilih Jenis Data"}
                {exportStep === 1 && "Pilih Jangka Waktu"}
                {exportStep === 2 && "Pilih Kolom"}
                {exportStep === 3 && "Pilih Format File"}
              </h3>
              <button
                type="button"
                onClick={() => setIsExportModalOpen(false)}
                className="text-gray-400 hover:text-gray-600"
              >
                <span className="text-2xl">&times;</span>
              </button>
            </div>

            <div className="space-y-3 text-xs sm:text-sm min-h-[220px]">
              {exportStep === 0 && (
                <div className="space-y-2">
                  <p className="font-medium text-gray-800">Pilih jenis data yang akan diexport.</p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setExportType("jadi")}
                      className={`px-3 py-2 rounded-lg border text-xs sm:text-sm font-medium cursor-pointer ${exportType === "jadi"
                          ? "bg-blue-600 text-white border-blue-600"
                          : "bg-white text-gray-800 hover:bg-gray-50"
                        }`}
                    >
                      Data Jadi
                    </button>
                    <button
                      type="button"
                      onClick={() => setExportType("mentah")}
                      className={`px-3 py-2 rounded-lg border text-xs sm:text-sm font-medium cursor-pointer ${exportType === "mentah"
                          ? "bg-purple-600 text-white border-purple-600"
                          : "bg-white text-gray-800 hover:bg-gray-50"
                        }`}
                    >
                      Data Mentah
                    </button>
                  </div>
                </div>
              )}

              {exportStep === 1 && (
                <div className="space-y-2">
                  <p className="font-medium text-gray-800">Pilih jangka waktu data yang akan diexport.</p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setExportRangeType("all")}
                      className={`px-3 py-1.5 rounded-lg border text-xs sm:text-sm font-medium cursor-pointer ${exportRangeType === "all"
                          ? "bg-gray-800 text-white border-gray-800"
                          : "bg-white text-gray-800 hover:bg-gray-50"
                        }`}
                    >
                      Semua Data
                    </button>
                    <button
                      type="button"
                      onClick={() => setExportRangeType("today")}
                      className={`px-3 py-1.5 rounded-lg border text-xs sm:text-sm font-medium cursor-pointer ${exportRangeType === "today"
                          ? "bg-gray-800 text-white border-gray-800"
                          : "bg-white text-gray-800 hover:bg-gray-50"
                        }`}
                    >
                      Hari Ini
                    </button>
                    <button
                      type="button"
                      onClick={() => setExportRangeType("this_month")}
                      className={`px-3 py-1.5 rounded-lg border text-xs sm:text-sm font-medium cursor-pointer ${exportRangeType === "this_month"
                          ? "bg-gray-800 text-white border-gray-800"
                          : "bg-white text-gray-800 hover:bg-gray-50"
                        }`}
                    >
                      Bulan Ini
                    </button>
                    <button
                      type="button"
                      onClick={() => setExportRangeType("custom")}
                      className={`px-3 py-1.5 rounded-lg border text-xs sm:text-sm font-medium cursor-pointer ${exportRangeType === "custom"
                          ? "bg-gray-800 text-white border-gray-800"
                          : "bg-white text-gray-800 hover:bg-gray-50"
                        }`}
                    >
                      Custom
                    </button>
                  </div>

                  {exportRangeType === "custom" && (
                    <div className="flex flex-wrap gap-3 items-center mt-2">
                      <div className="flex flex-col gap-1">
                        <span className="text-[11px] text-gray-600">Dari</span>
                        <input
                          type="date"
                          value={exportStartDate}
                          onChange={(e) => setExportStartDate(e.target.value)}
                          className="border rounded-md px-2 py-1 text-xs sm:text-sm text-gray-900"
                        />
                      </div>
                      <div className="flex flex-col gap-1">
                        <span className="text-[11px] text-gray-600">Sampai</span>
                        <input
                          type="date"
                          value={exportEndDate}
                          onChange={(e) => setExportEndDate(e.target.value)}
                          className="border rounded-md px-2 py-1 text-xs sm:text-sm text-gray-900"
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Step 2: Pilih Kolom Export */}
              {exportStep === 2 && (
                <div className="space-y-6">
                  {/* Tombol Aksi Cepat */}
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (exportType === "jadi") {
                          setExportColumnsJadi({
                            kode: true, nama: true, satuan: true, harga: true,
                            kategori: true, subkategori: true, stok: true, stokAman: true, keterangan: true,
                          });
                        } else {
                          setExportColumnsMentah({
                            kode: true, nama: true, satuan: true, harga: true,
                            kategori: true, subkategori: true, barangMasuk: true, barangKeluar: true, stokAkhir: true, stokAman: true, keterangan: true,
                          });
                        }
                      }}
                      className="px-4 py-1.5 text-[14px] font-medium border text-black border-black rounded-lg hover:bg-gray-50 transition-colors"
                    >
                      Pilih Semua
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (exportType === "jadi") {
                          setExportColumnsJadi({
                            kode: true, nama: false, satuan: false, harga: false,
                            kategori: false, subkategori: false, stok: false, stokAman: false, keterangan: false,
                          });
                        } else {
                          setExportColumnsMentah({
                            kode: true, nama: true, satuan: true, harga: true,
                            kategori: true, subkategori: true, barangMasuk: true, barangKeluar: true, stokAkhir: true, stokAman: true, keterangan: true,
                          });
                        }
                      }}
                      className="px-4 py-1.5 text-[14px] font-medium border border-black rounded-lg text-black hover:bg-gray-50 transition-colors"
                    >
                      Kosongkan Semua
                    </button>
                  </div>

                  {/* Container List Kolom */}
                  <div className="space-y-4 max-h-[400px] overflow-y-auto pr-2 custom-scrollbar text-sm">
                    {/* Logika: Kita mapping array konfigurasi agar kode lebih bersih 
                        dan menghindari pengulangan elemen UI yang sama 
                    */}
                    {(exportType === "jadi"
                      ? [
                        { id: 'kode', label: 'Kode Barang', locked: true },
                        { id: 'nama', label: 'Nama Barang' },
                        { id: 'satuan', label: 'Satuan', hasPills: true },
                        { id: 'harga', label: 'Harga Barang', hasRange: true, rangeKey: 'harga' },
                        { id: 'kategori', label: 'Kategori' },
                        { id: 'subkategori', label: 'Subkategori' },
                        { id: 'stok', label: 'Stok', hasRange: true, rangeKey: 'stok' },
                        { id: 'stokAman', label: 'Stok Aman', hasRange: true, rangeKey: 'stokAman' },
                        { id: 'keterangan', label: 'Keterangan' },
                      ]
                      : [
                        { id: 'kode', label: 'Kode Barang', locked: true },
                        { id: 'nama', label: 'Nama Barang' },
                        { id: 'satuan', label: 'Satuan', hasPills: true },
                        { id: 'modal', label: 'Harga Modal', hasRange: true, rangeKey: 'modal' },
                        { id: 'kategori', label: 'Kategori' },
                        { id: 'subkategori', label: 'Subkategori' },
                        { id: 'stok', label: 'Stok', hasRange: true, rangeKey: 'stok' },
                        { id: 'stokAman', label: 'Stok Aman', hasRange: true, rangeKey: 'stokAman' },
                        { id: 'keterangan', label: 'Keterangan' },
                      ]
                    ).map((item) => {
                      // Ambil state yang sesuai berdasarkan tipe export
                      const isActive = exportType === "jadi"
                        ? exportColumnsJadi[item.id as keyof typeof exportColumnsJadi]
                        : exportColumnsMentah[item.id as keyof typeof exportColumnsMentah];

                      return (
                        <div key={item.id} className="grid grid-cols-[140px_1fr] items-center gap-4 border-b border-gray-50 pb-3">
                          <span className="font-medium text-gray-700">{item.label}</span>

                          {/* Container Flex Row agar Toggle dan Input sejajar ke kanan */}
                          <div className="flex items-center gap-4">
                            {/* Toggle Switch */}
                            <button
                              type="button"
                              disabled={item.locked}
                              onClick={() => {
                                if (exportType === "jadi") {
                                  setExportColumnsJadi(prev => ({ ...prev, [item.id]: !prev[item.id as keyof typeof prev] }));
                                } else {
                                  setExportColumnsMentah(prev => ({ ...prev, [item.id]: !prev[item.id as keyof typeof prev] }));
                                }
                              }}
                              className={`relative flex-shrink-0 inline-flex h-5 w-10 items-center rounded-full transition-colors focus:outline-none ${isActive ? "bg-blue-600" : "bg-gray-300"
                                } ${item.locked ? "opacity-50 cursor-not-allowed" : "cursor-pointer"}`}
                            >
                              <span className={`${isActive ? "translate-x-5" : "translate-x-1"} inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform duration-200`} />
                            </button>

                            {/* Konten Tambahan di Sebelah Kanan Toggle */}
                            {isActive && (
                              <div className="flex items-center gap-3 animate-in slide-in-from-left-2 duration-300">

                                {/* Pill Satuan */}
                                {item.id === 'satuan' && (
                                  <div className="flex flex-wrap gap-1.5">
                                    {(["pcs", "kg", "gr", "ml", "ikat"] as const).map((u) => {
                                      const isPillActive = exportType === "jadi" ? exportJadiUnitPills[u] : exportMentahUnitPills[u];
                                      return (
                                        <button
                                          key={u}
                                          onClick={() => {
                                            if (exportType === "jadi") {
                                              setExportJadiUnitPills(prev => ({ ...prev, [u]: !prev[u] }));
                                            } else {
                                              setExportMentahUnitPills(prev => ({ ...prev, [u]: !prev[u] }));
                                            }
                                          }}
                                          className={`px-2 py-0.5 rounded text-[13px] border transition-all ${isPillActive ? "bg-blue-600 border-blue-600 text-white" : "bg-white text-gray-500 hover:border-blue-300"
                                            }`}
                                        >
                                          {u}
                                        </button>
                                      );
                                    })}
                                  </div>
                                )}

                                {/* Input Range */}
                                {item.hasRange && (
                                  <div className="flex items-center gap-2">
                                    <input
                                      type="number"
                                      placeholder="Min"
                                      className="w-20 px-2 py-1 border text-black rounded text-xs focus:ring-1 focus:ring-blue-500 outline-none shadow-sm"
                                      value={exportType === "jadi"
                                        ? exportJadiRanges[`${item.rangeKey}Awal` as keyof typeof exportJadiRanges]
                                        : exportMentahRanges[`${item.rangeKey}Awal` as keyof typeof exportMentahRanges]
                                      }
                                      onChange={(e) => {
                                        const val = e.target.value;
                                        if (exportType === "jadi") setExportJadiRanges(prev => ({ ...prev, [`${item.rangeKey}Awal`]: val }));
                                        else setExportMentahRanges(prev => ({ ...prev, [`${item.rangeKey}Awal`]: val }));
                                      }}
                                    />
                                    <span className="text-gray-800 text-[13px] font-bold">s/d</span>
                                    <input
                                      type="number"
                                      placeholder="Max"
                                      className="w-20 px-2 py-1 border text-black rounded text-xs focus:ring-1 focus:ring-blue-500 outline-none shadow-sm"
                                      value={exportType === "jadi"
                                        ? exportJadiRanges[`${item.rangeKey}Akhir` as keyof typeof exportJadiRanges]
                                        : exportMentahRanges[`${item.rangeKey}Akhir` as keyof typeof exportMentahRanges]
                                      }
                                      onChange={(e) => {
                                        const val = e.target.value;
                                        if (exportType === "jadi") setExportJadiRanges(prev => ({ ...prev, [`${item.rangeKey}Akhir`]: val }));
                                        else setExportMentahRanges(prev => ({ ...prev, [`${item.rangeKey}Akhir`]: val }));
                                      }}
                                    />
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {exportStep === 3 && (
                <div className="space-y-2">
                  <p className="font-medium text-gray-800">
                    Pilih format file untuk hasil export.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setExportFormat("xlsx")}
                      className={`px-3 py-1.5 rounded-lg border text-xs sm:text-sm font-medium cursor-pointer ${exportFormat === "xlsx"
                          ? "bg-green-600 text-white border-green-600"
                          : "bg-white text-gray-800 hover:bg-gray-50"
                        }`}
                    >
                      XLSX
                    </button>
                    <button
                      type="button"
                      onClick={() => setExportFormat("csv")}
                      className={`px-3 py-1.5 rounded-lg border text-xs sm:text-sm font-medium cursor-pointer ${exportFormat === "csv"
                          ? "bg-green-600 text-white border-green-600"
                          : "bg-white text-gray-800 hover:bg-gray-50"
                        }`}
                    >
                      CSV
                    </button>
                    <button
                      type="button"
                      onClick={() => setExportFormat("pdf")}
                      className={`px-3 py-1.5 rounded-lg border text-xs sm:text-sm font-medium cursor-pointer ${exportFormat === "pdf"
                          ? "bg-green-600 text-white border-green-600"
                          : "bg-white text-gray-800 hover:bg-gray-50"
                        }`}
                    >
                      PDF
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="mt-3 flex justify-between items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  if (exportStep === 0) {
                    setIsExportModalOpen(false);
                  } else {
                    setExportStep((prev) => Math.max(0, prev - 1));
                  }
                }}
                className="px-4 py-1.5 rounded-lg border text-xs sm:text-sm font-medium text-gray-700 hover:bg-gray-100"
              >
                {exportStep === 0 ? "Batal" : "Kembali"}
              </button>
              <button
                type="button"
                onClick={async () => {
                  if (exportStep < 3) {
                    setExportStep((prev) => Math.min(3, prev + 1));
                    return;
                  }

                  if (exportType === "jadi") {
                    handleExportView();
                  } else {
                    await handleExportRaw();
                  }
                  setIsExportModalOpen(false);
                }}
                className="px-4 py-1.5 rounded-lg bg-indigo-600 text-white text-xs sm:text-sm font-semibold hover:bg-indigo-700"
              >
                {exportStep === 3 ? "Export" : "Lanjut"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
