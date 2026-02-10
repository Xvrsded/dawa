"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import XLSX from "xlsx-js-style";

// Helper function to format quantity without .0
const formatQuantityForInput = (qty: number | null | undefined | string): string => {
  if (qty === null || qty === undefined || qty === '') return "";

  // Convert to number if it's a string
  const numQty = typeof qty === 'string' ? parseFloat(qty) : qty;

  if (isNaN(numQty)) return String(qty);

  return numQty % 1 === 0 ? String(numQty) : String(numQty);
};

// Helper function to format Rupiah
const formatRupiah = (amount: number | null | undefined | string) => {
  if (amount === null || amount === undefined || amount === '') return 'Rp. 0';

  // Convert to number if it's a string
  const numAmount = typeof amount === 'string' ? parseFloat(amount) : amount;

  if (isNaN(numAmount)) return 'Rp. 0';

  // Round to nearest integer to avoid decimals
  const roundedAmount = Math.round(numAmount);

  // Format dengan titik sebagai pemisah ribuan, tanpa koma
  return `Rp. ${roundedAmount.toLocaleString('id-ID', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
};

// Format currency function
const formatCurrency = (value: number | null | undefined): string => {
  if (value === null || value === undefined) return 'Rp 0';
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(value);
};

// Helper function to convert quantity between units
const convertQuantity = (qty: number | null | undefined, fromUnit: string | null | undefined, toUnit: string | null | undefined): number | null => {
  if (qty === null || qty === undefined || !fromUnit || !toUnit) return null;

  const from = fromUnit.toLowerCase().trim();
  const to = toUnit.toLowerCase().trim();

  // If same unit, no conversion needed
  if (from === to) return qty;

  // Skip conversion for 'pcs' - treat as individual units
  if (from === 'pcs' || to === 'pcs') return qty;

  // Define conversion factors (base unit: gram) - using lowercase codes from database
  const conversionFactors: { [key: string]: number } = {
    'mg': 0.001,    // 1 mg = 0.001 gram
    'gr': 1,        // 1 gr = 1 gram
    'g': 1,         // 1 g = 1 gram
    'kg': 1000,     // 1 kg = 1000 gram
    'ton': 1000000, // 1 ton = 1,000,000 gram
    'ml': 1,        // 1 ml = 1 gram (assuming water density)
    'l': 1000,      // 1 l = 1000 gram (assuming water density)
    'lt': 1000,     // 1 lt = 1000 gram (assuming water density)
    'pcs': 1,       // 1 pcs = 1 gram (default for packaging)
    'pc': 1,        // 1 pc = 1 gram (default for packaging)
    'pack': 1,      // 1 pack = 1 gram (default for packaging)
    'box': 1,       // 1 box = 1 gram (default for packaging)
  };

  const fromFactor = conversionFactors[from];
  const toFactor = conversionFactors[to];

  if (!fromFactor || !toFactor) return qty; // Return original if conversion not supported

  // Convert to base unit (gram) then to target unit
  const baseQty = qty * fromFactor;
  const convertedQty = baseQty / toFactor;

  // Handle edge case where conversion might result in invalid number
  if (isNaN(convertedQty) || !isFinite(convertedQty)) return qty;

  return convertedQty;
};

// Helper function to format quantity with unit conversion
const formatQtyWithUnitConversion = (qty: number | null | undefined | string, unitBasicName: string | null | undefined, unitConvert: string | null | undefined) => {
  if (qty === null || qty === undefined || qty === '') return '-';

  // Convert to number if it's a string
  const numQty = typeof qty === 'string' ? parseFloat(qty) : qty;

  if (isNaN(numQty)) return '-';

  if (!unitConvert || unitConvert === 'null') {
    // No conversion unit, just show basic unit
    const unit = unitBasicName || '';
    const formattedQty = numQty % 1 === 0 ? String(numQty) : numQty.toFixed(2);
    return `${formattedQty} ${unit}`;
  }

  // Convert quantity using unit names (for display)
  const convertedQty = convertQuantity(numQty, unitBasicName, unitConvert);
  if (convertedQty === null || convertedQty === undefined) return `${numQty} ${unitBasicName || ''}`;

  // Format without .0 if it's an integer
  const formattedQty = convertedQty % 1 === 0 ? String(convertedQty) : convertedQty.toFixed(2);

  return `${formattedQty}`;
};

// Price conversion helper function  
const formatPriceWithUnitConversion = (price: number | null | undefined | string, qty: number | null | undefined | string, unitBasicName: string | null | undefined, unitConvert: string | null | undefined) => {
  if (price === null || price === undefined || price === '' || qty === null || qty === undefined || qty === '') return 'Rp. 0';

  // Convert to numbers if they are strings
  const numPrice = typeof price === 'string' ? parseFloat(price) : price;
  const numQty = typeof qty === 'string' ? parseFloat(qty) : qty;

  if (isNaN(numPrice) || isNaN(numQty)) return 'Rp. 0';

  // If no conversion unit, just return basic price
  if (!unitConvert || unitConvert === 'null') {
    return formatRupiah(numPrice);
  }

  // Check if unit_convert is a UUID (from backend) - if so, don't convert, just display as is
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(unitConvert);

  if (isUuid) {
    // Unit convert is UUID, price is already calculated in DB, just display it
    return formatRupiah(numPrice);
  }

  // For other cases with actual unit names, we can still do conversion if needed
  const basicUnit = unitBasicName?.toLowerCase();
  const convertUnit = unitConvert?.toLowerCase();

  if (basicUnit === 'gr' && convertUnit === 'kg') {
    // For gr to kg, the price should already be multiplied by 1000 in DB
    // So we just display it as is
    return formatRupiah(numPrice);
  }

  // For other conversions, calculate price per converted unit
  const convertedQty = convertQuantity(numQty, unitBasicName, unitConvert);

  if (convertedQty === null || convertedQty === 0) {
    return formatRupiah(numPrice);
  }

  // Calculate price per converted unit
  const pricePerConvertedUnit = numPrice / convertedQty;
  return formatRupiah(pricePerConvertedUnit);
};

// Parse currency function
const parseCurrency = (value: string): number => {
  // Remove "Rp. ", all dots, and convert to number
  const cleanValue = value.replace(/Rp\.\s*/g, '').replace(/\./g, '');
  return cleanValue ? parseInt(cleanValue, 10) : 0;
};

// Format input value as Rupiah while typing
const formatInputRupiah = (value: string): string => {
  // Remove non-numeric characters
  const cleanValue = value.replace(/[^0-9]/g, '');
  if (!cleanValue) return '';

  // Format with dots as thousand separators
  const number = parseInt(cleanValue, 10);
  return number.toLocaleString('id-ID');
};

type Recipe = {
  id: string;
  menu_id: string | null;
  name: string | null;
  total_cost: number | null;
  selling_price: number | null;
  head_cost: number | null;
  modal_plus_head: number | null;
  hpp_percent: number | null;
  menu_category_id: string | null;
  created_at: string;
  updated_at: string;
  archived?: boolean | null;
  menu_name?: string | null;
  category_name?: string | null;
};

type RecipeItem = {
  id: string;
  recipe_id: string;
  item_id: string;
  item_name?: string | null;
  unit_basic_id: string | null;
  unit_basic_name?: string | null;
  unit_basic_code?: string | null;
  item_type: 'RAW_MATERIAL' | 'PACKAGING';
  is_optional: boolean;
  parent_item_id?: string | null;
  qty_basic: number | null;
  cost_basic_per_qty: number | null;
  unit_convert: string | null;
  unit_convert_name?: string | null;
  unit_convert_code?: string | null;
  qty_convert: number | null;
  cost_per_qty_convert: number | null;
  note?: string | null;
  created_at?: string;
  updated_at?: string;
  archived?: boolean | null;
};

type Bahan = {
  id: string;
  nama_bahan: string;
  unit_id: string | null;
  stn: string | null;
  sku?: string | null;
  item_category_id?: string | null;
};

type Unit = { id: string; name: string; code: string };

type MenuCategory = { id: string; name: string };

type MenuOption = {
  id: string;
  name: string;
  selling_price?: number | null;
  modal_plus_head?: number | null;
  category_id?: string | null;
  category_name?: string | null;
  unit_id?: string | null;
  description?: string | null;
  image?: string | null;
};

export default function RecipePage() {
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<Recipe | null>(null);
  const [items, setItems] = useState<RecipeItem[]>([]);
  const [itemsLoading, setItemsLoading] = useState(false);
  const [detailOpen, setDetailOpen] = useState(false);

  const [bahanList, setBahanList] = useState<Bahan[]>([]);
  const [unitList, setUnitList] = useState<Unit[]>([]);

  const [menuList, setMenuList] = useState<MenuOption[]>([]);
  const [newMenuId, setNewMenuId] = useState("");

  const [newSellingPrice, setNewSellingPrice] = useState("");
  const [newHppPercent, setNewHppPercent] = useState("");
  const [newCategoryId, setNewCategoryId] = useState("");
  const [newRecipeName, setNewRecipeName] = useState("");
  const [newModalPlusHead, setNewModalPlusHead] = useState("");
  const [newTotalCost, setNewTotalCost] = useState("");
  const [newHeadCost, setNewHeadCost] = useState("");

  // Auto-generate head cost (10% of total cost) when total cost changes
  useEffect(() => {
    if (newTotalCost && newTotalCost !== '') {
      const totalCostNum = Number(newTotalCost);
      if (!isNaN(totalCostNum) && totalCostNum > 0) {
        const headCostValue = totalCostNum * 0.1; // 10% of total cost
        setNewHeadCost(headCostValue.toString());
      }
    }
  }, [newTotalCost]);

  // Auto-generate modal + head = total_cost + head_cost when either changes
  useEffect(() => {
    if (newTotalCost && newHeadCost) {
      const totalCostNum = Number(newTotalCost);
      const headCostNum = Number(newHeadCost);
      if (!isNaN(totalCostNum) && !isNaN(headCostNum)) {
        const modalPlusHeadValue = totalCostNum + headCostNum;
        setNewModalPlusHead(modalPlusHeadValue.toString());
      }
    }
  }, [newTotalCost, newHeadCost]);

  // State for file import
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isImporting, setIsImporting] = useState(false);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsImporting(true);
    setSubmitStatus('loading');
    setSubmitMessage('Mengimport data...');

    try {
      const arrayBuffer = await file.arrayBuffer();
      const workbook = XLSX.read(arrayBuffer);
      const sheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[sheetName];
      // Start reading from row 3 (index 2) because row 1 is Title and row 2 is Instruction
      const jsonData = XLSX.utils.sheet_to_json(worksheet, { range: 2 }) as any[];

      if (jsonData.length === 0) {
        showFeedback('error', 'File Excel kosong atau format salah');
        setIsImporting(false);
        if (fileInputRef.current) fileInputRef.current.value = "";
        return;
      }

      let successCount = 0;
      let failCount = 0;

      for (const row of jsonData) {
        // Expected columns: "Nama Produk", "Harga Jual", "Total Harga", "Harga Head" (optional), "Kategori" (optional)
        // Normalize keys to support case insensitive matching
        const normalizedRow: any = {};
        Object.keys(row).forEach(key => {
          normalizedRow[key.trim().toLowerCase()] = row[key];
        });

        const productName = normalizedRow['nama produk'] || normalizedRow['product name'] || normalizedRow['nama_produk'] || normalizedRow['produk'];
        if (!productName) {
          console.warn('Row skipped: Name not found in row', normalizedRow);
          failCount++;
          continue;
        }

        // Find menu/product by name
        let product = menuList.find(m => m.name.toLowerCase() === String(productName).toLowerCase().trim());

        if (!product) {
          console.warn(`Product not found in system: '${productName}'`);
          console.log(`Available products (first 5):`, menuList.slice(0, 5).map(m => m.name));
          failCount++;
          continue;
        }

        // Check if recipe already exists
        const existingRecipe = recipes.find(r => r.menu_id === product.id);
        const isUpdate = !!existingRecipe;
        if (isUpdate) {
          console.log(`Recipe exists for ${productName}, updating...`);
        }

        const sellingPrice = normalizedRow['harga jual'] || normalizedRow['selling price'] || normalizedRow['selling_price'];
        const totalCost = normalizedRow['total harga'] || normalizedRow['total price'] || normalizedRow['total cost'] || normalizedRow['total_cost'] || normalizedRow['total harga (modal)'] || normalizedRow['modal + head'] || normalizedRow['modal_plus_head'];

        if (!sellingPrice || !totalCost) {
          console.warn(`Missing price/cost for: ${productName}`);
          failCount++;
          continue;
        }

        // Parse numbers
        const numSellingPrice = typeof sellingPrice === 'number' ? sellingPrice : parseFloat(String(sellingPrice).replace(/[^0-9.]/g, ''));
        const numTotalCost = typeof totalCost === 'number' ? totalCost : parseFloat(String(totalCost).replace(/[^0-9.]/g, ''));

        // Calculate others
        let numHeadCost = 0;
        if (normalizedRow['harga head'] || normalizedRow['head cost']) {
          const val = normalizedRow['harga head'] || normalizedRow['head cost'];
          numHeadCost = typeof val === 'number' ? val : parseFloat(String(val).replace(/[^0-9.]/g, ''));
        } else {
          numHeadCost = numTotalCost * 0.1; // 10% default
        }

        const modalPlusHead = numTotalCost + numHeadCost;
        const hppPercent = (modalPlusHead / numSellingPrice) * 100;

        // Category logic
        let categoryId = product.category_id || null;
        // Should we update category if provided in Excel? User might want to.
        // For import, we use existing product category or the one in Excel if matched.
        // But the API for recipe doesn't update product category unless specified.
        // We'll stick to product's current category or null.

        const payload = {
          id: isUpdate ? existingRecipe?.id : undefined,
          menu_id: product.id,
          name: `Resep ${product.name}`,
          selling_price: numSellingPrice,
          modal_plus_head: modalPlusHead,
          hpp_percent: hppPercent,
          total_cost: numTotalCost,
          head_cost: numHeadCost,
          category_id: categoryId
        };

        try {
          const res = await fetch("/api/recipe", {
            method: isUpdate ? "PUT" : "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          });
          if (res.ok) {
            successCount++;
          } else {
            failCount++;
          }
        } catch (e: any) {
          console.error(`Error creating recipe for ${productName}:`, e);
          console.log(`Failed payload:`, payload);
          failCount++;
        }
      }

      console.log(`Import Summary: Success=${successCount}, Fail=${failCount}`);
      await fetchRecipes(); // Refresh list

      if (failCount > 0) {
        showFeedback('error', `Import selesai: ${successCount} berhasil, ${failCount} gagal. Cek Console untuk detail.`);
      } else {
        showFeedback('success', `Import selesai: ${successCount} berhasil.`);
      }

    } catch (error: any) {
      showFeedback('error', 'Gagal memproses file: ' + error.message);
    } finally {
      setIsImporting(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };


  // Auto-generate HPP % = (modal_head_cost / selling_price) * 100 when either changes
  useEffect(() => {
    if (newModalPlusHead && newSellingPrice) {
      const modalPlusHeadNum = Number(newModalPlusHead);
      const sellingPriceNum = Number(newSellingPrice);
      if (!isNaN(modalPlusHeadNum) && !isNaN(sellingPriceNum) && sellingPriceNum > 0) {
        const hppPercentValue = (modalPlusHeadNum / sellingPriceNum) * 100;
        setNewHppPercent(hppPercentValue.toFixed(2));
      }
    }
  }, [newModalPlusHead, newSellingPrice]);

  // Download Template function
  const handleDownloadTemplate = () => {
    // 1. Prepare Data
    const title = [["TEMPLATE IMPORT RESEP"]];
    const instruction = [["PENTING: Kolom 'Keterangan' diisi 'Baru' untuk menambah resep, atau 'Update' untuk memperbarui resep yang sudah ada."]];
    const headers = [["No", "Produk", "Nama Recipe", "Harga Jual", "Total Harga (Modal)", "Harga Head", "Keterangan"]];

    // Generate 10 empty rows
    const blankRows = Array.from({ length: 10 }, (_, index) => [
      index + 1, "", "", "", "", "", ""
    ]);

    // Combined Data (Array of Arrays)
    const data = [...title, ...instruction, ...headers, ...blankRows];

    // 2. Create Sheet
    const workbook = XLSX.utils.book_new();
    const worksheet = XLSX.utils.aoa_to_sheet(data);

    // 3. Define Styles
    const titleStyle = {
      font: { bold: true, sz: 14, color: { rgb: "FFFFFF" } },
      fill: { fgColor: { rgb: "4F81BD" } },
      alignment: { horizontal: "center", vertical: "center" }
    };

    const instructionStyle = {
      font: { italic: true, color: { rgb: "C00000" }, bold: true },
      fill: { fgColor: { rgb: "FFFFCC" } },
      alignment: { horizontal: "left", vertical: "center", wrapText: true },
      border: {
        top: { style: "thin", color: { rgb: "000000" } },
        bottom: { style: "thin", color: { rgb: "000000" } },
        left: { style: "thin", color: { rgb: "000000" } },
        right: { style: "thin", color: { rgb: "000000" } }
      }
    };

    const headerStyle = {
      font: { bold: true, color: { rgb: "FFFFFF" } },
      fill: { fgColor: { rgb: "2F75B5" } },
      alignment: { horizontal: "center", vertical: "center" },
      border: {
        top: { style: "thin", color: { rgb: "000000" } },
        bottom: { style: "thin", color: { rgb: "000000" } },
        left: { style: "thin", color: { rgb: "000000" } },
        right: { style: "thin", color: { rgb: "000000" } }
      }
    };

    const cellStyle = {
      border: {
        top: { style: "thin", color: { rgb: "000000" } },
        bottom: { style: "thin", color: { rgb: "000000" } },
        left: { style: "thin", color: { rgb: "000000" } },
        right: { style: "thin", color: { rgb: "000000" } }
      },
      alignment: { vertical: "center" }
    };

    const centerStyle = {
      ...cellStyle,
      alignment: { horizontal: "center", vertical: "center" }
    };

    // 4. Apply Styles
    const range = XLSX.utils.decode_range(worksheet['!ref'] as string);

    for (let R = range.s.r; R <= range.e.r; ++R) {
      for (let C = range.s.c; C <= range.e.c; ++C) {
        const cellAddress = XLSX.utils.encode_cell({ r: R, c: C });
        if (!worksheet[cellAddress]) continue;

        if (R === 0) {
          // Title Row
          worksheet[cellAddress].s = titleStyle;
        } else if (R === 1) {
          // Instruction Row
          worksheet[cellAddress].s = instructionStyle;
        } else if (R === 2) {
          // Header Row
          worksheet[cellAddress].s = headerStyle;
        } else {
          // Data Rows
          // Center "No" column (Column 0) and "Keterangan" (Column 6)
          if (C === 0 || C === 6) {
            worksheet[cellAddress].s = centerStyle;
          } else {
            worksheet[cellAddress].s = cellStyle;
          }
        }
      }
    }

    // 5. Merge Cells
    worksheet["!merges"] = [
      { s: { r: 0, c: 0 }, e: { r: 0, c: 6 } }, // Title
      { s: { r: 1, c: 0 }, e: { r: 1, c: 6 } }, // Instruction
    ];

    // 6. Column Widths
    worksheet['!cols'] = [
      { wch: 5 },  // No
      { wch: 30 }, // Produk
      { wch: 30 }, // Nama Recipe
      { wch: 15 }, // Harga Jual
      { wch: 20 }, // Total Harga
      { wch: 15 }, // Harga Head
      { wch: 25 }, // Keterangan
    ];

    // Row Heights
    worksheet['!rows'] = [
      { hpt: 30 }, // Title height
      { hpt: 40 }, // Instruction height (wrap text)
      { hpt: 25 }, // Header height
    ];

    XLSX.utils.book_append_sheet(workbook, worksheet, "Template Resep");

    // Save file
    const date = new Date().toISOString().split('T')[0];
    XLSX.writeFile(workbook, `Template_Resep_Smart_${date}.xlsx`);
    showFeedback('success', 'Template berhasil didownload!');
  };

  // Export function
  const handleExportExcel = () => {
    // Determine data to export (filtered or all)
    const dataToExport = filteredRecipes.length > 0 ? filteredRecipes : recipes;

    if (dataToExport.length === 0) {
      showFeedback('error', 'Tidak ada data untuk diexport');
      return;
    }

    // 1. Prepare Data
    const title = [["DAFTAR IMPORT RESEP"]];
    const instruction = [["PENTING: Kolom 'Keterangan' diisi 'Baru' untuk menambah resep, atau 'Update' untuk memperbarui resep yang sudah ada."]];
    const headers = [["No", "Produk", "Nama Recipe", "Harga Jual", "Total Harga (Modal)", "Harga Head", "Keterangan"]];

    // Format real data
    const dataRows = dataToExport.map((r, index) => [
      index + 1,
      r.menu_name || r.name,
      r.name,
      r.selling_price,
      r.total_cost,
      r.head_cost,
      "Update"
    ]);

    // Combined Data
    const data = [...title, ...instruction, ...headers, ...dataRows];

    // 2. Create Sheet
    const workbook = XLSX.utils.book_new();
    const worksheet = XLSX.utils.aoa_to_sheet(data);

    // 3. Define Styles (Reused from template)
    const titleStyle = {
      font: { bold: true, sz: 14, color: { rgb: "FFFFFF" } },
      fill: { fgColor: { rgb: "4F81BD" } },
      alignment: { horizontal: "center", vertical: "center" }
    };

    const instructionStyle = {
      font: { italic: true, color: { rgb: "C00000" }, bold: true },
      fill: { fgColor: { rgb: "FFFFCC" } },
      alignment: { horizontal: "left", vertical: "center", wrapText: true },
      border: {
        top: { style: "thin", color: { rgb: "000000" } },
        bottom: { style: "thin", color: { rgb: "000000" } },
        left: { style: "thin", color: { rgb: "000000" } },
        right: { style: "thin", color: { rgb: "000000" } }
      }
    };

    const headerStyle = {
      font: { bold: true, color: { rgb: "FFFFFF" } },
      fill: { fgColor: { rgb: "2F75B5" } },
      alignment: { horizontal: "center", vertical: "center" },
      border: {
        top: { style: "thin", color: { rgb: "000000" } },
        bottom: { style: "thin", color: { rgb: "000000" } },
        left: { style: "thin", color: { rgb: "000000" } },
        right: { style: "thin", color: { rgb: "000000" } }
      }
    };

    const cellStyle = {
      border: {
        top: { style: "thin", color: { rgb: "000000" } },
        bottom: { style: "thin", color: { rgb: "000000" } },
        left: { style: "thin", color: { rgb: "000000" } },
        right: { style: "thin", color: { rgb: "000000" } }
      },
      alignment: { vertical: "center" }
    };

    const centerStyle = {
      ...cellStyle,
      alignment: { horizontal: "center", vertical: "center" }
    };

    // 4. Apply Styles
    const range = XLSX.utils.decode_range(worksheet['!ref'] as string);

    for (let R = range.s.r; R <= range.e.r; ++R) {
      for (let C = range.s.c; C <= range.e.c; ++C) {
        const cellAddress = XLSX.utils.encode_cell({ r: R, c: C });
        if (!worksheet[cellAddress]) continue;

        if (R === 0) {
          worksheet[cellAddress].s = titleStyle;
        } else if (R === 1) {
          worksheet[cellAddress].s = instructionStyle;
        } else if (R === 2) {
          worksheet[cellAddress].s = headerStyle;
        } else {
          if (C === 0 || C === 6) {
            worksheet[cellAddress].s = centerStyle;
          } else {
            worksheet[cellAddress].s = cellStyle;
          }
        }
      }
    }

    // 5. Merge Cells
    worksheet["!merges"] = [
      { s: { r: 0, c: 0 }, e: { r: 0, c: 6 } }, // Title
      { s: { r: 1, c: 0 }, e: { r: 1, c: 6 } }, // Instruction
    ];

    // 6. Column Widths
    worksheet['!cols'] = [
      { wch: 5 },  // No
      { wch: 30 }, // Produk
      { wch: 30 }, // Nama Recipe
      { wch: 15 }, // Harga Jual
      { wch: 20 }, // Total Harga
      { wch: 15 }, // Harga Head
      { wch: 25 }, // Keterangan
    ];

    // 7. Footer Credit
    const footerRow = data.length;
    XLSX.utils.sheet_add_aoa(worksheet, [["Created by leeasy.id"]], { origin: { r: footerRow, c: 0 } });
    if (!worksheet["!merges"]) worksheet["!merges"] = [];
    worksheet["!merges"].push({ s: { r: footerRow, c: 0 }, e: { r: footerRow, c: 6 } });
    const footerRef = XLSX.utils.encode_cell({ r: footerRow, c: 0 });
    if (!worksheet[footerRef]) worksheet[footerRef] = { t: 's', v: "Created by leeasy.id" };
    worksheet[footerRef].s = {
      font: { italic: true, sz: 10, color: { rgb: "555555" } },
      alignment: { horizontal: "center", vertical: "center" }
    };

    // Update range
    const rangeRef = XLSX.utils.decode_range(worksheet['!ref'] as string);
    rangeRef.e.r = footerRow;
    worksheet['!ref'] = XLSX.utils.encode_range(rangeRef);

    // Row Heights
    worksheet['!rows'] = [
      { hpt: 30 }, // Title height
      { hpt: 40 }, // Instruction height
      { hpt: 25 }, // Header height
    ];


    XLSX.utils.book_append_sheet(workbook, worksheet, "Daftar Resep");

    // Generate file name with timestamp
    const date = new Date();
    const fileName = `Daftar_Resep_${date.getFullYear()}-${(date.getMonth() + 1).toString().padStart(2, '0')}-${date.getDate().toString().padStart(2, '0')}.xlsx`;

    // Save file
    XLSX.writeFile(workbook, fileName);
    showFeedback('success', 'Data berhasil diexport');
  };

  const [menuCategories, setMenuCategories] = useState<MenuCategory[]>([]);

  // State for search filter
  const [searchFilter, setSearchFilter] = useState("");

  // State for editing and form management
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [originalEditItem, setOriginalEditItem] = useState<RecipeItem | null>(null);
  const [enableAutoConversion, setEnableAutoConversion] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<Recipe | null>(null);

  // State for bulk operations
  const [selectedRecipeIds, setSelectedRecipeIds] = useState<Set<string>>(new Set());

  // Handle Select All
  const handleSelectAll = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.checked) {
      // Select all visible recipes
      const allIds = new Set(filteredRecipes.map(r => r.id));
      setSelectedRecipeIds(allIds);
    } else {
      setSelectedRecipeIds(new Set());
    }
  };

  // Handle Select Row
  const handleSelectRow = (id: string) => {
    const newSelected = new Set(selectedRecipeIds);
    if (newSelected.has(id)) {
      newSelected.delete(id);
    } else {
      newSelected.add(id);
    }
    setSelectedRecipeIds(newSelected);
  };

  // Handle Bulk Delete
  const handleBulkDelete = async () => {
    if (selectedRecipeIds.size === 0) return;

    if (!confirm(`Apakah Anda yakin ingin menghapus ${selectedRecipeIds.size} resep yang dipilih?`)) {
      return;
    }

    setSubmitStatus('loading');
    setSubmitMessage(`Menghapus ${selectedRecipeIds.size} resep...`);

    try {
      let successCount = 0;
      let failCount = 0;

      // Delete each selected recipe
      // We process them in parallel for speed, but could limit concurrency if needed
      const deletePromises = Array.from(selectedRecipeIds).map(async (id) => {
        try {
          const res = await fetch("/api/recipe", {
            method: "DELETE",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ id }),
          });

          if (res.ok) {
            successCount++;
            return true;
          } else {
            failCount++;
            return false;
          }
        } catch (e) {
          failCount++;
          return false;
        }
      });

      await Promise.all(deletePromises);

      // Refresh data
      await fetchRecipes();

      // Clear selection
      setSelectedRecipeIds(new Set());

      // Update selected detail if it was deleted
      if (selected && selectedRecipeIds.has(selected.id)) {
        setSelected(null);
        setItems([]);
      }

      showFeedback('success', `Berhasil menghapus ${successCount} resep. Gagal: ${failCount}`);

    } catch (error: any) {
      showFeedback('error', 'Terjadi kesalahan saat menghapus data');
    } finally {
      setSubmitStatus('idle');
    }
  };

  // Loading and feedback states
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Reset fields if selected product is no longer available
  useEffect(() => {
    if (newMenuId) {
      const availableProducts = getAvailableProducts();
      const isProductAvailable = availableProducts.some(m => m.id === newMenuId);

      if (!isProductAvailable) {
        setNewMenuId("");
        setNewSellingPrice("");
        setNewModalPlusHead("");
        setNewRecipeName("");
        setNewCategoryId("");
        setNewHppPercent("");
        setNewTotalCost("");
        setNewHeadCost("");
      } else {
        // Product is available, ensure category is auto-filled if empty
        const selectedProduct = menuList.find(m => m.id === newMenuId);
        if (selectedProduct && !newCategoryId) {
          setNewCategoryId(selectedProduct.category_id || "");
        }
      }
    }
  }, [menuList, recipes, newMenuId, newCategoryId]);

  // State for storing original recipe data during edit estimation
  const [originalRecipeData, setOriginalRecipeData] = useState<{
    name: string | null;
    selling_price: number | null;
    modal_plus_head: number | null;
    total_cost: number | null;
    head_cost: number | null;
    hpp_percent: number | null;
    menu_category_id: string | null;
  } | null>(null);

  const [newItem, setNewItem] = useState<{
    item_id: string;
    unit_basic_id: string;
    item_type: 'RAW_MATERIAL' | 'PACKAGING';
    is_optional: boolean;
    parent_item_id: string;
    qty_basic: string;
    cost_basic_per_qty: string;
    unit_convert: string;
    qty_convert: string;
    cost_per_qty_convert: string;
    note: string;
  }>({
    item_id: "",
    unit_basic_id: "",
    item_type: 'RAW_MATERIAL',
    is_optional: false,
    parent_item_id: "",
    qty_basic: "",
    cost_basic_per_qty: "",
    unit_convert: "",
    qty_convert: "",
    cost_per_qty_convert: "",
    note: "",
  });

  // State untuk tracking apakah konversi otomatis harus aktif
  const [submitStatus, setSubmitStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [submitMessage, setSubmitMessage] = useState('');
  const [pendingDeleteItemId, setPendingDeleteItemId] = useState<string | null>(null);
  const [isDeletingRecipe, setIsDeletingRecipe] = useState(false);

  // State untuk mobile responsive visibility
  const [showMobileForm, setShowMobileForm] = useState(true);
  const [showMobileTable, setShowMobileTable] = useState(true);

  // Resizable panel states
  const [leftPanelWidth, setLeftPanelWidth] = useState(40); // percentage
  const [isDragging, setIsDragging] = useState(false);
  const [isMobileMode, setIsMobileMode] = useState(false);

  // Detect mobile mode
  useEffect(() => {
    const checkMobileMode = () => {
      const mobile = window.innerWidth < 1024;
      setIsMobileMode(mobile);
      if (mobile) {
        // Reset to default when entering mobile mode
        setLeftPanelWidth(40);
      }

      // Force layout update
      setTimeout(() => {
        const container = document.getElementById('resizable-container');
        if (container) {
          container.style.display = 'none';
          void container.offsetHeight; // Force reflow
          container.style.display = '';
        }
      }, 0);
    };

    checkMobileMode();
    window.addEventListener('resize', checkMobileMode);
    return () => window.removeEventListener('resize', checkMobileMode);
  }, []);

  // Handle mouse down on divider
  const handleMouseDown = (e: React.MouseEvent) => {
    e.preventDefault();
    setIsDragging(true);
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
  };

  // Handle touch start on divider
  const handleTouchStart = (e: React.TouchEvent) => {
    e.preventDefault();
    setIsDragging(true);
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
  };

  // Handle mouse move for resizing
  const handleMouseMove = (e: MouseEvent) => {
    if (!isDragging) return;

    const container = document.getElementById('resizable-container');
    if (!container) return;

    const containerRect = container.getBoundingClientRect();
    const newLeftWidth = ((e.clientX - containerRect.left) / containerRect.width) * 100;

    // Constrain between 20% and 80%
    const constrainedWidth = Math.max(20, Math.min(80, newLeftWidth));
    setLeftPanelWidth(constrainedWidth);

    // Force immediate reflow for better synchronization
    requestAnimationFrame(() => {
      container.style.flexDirection = 'row';
      void container.offsetHeight; // Force reflow
    });
  };

  // Handle touch move for resizing
  const handleTouchMove = (e: TouchEvent) => {
    if (!isDragging) return;

    const container = document.getElementById('resizable-container');
    if (!container) return;

    const touch = e.touches[0];
    const containerRect = container.getBoundingClientRect();
    const newLeftWidth = ((touch.clientX - containerRect.left) / containerRect.width) * 100;

    // Constrain between 20% and 80%
    const constrainedWidth = Math.max(20, Math.min(80, newLeftWidth));
    setLeftPanelWidth(constrainedWidth);

    // Force immediate reflow for better synchronization
    requestAnimationFrame(() => {
      container.style.flexDirection = 'row';
      void container.offsetHeight; // Force reflow
    });
  };

  // Handle mouse up to stop dragging
  const handleMouseUp = () => {
    setIsDragging(false);
    document.body.style.cursor = 'default';
    document.body.style.userSelect = 'auto';
  };

  // Handle touch end to stop dragging
  const handleTouchEnd = () => {
    setIsDragging(false);
    document.body.style.cursor = 'default';
    document.body.style.userSelect = 'auto';
  };

  // Add/remove event listeners
  useEffect(() => {
    if (isDragging) {
      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
      document.addEventListener('touchmove', handleTouchMove);
      document.addEventListener('touchend', handleTouchEnd);
      return () => {
        document.removeEventListener('mousemove', handleMouseMove);
        document.removeEventListener('mouseup', handleMouseUp);
        document.removeEventListener('touchmove', handleTouchMove);
        document.removeEventListener('touchend', handleTouchEnd);
      };
    }
  }, [isDragging]);

  // Unit names for dynamic headers
  const [unitBasicName, setUnitBasicName] = useState("Unit");
  const [unitConvertName, setUnitConvertName] = useState("kg");

  const [editingRecipe, setEditingRecipe] = useState<Recipe | null>(null);
  const [editMenuId, setEditMenuId] = useState("");
  const [editSellingPrice, setEditSellingPrice] = useState("");
  const [editModalPlusHead, setEditModalPlusHead] = useState("");
  const [editHppPercent, setEditHppPercent] = useState("");
  const [editCategoryId, setEditCategoryId] = useState("");
  const [originalEditRecipe, setOriginalEditRecipe] = useState<Recipe | null>(null);
  const [isSavingRecipe, setIsSavingRecipe] = useState(false);
  const [isCreatingRecipe, setIsCreatingRecipe] = useState(false);
  const [editMenuCategoryId, setEditMenuCategoryId] = useState("");
  const [editUnitId, setEditUnitId] = useState("");
  const [estimationSourceRecipe, setEstimationSourceRecipe] = useState<Recipe | null>(null);

  // Flags to track manual changes in edit mode
  const [hasManualSellingPriceChange, setHasManualSellingPriceChange] = useState(false);
  const [hasManualTotalCostChange, setHasManualTotalCostChange] = useState(false);
  const [hasManualModalPlusHeadChange, setHasManualModalPlusHeadChange] = useState(false);
  const [hasManualHeadCostChange, setHasManualHeadCostChange] = useState(false);
  const [hasManualHppPercentChange, setHasManualHppPercentChange] = useState(false);

  const [itemCategories, setItemCategories] = useState<{ id: string; name: string }[]>([]);
  const [recipeItemCategorySettings, setRecipeItemCategorySettings] = useState<Record<string, boolean>>({});
  const [originalCategorySettings, setOriginalCategorySettings] = useState<Record<string, boolean>>({});
  const [isSavingCategories, setIsSavingCategories] = useState(false);

  // Only auto-fill category when editMenuId changes and editCategoryId is empty
  useEffect(() => {
    if (editingRecipe && editMenuId && !editCategoryId) {
      const selectedMenu = menuList.find((m) => m.id === editMenuId);
      if (selectedMenu) {
        setEditCategoryId(selectedMenu.category_id || "");
      }
    }
  }, [editMenuId, menuList, editingRecipe, editCategoryId]);

  // Auto-generate head cost (10% of total cost) when total cost changes in edit mode
  useEffect(() => {
    if (editingRecipe && editingRecipe.total_cost && editingRecipe.total_cost > 0 && hasManualTotalCostChange) {
      const headCostValue = editingRecipe.total_cost * 0.1; // 10% of total cost
      setEditingRecipe(prev => prev ? { ...prev, head_cost: headCostValue } : null);
      setHasManualHeadCostChange(false); // Reset flag after auto-generation
    }
  }, [editingRecipe?.total_cost, hasManualTotalCostChange]);

  // Auto-generate modal + head = total_cost + head_cost when either changes in edit mode
  useEffect(() => {
    if (editingRecipe && editingRecipe.total_cost && editingRecipe.head_cost &&
      (hasManualTotalCostChange || hasManualHeadCostChange)) {
      const modalPlusHeadValue = editingRecipe.total_cost + editingRecipe.head_cost;
      setEditModalPlusHead(modalPlusHeadValue.toString());
      setHasManualModalPlusHeadChange(false); // Reset flag after auto-generation
    }
  }, [editingRecipe?.total_cost, editingRecipe?.head_cost, hasManualTotalCostChange, hasManualHeadCostChange]);

  // Auto-generate HPP % = (modal_head_cost / selling_price) * 100 when either changes in edit mode
  useEffect(() => {
    if (editModalPlusHead && editSellingPrice &&
      (hasManualModalPlusHeadChange || hasManualSellingPriceChange)) {
      const modalPlusHeadNum = Number(editModalPlusHead);
      const sellingPriceNum = Number(editSellingPrice);
      if (!isNaN(modalPlusHeadNum) && !isNaN(sellingPriceNum) && sellingPriceNum > 0) {
        const hppPercentValue = (modalPlusHeadNum / sellingPriceNum) * 100;
        setEditHppPercent(hppPercentValue.toFixed(2));
        setHasManualHppPercentChange(false); // Reset flag after auto-generation
      }
    }
  }, [editModalPlusHead, editSellingPrice, hasManualModalPlusHeadChange, hasManualSellingPriceChange]);

  // Check if category settings have changed
  const hasCategoryChanges = useMemo(() => {
    const currentKeys = Object.keys(recipeItemCategorySettings);
    const originalKeys = Object.keys(originalCategorySettings);

    // Check if number of categories is different
    if (currentKeys.length !== originalKeys.length) return true;

    // Check if any value has changed
    return currentKeys.some(key =>
      recipeItemCategorySettings[key] !== originalCategorySettings[key]
    );
  }, [recipeItemCategorySettings, originalCategorySettings]);

  // Check if edit form has changes
  const hasEditChanges = useMemo(() => {
    if (!editingItemId || !originalEditItem) return false;

    // Compare all relevant fields
    const fieldsToCompare: (keyof RecipeItem)[] = [
      'item_id', 'unit_basic_id', 'item_type', 'is_optional',
      'parent_item_id', 'qty_basic', 'cost_basic_per_qty', 'unit_convert',
      'qty_convert', 'cost_per_qty_convert', 'note'
    ];

    return fieldsToCompare.some(field => {
      const originalValue = originalEditItem[field];
      const currentValue = newItem[field as keyof typeof newItem];

      // Handle null/undefined and string conversion
      const originalStr = originalValue != null ? String(originalValue) : '';
      const currentStr = currentValue != null ? String(currentValue) : '';

      return originalStr !== currentStr;
    });
  }, [editingItemId, originalEditItem, newItem]);

  // Check if recipe edit form has changes
  const hasRecipeEditChanges = useMemo(() => {
    if (!editingRecipe || !originalEditRecipe) {
      return false;
    }

    // Helper function to normalize price values
    const normalizePrice = (value: any): string => {
      if (!value) return '0';
      // Remove currency formatting and convert to number, then back to string
      const cleanValue = String(value).replace(/Rp\.\s*/g, '').replace(/\./g, '');
      return String(Number(cleanValue) || 0);
    };

    const fields = [
      { key: 'menu_id', current: editMenuId || '', original: originalEditRecipe.menu_id || '' },
      { key: 'name', current: editingRecipe.name || '', original: originalEditRecipe.name || '' },
      { key: 'selling_price', current: normalizePrice(editSellingPrice), original: normalizePrice(originalEditRecipe.selling_price) },
      { key: 'modal_plus_head', current: normalizePrice(editModalPlusHead), original: normalizePrice(originalEditRecipe.modal_plus_head) },
      { key: 'total_cost', current: normalizePrice(editingRecipe.total_cost), original: normalizePrice(originalEditRecipe.total_cost) },
      { key: 'head_cost', current: normalizePrice(editingRecipe.head_cost), original: normalizePrice(originalEditRecipe.head_cost) },
      { key: 'hpp_percent', current: editHppPercent || '0', original: String(originalEditRecipe.hpp_percent || '0') },
      { key: 'menu_category_id', current: editCategoryId || '', original: originalEditRecipe.menu_category_id || '' },
    ];

    return fields.some(({ current, original }) => {
      return current !== original;
    });
  }, [editingRecipe, originalEditRecipe, editMenuId, editSellingPrice, editModalPlusHead, editHppPercent, editCategoryId]);

  // Filter bahan list based on allowed recipe item categories
  const filteredBahanList = useMemo(() => {
    if (!bahanList.length || Object.keys(recipeItemCategorySettings).length === 0) {
      return bahanList;
    }

    // Get allowed category IDs
    const allowedCategoryIds = Object.entries(recipeItemCategorySettings)
      .filter(([_, allowed]) => allowed)
      .map(([categoryId]) => categoryId);

    if (allowedCategoryIds.length === 0) {
      return []; // No categories allowed, return empty list
    }

    // Filter bahan based on allowed categories
    return bahanList.filter((bahan) => {
      // If bahan has item_category_id, check if it's allowed
      if (bahan.item_category_id) {
        return allowedCategoryIds.includes(bahan.item_category_id);
      }
      // If no category specified, include it (for backward compatibility)
      return true;
    });
  }, [bahanList, recipeItemCategorySettings]);

  // Check if new recipe form is valid
  const isNewRecipeFormValid = useMemo(() => {
    return !!(
      newMenuId &&
      newRecipeName &&
      newSellingPrice &&
      newModalPlusHead &&
      newHppPercent &&
      newTotalCost &&
      newHeadCost &&
      newCategoryId
    );
  }, [newMenuId, newRecipeName, newSellingPrice, newModalPlusHead, newHppPercent, newTotalCost, newHeadCost, newCategoryId]);

  // Get placeholder text for empty fields
  const getNewRecipeFieldPlaceholder = (fieldName: string) => {
    switch (fieldName) {
      case 'newMenuId': return 'Pilih produk terlebih dahulu';
      case 'newRecipeName': return 'Masukkan nama recipe';
      case 'newSellingPrice': return 'Masukkan harga jual';
      case 'newModalPlusHead': return 'Masukkan harga modal';
      case 'newHppPercent': return 'Masukkan HPP %';
      case 'newTotalCost': return 'Masukkan total harga';
      case 'newHeadCost': return 'Masukkan head harga';
      case 'newCategoryId': return 'Pilih kategori';
      default: return 'Field ini harus diisi';
    }
  };

  // Check if all categories are disabled
  const allCategoriesDisabled = useMemo(() => {
    if (Object.keys(recipeItemCategorySettings).length === 0) return false;

    const allowedCount = Object.values(recipeItemCategorySettings).filter(allowed => allowed).length;
    return allowedCount === 0;
  }, [recipeItemCategorySettings]);

  // Search functionality for items
  const [itemSearchQuery, setItemSearchQuery] = useState("");
  const [showItemDropdown, setShowItemDropdown] = useState(false);
  const [dropdownPosition, setDropdownPosition] = useState({ top: 0, left: 0, width: 0 });
  const [expandedRows, setExpandedRows] = useState<Set<string>>(new Set());
  const inputRef = useRef<HTMLInputElement>(null);

  // Update dropdown position when shown (no longer needed for absolute positioning)
  const updateDropdownPosition = () => {
    // Dropdown now uses absolute positioning relative to parent container
    // No need for complex positioning calculations
  };

  // Helper function to toggle accordion
  const toggleAccordion = (itemId: string) => {
    setExpandedRows(prev => {
      const newSet = new Set(prev);
      if (newSet.has(itemId)) {
        newSet.delete(itemId);
      } else {
        newSet.add(itemId);
      }
      return newSet;
    });
  };

  const resolveRecipeItemName = (item: any) => {
    if (item?.item_name) return item.item_name;
    const fallback = bahanList.find((b) => b.id === item?.item_id)?.nama_bahan;
    return fallback || 'Unknown';
  };

  // Helper function to get display name for items
  const getItemDisplayName = (item: any, hasChildren: boolean = false) => {
    const baseName = resolveRecipeItemName(item);
    // Only add "Default" suffix if there are optional children
    return hasChildren ? `${baseName} Default` : baseName;
  };

  // Helper function to get optional item display name
  const getOptionalItemDisplayName = (item: any, optionalIndex: number) => {
    const baseName = resolveRecipeItemName(item);
    return optionalIndex === 1 ? `${baseName} Optional` : `${baseName} Optional ${optionalIndex}`;
  };

  // Group items by parent relationships
  const getGroupedItems = () => {
    const defaultItems = items.filter(item => !item.is_optional);
    const optionalItems = items.filter(item => item.is_optional);


    return defaultItems.map(defaultItem => {
      const childItems = optionalItems.filter(item =>
        item.parent_item_id === defaultItem.id &&
        !item.archived
      );


      return {
        default: defaultItem,
        children: childItems
      };
    });
  };

  // Check if recipe has any default items
  const hasDefaultItems = useMemo(() => {
    return items.some(item => !item.is_optional && !item.archived);
  }, [items]);

  // Check if recipe has default packaging item
  const hasDefaultPackaging = useMemo(() => {
    return items.some(item =>
      !item.is_optional &&
      item.item_type === 'PACKAGING' &&
      !item.archived &&
      item.recipe_id === selected?.id &&
      (item.parent_item_id === null || item.parent_item_id === undefined)
    );
  }, [items, selected?.id]);

  // Check if recipe has default raw material item
  const hasDefaultRawMaterial = useMemo(() => {
    return items.some(item =>
      !item.is_optional &&
      item.item_type === 'RAW_MATERIAL' &&
      !item.archived &&
      item.recipe_id === selected?.id &&
      (item.parent_item_id === null || item.parent_item_id === undefined)
    );
  }, [items, selected?.id]);

  // Check if current item is in create mode
  const isCreateMode = !editingItemId;
  const isUpdateMode = !!editingItemId;

  // MODE DEFINITIONS
  // =================

  // CREATE MODE: User is adding new item
  // - editingItemId = null
  // - isCreateMode = true
  // - isUpdateMode = false
  // - Logic: Auto-set based on existing defaults

  // UPDATE MODE: User is editing existing item  
  // - editingItemId = string
  // - isCreateMode = false
  // - isUpdateMode = true
  // - Logic: Preserve existing item properties

  // SAFETY CHECKS
  // =============

  // Check if editing item has optional children (prevents level changes)
  const isDefaultItemWithRelations = useMemo(() => {
    if (!editingItemId) return false;
    const editingItem = items.find(item => item.id === editingItemId);
    return editingItem && !editingItem.is_optional &&
      items.some(item => item.parent_item_id === editingItemId && !item.archived);
  }, [editingItemId, items]);

  // Check if current item type allows level changes
  const canChangeLevel = useMemo(() => {
    if (isUpdateMode && isDefaultItemWithRelations) return false;
    if (isCreateMode) return true;
    return true;
  }, [isCreateMode, isUpdateMode, isDefaultItemWithRelations]);

  // Check if current item type allows type changes
  const canChangeType = useMemo(() => {
    if (isUpdateMode && isDefaultItemWithRelations) return false;
    if (isCreateMode) return true;
    return true;
  }, [isCreateMode, isUpdateMode, isDefaultItemWithRelations]);

  // MODE-SPECIFIC LOGIC
  // ===================

  // CREATE MODE: Auto-set logic based on existing defaults
  const createModeLogic = useMemo(() => {
    if (!isCreateMode) return null;

    return {
      // RAW_MATERIAL logic
      rawMaterial: {
        canBeDefault: true,
        canBeOptional: hasDefaultRawMaterial,
        defaultLevel: hasDefaultRawMaterial ? 'optional' : 'default'
      },

      // PACKAGING logic  
      packaging: {
        canBeDefault: !hasDefaultPackaging,
        canBeOptional: hasDefaultPackaging,
        defaultLevel: hasDefaultPackaging ? 'optional' : 'default',
        autoSetToOptional: hasDefaultPackaging
      }
    };
  }, [isCreateMode, hasDefaultRawMaterial, hasDefaultPackaging]);

  // UPDATE MODE: Preserve existing item properties
  const updateModeLogic = useMemo(() => {
    if (!isUpdateMode) return null;

    const editingItem = items.find(item => item.id === editingItemId);
    if (!editingItem) return null;

    return {
      // Preserve current item type and level
      currentType: editingItem.item_type,
      currentLevel: editingItem.is_optional ? 'optional' : 'default',
      hasChildren: isDefaultItemWithRelations,

      // Determine what can be changed
      canChangeType: !isDefaultItemWithRelations,
      canChangeLevel: !isDefaultItemWithRelations
    };
  }, [isUpdateMode, editingItemId, items, isDefaultItemWithRelations]);

  // MODE-SPECIFIC AUTO-SET LOGIC
  // ==============================

  // CREATE MODE: Auto-set based on existing defaults
  useEffect(() => {
    if (!isCreateMode) return;

    // RAW_MATERIAL: Reset to default if no default exists
    if (newItem.item_type === 'RAW_MATERIAL' && !hasDefaultRawMaterial && newItem.is_optional) {
      setNewItem(prev => ({
        ...prev,
        is_optional: false,
        parent_item_id: ""
      }));
    }

    // PACKAGING: Auto-set to optional if default exists
    if (newItem.item_type === 'PACKAGING' && hasDefaultPackaging && !newItem.is_optional) {
      setNewItem(prev => ({
        ...prev,
        is_optional: true,
        parent_item_id: ""
      }));
    }

    // PACKAGING: Reset to default if no default exists
    if (newItem.item_type === 'PACKAGING' && !hasDefaultPackaging && newItem.is_optional) {
      setNewItem(prev => ({
        ...prev,
        is_optional: false,
        parent_item_id: ""
      }));
    }
  }, [isCreateMode, newItem.item_type, hasDefaultRawMaterial, hasDefaultPackaging, newItem.is_optional]);

  // UPDATE MODE: Preserve existing properties (no auto-set)
  useEffect(() => {
    if (!isUpdateMode) return;
    // In update mode, we preserve the existing item properties
    // No auto-set logic needed for update mode
  }, [isUpdateMode]);

  // Update unit names based on first item
  useEffect(() => {
    if (items.length > 0) {
      const firstItem = items[0];
      if (firstItem.unit_basic_name) {
        setUnitBasicName(firstItem.unit_basic_name);
      }
      // For unit convert, try to get from API or use default
      // For now, we'll use "kg" as default since that's most common
      setUnitConvertName("kg");
    }
  }, [items]);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Element;
      // Check if click is outside dropdown and input
      const dropdownElement = document.querySelector('[data-dropdown="items"]');
      const inputElement = inputRef.current;

      if (dropdownElement && !dropdownElement.contains(target) &&
        inputElement && !inputElement.contains(target)) {
        setShowItemDropdown(false);
      }
    };

    if (showItemDropdown) {
      document.addEventListener('mousedown', handleClickOutside);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showItemDropdown]);

  const filteredItems = useMemo(() => {
    if (!itemSearchQuery) return filteredBahanList;

    const query = itemSearchQuery.toLowerCase();
    return filteredBahanList.filter((bahan) =>
      bahan.nama_bahan.toLowerCase().includes(query) ||
      (bahan.sku && bahan.sku.toLowerCase().includes(query))
    );
  }, [filteredBahanList, itemSearchQuery]);

  // Filter out items already used in current recipe
  const availableItems = useMemo(() => {
    const usedItemIds = items.map(item => item.item_id).filter(Boolean);
    return filteredItems.filter(bahan => !usedItemIds.includes(bahan.id));
  }, [filteredItems, items]);

  // Helper function to get display format for item type and optional status
  const getItemDisplay = (item: RecipeItem, allItems: RecipeItem[]) => {
    const typeName = item.item_type === 'RAW_MATERIAL' ? 'Bahan Baku' : 'Kemasan';

    if (!item.is_optional) {
      return `Default ${typeName} ${item.item_name || ''}`;
    }

    if (item.parent_item_id) {
      // Find all siblings with same parent
      const siblings = allItems.filter(i => i.parent_item_id === item.parent_item_id);
      const sortedSiblings = siblings.sort((a, b) =>
        new Date(a.created_at || 0).getTime() - new Date(b.created_at || 0).getTime()
      );
      const index = sortedSiblings.findIndex(sibling => sibling.id === item.id) + 1;
      return `Optional ${typeName} ${item.item_name || ''} ${index}`;
    }

    return `Optional ${typeName} ${item.item_name || ''}`;
  };

  // Function to handle item selection
  const handleItemSelect = (bahan: any) => {
    setNewItem((s) => {
      const updated = {
        ...s,
        item_id: bahan.id,
        qty_basic: bahan.qty ? formatQuantityForInput(bahan.qty) : "",
        cost_basic_per_qty: bahan.harga ? formatInputRupiah(bahan.harga.toString()) : "",
        unit_basic_id: bahan.unit_id || "",
        item_type: bahan.item_type || 'RAW_MATERIAL',
        is_optional: false,
        parent_item_id: "",
        unit_convert: "",
        qty_convert: "",
        cost_per_qty_convert: "",
        note: ""
      };

      // Auto-calculate qty_convert if both units and qty_basic are available AND auto-conversion is enabled
      if (enableAutoConversion && updated.unit_basic_id && s.unit_convert && updated.qty_basic) {
        const basicUnit = unitList.find(u => u.id === updated.unit_basic_id)?.code?.toLowerCase();
        const convertUnit = unitList.find(u => u.id === s.unit_convert)?.code?.toLowerCase();

        if (basicUnit && convertUnit) {
          const convertedQty = convertQuantity(parseFloat(updated.qty_basic), basicUnit, convertUnit);
          if (convertedQty !== null) {
            updated.qty_convert = convertedQty % 1 === 0 ? convertedQty.toString() : convertedQty.toFixed(2);
          }
        }
      }

      return updated;
    });
    setShowItemDropdown(false);
    setItemSearchQuery(bahan.nama_bahan || "");
  };

  // Enable auto-conversion when user makes changes in edit mode
  useEffect(() => {
    if (editingItemId && !enableAutoConversion) {
      // Check if user has made any changes from original
      const hasChanges = hasEditChanges;
      if (hasChanges) {
        setEnableAutoConversion(true);
      }
    }
  }, [newItem, editingItemId, hasEditChanges]);
  useEffect(() => {
    if (editingItemId) {
      const editingItem = items.find(item => item.id === editingItemId);
      if (editingItem && editingItem.item_name) {
        setItemSearchQuery(editingItem.item_name);
      }
    }
  }, [editingItemId, items]);

  // Helper function to check if recipe has valid data
  const hasValidRecipeData = (recipe: any) => {
    return recipe && (
      recipe.name !== null &&
      recipe.name !== undefined &&
      recipe.name.trim() !== '' &&
      recipe.total_cost !== null &&
      recipe.total_cost !== undefined &&
      recipe.head_cost !== null &&
      recipe.head_cost !== undefined &&
      recipe.hpp_percent !== null &&
      recipe.hpp_percent !== undefined
    );
  };

  // Helper function to get available products for selection
  const getAvailableProducts = (currentRecipeId?: string) => {
    const available = menuList
      .filter((m, index, self) =>
        // Remove duplicates by ID
        self.findIndex(item => item.id === m.id) === index
      )
      .filter((m) => {
        const recipe = recipes.find((r) => r.menu_id === m.id);

        // Allow if: no recipe, recipe is incomplete, or it's the current recipe being edited
        if (!recipe) return true;
        if (recipe.id === currentRecipeId) return true;

        // Check if recipe has ALL required fields (name, total_cost, head_cost, hpp_percent)
        // AND recipe is not archived
        const hasCompleteRecipe = (
          recipe.name !== null &&
          recipe.name !== undefined &&
          recipe.name.trim() !== '' &&
          recipe.total_cost !== null &&
          recipe.total_cost !== undefined &&
          recipe.head_cost !== null &&
          recipe.head_cost !== undefined &&
          recipe.hpp_percent !== null &&
          recipe.hpp_percent !== undefined &&
          recipe.archived !== true // Must be false
        );

        // For both create and edit mode, only allow if recipe is incomplete or archived
        return !hasCompleteRecipe;
      });

    return available;
  };

  // Filter recipes to only show those with required fields filled or with null menu_id, and apply search filter
  const filteredRecipes = recipes.filter((r: any) => {
    // Always show recipes with archived = false
    if (r.archived === true) return false;

    // Apply search filter - search in both menu_name and recipe name
    if (searchFilter && searchFilter.trim() !== '') {
      const searchTerm = searchFilter.toLowerCase().trim();
      const menuNameMatch = (r.menu_name || '').toLowerCase().includes(searchTerm);
      const recipeNameMatch = (r.name || '').toLowerCase().includes(searchTerm);

      if (!menuNameMatch && !recipeNameMatch) {
        return false;
      }
    }

    // For recipes with menu_id = null, only check basic fields
    if (r.menu_id === null) {
      return r.name !== null &&
        r.name !== undefined &&
        r.name.trim() !== '';
    }

    // For recipes with menu_id, check all required fields
    return r.name !== null &&
      r.name !== undefined &&
      r.name.trim() !== '' &&
      r.total_cost !== null &&
      r.total_cost !== undefined &&
      r.head_cost !== null &&
      r.head_cost !== undefined &&
      r.hpp_percent !== null &&
      r.hpp_percent !== undefined;
  });

  // Handle product selection and auto-fill fields for create mode
  const handleProductSelect = (menuId: string) => {
    setNewMenuId(menuId);

    if (menuId) {
      const selectedProduct = menuList.find((m) => m.id === menuId);
      const existingRecipe = recipes.find((r) => r.menu_id === menuId);

      if (selectedProduct) {
        // Auto-fill selling price and modal from recipe data (if exists)
        if (existingRecipe) {
          setNewSellingPrice(existingRecipe.selling_price ? String(existingRecipe.selling_price) : "");
          setNewModalPlusHead(existingRecipe.modal_plus_head ? String(existingRecipe.modal_plus_head) : "");
        } else {
          // Clear fields if no existing recipe
          setNewSellingPrice("");
          setNewModalPlusHead("");
        }

        // Set recipe name with "Resep {ProductName}" format
        setNewRecipeName(`Resep ${selectedProduct.name || ""}`);
        // Auto-fill category from menu data
        setNewCategoryId(selectedProduct.category_id || "");
      } else {
        // Product not found
      }
    } else {
      // Clear all fields when no product selected
      setNewSellingPrice("");
      setNewModalPlusHead("");
      setNewRecipeName("");
      setNewCategoryId("");
      setNewHppPercent("");
      setNewTotalCost("");
      setNewHeadCost("");
    }
  };

  // Handle product selection and auto-fill fields for edit mode
  const handleEditProductSelect = async (menuId: string) => {
    const oldMenuId = editMenuId;
    setEditMenuId(menuId);

    if (menuId && oldMenuId && oldMenuId !== menuId && editingRecipe) {
      // Store original data for potential cancel
      setOriginalRecipeData({
        name: editingRecipe.name,
        selling_price: editingRecipe.selling_price,
        modal_plus_head: editingRecipe.modal_plus_head,
        total_cost: editingRecipe.total_cost,
        head_cost: editingRecipe.head_cost,
        hpp_percent: editingRecipe.hpp_percent,
        menu_category_id: editingRecipe.menu_category_id,
      });

      // Show estimation data from new product's recipe
      const selectedProduct = menuList.find((m) => m.id === menuId);
      const existingRecipe = recipes.find((r) => r.menu_id === menuId);

      if (selectedProduct) {
        // Update recipe name with new product name (always 'Resep {ProductName}')
        setEditingRecipe(prev => prev ? { ...prev, name: `Resep ${selectedProduct.name || ""}` } : null);

        // Auto-fill selling price and modal from new product's recipe (estimation)
        if (existingRecipe) {
          setEditSellingPrice(existingRecipe.selling_price ? String(existingRecipe.selling_price) : "");
          setEditModalPlusHead(existingRecipe.modal_plus_head ? String(existingRecipe.modal_plus_head) : "");
          setEstimationSourceRecipe(existingRecipe); // Store the estimation source recipe
        } else {
          // Clear fields if no existing recipe for new product
          setEditSellingPrice("");
          setEditModalPlusHead("");
          setEstimationSourceRecipe(null); // Clear estimation source
        }

        // Always show the product's default category (user can change it if they want)
        // But only if editCategoryId is currently empty to avoid overriding user selection
        if (!editCategoryId) {
          setEditCategoryId(selectedProduct.category_id || "");
        }
      } else {
        // Product not found
      }
    } else {
      // Normal selection without change
      const selectedProduct = menuList.find((m) => m.id === menuId);
      const existingRecipe = recipes.find((r) => r.menu_id === menuId);

      if (selectedProduct) {
        // Auto-fill selling price and modal from recipe data (if exists)
        if (existingRecipe) {
          setEditSellingPrice(existingRecipe.selling_price ? String(existingRecipe.selling_price) : "");
          setEditModalPlusHead(existingRecipe.modal_plus_head ? String(existingRecipe.modal_plus_head) : "");
        } else {
          // Clear fields if no existing recipe
          setEditSellingPrice("");
          setEditModalPlusHead("");
        }

        // Update recipe name with "Resep {ProductName}" format
        setEditingRecipe(prev => prev ? { ...prev, name: `Resep ${selectedProduct.name || ""}` } : null);
        // Auto-fill category from menu data
        setEditCategoryId(selectedProduct.category_id || "");
      } else {
        // Product not found
      }
    }

    if (!menuId) {
      // Clear all fields when no product selected
      setEditSellingPrice("");
      setEditModalPlusHead("");
      setEditCategoryId("");
      if (editingRecipe) {
        setEditingRecipe(prev => prev ? { ...prev, name: "" } : null);
      }
    }
  };
  const getPlaceholderText = () => {
    if (loading) return "Memuat...";

    const availableProducts = getAvailableProducts();

    if (menuList.length === 0) return "Tidak ada Data";
    if (availableProducts.length === 0 && menuList.length > 0) return "Produk telah digunakan di semua Recipe!";
    return "Pilih produk";
  };
  const formatSellingPrice = (value: number | null): string => {
    return value !== null && value !== undefined ? value.toString() : "";
  };

  const formatModalPlusHead = (value: number | null): string => {
    return value !== null && value !== undefined ? value.toString() : "";
  };

  const fetchItemCategories = async () => {
    try {
      const res = await fetch("/api/item-category");
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || "Gagal memuat kategori bahan");
      const categories = Array.isArray(json) ? json : [];
      setItemCategories(categories);

      // Auto-create recipe item category settings for new categories
      if (categories.length > 0) {
        const res = await fetch("/api/recipe-item-category/sync", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ category_ids: categories.map(c => c.id) })
        });

        if (res.ok) {
          // Fetch current settings after sync
          fetchRecipeItemCategorySettings();
        }
      }
    } catch (e: any) {
      console.error("Error fetching item categories:", e?.message);
    }
  };

  const fetchRecipeItemCategorySettings = async () => {
    try {
      const res = await fetch("/api/recipe-item-category");
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || "Gagal memuat pengaturan kategori");

      const settings = Array.isArray(json) ? json : [];
      const settingsMap = settings.reduce((acc: Record<string, boolean>, setting: any) => {
        acc[setting.item_category_id] = setting.allow_for_recipe;
        return acc;
      }, {});

      setRecipeItemCategorySettings(settingsMap);
      setOriginalCategorySettings(settingsMap); // Store original settings
    } catch (e: any) {
      console.error("Error fetching recipe item category settings:", e?.message);
    }
  };

  const saveRecipeItemCategorySettings = async () => {
    // Prevent spam clicks
    if (isSavingCategories) return;

    setIsSavingCategories(true);
    setSubmitStatus('loading');
    setSubmitMessage('Menyimpan pengaturan kategori...');

    try {
      const payload = Object.entries(recipeItemCategorySettings).map(([item_category_id, allow_for_recipe]) => ({
        item_category_id,
        allow_for_recipe
      }));

      const res = await fetch("/api/recipe-item-category", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ settings: payload })
      });

      if (!res.ok) {
        const json = await res.json();
        throw new Error(json?.error || "Gagal menyimpan pengaturan");
      }

      // Update original settings after successful save
      setOriginalCategorySettings({ ...recipeItemCategorySettings });

      // Success feedback
      showFeedback('success', 'Pengaturan kategori berhasil disimpan!');

    } catch (e: any) {
      showFeedback('error', e?.message || "Gagal menyimpan pengaturan kategori");
    } finally {
      setIsSavingCategories(false);
    }
  };

  const fetchRecipes = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/recipe?source=recipe_page");
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || "Gagal memuat resep");
      const list = Array.isArray(json) ? json : [];
      setRecipes(list);
      if (!selected && list.length > 0) {
        setSelected(list[0]);
      }
    } catch (e: any) {
      setError(e?.message || "Gagal memuat data");
    } finally {
      setLoading(false);
    }
  };

  const startEditRecipe = (recipe: Recipe) => {
    setEditingRecipe(recipe);

    // Reset manual change flags when starting edit
    setHasManualSellingPriceChange(false);
    setHasManualTotalCostChange(false);
    setHasManualModalPlusHeadChange(false);
    setHasManualHeadCostChange(false);
    setHasManualHppPercentChange(false);

    // Get menu data to extract menu_category_id
    const selectedMenu = menuList.find((m) => m.id === recipe.menu_id);

    // Set editCategoryId from recipe category_name or menu category
    const foundCategory = menuCategories.find((c) => c.name === (recipe.category_name || ""));
    const categoryId = foundCategory?.id || selectedMenu?.category_id || "";

    // Store original recipe with consistent menu_category_id
    const originalRecipeWithCategory = {
      ...recipe,
      menu_category_id: categoryId // Ensure menu_category_id is consistent
    };
    setOriginalEditRecipe(originalRecipeWithCategory);

    setEditMenuId(recipe.menu_id ?? "");
    setEditSellingPrice(formatSellingPrice(recipe.selling_price));
    setEditModalPlusHead(formatModalPlusHead(recipe.modal_plus_head));
    setEditHppPercent(recipe.hpp_percent ? String(recipe.hpp_percent) : "");

    if (selectedMenu) {
      setEditMenuCategoryId(selectedMenu.category_id || "");
    }

    setEditCategoryId(categoryId);
  };

  const cancelEditRecipe = () => {
    // If we have original data (estimation mode), restore it
    if (originalRecipeData && editingRecipe) {
      setEditingRecipe(prev => prev ? {
        ...prev,
        name: originalRecipeData.name,
        selling_price: originalRecipeData.selling_price,
        modal_plus_head: originalRecipeData.modal_plus_head,
        total_cost: originalRecipeData.total_cost,
        head_cost: originalRecipeData.head_cost,
        hpp_percent: originalRecipeData.hpp_percent,
        menu_category_id: originalRecipeData.menu_category_id,
      } : null);

      setEditSellingPrice(originalRecipeData.selling_price ? String(originalRecipeData.selling_price) : "");
      setEditModalPlusHead(originalRecipeData.modal_plus_head ? String(originalRecipeData.modal_plus_head) : "");
      setEditCategoryId(originalRecipeData.menu_category_id || "");

      // Clear original data
      setOriginalRecipeData(null);
    } else {
      // Normal cancel
      setEditingRecipe(null);
      setEditMenuId("");
      setEditSellingPrice("");
      setEditModalPlusHead("");
      setEditHppPercent("");
      setEditCategoryId("");
      setEditMenuCategoryId("");
    }

    // Clear original edit recipe data
    setOriginalEditRecipe(null);
  };

  const saveEditRecipe = async () => {
    if (!editingRecipe || isSavingRecipe) return;

    // Check if there are any changes
    if (!hasRecipeEditChanges) {
      showFeedback('error', 'Tidak ada perubahan data untuk disimpan');
      return;
    }

    // Prevent spam clicks
    setIsSavingRecipe(true);
    setSubmitStatus('loading');
    setSubmitMessage('Menyimpan perubahan resep...');

    try {
      const selling_price = editSellingPrice ? Number(editSellingPrice) : null;
      const modal_plus_head = editModalPlusHead ? Number(editModalPlusHead) : null;
      const hpp_percent = editHppPercent ? Number(editHppPercent) : null;

      // Check if product was changed (we have original data AND menu_id actually changed)
      console.log('=== PRODUCT CHANGE DEBUG ===');
      console.log('originalRecipeData:', !!originalRecipeData);
      console.log('editMenuId:', editMenuId);
      console.log('editingRecipe.menu_id:', editingRecipe.menu_id);
      console.log('Product changed?', originalRecipeData && editMenuId !== editingRecipe.menu_id);
      console.log('=== END PRODUCT CHANGE DEBUG ===');

      if (originalRecipeData && editMenuId !== editingRecipe.menu_id) {
        console.log('=== TAKING PATH: PRODUCT CHANGED ===');

        // STEP 1: Create new recipe for old product with ORIGINAL data (not estimation)
        const oldProduct = menuList.find(m => m.id === editingRecipe.menu_id);
        if (oldProduct) {
          console.log('Found old product:', oldProduct.name, 'ID:', oldProduct.id);
          const newRecipeResponse = await fetch("/api/recipe", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              menu_id: editingRecipe.menu_id, // Use current recipe's menu_id (old product)
              name: originalRecipeData.name || `Resep ${oldProduct.name || ""}`,
              selling_price: originalRecipeData.selling_price, // ORIGINAL data
              modal_plus_head: originalRecipeData.modal_plus_head, // ORIGINAL data
              // Other fields null for old product recipe
              total_cost: null,
              head_cost: null,
              hpp_percent: null,
            }),
          });

          if (newRecipeResponse.ok) {
            const newRecipe = await newRecipeResponse.json();
            console.log('New recipe created for old product:', newRecipe.id, newRecipe.name);

            // Copy recipe_items from old recipe to new recipe
            try {
              console.log('About to fetch old recipe items...');
              const itemsResponse = await fetch(`/api/recipe-items?recipe_id=${editingRecipe.id}&source=recipe_page&include_archived=true`);
              console.log('Items response status:', itemsResponse.status);
              const oldItems = await itemsResponse.json();
              console.log('Fetched old items:', oldItems?.length || 0, 'items:', oldItems);

              // Log detail setiap item untuk melihat field yang kosong
              if (Array.isArray(oldItems) && oldItems.length > 0) {
                console.log('=== DETAILED ITEM ANALYSIS ===');
                oldItems.forEach((item, index) => {
                  console.log(`Item ${index + 1}: ${item.item_name || 'Unknown'}`);
                  console.log('  - unit_basic_id:', item.unit_basic_id);
                  console.log('  - qty_basic:', item.qty_basic, '(type:', typeof item.qty_basic, ')');
                  console.log('  - cost_basic_per_qty:', item.cost_basic_per_qty, '(type:', typeof item.cost_basic_per_qty, ')');
                  console.log('  - unit_convert:', item.unit_convert);
                  console.log('  - qty_convert:', item.qty_convert, '(type:', typeof item.qty_convert, ')');
                  console.log('  - cost_per_qty_convert:', item.cost_per_qty_convert, '(type:', typeof item.cost_per_qty_convert, ')');
                  console.log('  - parent_item_id:', item.parent_item_id);
                  console.log('  - is_optional:', item.is_optional);
                  console.log('  - note:', item.note);
                  console.log('  - item_type:', item.item_type);
                  console.log('  - created_at:', item.created_at);
                  console.log('  - updated_at:', item.updated_at);
                  console.log('  ---');
                });
                console.log('=== END DETAILED ITEM ANALYSIS ===');
              }

              if (Array.isArray(oldItems) && oldItems.length > 0) {

                // Store oldItems in a variable for later use
                (window as any).tempOldItems = oldItems;
              }
            } catch (error) {
              console.error('Error copying recipe items:', error);
            }
          }
        }

        // STEP 2: Soft delete old recipe and its recipe_items
        await fetch("/api/recipe", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: editingRecipe.id }),
        });

        // STEP 3: Create new recipe with new product data (estimation becomes actual)
        const newProduct = menuList.find(m => m.id === editMenuId);
        if (newProduct) {
          const finalRecipeResponse = await fetch("/api/recipe", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              menu_id: editMenuId,
              name: `Resep ${newProduct.name || ""}`,
              selling_price: selling_price, // Use estimation value
              modal_plus_head: modal_plus_head, // Use estimation value
              total_cost: editingRecipe.total_cost, // Keep original
              head_cost: editingRecipe.head_cost, // Keep original
              hpp_percent: editingRecipe.hpp_percent, // Keep original
              menu_category_id: editCategoryId || null,
            }),
          });

          if (finalRecipeResponse.ok) {
            const finalRecipe = await finalRecipeResponse.json();

            // Copy recipe_items to final recipe (new product) - USE STORED OLD ITEMS
            try {
              const oldItems = (window as any).tempOldItems || [];

              if (Array.isArray(oldItems) && oldItems.length > 0) {

                // First, create all default items and build mapping
                const defaultItems = oldItems.filter(item => !item.is_optional);
                const itemIdMapping: { [key: string]: string } = {};

                for (const item of defaultItems) {
                  const newItemData = {
                    recipe_id: finalRecipe.id, // Use finalRecipe.id instead of newRecipe.id
                    item_id: item.item_id,
                    unit_basic_id: item.unit_basic_id,
                    item_type: item.item_type,
                    is_optional: false, // Ensure default items stay default
                    parent_item_id: null, // Default items have no parent
                    qty_basic: item.qty_basic,
                    cost_basic_per_qty: item.cost_basic_per_qty,
                    unit_convert: item.unit_convert,
                    qty_convert: item.qty_convert,
                    cost_per_qty_convert: item.cost_per_qty_convert,
                    note: item.note,
                  };

                  const response = await fetch("/api/recipe-items", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(newItemData),
                  });

                  if (response.ok) {
                    const newItem = await response.json();
                    itemIdMapping[item.id] = newItem.id;
                  }
                }

                // Then, create optional items with mapped parent IDs
                const optionalItems = oldItems.filter(item => item.is_optional);
                for (const item of optionalItems) {
                  // Find the original parent item and map it to new parent
                  const originalParentId = item.parent_item_id;
                  const newParentId = itemIdMapping[originalParentId || ''] || null;

                  const newItemData = {
                    recipe_id: finalRecipe.id, // Use finalRecipe.id instead of newRecipe.id
                    item_id: item.item_id,
                    unit_basic_id: item.unit_basic_id,
                    item_type: item.item_type,
                    is_optional: true, // Ensure optional items stay optional
                    parent_item_id: newParentId, // Use mapped parent ID
                    qty_basic: item.qty_basic,
                    cost_basic_per_qty: item.cost_basic_per_qty,
                    unit_convert: item.unit_convert,
                    qty_convert: item.qty_convert,
                    cost_per_qty_convert: item.cost_per_qty_convert,
                    note: item.note,
                  };

                  await fetch("/api/recipe-items", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(newItemData),
                  });
                }

                delete (window as any).tempOldItems;
              }
            } catch (error) {
              console.error('Error creating recipe items in final recipe:', error);
            }

            // Update local state
            setRecipes((prev) =>
              prev.map((r) =>
                r.id === editingRecipe.id
                  ? {
                    ...r,
                    id: finalRecipe.id, // Update to new recipe ID
                    menu_id: editMenuId,
                    name: `Resep ${newProduct.name || ""}`, // Always 'Resep {ProductName}'
                    selling_price,
                    modal_plus_head,
                    menu_category_id: editCategoryId || null,
                  }
                  : r
              )
            );

            // Update selected state to point to the new recipe for the new product
            setSelected((prev) => {
              const newSelected = prev?.id === editingRecipe.id
                ? {
                  ...prev,
                  id: finalRecipe.id, // Update to new recipe ID
                  menu_id: editMenuId,
                  name: `Resep ${newProduct.name || ""}`, // Always 'Resep {ProductName}'
                  selling_price,
                  modal_plus_head,
                  menu_category_id: editCategoryId || null,
                }
                : prev;
              return newSelected;
            });

            // Immediately fetch recipe items for the new selected recipe
            fetchRecipeItems(finalRecipe.id);
          }
        }
      } else {
        // Check if category changed (but product remains the same)
        // Get current category from menu (not from recipe)
        const currentMenu = menuList.find(m => m.id === editingRecipe.menu_id);
        const currentCategoryId = currentMenu?.category_id || null;

        console.log('=== CONDITIONAL LOGIC DEBUG ===');
        console.log('editMenuId:', editMenuId);
        console.log('editingRecipe.menu_id:', editingRecipe.menu_id);
        console.log('currentCategoryId:', currentCategoryId);
        console.log('editCategoryId:', editCategoryId);

        // Category changed if: product stays same AND category actually changes
        const categoryChanged =
          editMenuId === editingRecipe.menu_id && // Product stays the same
          currentCategoryId !== editCategoryId && // Category actually changes
          editCategoryId !== null; // New category is selected

        console.log('categoryChanged:', categoryChanged);
        console.log('=== END CONDITIONAL LOGIC DEBUG ===');

        // NEW CONDITION: If menu_id stays the same but other fields changed, update directly
        const menuIdUnchanged = editMenuId === editingRecipe.menu_id;
        const otherFieldsChanged =
          selling_price !== editingRecipe.selling_price ||
          modal_plus_head !== editingRecipe.modal_plus_head ||
          hpp_percent !== editingRecipe.hpp_percent ||
          editingRecipe.total_cost !== null || // User edited total_cost
          editingRecipe.head_cost !== null; // User edited head_cost

        if (menuIdUnchanged && (categoryChanged || otherFieldsChanged)) {
          console.log('=== TAKING PATH: UPDATE RECIPE DIRECTLY ===');
          console.log('menuIdUnchanged:', menuIdUnchanged);
          console.log('categoryChanged:', categoryChanged);
          console.log('otherFieldsChanged:', otherFieldsChanged);
          // Update menu category directly without creating new data
          if (categoryChanged && currentMenu) {
            try {
              const menuUpdateResponse = await fetch("/api/menu", {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  id: editingRecipe.menu_id,
                  menu_category_id: editCategoryId || null,
                }),
              });

              if (!menuUpdateResponse.ok) {
                throw new Error("Gagal mengupdate kategori menu");
              }
            } catch (error) {
              showFeedback('error', "Gagal mengupdate kategori menu");
              setIsSavingRecipe(false);
              return;
            }
          }

          // Update recipe fields directly
          try {
            const recipeUpdateResponse = await fetch("/api/recipe", {
              method: "PUT",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                id: editingRecipe.id,
                name: editingRecipe.name, // Include name
                menu_id: editingRecipe.menu_id, // Include menu_id
                selling_price: selling_price,
                modal_plus_head: modal_plus_head,
                hpp_percent: hpp_percent,
                total_cost: editingRecipe.total_cost, // Use edited value if available
                head_cost: editingRecipe.head_cost, // Use edited value if available
                menu_category_id: editCategoryId || null,
              }),
            });

            if (!recipeUpdateResponse.ok) {
              throw new Error("Gagal mengupdate data resep");
            }

            // Update local state
            setRecipes((prev) =>
              prev.map((r) =>
                r.id === editingRecipe.id
                  ? {
                    ...r,
                    name: editingRecipe.name || r.name, // Keep existing name
                    menu_id: editingRecipe.menu_id, // Keep existing menu_id
                    menu_category_id: editCategoryId || null, // Update menu_category_id
                    selling_price,
                    modal_plus_head,
                    hpp_percent,
                    total_cost: editingRecipe.total_cost || r.total_cost,
                    head_cost: editingRecipe.head_cost || r.head_cost,
                  }
                  : r
              )
            );

            // Update selected state
            setSelected((prev) => {
              if (prev?.id === editingRecipe.id) {
                return {
                  ...prev,
                  name: editingRecipe.name || prev.name, // Keep existing name
                  menu_id: editingRecipe.menu_id, // Keep existing menu_id
                  menu_category_id: editCategoryId || null, // Update menu_category_id
                  selling_price,
                  modal_plus_head,
                  hpp_percent,
                  total_cost: editingRecipe.total_cost || prev.total_cost,
                  head_cost: editingRecipe.head_cost || prev.head_cost,
                };
              }
              return prev;
            });

            showFeedback('success', 'Berhasil mengupdate data resep');

            // Refresh recipe items to ensure data consistency
            if (selected?.id === editingRecipe.id) {
              fetchRecipeItems(editingRecipe.id);
            }

          } catch (error) {
            showFeedback('error', "Gagal mengupdate data resep");
            setIsSavingRecipe(false);
            return;
          }

        } else if (categoryChanged) {
          console.log('=== TAKING PATH: CATEGORY CHANGED ===');
          console.log('categoryChanged:', categoryChanged);

          // STEP 1: Soft delete old menu and create new menu with new category
          const currentProduct = menuList.find(m => m.id === editingRecipe.menu_id);
          if (currentProduct) {

            const newMenuResponse = await fetch("/api/menu", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                unit_id: currentProduct.unit_id || null, // Copy from old menu
                menu_category_id: editCategoryId || null, // New category
                name: currentProduct.name || "", // Copy exact name from old menu (no 'Resep' prefix)
                description: currentProduct.description || null, // Copy from old menu
                image: currentProduct.image || null, // Copy from old menu
              }),
            });

            if (newMenuResponse.ok) {
              const newMenu = await newMenuResponse.json();

              // Soft delete old menu
              try {
                // Try PUT method first (for updating archived field)
                let softDeleteResponse = await fetch("/api/menu", {
                  method: "PUT",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    id: editingRecipe.menu_id,
                    archived: true,
                  }),
                });

                // If PUT fails, try DELETE method
                if (!softDeleteResponse.ok) {
                  softDeleteResponse = await fetch(`/api/menu?id=${editingRecipe.menu_id}`, {
                    method: "DELETE",
                  });
                }

                // If both fail, try POST to archive endpoint
                if (!softDeleteResponse.ok) {
                  softDeleteResponse = await fetch("/api/menu/archive", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      id: editingRecipe.menu_id,
                    }),
                  });
                }

                if (!softDeleteResponse.ok) {
                  const errorData = await softDeleteResponse.json().catch(() => ({}));
                  console.error('All soft delete methods failed for menu:', errorData);
                  console.error('Response status:', softDeleteResponse.status);
                  throw new Error(`Failed to soft delete menu: ${errorData?.error || 'Unknown error'}`);
                }

              } catch (error) {
                console.error('Error soft deleting menu:', error);
                // Continue with the process even if soft delete fails
                // but log the error for debugging
              }

              // STEP 2: Soft delete old recipe and create new recipe with new menu_id
              const newRecipeResponse = await fetch("/api/recipe", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  menu_id: newMenu.id, // New menu_id
                  name: `Resep ${currentProduct.name || ""}`,
                  total_cost: editingRecipe.total_cost,
                  selling_price,
                  head_cost: editingRecipe.head_cost,
                  modal_plus_head,
                  hpp_percent: editingRecipe.hpp_percent,
                }),
              });

              if (newRecipeResponse.ok) {
                const newRecipe = await newRecipeResponse.json();

                // Soft delete old recipe
                await fetch("/api/recipe", {
                  method: "PUT",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    id: editingRecipe.id,
                    archived: true,
                  }),
                });

                // STEP 3: Soft delete old recipe_items and create new ones with new recipe_id
                console.log('=== ABOUT TO START RECIPE ITEMS MIGRATION ===');
                console.log('Editing recipe ID:', editingRecipe.id);

                try {
                  console.log('=== INSIDE TRY BLOCK ===');
                  const itemsResponse = await fetch(`/api/recipe-items?recipe_id=${editingRecipe.id}&source=recipe_page`);
                  console.log('Items response status:', itemsResponse.status);
                  const oldItems = await itemsResponse.json();
                  console.log('=== AFTER FETCHING OLD ITEMS ===');

                  console.log('=== STARTING RECIPE ITEMS MIGRATION ===');
                  console.log('Fetched old recipe items:', oldItems);
                  console.log('Old items count:', oldItems?.length || 0);
                  console.log('Type of oldItems:', typeof oldItems);
                  console.log('Is array?', Array.isArray(oldItems));

                  // Debug: Show all items with is_optional status
                  if (Array.isArray(oldItems) && oldItems.length > 0) {
                    console.log('All items with is_optional status:');
                    try {
                      oldItems.forEach(item => {
                        console.log(`- ${item.item_name}: is_optional = ${item.is_optional}, parent_item_id = ${item.parent_item_id}`);
                      });
                    } catch (error) {
                      console.error('Error in debug loop:', error);
                    }
                  }

                  if (Array.isArray(oldItems) && oldItems.length > 0) {

                    // Soft delete old recipe_items
                    console.log(`Soft deleting ${oldItems.length} recipe items from old recipe ${editingRecipe.id}`);
                    for (const item of oldItems) {
                      console.log('Soft deleting item:', item.id, item.item_name);
                      await fetch("/api/recipe-items", {
                        method: "PUT",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                          id: item.id,
                          archived: true,
                        }),
                      });
                    }

                    console.log(`Creating new recipe items for new recipe ${newRecipe.id}`);
                    // Create new recipe_items with new recipe_id
                    if (!Array.isArray(oldItems) || oldItems.length === 0) {
                      // No recipe_items to migrate
                      console.log('No recipe items to migrate');
                    } else {
                      // Create mapping of old item IDs to new item IDs
                      const itemIdMapping: Record<string, string> = {};

                      // First, create all default items and store the mapping
                      const defaultItems = oldItems.filter(item => !item.is_optional);
                      for (const item of defaultItems) {
                        console.log('Processing default item:', item);
                        console.log('Raw item values:', {
                          id: item.id,
                          item_name: item.item_name,
                          qty_basic: item.qty_basic,
                          cost_basic_per_qty: item.cost_basic_per_qty,
                          qty_convert: item.qty_convert,
                          cost_per_qty_convert: item.cost_per_qty_convert
                        });

                        const recipeItemData: Partial<RecipeItem> = {
                          recipe_id: newRecipe.id,
                          item_id: item.item_id,
                          unit_basic_id: item.unit_basic_id || null, // Handle undefined/null properly
                          item_type: item.item_type || 'RAW_MATERIAL', // Default to RAW_MATERIAL if missing
                          is_optional: item.is_optional || false,
                          parent_item_id: item.parent_item_id && item.parent_item_id !== '' ? item.parent_item_id : null,
                          qty_basic: (item.qty_basic !== null && item.qty_basic !== undefined) ? Number(item.qty_basic) : 0, // Convert to number
                          cost_basic_per_qty: (item.cost_basic_per_qty !== null && item.cost_basic_per_qty !== undefined) ? Number(item.cost_basic_per_qty) : 0, // Convert to number
                          unit_convert: item.unit_convert || null, // Use unit_convert from old item
                          qty_convert: (item.qty_convert !== null && item.qty_convert !== undefined) ? Number(item.qty_convert) : 0, // Convert to number
                          cost_per_qty_convert: (item.cost_per_qty_convert !== null && item.cost_per_qty_convert !== undefined) ? Number(item.cost_per_qty_convert) : 0, // Convert to number
                          note: item.note || null,
                        };

                        console.log('Recipe item data to be sent:', recipeItemData);

                        // Validate required fields before sending
                        if (!recipeItemData.qty_basic || recipeItemData.qty_basic <= 0) {
                          console.error('Invalid qty_basic for item:', item, 'qty_basic:', recipeItemData.qty_basic);
                          continue; // Skip this item if qty_basic is invalid
                        }

                        if (!recipeItemData.item_id) {
                          console.error('Invalid item_id for item:', item, 'item_id:', recipeItemData.item_id);
                          continue; // Skip this item if item_id is invalid
                        }

                        if (!recipeItemData.recipe_id) {
                          console.error('Invalid recipe_id for item:', item, 'recipe_id:', recipeItemData.recipe_id);
                          continue; // Skip this item if recipe_id is invalid
                        }

                        // Special validation: unit_basic_id can be null for some items (like packaging)
                        // But if it's undefined, convert to null
                        if (recipeItemData.unit_basic_id === undefined) {
                          recipeItemData.unit_basic_id = null;
                          console.log('Converted undefined unit_basic_id to null for item:', item.item_name);
                        }

                        console.log('Sending recipe item to API...');

                        const response = await fetch("/api/recipe-items", {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify(recipeItemData),
                        });

                        if (response.ok) {
                          const newItem = await response.json();
                          itemIdMapping[item.id] = newItem.id;
                          console.log(`Created new recipe item: ${newItem.id} for item: ${item.item_name || 'Unknown'}`);
                        } else {
                          console.error('Failed to create recipe item for:', item);
                          const errorData = await response.json();
                          console.error('Error details:', errorData);
                          console.error('Response status:', response.status, response.statusText);
                        }
                      }

                      // Then, create optional items with updated parent_item_id
                      const optionalItems = oldItems.filter(item => item.is_optional);
                      console.log('Filtering for optional items...');
                      console.log('Found optional items:', optionalItems.length, optionalItems.map(item => ({ id: item.id, name: item.item_name, parent_id: item.parent_item_id })));

                      if (optionalItems.length === 0) {
                        console.log('No optional items found in old recipe - skipping optional items creation');
                      }

                      for (const item of optionalItems) {
                        console.log('Processing optional item:', item);

                        // Check if the parent_item_id exists in mapping
                        console.log('Checking parent mapping for item:', item.item_name, 'parent_item_id:', item.parent_item_id);
                        console.log('Available itemIdMapping:', itemIdMapping);

                        const hasValidParent = itemIdMapping.hasOwnProperty(item.parent_item_id || '');
                        let newParentId = hasValidParent ? itemIdMapping[item.parent_item_id || ''] : null;

                        console.log('Parent mapping result:', {
                          hasValidParent,
                          newParentId,
                          originalParentId: item.parent_item_id
                        });

                        console.log('Raw optional item values:', {
                          id: item.id,
                          item_name: item.item_name,
                          qty_basic: item.qty_basic,
                          cost_basic_per_qty: item.cost_basic_per_qty,
                          qty_convert: item.qty_convert,
                          cost_per_qty_convert: item.cost_per_qty_convert,
                          parent_item_id: item.parent_item_id,
                          newParentId: newParentId
                        });

                        // If parent is not found in mapping, try to find a default item with same name
                        if (!hasValidParent && item.parent_item_id) {
                          // First try: Find default item with same name
                          let parentItem = oldItems.find(oldItem =>
                            !oldItem.is_optional &&
                            oldItem.item_name === item.item_name
                          );

                          // Second try: If not found, distribute optional items to available default items
                          if (!parentItem) {
                            const defaultItems = oldItems.filter(oldItem => !oldItem.is_optional);
                            const optionalIndex = optionalItems.findIndex(optItem => optItem.id === item.id);

                            // Distribute optional items evenly across default items
                            const targetDefaultIndex = optionalIndex % defaultItems.length;
                            parentItem = defaultItems[targetDefaultIndex];
                          }

                          if (parentItem && itemIdMapping[parentItem.id]) {
                            newParentId = itemIdMapping[parentItem.id];
                          }
                        }

                        // Copy conversion data from parent item if available
                        const recipeItemData: Partial<RecipeItem> = {
                          recipe_id: newRecipe.id,
                          item_id: item.item_id,
                          unit_basic_id: item.unit_basic_id || null, // Handle undefined/null properly
                          item_type: item.item_type || 'RAW_MATERIAL', // Default to RAW_MATERIAL if missing
                          is_optional: item.is_optional || false,
                          parent_item_id: newParentId, // Use mapped parent ID
                          qty_basic: (item.qty_basic !== null && item.qty_basic !== undefined) ? item.qty_basic : 0, // Explicit null check
                          cost_basic_per_qty: (item.cost_basic_per_qty !== null && item.cost_basic_per_qty !== undefined) ? item.cost_basic_per_qty : 0,
                          unit_convert: item.unit_convert || null, // Use unit_convert from old item
                          qty_convert: (item.qty_convert !== null && item.qty_convert !== undefined) ? item.qty_convert : 0,
                          cost_per_qty_convert: (item.cost_per_qty_convert !== null && item.cost_per_qty_convert !== undefined) ? item.cost_per_qty_convert : 0,
                          note: item.note || null,
                        };

                        if (newParentId) {
                          const parentData = oldItems.find(oldItem =>
                            !oldItem.is_optional &&
                            oldItem.id === item.parent_item_id
                          );

                          if (parentData) {
                            console.log('Copying conversion data from parent:', parentData.item_name, {
                              unit_convert: parentData.unit_convert,
                              qty_convert: parentData.qty_convert,
                              cost_per_qty_convert: parentData.cost_per_qty_convert
                            });

                            // Copy conversion data from parent
                            recipeItemData.unit_convert = parentData.unit_convert || null;
                            recipeItemData.qty_convert = parentData.qty_convert || 0;
                            recipeItemData.cost_per_qty_convert = parentData.cost_per_qty_convert || 0;
                          } else {
                            console.warn('No parent data found for optional item:', item.item_name, 'with parent_item_id:', item.parent_item_id);
                          }
                        } else {
                          console.warn('No valid parent found for optional item:', item.item_name, 'parent_item_id:', item.parent_item_id, 'newParentId:', newParentId);
                        }

                        // Validate required fields before sending
                        if (!recipeItemData.qty_basic || recipeItemData.qty_basic <= 0) {
                          console.error('Invalid qty_basic for optional item:', item, 'qty_basic:', recipeItemData.qty_basic);
                          continue; // Skip this item if qty_basic is invalid
                        }

                        if (!recipeItemData.item_id) {
                          console.error('Invalid item_id for optional item:', item, 'item_id:', recipeItemData.item_id);
                          continue; // Skip this item if item_id is invalid
                        }

                        if (!recipeItemData.recipe_id) {
                          console.error('Invalid recipe_id for optional item:', item, 'recipe_id:', recipeItemData.recipe_id);
                          continue; // Skip this item if recipe_id is invalid
                        }

                        // Special validation: unit_basic_id can be null for some items (like packaging)
                        // But if it's undefined, convert to null
                        if (recipeItemData.unit_basic_id === undefined) {
                          recipeItemData.unit_basic_id = null;
                          console.log('Converted undefined unit_basic_id to null for item:', item.item_name);
                        }

                        console.log('Optional recipe item data to be sent:', recipeItemData);
                        console.log('Sending optional recipe item to API...');

                        const response = await fetch("/api/recipe-items", {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify(recipeItemData),
                        });

                        if (response.ok) {
                          console.log(`Created new optional recipe item for: ${item.item_name || 'Unknown'}`);
                        } else {
                          console.error('Failed to create optional recipe item for:', item);
                          const errorData = await response.json();
                          console.error('Error details:', errorData);
                          console.error('Response status:', response.status, response.statusText);
                        }
                      }
                    }
                  }
                } catch (error) {
                  console.error('Error migrating recipe items for category change:', error);
                }

                // Update local state
                setRecipes((prev) =>
                  prev.map((r) =>
                    r.id === editingRecipe.id
                      ? { ...r, archived: true }
                      : r.id === newRecipe.id
                        ? {
                          ...r,
                          id: newRecipe.id,
                          menu_id: newMenu.id,
                          menu_name: currentProduct.name,
                          name: `Resep ${currentProduct.name || ""}`,
                          selling_price,
                          modal_plus_head,
                          menu_category_id: editCategoryId || null,
                          category_name: menuCategories.find((c) => c.id === editCategoryId)?.name || null,
                        }
                        : r
                  )
                );

                // Update menuList in local state
                setMenuList((prev) =>
                  prev.map((m) =>
                    m.id === editingRecipe.menu_id
                      ? { ...m, archived: true }
                      : m.id === newMenu.id
                        ? {
                          ...m,
                          id: newMenu.id,
                          menu_category_id: editCategoryId || null,
                          category_name: menuCategories.find((c) => c.id === editCategoryId)?.name || null,
                        }
                        : m
                  )
                );

                // Update selected state to point to the new recipe
                setSelected((prev) => {
                  const newSelected = prev?.id === editingRecipe.id
                    ? {
                      ...prev,
                      id: newRecipe.id,
                      menu_id: newMenu.id,
                      menu_name: currentProduct.name,
                      name: `Resep ${currentProduct.name || ""}`,
                      selling_price,
                      modal_plus_head,
                      menu_category_id: editCategoryId || null,
                      category_name: menuCategories.find((c) => c.id === editCategoryId)?.name || null,
                    }
                    : prev;
                  // console.log('Selected recipe updated to:', newSelected?.id);
                  return newSelected;
                });

                // Update editingRecipe to point to new recipe
                setEditingRecipe(prev => prev ? {
                  ...prev,
                  id: newRecipe.id,
                  menu_id: newMenu.id,
                  menu_name: currentProduct.name,
                  menu_category_id: editCategoryId || null,
                  category_name: menuCategories.find((c) => c.id === editCategoryId)?.name || null,
                } : null);

                // Update editMenuId to point to new menu
                setEditMenuId(newMenu.id);

                // Immediately fetch recipe items for the new selected recipe
                fetchRecipeItems(newRecipe.id);
              }
            }
          }
        } else {
          // Normal update (no category change)
          // Ensure recipe name follows 'Resep {ProductName}' format
          const selectedProduct = editMenuId ? menuList.find(m => m.id === editMenuId) : null;
          const expectedName = selectedProduct ? `Resep ${selectedProduct.name || ""}` : editingRecipe.name;

          // IMPORTANT: Only call API if NOT a category change scenario
          // If we reach here, it means category change was not detected, so safe to proceed
          const body = {
            id: editingRecipe.id,
            menu_id: editMenuId || null,
            name: expectedName, // Always use correct format
            total_cost: editingRecipe.total_cost,
            selling_price,
            head_cost: editingRecipe.head_cost,
            modal_plus_head,
            hpp_percent,
            menu_category_id: editCategoryId || null,
          };

          const res = await fetch("/api/recipe", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
          });

          const json = await res.json();
          if (!res.ok) throw new Error(json?.error || "Gagal mengubah resep");

          const selectedMenu = editMenuId ? menuList.find((m) => m.id === editMenuId) : null;

          // Update list di client
          setRecipes((prev) =>
            prev.map((r) =>
              r.id === editingRecipe.id
                ? {
                  ...r,
                  menu_id: editMenuId || null,
                  menu_name: selectedMenu?.name ?? r.menu_name,
                  name: expectedName, // Update with correct format
                  selling_price,
                  hpp_percent: editingRecipe.hpp_percent,
                  category_name:
                    editCategoryId && menuCategories.find((c) => c.id === editCategoryId)?.name
                }
                : r
            )
          );
        }
      }

      // Clear original data and exit edit mode
      setOriginalRecipeData(null);
      cancelEditRecipe();

      // Refresh all data to reflect changes immediately
      await Promise.all([
        loadDropdownData(), // Refresh menu, categories, units, items
        fetchRecipes(),     // Refresh recipes list
      ]);

      // If we have a selected recipe, refresh its items too
      if (selected?.id) {
        await fetchRecipeItems(selected.id);
      }

      // Success feedback
      showFeedback('success', 'Resep berhasil diperbarui');

    } catch (e: any) {
      console.error("Error saving recipe:", e);
      showFeedback('error', e?.message || "Gagal menyimpan resep. Silakan coba lagi.");
    } finally {
      setIsSavingRecipe(false);
    }
  };

  const fetchRecipeItems = async (recipe_id: string) => {
    try {
      setItemsLoading(true);
      const apiUrl = `/api/recipe-items?recipe_id=${encodeURIComponent(recipe_id)}&source=recipe_page&include_archived=true`;
      const res = await fetch(apiUrl);
      const json = await res.json();

      if (!res.ok) {
        console.error('API Error:', json);
        throw new Error(json?.error || "Gagal memuat bahan resep");
      }

      const itemsData = Array.isArray(json) ? json : [];
      // Filter out archived items for UI
      const activeItems = itemsData.filter(item => !item.archived);
      setItems(activeItems);
    } catch (e) {
      console.error('Error fetching recipe items:', e);
      setItems([]);
    } finally {
      setItemsLoading(false);
    }
  };

  useEffect(() => {
    fetchRecipes();
  }, []);

  useEffect(() => {
    if (detailOpen && selected?.id) {
      fetchRecipeItems(selected.id);
    }
  }, [detailOpen, selected?.id]);

  // Form validation function
  const isFormValid = () => {
    // Required fields
    if (!newItem.item_id || !newItem.unit_basic_id || !newItem.item_type) {
      return false;
    }

    // If optional, parent_item_id is required
    if (newItem.is_optional && !newItem.parent_item_id) {
      return false;
    }

    // Numeric fields
    if (!newItem.qty_basic || !newItem.qty_convert || !newItem.unit_convert || !newItem.cost_per_qty_convert) {
      return false;
    }

    // For edit mode, check if there are actual changes
    if (editingItemId && !hasEditChanges) {
      return false;
    }

    return true;
  };

  // Reset form function
  const resetForm = () => {
    setNewItem({
      item_id: "",
      unit_basic_id: "",
      item_type: 'RAW_MATERIAL',
      is_optional: false,
      parent_item_id: "",
      qty_basic: "",
      cost_basic_per_qty: "",
      unit_convert: "",
      qty_convert: "",
      cost_per_qty_convert: "",
      note: ""
    });
    setEditingItemId(null);
    setOriginalEditItem(null);
    setEnableAutoConversion(true); // Aktifkan kembali konversi otomatis
    setItemSearchQuery("");
    setShowItemDropdown(false);
    // Reset mobile visibility
    setShowMobileForm(true);
    setShowMobileTable(true);
  };

  // Show feedback message
  const showFeedback = (status: 'success' | 'error', message: string) => {
    setSubmitStatus(status);
    setSubmitMessage(message);
    setTimeout(() => {
      setSubmitStatus('idle');
      setSubmitMessage('');
    }, 2000);
  };
  const loadDropdownData = async () => {
    try {
      const [bahanRes, unitRes, categoryRes, productRes] = await Promise.all([
        fetch(`/api/items`),
        fetch(`/api/unit`),
        fetch(`/api/menu-category`),
        fetch(`/api/menu`), // This should return menu with menu_category relation
      ]);
      const bahanJson = await bahanRes.json().catch(() => []);
      const unitJson = await unitRes.json().catch(() => []);
      const categoryJson = await categoryRes.json().catch(() => []);
      const productJson = await productRes.json().catch(() => []);

      // /api/items mengembalikan array item data, map ke tipe Bahan yang dipakai dropdown
      const bahanData = Array.isArray(bahanJson)
        ? bahanJson.map((b: any) => ({
          id: b.id,
          nama_bahan: b.name ?? "",
          unit_id: b.unit_id || null,
          stn: b.unit_name || null,
          sku: b.sku || null,
          item_category_id: b.item_category_id || null,
        }))
        : [];

      setBahanList(bahanData);
      setUnitList(Array.isArray(unitJson) ? unitJson : []);
      setMenuCategories(Array.isArray(categoryJson) ? categoryJson : []);

      // Handle different API response formats for menu with menu_category relation
      let productsData = [];
      if (Array.isArray(productJson)) {
        // Map API response to correct format - API returns menu_category_id, we need category_id
        productsData = productJson.map((p: any) => ({
          id: p.id,
          name: p.name || "",
          selling_price: null, // Menu doesn't have selling_price, recipe does
          modal_plus_head: null, // Menu doesn't have modal_plus_head, recipe does
          category_id: p.menu_category_id || null, // Map menu_category_id to category_id
          category_name: p.category_name || null,
          unit_id: p.unit_id || null,
          description: p.description || null,
          image: p.image || null,
        }));
      } else if (productJson?.data && Array.isArray(productJson.data)) {
        productsData = productJson.data;
      } else if (productJson?.menus && Array.isArray(productJson.menus)) {
        productsData = productJson.menus.map((p: any) => ({
          id: p.id,
          name: p.name || "", // Use menu.name from API
          selling_price: null, // Menu doesn't have selling_price, recipe does
          modal_plus_head: null, // Menu doesn't have modal_plus_head, recipe does
          category_id: p.menu_category_id || null, // Use menu.menu_category_id
          category_name: p.category_name || null, // Use joined category_name
          unit_id: p.unit_id || null, // Include unit_id from menu
          description: p.description || null, // Include description from menu
          image: p.image || null, // Include image from menu
        }));
      }

      setMenuList(productsData);
    } catch { }
  };

  useEffect(() => {
    // load dropdown data
    loadDropdownData();

    // Fetch item categories and recipe item category settings
    fetchItemCategories();
  }, []);

  // Update menuList when recipes change (for fallback)
  useEffect(() => {
    if (menuList.length === 0 && recipes.length > 0) {
      const productsData = recipes.map((r: any) => ({
        id: r.menu_id,
        name: r.name,
        selling_price: r.selling_price || null,
        modal_plus_head: r.total_cost || null,
        category_id: null,
        category_name: null,
      }));

      setMenuList(
        productsData.map((p: any) => ({
          id: p.id,
          name: p.product_name ?? p.name ?? "",
          selling_price: p.selling_price || null,
          modal_plus_head: p.modal_plus_head || null,
          category_id: p.category_id || null,
          category_name: p.category_name || null,
        }))
      );
    }
  }, [recipes, menuList.length]);

  const createRecipe = async () => {
    // Prevent spam clicks
    if (isCreatingRecipe) return;

    // Validasi semua field harus terisi
    if (!newMenuId || !newRecipeName || !newSellingPrice || !newModalPlusHead ||
      !newHppPercent || !newTotalCost || !newHeadCost || !newCategoryId) {
      showFeedback('error', 'Mohon lengkapi semua field yang diperlukan');
      return;
    }

    // Ensure recipe name follows 'Resep {ProductName}' format
    const selectedProduct = menuList.find(m => m.id === newMenuId);
    const expectedName = `Resep ${selectedProduct?.name || ""}`;
    if (newRecipeName.trim() !== expectedName) {
      showFeedback('error', `Nama resep harus mengikuti format: ${expectedName}`);
      return;
    }

    // Cek apakah produk sudah memiliki recipe dengan data lengkap
    const existingRecipe = recipes.find((r) => r.menu_id === newMenuId);
    if (existingRecipe) {
      // Cek apakah kolom-kolom penting sudah terisi
      const hasCompleteData =
        existingRecipe.name !== null &&
        existingRecipe.name !== undefined &&
        existingRecipe.name.trim() !== '' &&
        existingRecipe.total_cost !== null &&
        existingRecipe.total_cost !== undefined &&
        existingRecipe.head_cost !== null &&
        existingRecipe.head_cost !== undefined &&
        existingRecipe.hpp_percent !== null &&
        existingRecipe.hpp_percent !== undefined;

      if (hasCompleteData) {
        showFeedback('error', 'Produk ini sudah memiliki recipe lengkap');
        return;
      }
      // Jika ada recipe tapi data kosong, lanjutkan update
    }

    // Prevent spam clicks and show loading
    setIsCreatingRecipe(true);
    setSubmitStatus('loading');
    setSubmitMessage('Menambahkan resep...');

    const menu_id = newMenuId;
    const name = newRecipeName.trim();
    const selling_price = Number(newSellingPrice) || null;
    const modal_plus_head = Number(newModalPlusHead) || null;
    const hpp_percent = Number(newHppPercent) || null;
    const total_cost = Number(newTotalCost) || null;
    const head_cost = Number(newHeadCost) || null;
    const category_id = newCategoryId || null;

    try {
      const res = await fetch("/api/recipe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          menu_id,
          name,
          selling_price,
          modal_plus_head,
          hpp_percent,
          total_cost,
          head_cost,
          category_id
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || "Gagal membuat resep");

      // Reset all form fields
      setNewMenuId("");
      setNewRecipeName("");
      setNewSellingPrice("");
      setNewModalPlusHead("");
      setNewHppPercent("");
      setNewTotalCost("");
      setNewHeadCost("");
      setNewCategoryId("");

      await fetchRecipes();
      setSelected(json);

      // Success feedback
      showFeedback('success', 'Resep berhasil ditambahkan');

    } catch (e: any) {
      console.error("Error creating recipe:", e);
      showFeedback('error', e?.message || "Gagal membuat resep. Silakan coba lagi.");
    } finally {
      setIsCreatingRecipe(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!pendingDelete || isDeletingRecipe) return;
    const id = pendingDelete.id;

    // Prevent spam clicks
    setIsDeletingRecipe(true);
    setSubmitStatus('loading');
    setSubmitMessage('Menghapus resep...');

    try {
      // STEP 1: Create new recipe for the same product with selling_price and modal_plus_head from deleted recipe
      if (pendingDelete.menu_id && pendingDelete.selling_price && pendingDelete.modal_plus_head) {
        console.log('Creating new recipe for product after delete:', pendingDelete.menu_id);
        const newRecipeResponse = await fetch("/api/recipe", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            menu_id: pendingDelete.menu_id,
            name: `Resep ${menuList.find(m => m.id === pendingDelete.menu_id)?.name || ""}`,
            selling_price: pendingDelete.selling_price,
            modal_plus_head: pendingDelete.modal_plus_head,
            // Other fields set to null/empty
            total_cost: null,
            head_cost: null,
            hpp_percent: null,
          }),
        });

        if (newRecipeResponse.ok) {
          console.log('Successfully created new recipe for product after delete');
        } else {
          console.error('Failed to create new recipe for product after delete');
        }
      }

      // STEP 2: Soft delete the original recipe
      const deleteResponse = await fetch("/api/recipe", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });

      if (!deleteResponse.ok) {
        const errorData = await deleteResponse.json();
        throw new Error(errorData?.error || "Gagal menghapus resep");
      }

      // Update local state
      setRecipes((prev) => prev.filter((r) => r.id !== id));
      setItems([]);
      setSelected((prev) => (prev?.id === id ? null : prev));
      if (!selected || selected.id === id) {
        // reload list to get latest totals/order
        fetchRecipes();
        // Also reload menuList to update available products
        loadDropdownData();
      }

      // Success feedback
      showFeedback('success', 'Resep berhasil dihapus');

    } catch (e: any) {
      showFeedback('error', e?.message || "Gagal menghapus resep");
    } finally {
      setIsDeletingRecipe(false);
      setPendingDelete(null);
    }
  };

  const addItem = async () => {
    if (!selected?.id) return;

    // Validate form
    if (!isFormValid()) {
      const errorMessage = editingItemId && !hasEditChanges
        ? 'Tidak ada perubahan data untuk disimpan'
        : 'Mohon lengkapi semua field yang required';
      showFeedback('error', errorMessage);
      return;
    }

    // Prevent spam clicks
    if (isSubmitting) return;

    setIsSubmitting(true);
    setSubmitStatus('loading');
    setSubmitMessage('Memproses...');

    try {
      // Get unit information for conversion
      const basicUnit = unitList.find(u => u.id === newItem.unit_basic_id)?.code?.toLowerCase();
      const convertUnit = unitList.find(u => u.id === newItem.unit_convert)?.code?.toLowerCase();

      // Calculate proper converted values based on unit relationship
      let finalQtyConvert = null;
      let finalCostPerQtyConvert = null;

      if (newItem.qty_basic && basicUnit && convertUnit) {
        const basicQty = parseFloat(newItem.qty_basic);
        const convertedQty = convertQuantity(basicQty, basicUnit, convertUnit);

        if (convertedQty !== null) {
          finalQtyConvert = convertedQty;

          // Calculate converted price
          if (newItem.cost_basic_per_qty) {
            const basicPrice = parseFloat(newItem.cost_basic_per_qty.replace(/[^\d]/g, ''));

            // Special case: gr to kg conversion - multiply by 1000
            if (basicUnit === 'gr' && convertUnit === 'kg') {
              finalCostPerQtyConvert = basicPrice * 1000;
            } else {
              // Regular conversion: price per converted unit
              finalCostPerQtyConvert = basicPrice / convertedQty * basicQty;
            }
          }
        }
      }

      const payload = {
        recipe_id: selected.id,
        item_id: newItem.item_id,
        unit_basic_id: newItem.unit_basic_id,
        item_type: newItem.item_type,
        is_optional: newItem.is_optional,
        parent_item_id: newItem.parent_item_id || null,
        qty_basic: newItem.qty_basic ? Number(newItem.qty_basic) : null,
        cost_basic_per_qty: newItem.cost_basic_per_qty ? Number(newItem.cost_basic_per_qty.replace(/[^\d]/g, '')) : null,
        unit_convert: newItem.unit_convert,
        qty_convert: finalQtyConvert, // Use calculated converted quantity
        cost_per_qty_convert: finalCostPerQtyConvert, // Use calculated converted price
        note: newItem.note || null,
      } as any;

      // Check if editing and unit has changed - if so, create versioning
      if (editingItemId && originalEditItem) {
        const unitBasicChanged = originalEditItem.unit_basic_id !== newItem.unit_basic_id;
        const unitConvertChanged = originalEditItem.unit_convert !== newItem.unit_convert;

        if (unitBasicChanged || unitConvertChanged) {
          // Show confirmation dialog
          const confirmMessage = unitBasicChanged && unitConvertChanged
            ? "Anda mengubah Satuan Dasar dan Satuan Konversi. Ini akan membuat versi baru dan mengarsipkan data lama. Lanjutkan?"
            : unitBasicChanged
              ? "Anda mengubah Satuan Dasar. Ini akan membuat versi baru dan mengarsipkan data lama. Lanjutkan?"
              : "Anda mengubah Satuan Konversi. Ini akan membuat versi baru dan mengarsipkan data lama. Lanjutkan?";

          if (!confirm(confirmMessage)) {
            setIsSubmitting(false);
            return;
          }

          // Soft delete old version first
          console.log('Unit changed, creating version...');
          try {
            const softDeleteRes = await fetch("/api/recipe-items", {
              method: "PUT",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                id: editingItemId,
                archived: true
              }),
            });

            if (!softDeleteRes.ok) {
              throw new Error("Gagal mengarsipkan data lama");
            }

            console.log('Old version archived successfully');

            // Create new version (treat as POST)
            const method = "POST";
            const body = payload;

            const res = await fetch("/api/recipe-items", {
              method,
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(body),
            });
            const json = await res.json();
            if (!res.ok) throw new Error(json?.error || "Gagal membuat versi baru");

            // Success feedback
            showFeedback('success', 'Satuan berhasil diubah, versi baru dibuat');

            // Reset form and refresh
            resetForm();
            fetchRecipeItems(selected.id);
            return; // Exit early since we handled it differently

          } catch (e: any) {
            showFeedback('error', e?.message || "Gagal membuat versi baru");
            setIsSubmitting(false);
            return;
          }
        }
      }

      const method = editingItemId ? "PUT" : "POST";
      const body = editingItemId ? { ...payload, id: editingItemId } : payload;

      const res = await fetch("/api/recipe-items", {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || "Gagal menambah bahan");

      // Success feedback
      const message = editingItemId ? "Bahan berhasil diperbarui" : "Bahan berhasil ditambahkan";
      showFeedback('success', message);

      // Reset form and refresh
      resetForm();
      fetchRecipeItems(selected.id);
    } catch (e: any) {
      showFeedback('error', e?.message || "Terjadi kesalahan");
    } finally {
      setIsSubmitting(false);
    }
  };

  const deleteItem = async (id: string) => {
    // Check if item is currently being edited
    if (editingItemId === id) {
      const confirmMessage = "Item ini sedang diedit. Apakah Anda yakin ingin menghapusnya? Perubahan yang belum disimpan akan hilang.";
      if (!confirm(confirmMessage)) {
        return;
      }
    }

    // Check if deleting a default item with optional children
    const itemToDelete = items.find(item => item.id === id);
    if (itemToDelete && !itemToDelete.is_optional) {
      const optionalChildren = items.filter(item =>
        item.parent_item_id === id &&
        item.is_optional &&
        !item.archived
      );

      if (optionalChildren.length > 0) {
        const confirmMessage = `Item "${itemToDelete.item_name}" memiliki ${optionalChildren.length} item optional terkait. Menghapus item ini juga akan menghapus semua item optional terkait. Apakah Anda yakin?`;
        if (!confirm(confirmMessage)) {
          return;
        }
      }
    }

    // Store the item ID for retry functionality
    setPendingDeleteItemId(id);

    // Execute delete
    executeDeleteItem(id);
  };

  const executeDeleteItem = async (id: string) => {
    // Show loading overlay
    setSubmitStatus('loading');
    setSubmitMessage('Menghapus Item Recipe...');

    try {
      // Find all child items that have parent_item_id = this item
      const childItems = items.filter(item =>
        item.parent_item_id === id &&
        !item.archived
      );

      // First, delete all child items (hard delete)
      for (const child of childItems) {
        const deleteRes = await fetch("/api/recipe-items", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: child.id }),
        });

        if (!deleteRes.ok) {
          const errorData = await deleteRes.json();
          throw new Error(`Gagal menghapus child item: ${errorData?.error || 'Unknown error'}`);
        }
      }

      // Update message to reflect cascade delete
      if (childItems.length > 0) {
        setSubmitMessage(`Menghapus Item Recipe dan ${childItems.length} item terkait...`);
      }

      // Then delete the main item (hard delete)
      const res = await fetch("/api/recipe-items", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: id }),
      });

      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData?.error || "Gagal menghapus data");
      }

      // Success feedback
      const deletedItem = items.find(item => item.id === id);

      if (childItems.length > 0) {
        showFeedback('success', `Berhasil menghapus ${deletedItem?.item_name} dan ${childItems.length} item terkait`);
      } else {
        showFeedback('success', 'Berhasil menghapus data');
      }

      // If deleted item was being edited, reset form
      if (editingItemId === id) {
        resetForm();
      }

      // Refresh items list
      if (selected) {
        fetchRecipeItems(selected.id);
      }

      setSubmitStatus('success');
      setSubmitMessage('Item Recipe berhasil dihapus');
      setPendingDeleteItemId(null);

      // Reset status after delay
      setTimeout(() => {
        setSubmitStatus('idle');
        setSubmitMessage('');
      }, 2000);

    } catch (error: any) {
      console.error('Error deleting recipe item:', error);
      setSubmitStatus('error');
      setSubmitMessage(error?.message || 'Gagal menghapus item recipe');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Manajemen Resep</h2>
        <div className="flex gap-2">
          <button
            onClick={handleDownloadTemplate}
            className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
          >
            Download Template
          </button>
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileUpload}
            accept=".xlsx, .xls"
            className="hidden"
          />
          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={isImporting}
            className={`px-4 py-2 text-sm font-medium text-white bg-green-600 rounded-lg hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-green-500 ${isImporting ? 'opacity-75 cursor-not-allowed' : ''}`}
          >
            {isImporting ? 'Importing...' : 'Import Excel'}
          </button>
          <button
            onClick={handleExportExcel}
            className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
          >
            Export Excel
          </button>
        </div>
      </div>

      {/* Form Input Data Recipe */}
      <div className="bg-white rounded-lg border border-[#e6eef7] p-3 sm:p-4">
        <div className="flex items-center justify-between mb-5">
          <div className="font-semibold text-md">Tambah Resep Baru</div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {/* 1. Pilih Produk */}
          <div>
            <label className="block text-sm font-medium mb-1">Pilih Produk</label>
            <select
              className="w-full border rounded px-3 h-10 text-sm"
              value={newMenuId}
              onChange={(e) => handleProductSelect(e.target.value)}
              disabled={loading}
            >
              <option value="">{getPlaceholderText()}</option>
              {getAvailableProducts().map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </div>

          {/* 2. Nama Recipe */}
          <div>
            <label className="block text-sm font-medium mb-1">Nama Recipe</label>
            <input
              type="text"
              value={newRecipeName}
              onChange={(e) => setNewRecipeName(e.target.value)}
              className="w-full border rounded px-3 h-10 text-sm"
              placeholder="Masukkan nama recipe"
            />
          </div>

          {/* 3. Harga Jual */}
          <div>
            <label className="block text-sm font-medium mb-1">Harga Jual</label>
            <input
              type="text"
              value={newSellingPrice ? formatCurrency(Number(newSellingPrice)) : "Rp. 0"}
              onChange={(e) => {
                const value = e.target.value;
                // Only allow numbers, dots, and comma
                const cleanValue = value.replace(/[^0-9.,]/g, '');
                // Remove "Rp. " and dots for storage, then convert to number
                const numericValue = cleanValue.replace(/Rp\.\s*/g, '').replace(/\./g, '');
                setNewSellingPrice(numericValue);
              }}
              className={`w-full border rounded px-3 h-10 text-sm ${!newSellingPrice && newMenuId ? 'border-red-300 focus:border-red-500' : ''
                }`}
              placeholder={newMenuId ? "Masukkan harga jual" : "Rp. 0"}
            />
            {!newSellingPrice && newMenuId && (
              <div className="text-xs text-red-500 mt-1">{getNewRecipeFieldPlaceholder('newSellingPrice')}</div>
            )}
          </div>

          {/* 4. Total Harga */}
          <div>
            <label className="block text-sm font-medium mb-1">Harga Total Takaran</label>
            <input
              type="text"
              value={newTotalCost ? formatCurrency(Number(newTotalCost)) : "Rp. 0"}
              onChange={(e) => {
                const value = e.target.value;
                // Only allow numbers, dots, and comma
                const cleanValue = value.replace(/[^0-9.,]/g, '');
                // Remove "Rp. " and dots for storage, then convert to number
                const numericValue = cleanValue.replace(/Rp\.\s*/g, '').replace(/\./g, '');
                setNewTotalCost(numericValue);
              }}
              className={`w-full border rounded px-3 h-10 text-sm ${!newTotalCost && newMenuId ? 'border-red-300 focus:border-red-500' : ''
                }`}
              placeholder={newMenuId ? "Masukkan total harga" : "Rp. 0"}
            />
            {!newTotalCost && newMenuId && (
              <div className="text-xs text-red-500 mt-1">{getNewRecipeFieldPlaceholder('newTotalCost')}</div>
            )}
          </div>

          {/* 5. Harga Modal + Head */}
          <div>
            <label className="block text-sm font-medium mb-1">Modal + Head</label>
            <input
              type="text"
              value={newModalPlusHead ? formatCurrency(Number(newModalPlusHead)) : "Rp. 0"}
              className={`w-full border rounded px-3 h-10 text-sm bg-gray-100 ${!newModalPlusHead && newMenuId ? 'border-red-300 focus:border-red-500' : ''
                }`}
              placeholder={newMenuId ? "Masukkan harga modal" : "Rp. 0"}
            />
            {!newModalPlusHead && newMenuId && (
              <div className="text-xs text-red-500 mt-1">{getNewRecipeFieldPlaceholder('newModalPlusHead')}</div>
            )}
            {newTotalCost && newHeadCost && (
              <div className="text-xs text-gray-500 mt-1">Di Buat Otomatis</div>
            )}
          </div>

          {/* 6. HPP % */}
          <div>
            <label className="block text-sm font-medium mb-1">HPP %</label>
            <input
              type="text"
              value={newHppPercent || "0"}
              className={`w-full border rounded px-3 h-10 text-sm bg-gray-100 ${!newHppPercent && newMenuId ? 'border-red-300 focus:border-red-500' : ''
                }`}
              placeholder={newMenuId ? "Masukkan HPP %" : "0"}
            />
            {!newHppPercent && newMenuId && (
              <div className="text-xs text-red-500 mt-1">{getNewRecipeFieldPlaceholder('newHppPercent')}</div>
            )}
            {newModalPlusHead && newSellingPrice && (
              <div className="text-xs text-gray-500 mt-1">Di Buat Otomatis</div>
            )}
          </div>

          {/* 7. Head Harga */}
          <div>
            <label className="block text-sm font-medium mb-1">Harga Head</label>
            <input
              type="text"
              value={newHeadCost ? formatCurrency(Number(newHeadCost)) : "Rp. 0"}
              className={`w-full border rounded px-3 h-10 text-sm bg-gray-100 ${!newHeadCost && newMenuId ? 'border-red-300 focus:border-red-500' : ''
                }`}
              placeholder={newMenuId ? "Masukkan head harga" : "Rp. 0"}
            />
            {!newHeadCost && newMenuId && (
              <div className="text-xs text-red-500 mt-1">{getNewRecipeFieldPlaceholder('newHeadCost')}</div>
            )}
            {newTotalCost && (
              <div className="text-xs text-gray-500 mt-1">Di Buat Otomatis</div>
            )}
          </div>

          {/* 8. Kategori */}
          <div>
            <label className="block text-sm font-medium mb-1">Kategori</label>
            <input
              type="text"
              readOnly
              className={`w-full border rounded px-3 h-10 text-sm bg-gray-100 ${!newCategoryId && newMenuId ? 'border-red-300 focus:border-red-500' : ''
                }`}
              value={newCategoryId ? menuCategories.find(c => c.id === newCategoryId)?.name || '' : ''}
              placeholder="Kategori akan terisi otomatis"
              onChange={() => { }}
            />
            {!newCategoryId && newMenuId && (
              <div className="text-xs text-red-500 mt-1">{getNewRecipeFieldPlaceholder('newCategoryId')}</div>
            )}
            <div className="text-xs text-gray-500 mt-1">Field ini hanya bisa di ubah di halaman Produk</div>
          </div>
        </div>

        {/* Validation Message */}
        {newMenuId && !isNewRecipeFormValid && (
          <div className="mt-4 p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
            <div className="text-sm text-yellow-800">
              <div className="font-medium mb-1">Mohon lengkapi semua field yang diperlukan:</div>
              <ul className="list-disc list-inside text-xs space-y-1">
                {!newRecipeName && <li>Nama recipe</li>}
                {!newSellingPrice && <li>Harga jual</li>}
                {!newModalPlusHead && <li>Harga modal</li>}
                {!newHppPercent && <li>HPP %</li>}
                {!newTotalCost && <li>Total harga</li>}
                {!newHeadCost && <li>Head harga</li>}
                {!newCategoryId && <li>Kategori</li>}
              </ul>
            </div>
          </div>
        )}

        <div className="mt-4 flex justify-end">
          <button
            onClick={createRecipe}
            className={`px-6 h-10 rounded font-medium transition-colors ${!isNewRecipeFormValid || isCreatingRecipe
              ? 'bg-gray-400 text-gray-200 cursor-not-allowed'
              : 'bg-[#1283e3] text-white hover:bg-blue-600'
              }`}
            disabled={!isNewRecipeFormValid || isCreatingRecipe}
          >
            {isCreatingRecipe ? (
              <span className="flex items-center gap-2">
                <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                </svg>
                Menambahkan...
              </span>
            ) : (
              'Tambah Resep'
            )}
          </button>
        </div>
      </div>

      {/* Tabel Daftar */}
      <div className="bg-white rounded-lg border border-[#e6eef7] p-3 sm:p-4">
        <div className="flex items-center justify-between mb-3">
          <div className="font-semibold">Daftar Resep</div>
          <div className="flex items-center gap-2">
            <input
              type="text"
              placeholder="Cari Recipe..."
              className="text-gray-500 font-semibold border border-[#848c95] rounded px-3 py-2 text-sm w-64 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-colors"
              value={searchFilter}
              onChange={(e) => setSearchFilter(e.target.value)}
            />
            {selectedRecipeIds.size > 0 && (
              <button
                onClick={handleBulkDelete}
                className="flex items-center gap-1 px-3 py-2 text-sm font-medium text-white bg-red-600 rounded-lg hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500 transition-all"
              >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                </svg>
                Hapus ({selectedRecipeIds.size})
              </button>
            )}
          </div>
        </div>
        <div className="overflow-x-auto border border-[#e6eef7] rounded-lg">
          <div className="min-w-[1200px]">
            <table className="w-full text-sm">
              <thead className="bg-[#4973c6] sticky top-0 z-10">
                <tr>
                  <th className="text-center text-white font-semibold p-3 border-r border-[#e6eef7] w-[4%] min-w-[50px]">
                    <input
                      type="checkbox"
                      className="w-4 h-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                      checked={filteredRecipes.length > 0 && selectedRecipeIds.size === filteredRecipes.length}
                      onChange={handleSelectAll}
                    />
                  </th>
                  <th className="text-center text-white font-semibold p-3 border-r border-[#e6eef7] w-[4%] min-w-[60px]">No</th>
                  <th className="text-center text-white font-semibold p-3 border-r border-[#e6eef7] w-[12%] min-w-[150px]">Produk</th>
                  <th className="text-center text-white font-semibold p-3 border-r border-[#e6eef7] w-[12%] min-w-[150px]">Nama Recipe</th>
                  <th className="text-center text-white font-semibold p-3 border-r border-[#e6eef7] w-[10%] min-w-[120px]">Harga Jual</th>
                  <th className="text-center text-white font-semibold p-3 border-r border-[#e6eef7] w-[8%] min-w-[100px]">Total Harga</th>
                  <th className="text-center text-white font-semibold p-3 border-r border-[#e6eef7] w-[10%] min-w-[120px]">Modal + Head</th>
                  <th className="text-center text-white font-semibold p-3 border-r border-[#e6eef7] w-[10%] min-w-[120px]">Head Harga</th>
                  <th className="text-center text-white font-semibold p-3 border-r border-[#e6eef7] w-[8%] min-w-[100px]">HPP %</th>
                  <th className="text-center text-white font-semibold p-3 border-r border-[#e6eef7] w-[12%] min-w-[150px]">Kategori</th>
                  <th className="text-center text-white font-semibold p-3 w-[14%] min-w-[180px]">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {filteredRecipes.map((r, index) => (
                  <tr
                    key={r.id}
                    className={`border-t ${selected?.id === r.id ? "bg-[#eef5ff]" : ""} cursor-pointer hover:bg-gray-50`}
                    onClick={(e) => {
                      // Prevent selection when clicking checkbox or other interactive elements
                      const target = e.target as HTMLElement;
                      if (target.tagName === 'INPUT' || target.tagName === 'BUTTON' || target.tagName === 'SELECT') return;
                      setSelected(r);
                    }}
                  >
                    <td className="p-3 text-center border-r border-[#e6eef7]" onClick={(e) => e.stopPropagation()}>
                      <input
                        type="checkbox"
                        className="w-4 h-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                        checked={selectedRecipeIds.has(r.id)}
                        onChange={() => handleSelectRow(r.id)}
                      />
                    </td>
                    <td className="p-3 text-center font-semibold border-r border-[#e6eef7]">
                      {index + 1}.
                    </td>
                    <td className="p-3 border-r border-[#e6eef7]">
                      {editingRecipe?.id === r.id ? (
                        <select
                          className="border rounded px-2 h-8 w-full text-sm"
                          value={editMenuId}
                          onChange={(e) => handleEditProductSelect(e.target.value)}
                          onClick={(e) => e.stopPropagation()}
                        >
                          <option value="">Pilih produk</option>
                          {getAvailableProducts(editingRecipe?.id).map((m) => (
                            <option key={m.id} value={m.id}>
                              {m.name}
                            </option>
                          ))}
                        </select>
                      ) : (
                        r.menu_id ? (r.menu_name ?? r.name ?? "-") : "-"
                      )}
                    </td>
                    <td className="p-3 border-r border-[#e6eef7]">
                      {editingRecipe?.id === r.id ? (
                        <input
                          type="text"
                          className="border rounded px-2 h-8 w-full text-sm"
                          value={editingRecipe.name || ''}
                          onChange={(e) => {
                            setEditingRecipe({ ...editingRecipe, name: e.target.value });
                          }}
                          onClick={(e) => e.stopPropagation()}
                          placeholder="Nama recipe"
                        />
                      ) : (
                        r.name || "-"
                      )}
                    </td>
                    <td className="p-3 border-r border-[#e6eef7] text-center">
                      {editingRecipe?.id === r.id ? (
                        <input
                          type="text"
                          className="border rounded px-2 h-8 text-sm w-full"
                          value={editSellingPrice ? formatCurrency(Number(editSellingPrice)) : "Rp. 0"}
                          onChange={(e) => {
                            const value = e.target.value;
                            // Only allow numbers, dots, and comma
                            const cleanValue = value.replace(/[^0-9.,]/g, '');
                            // Remove "Rp. " and dots for storage, then convert to number
                            const numericValue = cleanValue.replace(/Rp\.\s*/g, '').replace(/\./g, '');
                            setEditSellingPrice(numericValue);
                            setHasManualSellingPriceChange(true); // Mark as manual change
                          }}
                          onClick={(e) => e.stopPropagation()}
                          placeholder="Rp. 0"
                        />
                      ) : (
                        formatCurrency(r.selling_price)
                      )}
                    </td>
                    <td className="p-3 border-r border-[#e6eef7] text-center">
                      {editingRecipe?.id === r.id ? (
                        <input
                          type="text"
                          className="w-full border rounded px-2 h-8 text-sm"
                          value={editingRecipe.total_cost ? formatCurrency(editingRecipe.total_cost) : "Rp. 0"}
                          onChange={(e) => {
                            const value = e.target.value;
                            // Only allow numbers, dots, and comma
                            const cleanValue = value.replace(/[^0-9.,]/g, '');
                            // Remove "Rp. " and dots for storage, then convert to number
                            const numericValue = cleanValue.replace(/Rp\.\s*/g, '').replace(/\./g, '');
                            setEditingRecipe({ ...editingRecipe, total_cost: Number(numericValue) || null });
                            setHasManualTotalCostChange(true); // Mark as manual change
                          }}
                          onClick={(e) => e.stopPropagation()}
                          placeholder="Rp. 0"
                        />
                      ) : (
                        formatCurrency(r.total_cost)
                      )}
                    </td>
                    <td className="p-3 border-r border-[#e6eef7] text-center">
                      {editingRecipe?.id === r.id ? (
                        <input
                          type="text"
                          readOnly
                          className="w-full border rounded px-2 h-8 text-sm bg-gray-100"
                          value={editModalPlusHead ? formatCurrency(Number(editModalPlusHead)) : "Rp. 0"}
                          onClick={(e) => e.stopPropagation()}
                          onChange={() => { }}
                          placeholder="Rp. 0"
                        />
                      ) : (
                        formatCurrency(r.modal_plus_head)
                      )}
                    </td>
                    <td className="p-3 border-r border-[#e6eef7] text-center">
                      {editingRecipe?.id === r.id ? (
                        <input
                          type="text"
                          readOnly
                          className="w-24 border rounded px-2 h-8 text-sm bg-gray-100"
                          value={editingRecipe.head_cost ? formatCurrency(editingRecipe.head_cost) : "Rp. 0"}
                          onClick={(e) => e.stopPropagation()}
                          onChange={() => { }}
                          placeholder="Rp. 0"
                        />
                      ) : (
                        formatCurrency(r.head_cost)
                      )}
                    </td>
                    <td className="p-3 border-r border-[#e6eef7] text-center">
                      {editingRecipe?.id === r.id ? (
                        <input
                          type="text"
                          readOnly
                          className="w-full border rounded px-2 h-8 text-sm bg-gray-100"
                          value={editHppPercent || ''}
                          onClick={(e) => e.stopPropagation()}
                          onChange={() => { }}
                          placeholder="0"
                        />
                      ) : (
                        r.hpp_percent ? Number(r.hpp_percent).toFixed(2) : "0.00"
                      )}
                    </td>
                    <td className="p-3 border-r border-[#e6eef7] text-center">
                      {editingRecipe?.id === r.id ? (
                        <input
                          type="text"
                          readOnly
                          className="border rounded px-2 h-8 text-sm w-full bg-gray-100"
                          value={editCategoryId ? menuCategories.find(c => c.id === editCategoryId)?.name || '' : ''}
                          placeholder="Kategori akan terisi otomatis"
                          onClick={(e) => e.stopPropagation()}
                          onChange={() => { }}
                        />
                      ) : (
                        r.category_name ?? "-"
                      )}
                    </td>
                    <td className="p-2 space-x-2 text-center gap-1.5">
                      {editingRecipe?.id === r.id ? (
                        <>
                          <button
                            className={`font-semibold cursor-pointer ${!hasRecipeEditChanges || isSavingRecipe
                              ? 'text-gray-400 cursor-not-allowed'
                              : 'text-[#1283e3] underline'
                              }`}
                            onClick={(e) => {
                              e.stopPropagation();
                              saveEditRecipe();
                            }}
                            disabled={!hasRecipeEditChanges || isSavingRecipe}
                          >
                            {isSavingRecipe ? (
                              <span className="flex items-center gap-1">
                                <svg className="animate-spin h-3 w-3" viewBox="0 0 24 24">
                                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                                </svg>
                                Menyimpan...
                              </span>
                            ) : (
                              'Simpan'
                            )}
                          </button>
                          <button
                            className="text-[#6b7280] underline font-semibold cursor-pointer"
                            onClick={(e) => {
                              e.stopPropagation();
                              cancelEditRecipe();
                            }}
                          >
                            Batal
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            className="text-[#1283e3] underline font-semibold cursor-pointer"
                            onClick={(e) => {
                              e.stopPropagation();
                              startEditRecipe(r);
                            }}
                          >
                            Edit
                          </button>
                          <button
                            className="text-[#1283e3] underline font-semibold cursor-pointer"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelected(r);
                              setDetailOpen(true);
                            }}
                          >
                            Detail
                          </button>
                          <button
                            className="text-red-600 underline font-semibold cursor-pointer"
                            onClick={(e) => {
                              e.stopPropagation();
                              setPendingDelete(r);
                            }}
                          >
                            Hapus
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
                {recipes.length === 0 && (
                  <tr>
                    <td className="p-3 text-center text-[#7b8595]" colSpan={10}>Belum ada Data Recipe</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Recipe Item Category Settings */}
      <div className="bg-white rounded-lg border border-[#e6eef7] p-3 sm:p-4">
        <div className="flex items-center justify-between mb-4">
          <div>
            <div className="font-semibold text-md">Pengaturan Kategori Bahan</div>
            <div className="text-xs text-[#7b8595]">Pilih kategori bahan yang diizinkan untuk digunakan dalam recipe</div>
          </div>
        </div>

        <div className="space-y-3">
          {itemCategories.map((category) => (
            <div key={category.id} className="flex items-center justify-between p-3 border border-[#e6eef7] rounded-lg hover:bg-[#f8fafc]">
              <div className="flex items-center gap-3">
                <input
                  type="checkbox"
                  id={`category-${category.id}`}
                  checked={recipeItemCategorySettings[category.id] || false}
                  onChange={(e) => {
                    setRecipeItemCategorySettings(prev => ({
                      ...prev,
                      [category.id]: e.target.checked
                    }));
                  }}
                  className="w-4 h-4 text-[#1283e3] border-gray-300 rounded focus:ring-[#1283e3]"
                />
                <label htmlFor={`category-${category.id}`} className="text-sm font-medium text-[#1d2430] cursor-pointer">
                  {category.name}
                </label>
              </div>
              <div className="text-xs text-[#7a8190]">
                {recipeItemCategorySettings[category.id] ? "Diizinkan" : "Tidak Diizinkan"}
              </div>
            </div>
          ))}

          {itemCategories.length === 0 && (
            <div className="text-center py-8 text-[#7a8190]">
              <div>Belum ada kategori bahan tersedia</div>
              <div className="text-xs mt-1">Tambah kategori bahan terlebih dahulu</div>
            </div>
          )}
        </div>

        {itemCategories.length > 0 && (
          <div className="mt-4 flex flex-col items-end gap-2">
            {hasCategoryChanges && (
              <div className="text-xs text-[#f59e0b] font-medium">
                Simpan Perubahan Anda dengan Klik Tombol ini!
              </div>
            )}
            <button
              onClick={saveRecipeItemCategorySettings}
              disabled={!hasCategoryChanges || isSavingCategories}
              className={`px-6 h-10 rounded font-medium transition-colors ${!hasCategoryChanges || isSavingCategories
                ? 'bg-gray-400 text-gray-200 cursor-not-allowed'
                : 'bg-[#1283e3] text-white hover:bg-[#0f6bb8]'
                }`}
            >
              {isSavingCategories ? (
                <span className="flex items-center gap-2">
                  <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                  </svg>
                  Menyimpan...
                </span>
              ) : (
                'Simpan Pengaturan'
              )}
            </button>
          </div>
        )}
      </div>

      {/* Setting Detail Recipe Modal */}
      {detailOpen && selected && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 p-4">
          <div className="bg-white rounded-xl w-full max-w-7xl max-h-[90vh] flex flex-col">
            {/* Fixed Header */}
            <div className="p-4 sm:p-6 border-b border-gray-200 shrink-0">
              <div className="flex items-center justify-between">
                <div>
                  <div className="font-semibold text-lg sm:text-xl">Bahan Recipe: {selected.name}</div>
                  <div className="text-xs text-[#7b8595] mt-1">Disini Anda dapat membuat detail bahan apa saja yg di butuhkan pada recipe produk yg anda lihat ini</div>
                </div>
                <button
                  className="text-[#6b7280] hover:text-[#111827] text-xl leading-none p-1"
                  onClick={() => {
                    resetForm();
                    setDetailOpen(false);
                    // Reset mobile visibility when closing modal
                    setShowMobileForm(true);
                    setShowMobileTable(true);
                  }}
                >
                  ×
                </button>
              </div>
            </div>

            <div id="resizable-container" key={isMobileMode ? 'mobile' : 'desktop'} className={`flex-1 overflow-hidden relative ${isMobileMode ? 'flex flex-col' : 'flex flex-row'}`}>
              {/* Form Section */}
              <div
                className={`w-full p-4 sm:p-6 ${isMobileMode ? 'border-b' : 'lg:border-b-0'} overflow-y-auto overflow-x-auto transition-all duration-150 ease-out`}
                style={{
                  flex: isMobileMode ? '1 1 auto' : `0 0 ${leftPanelWidth}%`,
                  minWidth: isMobileMode ? 'auto' : '20%',
                  maxWidth: isMobileMode ? 'none' : '80%'
                }}
              >
                <div className="space-y-4 min-w-[480px]">
                  <div className={`text-sm font-semibold text-gray-700 mb-3 pb-2 ${showMobileForm ? 'border-b border-gray-200 mb-3' : ''}`}>
                    <button
                      className="lg:hidden flex items-center gap-2 text-left w-full hover:bg-gray-50 p-2 rounded -m-2 transition-colors"
                      onClick={() => setShowMobileForm(!showMobileForm)}
                    >
                      <svg
                        className={`w-4 h-4 transition-transform ${showMobileForm ? 'rotate-90' : ''}`}
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                      </svg>
                      {editingItemId ? 'Edit Bahan' : 'Tambah Bahan Baru'}
                    </button>
                    <span className="hidden lg:block">{editingItemId ? 'Edit Bahan' : 'Tambah Bahan Baru'}</span>
                  </div>

                  {/* Form Content - Hide/Show based on mobile visibility */}
                  <div className={`${showMobileForm ? 'block' : 'hidden lg:block'}`}>
                    {/* First Row - 3 inputs */}
                    <div className="grid grid-cols-1 gap-3 mb-4">
                      <div>
                        <label className="block text-xs font-medium mb-1">Bahan Baku</label>
                        <div className="relative">
                          <input
                            ref={inputRef}
                            type="text"
                            className={`border rounded px-3 py-2 w-full text-sm ${allCategoriesDisabled ? 'bg-gray-100 cursor-not-allowed' : ''
                              }`}
                            value={itemSearchQuery}
                            onChange={(e) => {
                              if (!allCategoriesDisabled) {
                                setItemSearchQuery(e.target.value);
                                setShowItemDropdown(true);
                                setTimeout(updateDropdownPosition, 0);
                              }
                            }}
                            onFocus={() => {
                              if (!allCategoriesDisabled) {
                                setShowItemDropdown(true);
                                setTimeout(updateDropdownPosition, 0);
                              }
                            }}
                            disabled={allCategoriesDisabled}
                            placeholder={allCategoriesDisabled ? "Pilih Kategori Item di Pengaturan" : "Cari bahan baku..."}
                          />

                          {/* Menu Dropdown Item */}
                          {showItemDropdown && (
                            <div
                              data-dropdown="items"
                              className="absolute bg-white border border-gray-300 rounded-md shadow-lg z-50 mt-1"
                              style={{
                                top: '100%',
                                left: '0',
                                right: '0',
                                minWidth: '200px',
                                maxHeight: '250px'
                              }}
                            >
                              <div className="overflow-y-auto max-h-[200px]">
                                {availableItems.length === 0 ? (
                                  <div className="px-3 py-2 text-sm text-gray-500">
                                    {allCategoriesDisabled
                                      ? "Pilih Kategori Item di Pengaturan"
                                      : itemSearchQuery
                                        ? "Tidak ada bahan yang tersedia"
                                        : "Semua bahan sudah digunakan"
                                    }
                                  </div>
                                ) : (
                                  availableItems.map((bahan) => (
                                    <div
                                      key={bahan.id}
                                      className="px-3 py-2 text-sm cursor-pointer hover:bg-gray-100 flex justify-between border-b border-gray-100 last:border-b-0"
                                      onClick={() => handleItemSelect(bahan)}
                                    >
                                      <div>
                                        <div className="font-medium">{bahan.nama_bahan}</div>
                                      </div>
                                      <div className="text-xs text-gray-400">
                                        {bahan.stn || "-"}
                                      </div>
                                    </div>
                                  ))
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Second Row - 3 inputs */}
                    <div className={`grid ${newItem.is_optional ? "grid-cols-1 sm:grid-cols-3" : "grid-cols-1 sm:grid-cols-2"} gap-3 mb-4`}>
                      <div>
                        <label className="block text-xs font-medium mb-1">Tipe Penggunaan:</label>
                        <select
                          className="border rounded px-3 py-2 w-full text-sm"
                          value={newItem.item_type}
                          onChange={(e) => {
                            const newType = e.target.value as 'RAW_MATERIAL' | 'PACKAGING';
                            setNewItem((s) => ({
                              ...s,
                              item_type: newType,
                              // Apply CREATE MODE auto-set logic
                              ...(isCreateMode && {
                                is_optional: createModeLogic?.packaging.autoSetToOptional && newType === 'PACKAGING' ? true : s.is_optional,
                                parent_item_id: createModeLogic?.packaging.autoSetToOptional && newType === 'PACKAGING' ? "" : s.parent_item_id
                              })
                            }));
                          }}
                          disabled={!canChangeType}
                        >
                          <option value="RAW_MATERIAL">Bahan Baku</option>
                          <option value="PACKAGING">
                            Kemasan {hasDefaultPackaging ? '(Default Sudah Ada)' : ''}
                          </option>
                        </select>

                        {/* Mode-specific messages */}
                        {isCreateMode && createModeLogic?.packaging.autoSetToOptional && (
                          <div className="text-xs text-orange-500 mt-1">
                            Kemasan default sudah ada. Item baru akan otomatis menjadi Optional.
                          </div>
                        )}

                        {!canChangeType && (
                          <div className="text-xs text-red-500 mt-1">
                            Tipe Tidak Bisa Diubah Karena Ada Relasi Data Optional!
                          </div>
                        )}
                      </div>
                      <div>
                        <label className="block text-xs font-medium mb-1">Level Recipe:</label>
                        <select
                          className="border rounded px-3 py-2 w-full text-sm"
                          value={newItem.is_optional ? 'optional' : 'default'}
                          onChange={(e) => setNewItem((s) => ({
                            ...s,
                            is_optional: e.target.value === 'optional',
                            parent_item_id: e.target.value === 'optional' ? s.parent_item_id : ""
                          }))}
                          disabled={!canChangeLevel}
                        >
                          {/* CREATE MODE: Dynamic options based on type and existing defaults */}
                          {isCreateMode && (
                            <>
                              {/* RAW_MATERIAL options */}
                              {newItem.item_type === 'RAW_MATERIAL' && (
                                <>
                                  <option value="default">Default</option>
                                  {createModeLogic?.rawMaterial.canBeOptional && (
                                    <option value="optional">Optional</option>
                                  )}
                                </>
                              )}

                              {/* PACKAGING options */}
                              {newItem.item_type === 'PACKAGING' && (
                                <>
                                  {createModeLogic?.packaging.canBeDefault && (
                                    <option value="default">Default</option>
                                  )}
                                  {createModeLogic?.packaging.canBeOptional && (
                                    <option value="optional">Optional</option>
                                  )}
                                </>
                              )}
                            </>
                          )}

                          {/* UPDATE MODE: Preserve existing level */}
                          {isUpdateMode && (
                            <>
                              <option value={updateModeLogic?.currentLevel}>
                                {updateModeLogic?.currentLevel === 'default' ? 'Default' : 'Optional'}
                              </option>
                              {!updateModeLogic?.hasChildren && (
                                <option value={updateModeLogic?.currentLevel === 'default' ? 'optional' : 'default'}>
                                  {updateModeLogic?.currentLevel === 'default' ? 'Optional' : 'Default'}
                                </option>
                              )}
                            </>
                          )}
                        </select>

                        {/* Mode-specific messages */}
                        {!canChangeLevel && (
                          <p className="text-xs text-red-500 mt-1">
                            Level tidak bisa diubah karena ada relasi data optional!
                          </p>
                        )}

                        {isCreateMode && (
                          <>
                            {newItem.item_type === 'RAW_MATERIAL' && !createModeLogic?.rawMaterial.canBeOptional && (
                              <div className="text-xs text-gray-500 mt-1">
                                Tambahkan bahan baku default terlebih dahulu sebelum bisa menambahkan optional.
                              </div>
                            )}

                            {newItem.item_type === 'PACKAGING' && !createModeLogic?.packaging.canBeOptional && (
                              <div className="text-xs text-gray-500 mt-1">
                                Tambahkan kemasan default terlebih dahulu sebelum bisa menambahkan optional.
                              </div>
                            )}
                          </>
                        )}
                      </div>
                      {/* Only show parent item selection for optional items */}
                      {newItem.is_optional && (
                        <div>
                          <label className="block text-xs font-medium mb-1">Pilih Recipe Default:</label>
                          <select
                            className="border rounded px-3 py-2 w-full text-sm"
                            value={newItem.parent_item_id}
                            onChange={(e) => setNewItem((s) => ({ ...s, parent_item_id: e.target.value }))}
                          >
                            <option value="">Pilih item utama</option>
                            {items
                              .filter(item =>
                                !item.is_optional &&
                                item.item_type === newItem.item_type &&
                                item.recipe_id === selected?.id &&
                                item.id !== editingItemId // Exclude current editing item
                              )
                              .map((item) => (
                                <option key={item.id} value={item.id}>
                                  {resolveRecipeItemName(item)}
                                </option>
                              ))}
                          </select>
                        </div>
                      )}
                    </div>

                    {/* Third Row - 3 inputs */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4">
                      <div>
                        <label className="block text-xs font-medium mb-1">Satuan Base:</label>
                        <select
                          className="border rounded px-3 py-2 w-full text-sm"
                          value={newItem.unit_basic_id}
                          onChange={(e) => {
                            setNewItem((s) => {
                              const updated = { ...s, unit_basic_id: e.target.value };

                              // Auto-calculate qty_convert if both units and qty_basic are available AND auto-conversion is enabled
                              if (enableAutoConversion && e.target.value && s.unit_convert && s.qty_basic) {
                                const basicUnit = unitList.find(u => u.id === e.target.value)?.code?.toLowerCase();
                                const convertUnit = unitList.find(u => u.id === s.unit_convert)?.code?.toLowerCase();

                                if (basicUnit && convertUnit) {
                                  const convertedQty = convertQuantity(parseFloat(s.qty_basic), basicUnit, convertUnit);
                                  if (convertedQty !== null) {
                                    updated.qty_convert = convertedQty % 1 === 0 ? convertedQty.toString() : convertedQty.toFixed(2);
                                  }
                                }
                              }

                              // Also auto-calculate cost_per_qty_convert if cost_basic_per_qty is available
                              if (enableAutoConversion && e.target.value && s.unit_convert && s.qty_basic && s.cost_basic_per_qty) {
                                const basicUnit = unitList.find(u => u.id === e.target.value)?.code?.toLowerCase();
                                const convertUnit = unitList.find(u => u.id === s.unit_convert)?.code?.toLowerCase();

                                if (basicUnit && convertUnit) {
                                  const convertedQty = convertQuantity(parseFloat(s.qty_basic), basicUnit, convertUnit);
                                  if (convertedQty !== null && convertedQty > 0) {
                                    const basicPrice = parseFloat(s.cost_basic_per_qty?.replace(/[^\d]/g, '') || '0');
                                    // Special case: gr to kg conversion - multiply by 1000
                                    if (basicUnit === 'gr' && convertUnit === 'kg') {
                                      const convertedPrice = basicPrice * 1000;
                                      updated.cost_per_qty_convert = formatInputRupiah(convertedPrice.toString());
                                    } else {
                                      // Regular conversion: price per converted unit
                                      const convertedPrice = basicPrice / convertedQty * parseFloat(s.qty_basic || '1');
                                      updated.cost_per_qty_convert = formatInputRupiah(convertedPrice.toString());
                                    }
                                  }
                                }
                              }

                              return updated;
                            });
                          }}
                        >
                          <option value="">Pilih</option>
                          {unitList.map((u) => (
                            <option key={u.id} value={u.id}>{u.name}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-medium mb-1">Takaran Base:</label>
                        <input
                          type="text"
                          step="0.01"
                          className="border rounded px-3 py-2 w-full text-sm"
                          value={newItem.qty_basic}
                          onChange={(e) => {
                            const value = e.target.value;
                            const sanitized = value
                              .replace(/[^0-9.]/g, '')
                              .replace(/(\.\.*?)\./g, '$1');

                            setNewItem((s) => {
                              const updated = { ...s, qty_basic: sanitized };

                              // Auto-calculate qty_convert if both units are selected AND auto-conversion is enabled
                              if (enableAutoConversion && s.unit_basic_id && s.unit_convert && sanitized) {
                                const basicUnit = unitList.find(u => u.id === s.unit_basic_id)?.code?.toLowerCase();
                                const convertUnit = unitList.find(u => u.id === s.unit_convert)?.code?.toLowerCase();

                                if (basicUnit && convertUnit) {
                                  const convertedQty = convertQuantity(parseFloat(sanitized), basicUnit, convertUnit);
                                  if (convertedQty !== null) {
                                    updated.qty_convert = convertedQty % 1 === 0 ? convertedQty.toString() : convertedQty.toFixed(2);
                                  }
                                }
                              }

                              return updated;
                            });
                          }}
                          placeholder="0"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium mb-1">Harga Base:</label>
                        <input
                          type="text"
                          step="0.01"
                          className="border rounded px-3 py-2 w-full text-sm"
                          value={formatInputRupiah(newItem.cost_basic_per_qty)}
                          onChange={(e) => {
                            const value = e.target.value;
                            const formattedValue = formatInputRupiah(value);

                            setNewItem((s) => {
                              const updated = { ...s, cost_basic_per_qty: formattedValue };

                              // Auto-calculate cost_per_qty_convert if both units and qty_convert are available AND auto-conversion is enabled
                              if (enableAutoConversion && s.unit_basic_id && s.unit_convert && s.qty_basic && formattedValue) {
                                const basicUnit = unitList.find(u => u.id === s.unit_basic_id)?.code?.toLowerCase();
                                const convertUnit = unitList.find(u => u.id === s.unit_convert)?.code?.toLowerCase();

                                if (basicUnit && convertUnit) {
                                  const convertedQty = convertQuantity(parseFloat(s.qty_basic), basicUnit, convertUnit);
                                  if (convertedQty !== null && convertedQty > 0) {
                                    const basicPrice = parseFloat(formattedValue.replace(/[^\d]/g, ''));
                                    // Special case: gr to kg conversion - multiply by 1000
                                    if (basicUnit === 'gr' && convertUnit === 'kg') {
                                      const convertedPrice = basicPrice * 1000;
                                      updated.cost_per_qty_convert = formatInputRupiah(convertedPrice.toString());
                                    } else {
                                      // Regular conversion: price per converted unit
                                      const convertedPrice = basicPrice / convertedQty * parseFloat(s.qty_basic || '1');
                                      updated.cost_per_qty_convert = formatInputRupiah(convertedPrice.toString());
                                    }
                                  }
                                }
                              }

                              // Also ensure qty_convert is calculated if missing
                              if (enableAutoConversion && s.unit_basic_id && s.unit_convert && s.qty_basic && !s.qty_convert) {
                                const basicUnit = unitList.find(u => u.id === s.unit_basic_id)?.code?.toLowerCase();
                                const convertUnit = unitList.find(u => u.id === s.unit_convert)?.code?.toLowerCase();

                                if (basicUnit && convertUnit) {
                                  const convertedQty = convertQuantity(parseFloat(s.qty_basic), basicUnit, convertUnit);
                                  if (convertedQty !== null) {
                                    updated.qty_convert = convertedQty % 1 === 0 ? convertedQty.toString() : convertedQty.toFixed(2);
                                  }
                                }
                              }

                              return updated;
                            });
                          }}
                          placeholder="0"
                        />
                      </div>
                    </div>

                    {/* Fourth Row - 3 inputs */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4">
                      <div>
                        <label className="block text-xs font-medium mb-1">Satuan Konversi:</label>
                        <select
                          className="border rounded px-3 py-2 w-full text-sm"
                          value={newItem.unit_convert}
                          onChange={(e) => {
                            setNewItem((s) => {
                              const updated = { ...s, unit_convert: e.target.value };

                              // Auto-calculate qty_convert if both units and qty_basic are available AND auto-conversion is enabled
                              if (enableAutoConversion && s.unit_basic_id && e.target.value && s.qty_basic) {
                                const basicUnit = unitList.find(u => u.id === s.unit_basic_id)?.code?.toLowerCase();
                                const convertUnit = unitList.find(u => u.id === e.target.value)?.code?.toLowerCase();

                                if (basicUnit && convertUnit) {
                                  const convertedQty = convertQuantity(parseFloat(s.qty_basic), basicUnit, convertUnit);
                                  if (convertedQty !== null) {
                                    updated.qty_convert = convertedQty % 1 === 0 ? convertedQty.toString() : convertedQty.toFixed(2);
                                  }
                                }
                              }

                              return updated;
                            });
                          }}
                        >
                          <option value="">Pilih</option>
                          {unitList.map((u) => (
                            <option key={u.id} value={u.id}>{u.name}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-medium mb-1">Takaran Konversi:</label>
                        <input
                          type="text"
                          step="0.01"
                          className="border rounded px-3 py-2 w-full text-sm"
                          value={newItem.qty_convert}
                          onChange={(e) => {
                            const value = e.target.value;
                            // Allow decimal numbers, not Rupiah format
                            setNewItem((s) => {
                              const updated = { ...s, qty_convert: value };

                              // Auto-calculate cost_per_qty_convert if both units are available
                              // Enable auto-conversion when user manually changes qty_convert
                              if (s.unit_basic_id && s.unit_convert && value) {
                                const basicUnit = unitList.find(u => u.id === s.unit_basic_id)?.code?.toLowerCase();
                                const convertUnit = unitList.find(u => u.id === s.unit_convert)?.code?.toLowerCase();

                                if (basicUnit && convertUnit) {
                                  const convertedQty = convertQuantity(parseFloat(s.qty_basic), basicUnit, convertUnit);
                                  if (convertedQty !== null && convertedQty > 0) {
                                    const basicPrice = parseFloat(s.cost_basic_per_qty?.replace(/[^\d]/g, '') || '0');
                                    // Special case: gr to kg conversion - multiply by 1000
                                    if (basicUnit === 'gr' && convertUnit === 'kg') {
                                      const convertedPrice = basicPrice * 1000;
                                      updated.cost_per_qty_convert = formatInputRupiah(convertedPrice.toString());
                                    } else {
                                      // Regular conversion: price per converted unit
                                      const convertedPrice = basicPrice / convertedQty * parseFloat(s.qty_basic || '1');
                                      updated.cost_per_qty_convert = formatInputRupiah(convertedPrice.toString());
                                    }
                                  }
                                }
                              }

                              return updated;
                            });
                          }}
                          placeholder="0"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium mb-1">Harga Konversi:</label>
                        <input
                          type="text"
                          step="0.01"
                          className="border rounded px-3 py-2 w-full text-sm"
                          value={newItem.cost_per_qty_convert}
                          onChange={(e) => {
                            const value = e.target.value;
                            // Format as Rupiah while typing
                            const formattedValue = formatInputRupiah(value);

                            setNewItem((s) => ({ ...s, cost_per_qty_convert: formattedValue }));
                          }}
                          placeholder="0"
                        />
                      </div>
                    </div>

                    {/* Fifth Row - Notes */}
                    <div className="mb-4">
                      <label className="block text-xs font-medium mb-1">Catatan</label>
                      <input className="border rounded px-3 py-2 w-full text-sm" value={newItem.note} onChange={(e) => setNewItem(s => ({ ...s, note: e.target.value }))} placeholder="Catatan opsional" />
                    </div>
                  </div>
                </div>
              </div>

              {/* Resizable Divider - Only show in desktop mode */}
              <div
                className={`absolute top-0 bottom-0 w-1 bg-gray-300 hover:bg-blue-400 cursor-col-resize z-10 transition-all duration-100 ${isDragging ? 'bg-blue-500' : ''} hidden lg:block`}
                style={{ left: `${leftPanelWidth}%` }}
                onMouseDown={handleMouseDown}
                onTouchStart={handleTouchStart}
              >
                <div className={`absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-3 h-8 bg-blue-500 rounded-full transition-all duration-200 flex items-center justify-center ${isDragging ? 'opacity-100 scale-125' : 'opacity-0 hover:opacity-100'}`}>
                  <div className="w-0.5 h-4 bg-white rounded-full"></div>
                </div>
              </div>

              {/* Table Section */}
              <div
                className={`w-full p-4 sm:p-6 overflow-y-auto max-h-[600px] transition-all duration-150 ease-out`}
                style={{
                  flex: isMobileMode ? '1 1 auto' : `0 0 ${100 - leftPanelWidth}%`,
                  minWidth: isMobileMode ? 'auto' : '20%',
                  maxWidth: isMobileMode ? 'none' : '80%'
                }}
              >
                <div className={`text-sm font-semibold text-gray-700 pb-2 ${showMobileTable ? 'border-b border-gray-200 mb-3' : ''}`}>
                  <button
                    className="lg:hidden flex items-center gap-2 text-left w-full hover:bg-gray-50 p-2 rounded -m-2 transition-colors"
                    onClick={() => setShowMobileTable(!showMobileTable)}
                  >
                    <svg
                      className={`w-4 h-4 transition-transform ${showMobileTable ? 'rotate-90' : ''}`}
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                    </svg>
                    Daftar Bahan Recipe
                  </button>
                  <span className="hidden lg:block">Daftar Bahan Recipe</span>
                </div>

                {/* Table Content - Hide/Show based on mobile visibility */}
                <div className={`${showMobileTable ? 'block' : 'hidden lg:block'}`}>
                  <div className="overflow-x-auto border border-gray-200 rounded-lg">
                    <table className="w-full text-sm">
                      <thead className="bg-gray-50 sticky top-0 z-10">
                        <tr>
                          <th className="text-left p-3 border-b border-gray-200 font-semibold text-xs w-[25%]">Bahan</th>
                          <th className="text-left p-3 border-b border-gray-200 font-semibold text-xs w-[10%]">Tipe</th>
                          <th className="text-center p-3 border-b border-gray-200 font-semibold text-xs w-[8%]">Stn Base</th>
                          <th className="text-center p-3 border-b border-gray-200 font-semibold text-xs w-[10%]">Qty Base</th>
                          <th className="text-center p-3 border-b border-gray-200 font-semibold text-xs w-[12%]">Harga Base</th>
                          <th className="text-center p-3 border-b border-gray-200 font-semibold text-xs w-[8%]">Stn Convert</th>
                          <th className="text-center p-3 border-b border-gray-200 font-semibold text-xs w-[10%]">Qty Convert</th>
                          <th className="text-center p-3 border-b border-gray-200 font-semibold text-xs w-[12%]">Harga Convert</th>
                          <th className="text-center p-3 border-b border-gray-200 font-semibold text-xs w-[5%]">Aksi</th>
                        </tr>
                      </thead>
                      <tbody>
                        {getGroupedItems().map((group) => {
                          const isExpanded = expandedRows.has(group.default.id);
                          const hasChildren = group.children.length > 0;

                          return (
                            <React.Fragment key={group.default.id}>
                              {/* Default Item Row */}
                              <tr
                                className={`hover:bg-gray-50 border-b border-gray-100 ${hasChildren ? 'cursor-pointer' : ''}`}
                                onClick={() => hasChildren && toggleAccordion(group.default.id)}
                              >
                                <td className="p-3">
                                  <div className="flex items-center gap-2">
                                    {hasChildren && (
                                      <svg
                                        className={`w-3 h-3 transition-transform ${isExpanded ? 'rotate-90' : ''}`}
                                        fill="none"
                                        stroke="currentColor"
                                        viewBox="0 0 24 24"
                                      >
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                                      </svg>
                                    )}
                                    <div>
                                      <div className="font-medium text-xs">
                                        {getItemDisplayName(group.default, hasChildren)}
                                      </div>
                                    </div>
                                  </div>
                                </td>
                                <td className="p-3 text-xs">
                                  {group.default.item_type === 'RAW_MATERIAL' ? 'Bahan Baku' : 'Kemasan'}
                                </td>
                                <td className="p-3 text-center text-xs">{group.default.unit_basic_name ?? '-'}</td>
                                <td className="p-3 text-center text-xs">{formatQtyWithUnitConversion(group.default.qty_basic, group.default.unit_basic_name, group.default.unit_convert)}</td>
                                <td className="p-3 text-center text-xs">{formatRupiah(group.default.cost_basic_per_qty)}</td>
                                <td className="p-3 text-center text-xs">{group.default.unit_convert_name ?? '-'}</td>
                                <td className="p-3 text-center text-xs">{formatQtyWithUnitConversion(group.default.qty_convert, group.default.unit_basic_name, group.default.unit_convert)}</td>
                                <td className="p-3 text-center text-xs">{formatPriceWithUnitConversion(group.default.cost_per_qty_convert, group.default.qty_convert, group.default.unit_basic_name, group.default.unit_convert)}</td>
                                <td className="p-3 text-center">
                                  <div className="flex gap-1 justify-center">
                                    <button
                                      className="text-blue-600 font-semibold underline cursor-pointer text-xs"
                                      onClick={(e) => {
                                        e.preventDefault();
                                        e.stopPropagation();
                                        setEditingItemId(group.default.id);
                                        setOriginalEditItem(group.default);
                                        setEnableAutoConversion(true); // Aktifkan konversi otomatis saat edit untuk memperbaiki conversion
                                        const newItemData = {
                                          item_id: group.default.item_id || "",
                                          unit_basic_id: group.default.unit_basic_id || "",
                                          item_type: group.default.item_type || 'RAW_MATERIAL',
                                          is_optional: group.default.is_optional || false,
                                          parent_item_id: group.default.parent_item_id || "",
                                          qty_basic: formatQuantityForInput(group.default.qty_basic),
                                          qty_convert: formatQuantityForInput(group.default.qty_convert),
                                          unit_convert: group.default.unit_convert != null ? String(group.default.unit_convert) : "",
                                          cost_basic_per_qty: group.default.cost_basic_per_qty != null ? String(group.default.cost_basic_per_qty) : "",
                                          cost_per_qty_convert: group.default.cost_per_qty_convert != null ? String(group.default.cost_per_qty_convert) : "",
                                          note: group.default.note || "",
                                        };
                                        setNewItem(newItemData);
                                      }}
                                    >
                                      Edit
                                    </button>
                                    <button
                                      className="text-red-600 font-semibold underline cursor-pointer text-xs"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        deleteItem(group.default.id)
                                      }}
                                    >
                                      Hapus
                                    </button>
                                  </div>
                                </td>
                              </tr>

                              {/* Optional Items (Accordion Content) */}
                              {isExpanded && group.children.map((child, index) => (
                                <tr key={child.id} className="bg-blue-50 border-b border-gray-100">
                                  <td className="p-3">
                                    <div className="pl-5">
                                      <div className="font-medium text-xs text-blue-700">
                                        {getOptionalItemDisplayName(child, index + 1)}
                                      </div>
                                    </div>
                                  </td>
                                  <td className="p-3 text-xs text-blue-700">
                                    {child.item_type === 'RAW_MATERIAL' ? 'Bahan Baku' : 'Kemasan'}
                                  </td>
                                  <td className="p-3 text-center text-xs text-blue-700">{child.unit_basic_name ?? '-'}</td>
                                  <td className="p-3 text-center text-xs text-blue-700">{formatQtyWithUnitConversion(child.qty_basic, child.unit_basic_name, child.unit_convert)}</td>
                                  <td className="p-3 text-center text-xs text-blue-700">{formatRupiah(child.cost_basic_per_qty)}</td>
                                  <td className="p-3 text-center text-xs text-blue-700">{child.unit_convert_name ?? '-'}</td>
                                  <td className="p-3 text-center text-xs text-blue-700">{formatQtyWithUnitConversion(child.qty_convert, child.unit_basic_name, child.unit_convert)}</td>
                                  <td className="p-3 text-center text-xs text-blue-700">{formatPriceWithUnitConversion(child.cost_per_qty_convert, child.qty_convert, child.unit_basic_name, child.unit_convert)}</td>
                                  <td className="p-3 text-center">
                                    <div className="flex gap-1 justify-center">
                                      <button
                                        className="text-blue-600 font-semibold underline cursor-pointer text-xs"
                                        onClick={(e) => {
                                          e.preventDefault();
                                          e.stopPropagation();
                                          setEditingItemId(child.id);
                                          setOriginalEditItem(child);
                                          setEnableAutoConversion(true); // Aktifkan konversi otomatis saat edit untuk memperbaiki conversion
                                          const newItemData = {
                                            item_id: child.item_id || "",
                                            unit_basic_id: child.unit_basic_id || "",
                                            item_type: child.item_type || 'RAW_MATERIAL',
                                            is_optional: child.is_optional || false,
                                            parent_item_id: child.parent_item_id || "",
                                            qty_basic: formatQuantityForInput(child.qty_basic),
                                            qty_convert: formatQuantityForInput(child.qty_convert),
                                            unit_convert: child.unit_convert != null ? String(child.unit_convert) : "",
                                            cost_basic_per_qty: child.cost_basic_per_qty != null ? String(child.cost_basic_per_qty) : "",
                                            cost_per_qty_convert: child.cost_per_qty_convert != null ? String(child.cost_per_qty_convert) : "",
                                            note: child.note || "",
                                          };
                                          setNewItem(newItemData);
                                        }}
                                      >
                                        Edit
                                      </button>
                                      <button
                                        className="text-red-600 font-semibold underline cursor-pointer text-xs"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          deleteItem(child.id)
                                        }}
                                      >
                                        Hapus
                                      </button>
                                    </div>
                                  </td>
                                </tr>
                              ))}
                            </React.Fragment>
                          );
                        })}

                        {/* Standalone optional items (without parent) */}
                        {items
                          .filter(item => item.is_optional && !item.parent_item_id)
                          .map((item) => (
                            <tr key={item.id} className="hover:bg-gray-50 border-b border-gray-100">
                              <td className="p-2">
                                <div className="font-medium text-xs text-orange-600">
                                  {resolveRecipeItemName(item)} Optional
                                </div>
                              </td>
                              <td className="p-2 text-xs text-orange-600">
                                {item.item_type === 'RAW_MATERIAL' ? 'Bahan Baku' : 'Kemasan'}
                              </td>
                              <td className="p-2 text-center text-xs text-orange-600">{item.unit_basic_name ?? '-'}</td>
                              <td className="p-2 text-center text-xs text-orange-600">{formatQtyWithUnitConversion(item.qty_basic, item.unit_basic_name, item.unit_convert)}</td>
                              <td className="p-2 text-center text-xs text-orange-600">{formatRupiah(item.cost_basic_per_qty)}</td>
                              <td className="p-2 text-center text-xs text-orange-600">{item.unit_convert_name ?? '-'}</td>
                              <td className="p-2 text-center text-xs text-orange-600">{formatQtyWithUnitConversion(item.qty_convert, item.unit_basic_name, item.unit_convert)}</td>
                              <td className="p-2 text-center text-xs text-orange-600">{formatPriceWithUnitConversion(item.cost_per_qty_convert, item.qty_convert, item.unit_basic_name, item.unit_convert)}</td>
                              <td className="p-2 text-center">
                                <div className="flex gap-1 justify-center">
                                  <button
                                    className="text-blue-600 font-semibold underline cursor-pointer text-xs"
                                    onClick={(e) => {
                                      e.preventDefault();
                                      e.stopPropagation();
                                      setEditingItemId(item.id);
                                      setOriginalEditItem(item);
                                      setEnableAutoConversion(true); // Aktifkan konversi otomatis saat edit untuk memperbaiki conversion
                                      const newItemData = {
                                        item_id: item.item_id || "",
                                        unit_basic_id: item.unit_basic_id || "",
                                        item_type: item.item_type || 'RAW_MATERIAL',
                                        is_optional: item.is_optional || false,
                                        parent_item_id: item.parent_item_id || "",
                                        qty_basic: formatQuantityForInput(item.qty_basic),
                                        qty_convert: formatQuantityForInput(item.qty_convert),
                                        unit_convert: item.unit_convert != null ? String(item.unit_convert) : "",
                                        cost_basic_per_qty: item.cost_basic_per_qty != null ? String(item.cost_basic_per_qty) : "",
                                        cost_per_qty_convert: item.cost_per_qty_convert != null ? String(item.cost_per_qty_convert) : "",
                                        note: item.note || "",
                                      };
                                      setNewItem(newItemData);
                                    }}
                                  >
                                    Edit
                                  </button>
                                  <button className="text-red-600 font-semibold underline cursor-pointer text-xs" onClick={() => deleteItem(item.id)}>Hapus</button>
                                </div>
                              </td>
                            </tr>
                          ))}

                        {items.length === 0 && (
                          <tr>
                            <td className="p-4 text-center text-gray-500 text-xs" colSpan={8}>Belum ada bahan ditambahkan</td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>

            {/* Fixed Footer */}
            <div className="p-4 sm:p-6 border-t border-gray-200 shrink-0">
              <div className="flex items-center justify-end gap-2">
                <button
                  onClick={addItem}
                  className={`px-4 py-2 rounded text-white transition-colors ${isSubmitting || !isFormValid()
                    ? 'bg-gray-400 cursor-not-allowed'
                    : 'bg-[#1283e3] hover:bg-blue-600'
                    }`}
                  disabled={isSubmitting || !isFormValid()}
                >
                  {isSubmitting ? (
                    <span className="flex items-center gap-2">
                      <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                      </svg>
                      {editingItemId ? "Menyimpan..." : "Menambahkan..."}
                    </span>
                  ) : (
                    editingItemId ? "Simpan Perubahan" : "Tambah Bahan"
                  )}
                </button>
                {editingItemId && (
                  <button
                    type="button"
                    className="px-3 py-2 border border-[#d1d5db] rounded text-sm text-[#374151] bg-white hover:bg-[#f3f4f6]"
                    onClick={resetForm}
                  >
                    Batal Edit
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {pendingDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
          <div className="bg-white rounded-lg shadow-lg w-full max-w-md p-5">
            <div className="font-semibold text-lg mb-2">Hapus Resep</div>
            <div className="text-sm text-[#4b5563] mb-4">
              Apakah Anda yakin ingin menghapus resep
              {" "}
              <span className="font-semibold">{pendingDelete.name || "ini"}</span>
              ?
              <br />
              Tindakan ini akan menghapus semua bahan terkait dan tidak dapat dikembalikan.
            </div>
            <div className="flex justify-end gap-2 mt-4">
              <button
                className="px-4 h-9 rounded border border-[#d1d5db] text-sm text-[#374151] bg-white hover:bg-[#f3f4f6]"
                onClick={() => setPendingDelete(null)}
                disabled={isDeletingRecipe}
              >
                Batal
              </button>
              <button
                className={`px-4 h-9 rounded text-sm transition-colors ${isDeletingRecipe
                  ? 'bg-gray-400 text-gray-200 cursor-not-allowed'
                  : 'bg-red-600 text-white hover:bg-red-700'
                  }`}
                onClick={handleConfirmDelete}
                disabled={isDeletingRecipe}
              >
                {isDeletingRecipe ? (
                  <span className="flex items-center gap-2">
                    <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                    </svg>
                    Menghapus...
                  </span>
                ) : (
                  'Hapus'
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Loading Overlay */}
      {submitStatus !== 'idle' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
          <div className={`rounded-lg shadow-lg p-6 max-w-sm mx-4 ${submitStatus === 'loading'
            ? 'bg-blue-500 text-white'
            : submitStatus === 'success'
              ? 'bg-green-500 text-white'
              : 'bg-red-500 text-white'
            }`}>
            <div className="flex flex-col items-center gap-4">
              <div className="flex items-center gap-3">
                {submitStatus === 'loading' ? (
                  <>
                    <svg className="animate-spin h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                    </svg>
                    <span className="font-medium">{submitMessage}</span>
                  </>
                ) : submitStatus === 'success' ? (
                  <>
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
                    </svg>
                    <span className="font-medium">{submitMessage}</span>
                  </>
                ) : (
                  <>
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                    </svg>
                    <span className="font-medium">{submitMessage}</span>
                  </>
                )}
              </div>

              {submitStatus === 'error' && (
                <div className="flex gap-2">
                  {pendingDeleteItemId && (
                    <button
                      onClick={() => executeDeleteItem(pendingDeleteItemId)}
                      className="px-3 py-1 bg-white text-red-500 rounded text-sm font-medium hover:bg-red-50 transition-colors"
                    >
                      Coba Lagi
                    </button>
                  )}
                  <button
                    onClick={() => {
                      setSubmitStatus('idle');
                      setSubmitMessage('');
                      setPendingDeleteItemId(null);
                    }}
                    className="px-3 py-1 bg-white text-red-500 rounded text-sm font-medium hover:bg-red-50 transition-colors"
                  >
                    Tutup
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
