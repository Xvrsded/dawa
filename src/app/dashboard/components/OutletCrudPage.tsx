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
  namaPemilik: string[];
  waPemilik: string[];
  ownerUsername: string[];
  ownerEmail: string[];
  ownerPassword: string[];
  ownerPasswordConfirm: string[];
  investorCodes: string[];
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
  // Owner password visibility states
  const [showOwnerPasswords, setShowOwnerPasswords] = useState<boolean[]>([]);
  const [showOwnerPasswordConfirms, setShowOwnerPasswordConfirms] = useState<boolean[]>([]);
  // Investor code generation states
  const [isGeneratingCode, setIsGeneratingCode] = useState(false);
  const [codeGenerationInterval, setCodeGenerationInterval] = useState<NodeJS.Timeout | null>(null);
  const [mode, setMode] = useState<'create' | 'update'>('create');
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
    namaPemilik: [""],
    waPemilik: [""],
    // User account data for each owner
    ownerUsername: [""],
    ownerEmail: [""],
    ownerPassword: [""],
    ownerPasswordConfirm: [""],
    investorCodes: [""],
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
      const raw = localStorage.getItem(HIDE_NO_FIRST_TX_KEY);
      if (raw === null) return false;
      return raw === "true";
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

  // State for tracking database investor codes vs generated codes
  const [databaseInvestorCodes, setDatabaseInvestorCodes] = useState<string[]>([]);

  // New states for investor selection
  const [showAddOwnerOptionsModal, setShowAddOwnerOptionsModal] = useState(false);
  const [showExistingInvestorModal, setShowExistingInvestorModal] = useState(false);
  const [availableInvestors, setAvailableInvestors] = useState<any[]>([]);
  const [isLoadingInvestors, setIsLoadingInvestors] = useState(false);
  const [investorSearchQuery, setInvestorSearchQuery] = useState("");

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

      // pattern 4: teks koordinat langsung "lat,lng" (mis: -7.12345, 112.54321)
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
      // Hitung max owners dari data yang ada di form saat ini
      const currentFormOwners = formData.namaPemilik.length;
      const maxOwners = Math.max(currentFormOwners, 3); // Minimal 3, sesuai form
      const generatedCodes = new Array(maxOwners).fill("");

      // 1. Prepare Data
      const title = [["TEMPLATE IMPORT AKUN OUTLET"]];
      const instruction = [["PENTING: Isi semua kolom yang diperlukan. Kode Outlet digunakan sebagai ID untuk update data."]];

      // Build headers dynamically
      const baseHeaders = [
        "No",
        "Kode Outlet",
        "Nama Outlet",
        "Nama Penjaga Outlet",
        "No. WhatsApp Outlet",
        "Alamat Outlet",
        "Alamat Rumah Penjaga",
        "Link Google Maps",
        "Latitude",
        "Longitude",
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
          `Kode Investor ${i}`,
          `Username Pemilik ${i}`,
          `Nama Pemilik ${i}`,
          `WA Pemilik ${i}`,
          `Email Pemilik ${i}`,
          `Password Pemilik ${i}`
        );
      }

      const headers = [baseHeaders.concat(ownerHeaders)];

      // Build column widths dynamically
      const baseWidths = [
        { wch: 5 },  // No
        { wch: 12 }, // Kode Outlet
        { wch: 25 }, // Nama Outlet
        { wch: 20 }, // Nama Penjaga Outlet
        { wch: 18 }, // No. WhatsApp Outlet
        { wch: 30 }, // Alamat Outlet
        { wch: 30 }, // Alamat Rumah Penjaga
        { wch: 25 }, // Link Google Maps
        { wch: 12 }, // Latitude
        { wch: 12 }, // Longitude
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
          { wch: 15 }, // Kode Investor
          { wch: 18 }, // Username Pemilik
          { wch: 20 }, // Nama Pemilik
          { wch: 15 }, // WA Pemilik
          { wch: 25 }, // Email Pemilik
          { wch: 20 }  // Password Pemilik
        );
      }

      const columnWidths = baseWidths.concat(ownerWidths);

      // Generate 5 rows with first row filled with generated codes
      const totalColumns = baseHeaders.length + (maxOwners * 6); // 6 columns per owner (1 kode + 5 data)
      const sampleRows = Array.from({ length: 5 }, (_, index) => {
        const row = [index + 1, "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", ""];

        // Add owner data (kode investor + owner fields)
        for (let i = 0; i < maxOwners; i++) {
          // Add investor code + owner fields in one go
          row.push(
            index === 0 && i < generatedCodes.length ? generatedCodes[i] : "", // Kode Investor
            "", // Username Pemilik
            "", // Nama Pemilik
            "", // WA Pemilik
            "", // Email Pemilik
            ""  // Password Pemilik
          );
        }

        return row;
      });

      // Combined Data (Array of Arrays)
      const data = [...title, ...instruction, ...headers, ...sampleRows];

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
        alignment: { horizontal: "center", vertical: "center", wrapText: true },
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
            // Data Rows - Center "No" column (Column 0)
            if (C === 0) {
              worksheet[cellAddress].s = centerStyle;
            } else {
              worksheet[cellAddress].s = cellStyle;
            }
          }
        }
      }

      // 5. Merge Cells
      worksheet["!merges"] = [
        { s: { r: 0, c: 0 }, e: { r: 0, c: totalColumns - 1 } }, // Title
        { s: { r: 1, c: 0 }, e: { r: 1, c: totalColumns - 1 } }, // Instruction
      ];

      // 6. Column Widths
      worksheet['!cols'] = columnWidths;

      // Row Heights
      worksheet['!rows'] = [
        { hpt: 30 }, // Title height
        { hpt: 40 }, // Instruction height (wrap text)
        { hpt: 30 }, // Header height
      ];

      XLSX.utils.book_append_sheet(workbook, worksheet, "Template Outlet");

      // Save file
      const date = new Date().toISOString().split('T')[0];
      XLSX.writeFile(workbook, `Template_Outlet_${date}.xlsx`);
      showFeedback('success', 'Template berhasil didownload!');

    } catch (error) {
      console.error('Error downloading template:', error);
      showFeedback('error', 'Gagal mendownload template. Silakan coba lagi.');
    }
  };

  // Import function
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsImporting(true);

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
        // Normalize keys
        const normalizedRow: any = {};
        Object.keys(row).forEach(key => {
          // Remove spaces, dots, and special characters, then lowercase
          const normalizedKey = key.trim().toLowerCase().replace(/[.\s]/g, '');
          normalizedRow[normalizedKey] = row[key];
        });

        // Mapping based on new unified template
        // 'namaoutlet'
        const namaOutlet = normalizedRow['namaoutlet'];
        if (!namaOutlet) {
          console.warn('Row skipped: Nama Outlet not found');
          failCount++;
          continue;
        }

        // Owners mapping - Dynamic untuk support username, email, password
        // Arrays untuk owner data
        const namaPemilikArray: string[] = [];
        const waPemilikArray: string[] = [];
        const ownerUsernameArray: string[] = [];
        const ownerEmailArray: string[] = [];
        const ownerPasswordArray: string[] = [];
        const investorCodesArray: string[] = [];

        // Configuration untuk max owners (dinamis berdasarkan data)
        // Cek apakah ada kolom Kode Investor
        const investorCodeColumns = Object.keys(normalizedRow)
          .filter(key => key.startsWith('kodeinvestor'))
          .map(key => {
            const match = key.match(/kodeinvestor(\d+)/);
            return match ? parseInt(match[1]) : 0;
          })
          .filter(num => num > 0);

        let maxOwners: number;
        if (investorCodeColumns.length > 0) {
          // Jika ada kolom Kode Investor, gunakan jumlah kolom yang ada
          maxOwners = Math.max(...investorCodeColumns);
        } else {
          // Jika tidak ada kolom Kode Investor, gunakan minimal 3 (fallback)
          maxOwners = 3;
        }

        // Parse owner data secara dinamis (termasuk Kode Investor)
        for (let i = 1; i <= maxOwners; i++) {
          const investorCode = normalizedRow[`kodeinvestor${i}`];
          const username = normalizedRow[`usernamepemilik${i}`];
          const nama = normalizedRow[`namapemilik${i}`];
          const wa = normalizedRow[`wapemilik${i}`];
          const email = normalizedRow[`emailpemilik${i}`];
          const password = normalizedRow[`passwordpemilik${i}`];

          // Jika ada kode investor, nama, atau username, tambahkan ke array
          if (investorCode || nama || username) {
            investorCodesArray.push(investorCode || "");
            namaPemilikArray.push(nama || "");
            waPemilikArray.push(wa || "");
            ownerUsernameArray.push(username || "");
            ownerEmailArray.push(email || "");
            ownerPasswordArray.push(password || "");
          }
        }

        // Fallback untuk format lama jika tidak ada format baru
        if (namaPemilikArray.length === 0) {
          if (normalizedRow['namapemilik']) {
            namaPemilikArray.push(normalizedRow['namapemilik']);
            waPemilikArray.push(normalizedRow['wapemilik'] || "");
            ownerUsernameArray.push(normalizedRow['usernamepemilik'] || "");
            ownerEmailArray.push(normalizedRow['emailpemilik'] || "");
            ownerPasswordArray.push(normalizedRow['passwordpemilik'] || "");
          }
        }

        // Coordinate parsing from Link or Text
        let latitude = normalizedRow['latitude'];
        let longitude = normalizedRow['longitude'];
        const mapLink = normalizedRow['linkgooglemaps'];

        if ((!latitude || !longitude) && mapLink) {
          const parsed = parseLatLngFromUrl(mapLink);
          if (parsed) {
            latitude = parsed.lat;
            longitude = parsed.lng;
          }
        }

        const payload = {
          code: normalizedRow['kodeoutlet'] || undefined,
          name: namaOutlet,
          address: normalizedRow['alamatoutlet'] || "",
          phone: normalizedRow['nowhatsappoutlet'] || normalizedRow['whatsapp'] || "",
          latitude: latitude || null,
          longitude: longitude || null,
          mess_adress: normalizedRow['alamatrumahpenjaga'] || "",

          ownerNames: namaPemilikArray,
          ownerWas: waPemilikArray,
          ownerUsernames: ownerUsernameArray,
          ownerEmails: ownerEmailArray,
          ownerPasswords: ownerPasswordArray,
          investorCodes: investorCodesArray,

          // Keeper Info
          keeperDisplayName: normalizedRow['namapenjagaoutlet'] || normalizedRow['namapenjaga'] || "",
          keeperWa: normalizedRow['nowhatsappoutlet'] || normalizedRow['whatsapp'] || "",

          // Keeper Account Info
          keeperUsername: normalizedRow['usernameakunpenjaga'] || "",
          keeperFullName: normalizedRow['namalengkapakunpenjaga'] || normalizedRow['namapenjagaoutlet'] || "",
          keeperEmail: normalizedRow['emailakunpenjaga'] || "",
          keeperPhone: normalizedRow['nowaakunpenjaga'] || normalizedRow['nowhatsappoutlet'] || "",
          keeperPassword: normalizedRow['passwordakunpenjaga'] || "",

          schedule_in: normalizedRow['jammasukhhmm'] || "15:00",
          schedule_out: normalizedRow['jampulanghhmm'] || "01:00",
        };

        try {
          // Cek owner yang sudah ada di database untuk menghindari duplikasi
          // Prioritaskan checking berdasarkan kode investor
          const existingOwnersCheck = await Promise.all(
            investorCodesArray.map(async (investorCode, index) => {
              const username = ownerUsernameArray[index];
              const ownerName = namaPemilikArray[index];
              const ownerEmail = ownerEmailArray[index];
              const ownerWa = waPemilikArray[index];

              if (!investorCode && !username && !ownerEmail && !ownerName && !ownerWa) return null;

              try {
                // Prioritas 1: Cek berdasarkan kode investor
                const params = new URLSearchParams();
                if (investorCode) {
                  params.append('code', investorCode);
                } else {
                  // Fallback: cek berdasarkan data lain jika tidak ada kode
                  if (username) params.append('username', username);
                  if (ownerEmail) params.append('email', ownerEmail);
                  if (ownerName) params.append('ownerName', ownerName);
                  if (ownerWa) params.append('waNumber', ownerWa);
                }

                const checkRes = await fetch(`/api/user/check-existing-crud-outlet-management?${params.toString()}`);
                if (checkRes.ok) {
                  const checkData = await checkRes.json();
                  return {
                    index,
                    investorCode,
                    username,
                    email: ownerEmail,
                    ownerName,
                    waNumber: ownerWa,
                    action: checkData.action,
                    exists: checkData.success,
                    data: checkData.data,
                    existingData: checkData.existingData,
                    message: checkData.message
                  };
                }
              } catch (error) {
                console.warn(`Failed to check existing owner for ${investorCode || username || ownerName}:`, error);
              }
              return null;
            })
          );

          // Filter hasil yang tidak null
          const existingOwnersResults = existingOwnersCheck.filter(result => result !== null);

          // Log untuk tracking
          if (existingOwnersResults.length > 0) {
            existingOwnersResults.forEach(result => {
              const identifier = result.investorCode || result.username || result.ownerName;
            });
          }

          // Check if outlet exists by code
          const existingOutlet = outlets.find(o => o.code === payload.code && payload.code);
          const method = existingOutlet ? "PUT" : "POST";

          if (existingOutlet) {
            (payload as any).id = existingOutlet.id;
          }

          // Tambahkan informasi owner yang sudah ada ke payload
          (payload as any).existingOwners = existingOwnersResults;

          // Process owner data untuk backend (sama seperti handleSubmit)
          const processedOwners = await Promise.all(
            investorCodesArray.map(async (investorCode, index) => {
              const username = ownerUsernameArray[index]?.trim();
              const ownerName = namaPemilikArray[index]?.trim();
              const ownerEmail = ownerEmailArray[index]?.trim();
              const ownerWa = waPemilikArray[index]?.trim();
              const ownerPassword = ownerPasswordArray[index]?.trim();

              if (!investorCode && !username && !ownerName && !ownerWa) {
                return null;
              }

              // Cari existing data dari existingOwnersResults
              const existingOwnerData = existingOwnersResults.find(result => result.index === index);

              // Jika tidak ada existing data atau existingData null, treat sebagai create
              if (!existingOwnerData || !existingOwnerData.exists || !existingOwnerData.existingData) {
                // Owner baru - create
                const action = existingOwnerData?.action || 'create_new';
                return {
                  mode: 'create',
                  action: action,
                  investorCode,
                  ownerData: {
                    username: username || `investor_${Date.now()}_${index}`,
                    name: ownerName || `Owner ${index + 1}`,
                    email: ownerEmail || `investor${index + 1}@example.com`,
                    waNumber: ownerWa || '',
                    password: ownerPassword || 'password123'
                  }
                };
              }

              // Owner sudah ada
              const hasChanges =
                ownerPassword?.trim() !== '' ||
                username !== existingOwnerData.existingData?.user?.username ||
                ownerEmail !== existingOwnerData.existingData?.user?.email ||
                ownerWa !== existingOwnerData.existingData?.user?.phone ||
                ownerName !== existingOwnerData.existingData?.user?.full_name;

              if (hasChanges) {
                return {
                  mode: 'update',
                  investorCode,
                  userData: existingOwnerData.existingData?.user,
                  updatedData: {
                    username: username || existingOwnerData.existingData?.user?.username,
                    email: ownerEmail || existingOwnerData.existingData?.user?.email,
                    phone: ownerWa || existingOwnerData.existingData?.user?.phone,
                    full_name: ownerName || existingOwnerData.existingData?.user?.full_name,
                    password: ownerPassword?.trim() || undefined
                  }
                };
              } else if (existingOwnerData.existingData?.relations?.length === 0) {
                return {
                  mode: 'relate_only',
                  investorCode,
                  userData: existingOwnerData.existingData?.user, // Pastikan userData ada
                  existingRelations: existingOwnerData.existingData?.relations
                };
              } else {
                return null; // Tidak ada perubahan dan sudah ada relasi
              }
            })
          );

          // Tambahkan processedOwners ke payload
          (payload as any).processedOwners = processedOwners.filter(Boolean);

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
            console.error(`Failed to import outlet: ${namaOutlet}`, res.status, errorBody);
          }
        } catch (e: any) {
          console.error(`Error importing outlet ${namaOutlet}:`, e);
          failCount++;
        }
      }

      // Refresh outlets list
      const res = await fetch('/api/outlet?limit=9999');
      const json = await res.json();
      if (json.success) {
        const mapped: OutletData[] = (json.data as any[]).map((o) => {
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
            namaPemilik: ownerNames.length ? ownerNames : [],
            waPemilik: ownerWas.length ? ownerWas : (ownerNames.length ? new Array(ownerNames.length).fill("") : []),
            // Owner user account fields
            ownerUsername: (() => {
              const usernames = o.owner_usernames && o.owner_usernames.trim() ? o.owner_usernames.split(',').map((u: string) => u.trim()).filter(Boolean) : [];
              return usernames;
            })(),
            ownerEmail: (() => {
              const emails = o.owner_emails && o.owner_emails.trim() ? o.owner_emails.split(',').map((e: string) => e.trim()).filter(Boolean) : [];
              return emails;
            })(),
            ownerPassword: ownerNames.length ? new Array(ownerNames.length).fill("") : [],
            ownerPasswordConfirm: ownerNames.length ? new Array(ownerNames.length).fill("") : [],
            investorCodes: (() => {
              const codes = o.investor_codes && o.investor_codes.trim() ? o.investor_codes.split(',').map((c: string) => c.trim()).filter(Boolean) : [];
              return codes.length ? codes : ownerNames.length ? new Array(ownerNames.length).fill("") : [];
            })(),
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
          };
        });
        setOutlets(mapped);
      }

      if (failCount > 0) {
        showFeedback('error', `Import selesai: ${successCount} berhasil, ${failCount} gagal. Cek Console.`);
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

  // Export to Excel function
  const handleExportExcel = () => {
    const filteredOutlets = outlets.filter(outlet =>
      outlet.namaOutlet.toLowerCase().includes(searchQuery.toLowerCase()) ||
      outlet.namaPenjaga.toLowerCase().includes(searchQuery.toLowerCase())
    );

    const dataToExport = filteredOutlets.length > 0 ? filteredOutlets : outlets;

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
          Array.isArray(outlet.waPemilik) ? outlet.waPemilik.length : 0,
          Array.isArray(outlet.ownerUsername) ? outlet.ownerUsername.length : 0,
          Array.isArray(outlet.ownerEmail) ? outlet.ownerEmail.length : 0,
          Array.isArray(outlet.investorCodes) ? outlet.investorCodes.length : 0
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
      "Nama Penjaga Outlet",
      "No. WhatsApp Outlet",
      "Alamat Outlet",
      "Alamat Rumah Penjaga",
      "Link Google Maps",
      "Latitude",
      "Longitude",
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
        `Kode Investor ${i}`,
        `Username Pemilik ${i}`,
        `Nama Pemilik ${i}`,
        `WA Pemilik ${i}`,
        `Email Pemilik ${i}`,
        `Password Pemilik ${i}`
      );
    }

    const headers = [baseHeaders.concat(ownerHeaders)];

    // Format real data
    const dataRows = dataToExport.map((outlet, index) => {
      // Helper to safely get owner info
      const getOwnerName = (i: number) => outlet.namaPemilik[i] || "";
      const getOwnerWa = (i: number) => outlet.waPemilik[i] || "";
      const getOwnerUsername = (i: number) => outlet.ownerUsername[i] || "";
      const getOwnerEmail = (i: number) => outlet.ownerEmail[i] || "";
      const getInvestorCode = (i: number) => {
        // investorCodes is already an array, no need to split
        const codes = outlet.investorCodes ? outlet.investorCodes.filter((code: string) => code !== '') : [];
        return codes[i] || "";
      };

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
        outlet.namaPenjaga,
        outlet.nomorWa,
        outlet.alamatOutlet,
        outlet.alamatRumahPenjaga,
        mapsLink,
        outlet.latitude,
        outlet.longitude,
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
          getInvestorCode(i), // Kode Investor
          getOwnerUsername(i), // Username Pemilik
          getOwnerName(i),     // Nama Pemilik
          getOwnerWa(i),       // WA Pemilik
          getOwnerEmail(i),    // Email Pemilik
          ""                   // Password kosong untuk keamanan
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
    const totalColumns = baseHeaders.length + (maxOwners * 5);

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
      { wch: 20 }, // Nama Penjaga Outlet
      { wch: 18 }, // No. WhatsApp Outlet
      { wch: 30 }, // Alamat Outlet
      { wch: 30 }, // Alamat Rumah Penjaga
      { wch: 25 }, // Link Google Maps
      { wch: 12 }, // Latitude
      { wch: 12 }, // Longitude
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
        { wch: 15 }, // Kode Investor
        { wch: 18 }, // Username Pemilik
        { wch: 20 }, // Nama Pemilik
        { wch: 15 }, // WA Pemilik
        { wch: 25 }, // Email Pemilik
        { wch: 20 }  // Password Pemilik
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
    const filteredOutlets = outlets.filter(outlet =>
      outlet.namaOutlet.toLowerCase().includes(searchQuery.toLowerCase()) ||
      outlet.namaPenjaga.toLowerCase().includes(searchQuery.toLowerCase())
    );

    const dataToExport = filteredOutlets.length > 0 ? filteredOutlets : outlets;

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
        keeperInfo,
        outlet.alamatOutlet,
        owners,
        outlet.keeperIsActive !== false ? "Aktif" : "Nonaktif"
      ];
    });

    // Add table using autoTable
    autoTable(doc, {
      startY: 30,
      head: [['No', 'Kode', 'Nama Outlet', 'Penjaga', 'Alamat', 'Pemilik', 'Status']],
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
        2: { cellWidth: 40 },                   // Nama Outlet
        3: { cellWidth: 40 },                   // Penjaga
        4: { cellWidth: 80 },                   // Alamat (Lebar biar muat banyak)
        5: { cellWidth: 40 },                   // Pemilik
        6: { halign: 'center', cellWidth: 20 }  // Status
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
        const res = await fetch('/api/outlet?limit=9999');
        const json = await res.json();
        if (json.success) {
          const mapped: OutletData[] = (json.data as any[]).map((o) => {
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
              namaPemilik: ownerNames.length ? ownerNames : [],
              waPemilik: ownerWas.length ? ownerWas : (ownerNames.length ? new Array(ownerNames.length).fill("") : []),
              // Owner user account fields
              ownerUsername: (() => {
                const usernames = o.owner_usernames && o.owner_usernames.trim() ? o.owner_usernames.split(',').map((u: string) => u.trim()).filter(Boolean) : [];
                return ownerNames.length
                  ? [...usernames, ...new Array(Math.max(0, ownerNames.length - usernames.length)).fill("")].slice(0, ownerNames.length)
                  : usernames;
              })(),
              ownerEmail: (() => {
                const emails = o.owner_emails && o.owner_emails.trim() ? o.owner_emails.split(',').map((e: string) => e.trim()).filter(Boolean) : [];
                return ownerNames.length
                  ? [...emails, ...new Array(Math.max(0, ownerNames.length - emails.length)).fill("")].slice(0, ownerNames.length)
                  : emails;
              })(),
              ownerPassword: ownerNames.length ? new Array(ownerNames.length).fill("") : [],
              ownerPasswordConfirm: ownerNames.length ? new Array(ownerNames.length).fill("") : [],
              investorCodes: (() => {
                const codes = o.investor_codes && o.investor_codes.trim() ? o.investor_codes.split(',').map((c: string) => c.trim()).filter(Boolean) : [];
                return codes.length ? codes : ownerNames.length ? new Array(ownerNames.length).fill("") : [];
              })(),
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

  // Cleanup interval on unmount
  useEffect(() => {
    return () => {
      if (codeGenerationInterval) {
        clearInterval(codeGenerationInterval);
      }
    };
  }, [codeGenerationInterval]);

  // Auto-generate codes when new owner added in create or update mode
  useEffect(() => {
    if ((mode === 'create' || mode === 'update') && formData.namaPemilik.length > 0) {
      const emptyCodeCount = formData.investorCodes.filter((code, index) => {
        const needsCode = formData.namaPemilik[index] !== '' && (!code || code === '');
        return needsCode;
      }).length;

      if (emptyCodeCount > 0) {
        // Get existing codes from form
        const existingCodes: string[] = formData.investorCodes.filter(code => code && code !== '');

        // Generate codes for empty owners only
        (async () => {
          const result = await generateInvestorCodes(emptyCodeCount, existingCodes);
          if (result) {
            // Update only the empty investor codes
            const updatedCodes = [...formData.investorCodes];
            let codeIndex = 0;

            for (let i = 0; i < formData.namaPemilik.length; i++) {
              if (!formData.investorCodes[i] || formData.investorCodes[i] === '') {
                updatedCodes[i] = result.codes[codeIndex];
                codeIndex++;
              }
            }

            setFormData(prev => ({
              ...prev,
              investorCodes: updatedCodes
            }));

            // Start auto-refresh every 1 minute only for create mode
            if (mode === 'create') {
              const interval = setInterval(startAutoGenerateCodes, 60000);
              setCodeGenerationInterval(interval);
            }
          }
        })();
      }
    }
  }, [formData.investorCodes, mode]); // Track actual investorCodes array changes

  const handleAddPemilik = () => {
    setFormData(prev => {
      const updated = {
        ...prev,
        namaPemilik: [...prev.namaPemilik, ""],
        waPemilik: [...prev.waPemilik, ""],
        ownerUsername: [...prev.ownerUsername, ""],
        ownerEmail: [...prev.ownerEmail, ""],
        ownerPassword: [...prev.ownerPassword, ""],
        ownerPasswordConfirm: [...prev.ownerPasswordConfirm, ""],
        investorCodes: [...prev.investorCodes, ""],
      };
      return updated;
    });

    // Initialize password visibility for new owner
    setShowOwnerPasswords(prev => {
      const updated = [...prev, false];
      return updated;
    });
    setShowOwnerPasswordConfirms(prev => {
      const updated = [...prev, false];
      return updated;
    });

    // Manual trigger with longer delay for both create and update modes
    if (mode === 'create' || mode === 'update') {
      setTimeout(() => {
        // Get fresh state by using a callback
        setFormData(currentData => {
          // Count owners that need codes
          const createOwnerCount = currentData.namaPemilik.filter((name, index) => {
            const needsCode = !currentData.investorCodes[index] || currentData.investorCodes[index] === '';
            return needsCode;
          }).length;

          if (createOwnerCount > 0) {
            // Trigger async code generation and update state separately
            (async () => {
              const result = await generateInvestorCodes(createOwnerCount, currentData.investorCodes);
              if (result) {
                const updatedCodes = [...currentData.investorCodes];
                let codeIndex = 0;

                for (let i = 0; i < currentData.namaPemilik.length; i++) {
                  if (!currentData.investorCodes[i] || currentData.investorCodes[i] === '') {
                    updatedCodes[i] = result.codes[codeIndex];
                    codeIndex++;
                  }
                }

                // Update state with new codes using separate setFormData call
                setFormData({
                  ...currentData,
                  investorCodes: updatedCodes
                });
              }
            })();
          }

          return currentData;
        });
      }, 500);
    }
  };

  // Functions for investor selection
  const fetchInvestors = async () => {
    setIsLoadingInvestors(true);
    try {
      const res = await fetch('/api/investor/list-investor-account');
      const json = await res.json();
      if (json.success) {
        setAvailableInvestors(json.data);
      } else {
        showFeedback('error', 'Gagal memuat daftar investor');
      }
    } catch (error) {
      console.error('Error fetching investors:', error);
      showFeedback('error', 'Terjadi kesalahan saat memuat investor');
    } finally {
      setIsLoadingInvestors(false);
    }
  };

  const handleSelectInvestor = (investor: any) => {
    // Check if already in the list by username or email
    const alreadyExists = formData.ownerUsername.includes(investor.username) ||
      (investor.email && formData.ownerEmail.includes(investor.email));

    if (alreadyExists) {
      showFeedback('error', 'Investor ini sudah ada dalam daftar.');
      return;
    }

    setFormData(prev => {
      // If the first owner is empty, replace it, otherwise add to list
      const isEmptyFirst = prev.namaPemilik.length === 1 && !prev.namaPemilik[0] && !prev.ownerUsername[0];

      let nextData;
      if (isEmptyFirst) {
        nextData = {
          ...prev,
          namaPemilik: [investor.full_name || investor.username || ""],
          waPemilik: [investor.phone || ""],
          ownerUsername: [investor.username || ""],
          ownerEmail: [investor.email || ""],
          ownerPassword: [""],
          ownerPasswordConfirm: [""],
          investorCodes: [""],
        };
      } else {
        nextData = {
          ...prev,
          namaPemilik: [...prev.namaPemilik, investor.full_name || investor.username || ""],
          waPemilik: [...prev.waPemilik, investor.phone || ""],
          ownerUsername: [...prev.ownerUsername, investor.username || ""],
          ownerEmail: [...prev.ownerEmail, investor.email || ""],
          ownerPassword: [...prev.ownerPassword, ""],
          ownerPasswordConfirm: [...prev.ownerPasswordConfirm, ""],
          investorCodes: [...prev.investorCodes, ""],
        };
      }

      // Synchronize visibility arrays with newest count
      const newCount = nextData.namaPemilik.length;
      setShowOwnerPasswords(curr => {
        const next = [...curr];
        while (next.length < newCount) next.push(false);
        return next.slice(0, newCount);
      });
      setShowOwnerPasswordConfirms(curr => {
        const next = [...curr];
        while (next.length < newCount) next.push(false);
        return next.slice(0, newCount);
      });

      return nextData;
    });

    setShowExistingInvestorModal(false);
    showFeedback('success', `Investor ${investor.full_name || investor.username} ditambahkan.`);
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
      ownerUsername: prev.ownerUsername.filter((_, i) => i !== index),
      ownerEmail: prev.ownerEmail.filter((_, i) => i !== index),
      ownerPassword: prev.ownerPassword.filter((_, i) => i !== index),
      ownerPasswordConfirm: prev.ownerPasswordConfirm.filter((_, i) => i !== index),
      investorCodes: prev.investorCodes.filter((_, i) => i !== index),
    }));

    // Remove password visibility for removed owner
    setShowOwnerPasswords(prev => prev.filter((_, i) => i !== index));
    setShowOwnerPasswordConfirms(prev => prev.filter((_, i) => i !== index));

    // Regenerate ONLY Create codes, preserve Update codes
    if (mode === 'create' || mode === 'update') {
      setTimeout(() => {
        setFormData(currentData => {
          // Use databaseInvestorCodes to identify Update codes
          const updateCodes: string[] = [...databaseInvestorCodes];
          const createCodeIndices: number[] = [];

          currentData.investorCodes.forEach((code, idx) => {
            if (code && code !== '') {
              // Check if this code is in databaseInvestorCodes (Update) vs generated (Create)
              if (databaseInvestorCodes.includes(code)) {
                // This is an Update code from database - preserve it
                // Already in updateCodes array
              } else {
                // This is a Create code generated in form - regenerate it
                createCodeIndices.push(idx);
              }
            } else {
              // Empty code = Create code
              createCodeIndices.push(idx);
            }
          });

          // Only regenerate if there are Create codes
          if (createCodeIndices.length > 0) {
            // Generate new sequential codes for Create codes only, based on Update codes
            (async () => {
              const result: { codes: string[]; prefix?: string; generatedNumbers?: number[] } | null =
                await generateInvestorCodes(createCodeIndices.length, updateCodes);
              if (result) {
                // Update only Create codes, preserve Update codes
                const updatedCodes = [...currentData.investorCodes];
                let codeIndex = 0;

                createCodeIndices.forEach(createIndex => {
                  updatedCodes[createIndex] = result.codes[codeIndex];
                  codeIndex++;
                });

                // Update state with new codes
                setFormData({
                  ...currentData,
                  investorCodes: updatedCodes
                });
              }
            })();
          }

          return currentData;
        });
      }, 300);
    }

    // Stop auto-generate if no more owners in create or update mode
    if (mode === 'create' || mode === 'update') {
      const remainingOwners = formData.namaPemilik.filter((_, i) => i !== index).filter(name => name.trim() !== '');
      if (remainingOwners.length === 0) {
        stopAutoGenerateCodes();
      }
    }
  };

  const handlePemilikChange = (index: number, value: string) => {
    setFormData(prev => ({
      ...prev,
      namaPemilik: prev.namaPemilik.map((name, i) => i === index ? value : name)
    }));
  };

  const handlePemilikWaChange = (index: number, value: string) => {
    setFormData(prev => ({
      ...prev,
      waPemilik: prev.waPemilik.map((wa, i) => i === index ? value : wa)
    }));
  };

  const handleOwnerUsernameChange = (index: number, value: string) => {
    setFormData(prev => ({
      ...prev,
      ownerUsername: prev.ownerUsername.map((username, i) => i === index ? value : username)
    }));
  };

  const handleOwnerEmailChange = (index: number, value: string) => {
    setFormData(prev => ({
      ...prev,
      ownerEmail: prev.ownerEmail.map((email, i) => i === index ? value : email)
    }));
  };

  const handleOwnerPasswordChange = (index: number, value: string) => {
    setFormData(prev => ({
      ...prev,
      ownerPassword: prev.ownerPassword.map((password, i) => i === index ? value : password)
    }));
  };

  const handleOwnerPasswordConfirmChange = (index: number, value: string) => {
    setFormData(prev => ({
      ...prev,
      ownerPasswordConfirm: prev.ownerPasswordConfirm.map((password, i) => i === index ? value : password)
    }));
  };

  const toggleOwnerPasswordVisibility = (index: number) => {
    setShowOwnerPasswords(prev =>
      prev.map((visible, i) => i === index ? !visible : visible)
    );
  };

  const toggleOwnerPasswordConfirmVisibility = (index: number) => {
    setShowOwnerPasswordConfirms(prev =>
      prev.map((visible, i) => i === index ? !visible : visible)
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Validate email uniqueness (DB check)
    const keeperEmail = formData.akunPenjagaEmail?.trim();
    if (keeperEmail) {
      const excludeUserId = formData.keeperUserId ? `&excludeUserId=${encodeURIComponent(formData.keeperUserId)}` : '';
      const res = await fetch(`/api/user/check-email-unique?email=${encodeURIComponent(keeperEmail)}${excludeUserId}`);
      const json = await res.json().catch(() => null as any);
      if (json?.success && json?.exists) {
        alert(`Email penjaga sudah digunakan oleh akun lain: ${keeperEmail}`);
        return;
      }
    }

    for (let i = 0; i < formData.ownerEmail.length; i++) {
      const email = formData.ownerEmail[i]?.trim();
      if (!email) continue;
      const username = formData.ownerUsername[i]?.trim();
      const ownerName = formData.namaPemilik[i]?.trim();
      const waNumber = formData.waPemilik[i];

      let excludeUserId = '';
      try {
        const params = new URLSearchParams();
        params.append('email', email);
        const checkRes = await fetch(`/api/user/check-existing-crud-outlet-management?${params.toString()}`);
        const checkJson = await checkRes.json().catch(() => null as any);
        const existingUser = checkJson?.data?.userCheck?.user;
        const exists = Boolean(checkJson?.data?.userCheck?.exists) && Boolean(existingUser?.id);
        const matchesSameUser = exists && (
          (username && existingUser?.username === username) ||
          (ownerName && existingUser?.full_name === ownerName) ||
          (waNumber && existingUser?.phone === waNumber)
        );
        if (matchesSameUser) {
          excludeUserId = existingUser.id;
        }
      } catch {
        // ignore and fallback to strict unique check
      }

      const exclude = excludeUserId ? `&excludeUserId=${encodeURIComponent(excludeUserId)}` : '';
      const res = await fetch(`/api/user/check-email-unique?email=${encodeURIComponent(email)}${exclude}`);
      const json = await res.json().catch(() => null as any);
      if (json?.success && json?.exists) {
        alert(`Email investor ${i + 1} sudah digunakan oleh akun lain: ${email}`);
        return;
      }
    }

    // Validate owner passwords
    for (let i = 0; i < formData.ownerUsername.length; i++) {
      const username = formData.ownerUsername[i]?.trim();
      const password = formData.ownerPassword[i];
      const passwordConfirm = formData.ownerPasswordConfirm[i];

      if (username && password) {
        const complexityError = validateKeeperPassword(password);
        if (complexityError) {
          setPasswordError(`Password owner ${i + 1}: ${complexityError}`);
          return;
        }
        if (password !== passwordConfirm) {
          setPasswordError(`Password owner ${i + 1} dan konfirmasi password tidak sama.`);
          return;
        }
      }
    }

    if (formData.akunPenjagaPassword) {
      const complexityError = validateKeeperPassword(formData.akunPenjagaPassword);
      if (complexityError) {
        setPasswordError(complexityError);
        return;
      }
      const confirm = (formData as any).akunPenjagaPasswordConfirm || "";
      if (formData.akunPenjagaPassword !== confirm) {
        setPasswordError("Password akun penjaga dan konfirmasi password tidak sama.");
        return;
      }
    }
    setPasswordError("");
    setIsSubmitting(true);
    try {
      // Process each owner for Create/Update logic
      const processedOwners = await Promise.all(
        formData.namaPemilik.map(async (ownerName, index) => {
          const username = formData.ownerUsername[index]?.trim();
          const email = formData.ownerEmail[index]?.trim();
          const waNumber = formData.waPemilik[index];

          if (!ownerName.trim()) return null;

          // Check if user already exists (by username/email/name/wa). Avoid calling API if no params.
          const checkParams = new URLSearchParams();
          if (username) checkParams.append('username', username);
          if (email) checkParams.append('email', email);
          if (ownerName) checkParams.append('ownerName', ownerName);
          if (waNumber) checkParams.append('waNumber', waNumber);

          let checkData = { success: false, action: 'create_new', existingData: null } as any;

          if (checkParams.toString()) {
            const checkUrl = `/api/user/check-existing-crud-outlet-management?${checkParams.toString()}`;
            const checkRes = await fetch(checkUrl);
            checkData = await checkRes.json();
          }

          if (checkData?.success && checkData?.action === 'relate_existing' && checkData?.existingData?.user) {
            const existingUser = checkData.existingData.user;

            const hasChanges =
              formData.ownerPassword[index]?.trim() !== '' ||
              username !== existingUser.username ||
              email !== existingUser.email ||
              waNumber !== existingUser.phone ||
              ownerName !== existingUser.full_name;

            const currentOutletId = editingOutlet?.id;
            const hasRelation = checkData.existingData.relations?.some(
              (relation: any) => relation.outlet_id === currentOutletId
            );

            if (hasChanges) {
              return {
                mode: 'update',
                userData: existingUser,
                existingRelations: checkData.existingData.relations,
                updatedData: {
                  name: ownerName,
                  username,
                  email,
                  waNumber,
                  password: formData.ownerPassword[index]
                }
              };
            }

            if (!hasRelation) {
              return {
                mode: 'relate_only',
                userData: existingUser,
                existingRelations: checkData.existingData.relations
              };
            }

            return null;
          }

          return {
            mode: 'create',
            action: checkData?.success ? checkData.action : 'create_new',
            existingData: checkData?.success ? checkData.existingData : null,
            ownerData: {
              name: ownerName,
              username,
              email,
              waNumber,
              password: formData.ownerPassword[index]
            }
          };
        })
      );

      // Prepare payload with processed owner data
      const payload = {
        id: editingOutlet?.id,
        code: formData.code?.trim() || undefined,
        name: formData.namaOutlet,
        address: formData.alamatOutlet,
        phone: formData.nomorWa,
        latitude: formData.latitude ? formData.latitude : null,
        longitude: formData.longitude ? formData.longitude : null,
        mess_adress: formData.alamatRumahPenjaga,
        technician_pic_id: undefined,
        processedOwners: processedOwners.filter(Boolean),
        keeperDisplayName: formData.namaPenjaga,
        keeperWa: formData.nomorWa,
        keeperUsername: formData.akunPenjagaUsername,
        keeperFullName: formData.akunPenjagaFullName || formData.namaPenjaga,
        keeperEmail: formData.akunPenjagaEmail,
        keeperPhone: formData.akunPenjagaPhone || formData.nomorWa,
        keeperPassword: formData.akunPenjagaPassword,
        schedule_in: formData.scheduleIn || null,
        schedule_out: formData.scheduleOut || null,
      };

      // Send to appropriate endpoint
      const method = editingOutlet ? 'PUT' : 'POST';
      const res = await fetch('/api/outlet', {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.error || 'Gagal menyimpan outlet');

      // Success feedback based on processed owners
      const createCount = processedOwners?.filter((o): o is NonNullable<typeof o> => o !== null && o.mode === 'create').length || 0;
      const updateCount = processedOwners?.filter((o): o is NonNullable<typeof o> => o !== null && o.mode === 'update').length || 0;

      let successMessage = editingOutlet ? 'Outlet berhasil diperbarui!' : 'Outlet berhasil ditambahkan!';
      if (createCount > 0 || updateCount > 0) {
        const messages = [];
        if (createCount > 0) messages.push(`${createCount} investor baru dibuat`);
        if (updateCount > 0) messages.push(`${updateCount} investor dihubungkan`);
        successMessage += ` (${messages.join(', ')})`;
      }

      // Refresh data
      const resList = await fetch('/api/outlet?limit=9999');
      const jsonList = await resList.json();
      if (jsonList.success) {
        const mapped: OutletData[] = (jsonList.data as any[]).map((o) => {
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
            namaPemilik: ownerNames.length ? ownerNames : [],
            waPemilik: ownerWas.length ? ownerWas : (ownerNames.length ? new Array(ownerNames.length).fill("") : []),
            // Owner user account fields
            ownerUsername: (() => {
              const usernames = o.owner_usernames && o.owner_usernames.trim() ? o.owner_usernames.split(',').map((u: string) => u.trim()).filter(Boolean) : [];
              return usernames;
            })(),
            ownerEmail: (() => {
              const emails = o.owner_emails && o.owner_emails.trim() ? o.owner_emails.split(',').map((e: string) => e.trim()).filter(Boolean) : [];
              return emails;
            })(),
            ownerPassword: ownerNames.length ? new Array(ownerNames.length).fill("") : [],
            ownerPasswordConfirm: ownerNames.length ? new Array(ownerNames.length).fill("") : [],
            investorCodes: (() => {
              const codes = o.investor_codes && o.investor_codes.trim() ? o.investor_codes.split(',').map((c: string) => c.trim()).filter(Boolean) : [];
              return codes.length ? codes : ownerNames.length ? new Array(ownerNames.length).fill("") : [];
            })(),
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
          };
        });
        setOutlets(mapped);

        // Show detailed success message after successful data refresh
        showFeedback('success', successMessage);

        setHideNoFirstTransaction(false);

        // Close modal and reset form after successful save/update
        stopAutoGenerateCodes();
        // Use confirmCloseModal directly to avoid unsaved changes check
        setShowUnsavedModal(false);
        setIsModalOpen(false);
        setEditingOutlet(null);
        resetForm();
      }
    } catch (err) {
      console.error(err);
      alert(err instanceof Error ? err.message : 'Terjadi kesalahan');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEdit = (outlet: OutletData) => {
    setEditingOutlet(outlet);
    setMode('update');
    setIsModalOpen(true);

    // Initialize password visibility arrays based on number of owners
    const ownerCount = outlet.namaPemilik?.length || 0;
    setShowOwnerPasswords(new Array(ownerCount).fill(false));
    setShowOwnerPasswordConfirms(new Array(ownerCount).fill(false));

    // Parse investor codes from API response
    const investorCodesArray = outlet.investorCodes || [];

    // Store database codes for tracking Update vs Create codes
    setDatabaseInvestorCodes([...investorCodesArray]);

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
      namaPemilik: outlet.namaPemilik,
      waPemilik: outlet.waPemilik,
      // Owner user account fields
      ownerUsername: outlet.ownerUsername,
      ownerEmail: outlet.ownerEmail,
      ownerPassword: outlet.ownerPassword,
      ownerPasswordConfirm: outlet.ownerPasswordConfirm,
      investorCodes: investorCodesArray,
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

  // Function to generate investor codes (manual trigger only)
  const generateInvestorCodes = async (
    count: number = 1,
    existingCodes: string[] = []
  ): Promise<{ codes: string[]; prefix?: string; generatedNumbers?: number[] } | null> => {
    try {
      setIsGeneratingCode(true);
      void count;
      void existingCodes;
      return null;
    } catch (error) {
      console.error('Error generating investor codes:', error);
      return null;
    } finally {
      setIsGeneratingCode(false);
    }
  };

  // Function to start auto-generating codes
  const startAutoGenerateCodes = async () => {
    if (mode !== 'create') return;

    // Count owners that need codes (empty codes)
    const createOwnerCount = formData.namaPemilik.filter((name, index) => {
      const needsCode = name.trim() !== '' && (!formData.investorCodes[index] || formData.investorCodes[index] === '');
      return needsCode;
    }).length;

    if (createOwnerCount === 0) return;

    // Get existing codes from form
    const existingCodes: string[] = formData.investorCodes.filter(code => code && code !== '');
    const result = await generateInvestorCodes(createOwnerCount, existingCodes);

    if (result) {
      // Update only the empty investor codes
      const updatedCodes = [...formData.investorCodes];
      let codeIndex = 0;

      for (let i = 0; i < formData.namaPemilik.length; i++) {
        if (!formData.investorCodes[i] || formData.investorCodes[i] === '') {
          updatedCodes[i] = result.codes[codeIndex];
          codeIndex++;
        }
      }

      setFormData(prev => ({
        ...prev,
        investorCodes: updatedCodes
      }));
    }
  };

  // Function to stop auto-generating codes
  const stopAutoGenerateCodes = () => {
    if (codeGenerationInterval) {
      clearInterval(codeGenerationInterval);
      setCodeGenerationInterval(null);
    }
  };

  // Function to manually trigger code generation and start auto-refresh
  const triggerCodeGeneration = async () => {
    // Allow code generation for both create and update modes
    if (mode !== 'create' && mode !== 'update') return;

    // Count how many owner inputs need codes (empty codes)
    const createOwnerCount = formData.namaPemilik.filter((name, index) => {
      const needsCode = (!formData.investorCodes[index] || formData.investorCodes[index] === '');
      return needsCode;
    }).length;

    if (createOwnerCount === 0) return;

    // Get existing codes from form (non-empty ones)
    const existingCodes: string[] = formData.investorCodes.filter(code => code && code !== '');

    // Generate codes for empty owner inputs
    const result = await generateInvestorCodes(createOwnerCount, existingCodes);

    if (result) {
      // Update only the empty investor codes
      const updatedCodes = [...formData.investorCodes];
      let codeIndex = 0;

      for (let i = 0; i < formData.namaPemilik.length; i++) {
        if (!formData.investorCodes[i] || formData.investorCodes[i] === '') {
          updatedCodes[i] = result.codes[codeIndex];
          codeIndex++;
        }
      }

      setFormData(prev => ({
        ...prev,
        investorCodes: updatedCodes
      }));

      // Start auto-refresh every 1 minute only for create mode
      if (mode === 'create') {
        const interval = setInterval(startAutoGenerateCodes, 60000);
        setCodeGenerationInterval(interval);
      }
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
      namaPemilik: [""],
      waPemilik: [""],
      // Owner user account fields
      ownerUsername: [""],
      ownerEmail: [""],
      ownerPassword: [""],
      ownerPasswordConfirm: [""],
      investorCodes: [""],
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
    // Reset owner password visibility states - initialize with false for the default first owner
    setShowOwnerPasswords([false]);
    setShowOwnerPasswordConfirms([false]);
    // Reset database investor codes tracking
    setDatabaseInvestorCodes([]);
    // Stop auto-generating codes
    stopAutoGenerateCodes();
    setMode('create');
  };

  const openAddModal = () => {
    resetForm();
    setEditingOutlet(null);
    setIsModalOpen(true);
  };

  const handleSetDefaultKeeperPassword = () => {
    setFormData(prev => ({
      ...prev,
      akunPenjagaPassword: "P@ssword!1",
      akunPenjagaPasswordConfirm: "P@ssword!1",
    } as any));
    setPasswordError("");
  };

  const handleSetDefaultOwnerPassword = (ownerIndex: number) => {
    setFormData(prev => {
      const next = { ...prev };
      next.ownerPassword = next.ownerPassword.map((pwd, i) =>
        i === ownerIndex ? "P@ssword!1" : pwd
      );
      next.ownerPasswordConfirm = next.ownerPasswordConfirm.map((pwd, i) =>
        i === ownerIndex ? "P@ssword!1" : pwd
      );
      return next;
    });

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
      namaPemilik: [""],
      waPemilik: [""],
      // Owner user account fields
      ownerUsername: [""],
      ownerEmail: [""],
      ownerPassword: [""],
      ownerPasswordConfirm: [""],
      investorCodes: [""],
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
      namaPemilik: data.namaPemilik.map((s) => s.trim()),
      waPemilik: data.waPemilik.map((s) => s.trim()),
      ownerUsername: data.ownerUsername.map((s) => s.trim()),
      ownerEmail: data.ownerEmail.map((s) => s.trim()),
      ownerPassword: data.ownerPassword.map((s) => s.trim()),
      ownerPasswordConfirm: data.ownerPasswordConfirm.map((s) => s.trim()),
      investorCodes: data.investorCodes.map((s) => s.trim()),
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

  // Handler umum untuk menutup modal dengan konfirmasi jika ada perubahan
  const handleCloseModal = () => {
    if (hasUnsavedChanges()) {
      setShowUnsavedModal(true);
      return;
    }

    setIsModalOpen(false);
    setEditingOutlet(null);
    stopAutoGenerateCodes();
    resetForm();
  };

  // Confirm close modal without saving
  const confirmCloseModal = () => {
    setShowUnsavedModal(false);
    setIsModalOpen(false);
    setEditingOutlet(null);
    resetForm();
  };

  const filteredOutlets = outlets
    .filter((outlet) =>
      outlet.namaOutlet.toLowerCase().includes(searchQuery.toLowerCase()) ||
      outlet.namaPenjaga.toLowerCase().includes(searchQuery.toLowerCase())
    )
    .filter((outlet) => {
      if (!hideNoFirstTransaction) return true;
      return !!outlet.firstTransactionAt;
    });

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

  // Pagination calculations
  const totalPages = Math.ceil(sortedOutlets.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const paginatedOutlets = sortedOutlets.slice(startIndex, endIndex);

  // Reset to page 1 when search changes
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, hideNoFirstTransaction]);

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
        <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
          <button
            onClick={() => setIsLimitModalOpen(true)}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg transition-colors bg-purple-600 text-white hover:bg-purple-700"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
            <span>Total: {outlets.length} Outlet</span>
          </button>
          <button
            onClick={() => {
              openAddModal();
              setTimeout(() => triggerCodeGeneration(), 100);
            }}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg transition-colors bg-[#1283e3] text-white hover:bg-[#0f6bb8]"
          >
            <PlusIcon className="w-4 h-4" />
            <span>Tambah Outlet</span>
          </button>

          {/* New Buttons */}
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

      {/* Search */}
      <div className="bg-white rounded-lg border border-[#e6eef7] p-4">
        <div className="flex flex-col sm:flex-row gap-3 sm:items-center">
          <div className="relative flex-1">
            <SearchIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-[#7a8190]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari outlet atau nama penjaga..."
              className="w-full pl-10 pr-3 py-2 border border-[#e6eef7] rounded-lg focus:ring-2 focus:ring-[#1283e3] focus:border-transparent"
            />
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

      {/* Outlets List */}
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
                  <td colSpan={12} className="px-6 py-6 text-center text-[#7a8190]">Memuat data...</td>
                </tr>
              ) : filteredOutlets.length === 0 ? (
                <tr>
                  <td colSpan={12} className="px-6 py-6 text-center text-[#7a8190]">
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
                      onChange={(e) => setFormData(prev => ({ ...prev, namaPenjaga: e.target.value }))}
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
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2 mt-2">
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
                      Akun Investor / Pemilik Outlet * (Bisa lebih dari 1)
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

                              {/* User Account Fields */}
                              <div className="border-t border-[#e6eef7] pt-3">
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                                  <div>
                                    <label className="block text-sm font-semibold text-gray-600 mb-1">Username</label>
                                    <input
                                      type="text"
                                      value={formData.ownerUsername[index] || ""}
                                      onChange={(e) => handleOwnerUsernameChange(index, e.target.value)}
                                      placeholder={`Username owner ${index + 1}`}
                                      className="w-full px-3 py-2 border border-[#e6eef7] rounded-lg focus:ring-2 focus:ring-[#1283e3] focus:border-transparent"
                                    />
                                  </div>
                                  <div>
                                    <label className="block text-sm font-semibold text-gray-600 mb-1">Email</label>
                                    <input
                                      type="email"
                                      value={formData.ownerEmail[index] || ""}
                                      onChange={(e) => handleOwnerEmailChange(index, e.target.value)}
                                      placeholder={`Email owner ${index + 1}`}
                                      className="w-full px-3 py-2 border border-[#e6eef7] rounded-lg focus:ring-2 focus:ring-[#1283e3] focus:border-transparent"
                                    />
                                  </div>
                                  <div>
                                    <div className="relative">
                                      <label className="block text-sm font-semibold text-gray-600 mb-1">Password</label>
                                      <input
                                        type={showOwnerPasswords[index] ? "text" : "password"}
                                        value={formData.ownerPassword[index] || ""}
                                        onChange={(e) => handleOwnerPasswordChange(index, e.target.value)}
                                        placeholder={`Password owner ${index + 1}`}
                                        className="w-full px-3 py-2 pr-10 border border-[#e6eef7] rounded-lg focus:ring-2 focus:ring-[#1283e3] focus:border-transparent"
                                      />
                                      <button
                                        type="button"
                                        onClick={() => {
                                          const newState = !showOwnerPasswords[index];
                                          setShowOwnerPasswords(prev =>
                                            prev.map((visible, i) => i === index ? newState : visible)
                                          );
                                          // Sinkronkan dengan konfirmasi password menggunakan state yang sama
                                          setShowOwnerPasswordConfirms(prev => {
                                            const next = [...prev];
                                            next[index] = newState;
                                            return next;
                                          });
                                        }}
                                        className="absolute right-2 top-7 text-gray-500 hover:text-gray-700 hover:bg-gray-100 p-1 z-30 bg-white rounded border border-gray-200 transition-colors cursor-pointer"
                                      >
                                        {showOwnerPasswords[index] ? (
                                          <EyeOff className="w-5 h-5" />
                                        ) : (
                                          <Eye className="w-5 h-5" />
                                        )}
                                      </button>
                                    </div>
                                    <div className="md:col-span-2">
                                      <p className="mt-1 text-xs text-[#7a8190]">
                                        Minimal 8 karakter, mengandung huruf kapital, angka, dan simbol.
                                      </p>
                                      <button
                                        type="button"
                                        onClick={() => handleSetDefaultOwnerPassword(index)}
                                        className="mt-1 text-[11px] font-bold text-[#1283e3] hover:text-[#0f6bb8] underline uppercase tracking-tight relative z-10"
                                      >
                                        Gunakan Password Default
                                      </button>
                                    </div>
                                  </div>
                                  <div className="relative">
                                    <label className="block text-sm font-semibold text-gray-600 mb-1">Konfirmasi Password</label>
                                    <input
                                      type={showOwnerPasswordConfirms[index] ? "text" : "password"}
                                      value={formData.ownerPasswordConfirm[index] || ""}
                                      onChange={(e) => handleOwnerPasswordConfirmChange(index, e.target.value)}
                                      placeholder={`Konfirmasi password owner ${index + 1}`}
                                      className="w-full px-3 py-2 pr-10 border border-[#e6eef7] rounded-lg focus:ring-2 focus:ring-[#1283e3] focus:border-transparent"
                                    />
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setShowOwnerPasswordConfirms(prev => {
                                          const next = [...prev];
                                          next[index] = !next[index];
                                          return next;
                                        });
                                      }}
                                      className="absolute right-2 top-7 text-gray-500 hover:text-gray-700 hover:bg-gray-100 p-1 z-30 bg-white rounded border border-gray-200 transition-colors cursor-pointer"
                                    >
                                      {showOwnerPasswordConfirms[index] ? (
                                        <EyeOff className="w-5 h-5" />
                                      ) : (
                                        <Eye className="w-5 h-5" />
                                      )}
                                    </button>
                                  </div>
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
                        onClick={() => setShowAddOwnerOptionsModal(true)}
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
                          className="w-full px-3 py-2 border border-[#e6eef7] rounded-lg focus:ring-2 focus:ring-[#1283e3] focus:border-transparent"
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
                          required={!editingOutlet}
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
                  Lihat Limit Jumlah Outlet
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
                        <th className="border border-[#e6eef7] px-4 py-3 text-left text-sm font-medium text-[#1d2430]">NAMA ROLE</th>
                        <th className="border border-[#e6eef7] px-4 py-3 text-left text-sm font-medium text-[#1d2430]">KUOTA (LIMIT)</th>
                        <th className="border border-[#e6eef7] px-4 py-3 text-left text-sm font-medium text-[#1d2430]">TOTAL TERDAFTAR</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr className="hover:bg-[#f8fafc]">
                        <td className="border border-[#e6eef7] px-4 py-3 text-sm text-[#1d2430]">1</td>
                        <td className="border border-[#e6eef7] px-4 py-3 text-sm text-[#1d2430]">Outlet</td>
                        <td className="border border-[#e6eef7] px-4 py-3 text-sm text-[#1d2430]">200</td>
                        <td className="border border-[#e6eef7] px-4 py-3 text-sm font-semibold text-[#1d2430]">{outlets.length}</td>
                      </tr>
                      <tr className="bg-[#f8fafc] font-semibold">
                        <td colSpan={3} className="border border-[#e6eef7] px-4 py-3 text-sm text-[#1d2430] text-right">
                          JUMLAH TOTAL OUTLET TERDAFTAR:
                        </td>
                        <td className="border border-[#e6eef7] px-4 py-3 text-sm text-[#1283e3] font-bold">
                          {outlets.length}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                <p className="mt-4 text-xs text-[#7a8190] italic">
                  * Masukkan angka 0 jika ingin kuota tidak terbatas (unlimited).
                </p>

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

      {/* Modal Pilih Jenis Tambah Pemilik */}
      {showAddOwnerOptionsModal && (
        <>
          <div className="fixed inset-0 z-[70] bg-black/30" onClick={() => setShowAddOwnerOptionsModal(false)} />
          <div className="fixed z-[71] inset-x-0 top-1/2 -translate-y-1/2 mx-auto max-w-md w-[90%]">
            <div className="bg-white rounded-2xl shadow-xl border border-[#e6eef7] overflow-hidden">
              <div className="px-6 py-4 border-b border-[#e6eef7] flex items-center justify-between">
                <h3 className="text-lg font-semibold text-[#1d2430]">
                  Tambah Pemilik
                </h3>
                <button
                  onClick={() => setShowAddOwnerOptionsModal(false)}
                  className="text-[#7a8190] hover:text-[#1d2430]"
                >
                  <XIcon className="w-5 h-5" />
                </button>
              </div>

              <div className="p-6">
                <p className="text-[#1d2430] mb-6">
                  Pilih cara untuk menambahkan pemilik outlet:
                </p>

                <div className="grid grid-cols-1 gap-4">
                  <button
                    onClick={() => {
                      setShowAddOwnerOptionsModal(false);
                      setShowExistingInvestorModal(true);
                      fetchInvestors();
                    }}
                    className="flex flex-col items-start p-4 border-2 border-[#e6eef7] rounded-xl hover:border-[#1283e3] hover:bg-[#f8fafc] transition-all group"
                  >
                    <div className="flex items-center gap-3 mb-1">
                      <div className="w-8 h-8 rounded-full bg-blue-50 flex items-center justify-center text-[#1283e3] group-hover:bg-[#1283e3] group-hover:text-white transition-colors">
                        <UserIcon className="w-4 h-4" />
                      </div>
                      <span className="font-semibold text-[#1d2430]">Pilih Investor yang sudah ada</span>
                    </div>
                    <p className="text-xs text-[#7a8190] text-left">Pilih dari daftar akun investor yang telah terdaftar di sistem.</p>
                  </button>

                  <button
                    onClick={() => {
                      setShowAddOwnerOptionsModal(false);
                      handleAddPemilik();
                    }}
                    className="flex flex-col items-start p-4 border-2 border-[#e6eef7] rounded-xl hover:border-[#1283e3] hover:bg-[#f8fafc] transition-all group"
                  >
                    <div className="flex items-center gap-3 mb-1">
                      <div className="w-8 h-8 rounded-full bg-green-50 flex items-center justify-center text-green-600 group-hover:bg-green-600 group-hover:text-white transition-colors">
                        <PlusIcon className="w-4 h-4" />
                      </div>
                      <span className="font-semibold text-[#1d2430]">Tambah akun investor baru</span>
                    </div>
                    <p className="text-xs text-[#7a8190] text-left">Buat akun investor baru dan hubungkan ke outlet ini.</p>
                  </button>
                </div>

                <div className="mt-6">
                  <button
                    onClick={() => setShowAddOwnerOptionsModal(false)}
                    className="w-full px-6 py-2.5 text-[#7a8190] border-2 border-[#e6eef7] rounded-lg hover:bg-[#f8fafc] transition-colors font-medium"
                  >
                    Batal
                  </button>
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Modal Daftar Investor Existing */}
      {showExistingInvestorModal && (
        <>
          <div className="fixed inset-0 z-[70] bg-black/30" onClick={() => setShowExistingInvestorModal(false)} />
          <div className="fixed z-[71] inset-x-0 top-1/2 -translate-y-1/2 mx-auto max-w-2xl w-[95%]">
            <div className="bg-white rounded-2xl shadow-xl border border-[#e6eef7] overflow-hidden flex flex-col max-h-[85vh]">
              <div className="px-6 py-4 border-b border-[#e6eef7] flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-semibold text-[#1d2430]">
                    Pilih Investor
                  </h3>
                  <p className="text-xs text-[#7a8190]">Daftar akun dengan role Investor</p>
                </div>
                <button
                  onClick={() => setShowExistingInvestorModal(false)}
                  className="text-[#7a8190] hover:text-[#1d2430]"
                >
                  <XIcon className="w-5 h-5" />
                </button>
              </div>

              <div className="p-4 border-b border-[#e6eef7] bg-[#f8fafc]">
                <div className="relative">
                  <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#7a8190]" />
                  <input
                    type="text"
                    placeholder="Cari nama, email, atau username..."
                    className="w-full pl-10 pr-4 py-2 bg-white border border-[#e6eef7] rounded-lg focus:ring-2 focus:ring-[#1283e3] focus:border-transparent text-sm"
                    value={investorSearchQuery}
                    onChange={(e) => setInvestorSearchQuery(e.target.value)}
                  />
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-4">
                {isLoadingInvestors ? (
                  <div className="flex flex-col items-center justify-center py-12">
                    <div className="w-10 h-10 border-4 border-[#e6eef7] border-t-[#1283e3] rounded-full animate-spin mb-4" />
                    <p className="text-[#7a8190] text-sm font-medium">Memuat data investor...</p>
                  </div>
                ) : availableInvestors.length === 0 ? (
                  <div className="text-center py-12">
                    <div className="w-16 h-16 bg-gray-50 rounded-full flex items-center justify-center mx-auto mb-4">
                      <UserIcon className="w-8 h-8 text-gray-300" />
                    </div>
                    <p className="text-[#7a8190] font-medium">Tidak ada investor yang ditemukan.</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-2">
                    {availableInvestors
                      .filter(inv =>
                        (inv.full_name || "").toLowerCase().includes(investorSearchQuery.toLowerCase()) ||
                        (inv.username || "").toLowerCase().includes(investorSearchQuery.toLowerCase()) ||
                        (inv.email || "").toLowerCase().includes(investorSearchQuery.toLowerCase())
                      )
                      .map((investor) => (
                        <button
                          key={investor.user_id}
                          onClick={() => handleSelectInvestor(investor)}
                          className="flex items-center justify-between p-4 rounded-xl border border-[#e6eef7] hover:border-[#1283e3] hover:bg-blue-50/30 transition-all text-left group"
                        >
                          <div className="flex items-center gap-4">
                            <div className="w-10 h-10 rounded-full bg-[#e6eef7] flex items-center justify-center text-[#1283e3] font-bold group-hover:bg-[#1283e3] group-hover:text-white transition-colors">
                              {(investor.full_name || investor.username || "I").charAt(0).toUpperCase()}
                            </div>
                            <div>
                              <h4 className="font-semibold text-[#1d2430]">
                                {investor.full_name || investor.username}
                              </h4>
                              <div className="flex items-center gap-3 mt-0.5">
                                <span className="text-xs text-[#7a8190] flex items-center gap-1">
                                  <UserIcon className="w-3 h-3" /> {investor.username}
                                </span>
                                {investor.email && (
                                  <span className="text-xs text-[#7a8190] flex items-center gap-1">
                                    <div className="w-1 h-1 rounded-full bg-gray-300" /> {investor.email}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                          <PlusIcon className="w-5 h-5 text-[#1283e3] opacity-0 group-hover:opacity-100 transition-opacity" />
                        </button>
                      ))}
                  </div>
                )}
              </div>

              <div className="p-4 border-t border-[#e6eef7] bg-gray-50 flex justify-end">
                <button
                  onClick={() => setShowExistingInvestorModal(false)}
                  className="px-6 py-2 text-sm font-semibold text-[#7a8190] hover:text-[#1d2430]"
                >
                  Tutup
                </button>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

