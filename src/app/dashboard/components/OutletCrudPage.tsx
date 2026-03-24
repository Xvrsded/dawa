"use client";

import { useEffect, useState, useRef } from "react";
import XLSX from "xlsx-js-style";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import {
  SearchIcon,
  PlusIcon,
  EditIcon,
  TrashIcon,
  SaveIcon,
  XIcon,
  MapPinIcon,
  PhoneIcon,
  UserIcon,
  BuildingIcon,
  HomeIcon,
  Eye,
  EyeOff
} from "lucide-react";

interface OutletData {
  id: string;
  code?: string | null;
  idUsername: string;
  namaPenjaga: string;
  namaOutlet: string;
  nomorWa: string;
  lokasiGoogleMaps: string;
  latitude: string;
  longitude: string;
  alamatOutlet: string;
  alamatRumahPenjaga: string;
  gpsToleranceMeters: string;
  categoryIds: string[];
  namaPemilik: string[];
  waPemilik: string[];
  akunPenjagaFullName: string;
  akunPenjagaPhone: string;
  akunPenjagaUsername: string;
  akunPenjagaEmail: string;
  akunPenjagaPassword: string;
  scheduleIn: string;
  scheduleOut: string;
  keeperUserId?: string | null;
  keeperIsActive?: boolean | null;
  firstTransactionAt?: string | null;
}

export default function OutletCrudPage() {
  const [outlets, setOutlets] = useState<OutletData[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const [outletCategories, setOutletCategories] = useState<Array<{ id: string; name: string }>>([]);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [isCreatingCategory, setIsCreatingCategory] = useState(false);
  const [showAddCategoryModal, setShowAddCategoryModal] = useState(false);
  const [isCategoryDropdownOpen, setIsCategoryDropdownOpen] = useState(false);
  const categoryDropdownRef = useRef<HTMLDivElement>(null);

  const mapsResolveTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastMapsResolveInputRef = useRef<string>("");
  const mapsResolveAbortRef = useRef<AbortController | null>(null);

  const [isResolvingMapsShortlink, setIsResolvingMapsShortlink] = useState(false);

  const [categoryFilterIds, setCategoryFilterIds] = useState<string[]>([]);
  const [isCategoryFilterDropdownOpen, setIsCategoryFilterDropdownOpen] = useState(false);
  const categoryFilterDropdownRef = useRef<HTMLDivElement>(null);

  const [activeSubmenu, setActiveSubmenu] = useState<'outlets' | 'categories'>('outlets');
  const [isCategoryCrudModalOpen, setIsCategoryCrudModalOpen] = useState(false);
  const [categoryCrudName, setCategoryCrudName] = useState('');
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(null);
  const [isSavingCategory, setIsSavingCategory] = useState(false);
  const [deletingCategoryId, setDeletingCategoryId] = useState<string | null>(null);

  const [sortKey, setSortKey] = useState<
    | "code"
    | "idUsername"
    | "namaOutlet"
    | "namaPenjaga"
    | "nomorWa"
    | "alamatOutlet"
    | "firstTransactionAt"
    | "keeperIsActive"
    | null
  >(null);
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isLimitModalOpen, setIsLimitModalOpen] = useState(false);
  const [editingOutlet, setEditingOutlet] = useState<OutletData | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [passwordError, setPasswordError] = useState<string>("");
  const [showKeeperPassword, setShowKeeperPassword] = useState(false);
  const [showKeeperPasswordConfirm, setShowKeeperPasswordConfirm] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [formData, setFormData] = useState<OutletData>({
    id: "",
    code: "",
    idUsername: "",
    namaPenjaga: "",
    namaOutlet: "",
    nomorWa: "",
    lokasiGoogleMaps: "",
    latitude: "",
    longitude: "",
    alamatOutlet: "",
    alamatRumahPenjaga: "",
    gpsToleranceMeters: "",
    categoryIds: [],
    namaPemilik: [""],
    waPemilik: [""],
    akunPenjagaFullName: "",
    akunPenjagaPhone: "",
    akunPenjagaUsername: "",
    akunPenjagaEmail: "",
    akunPenjagaPassword: "",
    scheduleIn: "",
    scheduleOut: "",
    keeperUserId: null,
    keeperIsActive: null,
  });

  // State for import/export functionality
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isImporting, setIsImporting] = useState(false);
  const [feedbackMessage, setFeedbackMessage] = useState<string>("");
  const [feedbackType, setFeedbackType] = useState<"success" | "error" | "">("");
  const [showExportModal, setShowExportModal] = useState(false);

  // State for delete confirmation modal
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [outletToDelete, setOutletToDelete] = useState<{ id: string; name: string } | null>(null);

  // State for unsaved changes confirmation modal
  const [showUnsavedModal, setShowUnsavedModal] = useState(false);

  // State for bulk selection and delete
  const [selectedOutlets, setSelectedOutlets] = useState<string[]>([]);
  const [showBulkDeleteModal, setShowBulkDeleteModal] = useState(false);

  // State for pagination
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);

  const HIDE_NO_FIRST_TX_KEY = "outletCrud.hideNoFirstTransaction";

  const [hideNoFirstTransaction, setHideNoFirstTransaction] = useState(() => {
    try {
      return localStorage.getItem(HIDE_NO_FIRST_TX_KEY) === "true";
    } catch {
      return false;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(
        HIDE_NO_FIRST_TX_KEY,
        hideNoFirstTransaction ? "true" : "false"
      );
    } catch {
      // ignore
    }
  }, [hideNoFirstTransaction, HIDE_NO_FIRST_TX_KEY]);

  const fetchCategories = async () => {
    try {
      const res = await fetch('/api/outlet-category', { cache: 'no-store' });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success && Array.isArray(json?.data)) {
        setOutletCategories(json.data);
      }
    } catch (e) {
      console.error('❌ Error fetching outlet categories', e);
    }
  };

  const filteredOutlets = outlets
    .filter((outlet) => {
      const sq = searchQuery.toLowerCase();
      return (
        outlet.namaOutlet.toLowerCase().includes(sq) ||
        outlet.namaPenjaga.toLowerCase().includes(sq) ||
        (outlet.code || "").toLowerCase().includes(sq) ||
        (outlet.alamatOutlet || "").toLowerCase().includes(sq)
      );
    })
    .filter((outlet) => {
      if (!Array.isArray(categoryFilterIds) || categoryFilterIds.length === 0) return true;
      const ids = Array.isArray(outlet.categoryIds) ? outlet.categoryIds : [];
      if (ids.length === 0) return false;
      return ids.some((id) => categoryFilterIds.includes(id));
    })
    .filter((outlet) => {
      if (!hideNoFirstTransaction) return true;
      return !!outlet.firstTransactionAt;
    });

  const sortedOutlets = (() => {
    if (!sortKey) return filteredOutlets;
    const dir = sortDir === "asc" ? 1 : -1;
    const arr = [...filteredOutlets];
    arr.sort((a, b) => {
      const safe = (v: any) => (v ?? "").toString().toLowerCase();
      if (sortKey === "keeperIsActive") {
        const av = a.keeperIsActive !== false;
        const bv = b.keeperIsActive !== false;
        if (av === bv) return 0;
        return (av ? 1 : 0) > (bv ? 1 : 0) ? dir : -dir;
      }
      if (sortKey === "firstTransactionAt") {
        const at = a.firstTransactionAt ? new Date(a.firstTransactionAt).getTime() : 0;
        const bt = b.firstTransactionAt ? new Date(b.firstTransactionAt).getTime() : 0;
        if (at === bt) return 0;
        return at > bt ? dir : -dir;
      }
      const av = safe((a as any)[sortKey]);
      const bv = safe((b as any)[sortKey]);
      if (av === bv) return 0;
      return av > bv ? dir : -dir;
    });
    return arr;
  })();

  // Helpers: format WhatsApp number to always start with +62
  const formatWa = (raw: string) => {
    // keep only digits
    let digits = raw.replace(/\D/g, "");
    if (digits.length === 0) return "+62"; // minimal prefix
    // if starts with 0 -> convert to 62
    if (digits.startsWith("0")) {
      digits = "62" + digits.slice(1);
    }
    // ensure starts with 62
    if (!digits.startsWith("62")) {
      digits = "62" + digits;
    }
    return "+" + digits;
  };

  const validateKeeperPassword = (password: string) => {
    const pw = String(password || "");
    if (pw.length < 8) return "Password minimal 8 karakter.";
    if (!/[A-Z]/.test(pw)) return "Password harus mengandung minimal 1 huruf kapital.";
    if (!/[0-9]/.test(pw)) return "Password harus mengandung minimal 1 angka.";
    if (!/[^A-Za-z0-9]/.test(pw)) return "Password harus mengandung minimal 1 simbol.";
    return "";
  };

  // Helpers: parse lat,lng from Google Maps URL ATAU teks koordinat langsung
  const parseLatLngFromUrl = (raw: string): { lat: string; lng: string } | null => {
    if (!raw) return null;
    try {
      const url = String(raw).trim();

      // pattern 1: ...@lat,lng,zoom
      const atMatch = url.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/);
      if (atMatch) {
        return { lat: atMatch[1], lng: atMatch[2] };
      }
      // pattern 2: ?q=lat,lng or &q=lat,lng
      const qMatch = url.match(/[?&]q=(-?\d+\.\d+),(-?\d+\.\d+)/);
      if (qMatch) {
        return { lat: qMatch[1], lng: qMatch[2] };
      }

      // pattern 3: /search/lat,lng di path (contoh: /maps/search/-6.187315,+106.869101?...)
      const searchPathMatch = url.match(/\/search\/([+-]?\d+(?:\.\d+)?)\s*,\s*([+-]?\d+(?:\.\d+)?)/);
      if (searchPathMatch) {
        return { lat: searchPathMatch[1], lng: searchPathMatch[2] };
      }

      // pattern 4: format !3dLAT!4dLNG (sering muncul di URL hasil share)
      const placeMatch = url.match(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/);
      if (placeMatch) {
        return { lat: placeMatch[1], lng: placeMatch[2] };
      }

      // pattern 5: teks koordinat langsung "lat,lng" (mis: -7.12345, 112.54321)
      const coordMatch = url.match(/^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/);
      if (coordMatch) {
        return { lat: coordMatch[1], lng: coordMatch[2] };
      }
    } catch {
      // ignore
    }
    return null;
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
  const handleDownloadTemplate = async () => {
    try {
      const currentFormOwners = formData.namaPemilik.length;
      const maxOwners = Math.max(currentFormOwners, 3);

      const title = [["TEMPLATE IMPORT AKUN OUTLET"]];
      const instruction = [["PENTING: Isi semua kolom yang diperlukan. Kode Outlet digunakan sebagai ID untuk update data."]];

      const baseHeaders = [
        "No",
        "Kode Outlet",
        "Nama Outlet",
        "Kategori Mitra",
        "Nama Penjaga Outlet",
        "No. WhatsApp Outlet",
        "Alamat Outlet",
        "Alamat Rumah Penjaga",
        "Link Google Maps",
        "Latitude",
        "Longitude",
        "Toleransi Jarak Absensi",
        "Jam Masuk (HH:MM)",
        "Jam Pulang (HH:MM)",
        "Username Akun Penjaga",
        "Nama Lengkap Akun Penjaga",
        "Email Akun Penjaga",
        "No. WA Akun Penjaga",
        "Password Akun Penjaga",
      ];

      const ownerHeaders: string[] = [];
      for (let i = 1; i <= maxOwners; i++) {
        ownerHeaders.push(`Nama Pemilik ${i}`, `WA Pemilik ${i}`);
      }

      const headers = [baseHeaders.concat(ownerHeaders)];

      const sampleRows = Array.from({ length: 5 }, (_, index) => {
        const row: any[] = [
          index + 1,
          "",
          "",
          "", // Kategori Mitra
          "",
          "",
          "",
          "",
          "",
          "",
          "",
          "100", // Toleransi Jarak Absensi
          "15:00",
          "01:00",
          "",
          "",
          "",
          "",
          "",
        ];

        for (let i = 0; i < maxOwners; i++) {
          row.push("", "");
        }
        return row;
      });

      const data = [...title, ...instruction, ...headers, ...sampleRows];
      const workbook = XLSX.utils.book_new();
      const worksheet = XLSX.utils.aoa_to_sheet(data);

      worksheet["!merges"] = [
        { s: { r: 0, c: 0 }, e: { r: 0, c: baseHeaders.length + ownerHeaders.length - 1 } },
        { s: { r: 1, c: 0 }, e: { r: 1, c: baseHeaders.length + ownerHeaders.length - 1 } },
      ];

      const baseWidths = [
        { wch: 5 },  // No
        { wch: 12 }, // Kode Outlet
        { wch: 22 }, // Nama Outlet
        { wch: 25 }, // Kategori Mitra
        { wch: 22 }, // Nama Penjaga Outlet
        { wch: 18 }, // No. WhatsApp Outlet
        { wch: 30 }, // Alamat Outlet
        { wch: 30 }, // Alamat Rumah Penjaga
        { wch: 35 }, // Link Google Maps
        { wch: 14 }, // Latitude
        { wch: 14 }, // Longitude
        { wch: 25 }, // Toleransi Jarak Absensi
        { wch: 16 }, // Jam Masuk
        { wch: 16 }, // Jam Pulang
        { wch: 18 }, // Username Akun Penjaga
        { wch: 22 }, // Nama Lengkap Akun Penjaga
        { wch: 25 }, // Email Akun Penjaga
        { wch: 18 }, // No. WA Akun Penjaga
        { wch: 20 }, // Password Akun Penjaga
      ];
      const ownerWidths = new Array(maxOwners).fill(null).flatMap(() => [{ wch: 20 }, { wch: 16 }]);
      worksheet["!cols"] = baseWidths.concat(ownerWidths);
      worksheet["!rows"] = [{ hpt: 30 }, { hpt: 40 }, { hpt: 30 }];

      XLSX.utils.book_append_sheet(workbook, worksheet, "Template Outlet");
      const date = new Date().toISOString().split("T")[0];
      XLSX.writeFile(workbook, `Template_Outlet_${date}.xlsx`);
      showFeedback("success", "Template berhasil didownload!");
    } catch (error) {
      console.error("Error downloading template:", error);
      showFeedback("error", "Gagal mendownload template. Silakan coba lagi.");
    }
  };

  // Import function
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsImporting(true);
    let successCount = 0;
    let failCount = 0;

    try {
      const arrayBuffer = await file.arrayBuffer();
      const workbook = XLSX.read(arrayBuffer);
      const sheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[sheetName];
      const jsonData = XLSX.utils.sheet_to_json(worksheet, { range: 2 }) as any[];

      if (jsonData.length === 0) {
        showFeedback("error", "File Excel kosong atau format salah");
        return;
      }

      // === AUTO-CREATE KATEGORI ===
      // 1. Fetch kategori yang sudah ada
      let localCategories: { id: string; name: string }[] = [];
      try {
        const catRes = await fetch('/api/outlet-category', { cache: 'no-store' });
        const catJson = await catRes.json().catch(() => null);
        if (catRes.ok && catJson?.success && Array.isArray(catJson?.data)) {
          localCategories = catJson.data;
        }
      } catch (e) {
        console.warn('⚠️ Gagal fetch outlet categories saat import', e);
      }

      // 2. Kumpulkan semua nama kategori unik dari Excel
      const allCategoryNamesInExcel = new Set<string>();
      for (const row of jsonData) {
        const normRow: any = {};
        Object.keys(row).forEach((k) => {
          normRow[k.replace(/[^a-z0-9]/gi, '').toLowerCase()] = (row as any)[k];
        });
        const katRaw = (normRow['kategorimitra'] || '').toString().trim();
        if (katRaw) {
          katRaw.split(',').forEach((k: string) => {
            const kTrim = k.trim();
            if (kTrim) allCategoryNamesInExcel.add(kTrim);
          });
        }
      }

      // 3. Auto-create kategori yang belum ada di DB
      const existingNames = new Set(localCategories.map(c => c.name.toLowerCase()));
      for (const catName of allCategoryNamesInExcel) {
        if (!existingNames.has(catName.toLowerCase())) {
          try {
            const createRes = await fetch('/api/outlet-category', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ name: catName }),
            });
            const createJson = await createRes.json().catch(() => null);
            if (createRes.ok && createJson?.success && createJson?.data) {
              localCategories.push(createJson.data);
              console.log(`✅ Auto-created kategori: "${catName}" → id: ${createJson.data.id}`);
            } else {
              console.warn(`⚠️ Gagal auto-create kategori: "${catName}"`, createJson);
            }
          } catch (e) {
            console.warn(`⚠️ Error auto-create kategori: "${catName}"`, e);
          }
        }
      }

      // Update state dengan kategori terbaru
      setOutletCategories([...localCategories]);
      console.log(`✅ Total kategori tersedia untuk import: ${localCategories.length}`, localCategories.map(c => c.name));

      for (const row of jsonData) {
        const normalizedRow: any = {};
        Object.keys(row).forEach((key) => {
          // Removes ALL non-alphanumeric characters (spaces, dots, parens, hyphens)
          const normalizedKey = key.replace(/[^a-z0-9]/gi, "").toLowerCase();
          normalizedRow[normalizedKey] = (row as any)[key];
        });

        const namaOutlet = normalizedRow["namaoutlet"];
        if (!namaOutlet) {
          // Baris kosong/header - skip tanpa dihitung sebagai gagal
          console.warn("⚠️ Skipping row with no outlet name:", Object.entries(row).slice(0, 3));
          continue;
        }

        // DEBUG: log normalized keys dari row pertama untuk verifikasi mapping
        if (successCount === 0 && failCount === 0) {
          console.log("🔍 DEBUG normalized keys (row pertama):", Object.keys(normalizedRow));
          console.log("🔍 keeperDisplayName value:", normalizedRow["namapenjagaoutlet"], "||", normalizedRow["namapenjaga"]);
          console.log("🔍 keeperUsername value:", normalizedRow["usernameakunpenjaga"]);
        }

        const namaPemilikArray: string[] = [];
        const waPemilikArray: string[] = [];
        const ownerNameColumns = Object.keys(normalizedRow)
          .filter((k) => k.startsWith("namapemilik"))
          .map((k) => {
            const m = k.match(/namapemilik(\d+)/);
            return m ? parseInt(m[1]) : 0;
          })
          .filter((n) => n > 0);
        const maxOwners = ownerNameColumns.length > 0 ? Math.max(...ownerNameColumns) : 3;

        for (let i = 1; i <= maxOwners; i++) {
          const nama = normalizedRow[`namapemilik${i}`];
          const wa = normalizedRow[`wapemilik${i}`];
          if (nama || wa) {
            namaPemilikArray.push(nama || "");
            waPemilikArray.push(wa || "");
          }
        }
        if (namaPemilikArray.length === 0 && normalizedRow["namapemilik"]) {
          namaPemilikArray.push(normalizedRow["namapemilik"]);
          waPemilikArray.push(normalizedRow["wapemilik"] || "");
        }

        let latitude = normalizedRow["latitude"];
        let longitude = normalizedRow["longitude"];
        const mapLink = normalizedRow["linkgooglemaps"];
        if ((!latitude || !longitude) && mapLink) {
          const parsed = parseLatLngFromUrl(mapLink);
          if (parsed) {
            latitude = parsed.lat;
            longitude = parsed.lng;
          }
        }

        // Handle multiple categories mapping by matching string to active localCategories
        const katMitraRaw = (normalizedRow["kategorimitra"] || "").toString().trim();
        let categoryIdsMapped: string[] | undefined = undefined; // undefined = don't update categories
        if (katMitraRaw && localCategories.length > 0) {
          const names = katMitraRaw.split(',').map((x: string) => x.trim().toLowerCase());
          const matchedCats = localCategories.filter(c => names.includes(c.name.toLowerCase()));
          if (matchedCats.length > 0) {
            categoryIdsMapped = matchedCats.map(c => c.id);
          } else {
            console.warn(`⚠️ Kategori "${katMitraRaw}" tidak ditemukan di kategori yang tersedia untuk outlet: ${namaOutlet}`);
          }
        } else if (katMitraRaw && localCategories.length === 0) {
          console.warn(`⚠️ Gagal load kategori! Kategori untuk "${namaOutlet}" dilewati.`);
        }

        const payload: any = {
          code: normalizedRow["kodeoutlet"] || undefined,
          name: namaOutlet,
          address: normalizedRow["alamatoutlet"] || "",
          phone: normalizedRow["nowhatsappoutlet"] || normalizedRow["whatsapp"] || "",
          latitude: latitude || null,
          longitude: longitude || null,
          mess_adress: normalizedRow["alamatrumahpenjaga"] || "",
          gps_tolerance_meters: normalizedRow["toleransijarakabsensi"] ? Number(normalizedRow["toleransijarakabsensi"]) : null,
          ownerNames: namaPemilikArray,
          ownerWas: waPemilikArray,
          keeperDisplayName: normalizedRow["namapenjagaoutlet"] || normalizedRow["namapenjaga"] || undefined,
          keeperWa: normalizedRow["nowhatsappoutlet"] || normalizedRow["whatsapp"] || undefined,
          keeperUsername: normalizedRow["usernameakunpenjaga"] || undefined,
          keeperFullName: normalizedRow["namalengkapakunpenjaga"] || normalizedRow["namapenjagaoutlet"] || undefined,
          keeperEmail: normalizedRow["emailakunpenjaga"] || undefined,
          keeperPhone: normalizedRow["nowaakunpenjaga"] || undefined,
          keeperPassword: normalizedRow["passwordakunpenjaga"] || undefined,
          schedule_in: normalizedRow["jammasukhhmm"] || "15:00",
          schedule_out: normalizedRow["jampulanghhmm"] || "01:00",
        };

        // Hanya set categoryIds jika ada hasil mapping (agar server tidak hapus kategori yg sudah ada)
        if (categoryIdsMapped !== undefined) {
          payload.categoryIds = categoryIdsMapped;
        }

        const existingOutlet = outlets.find((o) => o.code === payload.code && payload.code);
        const method = existingOutlet ? "PUT" : "POST";
        if (existingOutlet) payload.id = existingOutlet.id;

        const res = await fetch("/api/outlet", {
          method,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });

        if (res.ok) {
          successCount++;
        } else {
          failCount++;
          const errorBody = await res.json().catch(() => ({ error: "Unknown error" }));
          console.error(`❌ Failed to import outlet: [${payload.code}] ${namaOutlet}`);
          console.error(`   HTTP Status: ${res.status}`);
          console.error(`   Error:`, errorBody);
          console.error(`   Payload:`, JSON.stringify(payload, null, 2));
          console.error(`   Normalized keys:`, Object.keys(normalizedRow));
        }
      }

      const res = await fetch("/api/outlet?limit=9999", { cache: "no-store" });
      const json = await res.json();
      if (json.success) {
        const mapped: OutletData[] = (json.data as any[]).map((o) => {
          const categoryIds: string[] = Array.isArray((o as any).category_ids)
            ? (o as any).category_ids.map((x: any) => String(x))
            : [];
          const ownerNamesRaw = (o.owner_names || "") as string;
          const ownerWasRaw = (o.owner_was || "") as string;
          const ownerNames = ownerNamesRaw
            ? ownerNamesRaw.split(",").map((s: string) => s.trim()).filter(Boolean)
            : [];
          const ownerWas = ownerWasRaw
            ? ownerWasRaw.split(",").map((s: string) => s.trim()).filter(Boolean)
            : [];
          return {
            id: o.id,
            code: o.code ?? "",
            idUsername: o.keeper_usernames || "",
            namaPenjaga: o.keeper_names || "",
            namaOutlet: o.name ?? "",
            nomorWa: o.phone ?? "",
            lokasiGoogleMaps: "",
            latitude: o.latitude ? String(o.latitude) : "",
            longitude: o.longitude ? String(o.longitude) : "",
            alamatOutlet: o.address ?? "",
            alamatRumahPenjaga: o.mess_adress ?? "",
            gpsToleranceMeters:
              o.gps_tolerance_meters !== null && o.gps_tolerance_meters !== undefined
                ? String(o.gps_tolerance_meters)
                : "",
            categoryIds,
            namaPemilik: ownerNames.length ? ownerNames : [],
            waPemilik: ownerWas.length
              ? ownerWas
              : ownerNames.length
                ? new Array(ownerNames.length).fill("")
                : [],
            akunPenjagaFullName: o.keeper_account_full_name || "",
            akunPenjagaPhone: o.keeper_account_phone || "",
            akunPenjagaUsername: o.keeper_account_username || "",
            akunPenjagaEmail: o.keeper_account_email || "",
            akunPenjagaPassword: "",
            scheduleIn: o.schedule_in ? String(o.schedule_in).substring(0, 5) : "",
            scheduleOut: o.schedule_out ? String(o.schedule_out).substring(0, 5) : "",
            keeperUserId: (o.keeper_account_user_id as string) || null,
            keeperIsActive:
              typeof o.keeper_account_is_active === "boolean"
                ? o.keeper_account_is_active
                : o.keeper_account_is_active === null
                  ? null
                  : Boolean(o.keeper_account_is_active),
            firstTransactionAt: o.first_transaction_at ? String(o.first_transaction_at) : null,
          };
        });
        setOutlets(mapped);
      }

      if (failCount > 0) {
        showFeedback(
          "error",
          `Import selesai: ${successCount} berhasil, ${failCount} gagal. Cek Console.`
        );
      } else {
        showFeedback("success", `Import selesai: ${successCount} berhasil.`);
      }
    } catch (error: any) {
      showFeedback("error", "Gagal memproses file: " + error.message);
    } finally {
      setIsImporting(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  // Export to Excel function
  const handleExportExcel = () => {
    const dataToExport = selectedOutlets.length > 0
      ? sortedOutlets.filter(outlet => selectedOutlets.includes(outlet.id))
      : sortedOutlets;

    if (dataToExport.length === 0) {
      showFeedback('error', 'Tidak ada data untuk diexport');
      return;
    }

    // Configuration for dynamic owner columns (dinamis berdasarkan data)
    // Hitung jumlah maksimal owner dari semua data
    const maxOwners = Math.max(
      ...dataToExport.map(outlet => {
        // Hitung dari berbagai sumber data untuk akurasi
        const ownerCount = Math.max(
          Array.isArray(outlet.namaPemilik) ? outlet.namaPemilik.length : 0,
          Array.isArray(outlet.waPemilik) ? outlet.waPemilik.length : 0
        );
        return ownerCount;
      }),
      3 // Minimal 3 owner
    );

    // 1. Prepare Data
    const title = [["DAFTAR AKUN OUTLET"]];
    const instruction = [["Data outlet yang telah terdaftar dalam sistem"]];

    // Build headers dynamically (sama dengan template)
    const baseHeaders = [
      "No",
      "Kode Outlet",
      "Nama Outlet",
      "Kategori Mitra",
      "Nama Penjaga Outlet",
      "No. WhatsApp Outlet",
      "Alamat Outlet",
      "Alamat Rumah Penjaga",
      "Link Google Maps",
      "Latitude",
      "Longitude",
      "Toleransi Jarak Absensi",
      "Jam Masuk (HH:MM)",
      "Jam Pulang (HH:MM)",
      "Username Akun Penjaga",
      "Nama Lengkap Akun Penjaga",
      "Email Akun Penjaga",
      "No. WA Akun Penjaga",
      "Password Akun Penjaga"
    ];

    // Add owner columns dynamically
    const ownerHeaders = [];
    for (let i = 1; i <= maxOwners; i++) {
      ownerHeaders.push(
        `Nama Pemilik ${i}`,
        `WA Pemilik ${i}`
      );
    }

    const headers = [baseHeaders.concat(ownerHeaders)];

    // Format real data
    const dataRows = dataToExport.map((outlet, index) => {
      // Helper to safely get owner info
      const getOwnerName = (i: number) => outlet.namaPemilik[i] || "";
      const getOwnerWa = (i: number) => outlet.waPemilik[i] || "";
      void outlet;

      // Generate Maps Link if Lat/Lng exists
      let mapsLink = "";
      if (outlet.latitude && outlet.longitude) {
        mapsLink = `https://www.google.com/maps?q=${outlet.latitude},${outlet.longitude}`;
      }

      // Build row data dynamically
      const baseRow = [
        index + 1,
        outlet.code || "",
        outlet.namaOutlet,
        getOutletCategoryNames(outlet).join(", "),
        outlet.namaPenjaga,
        outlet.nomorWa,
        outlet.alamatOutlet,
        outlet.alamatRumahPenjaga,
        mapsLink,
        outlet.latitude,
        outlet.longitude,
        outlet.gpsToleranceMeters,
        outlet.scheduleIn,
        outlet.scheduleOut,
        outlet.akunPenjagaUsername,
        outlet.akunPenjagaFullName,
        outlet.akunPenjagaEmail,
        outlet.akunPenjagaPhone,
        "" // Password tidak diexport untuk keamanan
      ];

      // Add owner data dynamically
      const ownerData = [];
      for (let i = 0; i < maxOwners; i++) {
        ownerData.push(
          getOwnerName(i),     // Nama Pemilik
          getOwnerWa(i)        // WA Pemilik
        );
      }

      return baseRow.concat(ownerData);
    });

    // Combined Data
    const data = [...title, ...instruction, ...headers, ...dataRows];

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
      font: { italic: true, color: { rgb: "1F4E78" }, bold: true },
      fill: { fgColor: { rgb: "D9E1F2" } },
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
    const totalColumns = baseHeaders.length + (maxOwners * 2);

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
          // Center No column
          if (C === 0) {
            worksheet[cellAddress].s = centerStyle;
          } else {
            worksheet[cellAddress].s = cellStyle;
          }
        }
      }
    }

    // 5. Merge Cells (dinamis)
    worksheet["!merges"] = [
      { s: { r: 0, c: 0 }, e: { r: 0, c: totalColumns - 1 } }, // Title
      { s: { r: 1, c: 0 }, e: { r: 1, c: totalColumns - 1 } }, // Instruction
    ];

    // 6. Column Widths (dinamis - sama dengan template)
    const baseWidths = [
      { wch: 5 },  // No
      { wch: 12 }, // Kode Outlet
      { wch: 25 }, // Nama Outlet
      { wch: 25 }, // Kategori Mitra
      { wch: 20 }, // Nama Penjaga Outlet
      { wch: 18 }, // No. WhatsApp Outlet
      { wch: 30 }, // Alamat Outlet
      { wch: 30 }, // Alamat Rumah Penjaga
      { wch: 25 }, // Link Google Maps
      { wch: 12 }, // Latitude
      { wch: 12 }, // Longitude
      { wch: 25 }, // Toleransi Jarak Absensi
      { wch: 15 }, // Jam Masuk
      { wch: 15 }, // Jam Pulang
      { wch: 20 }, // Username Akun
      { wch: 25 }, // Nama Lengkap Akun
      { wch: 25 }, // Email Akun
      { wch: 18 }, // No WA Akun
      { wch: 20 }, // Password Akun
    ];

    // Add owner column widths dynamically
    const ownerWidths = [];
    for (let i = 1; i <= maxOwners; i++) {
      ownerWidths.push(
        { wch: 20 }, // Nama Pemilik
        { wch: 15 }  // WA Pemilik
      );
    }

    worksheet['!cols'] = baseWidths.concat(ownerWidths);

    // 7. Footer Credit
    const footerRow = data.length;
    XLSX.utils.sheet_add_aoa(worksheet, [["Created by leeasy.id"]], { origin: { r: footerRow, c: 0 } });
    if (!worksheet["!merges"]) worksheet["!merges"] = [];
    worksheet["!merges"].push({ s: { r: footerRow, c: 0 }, e: { r: footerRow, c: totalColumns - 1 } });
    worksheet[`A${footerRow + 1}`].s = {
      font: { italic: true, color: { rgb: "7a8190" }, sz: 10 },
      alignment: { horizontal: "center" }
    };

    XLSX.utils.book_append_sheet(workbook, worksheet, "Data Outlet");

    // Save file
    const date = new Date().toISOString().split('T')[0];
    XLSX.writeFile(workbook, `Data_Outlet_${date}.xlsx`);
    showFeedback('success', 'Data berhasil diexport!');
  };

  // Export to PDF function
  const handleExportPDF = () => {
    const dataToExport = selectedOutlets.length > 0
      ? sortedOutlets.filter(outlet => selectedOutlets.includes(outlet.id))
      : sortedOutlets;

    if (dataToExport.length === 0) {
      showFeedback('error', 'Tidak ada data untuk diexport');
      return;
    }

    const doc = new jsPDF('landscape');

    // Add title
    doc.setFontSize(16);
    doc.setFont('helvetica', 'bold');
    doc.text('DAFTAR AKUN OUTLET', doc.internal.pageSize.getWidth() / 2, 15, { align: 'center' });

    // Add date
    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    const date = new Date();
    const dateStr = `${date.getDate()}-${date.getMonth() + 1}-${date.getFullYear()}`;
    doc.text(`Tanggal: ${dateStr}`, 14, 25);

    // Prepare table data
    const tableData = dataToExport.map((outlet, index) => {
      // Combine keeper name and WA
      const keeperInfo = outlet.namaPenjaga + (outlet.nomorWa ? `\n(${outlet.nomorWa})` : '');

      // Combine owners
      const owners = outlet.namaPemilik.filter(Boolean).join(", ") || "-";

      return [
        index + 1,
        outlet.code || "-",
        outlet.namaOutlet,
        getOutletCategoryNames(outlet).join(", ") || "-",
        keeperInfo,
        outlet.alamatOutlet,
        owners,
        outlet.keeperIsActive !== false ? "Aktif" : "Nonaktif"
      ];
    });

    // Add table using autoTable
    autoTable(doc, {
      startY: 30,
      head: [['No', 'Kode', 'Nama Outlet', 'Kategori', 'Penjaga', 'Alamat', 'Pemilik', 'Status']],
      body: tableData,
      theme: 'grid',
      headStyles: {
        fillColor: [47, 117, 181],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        halign: 'center',
        valign: 'middle'
      },
      styles: {
        fontSize: 8,
        cellPadding: 3,
        valign: 'middle',
        overflow: 'linebreak'
      },
      columnStyles: {
        0: { halign: 'center', cellWidth: 10 }, // No
        1: { halign: 'center', cellWidth: 20 }, // Kode
        2: { cellWidth: 35 },                   // Nama Outlet
        3: { cellWidth: 25 },                   // Kategori Mitra
        4: { cellWidth: 35 },                   // Penjaga
        5: { cellWidth: 65 },                   // Alamat
        6: { cellWidth: 35 },                   // Pemilik
        7: { halign: 'center', cellWidth: 20 }  // Status
      },
      margin: { top: 30 },
      didDrawPage: function (data: any) {
        // Footer
        const pageCount = doc.getNumberOfPages();
        doc.setFontSize(8);
        doc.text(
          `Halaman ${data.pageNumber} dari ${pageCount}`,
          doc.internal.pageSize.getWidth() / 2,
          doc.internal.pageSize.getHeight() - 10,
          { align: 'center' }
        );

        // Watermark
        doc.setFontSize(10);
        doc.setTextColor(150);
        doc.text(
          'Created by https://leeasy.id',
          doc.internal.pageSize.getWidth() / 2,
          doc.internal.pageSize.getHeight() - 5,
          { align: 'center' }
        );
      }
    });

    // Save PDF
    const fileName = `Daftar_Outlet_${date.getFullYear()}-${(date.getMonth() + 1).toString().padStart(2, '0')}-${date.getDate().toString().padStart(2, '0')}.pdf`;
    doc.save(fileName);
    showFeedback('success', 'Data berhasil diexport ke PDF');
    setShowExportModal(false);
  };

  // Fetch outlets from API
  useEffect(() => {
    const fetchOutlets = async () => {
      try {
        setIsLoading(true);
        // Fetch all outlets without pagination limit
        const res = await fetch('/api/outlet?limit=9999', { cache: 'no-store' });
        const json = await res.json();
        if (json.success) {
          const mapped: OutletData[] = (json.data as any[]).map((o) => {
            const categoryIds: string[] = Array.isArray((o as any).category_ids)
              ? (o as any).category_ids.map((x: any) => String(x))
              : [];
            const ownerNamesRaw = (o.owner_names || "") as string;
            const ownerWasRaw = (o.owner_was || "") as string;
            const ownerNames = ownerNamesRaw
              ? ownerNamesRaw.split(",").map((s) => s.trim()).filter(Boolean)
              : [];
            const ownerWas = ownerWasRaw
              ? ownerWasRaw.split(",").map((s) => s.trim()).filter(Boolean)
              : [];
            return {
              id: o.id,
              code: o.code ?? "",
              idUsername: o.keeper_usernames || "",
              namaPenjaga: o.keeper_names || "",
              namaOutlet: o.name ?? "",
              nomorWa: o.phone ?? "",
              latitude: o.latitude ? String(o.latitude) : "",
              longitude: o.longitude ? String(o.longitude) : "",
              lokasiGoogleMaps: "",
              alamatOutlet: o.address ?? "",
              alamatRumahPenjaga: o.mess_adress ?? "",
              gpsToleranceMeters:
                o.gps_tolerance_meters !== null && o.gps_tolerance_meters !== undefined
                  ? String(o.gps_tolerance_meters)
                  : "",
              categoryIds,
              namaPemilik: ownerNames.length ? ownerNames : [],
              waPemilik: ownerWas.length ? ownerWas : (ownerNames.length ? new Array(ownerNames.length).fill("") : []),
              akunPenjagaFullName: o.keeper_account_full_name || "",
              akunPenjagaPhone: o.keeper_account_phone || "",
              akunPenjagaUsername: o.keeper_account_username || "",
              akunPenjagaEmail: o.keeper_account_email || "",
              akunPenjagaPassword: "",
              scheduleIn: o.schedule_in ? String(o.schedule_in).substring(0, 5) : "",
              scheduleOut: o.schedule_out ? String(o.schedule_out).substring(0, 5) : "",
              keeperUserId: (o.keeper_account_user_id as string) || null,
              keeperIsActive: typeof o.keeper_account_is_active === 'boolean'
                ? o.keeper_account_is_active
                : o.keeper_account_is_active === null
                  ? null
                  : Boolean(o.keeper_account_is_active),
              firstTransactionAt: o.first_transaction_at ? String(o.first_transaction_at) : null,
            };
          });
          setOutlets(mapped);
        }
      } catch (e: unknown) {
        console.error('❌ Error fetching outlets', e);
        console.error('❌ Error details:', e instanceof Error ? e.message : String(e), e instanceof Error ? e.stack : 'No stack trace');
      } finally {
        setIsLoading(false);
      }
    };
    fetchOutlets();
  }, []);

  useEffect(() => {
    fetchCategories();
  }, []);

  const openCreateCategoryCrudModal = () => {
    setEditingCategoryId(null);
    setCategoryCrudName('');
    setIsCategoryCrudModalOpen(true);
  };

  const openEditCategoryCrudModal = (id: string, name: string) => {
    setEditingCategoryId(id);
    setCategoryCrudName(String(name || ''));
    setIsCategoryCrudModalOpen(true);
  };

  const handleSaveCategoryCrud = async () => {
    const name = String(categoryCrudName || '').trim();
    if (!name) return;

    setIsSavingCategory(true);
    try {
      const isEdit = !!editingCategoryId;
      const res = await fetch('/api/outlet-category', {
        method: isEdit ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(isEdit ? { id: editingCategoryId, name } : { name }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        throw new Error(json?.error || json?.message || 'Gagal menyimpan kategori outlet');
      }

      await fetchCategories();
      setIsCategoryCrudModalOpen(false);
      setEditingCategoryId(null);
      setCategoryCrudName('');
    } catch (e) {
      console.error(e);
      alert(e instanceof Error ? e.message : 'Terjadi kesalahan');
    } finally {
      setIsSavingCategory(false);
    }
  };

  const handleDeleteCategoryCrud = async (id: string) => {
    if (!id) return;
    const ok = window.confirm('Hapus kategori ini?');
    if (!ok) return;

    setDeletingCategoryId(id);
    try {
      const res = await fetch('/api/outlet-category', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        throw new Error(json?.error || json?.message || 'Gagal menghapus kategori outlet');
      }

      setFormData((prev) => ({
        ...prev,
        categoryIds: Array.isArray(prev.categoryIds)
          ? prev.categoryIds.filter((x) => x !== id)
          : [],
      }));
      setCategoryFilterIds((prev) => (Array.isArray(prev) ? prev.filter((x) => x !== id) : []));
      await fetchCategories();
    } catch (e) {
      console.error(e);
      alert(e instanceof Error ? e.message : 'Terjadi kesalahan');
    } finally {
      setDeletingCategoryId(null);
    }
  };

  useEffect(() => {
    const onMouseDown = (e: MouseEvent) => {
      if (!isCategoryDropdownOpen) return;
      const el = categoryDropdownRef.current;
      if (!el) return;
      if (e.target && el.contains(e.target as Node)) return;
      setIsCategoryDropdownOpen(false);
    };

    document.addEventListener('mousedown', onMouseDown);
    return () => document.removeEventListener('mousedown', onMouseDown);
  }, [isCategoryDropdownOpen]);

  useEffect(() => {
    const onMouseDown = (e: MouseEvent) => {
      if (!isCategoryFilterDropdownOpen) return;
      const el = categoryFilterDropdownRef.current;
      if (!el) return;
      if (e.target && el.contains(e.target as Node)) return;
      setIsCategoryFilterDropdownOpen(false);
    };

    document.addEventListener('mousedown', onMouseDown);
    return () => document.removeEventListener('mousedown', onMouseDown);
  }, [isCategoryFilterDropdownOpen]);

  const handleAddPemilik = () => {
    setFormData(prev => {
      const updated = {
        ...prev,
        namaPemilik: [...prev.namaPemilik, ""],
        waPemilik: [...prev.waPemilik, ""],
      };
      return updated;
    });
  };

  const handlePemilikChange = (index: number, value: string) => {
    setFormData(prev => {
      const next = { ...prev };
      const namaPemilik = [...next.namaPemilik];
      namaPemilik[index] = value;
      next.namaPemilik = namaPemilik;

      if (!Array.isArray(next.waPemilik) || next.waPemilik.length < namaPemilik.length) {
        const waPemilik = Array.isArray(next.waPemilik) ? [...next.waPemilik] : [];
        while (waPemilik.length < namaPemilik.length) waPemilik.push("");
        next.waPemilik = waPemilik;
      }

      return next;
    });
  };

  const handlePemilikWaChange = (index: number, value: string) => {
    setFormData(prev => {
      const next = { ...prev };
      const waPemilik = [...next.waPemilik];
      waPemilik[index] = value;
      next.waPemilik = waPemilik;
      return next;
    });
  };

  const handleRemovePemilik = (index: number) => {
    const ok = typeof window !== "undefined"
      ? window.confirm("Apakah Anda yakin ingin menghapus pemilik ini?")
      : true;
    if (!ok) return;

    setFormData(prev => ({
      ...prev,
      namaPemilik: prev.namaPemilik.filter((_, i) => i !== index),
      waPemilik: prev.waPemilik.filter((_, i) => i !== index),
    }));
  };

  // ...

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // ...

    setIsSubmitting(true);
    try {
      const keeperUsername = String(formData.akunPenjagaUsername || "").trim();
      if (keeperUsername) {
        const excludeUserId = formData.keeperUserId
          ? `&excludeUserId=${encodeURIComponent(formData.keeperUserId)}`
          : '';
        const res = await fetch(
          `/api/user/check-username-unique?username=${encodeURIComponent(keeperUsername)}${excludeUserId}`
        );
        const json = await res.json().catch(() => null as any);
        if (json?.success && json?.exists) {
          alert(`Username penjaga sudah digunakan oleh akun lain: ${keeperUsername}`);
          return;
        }
      }

      const tol = String(formData.gpsToleranceMeters ?? "").trim();
      if (!tol) {
        alert('Toleransi Jarak Absensi (meter) wajib dipilih.');
        return;
      }

      const selectedCategoryIds = Array.isArray(formData.categoryIds) ? formData.categoryIds : [];
      if (selectedCategoryIds.length === 0) {
        alert('Kategori Outlet wajib dipilih minimal 1.');
        return;
      }

      if (!editingOutlet?.id) {
        const lat = String(formData.latitude ?? "").trim();
        const lng = String(formData.longitude ?? "").trim();
        if (!lat || !lng) {
          alert('Lokasi Outlet (Google Maps) tidak valid atau belum diisi. Silakan perbaiki Lokasi Outlet (Google Maps) agar Latitude dan Longitude terisi otomatis.');
          return;
        }
      }

      const payload = {
        id: editingOutlet?.id,
        code: formData.code?.trim() || undefined,
        name: formData.namaOutlet,
        address: formData.alamatOutlet,
        phone: formData.nomorWa,
        latitude: formData.latitude ? formData.latitude : null,
        longitude: formData.longitude ? formData.longitude : null,
        mess_adress: formData.alamatRumahPenjaga,
        gps_tolerance_meters: formData.gpsToleranceMeters ? Number(formData.gpsToleranceMeters) : null,
        technician_pic_id: undefined,
        categoryIds: formData.categoryIds,
        ownerNames: formData.namaPemilik,
        ownerWas: formData.waPemilik,
        keeperDisplayName: formData.namaPenjaga,
        keeperWa: formData.nomorWa,
        keeperUsername: formData.akunPenjagaUsername,
        keeperFullName: formData.akunPenjagaFullName || formData.namaPenjaga,
        keeperEmail: formData.akunPenjagaEmail?.trim() ? formData.akunPenjagaEmail.trim() : null,
        keeperPhone: formData.akunPenjagaPhone || formData.nomorWa,
        keeperPassword: formData.akunPenjagaPassword,
        schedule_in: formData.scheduleIn || null,
        schedule_out: formData.scheduleOut || null,
      };

      const method = editingOutlet?.id ? 'PUT' : 'POST';
      const res = await fetch('/api/outlet', {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        throw new Error(json?.error || json?.message || 'Gagal menyimpan outlet');
      }

      showFeedback('success', editingOutlet?.id ? 'Outlet berhasil diupdate' : 'Outlet berhasil ditambahkan');

      const listRes = await fetch('/api/outlet?limit=9999', { cache: 'no-store' });
      const listJson = await listRes.json().catch(() => null);
      if (listRes.ok && listJson?.success) {
        const mapped: OutletData[] = (listJson.data as any[]).map((o) => {
          const categoryIds: string[] = Array.isArray((o as any).category_ids)
            ? (o as any).category_ids.map((x: any) => String(x))
            : [];
          const ownerNamesRaw = (o.owner_names || "") as string;
          const ownerWasRaw = (o.owner_was || "") as string;
          const ownerNames = ownerNamesRaw
            ? ownerNamesRaw.split(",").map((s: string) => s.trim()).filter(Boolean)
            : [];
          const ownerWas = ownerWasRaw
            ? ownerWasRaw.split(",").map((s: string) => s.trim()).filter(Boolean)
            : [];
          return {
            id: o.id,
            code: o.code ?? "",
            idUsername: o.keeper_usernames || "",
            namaPenjaga: o.keeper_names || "",
            namaOutlet: o.name ?? "",
            nomorWa: o.phone ?? "",
            lokasiGoogleMaps: "",
            latitude: o.latitude ? String(o.latitude) : "",
            longitude: o.longitude ? String(o.longitude) : "",
            alamatOutlet: o.address ?? "",
            alamatRumahPenjaga: o.mess_adress ?? "",
            gpsToleranceMeters:
              o.gps_tolerance_meters !== null && o.gps_tolerance_meters !== undefined
                ? String(o.gps_tolerance_meters)
                : "",
            categoryIds,
            namaPemilik: ownerNames.length ? ownerNames : [],
            waPemilik: ownerWas.length
              ? ownerWas
              : ownerNames.length
                ? new Array(ownerNames.length).fill("")
                : [],
            akunPenjagaFullName: o.keeper_account_full_name || "",
            akunPenjagaPhone: o.keeper_account_phone || "",
            akunPenjagaUsername: o.keeper_account_username || "",
            akunPenjagaEmail: o.keeper_account_email || "",
            akunPenjagaPassword: "",
            scheduleIn: o.schedule_in ? String(o.schedule_in).substring(0, 5) : "",
            scheduleOut: o.schedule_out ? String(o.schedule_out).substring(0, 5) : "",
            keeperUserId: (o.keeper_account_user_id as string) || null,
            keeperIsActive:
              typeof o.keeper_account_is_active === 'boolean'
                ? o.keeper_account_is_active
                : o.keeper_account_is_active === null
                  ? null
                  : Boolean(o.keeper_account_is_active),
            firstTransactionAt: o.first_transaction_at ? String(o.first_transaction_at) : null,
          };
        });
        setOutlets(mapped);
      }

      setShowUnsavedModal(false);
      setIsModalOpen(false);
      setEditingOutlet(null);
      resetForm();
    } catch (err) {
      console.error(err);
      alert(err instanceof Error ? err.message : 'Terjadi kesalahan');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEdit = (outlet: OutletData) => {
    setEditingOutlet(outlet);
    setIsModalOpen(true);

    setFormData({
      id: outlet.id,
      code: outlet.code ?? "",
      idUsername: outlet.idUsername,
      namaPenjaga: outlet.namaPenjaga,
      namaOutlet: outlet.namaOutlet,
      nomorWa: outlet.nomorWa,
      lokasiGoogleMaps: outlet.lokasiGoogleMaps,
      latitude: outlet.latitude,
      longitude: outlet.longitude,
      alamatOutlet: outlet.alamatOutlet,
      alamatRumahPenjaga: outlet.alamatRumahPenjaga,
      gpsToleranceMeters: outlet.gpsToleranceMeters,
      categoryIds: Array.isArray(outlet.categoryIds) ? outlet.categoryIds : [],
      namaPemilik: outlet.namaPemilik,
      waPemilik: outlet.waPemilik,
      akunPenjagaFullName: outlet.akunPenjagaFullName,
      akunPenjagaPhone: outlet.akunPenjagaPhone,
      akunPenjagaUsername: outlet.akunPenjagaUsername,
      akunPenjagaEmail: outlet.akunPenjagaEmail,
      akunPenjagaPassword: "",
      scheduleIn: outlet.scheduleIn,
      scheduleOut: outlet.scheduleOut,
      keeperUserId: outlet.keeperUserId,
      keeperIsActive: outlet.keeperIsActive,
    });
  };

  const handleDelete = (id: string) => {
    const outlet = outlets.find((o) => o.id === id);
    const nama = outlet?.namaOutlet || 'outlet ini';
    setOutletToDelete({ id, name: nama });
    setShowDeleteModal(true);
  };

  const confirmDelete = async () => {
    if (!outletToDelete) return;

    try {
      setDeletingId(outletToDelete.id);
      const res = await fetch(`/api/outlet?id=${encodeURIComponent(outletToDelete.id)}`, { method: 'DELETE' });
      const json = await res.json();
      if (!json.success) throw new Error(json.error || 'Gagal menghapus outlet');
      setOutlets((prev) => prev.filter((o) => o.id !== outletToDelete.id));
      setShowDeleteModal(false);
      setOutletToDelete(null);
    } catch (err) {
      console.error(err);
      alert('Terjadi kesalahan saat menghapus outlet');
    } finally {
      setDeletingId(null);
    }
  };

  // Handle select/deselect individual outlet
  const handleSelectOutlet = (id: string) => {
    setSelectedOutlets(prev =>
      prev.includes(id)
        ? prev.filter(outletId => outletId !== id)
        : [...prev, id]
    );
  };

  // Handle select/deselect all outlets
  const handleSelectAll = () => {
    if (selectedOutlets.length === filteredOutlets.length) {
      setSelectedOutlets([]);
    } else {
      setSelectedOutlets(filteredOutlets.map(outlet => outlet.id));
    }
  };

  // Handle bulk delete
  const handleBulkDelete = () => {
    if (selectedOutlets.length === 0) return;
    setShowBulkDeleteModal(true);
  };

  // Confirm bulk delete
  const confirmBulkDelete = async () => {
    if (selectedOutlets.length === 0) return;

    try {
      setDeletingId('bulk');

      // Delete all selected outlets
      const deletePromises = selectedOutlets.map(id =>
        fetch(`/api/outlet?id=${encodeURIComponent(id)}`, { method: 'DELETE' })
          .then(res => res.json())
      );

      const results = await Promise.all(deletePromises);

      // Check if all deletions were successful
      const failedDeletions = results.filter(r => !r.success);

      if (failedDeletions.length > 0) {
        throw new Error(`Gagal menghapus ${failedDeletions.length} outlet`);
      }

      // Remove deleted outlets from state
      setOutlets(prev => prev.filter(o => !selectedOutlets.includes(o.id)));
      setSelectedOutlets([]);
      setShowBulkDeleteModal(false);

    } catch (err) {
      console.error(err);
      alert('Terjadi kesalahan saat menghapus outlet');
    } finally {
      setDeletingId(null);
    }
  };

  const handleToggleActive = async (outlet: OutletData) => {
    if (!outlet.keeperUserId) {
      alert('Akun kasir untuk outlet ini belum terhubung ke user id.');
      return;
    }

    const currentlyActive = outlet.keeperIsActive !== false; // default true jika null/undefined
    const targetActive = !currentlyActive;
    const label = targetActive ? 'mengaktifkan' : 'menonaktifkan';
    const ok = typeof window !== 'undefined'
      ? window.confirm(`Apakah Anda yakin ingin ${label} akun kasir ini?`)
      : true;
    if (!ok) return;

    try {
      setTogglingId(outlet.id);
      const res = await fetch(`/api/admin/user?id=${encodeURIComponent(outlet.keeperUserId)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_active: targetActive }),
      });
      const json = await res.json().catch(() => null);
      if (res.status === 401) {
        alert('Anda tidak memiliki izin atau sesi login sudah kedaluwarsa. Silakan login ulang sebagai admin/management untuk mengubah status akun kasir.');
        return;
      }
      if (!res.ok || !json?.success) {
        throw new Error(json?.message || 'Gagal mengubah status akun kasir');
      }

      setOutlets(prev => prev.map(o => o.id === outlet.id ? { ...o, keeperIsActive: targetActive } : o));
    } catch (e) {
      console.error(e);
      alert('Terjadi kesalahan saat mengubah status akun kasir');
    } finally {
      setTogglingId(null);
    }
  };

  const resetForm = () => {
    setFormData({
      id: "",
      code: "",
      idUsername: "",
      namaPenjaga: "",
      namaOutlet: "",
      nomorWa: "",
      lokasiGoogleMaps: "",
      latitude: "",
      longitude: "",
      alamatOutlet: "",
      alamatRumahPenjaga: "",
      gpsToleranceMeters: "",
      categoryIds: [],
      namaPemilik: [""],
      waPemilik: [""],
      akunPenjagaFullName: "",
      akunPenjagaPhone: "",
      akunPenjagaUsername: "",
      akunPenjagaEmail: "",
      akunPenjagaPassword: "",
      // default jam absen untuk outlet baru: masuk 15:00, pulang 01:00
      scheduleIn: "15:00",
      scheduleOut: "01:00",
      keeperUserId: null,
      keeperIsActive: null,
    });
    setPasswordError("");
    setShowKeeperPassword(false);
    setShowKeeperPasswordConfirm(false);
  };

  const openAddModal = () => {
    resetForm();
    setEditingOutlet(null);
    setIsModalOpen(true);
  };

  const handleSetDefaultKeeperPassword = () => {
    const rawUsername = formData.akunPenjagaUsername || "";
    const rawCode = formData.code || "";

    if (!rawUsername || !rawCode) {
      alert("Mohon isi Kode Outlet dan Username Penjaga terlebih dahulu untuk menggunakan password default!");
      return;
    }

    const capitalizedUsername = rawUsername.charAt(0).toUpperCase() + rawUsername.slice(1).toLowerCase();
    const last3Digits = rawCode.slice(-3);

    const defaultPassword = `@${capitalizedUsername}!${last3Digits}`;

    setFormData(prev => ({
      ...(prev as any),
      akunPenjagaPassword: defaultPassword,
      akunPenjagaPasswordConfirm: defaultPassword,
    }));
    setPasswordError("");
  };

  // Helper: cek apakah ada perubahan di form yang belum disimpan
  const hasUnsavedChanges = () => {
    const baseline: OutletData = editingOutlet ?? {
      id: "",
      code: "",
      idUsername: "",
      namaPenjaga: "",
      namaOutlet: "",
      nomorWa: "",
      lokasiGoogleMaps: "",
      latitude: "",
      longitude: "",
      alamatOutlet: "",
      alamatRumahPenjaga: "",
      gpsToleranceMeters: "",
      categoryIds: [],
      namaPemilik: [""],
      waPemilik: [""],
      akunPenjagaFullName: "",
      akunPenjagaPhone: "",
      akunPenjagaUsername: "",
      akunPenjagaEmail: "",
      akunPenjagaPassword: "",
      // samakan default dengan resetForm: masuk 15:00, pulang 01:00
      scheduleIn: "15:00",
      scheduleOut: "01:00",
      keeperUserId: null,
      keeperIsActive: null,
    };

    // Normalisasi: trim spasi di semua string (termasuk array) agar perubahan spasi saja diabaikan
    // Khusus nomorWa: perlakukan '+62' (hasil autofill onFocus tanpa input user) sama dengan kosong
    const normalize = (data: OutletData): OutletData => ({
      ...data,
      namaPenjaga: data.namaPenjaga.trim(),
      namaOutlet: data.namaOutlet.trim(),
      nomorWa: (() => {
        const trimmed = data.nomorWa.trim();
        return trimmed === "+62" ? "" : trimmed;
      })(),
      lokasiGoogleMaps: data.lokasiGoogleMaps.trim(),
      latitude: data.latitude.trim(),
      longitude: data.longitude.trim(),
      alamatOutlet: data.alamatOutlet.trim(),
      alamatRumahPenjaga: data.alamatRumahPenjaga.trim(),
      gpsToleranceMeters: data.gpsToleranceMeters.trim(),
      categoryIds: Array.isArray(data.categoryIds) ? [...data.categoryIds].map(String).sort() : [],
      namaPemilik: data.namaPemilik.map((s) => s.trim()),
      waPemilik: data.waPemilik.map((s) => s.trim()),
      akunPenjagaFullName: data.akunPenjagaFullName.trim(),
      akunPenjagaPhone: data.akunPenjagaPhone.trim(),
      akunPenjagaUsername: data.akunPenjagaUsername.trim(),
      akunPenjagaEmail: data.akunPenjagaEmail.trim(),
      akunPenjagaPassword: data.akunPenjagaPassword.trim(),
      scheduleIn: data.scheduleIn.trim(),
      scheduleOut: data.scheduleOut.trim(),
    });
    const normalizedBaseline = normalize(baseline);
    const normalizedCurrent = normalize(formData);

    // Bandingkan nilai form saat ini dengan baseline (setelah normalisasi)
    return JSON.stringify(normalizedCurrent) !== JSON.stringify(normalizedBaseline);
  };

  const handleCreateCategory = async () => {
    const name = String(newCategoryName || '').trim();
    if (!name) return;

    setIsCreatingCategory(true);
    try {
      const res = await fetch('/api/outlet-category', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        throw new Error(json?.error || json?.message || 'Gagal membuat kategori outlet');
      }

      const created = json.data as { id: string; name: string };
      setOutletCategories((prev) => {
        const next = [...prev, created];
        next.sort((a, b) => String(a.name).localeCompare(String(b.name)));
        return next;
      });
      setNewCategoryName('');
      setShowAddCategoryModal(false);
    } catch (e) {
      console.error(e);
      alert(e instanceof Error ? e.message : 'Terjadi kesalahan');
    } finally {
      setIsCreatingCategory(false);
    }
  };

  // Handler umum untuk menutup modal dengan konfirmasi jika ada perubahan
  const handleCloseModal = () => {
    if (hasUnsavedChanges()) {
      setShowUnsavedModal(true);
      return;
    }

    setIsModalOpen(false);
    setEditingOutlet(null);
    resetForm();
  };

  // Confirm close modal without saving
  const confirmCloseModal = () => {
    setShowUnsavedModal(false);
    setIsModalOpen(false);
    setEditingOutlet(null);
    resetForm();
  };



  const handleSort = (key: NonNullable<typeof sortKey>) => {
    if (sortKey === key) {
      setSortDir(prev => (prev === "asc" ? "desc" : "asc"));
      return;
    }
    setSortKey(key);
    setSortDir("asc");
  };

  const SortIcon = ({ active, dir }: { active: boolean; dir: "asc" | "desc" }) => {
    return (
      <span
        className={`inline-flex flex-col leading-none ${active ? "text-[#1283e3]" : "text-[#b8c0cf]"}`}
        aria-hidden="true"
      >
        <span className={`${active && dir === "asc" ? "opacity-100" : "opacity-60"}`}>▲</span>
        <span className={`${active && dir === "desc" ? "opacity-100" : "opacity-60"}`}>▼</span>
      </span>
    );
  };



  // Pagination calculations
  const totalPages = Math.ceil(sortedOutlets.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const paginatedOutlets = sortedOutlets.slice(startIndex, endIndex);

  // Reset to page 1 when search changes
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, hideNoFirstTransaction, categoryFilterIds]);

  const getOutletCategoryNames = (outlet: OutletData) => {
    const ids = Array.isArray(outlet.categoryIds) ? outlet.categoryIds : [];
    if (ids.length === 0) return [] as string[];
    const names = outletCategories
      .filter((c) => ids.includes(c.id))
      .map((c) => c.name)
      .filter(Boolean);
    return names;
  };

  // Generate page numbers to display
  const getPageNumbers = () => {
    const pages = [];
    const maxPagesToShow = 5;

    if (totalPages <= maxPagesToShow) {
      for (let i = 1; i <= totalPages; i++) {
        pages.push(i);
      }
    } else {
      if (currentPage <= 3) {
        for (let i = 1; i <= 4; i++) pages.push(i);
        pages.push('...');
        pages.push(totalPages);
      } else if (currentPage >= totalPages - 2) {
        pages.push(1);
        pages.push('...');
        for (let i = totalPages - 3; i <= totalPages; i++) pages.push(i);
      } else {
        pages.push(1);
        pages.push('...');
        pages.push(currentPage - 1);
        pages.push(currentPage);
        pages.push(currentPage + 1);
        pages.push('...');
        pages.push(totalPages);
      }
    }

    return pages;
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#1d2430]">CRUD Akun Outlet</h1>
          <p className="text-[#7a8190] mt-1">Kelola data outlet dan informasi penjaga</p>
        </div>
        {activeSubmenu === 'outlets' && (
          <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
            <button
              onClick={() => setIsLimitModalOpen(true)}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg transition-colors bg-purple-600 text-white hover:bg-purple-700"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              <span>Total: {filteredOutlets.length} Outlet</span>
            </button>
            <button
              onClick={() => {
                openAddModal();
              }}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg transition-colors bg-[#1283e3] text-white hover:bg-[#0f6bb8]"
            >
              <PlusIcon className="w-4 h-4" />
              <span>Tambah Outlet</span>
            </button>

            <button
              onClick={handleDownloadTemplate}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg transition-colors bg-green-600 text-white hover:bg-green-700"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              <span>Download Template</span>
            </button>

            <button
              onClick={() => fileInputRef.current?.click()}
              disabled={isImporting}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg transition-colors bg-blue-600 text-white hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
              </svg>
              <span>{isImporting ? 'Importing...' : 'Import'}</span>
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls"
              onChange={handleFileUpload}
              className="hidden"
            />

            <button
              onClick={() => setShowExportModal(true)}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg transition-colors bg-orange-600 text-white hover:bg-orange-700"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              <span>Export</span>
            </button>
          </div>
        )}
      </div>

      <div className="bg-white rounded-lg border border-[#e6eef7] p-2">
        <div className="flex flex-col sm:flex-row gap-2">
          <button
            type="button"
            onClick={() => setActiveSubmenu('outlets')}
            className={
              "px-4 py-2 rounded-lg text-sm font-semibold transition-colors w-full sm:w-auto " +
              (activeSubmenu === 'outlets'
                ? 'bg-[#1283e3] text-white'
                : 'bg-white text-[#1d2430] border border-[#e6eef7] hover:bg-[#f8fafc]')
            }
          >
            Akun Outlet
          </button>
          <button
            type="button"
            onClick={() => setActiveSubmenu('categories')}
            className={
              "px-4 py-2 rounded-lg text-sm font-semibold transition-colors w-full sm:w-auto " +
              (activeSubmenu === 'categories'
                ? 'bg-[#1283e3] text-white'
                : 'bg-white text-[#1d2430] border border-[#e6eef7] hover:bg-[#f8fafc]')
            }
          >
            Kategori Outlet
          </button>
        </div>
      </div>

      {/* Feedback Message */}
      {feedbackType && feedbackMessage && (
        <div className={`p-4 rounded-lg ${feedbackType === 'success' ? 'bg-green-50 text-green-800 border border-green-200' : 'bg-red-50 text-red-800 border border-red-200'}`}>
          <div className="flex items-center gap-2">
            {feedbackType === 'success' ? (
              <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
              </svg>
            ) : (
              <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
              </svg>
            )}
            <p className="font-medium">{feedbackMessage}</p>
          </div>
        </div>
      )}

      {activeSubmenu === 'outlets' && (
        <>
          <div className="bg-white rounded-lg border border-[#e6eef7] p-4">
            <div className="flex flex-col sm:flex-row gap-3 sm:items-center">
              <div className="relative flex-1">
                <SearchIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-[#7a8190]" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari nama, penjaga, kode, atau alamat..."
                  className="w-full pl-10 pr-3 py-2 border border-[#e6eef7] rounded-lg focus:ring-2 focus:ring-[#1283e3] focus:border-transparent"
                />
              </div>

              <div className="w-full sm:w-72" ref={categoryFilterDropdownRef}>
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setIsCategoryFilterDropdownOpen((v) => !v)}
                    className="w-full px-3 py-2 border border-[#e6eef7] rounded-lg text-left bg-white hover:bg-[#f8fafc] focus:ring-2 focus:ring-[#1283e3] focus:border-transparent"
                    title="Filter berdasarkan kategori outlet"
                  >
                    {(() => {
                      const selected = outletCategories
                        .filter((c) => (categoryFilterIds || []).includes(c.id))
                        .map((c) => c.name);
                      if (selected.length === 0) return 'Filter kategori...';
                      if (selected.length <= 2) return `Kategori: ${selected.join(', ')}`;
                      return `Kategori: ${selected.slice(0, 2).join(', ')} (+${selected.length - 2})`;
                    })()}
                  </button>

                  {isCategoryFilterDropdownOpen && (
                    <div className="absolute z-[80] mt-2 w-full bg-white border border-[#e6eef7] rounded-lg shadow-lg max-h-56 overflow-auto">
                      {outletCategories.length === 0 ? (
                        <div className="px-3 py-2 text-sm text-[#7a8190]">Belum ada kategori.</div>
                      ) : (
                        <div className="py-2">
                          {outletCategories.map((c) => {
                            const checked = (categoryFilterIds || []).includes(c.id);
                            return (
                              <label
                                key={c.id}
                                className="px-3 py-2 flex items-center gap-2 text-sm text-[#1d2430] hover:bg-[#f8fafc] cursor-pointer"
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => {
                                    setCategoryFilterIds((prev) => {
                                      const current = Array.isArray(prev) ? prev : [];
                                      return checked
                                        ? current.filter((id) => id !== c.id)
                                        : [...current, c.id];
                                    });
                                  }}
                                  className="h-4 w-4"
                                />
                                <span>{c.name}</span>
                              </label>
                            );
                          })}

                          <div className="px-3 py-2 border-t border-[#e6eef7]">
                            <button
                              type="button"
                              onClick={() => setCategoryFilterIds([])}
                              className="text-xs font-semibold text-[#1283e3] hover:text-[#0f6bb8]"
                            >
                              Reset filter
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={() => setHideNoFirstTransaction((v) => !v)}
                className={
                  "inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg border text-sm font-semibold transition-colors w-full sm:w-auto " +
                  (hideNoFirstTransaction
                    ? "bg-[#1283e3] text-white border-[#1283e3] hover:bg-[#0f6bb8]"
                    : "bg-white text-[#1d2430] border-[#e6eef7] hover:bg-[#f8fafc]")
                }
                title="Sembunyikan outlet yang belum punya transaksi pertama"
              >
                {hideNoFirstTransaction ? (
                  <>
                    <EyeOff className="w-4 h-4" />
                    <span>Filter aktif</span>
                  </>
                ) : (
                  <>
                    <Eye className="w-4 h-4" />
                    <span>Sembunyikan belum transaksi</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="bg-white rounded-lg border border-[#e6eef7] overflow-hidden">
            <div className="px-6 py-4 border-b border-[#e6eef7] flex items-center justify-between">
              <h3 className="text-lg font-semibold text-[#1d2430]">Daftar Outlet</h3>
              {selectedOutlets.length > 0 && (
                <button
                  onClick={handleBulkDelete}
                  className="flex items-center gap-2 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
                >
                  <TrashIcon className="w-4 h-4" />
                  <span>Hapus Terpilih ({selectedOutlets.length})</span>
                </button>
              )}
            </div>
            {/* Table for md+ */}
            <div className="overflow-x-auto hidden md:block">
              <table className="w-full">
                <thead className="bg-[#f8fafc]">
                  <tr>
                    <th className="px-6 py-3 text-center w-12">
                      <input
                        type="checkbox"
                        checked={filteredOutlets.length > 0 && selectedOutlets.length === filteredOutlets.length}
                        onChange={handleSelectAll}
                        className="w-4 h-4 text-[#1283e3] border-gray-300 rounded focus:ring-[#1283e3] cursor-pointer"
                      />
                    </th>
                    <th
                      className="px-6 py-3 text-left text-xs font-medium text-[#7a8190] uppercase tracking-wider cursor-pointer select-none"
                      onClick={() => handleSort("code")}
                    >
                      <div className="flex items-center gap-2">
                        <span>No Outlet</span>
                        <SortIcon active={sortKey === "code"} dir={sortDir} />
                      </div>
                    </th>
                    <th
                      className="px-6 py-3 text-left text-xs font-medium text-[#7a8190] uppercase tracking-wider cursor-pointer select-none"
                      onClick={() => handleSort("idUsername")}
                    >
                      <div className="flex items-center gap-2">
                        <span>ID Username</span>
                        <SortIcon active={sortKey === "idUsername"} dir={sortDir} />
                      </div>
                    </th>
                    <th
                      className="px-6 py-3 text-left text-xs font-medium text-[#7a8190] uppercase tracking-wider cursor-pointer select-none"
                      onClick={() => handleSort("namaOutlet")}
                    >
                      <div className="flex items-center gap-2">
                        <span>Nama Outlet</span>
                        <SortIcon active={sortKey === "namaOutlet"} dir={sortDir} />
                      </div>
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-[#7a8190] uppercase tracking-wider">Kategori Mitra</th>
                    <th
                      className="px-6 py-3 text-left text-xs font-medium text-[#7a8190] uppercase tracking-wider cursor-pointer select-none"
                      onClick={() => handleSort("namaPenjaga")}
                    >
                      <div className="flex items-center gap-2">
                        <span>Nama Penjaga</span>
                        <SortIcon active={sortKey === "namaPenjaga"} dir={sortDir} />
                      </div>
                    </th>
                    <th
                      className="px-6 py-3 text-left text-xs font-medium text-[#7a8190] uppercase tracking-wider cursor-pointer select-none"
                      onClick={() => handleSort("nomorWa")}
                    >
                      <div className="flex items-center gap-2">
                        <span>No. WhatsApp</span>
                        <SortIcon active={sortKey === "nomorWa"} dir={sortDir} />
                      </div>
                    </th>
                    <th
                      className="px-6 py-3 text-left text-xs font-medium text-[#7a8190] uppercase tracking-wider cursor-pointer select-none"
                      onClick={() => handleSort("alamatOutlet")}
                    >
                      <div className="flex items-center gap-2">
                        <span>Alamat Outlet</span>
                        <SortIcon active={sortKey === "alamatOutlet"} dir={sortDir} />
                      </div>
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-[#7a8190] uppercase tracking-wider">Pemilik</th>
                    <th
                      className="px-6 py-3 text-left text-xs font-medium text-[#7a8190] uppercase tracking-wider cursor-pointer select-none"
                      onClick={() => handleSort("firstTransactionAt")}
                    >
                      <div className="flex items-center gap-2">
                        <span>Transaksi Pertama</span>
                        <SortIcon active={sortKey === "firstTransactionAt"} dir={sortDir} />
                      </div>
                    </th>
                    <th
                      className="px-6 py-3 text-center text-xs font-medium text-[#7a8190] uppercase tracking-wider cursor-pointer select-none"
                      onClick={() => handleSort("keeperIsActive")}
                    >
                      <div className="flex items-center justify-center gap-2">
                        <span>Status</span>
                        <SortIcon active={sortKey === "keeperIsActive"} dir={sortDir} />
                      </div>
                    </th>
                    <th className="px-6 py-3 text-center text-xs font-medium text-[#7a8190] uppercase tracking-wider">Aksi</th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-[#e6eef7]">
                  {isLoading ? (
                    <tr>
                      <td colSpan={13} className="px-6 py-6 text-center text-[#7a8190]">Memuat data...</td>
                    </tr>
                  ) : filteredOutlets.length === 0 ? (
                    <tr>
                      <td colSpan={13} className="px-6 py-6 text-center text-[#7a8190]">
                        {hideNoFirstTransaction ? (
                          <div className="flex flex-col items-center gap-2">
                            <div>Tidak ada outlet yang cocok dengan filter saat ini.</div>
                            <button
                              type="button"
                              className="px-3 py-1.5 rounded-md bg-[#1283e3] text-white text-xs font-semibold hover:bg-[#0f6bb8]"
                              onClick={() => setHideNoFirstTransaction(false)}
                            >
                              Tampilkan semua outlet
                            </button>
                          </div>
                        ) : (
                          "Tidak ada data outlet"
                        )}
                      </td>
                    </tr>
                  ) : paginatedOutlets.map((outlet, index) => (
                    <tr key={outlet.id} className="hover:bg-[#f8fafc]">
                      <td className="px-6 py-4 text-center">
                        <input
                          type="checkbox"
                          checked={selectedOutlets.includes(outlet.id)}
                          onChange={() => handleSelectOutlet(outlet.id)}
                          className="w-4 h-4 text-[#1283e3] border-gray-300 rounded focus:ring-[#1283e3] cursor-pointer"
                        />
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-xs text-[#1d2430]">
                        {outlet.code && String(outlet.code).trim().length > 0
                          ? outlet.code
                          : String(startIndex + index + 1).padStart(3, "0")}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-xs text-[#1d2430]">{outlet.idUsername}</td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-[#1d2430]">{outlet.namaOutlet}</td>
                      <td className="px-6 py-4 text-sm text-[#1d2430]">
                        <div className="flex flex-wrap gap-1">
                          {getOutletCategoryNames(outlet).length === 0 ? (
                            <span className="text-xs text-[#7a8190]">-</span>
                          ) : (
                            getOutletCategoryNames(outlet).map((name, i) => (
                              <span key={i} className="inline-flex px-2 py-1 text-xs bg-purple-100 text-purple-800 rounded">
                                {name}
                              </span>
                            ))
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-[#1d2430]">{outlet.namaPenjaga}</td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-[#1d2430]">{outlet.nomorWa}</td>
                      <td className="px-6 py-4 text-sm text-[#1d2430] max-w-xs truncate">{outlet.alamatOutlet}</td>
                      <td className="px-6 py-4 text-sm text-[#1d2430]">
                        <div className="flex flex-wrap gap-1">
                          {outlet.namaPemilik.map((pemilik, index) => (
                            <span key={index} className="inline-flex px-2 py-1 text-xs bg-blue-100 text-blue-800 rounded">{pemilik}</span>
                          ))}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-[#1d2430]">
                        {outlet.firstTransactionAt
                          ? new Date(outlet.firstTransactionAt).toLocaleDateString("id-ID", {
                            day: "2-digit",
                            month: "short",
                            year: "numeric",
                          })
                          : "-"}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-center text-sm">
                        <button
                          type="button"
                          onClick={() => handleToggleActive(outlet)}
                          disabled={!outlet.keeperUserId || deletingId === outlet.id || togglingId === outlet.id}
                          className={`px-3 py-1.5 text-xs rounded border ${outlet.keeperIsActive !== false ? 'border-green-400 text-green-700 bg-green-50' : 'border-yellow-500 text-yellow-700 bg-yellow-50'}`}
                        >
                          {outlet.keeperIsActive !== false ? 'Aktif' : 'Nonaktif'}
                        </button>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-[#1283e3]">
                        <div className="flex items-center gap-2">
                          <button onClick={() => handleEdit(outlet)} className="hover:underline flex items-center gap-1">
                            <EditIcon className="w-3 h-3" />
                            <span>Edit</span>
                          </button>
                          <button onClick={() => handleDelete(outlet.id)} className="hover:underline text-red-600 flex items-center gap-1" disabled={deletingId === outlet.id || togglingId === outlet.id}>
                            <TrashIcon className="w-3 h-3" />
                            <span>Hapus</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {/* Cards for mobile */}
            <div className="md:hidden divide-y divide-[#e6eef7]">
              {paginatedOutlets.map((outlet) => (
                <div key={outlet.id} className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="font-semibold text-[#1d2430]">{outlet.namaOutlet}</div>
                      <div className="text-sm text-[#7a8190]">
                        Kategori:{" "}
                        {(() => {
                          const names = getOutletCategoryNames(outlet);
                          return names.length ? names.join(", ") : "-";
                        })()}
                      </div>
                      <div className="text-sm text-[#7a8190]">Penjaga: {outlet.namaPenjaga}</div>
                      <div className="text-sm text-[#7a8190]">WA: {outlet.nomorWa}</div>
                      <div className="text-sm text-[#7a8190]">
                        Transaksi Pertama:{" "}
                        {outlet.firstTransactionAt
                          ? new Date(outlet.firstTransactionAt).toLocaleDateString("id-ID", {
                            day: "2-digit",
                            month: "short",
                            year: "numeric",
                          })
                          : "-"}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button onClick={() => handleEdit(outlet)} className="px-3 py-1.5 text-xs rounded bg-[#e7f3ff] text-[#1283e3]">Edit</button>
                      <button onClick={() => handleDelete(outlet.id)} className="px-3 py-1.5 text-xs rounded bg-red-50 text-red-600" disabled={deletingId === outlet.id || togglingId === outlet.id}>Hapus</button>
                    </div>
                  </div>
                  <div className="mt-2 text-sm text-[#1d2430]">{outlet.alamatOutlet}</div>
                  <div className="mt-2 flex flex-wrap gap-1">
                    {outlet.namaPemilik.map((pemilik, i) => (
                      <span key={i} className="inline-flex px-2 py-1 text-xs bg-blue-100 text-blue-800 rounded">{pemilik}</span>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            {/* Pagination Controls */}
            {filteredOutlets.length > 0 && (
              <div className="px-6 py-4 border-t border-[#e6eef7] flex flex-col sm:flex-row items-center justify-between gap-4">
                {/* Info and Items Per Page */}
                <div className="flex flex-col sm:flex-row items-center gap-4 text-sm text-[#7a8190]">
                  <div>
                    Menampilkan {startIndex + 1} - {Math.min(endIndex, filteredOutlets.length)} dari {filteredOutlets.length} outlet
                  </div>
                  <div className="flex items-center gap-2">
                    <label htmlFor="itemsPerPage" className="whitespace-nowrap">Per halaman:</label>
                    <select
                      id="itemsPerPage"
                      value={itemsPerPage}
                      onChange={(e) => {
                        setItemsPerPage(Number(e.target.value));
                        setCurrentPage(1);
                      }}
                      className="px-3 py-1.5 border border-[#e6eef7] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1283e3] focus:border-transparent"
                    >
                      <option value={10}>10</option>
                      <option value={25}>25</option>
                      <option value={50}>50</option>
                      <option value={100}>100</option>
                    </select>
                  </div>
                </div>

                {/* Page Navigation */}
                <div className="flex items-center gap-2">
                  {/* First Page */}
                  <button
                    onClick={() => setCurrentPage(1)}
                    disabled={currentPage === 1}
                    className="px-3 py-1.5 rounded-lg border border-[#e6eef7] text-sm font-medium text-[#1d2430] hover:bg-[#f8fafc] disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                    title="Halaman Pertama"
                  >
                    ««
                  </button>

                  {/* Previous Page */}
                  <button
                    onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                    disabled={currentPage === 1}
                    className="px-3 py-1.5 rounded-lg border border-[#e6eef7] text-sm font-medium text-[#1d2430] hover:bg-[#f8fafc] disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                    title="Halaman Sebelumnya"
                  >
                    «
                  </button>

                  {/* Page Numbers */}
                  <div className="hidden sm:flex items-center gap-2">
                    {getPageNumbers().map((page, idx) => (
                      page === '...' ? (
                        <span key={`ellipsis-${idx}`} className="px-2 text-[#7a8190]">...</span>
                      ) : (
                        <button
                          key={page}
                          onClick={() => setCurrentPage(page as number)}
                          className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${currentPage === page
                            ? 'bg-[#1283e3] text-white'
                            : 'border border-[#e6eef7] text-[#1d2430] hover:bg-[#f8fafc]'
                            }`}
                        >
                          {page}
                        </button>
                      )
                    ))}
                  </div>

                  {/* Mobile: Current Page Display */}
                  <div className="sm:hidden px-3 py-1.5 text-sm font-medium text-[#1d2430]">
                    {currentPage} / {totalPages}
                  </div>

                  {/* Next Page */}
                  <button
                    onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                    disabled={currentPage === totalPages}
                    className="px-3 py-1.5 rounded-lg border border-[#e6eef7] text-sm font-medium text-[#1d2430] hover:bg-[#f8fafc] disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                    title="Halaman Berikutnya"
                  >
                    »
                  </button>

                  {/* Last Page */}
                  <button
                    onClick={() => setCurrentPage(totalPages)}
                    disabled={currentPage === totalPages}
                    className="px-3 py-1.5 rounded-lg border border-[#e6eef7] text-sm font-medium text-[#1d2430] hover:bg-[#f8fafc] disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                    title="Halaman Terakhir"
                  >
                    »»
                  </button>
                </div>
              </div>
            )}
          </div>
        </>
      )}

      {activeSubmenu === 'categories' && (
        <div className="bg-white rounded-lg border border-[#e6eef7] overflow-hidden">
          <div className="px-6 py-4 border-b border-[#e6eef7] flex items-center justify-between">
            <h3 className="text-lg font-semibold text-[#1d2430]">Kategori Outlet</h3>
            <button
              type="button"
              onClick={openCreateCategoryCrudModal}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg transition-colors bg-[#1283e3] text-white hover:bg-[#0f6bb8]"
            >
              <PlusIcon className="w-4 h-4" />
              <span>Tambah Kategori</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-[#f8fafc]">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-[#7a8190] uppercase tracking-wider">Nama</th>
                  <th className="px-6 py-3 text-center text-xs font-medium text-[#7a8190] uppercase tracking-wider">Aksi</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-[#e6eef7]">
                {outletCategories.length === 0 ? (
                  <tr>
                    <td colSpan={2} className="px-6 py-6 text-center text-[#7a8190]">Belum ada kategori</td>
                  </tr>
                ) : (
                  outletCategories.map((c) => (
                    <tr key={c.id} className="hover:bg-[#f8fafc]">
                      <td className="px-6 py-4 text-sm text-[#1d2430]">{c.name}</td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-[#1283e3]">
                        <div className="flex items-center justify-center gap-3">
                          <button
                            type="button"
                            onClick={() => openEditCategoryCrudModal(c.id, c.name)}
                            className="hover:underline flex items-center gap-1"
                            disabled={isSavingCategory || deletingCategoryId === c.id}
                          >
                            <EditIcon className="w-3 h-3" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteCategoryCrud(c.id)}
                            className="hover:underline text-red-600 flex items-center gap-1"
                            disabled={isSavingCategory || deletingCategoryId === c.id}
                          >
                            <TrashIcon className="w-3 h-3" />
                            <span>{deletingCategoryId === c.id ? 'Menghapus...' : 'Hapus'}</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {isCategoryCrudModalOpen && (
        <>
          <div
            className="fixed inset-0 z-[70] bg-black/30"
            onClick={() => {
              if (isSavingCategory) return;
              setIsCategoryCrudModalOpen(false);
            }}
          />
          <div className="fixed z-[71] inset-x-0 top-1/2 -translate-y-1/2 mx-auto max-w-md w-[90%]">
            <div className="bg-white rounded-2xl shadow-xl border border-[#e6eef7] overflow-hidden">
              <div className="px-6 py-4 border-b border-[#e6eef7] flex items-center justify-between">
                <h3 className="text-lg font-semibold text-[#1d2430]">
                  {editingCategoryId ? 'Edit Kategori Outlet' : 'Tambah Kategori Outlet'}
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    if (isSavingCategory) return;
                    setIsCategoryCrudModalOpen(false);
                  }}
                  className="text-[#7a8190] hover:text-[#1d2430]"
                >
                  <XIcon className="w-5 h-5" />
                </button>
              </div>

              <div className="p-6 space-y-4">
                <div>
                  <label className="block text-sm font-medium text-[#1d2430] mb-2">Nama Kategori</label>
                  <input
                    type="text"
                    value={categoryCrudName}
                    onChange={(e) => setCategoryCrudName(e.target.value)}
                    placeholder="Masukkan nama kategori..."
                    className="w-full px-3 py-2 border border-[#e6eef7] rounded-lg focus:ring-2 focus:ring-[#1283e3] focus:border-transparent"
                    disabled={isSavingCategory}
                  />
                </div>

                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setIsCategoryCrudModalOpen(false)}
                    disabled={isSavingCategory}
                    className="px-4 py-2 rounded-lg border border-[#e6eef7] text-[#1d2430] hover:bg-[#f8fafc] disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveCategoryCrud}
                    disabled={isSavingCategory || !String(categoryCrudName || '').trim()}
                    className="px-4 py-2 rounded-lg bg-[#1283e3] text-white hover:bg-[#0f6bb8] disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isSavingCategory ? 'Menyimpan...' : 'Simpan'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Loading Overlay */}
      {(isSubmitting || deletingId || togglingId) && (
        <div className="fixed inset-0 z-60 bg-black/40 flex items-center justify-center">
          <div className="bg-white rounded-lg px-6 py-4 shadow-lg flex flex-col items-center gap-3">
            <div className="w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" />
            <p className="text-sm font-medium text-[#1d2430]">
              {deletingId
                ? 'Menghapus outlet...'
                : togglingId
                  ? 'Mengubah status akun kasir...'
                  : 'Menyimpan data outlet...'}
            </p>
          </div>
        </div>
      )}

      {/* Modal Update Data */}
      {isModalOpen && (
        <>
          <div className="fixed inset-0 z-50 bg-black/30" onClick={handleCloseModal} />
          <div className="fixed z-50 inset-x-0 top-1/2 -translate-y-1/2 mx-auto max-w-4xl w-[90%] max-h-[90vh] overflow-y-auto">
            <div className="bg-white rounded-tl-2xl rounded-bl-2xl shadow-xl border border-[#e6eef7] overflow-hidden">
              <div className="px-6 py-4 border-b border-[#e6eef7] flex items-center justify-between">
                <h3 className="text-lg font-semibold text-[#1d2430]">
                  {editingOutlet ? "Edit Outlet" : "Tambah Outlet Baru"}
                </h3>
                <button
                  onClick={handleCloseModal}
                  className="text-[#7a8190] hover:text-[#1d2430]"
                >
                  <XIcon className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="p-6 space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Kode Outlet */}
                  <div>
                    <label className="block text-sm font-medium text-[#1d2430] mb-2">
                      Kode Outlet
                    </label>
                    <input
                      type="text"
                      value={formData.code || ""}
                      onChange={(e) => setFormData(prev => ({ ...prev, code: e.target.value }))}
                      placeholder="Misal: Outlet 001"
                      className="w-full px-3 py-2 border border-[#e6eef7] rounded-lg focus:ring-2 focus:ring-[#1283e3] focus:border-transparent"
                    />
                  </div>

                  {/* Nama Penjaga Outlet */}
                  <div>
                    <label className="block text-sm font-medium text-[#1d2430] mb-2">
                      <UserIcon className="w-4 h-4 inline mr-2" />
                      Nama Penjaga Outlet *
                    </label>
                    <input
                      type="text"
                      value={formData.namaPenjaga}
                      onChange={(e) => {
                        const val = e.target.value;
                        setFormData(prev => ({
                          ...prev,
                          namaPenjaga: val,
                          akunPenjagaFullName: val
                        }));
                      }}
                      placeholder="Masukkan nama penjaga..."
                      className="w-full px-3 py-2 border border-[#e6eef7] rounded-lg focus:ring-2 focus:ring-[#1283e3] focus:border-transparent"
                      required
                    />
                  </div>

                  {/* Jam Absen Masuk & Jam Absen Pulang */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:col-span-2">
                    <div>
                      <label className="block text-sm font-medium text-[#1d2430] mb-2">
                        Jam Absen Masuk
                      </label>
                      <input
                        type="time"
                        value={formData.scheduleIn}
                        onChange={(e) => setFormData(prev => ({ ...prev, scheduleIn: e.target.value }))}
                        className="w-full px-3 py-2 border border-[#e6eef7] rounded-lg focus:ring-2 focus:ring-[#1283e3] focus:border-transparent"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-[#1d2430] mb-2">
                        Jam Absen Pulang
                      </label>
                      <input
                        type="time"
                        value={formData.scheduleOut}
                        onChange={(e) => setFormData(prev => ({ ...prev, scheduleOut: e.target.value }))}
                        className="w-full px-3 py-2 border border-[#e6eef7] rounded-lg focus:ring-2 focus:ring-[#1283e3] focus:border-transparent"
                        required
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-[#1d2430] mb-2">
                      Toleransi Jarak Absensi (meter)
                    </label>
                    <select
                      value={formData.gpsToleranceMeters}
                      onChange={(e) => setFormData(prev => ({ ...prev, gpsToleranceMeters: e.target.value }))}
                      className="w-full px-3 py-2 border border-[#e6eef7] rounded-lg focus:ring-2 focus:ring-[#1283e3] focus:border-transparent"
                      required
                    >
                      <option value="">Pilih toleransi</option>
                      <option value="50">50</option>
                      <option value="100">100</option>
                      <option value="250">250</option>
                      <option value="1000">1000</option>
                      <option value="5000">5000</option>
                      <option value="6000000">6000000</option>
                    </select>
                  </div>

                  {/* Nama Outlet */}
                  <div>
                    <label className="block text-sm font-medium text-[#1d2430] mb-2">
                      <BuildingIcon className="w-4 h-4 inline mr-2" />
                      Nama Outlet *
                    </label>
                    <input
                      type="text"
                      value={formData.namaOutlet}
                      onChange={(e) => setFormData(prev => ({ ...prev, namaOutlet: e.target.value }))}
                      placeholder="Masukkan nama outlet..."
                      className="w-full px-3 py-2 border border-[#e6eef7] rounded-lg focus:ring-2 focus:ring-[#1283e3] focus:border-transparent"
                      required
                    />
                  </div>

                  {/* Kategori Outlet */}
                  <div className="md:col-span-2">
                    <label className="block text-sm font-medium text-[#1d2430] mb-2">
                      Kategori Outlet
                    </label>
                    <div className="flex items-start gap-2" ref={categoryDropdownRef}>
                      <div className="relative w-full">
                        <button
                          type="button"
                          onClick={() => setIsCategoryDropdownOpen((v) => !v)}
                          className="w-full px-3 py-2 border border-[#e6eef7] rounded-lg text-left bg-white hover:bg-[#f8fafc] focus:ring-2 focus:ring-[#1283e3] focus:border-transparent"
                        >
                          {(() => {
                            const selected = outletCategories
                              .filter((c) => (formData.categoryIds || []).includes(c.id))
                              .map((c) => c.name);
                            if (selected.length === 0) return 'Pilih kategori...';
                            if (selected.length <= 3) return selected.join(', ');
                            return `${selected.slice(0, 3).join(', ')} (+${selected.length - 3})`;
                          })()}
                        </button>

                        {isCategoryDropdownOpen && (
                          <div className="absolute z-[80] mt-2 w-full bg-white border border-[#e6eef7] rounded-lg shadow-lg max-h-56 overflow-auto">
                            {outletCategories.length === 0 ? (
                              <div className="px-3 py-2 text-sm text-[#7a8190]">Belum ada kategori.</div>
                            ) : (
                              <div className="py-2">
                                {outletCategories.map((c) => {
                                  const checked = (formData.categoryIds || []).includes(c.id);
                                  return (
                                    <label
                                      key={c.id}
                                      className="px-3 py-2 flex items-center gap-2 text-sm text-[#1d2430] hover:bg-[#f8fafc] cursor-pointer"
                                    >
                                      <input
                                        type="checkbox"
                                        checked={checked}
                                        onChange={() => {
                                          setFormData((prev) => {
                                            const current = Array.isArray(prev.categoryIds) ? prev.categoryIds : [];
                                            const next = checked
                                              ? current.filter((id) => id !== c.id)
                                              : [...current, c.id];
                                            return { ...prev, categoryIds: next };
                                          });
                                        }}
                                        className="h-4 w-4"
                                      />
                                      <span>{c.name}</span>
                                    </label>
                                  );
                                })}
                              </div>
                            )}

                            <div className="px-3 py-2 border-t border-[#e6eef7]">
                              <button
                                type="button"
                                onClick={() => {
                                  setNewCategoryName('');
                                  setIsCategoryDropdownOpen(false);
                                  setShowAddCategoryModal(true);
                                }}
                                className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg transition-colors bg-[#1283e3] text-white hover:bg-[#0f6bb8]"
                                title="Tambah kategori outlet"
                              >
                                <PlusIcon className="w-4 h-4" />
                                <span>Tambah Kategori</span>
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Nomor WA Penjaga */}
                  <div>
                    <label className="block text-sm font-medium text-[#1d2430] mb-2">
                      <PhoneIcon className="w-4 h-4 inline mr-2" />
                      Nomor WA Outlet *
                    </label>
                    <input
                      type="tel"
                      value={formData.nomorWa}
                      onChange={(e) => setFormData(prev => ({ ...prev, nomorWa: formatWa(e.target.value) }))}
                      onFocus={() => {
                        setFormData(prev => ({
                          ...prev,
                          nomorWa: prev.nomorWa || "+62",
                        }));
                      }}
                      placeholder="+62 812-3456-7890"
                      className="w-full px-3 py-2 border border-[#e6eef7] rounded-lg focus:ring-2 focus:ring-[#1283e3] focus:border-transparent"
                      required
                    />
                  </div>

                  {/* Lokasi Google Maps */}
                  <div>
                    <label className="block text-sm font-medium text-[#1d2430] mb-2">
                      <MapPinIcon className="w-4 h-4 inline mr-2" />
                      Lokasi Outlet (Google Maps) *
                    </label>
                    <input
                      type="text"
                      value={formData.lokasiGoogleMaps}
                      onChange={(e) => {
                        const value = e.target.value;
                        setFormData(prev => {
                          const next = { ...prev, lokasiGoogleMaps: value };
                          const parsed = parseLatLngFromUrl(value);
                          // Jika parsing URL/teks sukses, timpa latitude/longitude dengan nilai baru.
                          if (parsed) {
                            next.latitude = parsed.lat;
                            next.longitude = parsed.lng;
                          } else if (!value) {
                            // Jika URL dikosongkan:
                            // - untuk mode edit: kembalikan ke nilai default dari DB (editingOutlet)
                            // - untuk mode tambah baru: kosongkan koordinat
                            if (editingOutlet) {
                              next.latitude = editingOutlet.latitude;
                              next.longitude = editingOutlet.longitude;
                            } else {
                              next.latitude = "";
                              next.longitude = "";
                            }
                          }
                          return next;
                        });

                        // Jika user paste shortlink (maps.app.goo.gl) dan parser lokal tidak menemukan koordinat,
                        // resolve di server untuk mendapatkan URL final lalu parse lagi.
                        const normalized = String(value || "").trim();
                        const isShort = /^https?:\/\/maps\.app\.goo\.gl\//i.test(normalized);

                        // Reset cache jika input dikosongkan / bukan shortlink / sudah bisa diparse.
                        // Ini penting supaya shortlink yang sama bisa diproses lagi setelah user hapus input.
                        if (!normalized || !isShort || Boolean(parseLatLngFromUrl(normalized))) {
                          lastMapsResolveInputRef.current = "";
                          if (mapsResolveTimeoutRef.current) {
                            clearTimeout(mapsResolveTimeoutRef.current);
                            mapsResolveTimeoutRef.current = null;
                          }
                          if (mapsResolveAbortRef.current) {
                            mapsResolveAbortRef.current.abort();
                            mapsResolveAbortRef.current = null;
                          }
                          setIsResolvingMapsShortlink(false);
                        }

                        if (normalized && isShort && !parseLatLngFromUrl(normalized)) {
                          const currentInput = normalized;

                          if (lastMapsResolveInputRef.current !== currentInput) {
                            lastMapsResolveInputRef.current = currentInput;
                          } else {
                            return;
                          }

                          if (mapsResolveTimeoutRef.current) {
                            clearTimeout(mapsResolveTimeoutRef.current);
                            mapsResolveTimeoutRef.current = null;
                          }

                          mapsResolveTimeoutRef.current = setTimeout(() => {
                            if (mapsResolveAbortRef.current) {
                              mapsResolveAbortRef.current.abort();
                            }
                            const controller = new AbortController();
                            mapsResolveAbortRef.current = controller;

                            setIsResolvingMapsShortlink(true);

                            fetch(`/api/google-maps/resolve?url=${encodeURIComponent(currentInput)}`, {
                              signal: controller.signal,
                            })
                              .then((r) => r.json().catch(() => null))
                              .then((json: any) => {
                                if (!json?.success) return;
                                const resolvedUrl = String(json?.resolvedUrl || "");
                                const lat = json?.lat;
                                const lng = json?.lng;
                                if (!resolvedUrl || !lat || !lng) return;

                                setFormData((prev) => {
                                  // Guard: jangan overwrite jika user sudah mengubah input setelah request dimulai
                                  if (String(prev.lokasiGoogleMaps || "").trim() !== currentInput) return prev;
                                  const next = { ...prev };
                                  next.lokasiGoogleMaps = resolvedUrl;
                                  next.latitude = String(lat);
                                  next.longitude = String(lng);
                                  return next;
                                });
                              })
                              .catch(() => { })
                              .finally(() => {
                                setIsResolvingMapsShortlink(false);
                              });
                          }, 300);
                        }
                      }}
                      placeholder="https://maps.google.com/?q=lat,lng"
                      className="w-full px-3 py-2 border border-[#e6eef7] rounded-lg focus:ring-2 focus:ring-[#1283e3] focus:border-transparent"
                      // URL wajib diisi hanya jika latitude/longitude masih kosong.
                      // Jika lat & long sudah terisi (misalnya dari data lama),
                      // user boleh menyimpan tanpa mengisi ulang URL.
                      required={
                        !formData.latitude && !formData.longitude
                      }
                    />
                    {isResolvingMapsShortlink && (
                      <div className="mt-1 text-xs text-[#7a8190]">
                        Memproses link Google Maps...
                      </div>
                    )}

                    <div className="mt-2 space-y-2">
                      <div>
                        <label className="block text-xs font-medium text-[#7a8190] mb-1">Latitude</label>
                        <input
                          type="text"
                          value={formData.latitude}
                          placeholder="Otomatis dari URL Maps"
                          readOnly
                          className="w-full px-3 py-2 border border-[#e6eef7] rounded-lg bg-gray-50 text-gray-700 cursor-not-allowed"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#7a8190] mb-1">Longitude</label>
                        <input
                          type="text"
                          value={formData.longitude}
                          placeholder="Otomatis dari URL Maps"
                          readOnly
                          className="w-full px-3 py-2 border border-[#e6eef7] rounded-lg bg-gray-50 text-gray-700 cursor-not-allowed"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Alamat Outlet */}
                  <div className="md:col-span-2">
                    <label className="block text-sm font-medium text-[#1d2430] mb-2">
                      <MapPinIcon className="w-4 h-4 inline mr-2" />
                      Alamat Outlet *
                    </label>
                    <textarea
                      value={formData.alamatOutlet}
                      onChange={(e) => setFormData(prev => ({ ...prev, alamatOutlet: e.target.value }))}
                      placeholder="Masukkan alamat lengkap outlet..."
                      rows={3}
                      className="w-full px-3 py-2 border border-[#e6eef7] rounded-lg focus:ring-2 focus:ring-[#1283e3] focus:border-transparent"
                      required
                    />
                  </div>

                  {/* Alamat Rumah Penjaga */}
                  <div className="md:col-span-2">
                    <label className="block text-sm font-medium text-[#1d2430] mb-2">
                      <HomeIcon className="w-4 h-4 inline mr-2" />
                      Alamat Rumah Penjaga *
                    </label>
                    <textarea
                      value={formData.alamatRumahPenjaga}
                      onChange={(e) => setFormData(prev => ({ ...prev, alamatRumahPenjaga: e.target.value }))}
                      placeholder="Masukkan alamat rumah penjaga..."
                      rows={3}
                      className="w-full px-3 py-2 border border-[#e6eef7] rounded-lg focus:ring-2 focus:ring-[#1283e3] focus:border-transparent"
                      required
                    />
                  </div>

                  {/* Nama Pemilik Outlet */}
                  <div className="md:col-span-2">
                    <label className="block text-sm font-medium text-[#1d2430] mb-2">
                      <UserIcon className="w-4 h-4 inline mr-2" />
                      Investor / Pemilik Outlet
                    </label>
                    <div className="space-y-3">
                      {formData.namaPemilik.map((pemilik, index) => (
                        <div key={index} className="border border-[#e6eef7] rounded-lg p-4 bg-gray-50">
                          <div className="flex flex-row">
                            <div className="flex-1">
                              <div className="flex flex-col md:flex-row gap-2 mb-3">
                                <div className="flex-1">
                                  <label className="block text-sm font-semibold text-gray-600 mb-1">Nama Investor</label>
                                  <input
                                    type="text"
                                    value={pemilik}
                                    onChange={(e) => handlePemilikChange(index, e.target.value)}
                                    placeholder={`Pemilik ${index + 1}...`}
                                    className="w-full px-3 py-2 border border-[#e6eef7] rounded-lg focus:ring-2 focus:ring-[#1283e3] focus:border-transparent"
                                    required={!editingOutlet}
                                  />
                                </div>
                                <div className="flex-1">
                                  <label className="block text-sm font-semibold text-gray-600 mb-1">No. Telp</label>
                                  <input
                                    type="tel"
                                    value={formData.waPemilik[index] || ""}
                                    onChange={(e) => handlePemilikWaChange(index, formatWa(e.target.value))}
                                    onFocus={() => {
                                      setFormData(prev => {
                                        const next = { ...prev };
                                        const current = next.waPemilik[index] || "";
                                        if (!current) {
                                          next.waPemilik = next.waPemilik.map((wa, i) =>
                                            i === index ? "+62" : (wa || "")
                                          );
                                        }
                                        return next;
                                      });
                                    }}
                                    placeholder="No. WA Pemilik"
                                    className="w-full px-3 py-2 border border-[#e6eef7] rounded-lg focus:ring-2 focus:ring-[#1283e3] focus:border-transparent"
                                    required={!editingOutlet}
                                  />
                                </div>
                              </div>

                            </div>

                            {formData.namaPemilik.length > 1 && (
                              <button
                                type="button"
                                onClick={() => handleRemovePemilik(index)}
                                className="ml-2 p-2 text-red-600 hover:bg-red-100 rounded-lg transition-colors cursor-pointer"
                              >
                                <XIcon className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </div>
                      ))}

                      <button
                        type="button"
                        onClick={handleAddPemilik}
                        className="flex items-center gap-2 text-[#1283e3] hover:text-[#0f6bb8] text-sm"
                      >
                        <PlusIcon className="w-4 h-4" />
                        <span>Tambah Pemilik</span>
                      </button>
                    </div>
                  </div>

                  {/* Section Akun Penjaga Outlet */}
                  <div className="md:col-span-2 border-t border-[#e6eef7] pt-4 mt-2">
                    <h4 className="text-sm font-semibold text-[#1d2430] mb-3">Akun Penjaga Outlet</h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-[#1d2430] mb-1">Username Penjaga</label>
                        <input
                          type="text"
                          value={formData.akunPenjagaUsername}
                          onChange={(e) => setFormData(prev => ({ ...prev, akunPenjagaUsername: e.target.value }))}
                          placeholder="username penjaga"
                          className="w-full px-3 py-2 border border-[#e6eef7] rounded-lg focus:ring-2 focus:ring-[#1283e3] focus:border-transparent"
                          required={!editingOutlet}
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-[#1d2430] mb-1">Nama Lengkap (Akun)</label>
                        <input
                          type="text"
                          value={formData.akunPenjagaFullName}
                          onChange={(e) => setFormData(prev => ({ ...prev, akunPenjagaFullName: e.target.value }))}
                          placeholder="Nama lengkap penjaga untuk akun"
                          readOnly
                          className="w-full px-3 py-2 border border-[#e6eef7] rounded-lg bg-gray-50 text-gray-700 cursor-not-allowed"
                          required={!editingOutlet}
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-[#1d2430] mb-1">Email Penjaga</label>
                        <input
                          type="email"
                          value={formData.akunPenjagaEmail}
                          onChange={(e) => setFormData(prev => ({ ...prev, akunPenjagaEmail: e.target.value }))}
                          placeholder="Email penjaga (opsional)"
                          className="w-full px-3 py-2 border border-[#e6eef7] rounded-lg focus:ring-2 focus:ring-[#1283e3] focus:border-transparent"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-[#1d2430] mb-1">No. WA Penjaga (Akun)</label>
                        <input
                          type="tel"
                          value={formData.akunPenjagaPhone}
                          onChange={(e) => setFormData(prev => ({ ...prev, akunPenjagaPhone: formatWa(e.target.value) }))}
                          onFocus={() => {
                            setFormData(prev => ({
                              ...prev,
                              akunPenjagaPhone: prev.akunPenjagaPhone || "+62",
                            }));
                          }}
                          placeholder="No. WA untuk akun penjaga"
                          className="w-full px-3 py-2 border border-[#e6eef7] rounded-lg focus:ring-2 focus:ring-[#1283e3] focus:border-transparent"
                          required={!editingOutlet}
                        />
                      </div>
                      <div className="md:col-span-2">
                        <label className="block text-sm font-medium text-[#1d2430] mb-1">Password Akun Penjaga</label>
                        <div className="relative">
                          <input
                            type={showKeeperPassword ? "text" : "password"}
                            value={formData.akunPenjagaPassword}
                            onChange={(e) => {
                              const value = e.target.value;
                              setFormData(prev => ({ ...prev, akunPenjagaPassword: value }));
                              if (value) {
                                setPasswordError(validateKeeperPassword(value));
                              } else {
                                setPasswordError("");
                              }
                            }}
                            placeholder={editingOutlet ? "Password Akun Penjaga Baru" : "Password akun penjaga"}
                            className="w-full px-3 py-2 border border-[#e6eef7] rounded-lg focus:ring-2 focus:ring-[#1283e3] focus:border-transparent pr-16"
                            required={!editingOutlet}
                          />
                          <button
                            type="button"
                            onClick={() => setShowKeeperPassword(prev => !prev)}
                            className="absolute inset-y-0 right-3 my-auto text-xs font-medium text-[#1283e3] hover:text-[#0f6bb8]"
                          >
                            {showKeeperPassword ? "Sembunyikan" : "Tampilkan"}
                          </button>
                        </div>
                        <p className="mt-1 text-xs text-[#7a8190]">
                          Minimal 8 karakter, mengandung huruf kapital, angka, dan simbol.
                        </p>
                        <button
                          type="button"
                          onClick={handleSetDefaultKeeperPassword}
                          className="mt-1 text-[11px] font-bold text-[#1283e3] hover:text-[#0f6bb8] underline uppercase tracking-tight"
                        >
                          Gunakan Password Default
                        </button>
                      </div>
                      <div className="md:col-span-2">
                        <label className="block text-sm font-medium text-[#1d2430] mb-1">Konfirmasi Password Akun Penjaga</label>
                        <div className="relative">
                          <input
                            type={showKeeperPasswordConfirm ? "text" : "password"}
                            value={(formData as any).akunPenjagaPasswordConfirm || ""}
                            onChange={(e) => {
                              setPasswordError("");
                              setFormData(prev => ({ ...(prev as any), akunPenjagaPasswordConfirm: e.target.value }));
                            }}
                            placeholder={editingOutlet ? "Konfirmasi Password Akun Penjaga Baru" : "Ulangi password akun penjaga"}
                            className="w-full px-3 py-2 border border-[#e6eef7] rounded-lg focus:ring-2 focus:ring-[#1283e3] focus:border-transparent pr-16"
                            required={!editingOutlet}
                          />
                          <button
                            type="button"
                            onClick={() => setShowKeeperPasswordConfirm(prev => !prev)}
                            className="absolute inset-y-0 right-3 my-auto text-xs font-medium text-[#1283e3] hover:text-[#0f6bb8]"
                          >
                            {showKeeperPasswordConfirm ? "Sembunyikan" : "Tampilkan"}
                          </button>
                        </div>
                        {passwordError && (
                          <p className="mt-1 text-sm text-red-600">{passwordError}</p>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Form Actions */}
                <div className="flex justify-end gap-3 pt-4 border-t border-[#e6eef7]">
                  <button
                    type="button"
                    onClick={handleCloseModal}
                    className="px-4 py-2 text-[#7a8190] border border-[#e6eef7] rounded-lg hover:bg-[#f8fafc] transition-colors"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="flex items-center gap-2 bg-[#1283e3] text-white px-4 py-2 rounded-lg hover:bg-[#0f6bb8] transition-colors"
                  >
                    <SaveIcon className="w-4 h-4" />
                    <span>{editingOutlet ? "Update" : "Simpan"}</span>
                  </button>
                </div>
              </form>
            </div>
          </div>

          {showAddCategoryModal && (
            <>
              <div
                className="fixed inset-0 z-[70] bg-black/30"
                onClick={() => {
                  if (isCreatingCategory) return;
                  setShowAddCategoryModal(false);
                }}
              />
              <div className="fixed z-[71] inset-x-0 top-1/2 -translate-y-1/2 mx-auto max-w-md w-[90%]">
                <div className="bg-white rounded-2xl shadow-xl border border-[#e6eef7] overflow-hidden">
                  <div className="px-6 py-4 border-b border-[#e6eef7] flex items-center justify-between">
                    <h3 className="text-lg font-semibold text-[#1d2430]">Tambah Kategori Outlet</h3>
                    <button
                      type="button"
                      onClick={() => {
                        if (isCreatingCategory) return;
                        setShowAddCategoryModal(false);
                      }}
                      className="text-[#7a8190] hover:text-[#1d2430]"
                    >
                      <XIcon className="w-5 h-5" />
                    </button>
                  </div>

                  <div className="p-6 space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-[#1d2430] mb-2">Nama Kategori</label>
                      <input
                        type="text"
                        value={newCategoryName}
                        onChange={(e) => setNewCategoryName(e.target.value)}
                        placeholder="Misal: Jabodetabek"
                        className="w-full px-3 py-2 border border-[#e6eef7] rounded-lg focus:ring-2 focus:ring-[#1283e3] focus:border-transparent"
                        autoFocus
                      />
                    </div>

                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setShowAddCategoryModal(false)}
                        disabled={isCreatingCategory}
                        className="px-4 py-2 rounded-lg border border-[#e6eef7] text-[#1d2430] hover:bg-[#f8fafc] disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        Batal
                      </button>
                      <button
                        type="button"
                        onClick={handleCreateCategory}
                        disabled={isCreatingCategory || !String(newCategoryName || '').trim()}
                        className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg transition-colors bg-[#1283e3] text-white hover:bg-[#0f6bb8] disabled:bg-gray-400 disabled:cursor-not-allowed"
                      >
                        <SaveIcon className="w-4 h-4" />
                        <span>{isCreatingCategory ? 'Menyimpan...' : 'Simpan'}</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </>
          )}
        </>
      )}

      {/* Modal Lihat Jumlah Outlet */}
      {isLimitModalOpen && (
        <>
          <div className="fixed inset-0 z-50 bg-black/30" onClick={() => setIsLimitModalOpen(false)} />
          <div className="fixed z-50 inset-x-0 top-1/2 -translate-y-1/2 mx-auto max-w-2xl w-[90%]">
            <div className="bg-white rounded-2xl shadow-xl border border-[#e6eef7] overflow-hidden">
              <div className="px-6 py-4 border-b border-[#e6eef7] flex items-center justify-between">
                <h3 className="text-lg font-semibold text-[#1d2430]">
                  Jumlah Outlet Berdasarkan Kategori
                </h3>
                <button
                  onClick={() => setIsLimitModalOpen(false)}
                  className="text-[#7a8190] hover:text-[#1d2430]"
                >
                  <XIcon className="w-5 h-5" />
                </button>
              </div>

              <div className="p-6">
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse">
                    <thead>
                      <tr className="bg-[#f8fafc]">
                        <th className="border border-[#e6eef7] px-4 py-3 text-left text-sm font-medium text-[#1d2430]">NO.</th>
                        <th className="border border-[#e6eef7] px-4 py-3 text-left text-sm font-medium text-[#1d2430]">KATEGORI</th>
                        <th className="border border-[#e6eef7] px-4 py-3 text-left text-sm font-medium text-[#1d2430]">TERDAFTAR</th>
                      </tr>
                    </thead>
                    {(() => {
                      const uncategorizedCount = outlets.filter((o) => !o.categoryIds || o.categoryIds.length === 0).length;
                      const categoryStats = outletCategories.map((c) => ({
                        name: c.name,
                        count: outlets.filter((o) => o.categoryIds && o.categoryIds.includes(c.id)).length,
                      }));
                      let index = 1;

                      return (
                        <tbody>
                          {uncategorizedCount > 0 && (
                            <tr className="hover:bg-[#f8fafc]">
                              <td className="border border-[#e6eef7] px-4 py-3 text-sm text-[#1d2430]">{index++}</td>
                              <td className="border border-[#e6eef7] px-4 py-3 text-sm text-[#1d2430]">Belum diketahui</td>
                              <td className="border border-[#e6eef7] px-4 py-3 text-sm font-semibold text-[#1d2430]">
                                {uncategorizedCount}
                              </td>
                            </tr>
                          )}
                          {categoryStats.map((stat) => (
                            <tr key={stat.name} className="hover:bg-[#f8fafc]">
                              <td className="border border-[#e6eef7] px-4 py-3 text-sm text-[#1d2430]">{index++}</td>
                              <td className="border border-[#e6eef7] px-4 py-3 text-sm text-[#1d2430]">{stat.name}</td>
                              <td className="border border-[#e6eef7] px-4 py-3 text-sm font-semibold text-[#1d2430]">
                                {stat.count}
                              </td>
                            </tr>
                          ))}
                          {categoryStats.length === 0 && uncategorizedCount === 0 && (
                            <tr className="hover:bg-[#f8fafc]">
                              <td colSpan={3} className="border border-[#e6eef7] px-4 py-3 text-sm text-center text-[#7a8190]">
                                Tidak ada data outlet
                              </td>
                            </tr>
                          )}
                          <tr className="bg-[#f8fafc] font-semibold">
                            <td colSpan={2} className="border border-[#e6eef7] px-4 py-3 text-sm text-[#1d2430] text-right">
                              JUMLAH TOTAL OUTLET TERDAFTAR:
                            </td>
                            <td className="border border-[#e6eef7] px-4 py-3 text-sm text-[#1283e3] font-bold">
                              {outlets.length}
                            </td>
                          </tr>
                        </tbody>
                      );
                    })()}
                  </table>
                </div>

                <div className="flex justify-end mt-6">
                  <button
                    onClick={() => setIsLimitModalOpen(false)}
                    className="px-6 py-2 bg-[#1283e3] text-white rounded-lg hover:bg-[#0f6bb8] transition-colors"
                  >
                    Tutup
                  </button>
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Modal Export */}
      {showExportModal && (
        <>
          <div className="fixed inset-0 z-50 bg-black/30" onClick={() => setShowExportModal(false)} />
          <div className="fixed z-50 inset-x-0 top-1/2 -translate-y-1/2 mx-auto max-w-md w-[90%]">
            <div className="bg-white rounded-2xl shadow-xl border border-[#e6eef7] overflow-hidden">
              <div className="px-6 py-4 border-b border-[#e6eef7] flex items-center justify-between">
                <h3 className="text-lg font-semibold text-[#1d2430]">
                  Export Data Outlet
                </h3>
                <button
                  onClick={() => setShowExportModal(false)}
                  className="text-[#7a8190] hover:text-[#1d2430]"
                >
                  <XIcon className="w-5 h-5" />
                </button>
              </div>

              <div className="p-6">
                <p className="text-sm text-[#7a8190] mb-4">
                  Pilih format file untuk export data outlet:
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
                        <div className="font-semibold text-[#1d2430]">Export ke Excel</div>
                        <div className="text-xs text-[#7a8190]">Format .xlsx dengan styling</div>
                      </div>
                    </div>
                    <svg className="w-5 h-5 text-[#7a8190] group-hover:text-green-600 transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24">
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
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0112.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                        </svg>
                      </div>
                      <div className="text-left">
                        <div className="font-semibold text-[#1d2430]">Export ke PDF</div>
                        <div className="text-xs text-[#7a8190]">Format .pdf siap cetak</div>
                      </div>
                    </div>
                    <svg className="w-5 h-5 text-[#7a8190] group-hover:text-red-600 transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                    </svg>
                  </button>
                </div>

                <div className="flex justify-end mt-6">
                  <button
                    onClick={() => setShowExportModal(false)}
                    className="px-6 py-2 text-[#7a8190] border border-[#e6eef7] rounded-lg hover:bg-[#f8fafc] transition-colors"
                  >
                    Batal
                  </button>
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Modal Delete Confirmation */}
      {showDeleteModal && outletToDelete && (
        <>
          <div className="fixed inset-0 z-50 bg-black/30" onClick={() => setShowDeleteModal(false)} />
          <div className="fixed z-50 inset-x-0 top-1/2 -translate-y-1/2 mx-auto max-w-md w-[90%]">
            <div className="bg-white rounded-2xl shadow-xl border border-[#e6eef7] overflow-hidden">
              <div className="px-6 py-4 border-b border-[#e6eef7] flex items-center justify-between bg-red-50">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-red-100 rounded-full flex items-center justify-center">
                    <svg className="w-6 h-6 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                    </svg>
                  </div>
                  <h3 className="text-lg font-semibold text-red-900">
                    Konfirmasi Hapus
                  </h3>
                </div>
                <button
                  onClick={() => setShowDeleteModal(false)}
                  className="text-[#7a8190] hover:text-[#1d2430]"
                >
                  <XIcon className="w-5 h-5" />
                </button>
              </div>

              <div className="p-6">
                <p className="text-[#1d2430] mb-2">
                  Apakah Anda yakin ingin menghapus outlet:
                </p>
                <p className="text-lg font-semibold text-red-600 mb-4">
                  {outletToDelete.name}
                </p>
                <p className="text-sm text-[#7a8190]">
                  Tindakan ini tidak dapat dibatalkan. Semua data outlet akan dihapus secara permanen.
                </p>

                <div className="flex gap-3 mt-6">
                  <button
                    onClick={() => {
                      setShowDeleteModal(false);
                      setOutletToDelete(null);
                    }}
                    className="flex-1 px-6 py-2.5 text-[#7a8190] border-2 border-[#e6eef7] rounded-lg hover:bg-[#f8fafc] transition-colors font-medium"
                  >
                    Batal
                  </button>
                  <button
                    onClick={confirmDelete}
                    disabled={deletingId !== null}
                    className="flex-1 px-6 py-2.5 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {deletingId === outletToDelete.id ? 'Menghapus...' : 'Ya, Hapus'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Modal Unsaved Changes Confirmation */}
      {showUnsavedModal && (
        <>
          <div className="fixed inset-0 z-60 bg-black/30" onClick={() => setShowUnsavedModal(false)} />
          <div className="fixed z-60 inset-x-0 top-1/2 -translate-y-1/2 mx-auto max-w-md w-[90%]">
            <div className="bg-white rounded-2xl shadow-xl border border-[#e6eef7] overflow-hidden">
              <div className="px-6 py-4 border-b border-[#e6eef7] flex items-center justify-between bg-yellow-50">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-yellow-100 rounded-full flex items-center justify-center">
                    <svg className="w-6 h-6 text-yellow-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                    </svg>
                  </div>
                  <h3 className="text-lg font-semibold text-yellow-900">
                    Perubahan Belum Disimpan
                  </h3>
                </div>
                <button
                  onClick={() => setShowUnsavedModal(false)}
                  className="text-[#7a8190] hover:text-[#1d2430]"
                >
                  <XIcon className="w-5 h-5" />
                </button>
              </div>

              <div className="p-6">
                <p className="text-[#1d2430] mb-4">
                  Perubahan pada form belum disimpan. Apakah Anda yakin ingin menutup tanpa menyimpan?
                </p>
                <p className="text-sm text-[#7a8190]">
                  Semua perubahan yang Anda buat akan hilang jika Anda menutup form ini.
                </p>

                <div className="flex gap-3 mt-6">
                  <button
                    onClick={() => setShowUnsavedModal(false)}
                    className="flex-1 px-6 py-2.5 bg-[#1283e3] text-white rounded-lg hover:bg-[#0f6bb8] transition-colors font-medium"
                  >
                    Lanjut Edit
                  </button>
                  <button
                    onClick={confirmCloseModal}
                    className="flex-1 px-6 py-2.5 text-[#7a8190] border-2 border-[#e6eef7] rounded-lg hover:bg-[#f8fafc] transition-colors font-medium"
                  >
                    Tutup Tanpa Simpan
                  </button>
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Modal Bulk Delete Confirmation */}
      {showBulkDeleteModal && (
        <div>
          <div className="fixed inset-0 z-50 bg-black/30" onClick={() => setShowBulkDeleteModal(false)} />
          <div className="fixed z-50 inset-x-0 top-1/2 -translate-y-1/2 mx-auto max-w-md w-[90%]">
            <div className="bg-white rounded-2xl shadow-xl border border-[#e6eef7] overflow-hidden">
              <div className="px-6 py-4 border-b border-[#e6eef7] flex items-center justify-between bg-red-50">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-red-100 rounded-full flex items-center justify-center">
                    <svg className="w-6 h-6 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                    </svg>
                  </div>
                  <h3 className="text-lg font-semibold text-red-900">
                    Konfirmasi Hapus Massal
                  </h3>
                </div>
                <button
                  onClick={() => setShowBulkDeleteModal(false)}
                  className="text-[#7a8190] hover:text-[#1d2430]"
                >
                  <XIcon className="w-5 h-5" />
                </button>
              </div>

              <div className="p-6">
                <p className="text-[#1d2430] mb-2">
                  Apakah Anda yakin ingin menghapus:
                </p>
                <p className="text-lg font-semibold text-red-600 mb-4">
                  {selectedOutlets.length} outlet terpilih
                </p>
                <p className="text-sm text-[#7a8190]">
                  Tindakan ini tidak dapat dibatalkan. Semua data outlet yang dipilih akan dihapus secara permanen.
                </p>

                <div className="flex gap-3 mt-6">
                  <button
                    onClick={() => setShowBulkDeleteModal(false)}
                    className="flex-1 px-6 py-2.5 text-[#7a8190] border-2 border-[#e6eef7] rounded-lg hover:bg-[#f8fafc] transition-colors font-medium"
                  >
                    Batal
                  </button>
                  <button
                    onClick={confirmBulkDelete}
                    disabled={deletingId === 'bulk'}
                    className="flex-1 px-6 py-2.5 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {deletingId === 'bulk' ? 'Menghapus...' : 'Ya, Hapus Semua'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}

