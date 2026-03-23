"use client";

import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { useEffect, useState, useRef } from "react";
import { useCashierState } from "../../StateContext";

type PoAction = "save_draft" | "approve";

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
  unitCost: number;
  supplier: string;
}

interface PoRow {
  id: string;
  poNumber: string;
  supplier: string;
  supplierId: string;
  orderDate: string;
  createdAt: string;
  totalQty: number;
  status: string;
  source: "manual" | "forecast";
  note?: string | null;
  items: { item_id: string; item_name: string; qty_ordered: number; qty_received?: number; unit_cost?: number }[];
}

interface SupplierOption {
  id: string;
  name: string;
}

interface PurchaseOrderItem {
  item_id: string;
  qty_ordered: number;
}

type OrderSupplierListPageProps = {
  hideCreateButton?: boolean;
  pageTitle?: string;
};

export default function OrderSupplierListPage({
  hideCreateButton = false,
  pageTitle = "Order Supplier List",
}: OrderSupplierListPageProps) {
  const { activeWarehouseId } = useCashierState();
  const [rows, setRows] = useState<OrderRow[]>([]);
  const [forecastRows, setForecastRows] = useState<OrderRow[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [isInitializing, setIsInitializing] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [showCreatePanel, setShowCreatePanel] = useState<boolean>(false);
  const [headerSupplier, setHeaderSupplier] = useState<string>("");
  const [leadTimeDate, setLeadTimeDate] = useState<string>("");
  const [poNote, setPoNote] = useState<string>("");
  const [orderSource, setOrderSource] = useState<"manual" | "forecast">("forecast");
  const [suppliers, setSuppliers] = useState<SupplierOption[]>([]);
  const [supplierSearch, setSupplierSearch] = useState<string>("");
  const [supplierDropdownOpen, setSupplierDropdownOpen] = useState<boolean>(false);
  const supplierDropdownRef = useRef<HTMLDivElement | null>(null);
  const [allowedItemIds, setAllowedItemIds] = useState<Set<string>>(new Set());
  const [supplierItems, setSupplierItems] = useState<{ id: string; name: string }[]>([]);
  const [warehouseItems, setWarehouseItems] = useState<{ item_id: string; qty: number; base_cost: number }[]>([]);
  const [poList, setPoList] = useState<PoRow[]>([]);
  const [actionMenuPoId, setActionMenuPoId] = useState<string | null>(null);
  const [editingPoId, setEditingPoId] = useState<string | null>(null);
  const [viewPo, setViewPo] = useState<PoRow | null>(null);
  const [pendingAction, setPendingAction] = useState<PoAction | null>(null);
  const [successStatus, setSuccessStatus] = useState<PoAction | null>(null);
  const [supplierError, setSupplierError] = useState<string | null>(null);
  const [warningSupplier, setWarningSupplier] = useState<boolean>(false);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(10); // -1 will mean "All"
  const sizes = [5, 10, 20, 50, 100];
  const [open, setOpen] = useState(false);
  const [pageOpen, setPageOpen] = useState(false);
  const [openUpRow, setOpenUpRow] = useState(false);
  const [openUpPage, setOpenUpPage] = useState(false);
  const rowBtnRef = useRef<HTMLButtonElement | null>(null);
  const pageBtnRef = useRef<HTMLButtonElement | null>(null);
  const rowDropdownRef = useRef<HTMLDivElement | null>(null)
  const pageDropdownRef = useRef<HTMLDivElement | null>(null)

  const [startDate, setStartDate] = useState<string>("");
  const [endDate, setEndDate] = useState<string>("");

  useEffect(() => {
    if (!open || !rowBtnRef.current) return

    const rect = rowBtnRef.current.getBoundingClientRect()
    const spaceBelow = window.innerHeight - rect.bottom

    setOpenUpRow(spaceBelow < 200) // 200 = threshold aman
  }, [open, pageSize, currentPage])

  useEffect(() => {
    if (!pageOpen || !pageBtnRef.current) return

    const rect = pageBtnRef.current.getBoundingClientRect()
    const spaceBelow = window.innerHeight - rect.bottom

    setOpenUpPage(spaceBelow < 240)
  }, [pageOpen, currentPage, pageSize])

  useEffect(() => {
    if (!pageOpen) return

    const handleResize = () => {
      if (!pageBtnRef.current) return
      const rect = pageBtnRef.current.getBoundingClientRect()
      const spaceBelow = window.innerHeight - rect.bottom
      setOpenUpPage(spaceBelow < 240)
    }

    window.addEventListener("resize", handleResize)
    return () => window.removeEventListener("resize", handleResize)
  }, [pageOpen])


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

  // Helper untuk convert HEX ke RGB
  const hexToRgb = (hex?: string): [number, number, number] | null => {
    if (!hex) return null;
    const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    return result
      ? [
        parseInt(result[1], 16),
        parseInt(result[2], 16),
        parseInt(result[3], 16),
      ]
      : null;
  };

  // Generate PDF untuk Purchase Order
  const generatePoPdf = async (po: PoRow) => {
    try {
      const doc = new jsPDF("p", "mm", "a4");
      const pageWidth = doc.internal.pageSize.getWidth();
      const pageHeight = doc.internal.pageSize.getHeight();

      // Header colors (biru seperti invoice)
      const headerBgColor: [number, number, number] = [0, 112, 192];
      const headerTextColor: [number, number, number] = [255, 255, 255];

      // Load logo
      let logoDataUrl: string | null = null;
      try {
        const logoResponse = await fetch("/images/dawa-logo-2.png");
        const logoBlob = await logoResponse.blob();
        logoDataUrl = await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onloadend = () => resolve(reader.result as string);
          reader.readAsDataURL(logoBlob);
        });
      } catch (err) {
        console.warn("Failed to load logo:", err);
      }

      // Header band (biru) - tidak full width (biar area logo tetap putih)
      const headerBandY = 0;
      const headerBandH = 50;
      const logoAreaRightEdge = 55;
      const headerBandX = logoAreaRightEdge;
      const headerBandW = pageWidth - headerBandX;

      doc.setFillColor(...headerBgColor);
      doc.rect(headerBandX, headerBandY, headerBandW, headerBandH, "F");

      // Logo di kiri (jika berhasil di-load)
      if (logoDataUrl) {
        const logoX = 15;
        const logoW = 24;
        const logoH = 28;
        const logoY = 10;
        doc.addImage(logoDataUrl, "PNG", logoX, logoY, logoW, logoH);
      }

      // Teks ditempatkan di sisi kiri area biru, namun tetap center pada blok teksnya
      const headerTextBlockW = Math.min(90, headerBandW);
      const headerTextX = headerBandX + headerTextBlockW / 2;

      // Title
      doc.setFont("helvetica", "bold");
      doc.setTextColor(...headerTextColor);
      doc.setFontSize(16);
      doc.text("PURCHASE ORDER", headerTextX, 20, { align: "center" });

      doc.setFontSize(12);
      doc.text("DAWA MINUMAN REMPAH", headerTextX, 28, { align: "center" });

      doc.setFont("helvetica", "normal");
      doc.setFontSize(10);
      doc.text(po.createdAt, headerTextX, 38, { align: "center" });

      // Reset text color untuk konten
      doc.setTextColor(0, 0, 0);

      // Info PO
      let yPos = 60;
      doc.setFont("helvetica", "bold");
      doc.setFontSize(11);
      doc.text("Informasi Purchase Order", 15, yPos);

      yPos += 7;
      doc.setFont("helvetica", "normal");
      doc.setFontSize(10);

      const infoLines = [
        { label: "PO Number", value: po.poNumber },
        { label: "Supplier", value: po.supplier },
        { label: "Status", value: getStatusLabel(po.status) },
        { label: "Source", value: po.source === "forecast" ? "Forecast" : "Manual" },
        { label: "Total Qty", value: po.totalQty.toLocaleString("id-ID") },
      ];

      infoLines.forEach((line) => {
        doc.setFont("helvetica", "bold");
        doc.text(`${line.label}:`, 15, yPos);
        doc.setFont("helvetica", "normal");
        doc.text(line.value, 60, yPos);
        yPos += 6;
      });

      // Catatan (jika ada)
      if (po.note) {
        yPos += 3;
        doc.setFont("helvetica", "bold");
        doc.text("Catatan:", 15, yPos);
        yPos += 6;
        doc.setFont("helvetica", "normal");
        doc.setFontSize(9);
        const noteLines = doc.splitTextToSize(po.note, pageWidth - 30);
        doc.text(noteLines, 15, yPos);
        yPos += noteLines.length * 5 + 5;
      }

      // Tabel Items
      yPos += 5;
      const tableData = po.items.map((item, index) => {
        const row: any[] = [
          index + 1,
          item.item_name,
          item.qty_ordered.toLocaleString("id-ID"),
        ];

        // Jika status partial_received, tambahkan kolom qty received
        if (po.status === "partial_received" && item.qty_received !== undefined) {
          row.push(item.qty_received.toLocaleString("id-ID"));
        }

        return row;
      });

      const tableHeaders = ["No", "Nama Item", "Qty Order"];
      if (po.status === "partial_received") {
        tableHeaders.push("Qty Received");
      }

      (autoTable as any)(doc, {
        startY: yPos,
        head: [tableHeaders],
        body: tableData,
        theme: "grid",
        headStyles: {
          fillColor: headerBgColor,
          textColor: headerTextColor,
          fontSize: 10,
          fontStyle: "bold",
          halign: "center",
        },
        bodyStyles: {
          fontSize: 9,
        },
        columnStyles: {
          0: { halign: "center", cellWidth: 15 },
          1: { halign: "left" },
          2: { halign: "right", cellWidth: 30 },
          ...(po.status === "partial_received" ? { 3: { halign: "right", cellWidth: 30 } } : {}),
        },
        margin: { left: 15, right: 15 },
      });

      // Footer
      const finalY = (doc as any).lastAutoTable.finalY || yPos + 50;
      const colWidth = pageWidth / 3;
      const signGap = 25;
      const lineHalfWidth = 20;
      const minBottomPadding = 15;

      let footerY = finalY + 20;
      if (footerY + signGap + minBottomPadding > pageHeight) {
        doc.addPage();
        footerY = 40;
      }

      doc.setFontSize(9);
      doc.setTextColor(0, 0, 0);
      doc.text("Petugas Gudang", colWidth * 2.5, footerY, { align: "center" });

      const lineOffsetY = footerY + signGap;
      doc.line(
        colWidth * 2.5 - lineHalfWidth,
        lineOffsetY,
        colWidth * 2.5 + lineHalfWidth,
        lineOffsetY
      );

      // Save PDF
      const safePoNumber = po.poNumber.replace(/[\\/:*?"<>|]/g, "-");
      doc.save(`PO_${safePoNumber}.pdf`);
    } catch (error) {
      console.error("Error generating PDF:", error);
      alert("Gagal membuat PDF. Silakan coba lagi.");
    }
  };

  const dropdownBtn =
    "h-9 min-w-[70px] rounded-full border border-gray-300 bg-white px-4 text-sm text-gray-800 " +
    "flex items-center justify-between gap-2 hover:border-gray-400 " +
    "focus:outline-none focus:ring-2 focus:ring-emerald-500/40";

  const dropdownMenu =
    "absolute z-10 w-full rounded-xl border border-gray-200 bg-white shadow-lg";

  const dropdownItem = (active: boolean) =>
    `w-full px-4 py-2 text-left text-sm hover:bg-emerald-50
    ${active ? "bg-emerald-100 text-emerald-700 font-medium" : ""}`;

  const loadPoList = async () => {
    try {
      const url = activeWarehouseId
        ? `/api/warehouse/purchase-orders?warehouse_id=${encodeURIComponent(activeWarehouseId)}`
        : "/api/warehouse/purchase-orders";

      const res = await fetch(url);
      const json = await res.json().catch(() => null);
      if (!res.ok || json?.success === false) {
        throw new Error(json?.message || `HTTP ${res.status}`);
      }
      const data: any[] = Array.isArray(json?.data) ? json.data : [];
      const mapped: PoRow[] = data.map((po) => {
        const orderDateFormatted = po.order_date
          ? new Date(po.order_date).toLocaleDateString("id-ID", {
            day: "2-digit",
            month: "short",
            year: "numeric",
          })
          : "-";
        const receivedAtFormatted = po.latest_received_at
          ? new Date(po.latest_received_at).toLocaleDateString("id-ID", {
            day: "2-digit",
            month: "short",
            year: "numeric",
          })
          : "-";
        const combinedDate = `${orderDateFormatted} - ${receivedAtFormatted}`;

        // Format created_at untuk PDF
        const createdAtFormatted = po.created_at
          ? new Date(po.created_at).toLocaleDateString("id-ID", {
            day: "2-digit",
            month: "short",
            year: "numeric",
          })
          : "-";

        return {
          id: po.id as string,
          poNumber: po.po_number as string,
          supplier: (po.supplier_name as string) || "-",
          supplierId: (po.supplier_id as string) || "",
          orderDate: combinedDate,
          createdAt: createdAtFormatted,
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
              unit_cost: Number(it.unit_cost || 0),
            }))
            : [],
        };
      });
      setPoList(mapped);
      setCurrentPage(1);
    } catch (e) {
      console.error("Gagal memuat daftar purchase order", e);
      setPoList([]);
    }
  };

  const actionToStatus: Record<PoAction, "draft" | "approved"> = {
    save_draft: "draft",
    approve: "approved",
  };


  const openEditPo = (po: PoRow) => {
    setEditingPoId(po.id);
    // Prefill header
    if (po.supplierId) {
      setHeaderSupplier(po.supplierId);
    }
    setOrderSource(po.source);
    setPoNote(po.note || "");

    // Prefill daftar item & Qty Order berdasarkan PO yang dipilih
    setRows(
      po.items.map((it) => {
        const wh = warehouseItems.find((w) => w.item_id === it.item_id);
        const qtyOrdered = Number(it.qty_ordered || 0);
        const unitCost =
          it.unit_cost !== undefined && it.unit_cost !== null
            ? Number(it.unit_cost) || 0
            : wh?.base_cost || 0;
        return {
          id: String(it.item_id),
          bahanBaku: String(it.item_name || ""),
          stokGudang: wh?.qty || 0,
          qtyDisarankan: qtyOrdered,
          qtyOrder: qtyOrdered,
          unitCost,
          supplier: po.supplierId,
        } as OrderRow;
      })
    );

    setShowCreatePanel(true);
  };

  const loadWarehouseItems = async () => {
    if (!activeWarehouseId) return;
    try {
      const res = await fetch(
        `/api/warehouse/warehouse-item?warehouse_id=${encodeURIComponent(activeWarehouseId)}`
      );
      if (!res.ok) return;
      const json = await res.json().catch(() => null as any);
      const data: any[] = Array.isArray(json?.data) ? json.data : Array.isArray(json) ? json : [];
      setWarehouseItems(
        data.map((it) => ({
          item_id: String(it.item_id),
          qty: Number(it.qty ?? 0) || 0,
          base_cost: Number(it.base_cost ?? 0) || 0,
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

  const deletePo = async (poId: string) => {
    if (!window.confirm("Apakah Anda yakin ingin menghapus PO ini? Data akan masuk ke Recycle Bin.")) {
      return;
    }
    try {
      const res = await fetch(`/api/warehouse/purchase-orders?id=${encodeURIComponent(poId)}`, {
        method: "DELETE",
      });
      const json = await res.json().catch(() => null as any);
      if (!res.ok || json?.success === false) {
        throw new Error(json?.message || `Gagal menghapus PO (HTTP ${res.status})`);
      }
      await loadPoList();
    } catch (e: any) {
      console.error("Gagal menghapus PO:", e);
      window.alert(e?.message || "Gagal menghapus PO. Coba lagi.");
    }
  };

  useEffect(() => {
    const initData = async () => {
      setIsInitializing(true);
      try {
        const loadSuppliers = async () => {
          const res = await fetch("/api/warehouse/supplier-manage");
          const json = await res.json().catch(() => null);
          if (!res.ok || json?.success === false) {
            throw new Error(json?.message || `HTTP ${res.status}`);
          }
          const data: any[] = Array.isArray(json?.data) ? json.data : [];
          setSuppliers(
            data.map((s) => ({ id: s.id as string, name: s.name as string }))
          );
        };

        await Promise.all([
          loadSuppliers().catch(e => console.error("Gagal memuat supplier untuk Order Supplier List", e)),
          loadPoList(),
          loadWarehouseItems()
        ]);
      } finally {
        setIsInitializing(false);
      }
    };

    initData();
  }, [activeWarehouseId]);

  useEffect(() => {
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

        const mapped: OrderRow[] = recommended.map((d) => {
          const wh = warehouseItems.find((w) => w.item_id === d.id);
          return {
            id: d.id,
            bahanBaku: d.bahanBaku,
            stokGudang: d.stokGudang,
            qtyDisarankan: d.rekomendasiKirim,
            qtyOrder: d.rekomendasiKirim,
            unitCost: wh?.base_cost || 0,
            supplier: "",
          };
        });

        setRows(mapped);
        setForecastRows(mapped);
      } catch (e: any) {
        setError(e?.message || "Gagal memuat rekomendasi");
        setRows([]);
      } finally {
        setLoading(false);
      }
    };

    if (!activeWarehouseId) return;
    loadRecommendations();
  }, [activeWarehouseId, warehouseItems]);

  useEffect(() => {
    if (!supplierDropdownOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      const t = e.target as Node | null;
      if (!t) return;
      if (supplierDropdownRef.current && !supplierDropdownRef.current.contains(t)) {
        setSupplierDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [supplierDropdownOpen]);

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
                unitCost: wh?.base_cost || 0,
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
  }, [headerSupplier, warehouseItems, orderSource, editingPoId]);

  const updateQtyOrder = (id: string, value: number) => {
    setRows((prev) =>
      prev.map((row) => (row.id === id ? { ...row, qtyOrder: value } : row))
    );
  };

  const updateUnitCost = (id: string, value: number) => {
    setRows((prev) =>
      prev.map((row) => (row.id === id ? { ...row, unitCost: value } : row))
    );
  };

  const updateSupplier = (id: string, supplier: string) => {
    setRows((prev) =>
      prev.map((row) => (row.id === id ? { ...row, supplier } : row))
    );
  };

  const validatePoItems = () => {
    const filtered = rows
      .filter((r) => {
        if (!headerSupplier) return false;
        if (allowedItemIds.size === 0) return false;
        return allowedItemIds.has(r.id);
      })
      .filter((r) => r.qtyOrder > 0);

    if (filtered.length === 0) {
      return { ok: false, message: "Isi minimal satu Qty Order untuk membuat PO." };
    }

    const invalidQty = filtered.filter((r) => !Number.isFinite(r.qtyOrder) || r.qtyOrder <= 0);
    const invalidCost = filtered.filter(
      (r) => r.unitCost === undefined || r.unitCost === null || !Number.isFinite(r.unitCost) || r.unitCost <= 0
    );

    if (invalidQty.length > 0 || invalidCost.length > 0) {
      const names = Array.from(
        new Set([
          ...invalidQty.map((r) => r.bahanBaku),
          ...invalidCost.map((r) => r.bahanBaku),
        ])
      );
      return {
        ok: false,
        message:
          "Qty Order dan Harga Beli wajib diisi, dan Qty Order tidak boleh 0.\nPeriksa item:\n- " +
          names.join("\n- "),
      };
    }

    return { ok: true, message: "" };
  };

  const handleOrder = async (targetStatus: "draft" | "approved"): Promise<boolean> => {
    if (!headerSupplier) {
      window.alert("Pilih supplier terlebih dahulu.");
      return false;
    }

    const validation = validatePoItems();
    if (!validation.ok) {
      window.alert(validation.message);
      return false;
    }

    try {
      const isApproved = targetStatus === "approved";
      if (editingPoId) {
        // Mode edit: update status/note/source_type dari PO existing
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

        // Simpan/update unit_cost ke purchase_order_item ketika approve (atau draft), berdasarkan input di UI
        const itemsForPo = rows
          .filter((r) => r.qtyOrder > 0)
          .filter((r) => {
            if (!headerSupplier) return false;
            if (allowedItemIds.size === 0) return false;
            return allowedItemIds.has(r.id);
          })
          .filter((r) => r.unitCost > 0)
          .map((r) => ({
            item_id: r.id,
            qty_ordered: r.qtyOrder,
            unit_cost: r.unitCost,
          }));

        if (itemsForPo.length > 0) {
          const itemsRes = await fetch("/api/warehouse/purchase-order-items", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ purchase_order_id: editingPoId, items: itemsForPo }),
          });
          const itemsJson = await itemsRes.json().catch(() => null as any);
          if (!itemsRes.ok || itemsJson?.success === false) {
            throw new Error(itemsJson?.message || `Gagal menyimpan harga beli item PO (HTTP ${itemsRes.status})`);
          }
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
          .filter((r) => r.unitCost > 0)
          .map((r) => ({ item_id: r.id, qty_ordered: r.qtyOrder, unit_cost: r.unitCost }));

        if (itemsForPo.length === 0) {
          window.alert("Qty Order dan Harga Beli wajib diisi, dan Qty Order tidak boleh 0.");
          return false;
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
            unit_cost: it.unit_cost,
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
      return true;
    } catch (e: any) {
      console.error("Gagal membuat PO:", e);
      window.alert(e?.message || "Gagal membuat purchase order. Coba lagi.");
      return false;
    }
  };

  const effectivePageSize = pageSize === -1 ? (poList.length || 1) : pageSize;
  const totalPages = poList.length > 0 ? Math.ceil(poList.length / effectivePageSize) : 1;
  const safeCurrentPage = Math.min(Math.max(currentPage, 1), totalPages);
  const startIndex = (safeCurrentPage - 1) * effectivePageSize;
  const paginatedPoList = poList.slice(startIndex, startIndex + effectivePageSize);

  const buildPageNumbers = (): (number | string)[] => {
    const pages: (number | string)[] = [];
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
      return pages;
    }

    const showLeftDots = safeCurrentPage > 4;
    const showRightDots = safeCurrentPage < totalPages - 3;

    pages.push(1);
    if (!showLeftDots) {
      for (let i = 2; i <= 5; i++) pages.push(i);
    } else {
      pages.push("...");
      pages.push(safeCurrentPage - 1);
      pages.push(safeCurrentPage);
      pages.push(safeCurrentPage + 1);
    }

    if (!showRightDots) {
      for (let i = totalPages - 4; i <= totalPages; i++) {
        if (!pages.includes(i)) pages.push(i);
      }
    } else {
      pages.push("...");
      pages.push(totalPages);
    }

    return pages;
  };

  const pageNumbers = buildPageNumbers();

  const filteredPoList = poList.filter((po) => {
    if (!startDate && !endDate) return true;
    
    // Parse orderDate. Typical string in po.createdAt is "DD MMM YYYY" or similar.
    // However po.createdAt might be tricky to parse if it's "15 Mar 2026".
    // Alternatively, we use orderDate if it contains " - ". It is safer to rely on po.createdAt
    // Note: po.createdAt earlier was mapped using toLocaleDateString('id-ID', ...).
    // Let's assume we can parse it, or better: we should use the raw created_at which isn't saved in PoRow right now...
    // Actually, po.createdAt in the mapping is a localized string.
    // Let's filter by parsing po.createdAt. Or we can just filter using native Dates if we had raw dates.
    // We'll parse the localized string: e.g. "12 Mar 2026".
    const months: Record<string, string> = { jan: "01", feb: "02", mar: "03", apr: "04", mei: "05", jun: "06", jul: "07", agu: "08", sep: "09", okt: "10", nov: "11", des: "12" };
    let isoDateStr = "";
    if (po.createdAt) {
      const parts = po.createdAt.split(" ");
      if (parts.length === 3) {
        let m = parts[1].toLowerCase().slice(0, 3);
        const mm = months[m] || "01";
        const dd = parts[0].padStart(2, "0");
        isoDateStr = `${parts[2]}-${mm}-${dd}`;
      }
    }

    if (!isoDateStr) return true;
    
    const d = new Date(`${isoDateStr}T12:00:00`);
    if (isNaN(d.getTime())) return true;
    
    if (startDate) {
      const from = new Date(startDate + "T00:00:00");
      if (d < from) return false;
    }
    if (endDate) {
      const to = new Date(endDate + "T23:59:59");
      if (d > to) return false;
    }
    return true;
  });

  const totalFilteredNominal = filteredPoList
    .filter(p => p.status !== "cancelled")
    .reduce((sum, po) => {
      const poTotal = po.items.reduce((itemSum, item) => itemSum + (item.qty_ordered * (item.unit_cost || 0)), 0);
      return sum + poTotal;
    }, 0);

  const formatRp = (n: number | string | null | undefined) =>
    `Rp ${Number(n || 0).toLocaleString("id-ID", { maximumFractionDigits: 0 })}`;

  if (isInitializing) {
    return (
      <div className="w-full flex-1 flex flex-col items-center justify-center min-h-[40vh] gap-6">
        {/* Animated spinner */}
        <div className="relative w-16 h-16 sm:w-20 sm:h-20">
          <div className="absolute inset-0 rounded-full border-4 border-gray-100" />
          <div className="absolute inset-0 rounded-full border-4 border-transparent border-t-[#1283e3] animate-spin" />
          <div className="absolute inset-2 rounded-full border-4 border-transparent border-t-[#82bdf2] animate-spin" style={{ animationDuration: '1.5s', animationDirection: 'reverse' }} />
        </div>

        {/* Pulsing dots */}
        <div className="flex items-center gap-2">
          {[0, 1, 2].map((i) => (
            <span
              key={i}
              className="w-2.5 h-2.5 rounded-full bg-[#1283e3] animate-bounce"
              style={{ animationDelay: `${i * 0.15}s` }}
            />
          ))}
        </div>

        <div className="text-center space-y-1">
          <p className="text-sm sm:text-base font-semibold text-gray-700">
            Memuat Data Transaksi
          </p>
          <p className="text-xs sm:text-sm text-gray-400">
            Sedang mengambil histori pesanan supplier...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full bg-gray-100 p-4 sm:p-6 lg:p-8 flex flex-col">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
        <h1 className="text-lg sm:text-xl font-semibold text-gray-900 truncate">
          {pageTitle}
        </h1>
        {!hideCreateButton && (
          <button
            type="button"
            className="px-3 sm:px-4 py-2 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-semibold shadow-sm"
            onClick={() => {
              setShowCreatePanel((prev) => {
                const next = !prev;
                if (next) {
                  // Buka panel Buat PO dalam keadaan kosong
                  setHeaderSupplier("");
                  setSupplierSearch("");
                  setSupplierError(null);
                  setPoNote("");
                  setOrderSource("manual");
                  setSuccessStatus(null);
                  setPendingAction(null);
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
        )}
      </div>

      {/* Panel 1: Buat / Edit PO */}
      {showCreatePanel && (
        <div className="bg-white shadow-sm rounded-lg border border-gray-200 p-4 sm:p-6 flex flex-col gap-4">
          <div className="flex flex-col lg:flex-row gap-4">
            {/* Kiri: Info PO */}
            <div className="flex-1 space-y-3">
              <div>
                <label className="block text-xs sm:text-sm font-medium text-gray-700 mb-1">Supplier</label>
                <div className="relative" ref={supplierDropdownRef}>
                  <button
                    type="button"
                    className={`w-full px-2 py-2 border rounded-md bg-white text-xs sm:text-sm text-gray-800 focus:outline-none focus:ring-1 focus:ring-emerald-500 text-left ${supplierError ? "border-red-400" : "border-gray-300"
                      }`}
                    onClick={() => setSupplierDropdownOpen((v) => !v)}
                  >
                    {headerSupplier
                      ? suppliers.find((s) => String(s.id) === String(headerSupplier))?.name || "Pilih Supplier"
                      : "Pilih Supplier"}
                  </button>
                  {supplierDropdownOpen && (
                    <div className="absolute z-20 mt-1 w-full rounded-md border border-gray-200 bg-white shadow-lg">
                      <div className="p-2 border-b border-gray-100">
                        <input
                          type="text"
                          value={supplierSearch}
                          onChange={(e) => setSupplierSearch(e.target.value)}
                          className="w-full px-2 py-2 border border-gray-300 rounded-md bg-white text-xs sm:text-sm text-gray-800 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                          placeholder="Cari supplier..."
                          autoFocus
                        />
                      </div>
                      <div className="max-h-56 overflow-auto">
                        {(() => {
                          const q = supplierSearch.trim().toLowerCase();
                          const filtered = q
                            ? suppliers.filter((s) =>
                              (s.name || "")
                                .toString()
                                .toLowerCase()
                                .includes(q)
                            )
                            : suppliers;

                          if (filtered.length === 0) {
                            return (
                              <div className="px-3 py-3 text-[11px] text-gray-500 text-center">
                                Tidak ada supplier yang cocok.
                              </div>
                            );
                          }

                          return (
                            <ul className="divide-y divide-gray-100">
                              {filtered.map((s) => (
                                <li key={s.id}>
                                  <button
                                    type="button"
                                    className={`w-full px-3 py-2 text-left text-xs sm:text-sm hover:bg-emerald-50 ${String(s.id) === String(headerSupplier)
                                      ? "bg-emerald-100 text-emerald-700 font-medium"
                                      : "text-gray-800"
                                      }`}
                                    onClick={() => {
                                      const value = String(s.id);
                                      setHeaderSupplier(value);
                                      setSupplierDropdownOpen(false);
                                      setSupplierSearch("");
                                      if (value) {
                                        setSupplierError(null);
                                        setWarningSupplier(false);
                                      }
                                    }}
                                  >
                                    {s.name}
                                  </button>
                                </li>
                              ))}
                            </ul>
                          );
                        })()}
                      </div>
                    </div>
                  )}
                </div>
                {supplierError && (
                  <p
                    className="mt-1 text-[11px] sm:text-xs text-red-500 inline-block"
                    style={
                      warningSupplier
                        ? { animation: "shake 0.3s ease-in-out" }
                        : undefined
                    }
                  >
                    {supplierError}
                  </p>
                )}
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
                                unitCost: wh?.base_cost || 0,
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
                <div className="text-xs text-gray-500">Belum ada item yang diatur di Master Supplier</div>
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
                      <th className="px-2 py-2 text-center font-semibold text-gray-600 whitespace-nowrap">Harga Beli</th>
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
                          <td className="px-2 py-2 text-center whitespace-nowrap">
                            <input
                              type="number"
                              min={0}
                              className="w-24 sm:w-28 px-2 py-1 border border-gray-300 rounded-md text-[11px] sm:text-xs text-gray-800 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                              placeholder="0"
                              value={row.unitCost === 0 ? "" : row.unitCost}
                              onChange={(e) => {
                                const raw = Number(e.target.value);
                                const safe = !isNaN(raw) && raw >= 0 ? raw : 0;
                                updateUnitCost(row.id, safe);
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
                onClick={() => {
                  if (!headerSupplier) {
                    setSupplierError("Pilih supplier terlebih dahulu");
                    setWarningSupplier(false);
                    // trigger ulang animasi
                    requestAnimationFrame(() => {
                      setWarningSupplier(true);
                    });
                    return;
                  }
                  setPendingAction("save_draft");
                }}
              >
                Save Draft
              </button>
            )}
            <button
              type="button"
              className="px-3 sm:px-4 py-2 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-semibold shadow-sm"
              onClick={() => {
                if (!headerSupplier) {
                  setSupplierError("Pilih supplier terlebih dahulu");
                  setWarningSupplier(false);
                  requestAnimationFrame(() => {
                    setWarningSupplier(true);
                  });
                  return;
                }
                setPendingAction("approve");
              }}
            >
              Approve
            </button>
          </div>
        </div>
      )}

      {/* Panel 2: Daftar PO */}
      
      {!showCreatePanel && (
        <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-white rounded-lg border border-gray-200 p-4 shadow-sm flex flex-col justify-center">
            <div className="flex items-center gap-1.5 h-9 bg-white sm:w-min px-2 rounded-md border border-gray-300">
              <input
                type="date"
                className="bg-transparent border-none text-[11px] sm:text-xs md:text-sm text-gray-800 focus:outline-none focus:ring-0 px-0 outline-none"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                style={{ width: "105px" }}
                title="Dari Tanggal"
              />
              <span className="text-gray-400">-</span>
              <input
                type="date"
                className="bg-transparent border-none text-[11px] sm:text-xs md:text-sm text-gray-800 focus:outline-none focus:ring-0 px-0 outline-none"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                style={{ width: "105px" }}
                title="Sampai Tanggal"
              />
            </div>
            {(startDate || endDate) && (
              <button
                onClick={() => { setStartDate(""); setEndDate(""); }}
                className="text-[10px] text-blue-600 hover:text-blue-800 hover:underline cursor-pointer font-medium mt-2 self-start"
              >
                Reset Filter Tanggal
              </button>
            )}
          </div>
          <div className="bg-white rounded-lg border border-gray-200 p-4 shadow-sm">
            <div className="text-sm font-medium text-gray-500">Total Nominal Pembelian</div>
            <div className="text-2xl font-bold text-gray-900 mt-1">{formatRp(totalFilteredNominal)}</div>
            <div className="text-xs text-gray-400 mt-1">{filteredPoList.filter(p => p.status !== "cancelled").length} Transaksi Selesai/Aktif</div>
          </div>
        </div>
      )}

      <div className="bg-white shadow-sm rounded-lg border border-gray-200 p-4 sm:p-6 mt-4">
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
              {filteredPoList.slice((currentPage - 1) * pageSize, currentPage * pageSize).map((po) => (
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
                      <div className="flex items-center justify-center gap-1">
                        <button
                          type="button"
                          className="px-2 py-1 rounded-md border border-gray-300 text-gray-700 bg-white hover:bg-gray-50 text-[10px] sm:text-xs font-semibold"
                          onClick={() => setViewPo(po)}
                        >
                          View
                        </button>
                        <button
                          type="button"
                          className="px-2 py-1 rounded-md border border-blue-500 text-blue-700 bg-blue-50 hover:bg-blue-100 text-[10px] sm:text-xs font-semibold"
                          onClick={() => generatePoPdf(po)}
                          title="Export PDF"
                        >
                          PDF
                        </button>
                      </div>
                    )}
                    {po.status !== "draft" &&
                      po.status !== "approved" &&
                      po.status !== "sent" &&
                      po.status !== "partial_received" &&
                      po.status !== "received" && (
                        <div className="flex items-center justify-center gap-1">
                          <button
                            type="button"
                            className="px-2 py-1 rounded-md border border-gray-300 text-gray-700 bg-white hover:bg-gray-50 text-[10px] sm:text-xs font-semibold"
                            onClick={() => setViewPo(po)}
                          >
                            View
                          </button>
                          <button
                            type="button"
                            className="px-2 py-1 rounded-md border border-red-500 text-red-700 bg-red-50 hover:bg-red-100 text-[10px] sm:text-xs font-semibold"
                            onClick={() => deletePo(po.id)}
                          >
                            Hapus
                          </button>
                        </div>
                      )}
                    {/* Selalu tambahkan opsi Hapus untuk draft / cancel, atau jika mau tambahkan untuk semua bisa di luar block ini.
                        Kita tambahkan Hapus juga untuk status lain jika dibutuhkan, misal sebagai icon tong sampah. */}
                    {(po.status === "draft" || po.status === "approved" || po.status === "sent" || po.status === "partial_received" || po.status === "received") && (
                      <div className="flex items-center justify-center gap-1 mt-1">
                        <button
                          type="button"
                          className="px-2 py-1 w-full rounded-md border border-red-500 text-red-700 bg-red-50 hover:bg-red-100 text-[10px] sm:text-xs font-semibold"
                          onClick={() => deletePo(po.id)}
                        >
                          Hapus (Recycle Bin)
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {poList.length > 0 && (
          <div className="mt-4 flex flex-col sm:flex-row sm:flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1 text-xs sm:text-sm">
              <button
                type="button"
                className="h-8 w-8 flex items-center justify-center rounded-full border border-gray-300 text-gray-600 disabled:opacity-40 disabled:cursor-not-allowed"
                onClick={() => setCurrentPage(1)}
                disabled={safeCurrentPage === 1}
              >
                «
              </button>
              <button
                type="button"
                className="h-8 w-8 flex items-center justify-center rounded-full border border-gray-300 text-gray-600 disabled:opacity-40 disabled:cursor-not-allowed"
                onClick={() => setCurrentPage(Math.max(safeCurrentPage - 1, 1))}
                disabled={safeCurrentPage === 1}
              >
                ‹
              </button>
              {pageNumbers.map((p, idx) =>
                typeof p === "number" ? (
                  <button
                    key={p}
                    type="button"
                    className={`h-8 min-w-[2rem] px-2 flex items-center justify-center rounded-full border text-xs sm:text-sm ${p === safeCurrentPage
                      ? "bg-blue-600 text-white border-blue-600"
                      : "bg-white text-gray-700 border-gray-300 hover:bg-gray-50"
                      }`}
                    onClick={() => setCurrentPage(p)}
                  >
                    {p}
                  </button>
                ) : (
                  <span
                    key={`dots-${idx}`}
                    className="h-8 px-2 flex items-center justify-center text-gray-400 text-xs sm:text-sm sm:hidden"
                  >
                    ...
                  </span>
                )
              )}
              <button
                type="button"
                className="h-8 w-8 flex items-center justify-center rounded-full border border-gray-300 text-gray-600 disabled:opacity-40 disabled:cursor-not-allowed"
                onClick={() => setCurrentPage(Math.min(safeCurrentPage + 1, totalPages))}
                disabled={safeCurrentPage === totalPages}
              >
                ›
              </button>
              <button
                type="button"
                className="h-8 w-8 flex items-center justify-center rounded-full border border-gray-300 text-gray-600 disabled:opacity-40 disabled:cursor-not-allowed"
                onClick={() => setCurrentPage(totalPages)}
                disabled={safeCurrentPage === totalPages}
              >
                »
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2 justify-center sm:justify-end text-xs sm:text-sm text-gray-700">
              <span>Row :</span>
              <div className="relative">
                <button
                  ref={rowBtnRef}
                  onClick={() => {
                    if (rowBtnRef.current) {
                      const rect = rowBtnRef.current.getBoundingClientRect()
                      const spaceBelow = window.innerHeight - rect.bottom
                      setOpenUpRow(spaceBelow < 200)
                    }
                    setOpen((prev) => !prev)
                  }}
                  className={dropdownBtn}
                >
                  {pageSize === -1 ? "All" : pageSize}
                  <svg className="h-4 w-4 text-gray-400" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </button>

                {open && (
                  <div className={`${dropdownMenu} ${openUpRow ? "bottom-full mb-1" : "top-full mt-1"}`}
                  >
                    {sizes.map((size) => (
                      <button
                        key={size}
                        onClick={() => {
                          setPageSize(size);
                          setCurrentPage(1);
                          setOpen(false);
                        }}
                        className={dropdownItem(size === pageSize)}
                      >
                        {size}
                      </button>
                    ))}
                    <button
                      key="all"
                      onClick={() => {
                        setPageSize(-1);
                        setCurrentPage(1);
                        setOpen(false);
                      }}
                      className={dropdownItem(pageSize === -1)}
                    >
                      All
                    </button>
                  </div>
                )}
              </div>

              <span>Page :</span>
              <div className="relative">
                <button
                  ref={pageBtnRef}
                  onClick={() => setPageOpen(!pageOpen)}
                  className={dropdownBtn}
                >
                  {safeCurrentPage}
                  <svg className="h-4 w-4 text-gray-400" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </button>

                {pageOpen && (
                  <div ref={pageDropdownRef} className={`${dropdownMenu} max-h-56 overflow-auto ${openUpPage ? "bottom-full mb-1" : "top-full mt-1"}`}>
                    {Array.from({ length: totalPages }).map((_, i) => {
                      const p = i + 1;
                      return (
                        <button
                          key={p}
                          onClick={() => {
                            setCurrentPage(p);
                            setPageOpen(false);
                          }}
                          className={dropdownItem(p === safeCurrentPage)}
                        >
                          {p}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
              <span>of {totalPages}</span>
            </div>
          </div>
        )}
      </div>

      {/* Modal View PO */}
      {viewPo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/20">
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
            <div className="px-4 py-3 border-t flex justify-between items-center">
              <button
                type="button"
                className="px-4 py-1.5 rounded-md border border-blue-500 text-blue-700 bg-blue-50 hover:bg-blue-100 text-xs sm:text-sm font-semibold"
                onClick={() => generatePoPdf(viewPo)}
              >
                Export PDF
              </button>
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

      {/* Modal konfirmasi untuk Save Draft / Approve */}
      {pendingAction && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="bg-white rounded-lg shadow-lg max-w-sm w-full mx-4">
            <div className="px-4 py-3 border-none flex justify-between items-center">
            </div>
            <div className="px-4 py-4 text-sm text-center sm:text-lg text-gray-700">
              {pendingAction === "save_draft" && (
                <p>PO yang dibuat akan masuk ke draft?</p>
              )}
              {pendingAction === "approve" && (
                <p>PO yang dibuat akan diapprove?</p>
              )}
            </div>
            <div className="px-4 py-3 border-none flex justify-end gap-2">
              <button
                type="button"
                className="px-3 sm:px-4 py-1.5 rounded-md border border-gray-300 text-gray-700 bg-white hover:bg-gray-50 text-xs sm:text-sm font-semibold"
                onClick={() => setPendingAction(null)}
              >
                Batal
              </button>
              <button
                type="button"
                className="px-3 sm:px-4 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-semibold"
                onClick={async () => {
                  const action = pendingAction!;
                  const status = actionToStatus[action];
                  try {
                    setPendingAction(null);
                    const ok = await handleOrder(status);
                    if (ok) {
                      setSuccessStatus(action);
                    }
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="bg-white rounded-lg shadow-lg max-w-sm w-full mx-4">
            <div className="px-4 py-3 border-none flex justify-between items-center">
            </div>
            <div className="px-4 py-4 text-xs border-none text-center sm:text-sm text-gray-700">
              {successStatus === "save_draft" && <p>PO berhasil masuk ke draft</p>}
              {successStatus === "approve" && <p>PO berhasil diapprove</p>}
            </div>
            <div className="px-4 py-3 border-none flex justify-end">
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
    </div>
  );
}
