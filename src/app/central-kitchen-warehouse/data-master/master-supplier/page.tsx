"use client";

import { Listbox, ListboxButton, ListboxOptions, ListboxOption, } from "@headlessui/react";
import { useEffect, useRef, useState } from "react";
import XLSX from "xlsx-js-style";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

type Supplier = {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  address: string | null;
};

type SupplierItemRow = {
  id: string;
  supplierId: string;
  itemId: string;
  itemName: string;
  categoryName?: string | null;
  unit: string;
  purchasePrice: number;
  status: "aktif" | "nonaktif";
};

type AvailableItem = {
  id: string;
  name: string;
  unitName: string;
  categoryName: string;
  sku?: string | null;
};

type CountryPhone = {
  code: string;
  dialCode: string;
  label: string;
};

const COUNTRY_PHONES: CountryPhone[] = [
  { code: "ID", dialCode: "+62", label: "Indonesia" },
  { code: "SG", dialCode: "+65", label: "Singapore" },
  { code: "US", dialCode: "+1", label: "United States" },
  { code: "MY", dialCode: "+60", label: "Malaysia" },
  { code: "PH", dialCode: "+63", label: "Philippines" },
  { code: "TH", dialCode: "+66", label: "Thailand" },
  { code: "VN", dialCode: "+84", label: "Vietnam" },
  { code: "BN", dialCode: "+673", label: "Brunei" },
  { code: "KH", dialCode: "+855", label: "Cambodia" },
  { code: "LA", dialCode: "+856", label: "Laos" },
  { code: "MM", dialCode: "+95", label: "Myanmar" },
];

function formatPhoneForDisplay(phone: string | null) {
  if (!phone) return "-";

  const match = COUNTRY_PHONES.find((c) =>
    phone.startsWith(c.dialCode)
  );

  if (!match) return phone;

  const number = phone.replace(match.dialCode, "");

  return `${match.dialCode} ${number}`;
}

export default function KelolaSupplierPage() {
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState<boolean>(false);
  const [editingSupplier, setEditingSupplier] = useState<Supplier | null>(null);
  const [formSubmitting, setFormSubmitting] = useState<boolean>(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [name, setName] = useState<string>("");
  const [country, setCountry] = useState<CountryPhone>(COUNTRY_PHONES[0]);
  const [phone, setPhone] = useState<string>("");
  const [email, setEmail] = useState<string>("");
  const [address, setAddress] = useState<string>("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [showBulkConfirm, setShowBulkConfirm] = useState(false);
  const [confirmIds, setConfirmIds] = useState<string[]>([]);
  const selectAllRef = useRef<HTMLInputElement>(null);

  // State for import/export functionality
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isImporting, setIsImporting] = useState(false);
  const [feedbackMessage, setFeedbackMessage] = useState<string>("");
  const [feedbackType, setFeedbackType] = useState<"success" | "error" | "">("");
  const [showExportModal, setShowExportModal] = useState(false);
  const [activeTab, setActiveTab] = useState<"info" | "items">("info");

  const [supplierItems, setSupplierItems] = useState<SupplierItemRow[]>([]);
  const [itemsSearch, setItemsSearch] = useState("");
  const [itemsSupplierFilter, setItemsSupplierFilter] = useState<string>("");
  const [showAddItemsPanel, setShowAddItemsPanel] = useState(false);
  const [itemsLoading, setItemsLoading] = useState(false);
  const [itemsError, setItemsError] = useState<string | null>(null);

  const [availableItems, setAvailableItems] = useState<AvailableItem[]>([]);
  const [availableItemsLoading, setAvailableItemsLoading] = useState(false);
  const [availableItemsError, setAvailableItemsError] = useState<string | null>(null);
  // Map ID item -> apakah dipilih untuk supplier ini (tanpa input harga beli di modal)
  const [selectedItemMap, setSelectedItemMap] = useState<Record<string, { checked: boolean }>>({});

  const [itemsSupplierWarning, setItemsSupplierWarning] = useState<string | null>(null);
  const [itemsSupplierShake, setItemsSupplierShake] = useState<boolean>(false);

  const [availableSearch, setAvailableSearch] = useState("");

  const [showSaveItemsConfirm, setShowSaveItemsConfirm] = useState(false);
  const [statusConfirmRow, setStatusConfirmRow] = useState<SupplierItemRow | null>(null);
  const [priceEditRow, setPriceEditRow] = useState<SupplierItemRow | null>(null);
  const [priceEditValue, setPriceEditValue] = useState<string>("");

  const allSelected = suppliers.length > 0 && selectedIds.length === suppliers.length;
  const someSelected = selectedIds.length > 0 && selectedIds.length < suppliers.length;
  const bulkButtonLabel =
    selectedIds.length === 0
      ? "Hapus Semua"
      : allSelected
        ? "Hapus Semua"
        : "Hapus Data Terpilih";

  useEffect(() => {
    if (!selectAllRef.current) return;
    selectAllRef.current.indeterminate = someSelected;
  }, [someSelected]);

  const handlePhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    let value = e.target.value;

    // buang spasi & non-digit
    value = value.replace(/\D/g, "");

    // buang leading 0
    if (value.startsWith("0")) {
      value = value.slice(1);
    }

    // kalau user paste +62xxxx / 62xxxx
    const dial = country.dialCode.replace("+", "");
    if (value.startsWith(dial)) {
      value = value.slice(dial.length);
    }

    setPhone(value);
  };

  const parsePhoneFromDB = (phone: string | null) => {
    if (!phone) return { country: COUNTRY_PHONES[0], number: "" };

    const found = COUNTRY_PHONES.find((c) => phone.startsWith(c.dialCode));

    if (!found) return { country: COUNTRY_PHONES[0], number: "" };

    return {
      country: found,
      number: phone.replace(found.dialCode, "").replace(/\D/g, ""),
    };
  };

  const fetchSuppliers = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await fetch("/api/warehouse/supplier-manage");
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const json = await res.json();
      const data = Array.isArray(json?.data) ? json.data : [];
      setSuppliers(data);
    } catch (err: any) {
      setError("Gagal memuat data supplier");
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleSaveUnitCost = async () => {
    if (!priceEditRow) return;
    const targetId = priceEditRow.id;
    const raw = priceEditValue;
    const num = Number(raw);
    if (!raw || isNaN(num) || num <= 0) {
      window.alert("Harga beli wajib diisi dan tidak boleh 0.");
      return;
    }

    try {
      const res = await fetch("/api/warehouse/supplier-items", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: targetId, unit_cost: num }),
      });
      const json = await res.json().catch(() => null as any);
      if (!res.ok || json?.success === false) {
        throw new Error(json?.message || `HTTP ${res.status}`);
      }

      setSupplierItems((prev) =>
        prev.map((r) => (r.id === targetId ? { ...r, purchasePrice: num } : r))
      );
      setPriceEditRow(null);
    } catch (e: any) {
      console.error("Gagal mengubah harga beli item supplier:", e);
      window.alert(e?.message || "Gagal mengubah harga beli item supplier. Coba lagi.");
    }
  };

  useEffect(() => {
    fetchSuppliers();
  }, []);

  const fetchSupplierItems = async (supplierId: string) => {
    try {
      setItemsLoading(true);
      setItemsError(null);
      const res = await fetch(
        `/api/warehouse/supplier-items?supplier_id=${encodeURIComponent(
          supplierId
        )}&include_archived=1`
      );

      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const json = await res.json().catch(() => null);
      const rows: any[] = Array.isArray(json?.data) ? json.data : [];
      setSupplierItems(
        rows.map((row) => ({
          id: row.id,
          supplierId: row.supplier_id,
          itemId: row.item_id,
          itemName: row.item_name,
          categoryName: row.category_name ?? null,
          unit: row.unit,
          purchasePrice: row.unit_cost != null ? Number(row.unit_cost) : 0,
          status:
            row.archived === true
              ? "nonaktif"
              : "aktif",
        }))
      );
    } catch (err) {
      console.error("Gagal memuat item supplier", err);
      setItemsError("Gagal memuat item supplier");
      setSupplierItems([]);
    } finally {
      setItemsLoading(false);
    }
  };

  useEffect(() => {
    if (!itemsSupplierFilter) {
      // jika tidak ada supplier terpilih, kosongkan tabel items
      setSupplierItems([]);
      setItemsError(null);
      setItemsSupplierWarning(null);
      setItemsSupplierShake(false);
      return;
    }

    fetchSupplierItems(itemsSupplierFilter);
  }, [itemsSupplierFilter]);

  const fetchAvailableItems = async () => {
    try {
      setAvailableItemsLoading(true);
      setAvailableItemsError(null);
      const res = await fetch("/api/warehouse/warehouse-item");
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const json = await res.json().catch(() => null as any);
      const rows: any[] = Array.isArray(json?.data) ? json.data : [];
      setAvailableItems(
        rows.map((row) => ({
          id: row.item_id,
          name: row.item_name,
          unitName: row.unit_name || "",
          categoryName: row.category_name || "",
          sku: row.sku ?? null,
        }))
      );
    } catch (err) {
      console.error("Gagal memuat daftar item", err);
      setAvailableItemsError("Gagal memuat daftar item");
      setAvailableItems([]);
    } finally {
      setAvailableItemsLoading(false);
    }
  };

  useEffect(() => {
    fetchAvailableItems();
  }, []);

  const handleEdit = (supplier: Supplier) => {
    const parsed = parsePhoneFromDB(supplier.phone);

    setEditingSupplier(supplier);
    setName(supplier.name || "");
    setCountry(parsed.country);
    setPhone(parsed.number);
    setEmail(supplier.email || "");

    setAddress(supplier.address || "");
    setFormError(null);
    setShowForm(true);
  };

  const deleteSuppliersByIds = async (ids: string[]) => {
    if (!ids.length) return;
    try {
      const remaining: Supplier[] = [];

      for (const supplier of suppliers) {
        if (!ids.includes(supplier.id)) {
          remaining.push(supplier);
          continue;
        }

        try {
          const res = await fetch("/api/warehouse/supplier-manage", {
            method: "DELETE",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({ id: supplier.id }),
          });

          const json = await res.json().catch(() => null);
          if (!res.ok || json?.success === false) {
            console.error(
              "Gagal menghapus supplier",
              json?.message || `HTTP ${res.status}`
            );
            remaining.push(supplier);
          }
        } catch (err) {
          console.error("Error menghapus supplier", err);
          remaining.push(supplier);
        }
      }

      setSuppliers(remaining);
      setSelectedIds((prev) => prev.filter((id) => !ids.includes(id)));
    } catch (err) {
      console.error("Error delete supplier", err);
      alert("Terjadi kesalahan saat menghapus data");
    }
  };

  const handleToggleSelect = (id: string, checked: boolean) => {
    setSelectedIds((prev) => {
      if (checked) {
        if (prev.includes(id)) return prev;
        return [...prev, id];
      }
      return prev.filter((x) => x !== id);
    });
  };

  const handleToggleSelectAll = (checked: boolean) => {
    if (!suppliers.length) return;
    setSelectedIds(checked ? suppliers.map((s) => s.id) : []);
  };

  const handleBulkDelete = async () => {
    if (!selectedIds.length) return;
    await deleteSuppliersByIds(selectedIds);
    setSelectedIds([]);
  };

  const handleBulkButtonClick = () => {
    if (selectedIds.length === 0) return;
    setConfirmIds(selectedIds);
    setShowBulkConfirm(true);
  };

  const handleRowDeleteClick = (supplierId: string) => {
    setConfirmIds([supplierId]);
    setShowBulkConfirm(true);
  };

  const resetForm = () => {
    setName("");
    setPhone("");
    setEmail("");
    setAddress("");
    setFormError(null);
    setEditingSupplier(null);
  };

  const handleSubmitForm = async () => {
    if (!name.trim()) {
      setFormError("Nama supplier wajib diisi");
      return;
    }

    try {
      setFormSubmitting(true);
      setFormError(null);

      const payload = {
        name: name.trim(),
        phone: phone ? `${country.dialCode}${phone}` : null,
        email: email.trim() ? email.trim() : null,
        address: address.trim() || null,
      };

      const isEdit = !!editingSupplier;

      const res = await fetch("/api/warehouse/supplier-manage", {
        method: isEdit ? "PUT" : "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(
          isEdit
            ? {
              id: editingSupplier?.id,
              ...payload,
            }
            : payload
        ),
      });

      const json = await res.json().catch(() => null);

      if (!res.ok || json?.success === false) {
        throw new Error(json?.message || `HTTP ${res.status}`);
      }

      const saved: Supplier | null = json?.data || null;
      if (saved) {
        setSuppliers((prev) =>
          isEdit
            ? prev.map((s) => (s.id === saved.id ? saved : s))
            : [saved, ...prev]
        );
      }

      resetForm();
      setShowForm(false);
    } catch (err) {
      console.error("Gagal menyimpan supplier", err);
      setFormError("Gagal menyimpan supplier");
    } finally {
      setFormSubmitting(false);
    }
  };

  // Feedback helper function
  const showFeedback = (type: "success" | "error", message: string) => {
    setFeedbackType(type);
    setFeedbackMessage(message);
    setTimeout(() => {
      setFeedbackType("");
      setFeedbackMessage("");
    }, 5000);
  };

  // Download Template function
  const handleDownloadTemplate = () => {
    const headers = ["Nama Supplier", "No. Telepon", "Email", "Alamat"];

    const ws = XLSX.utils.aoa_to_sheet([
      ["TEMPLATE IMPORT DATA SUPPLIER"],
      ["Isi data supplier mulai dari baris ke-3. Kolom Nama Supplier wajib diisi."],
      headers,
      ["+62812345678", "supplier@example.com", "Jl. Contoh No. 123"],
    ]);

    // Styling
    const titleStyle = {
      font: { bold: true, color: { rgb: "FFFFFF" }, sz: 14 },
      alignment: { horizontal: "center", vertical: "center" },
      fill: { fgColor: { rgb: "4472C4" } },
    };

    const instructionStyle = {
      font: { italic: true, sz: 10, color: { rgb: "FF0000" } },
      alignment: { horizontal: "left", vertical: "center" },
    };

    const headerStyle = {
      font: { bold: true, sz: 11, color: { rgb: "FFFFFF" } },
      fill: { fgColor: { rgb: "4472C4" } },
      alignment: { horizontal: "center", vertical: "center" },
      border: {
        top: { style: "thin", color: { rgb: "000000" } },
        bottom: { style: "thin", color: { rgb: "000000" } },
        left: { style: "thin", color: { rgb: "000000" } },
        right: { style: "thin", color: { rgb: "000000" } },
      },
    };

    const dataStyle = {
      alignment: { horizontal: "left", vertical: "center" },
      border: {
        top: { style: "thin", color: { rgb: "D3D3D3" } },
        bottom: { style: "thin", color: { rgb: "D3D3D3" } },
        left: { style: "thin", color: { rgb: "D3D3D3" } },
        right: { style: "thin", color: { rgb: "D3D3D3" } },
      },
    };

    // Apply styles
    ws["A1"].s = titleStyle;
    ws["A2"].s = instructionStyle;

    ["A3", "B3", "C3", "D3"].forEach(cell => {
      if (ws[cell]) ws[cell].s = headerStyle;
    });

    ["A4", "B4", "C4", "D4"].forEach(cell => {
      if (ws[cell]) ws[cell].s = dataStyle;
    });

    // Merge cells for title and instruction
    ws["!merges"] = [
      { s: { r: 0, c: 0 }, e: { r: 0, c: 3 } },
      { s: { r: 1, c: 0 }, e: { r: 1, c: 3 } },
    ];

    // Set column widths
    ws["!cols"] = [
      { wch: 30 }, // Nama Supplier
      { wch: 20 }, // No. Telepon
      { wch: 30 }, // Email
      { wch: 40 }, // Alamat
    ];

    // Set row heights
    ws["!rows"] = [
      { hpt: 25 }, // Title
      { hpt: 20 }, // Instruction
      { hpt: 20 }, // Header
      { hpt: 18 }, // Data
    ];

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Template Supplier");

    const today = new Date().toISOString().split("T")[0];
    XLSX.writeFile(wb, `Template_Supplier_${today}.xlsx`);
  };

  // Import function
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setIsImporting(true);
      const data = await file.arrayBuffer();
      const workbook = XLSX.read(data);
      const worksheet = workbook.Sheets[workbook.SheetNames[0]];
      const jsonData: any[] = XLSX.utils.sheet_to_json(worksheet, { header: 1 });

      // Skip title and instruction rows, start from row 3 (index 2)
      const dataRows = jsonData.slice(2);

      if (dataRows.length === 0) {
        showFeedback("error", "File Excel kosong atau tidak ada data");
        return;
      }

      // Get headers from row 3 (index 0 in dataRows)
      const headers = dataRows[0];

      // Normalize headers
      const normalizedHeaders = headers.map((h: any) =>
        String(h || "").trim().toLowerCase().replace(/[.\s]/g, "")
      );

      console.log("Original headers:", headers);
      console.log("Normalized headers:", normalizedHeaders);

      let successCount = 0;
      let failCount = 0;

      // Process data rows (skip header row)
      for (let i = 1; i < dataRows.length; i++) {
        const row = dataRows[i];
        if (!row || row.length === 0) continue;

        // Create normalized row object
        const normalizedRow: any = {};
        headers.forEach((header: any, index: number) => {
          const normalizedKey = String(header || "").trim().toLowerCase().replace(/[.\s]/g, "");
          normalizedRow[normalizedKey] = row[index];
        });

        console.log(`Row ${i} normalized:`, normalizedRow);

        const namaSupplier = normalizedRow["namasupplier"] || normalizedRow["nama"];

        if (!namaSupplier || String(namaSupplier).trim() === "") {
          console.log(`Row ${i} skipped: no supplier name`);
          failCount++;
          continue;
        }

        const payload = {
          name: String(namaSupplier).trim(),
          phone: normalizedRow["notelepon"] || normalizedRow["notelp"] || normalizedRow["telepon"] || null,
          email: normalizedRow["email"] || null,
          address: normalizedRow["alamat"] || null,
        };

        console.log(`Row ${i} payload:`, payload);

        try {
          const res = await fetch("/api/warehouse/supplier-manage", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          });

          const json = await res.json();

          if (res.ok && json.success) {
            successCount++;
            if (json.data) {
              setSuppliers(prev => [json.data, ...prev]);
            }
          } else {
            console.error(`Row ${i} failed:`, json.message);
            failCount++;
          }
        } catch (err) {
          console.error(`Row ${i} error:`, err);
          failCount++;
        }
      }

      // Refresh data
      await fetchSuppliers();

      if (successCount > 0) {
        showFeedback("success", `Berhasil import ${successCount} supplier${failCount > 0 ? `, ${failCount} gagal` : ""}`);
      } else {
        showFeedback("error", "Tidak ada data yang berhasil diimport");
      }

    } catch (err) {
      console.error("Import error:", err);
      showFeedback("error", "Gagal membaca file Excel");
    } finally {
      setIsImporting(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  // Export to Excel function
  const handleExportExcel = () => {
    const headers = ["Nama Supplier", "No. Telepon", "Email", "Alamat"];

    const dataRows = suppliers.map(supplier => [
      supplier.name,
      formatPhoneForDisplay(supplier.phone),
      supplier.email || "-",
      supplier.address || "-",
    ]);

    const ws = XLSX.utils.aoa_to_sheet([
      ["DAFTAR SUPPLIER"],
      [`Tanggal Export: ${new Date().toLocaleDateString("id-ID")}`],
      headers,
      ...dataRows,
    ]);

    // Styling (same as template)
    const titleStyle = {
      font: { bold: true, sz: 14, color: { rgb: "FFFFFF" } },
      alignment: { horizontal: "center", vertical: "center" },
      fill: { fgColor: { rgb: "4472C4" } },
    };

    const dateStyle = {
      font: { italic: true, sz: 10 },
      alignment: { horizontal: "center", vertical: "center" },
    };

    const headerStyle = {
      font: { bold: true, sz: 11, color: { rgb: "FFFFFF" } },
      fill: { fgColor: { rgb: "4472C4" } },
      alignment: { horizontal: "center", vertical: "center" },
      border: {
        top: { style: "thin", color: { rgb: "000000" } },
        bottom: { style: "thin", color: { rgb: "000000" } },
        left: { style: "thin", color: { rgb: "000000" } },
        right: { style: "thin", color: { rgb: "000000" } },
      },
    };

    const dataStyle = {
      alignment: { horizontal: "left", vertical: "center" },
      border: {
        top: { style: "thin", color: { rgb: "D3D3D3" } },
        bottom: { style: "thin", color: { rgb: "D3D3D3" } },
        left: { style: "thin", color: { rgb: "D3D3D3" } },
        right: { style: "thin", color: { rgb: "D3D3D3" } },
      },
    };

    // Apply styles
    ws["A1"].s = titleStyle;
    ws["A2"].s = dateStyle;

    ["A3", "B3", "C3", "D3"].forEach(cell => {
      if (ws[cell]) ws[cell].s = headerStyle;
    });

    // Apply data styles
    for (let i = 0; i < dataRows.length; i++) {
      ["A", "B", "C", "D"].forEach(col => {
        const cell = `${col}${i + 4}`;
        if (ws[cell]) ws[cell].s = dataStyle;
      });
    }

    // Merge cells
    ws["!merges"] = [
      { s: { r: 0, c: 0 }, e: { r: 0, c: 3 } },
      { s: { r: 1, c: 0 }, e: { r: 1, c: 3 } },
    ];

    // Set column widths
    ws["!cols"] = [
      { wch: 30 },
      { wch: 20 },
      { wch: 30 },
      { wch: 40 },
    ];

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Daftar Supplier");

    const today = new Date().toISOString().split("T")[0];
    XLSX.writeFile(wb, `Daftar_Supplier_${today}.xlsx`);
    setShowExportModal(false);
  };

  // Export to PDF function
  const handleExportPDF = () => {
    const doc = new jsPDF();

    // Title
    doc.setFontSize(16);
    doc.setFont("helvetica", "bold");
    doc.text("DAFTAR SUPPLIER", doc.internal.pageSize.getWidth() / 2, 15, { align: "center" });

    // Date
    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    doc.text(`Tanggal: ${new Date().toLocaleDateString("id-ID")}`, doc.internal.pageSize.getWidth() / 2, 22, { align: "center" });

    // Table data
    const tableData = suppliers.map((supplier, index) => [
      index + 1,
      supplier.name,
      formatPhoneForDisplay(supplier.phone),
      supplier.email || "-",
      supplier.address || "-",
    ]);

    // Generate table
    autoTable(doc, {
      startY: 30,
      head: [['No', 'Nama Supplier', 'No. Telepon', 'Email', 'Alamat']],
      body: tableData,
      theme: 'grid',
      headStyles: {
        fillColor: [68, 114, 196],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        halign: 'center',
      },
      styles: {
        fontSize: 9,
        cellPadding: 3,
      },
      columnStyles: {
        0: { halign: 'center', cellWidth: 10 },
        1: { cellWidth: 40 },
        2: { cellWidth: 30 },
        3: { cellWidth: 40 },
        4: { cellWidth: 60 },
      },
      didDrawPage: (data: any) => {
        // Watermark
        doc.setFontSize(10);
        doc.setTextColor(150);
        doc.text(
          "Created by https://leeasy.id",
          doc.internal.pageSize.getWidth() / 2,
          doc.internal.pageSize.getHeight() - 10,
          { align: "center" }
        );

        // Page number
        const pageCount = doc.getNumberOfPages();
        doc.setFontSize(8);
        doc.text(
          `Halaman ${data.pageNumber} dari ${pageCount}`,
          doc.internal.pageSize.getWidth() - 20,
          doc.internal.pageSize.getHeight() - 10
        );
      },
    });

    const today = new Date().toISOString().split("T")[0];
    doc.save(`Daftar_Supplier_${today}.pdf`);
    setShowExportModal(false);
  };

  const handleConfirmToggleStatus = async () => {
    if (!statusConfirmRow) return;
    const targetId = statusConfirmRow.id;
    const willArchive = statusConfirmRow.status === "aktif";

    try {
      const res = await fetch("/api/warehouse/supplier-items", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: targetId, archived: willArchive }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || json?.success === false) {
        throw new Error(json?.message || `Gagal mengubah status item supplier (HTTP ${res.status})`);
      }

      setSupplierItems((prev) =>
        prev.map((it) =>
          it.id === targetId
            ? {
              ...it,
              status: willArchive ? "nonaktif" : "aktif",
            }
            : it
        )
      );
    } catch (e) {
      console.error("Gagal mengubah status item supplier:", e);
      window.alert((e as any)?.message || "Gagal mengubah status item supplier. Coba lagi.");
    } finally {
      setStatusConfirmRow(null);
    }
  };

  const handlePersistSelectedItems = async () => {
    if (!itemsSupplierFilter) {
      setShowSaveItemsConfirm(false);
      setShowAddItemsPanel(false);
      return;
    }

    const entries = Object.entries(selectedItemMap).filter(([, v]) => v.checked);

    if (entries.length === 0) {
      setShowSaveItemsConfirm(false);
      setShowAddItemsPanel(false);
      return;
    }

    try {
      for (const [itemId, v] of entries) {
        await fetch("/api/warehouse/supplier-items", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            supplier_id: itemsSupplierFilter,
            item_id: itemId,
            unit_cost: null,
          }),
        });
      }

      await fetchSupplierItems(itemsSupplierFilter);
    } catch (err) {
      console.error("Gagal menyimpan item supplier", err);
    } finally {
      setShowSaveItemsConfirm(false);
      setShowAddItemsPanel(false);
    }
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      {/* Hidden file input for import */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".xlsx,.xls"
        onChange={handleFileUpload}
        className="hidden"
      />

      {/* Feedback Message */}
      {feedbackMessage && (
        <div className={`mb-4 p-3 rounded-lg ${feedbackType === "success" ? "bg-green-50 text-green-800" : "bg-red-50 text-red-800"}`}>
          {feedbackMessage}
        </div>
      )}

      {priceEditRow && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="bg-white rounded-lg shadow-lg w-full max-w-sm mx-4 p-5">
            <h2 className="text-base sm:text-lg font-semibold text-gray-900 mb-3 text-center">
              Ubah Harga Beli
            </h2>

            <div className="text-xs text-gray-600 mb-3 text-center">
              {priceEditRow.itemName}
            </div>

            <div className="mb-4">
              <label className="block text-xs font-semibold text-gray-700 mb-1">Harga Beli</label>
              <input
                type="number"
                min={0}
                className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm text-gray-800 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                value={priceEditValue}
                onChange={(e) => setPriceEditValue(e.target.value)}
              />
            </div>

            <div className="flex justify-between gap-3 mt-2">
              <button
                type="button"
                className="px-3 py-1.5 rounded-md border border-gray-300 text-xs sm:text-sm font-semibold text-gray-700 hover:bg-gray-50"
                onClick={() => setPriceEditRow(null)}
              >
                Batal
              </button>
              <button
                type="button"
                className="px-3 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-semibold"
                onClick={handleSaveUnitCost}
              >
                Simpan
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="mb-3 border-gray-200">
        <nav className="flex space-x-4 " aria-label="Tabs">
          <button
            type="button"
            onClick={() => setActiveTab("info")}
            className={`relative group px-1 pb-3 text-xs sm:text-sm font-semibold text-gray-500 transition-colors hover:text-gray-700 ${activeTab === "info" && "text-blue-600"
              }`}
          >
            Info
            <span className={`pointer-events-none absolute left-1/2 -bottom-[1px] h-0.5 w-full -translate-x-1/2 transform rounded-full bg-blue-600 transition-transform duration-200 ${activeTab === "info"
                ? "scale-x-100"
                : "scale-x-0 group-hover:scale-x-100"
              }
              `}
            />
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("items")}
            className={`relative group px-1 pb-3 text-xs sm:text-sm font-semibold text-gray-500 transition-colors hover:text-gray-700 ${activeTab === "items" && "text-blue-600"
              }`}
          >
            Items
            <span className={`pointer-events-none absolute left-1/2 -bottom-[1px] h-0.5 w-full -translate-x-1/2 transform rounded-full bg-blue-600 transition-transform duration-200 ${activeTab === "items"
                ? "scale-x-100"
                : "scale-x-0 group-hover:scale-x-100"
              }
              `}
            />
          </button>
        </nav>
      </div>

      {activeTab === "info" && (
        <>
          <div className="px-4 py-3 border-gray-200 flex items-center justify-between">
            <h1 className="text-base sm:text-lg font-semibold text-gray-800"></h1>
            <div className="flex items-center gap-2 flex-wrap justify-start [@media(max-width:515px)]:hidden">
              {/* Download Template Button */}
              <button
                type="button"
                onClick={handleDownloadTemplate}
                className="inline-flex items-center truncate px-3 py-1.5 rounded-md bg-green-600 hover:bg-green-700 text-white text-xs sm:text-sm font-semibold shadow-sm min-w-0 flex-1 sm:flex-none max-w-full"
              >
                <svg className="w-4 h-4 mr-1.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
                Download Template
              </button>

              {/* Import Button */}
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isImporting}
                className="flex-1 min-w-0 truncate inline-flex items-center px-3 py-1.5 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-semibold shadow-sm disabled:opacity-50"
              >
                <svg className="w-4 h-4 mr-1.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                </svg>
                {isImporting ? "Importing..." : "Import"}
              </button>

              {/* Export Button */}
              <button
                type="button"
                onClick={() => setShowExportModal(true)}
                className="flex-1 min-w-0 truncate inline-flex items-center px-3 py-1.5 rounded-md bg-orange-600 hover:bg-orange-700 text-white text-xs sm:text-sm font-semibold shadow-sm"
              >
                <svg className="w-4 h-4 mr-1.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
                Export
              </button>

              <button
                type="button"
                className="flex-1 min-w-0 truncate inline-flex items-center px-3 py-1.5 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-semibold shadow-sm"
                onClick={() => {
                  resetForm();
                  setShowForm(true);
                }}
              >
                + Supplier
              </button>

              <button
                type="button"
                onClick={handleBulkButtonClick}
                disabled={selectedIds.length === 0}
                className={`flex-1 min-w-0 truncate inline-flex items-center px-3 py-1.5 rounded-md border text-xs sm:text-sm font-semibold transition-colors
                  ${selectedIds.length === 0
                    ? "bg-gray-100 text-gray-400 border-gray-200 cursor-not-allowed"
                    : "bg-red-50 text-red-600 border-red-200 hover:bg-red-100 cursor-pointer"
                  }
                `}
              >
                {bulkButtonLabel}
              </button>
            </div>
          </div>

          <div className="max-w-full mx-auto bg-white rounded-lg shadow border border-gray-200">
            <div className="p-3 sm:p-4">
              {error && (
                <div className="mb-3 text-sm text-red-600 bg-red-50 p-2 rounded">
                  {error}
                </div>
              )}

              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200 text-xs sm:text-sm">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-3 py-3 text-center font-semibold text-gray-700 uppercase tracking-wider">
                        <input
                          ref={selectAllRef}
                          type="checkbox"
                          className="h-4 w-4 text-blue-600 border-gray-300 rounded cursor-pointer"
                          checked={allSelected}
                          onChange={(e) => handleToggleSelectAll(e.target.checked)}
                        />
                      </th>
                      <th className="px-3 py-3 text-left font-semibold text-gray-700 uppercase tracking-wider">Nama</th>
                      <th className="px-3 py-3 text-left font-semibold text-gray-700 uppercase tracking-wider">No. Telp</th>
                      <th className="px-3 py-3 text-left font-semibold text-gray-700 uppercase tracking-wider">Email</th>
                      <th className="px-3 py-3 text-left font-semibold text-gray-700 uppercase tracking-wider">Alamat</th>
                      <th className="px-3 py-3 text-center font-semibold text-gray-700 uppercase tracking-wider">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {loading && (
                      <tr>
                        <td
                          colSpan={6}
                          className="px-3 py-4 text-center text-gray-500 text-sm"
                        >
                          Memuat data supplier...
                        </td>
                      </tr>
                    )}
                    {!loading &&
                      suppliers.map((supplier) => (
                        <tr key={supplier.id} className="hover:bg-gray-50">
                          <td className="px-3 py-2 align-top text-center">
                            <input
                              type="checkbox"
                              className="h-4 w-4 text-blue-600 border-gray-300 rounded cursor-pointer"
                              checked={selectedIds.includes(supplier.id)}
                              onChange={(e) => handleToggleSelect(supplier.id, e.target.checked)}
                            />
                          </td>
                          <td className="px-3 py-2 align-top text-black">
                            {supplier.name}
                          </td>
                          <td className="px-3 py-2 align-top text-black whitespace-nowrap">
                            {formatPhoneForDisplay(supplier.phone) || "-"}
                          </td>
                          <td className="px-3 py-2 align-top text-black">
                            {supplier.email || "-"}
                          </td>
                          <td className="px-3 py-2 align-top text-black">
                            {supplier.address || "-"}
                          </td>
                          <td className="px-3 py-2 align-top text-center whitespace-nowrap">
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                className="inline-flex items-center px-2.5 py-1 text-xs font-semibold rounded  text-blue-600 hover:bg-blue-50 mr-2"
                                onClick={() => handleEdit(supplier)}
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
                                className="inline-flex items-center px-2.5 py-1 text-xs font-semibold rounded text-red-600 hover:bg-red-50"
                                onClick={() => handleRowDeleteClick(supplier.id)}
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
                          </td>
                        </tr>
                      ))}
                    {!loading && suppliers.length === 0 && (
                      <tr>
                        <td
                          colSpan={6}
                          className="px-3 py-6 text-center text-gray-500 text-sm"
                        >
                          Belum ada data supplier.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </>
      )}

      {activeTab === "items" && (
        <div className="max-w-full mx-auto bg-white rounded-lg shadow border border-gray-200 p-3 sm:p-4">
          <div className="flex flex-col sm:flex-row gap-3 mb-4 items-center justify-between">
            <div className="flex-1 flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={itemsSearch}
                onChange={(e) => setItemsSearch(e.target.value)}
                placeholder="Cari item..."
                className="w-full sm:w-64 px-3 py-2 border border-gray-300 rounded-md text-xs sm:text-sm text-gray-800 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
              <Listbox value={itemsSupplierFilter} onChange={setItemsSupplierFilter}>
                <div className="relative w-64">
                  <ListboxButton
                    className="
                      relative w-full cursor-pointer
                      rounded-lg border border-gray-300 bg-white
                      py-2.5 pl-4 pr-10 text-left text-sm
                      shadow-sm
                      focus:outline-none focus:ring-2 focus:ring-blue-500/20
                    "
                  >
                    <span className="block truncate">
                      {itemsSupplierFilter
                        ? suppliers.find(s => s.id === itemsSupplierFilter)?.name
                        : "Semua Supplier"}
                    </span>
                    <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center">
                      <svg
                        className="h-4 w-4 text-gray-400"
                        viewBox="0 0 20 20"
                        fill="currentColor"
                      >
                        <path
                          fillRule="evenodd"
                          d="M5.23 7.21a.75.75 0 011.06.02L10 10.94l3.71-3.71a.75.75 0 111.06 1.06l-4.24 4.24a.75.75 0 01-1.06 0L5.21 8.29a.75.75 0 01.02-1.08z"
                          clipRule="evenodd"
                        />
                      </svg>
                    </span>
                  </ListboxButton>

                  <ListboxOptions
                    className="
                      absolute z-10 mt-1 max-h-60 w-full overflow-auto
                      rounded-lg bg-white py-1
                      shadow-lg ring-1 ring-black/5
                      text-sm
                    "
                  >
                    <ListboxOption value="">
                      {({ active }) => (
                        <div className={`px-4 py-2 ${active && "bg-gray-100"}`}>
                          Semua Supplier
                        </div>
                      )}
                    </ListboxOption>

                    {suppliers.map((s) => (
                      <ListboxOption key={s.id} value={s.id}>
                        {({ selected, active }) => (
                          <div
                            className={`flex items-center px-4 py-2 cursor-pointer
                              ${active ? "bg-blue-50" : ""}
                            `}
                          >
                            <span className="flex-1 truncate">{s.name}</span>
                            {selected && <svg
                              className="h-4 w-4 text-blue-600"
                              viewBox="0 0 20 20"
                              fill="currentColor"
                            >
                              <path
                                fillRule="evenodd"
                                d="M16.7 5.3a1 1 0 010 1.4l-7.5 7.5a1 1 0 01-1.4 0l-3.5-3.5a1 1 0 011.4-1.4l2.8 2.8 6.8-6.8a1 1 0 011.4 0z"
                                clipRule="evenodd"
                              />
                            </svg>
                            }
                          </div>
                        )}
                      </ListboxOption>
                    ))}
                  </ListboxOptions>
                </div>
              </Listbox>
            </div>
            <div className="flex items-center gap-2">
              {itemsSupplierWarning && (
                <span
                  className="text-[11px] sm:text-xs text-red-600 font-medium whitespace-nowrap inline-block"
                  style={
                    itemsSupplierShake
                      ? { animation: "shake 0.3s ease-in-out" }
                      : undefined
                  }
                >
                  {itemsSupplierWarning}
                </span>
              )}
              <button
                type="button"
                className="px-3 py-2 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-semibold shadow-sm"
                onClick={() => {
                  if (!itemsSupplierFilter) {
                    setItemsSupplierWarning("Pilih supplier terlebih dahulu");
                    setItemsSupplierShake(false);
                    requestAnimationFrame(() => {
                      setItemsSupplierShake(true);
                    });
                    return;
                  }
                  setItemsSupplierWarning(null);
                  setItemsSupplierShake(false);
                  setShowAddItemsPanel(true);
                }}
              >
                + Item
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200 text-xs sm:text-sm">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-3 py-2 text-left font-semibold text-gray-600 whitespace-nowrap">Item</th>
                  <th className="px-3 py-2 text-left font-semibold text-gray-600 whitespace-nowrap">Kategori</th>
                  <th className="px-3 py-2 text-center font-semibold text-gray-600 whitespace-nowrap">Satuan</th>
                  <th className="px-3 py-2 text-right font-semibold text-gray-600 whitespace-nowrap">Harga Beli</th>
                  <th className="px-3 py-2 text-center font-semibold text-gray-600 whitespace-nowrap">Status</th>
                  <th className="px-3 py-2 text-center font-semibold text-gray-600 whitespace-nowrap">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {itemsLoading && (
                  <tr>
                    <td colSpan={6} className="px-3 py-4 text-center text-gray-500 text-sm">
                      Memuat item supplier...
                    </td>
                  </tr>
                )}
                {!itemsLoading && itemsError && (
                  <tr>
                    <td colSpan={6} className="px-3 py-4 text-center text-red-600 text-sm">
                      {itemsError}
                    </td>
                  </tr>
                )}
                {!itemsLoading && !itemsError &&
                  supplierItems
                    .filter((row) => availableItems.some((it) => it.id === row.itemId))
                    .filter((row) => !itemsSupplierFilter || row.supplierId === itemsSupplierFilter)
                    .filter((row) =>
                      !itemsSearch
                        ? true
                        : row.itemName.toLowerCase().includes(itemsSearch.toLowerCase())
                    )
                    .map((row) => (
                      <tr key={row.id}>
                        <td className="px-3 py-2 text-gray-800 whitespace-nowrap">{row.itemName}</td>
                        <td className="px-3 py-2 text-gray-700 whitespace-nowrap">{row.categoryName || "-"}</td>
                        <td className="px-3 py-2 text-center text-gray-700 whitespace-nowrap">{row.unit}</td>
                        <td className="px-3 py-2 text-right text-gray-800 whitespace-nowrap">
                          Rp {row.purchasePrice.toLocaleString("id-ID")}
                        </td>
                        <td className="px-3 py-2 text-center whitespace-nowrap">
                          <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold ${row.status === "aktif"
                              ? "bg-green-100 text-green-700"
                              : "bg-gray-200 text-gray-700"
                            }`}>
                            {row.status === "aktif" ? "Aktif" : "Nonaktif"}
                          </span>
                        </td>
                        <td className="px-3 py-2 text-center whitespace-nowrap">
                          <button
                            type="button"
                            className="px-2 py-1 rounded-md border border-emerald-500 text-emerald-700 bg-emerald-50 hover:bg-emerald-100 text-[10px] sm:text-xs font-semibold mr-2"
                            onClick={() => {
                              setPriceEditRow(row);
                              setPriceEditValue(String(row.purchasePrice || ""));
                            }}
                          >
                            Ubah Harga
                          </button>
                          <button
                            type="button"
                            className="px-2 py-1 rounded-md border border-blue-500 text-blue-600 bg-blue-50 hover:bg-blue-100 text-[10px] sm:text-xs font-semibold"
                            onClick={() => setStatusConfirmRow(row)}
                          >
                            {row.status === "aktif" ? "Nonaktifkan" : "Aktifkan"}
                          </button>
                        </td>
                      </tr>
                    ))}
                {!itemsLoading && !itemsError && supplierItems.length === 0 && itemsSupplierFilter && (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-3 py-6 text-center text-gray-500 text-sm"
                    >
                      Belum ada item untuk supplier ini.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {showAddItemsPanel && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
              <div className="bg-white rounded-lg shadow-lg w-full max-w-xl mx-4 flex flex-col max-h-[60vh]">
                <div className="px-4 py-3 border-b border-gray-200 flex items-center justify-between">
                  <h2 className="text-sm sm:text-base font-semibold text-gray-800">
                    Tambah Item ke Supplier
                  </h2>
                  <button
                    type="button"
                    className="text-gray-500 hover:text-gray-700 text-lg leading-none"
                    onClick={() => setShowAddItemsPanel(false)}
                  >
                    ×
                  </button>
                </div>

                <div className="px-4 py-3 flex-1 overflow-hidden flex flex-col">
                  <div className="mb-2 text-xs text-gray-500">
                    Pilih item untuk supplier yang dipilih.
                  </div>

                  {/* Search + pilih semua */}
                  <div className="mb-2">
                    <div className="flex items-center gap-2 bg-white border border-gray-300 rounded-md px-2 py-1.5">
                      <input
                        type="checkbox"
                        className="h-4 w-4 text-blue-600 border-gray-300 rounded"
                        onChange={(e) => {
                          const checked = e.target.checked;
                          setSelectedItemMap((prev) => {
                            const next = { ...prev };
                            const filtered = availableItems.filter((it) => {
                              if (!availableSearch.trim()) return true;
                              const q = availableSearch.toLowerCase();
                              return (
                                it.name.toLowerCase().includes(q) ||
                                (it.sku ? it.sku.toLowerCase().includes(q) : false)
                              );
                            });
                            for (const it of filtered) {
                              next[it.id] = { checked };
                            }
                            return next;
                          });
                        }}
                      />
                      <input
                        type="text"
                        className="flex-1 border-0 outline-none focus:outline-none focus:ring-0 text-[11px] sm:text-xs text-gray-800 placeholder-gray-400"
                        placeholder="Cari nama barang atau SKU..."
                        value={availableSearch}
                        onChange={(e) => setAvailableSearch(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="flex-1 overflow-auto border border-gray-200 rounded-lg bg-white">
                    {availableItemsLoading && (
                      <div className="px-3 py-3 text-center text-gray-500 text-xs">
                        Memuat daftar item...
                      </div>
                    )}
                    {!availableItemsLoading && availableItemsError && (
                      <div className="px-3 py-3 text-center text-red-600 text-xs">
                        {availableItemsError}
                      </div>
                    )}
                    {!availableItemsLoading && !availableItemsError && (
                      <ul className="divide-y divide-gray-100">
                        {availableItems
                          .filter((item) => {
                            if (!availableSearch.trim()) return true;
                            const q = availableSearch.toLowerCase();
                            return (
                              item.name.toLowerCase().includes(q) ||
                              (item.sku ? item.sku.toLowerCase().includes(q) : false)
                            );
                          })
                          .map((item) => {
                            const state = selectedItemMap[item.id] || { checked: false };

                            return (
                              <li key={item.id} className="px-3 py-2 flex items-start gap-2">
                                <input
                                  type="checkbox"
                                  className="mt-1 h-4 w-4 text-blue-600 border-gray-300 rounded"
                                  checked={state.checked}
                                  onChange={(e) => {
                                    const checked = e.target.checked;
                                    setSelectedItemMap((prev) => ({
                                      ...prev,
                                      [item.id]: {
                                        checked,
                                      },
                                    }));
                                  }}
                                />
                                <div className="flex-1 min-w-0">
                                  <div className="text-[11px] sm:text-xs font-medium text-gray-800 truncate">
                                    {item.name}
                                  </div>
                                  <div className="text-[10px] text-gray-500 truncate">
                                    SKU: {item.sku || "-"}
                                  </div>
                                </div>
                              </li>
                            );
                          })}
                        {availableItems.length === 0 && (
                          <li className="px-3 py-3 text-center text-gray-500 text-xs">
                            Belum ada data item.
                          </li>
                        )}
                      </ul>
                    )}
                  </div>
                </div>

                <div className="px-4 py-3 border-t border-gray-200 flex items-center justify-between">
                  <button
                    type="button"
                    className="px-3 py-1.5 rounded-md border border-gray-300 text-xs sm:text-sm font-semibold text-gray-700 hover:bg-gray-50"
                    onClick={() => setShowAddItemsPanel(false)}
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    className="px-3 py-1.5 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-semibold"
                    onClick={() => {
                      setShowSaveItemsConfirm(true);
                    }}
                  >
                    Simpan
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
      {showSaveItemsConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="bg-white rounded-lg shadow-lg w-full max-w-sm mx-4 p-5">
            <h2 className="text-base sm:text-lg font-semibold text-gray-900 mb-3 text-center">
              Yakin simpan item untuk supplier ini?
            </h2>
            <div className="flex justify-between gap-3 mt-2">
              <button
                type="button"
                className="px-3 py-1.5 rounded-md border border-gray-300 text-xs sm:text-sm font-semibold text-gray-700 hover:bg-gray-50"
                onClick={() => setShowSaveItemsConfirm(false)}
              >
                Batal
              </button>
              <button
                type="button"
                className="px-3 py-1.5 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-semibold"
                onClick={handlePersistSelectedItems}
              >
                Simpan
              </button>
            </div>
          </div>
        </div>
      )}
      {statusConfirmRow && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="bg-white rounded-lg shadow-lg w-full max-w-sm mx-4 p-5">
            <h2 className="text-base sm:text-lg font-semibold text-gray-900 mb-3 text-center">
              {statusConfirmRow.status === "aktif"
                ? "Tindakan ini akan mengubah status menjadi nonaktif."
                : "Tindakan ini akan mengubah status menjadi aktif."}
            </h2>
            <div className="flex justify-between gap-3 mt-2">
              <button
                type="button"
                className="px-3 py-1.5 rounded-md border border-gray-300 text-xs sm:text-sm font-semibold text-gray-700 hover:bg-gray-50"
                onClick={() => setStatusConfirmRow(null)}
              >
                Batal
              </button>
              <button
                type="button"
                className="px-3 py-1.5 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-semibold"
                onClick={handleConfirmToggleStatus}
              >
                Ubah
              </button>
            </div>
          </div>
        </div>
      )}
      {showBulkConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="bg-white rounded-lg shadow-lg w-full max-w-sm mx-4 p-5">
            <h2 className="text-base sm:text-lg font-semibold text-gray-900 mb-3 text-center">
              {confirmIds.length === suppliers.length
                ? "Yakin ingin hapus semua data?"
                : confirmIds.length === 1
                  ? "Yakin ingin hapus data ini?"
                  : `Yakin ingin hapus data terpilih (${confirmIds.length})?`}
            </h2>
            <div className="flex justify-between gap-3 mt-2">
              <button
                type="button"
                className="px-3 py-1.5 rounded-md border border-gray-300 text-xs sm:text-sm font-semibold text-gray-700 hover:bg-gray-50"
                onClick={() => {
                  setShowBulkConfirm(false);
                  setConfirmIds([]);
                }}
              >
                Batal
              </button>
              <button
                type="button"
                className="px-3 py-1.5 rounded-md bg-red-600 hover:bg-red-700 text-white text-xs sm:text-sm font-semibold"
                onClick={async () => {
                  if (confirmIds.length === 0) return;
                  await deleteSuppliersByIds(confirmIds);
                  if (confirmIds.length === selectedIds.length) {
                    setSelectedIds([]);
                  }
                  setConfirmIds([]);
                  setShowBulkConfirm(false);
                }}
              >
                Hapus
              </button>
            </div>
          </div>
        </div>
      )}

      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="bg-white rounded-lg shadow-lg w-full max-w-md mx-4">
            <div className="px-4 py-3 flex items-center justify-between">
              <h2 className="text-sm sm:text-base font-semibold text-gray-800">
                {editingSupplier ? "Edit Supplier" : "Tambah Supplier"}
              </h2>
              <button
                type="button"
                className="text-gray-500 hover:text-gray-700 text-xl leading-none"
                onClick={() => {
                  if (!formSubmitting) {
                    setShowForm(false);
                  }
                }}
              >
                ×
              </button>
            </div>
            <div className="px-4 py-3 space-y-3">
              {formError && (
                <div className="text-xs sm:text-sm text-red-600">
                  {formError}
                </div>
              )}
              <div className="space-y-1">
                <label className="text-xs sm:text-sm font-medium text-gray-700">
                  Nama Supplier
                </label>
                <input
                  type="text"
                  className="w-full border border-gray-300 rounded-md text-black px-2 py-1.5 text-xs sm:text-sm focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  disabled={formSubmitting}
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs sm:text-sm font-medium text-gray-700">
                  No. Telepon
                </label>
                <div className="flex">
                  <select
                    className="border border-gray-300 rounded-l-md text-black bg-gray-100 text-sm px-3 focus:outline-none"
                    value={country.code}
                    onChange={(e) => {
                      const found = COUNTRY_PHONES.find((c) => c.code === e.target.value);
                      setCountry(found ?? COUNTRY_PHONES[0]);
                    }}
                    disabled={formSubmitting}
                  >
                    {COUNTRY_PHONES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.label} ({c.dialCode})
                      </option>
                    ))}
                  </select>
                  <input
                    type="tel"
                    inputMode="numeric"
                    className="w-full border border-gray-300 text-black rounded-r-md pl-3 py-1.5 text-sm focus:ring-2 transition-all outline-none focus:ring-blue-500/20 focus:border-blue-500"
                    value={phone}
                    onChange={handlePhoneChange}
                    placeholder="8123456789"
                    disabled={formSubmitting}
                  />
                </div>
              </div>
              <div className="space-y-1">
                <label className="text-xs sm:text-sm font-medium text-gray-700">
                  Email
                </label>
                <div className="flex">
                  <input
                    type="text"
                    className="w-full border border-gray-300 text-black rounded-l-md px-3 py-1.5 text-sm focus:ring-2 transition-all outline-none focus:ring-blue-500/20 focus:border-blue-500"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="nama"
                    disabled={formSubmitting}
                  />
                </div>
              </div>
              <div className="space-y-1">
                <label className="text-xs sm:text-sm font-medium text-gray-700">
                  Alamat
                </label>
                <textarea
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl text-black px-4 py-2.5 text-sm transition-all focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none min-h-[100px] resize-none"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  disabled={formSubmitting}
                />
              </div>
            </div>
            <div className="px-4 py-3 flex justify-end gap-2">
              <button
                type="button"
                className="px-3 py-1.5 rounded-md border border-gray-300 text-xs sm:text-sm font-semibold text-gray-700 hover:bg-gray-50"
                onClick={() => {
                  if (!formSubmitting) {
                    setShowForm(false);
                  }
                }}
                disabled={formSubmitting}
              >
                Batal
              </button>
              <button
                type="button"
                className="px-3 py-1.5 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-semibold disabled:opacity-60 disabled:cursor-not-allowed"
                onClick={handleSubmitForm}
                disabled={formSubmitting}
              >
                {formSubmitting ? (
                  <span className="flex items-center gap-2">
                    <svg className="animate-spin h-4 w-4 text-white" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                    </svg>
                    Proses...
                  </span>
                ) : (
                  editingSupplier ? "Update Supplier" : "Simpan Supplier"
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Export */}
      {showExportModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-md mx-4">
            <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
              <h3 className="text-lg font-semibold text-gray-900">
                Export Data Supplier
              </h3>
              <button
                onClick={() => setShowExportModal(false)}
                className="text-gray-500 hover:text-gray-700"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <div className="p-6">
              <p className="text-sm text-gray-600 mb-4">
                Pilih format file untuk export data supplier:
              </p>

              <div className="space-y-3">
                <button
                  onClick={handleExportExcel}
                  className="w-full flex items-center justify-between gap-3 p-4 border-2 border-green-200 rounded-lg hover:bg-green-50 hover:border-green-400 transition-all group"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-green-100 rounded-lg flex items-center justify-center group-hover:bg-green-200 transition-colors">
                      <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                      </svg>
                    </div>
                    <div className="text-left">
                      <div className="font-semibold text-gray-900">Export ke Excel</div>
                      <div className="text-xs text-gray-600">Format .xlsx dengan styling</div>
                    </div>
                  </div>
                  <svg className="w-5 h-5 text-gray-400 group-hover:text-green-600 transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                  </svg>
                </button>

                <button
                  onClick={handleExportPDF}
                  className="w-full flex items-center justify-between gap-3 p-4 border-2 border-red-200 rounded-lg hover:bg-red-50 hover:border-red-400 transition-all group"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-red-100 rounded-lg flex items-center justify-center group-hover:bg-red-200 transition-colors">
                      <svg className="w-6 h-6 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                      </svg>
                    </div>
                    <div className="text-left">
                      <div className="font-semibold text-gray-900">Export ke PDF</div>
                      <div className="text-xs text-gray-600">Format .pdf siap cetak</div>
                    </div>
                  </div>
                  <svg className="w-5 h-5 text-gray-400 group-hover:text-red-600 transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                  </svg>
                </button>
              </div>

              <div className="flex justify-end mt-6">
                <button
                  onClick={() => setShowExportModal(false)}
                  className="px-6 py-2 text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
                >
                  Batal
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}