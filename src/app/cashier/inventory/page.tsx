"use client";

import React, {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "../../contexts/AuthContext";
import { useCashierState } from "../StateContext";
import SaveOpnameProgressModal from "../components/Inventory/SaveOpnameProgressModal";
import SaveDraftOpnameModal from "../components/Inventory/SaveDraftOpnameModal";
// ===== INTERFACES DAN TYPES =====
type InventoryType = "bahan_baku_harian" | "bahan_baku_mingguan" | "peralatan" | "besar_rutin" | "besar_khusus";

interface InventoryRow {
  no: number;
  name: string;
  stn: string;
  qty: string;
  rusak: string;
  keterangan: string;
  itemId?: string;
  unitId?: string;
  complaintItemId?: string; // Add complaintItemId property
  minRusakFromComplaint?: number;
  complaintItemIds?: string[];
}

interface InventoryState {
  fromDate: string;
  toDate: string;
  year: string;
  rows: InventoryRow[];
  activeTab: "laporan";
  notificationTab: "hasil" | "draft";
  warningIndicator: boolean;
  // Track which row's dropdown is currently open; only one at a time per tipe
  openDropdownIndex?: number | null;
  openDropdownField?: "name" | "stn" | null;
  catatan?: string;
  // Keterangan Stock Opname untuk Besar Khusus
  keteranganStockOpname?: string; 
}


// ===== HELPER FUNCTIONS =====
const createInitialInventoryState = (): InventoryState => ({
  fromDate: "",
  toDate: "",
  year: "",
  rows: [],
  activeTab: "laporan",
  notificationTab: "hasil",
  warningIndicator: false,
  openDropdownIndex: null,
  openDropdownField: null,
  catatan: "",
  keteranganStockOpname: "",
});

const getStorageKey = (type: InventoryType, dataType: string): string => {
  return `${dataType}${type.charAt(0).toUpperCase() + type.slice(1)}`;
};

const saveToStorage = (
  type: InventoryType,
  dataType: string,
  data: any
): void => {
  try {
    const key = getStorageKey(type, dataType);
    localStorage.setItem(key, JSON.stringify(data));
  } catch (error) {
    console.error(`Error saving ${dataType} for ${type}:`, error);
  }
};

const loadFromStorage = (
  type: InventoryType,
  dataType: string,
  defaultValue: any = []
): any => {
  try {
    const key = getStorageKey(type, dataType);
    const saved = localStorage.getItem(key);
    return saved ? JSON.parse(saved) : defaultValue;
  } catch (error) {
    console.error(`Error loading ${dataType} for ${type}:`, error);
    return defaultValue;
  }
};


function InventoryPageContent() {
  // State dari Context
  const { sidebarOpen } = useCashierState();

  // ===== GLOBAL STATE =====
  const [isLoading, setIsLoading] = useState(true);
  const [outletId, setOutletId] = useState<string | null>(null);
  // outlet_id now comes from logged-in user via server; do not use static ID

  // ===== SEPARATED INVENTORY STATES =====
  const [inventoryBahan, setInventoryBahan] = useState<InventoryState>(
    createInitialInventoryState()
  );
  const [inventoryAlat, setInventoryAlat] = useState<InventoryState>(
    createInitialInventoryState()
  );
  const [inventoryBesarRutin, setInventoryBesarRutin] =
    useState<InventoryState>(createInitialInventoryState());
  const [inventoryBesarKhusus, setInventoryBesarKhusus] =
    useState<InventoryState>(createInitialInventoryState());

  // Data API untuk Bahan Baku dan Peralatan
  const [apiBahan, setApiBahan] = useState<
    Array<{ id: number; nama: string; stn: string; unit_id?: string }>
  >([]);
  const [apiAlat, setApiAlat] = useState<any[]>([]);
  const [apiComplaints, setApiComplaints] = useState<any[]>([]);

  // Data kategori khusus Stock Opname (untuk keterangan besar khusus)
  const [specialCategories, setSpecialCategories] = useState<
    Array<{ id: string | number; name: string; code: string | null }>
  >([]);
  const [specialCategoriesLoading, setSpecialCategoriesLoading] =
    useState<boolean>(true);
  const [hasUsedFirstStockOpname, setHasUsedFirstStockOpname] =
    useState<boolean>(false);
  // Trigger untuk memaksa refetch status pemakaian first_stock_opname
  const [reloadFirstStockUsageKey, setReloadFirstStockUsageKey] =
    useState<number>(0);
  const [showErrorSoPinModal, setShowErrorSoPinModal] = useState(false);
  const [pendingSpecialCategoryName, setPendingSpecialCategoryName] =
    useState<string | null>(null);
  const [pinValue, setPinValue] = useState("");
  const [pinError, setPinError] = useState<string | null>(null);

  // Next.js routing: section saat ini di URL (?section=...)
  const searchParamsForItems = useSearchParams();
  const sectionFromRoute = searchParamsForItems?.get("section") || "";

   // Guard agar fetch kategori khusus tidak dobel di StrictMode
   const specialCategoriesFetchedRef = useRef(false);

  // Helper untuk mendapatkan backup terbaru dari localStorage
  const getLatestBackup = (keyPrefix: string) => {
    try {
      if (typeof window === "undefined") return null;
      const keys = Object.keys(localStorage).filter((k) =>
        k.startsWith(keyPrefix)
      );
      if (keys.length === 0) return null;
      // Sort by date descending dan ambil yang terbaru
      const sortedKeys = keys.sort().reverse();
      const latestKey = sortedKeys[0];
      const data = localStorage.getItem(latestKey);
      return data ? JSON.parse(data) : null;
    } catch {
      return null;
    }
  };

  // Muat data dari API dan sinkronkan jumlah baris tabel berdasarkan data API
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const today = new Date().toISOString().split("T")[0]; // YYYY-MM-DD
        const backupKeyBahan = `apiBahanBackup_${today}`;
        const backupKeyAlat = `apiAlatBackup_${today}`;

        let bahan_baku_harian: Array<{
          id: number;
          nama: string;
          stn: string;
          unit_id?: string;
        }> = [];
        let alat: Array<{
          id: number;
          nama: string;
          stn: string;
          unit_id?: string;
        }> = [];
        let apiSuccessBahan = false;
        let apiSuccessAlat = false;

        try {
          const shouldFetchBahan =
            sectionFromRoute === "laporan.bahan_baku_harian" ||
            sectionFromRoute === "laporan.besar-rutin" ||
            sectionFromRoute === "laporan.besar-khusus";
          const shouldFetchAlat =
            sectionFromRoute === "laporan.alat" ||
            sectionFromRoute === "laporan.besar-rutin" ||
            sectionFromRoute === "laporan.besar-khusus";

          const requests: Promise<Response | null>[] = [];
          if (shouldFetchBahan) {
            requests.push(fetch("/api/list-item-so?so_category=bahan_baku_harian_baku"));
          } else {
            requests.push(Promise.resolve(null));
          }
          if (shouldFetchAlat) {
            requests.push(fetch("/api/list-item-so?so_category=peralatan"));
          } else {
            requests.push(Promise.resolve(null));
          }

          const [resBahan, resAlat] = await Promise.all(requests);

          if (resBahan && resBahan.ok) {
            const jsonBahan = await resBahan.json();
            bahan_baku_harian = Array.isArray(jsonBahan?.data)
              ? jsonBahan.data.map(
                  (it: {
                    id: number;
                    name: string;
                    unit_name: string | null;
                    unit_id?: string | null;
                  }) => ({
                    id: it.id,
                    nama: it.name,
                    stn: it.unit_name || "",
                    unit_id: it.unit_id ? String(it.unit_id) : undefined,
                  })
                )
              : [];
            apiSuccessBahan = true;
          }

          if (resAlat && resAlat.ok) {
            const jsonAlat = await resAlat.json();
            alat = Array.isArray(jsonAlat?.data)
              ? jsonAlat.data.map(
                  (it: {
                    id: number;
                    name: string;
                    unit_name: string | null;
                    unit_id?: string | null;
                  }) => ({
                    id: it.id,
                    nama: it.name,
                    stn: it.unit_name || "",
                    unit_id: it.unit_id ? String(it.unit_id) : undefined,
                  })
                )
              : [];
            apiSuccessAlat = true;
          }

          // Simpan backup hari ini jika API berhasil
          if (typeof window !== "undefined") {
            if (apiSuccessBahan) {
              localStorage.setItem(backupKeyBahan, JSON.stringify(bahan_baku_harian));
            }
            if (apiSuccessAlat) {
              localStorage.setItem(backupKeyAlat, JSON.stringify(alat));
            }
          }
        } catch (error) {
          console.error("Error fetching API:", error);
        }

        // Jika API gagal, gunakan backup terbaru
        if (!apiSuccessBahan) {
          const backupBahan = getLatestBackup("apiBahanBackup_");
          if (backupBahan) bahan_baku_harian = backupBahan;
        }
        if (!apiSuccessAlat) {
          const backupAlat = getLatestBackup("apiAlatBackup_");
          if (backupAlat) alat = backupAlat;
        }

        if (cancelled) return;

        if (bahan_baku_harian.length > 0) {
          setApiBahan(bahan_baku_harian);
          // Sinkronkan rows Bahan
          setInventoryBahan((prev) => {
            const nextRows = bahan_baku_harian.map((it, i) => {
              const old = prev.rows[i];
              // Cari row lama yang memiliki name yang sama untuk preserve itemId/unitId
              const matchingOld = prev.rows.find((r) => r.name === it.nama);
              return {
                no: i + 1,
                name: it.nama || "",
                stn: it.stn || "",
                qty: old?.qty ?? matchingOld?.qty ?? "",
                rusak: old?.rusak ?? matchingOld?.rusak ?? "",
                keterangan: old?.keterangan ?? matchingOld?.keterangan ?? "",
                // Pastikan itemId selalu string UUID yang valid
                itemId: it.id ? String(it.id).trim() : undefined,
                // Pastikan unitId adalah string UUID atau undefined
                unitId: it.unit_id
                  ? String(it.unit_id).trim() || undefined
                  : undefined,
              };
            });
            return { ...prev, rows: nextRows };
          });
        }

        if (alat.length > 0) {
          setApiAlat(alat);
          // Sinkronkan rows Alat
          setInventoryAlat((prev) => {
            const nextRows = alat.map((it, i) => {
              const old = prev.rows[i];
              const matchingOld = prev.rows.find((r) => r.name === it.nama);
              return {
                no: i + 1,
                name: it.nama || "",
                stn: it.stn || "",
                qty: old?.qty ?? matchingOld?.qty ?? "",
                rusak: old?.rusak ?? matchingOld?.rusak ?? "",
                keterangan: old?.keterangan ?? matchingOld?.keterangan ?? "",
                // Pastikan itemId selalu string UUID yang valid
                itemId: it.id ? String(it.id).trim() : undefined,
                // Pastikan unitId adalah string UUID atau undefined
                unitId: it.unit_id
                  ? String(it.unit_id).trim() || undefined
                  : undefined,
              };
            });
            return { ...prev, rows: nextRows };
          });
        }
      } catch {}
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // ===== SHARED STATE =====
  const [showSaveSoModal, setShowSaveSoModal] = useState(false);
  const [saveSoStatus, setSaveSoStatus] = useState<
    "loading" | "success" | "error"
  >("loading");
  const [saveSoJenis, setSaveSoJenis] = useState<string>("");
  const [saveSoError, setSaveSoError] = useState<string | undefined>();
  // Overlay khusus untuk simpan draft (server)
  const [showSaveDraftModal, setShowSaveDraftModal] = useState(false);
  const [saveDraftStatus, setSaveDraftStatus] = useState<
    "loading" | "success" | "error"
  >("loading");
  const [saveDraftJenis, setSaveDraftJenis] = useState<string>("");
  const [saveDraftError, setSaveDraftError] = useState<string | undefined>();
  // Lock flags untuk mencegah spam klik Simpan Draft
  const [savingDraftSmall, setSavingDraftSmall] = useState(false);
  const [savingDraftBesar, setSavingDraftBesar] = useState(false);
  // Draft editing state
  const [editingDraftSmall, setEditingDraftSmall] = useState<
    { type: InventoryType; id: string } | null
  >(null);
  const [editingDraftBesar, setEditingDraftBesar] = useState<
    { jenis: "besar_rutin" | "besar_khusus"; id: string } | null
  >(null);
  // Hasil stock opname sukses dari API (per outlet & user)
  const [opnameResults, setOpnameResults] = useState<any[]>([]);
  const [loadingOpnameResults, setLoadingOpnameResults] = useState(false);
  // Draft stock opname dari API (status = 'draft')
  const [draftOpnameResults, setDraftOpnameResults] = useState<any[]>([]);
  const [loadingDraftOpnameResults, setLoadingDraftOpnameResults] =
    useState(false);

  // Map complaint per item_id untuk mengisi minimal rusak dari complaint
  const [complaintMap, setComplaintMap] = useState<
    Record<string, { qty_problem: number; complaint_item_ids: string[] }>
  >({});
  // Key untuk memicu ulang fetch complaint map (setiap kali SO disimpan sukses)
  const [complaintReloadKey, setComplaintReloadKey] = useState(0);

  const router = useRouter();
  const { user, logout, isLoading: authLoading } = useAuth();

  // Helper: cek apakah user sudah punya laporan sukses untuk tipe & tanggal tertentu
  const hasSuccessOpnameForDate = useCallback(
    (type: InventoryType, dateStr: string | null | undefined): boolean => {
      if (!dateStr) return false;
      return opnameResults.some((r: any) => {
        const norm = normalizeOpnameType(r.opname_type);
        if (!norm || norm !== type) return false;
        let src: string | null = null;

        if (r.opname_date) {
          const d = new Date(r.opname_date as string);
          if (!isNaN(d.getTime())) {
            const y = d.getFullYear();
            const m = String(d.getMonth() + 1).padStart(2, "0");
            const day = String(d.getDate()).padStart(2, "0");
            src = `${y}-${m}-${day}`;
          }
        } else if (typeof r.created_at === "string") {
          src = String(r.created_at).split("T")[0];
        }

        if (!src) return false;
        return src === dateStr;
      });
    },
    [opnameResults]
  );
  // Snapshot awal rows per tipe inventory sebagai baseline "bersih" (data dari API / localStorage)
  const [initialRowsSnapshot, setInitialRowsSnapshot] = useState<
    Record<InventoryType, InventoryRow[]>
  >({
    bahan_baku_harian: [],
    bahan_baku_mingguan: [],
    peralatan: [],
    besar_rutin: [],
    besar_khusus: [],
  });
  const [submittedViaForm, setSubmittedViaForm] = useState<{
    [key: string]: boolean;
  }>({});
  const [showNotificationModal, setShowNotificationModal] = useState(false);
  const [showConfirmationModal, setShowConfirmationModal] = useState(false);
  const [confirmationMessage, setConfirmationMessage] = useState("");
  const [onConfirm, setOnConfirm] = useState<() => void>(() => {});
  const [showSuccess, setShowSuccess] = useState(false);
  const [highlightNotification, setHighlightNotification] = useState(false);
  const [showWarningModal, setShowWarningModal] = useState(false);
  const [warningMessage, setWarningMessage] = useState("");
  const [showNavigationWarningModal, setShowNavigationWarningModal] =
    useState(false);
  const [navigationWarningMessage, setNavigationWarningMessage] = useState("");
  const [pendingNavigationFn, setPendingNavigationFn] = useState<
    (() => void) | null
  >(null);
  const {
    activeInventoryType,
    setActiveInventoryType,
    setIsPageLoading,
    pendingNavigation,
    setPendingNavigation,
  } = useCashierState();
  // Navigation bypass flag to avoid double prompts after confirmed navigation
  const navBypassRef = useRef(false);

  // Guard to avoid multiple outlet/current fetches in StrictMode
  const outletFetchedRef = useRef(false);

  // Sinkronkan complaintMap ke baris inventory (minRusakFromComplaint & complaintItemIds)
  useEffect(() => {
    // Helper untuk update satu state inventory
    const applyComplaintToState = (
      type: InventoryType,
      setState: React.Dispatch<React.SetStateAction<InventoryState>>
    ) => {
      setState((prev) => {
        const nextRows = prev.rows.map((r) => {
          const itemId = r.itemId ? String(r.itemId) : "";
          const comp = itemId ? complaintMap[itemId] : undefined;

          if (!comp) {
            // Tidak ada complaint untuk item ini: jika nilai rusak saat ini
            // hanya berasal dari baseline complaint sebelumnya, kosongkan.
            const prevMin = r.minRusakFromComplaint;
            let nextRusak = r.rusak;

            if (
              typeof prevMin === "number" &&
              prevMin > 0 &&
              (nextRusak === undefined || nextRusak === null ||
                String(nextRusak).trim() === String(prevMin))
            ) {
              nextRusak = "";
            }

            return {
              ...r,
              rusak: nextRusak,
              minRusakFromComplaint: undefined,
              complaintItemIds: undefined,
            };
          }

          const min = Number(comp.qty_problem || 0) || 0;
          let rusakVal = r.rusak ?? "";

          if (min > 0) {
            const cur = parseFloat(String(rusakVal || "0"));
            if (!rusakVal || !Number.isFinite(cur) || cur < min) {
              rusakVal = String(min);
            }
          }

          return {
            ...r,
            rusak: rusakVal,
            minRusakFromComplaint: min,
            complaintItemIds: comp.complaint_item_ids || [],
          };
        });

        return { ...prev, rows: nextRows };
      });
    };

    // Terapkan ke semua tipe inventory yang relevan
    applyComplaintToState("bahan_baku_harian", setInventoryBahan);
    applyComplaintToState("peralatan", setInventoryAlat);
    applyComplaintToState("besar_rutin", setInventoryBesarRutin);
    applyComplaintToState("besar_khusus", setInventoryBesarKhusus);
  }, [complaintMap, setInventoryBahan, setInventoryAlat, setInventoryBesarRutin, setInventoryBesarKhusus]);

  // Set snapshot awal rows untuk setiap tipe saat pertama kali rows terisi dari API/localStorage
  useEffect(() => {
    if (
      initialRowsSnapshot.bahan_baku_harian.length === 0 &&
      inventoryBahan.rows &&
      inventoryBahan.rows.length > 0
    ) {
      setInitialRowsSnapshot((prev) => ({
        ...prev,
        bahan_baku_harian: inventoryBahan.rows,
      }));
    }
  }, [inventoryBahan.rows, initialRowsSnapshot.bahan_baku_harian.length]);

  useEffect(() => {
    if (
      initialRowsSnapshot.peralatan.length === 0 &&
      inventoryAlat.rows &&
      inventoryAlat.rows.length > 0
    ) {
      setInitialRowsSnapshot((prev) => ({
        ...prev,
        peralatan: inventoryAlat.rows,
      }));
    }
  }, [inventoryAlat.rows, initialRowsSnapshot.peralatan.length]);

  useEffect(() => {
    if (
      initialRowsSnapshot.besar_rutin.length === 0 &&
      inventoryBesarRutin.rows &&
      inventoryBesarRutin.rows.length > 0
    ) {
      setInitialRowsSnapshot((prev) => ({
        ...prev,
        besar_rutin: inventoryBesarRutin.rows,
      }));
    }
  }, [
    inventoryBesarRutin.rows,
    initialRowsSnapshot.besar_rutin.length,
  ]);

  useEffect(() => {
    if (
      initialRowsSnapshot.besar_khusus.length === 0 &&
      inventoryBesarKhusus.rows &&
      inventoryBesarKhusus.rows.length > 0
    ) {
      setInitialRowsSnapshot((prev) => ({
        ...prev,
        besar_khusus: inventoryBesarKhusus.rows,
      }));
    }
  }, [
    inventoryBesarKhusus.rows,
    initialRowsSnapshot.besar_khusus.length,
  ]);

  // ===== INVENTORY MANAGEMENT FUNCTIONS =====

  // Function to save hasil data to localStorage with 2-day expiration (local cache)
  const saveHasilData = (type: InventoryType, data: any) => {
    try {
      if (typeof window !== "undefined") {
        const hasilKey = `hasilData_${type}`;
        const existingData = JSON.parse(localStorage.getItem(hasilKey) || "[]");
        const newData = {
          ...data,
          type,
          savedAt: Date.now(),
          expiresAt: Date.now() + 2 * 24 * 60 * 60 * 1000, // 2 days
        };
        const updatedData = [newData, ...existingData];
        localStorage.setItem(hasilKey, JSON.stringify(updatedData));
      }
    } catch (error) {
      console.error("Error saving hasil data:", error);
    }
  };

  // Helper: normalisasi tipe opname dari DB ke InventoryType
  const normalizeOpnameType = (t: string | null | undefined): InventoryType | null => {
    if (!t) return null;
    const v = t.toLowerCase();
    if (v === "bahan_baku_harian baku" || v === "bahan_baku_harian_baku") return "bahan_baku_harian";
    if (v === "peralatan") return "peralatan";
    if (v === "besar rutin") return "besar_rutin";
    if (v === "besar khusus") return "besar_khusus";
    return null;
  };

  // Get current inventory state based on type
  const getInventoryState = (type: InventoryType): InventoryState => {
    switch (type) {
      case "bahan_baku_harian":
        return inventoryBahan;
      case "bahan_baku_mingguan":
        return inventoryBahan;
      case "peralatan":
        return inventoryAlat;
      case "besar_rutin":
        return inventoryBesarRutin;
      case "besar_khusus":
        return inventoryBesarKhusus;
      default:
        return inventoryBahan;
    }
  };

  // Set inventory state based on type
  const setInventoryState: (
    type: InventoryType,
    newState: Partial<InventoryState>
  ) => void = (
    type: InventoryType,
    newState: Partial<InventoryState>
  ): void => {
    switch (type) {
      case "bahan_baku_harian":
      case "bahan_baku_mingguan":
        setInventoryBahan((prev) => ({ ...prev, ...newState }));
        break;
      case "peralatan":
        setInventoryAlat((prev) => ({ ...prev, ...newState }));
        break;
      case "besar_rutin":
        setInventoryBesarRutin((prev) => ({ ...prev, ...newState }));
        break;
      case "besar_khusus":
        setInventoryBesarKhusus((prev) => ({ ...prev, ...newState }));
        break;
    }
  };

  // Add row to specific inventory
  const addRowToInventory = (type: InventoryType): void => {
    const currentState = getInventoryState(type);
    const newRow: InventoryRow = {
      no: currentState.rows.length + 1,
      name: "",
      stn: "",
      qty: "",
      rusak: "",
      keterangan: "",
    };
    setInventoryState(type, {
      rows: [...currentState.rows, newRow],
    });
  };

  // Update row in specific inventory
  const updateRowInInventory = (
    type: InventoryType,
    index: number,
    field: keyof InventoryRow,
    value: string
  ): void => {
    const currentState = getInventoryState(type);
    const updatedRows = [...currentState.rows];
    updatedRows[index] = { ...updatedRows[index], [field]: value };
    setInventoryState(type, { rows: updatedRows });
  };

  // Remove row from specific inventory
  const removeRowFromInventory = (type: InventoryType, index: number): void => {
    const currentState = getInventoryState(type);
    const updatedRows = currentState.rows.filter((_, i) => i !== index);
    // Re-number rows
    const renumberedRows = updatedRows.map((row, i) => ({ ...row, no: i + 1 }));
    setInventoryState(type, { rows: renumberedRows });
  };

  // Clear specific inventory
  const clearInventory = (type: InventoryType): void => {
    const state = getInventoryState(type);
    const resetRows = (state.rows || []).map((r) => ({
      ...r,
      qty: "",
      // Jangan reset nilai rusak minimal dari complaint (qty_problem)
      rusak:
        typeof r.minRusakFromComplaint === "number" &&
        r.minRusakFromComplaint > 0
          ? String(r.minRusakFromComplaint)
          : "",
      keterangan: "",
    }));
    setInventoryState(type, { rows: resetRows });
    saveToStorage(type, "rows", resetRows);
  };

  // Save inventory data to localStorage
  const saveInventoryData = (type: InventoryType): void => {
    const currentState = getInventoryState(type);
    saveToStorage(type, "rows", currentState.rows);
    saveToStorage(type, "fromDate", currentState.fromDate);
    saveToStorage(type, "toDate", currentState.toDate);
    saveToStorage(type, "catatan", currentState.catatan || "");
    if (type === "besar_khusus") {
      saveToStorage(
        type,
        "keteranganStockOpname",
        currentState.keteranganStockOpname || ""
      );
    }
  };

  // Load inventory data from localStorage
  const loadInventoryData = (type: InventoryType): void => {
    const rows = loadFromStorage(type, "rows", []);
    // Selalu mulai dari mode default (bukan custom) saat halaman dimuat ulang
    const fromDate = "";
    const toDate = loadFromStorage(type, "toDate", "");
    const catatan = loadFromStorage(type, "catatan", "");
    const keteranganStockOpname =
      type === "besar_khusus"
        ? loadFromStorage(type, "keteranganStockOpname", "")
        : "";

    setInventoryState(type, {
      rows,
      fromDate,
      toDate,
      catatan,
      ...(type === "besar_khusus"
        ? {
            keteranganStockOpname,
          }
        : {}),
    });
  };

  // Get combined data for "besar_rutin" or "besar_khusus" type (read-only)
  const getCombinedDataForBesar = (type: "besar_rutin" | "besar_khusus") => {
    const bahan_baku_harianData = getInventoryState("bahan_baku_harian");
    const alatData = getInventoryState("peralatan");

    return {
      rows: [...bahan_baku_harianData.rows, ...alatData.rows],
      fromDate: bahan_baku_harianData.fromDate || alatData.fromDate,
      toDate: bahan_baku_harianData.toDate || alatData.toDate,
    };
  };

  // Get current inventory type based on current section
  const getCurrentInventoryType = (): InventoryType | null => {
    if (currentSection.endsWith("bahan_baku_harian")) return "bahan_baku_harian";
    if (currentSection.endsWith("alat")) return "peralatan";
    if (currentSection.endsWith("besar-rutin")) return "besar_rutin";
    if (currentSection.endsWith("besar-khusus")) return "besar_khusus";
    return null;
  };

  // Check if there are unsaved changes in any inventory
  // Catatan penting:
  // - Snapshot awal (initialRowsSnapshot) dianggap baseline "bersih" (data dari API / localStorage).
  // - Nilai "rusak" yang PERSIS sama dengan minRusakFromComplaint (qty_problem) juga dianggap baseline.
  // - Peringatan hanya muncul jika ada perubahan_baku_harian dibanding baseline ini.
  const hasUnsavedChanges = (type: InventoryType): boolean => {
    const initialRows = initialRowsSnapshot[type] || [];

    // Helper untuk mendeteksi apakah satu baris sudah diubah oleh user
    const rowDirty = (r: InventoryRow, index: number): boolean => {
      const initial = initialRows[index];

      const initialQty = initial?.qty ?? "";
      const initialKet = initial?.keterangan ?? "";

      const currentQty = r.qty ?? "";
      const currentKet = r.keterangan ?? "";

      // Perubahan_baku_harian hanya jika beda dengan snapshot awal
      const hasQty = currentQty !== initialQty;
      const hasKet = currentKet !== initialKet;

      const min =
        typeof r.minRusakFromComplaint === "number"
          ? r.minRusakFromComplaint
          : 0;
      const rusakStr = (r.rusak ?? "").toString().trim();
      const baselineRusak = min > 0 ? String(min) : "";

      const isRusakDirty =
        min > 0
          ? // Ada complaint: hanya anggap kotor jika rusak diisi dan TIDAK sama dengan baseline complaint
            rusakStr !== "" && rusakStr !== baselineRusak
          : // Tidak ada complaint: kalau ada snapshot awal, bandingkan dengan snapshot
            initial
            ? rusakStr !== (initial.rusak ?? "").toString().trim()
            : // Tidak ada snapshot: rusak diisi apa pun dianggap perubahan_baku_harian
              rusakStr !== "";

      return hasQty || hasKet || isRusakDirty;
    };

    if (type === "besar_rutin" || type === "besar_khusus") {
      // Untuk besar_rutin dan besar_khusus, perubahan_baku_harian hanya dianggap jika ada input user
      // di tabel bahan_baku_harian/peralatan (qty/rusak/keterangan) atau catatan/keterangan khusus.
      // Periode (fromDate/toDate) diabaikan karena di-set otomatis dari jadwal.
      const bahan_baku_harianState = getInventoryState("bahan_baku_harian");
      const alatState = getInventoryState("peralatan");
      const besarData = getInventoryState(type);

      const hasBahanChanges = bahan_baku_harianState.rows.some((r, idx) => rowDirty(r, idx));
      const hasAlatChanges = alatState.rows.some((r, idx) => rowDirty(r, idx));

      const hasCatatan = !!(besarData.catatan && besarData.catatan.trim());

      const hasKeteranganKhusus = !!(
        type === "besar_khusus" &&
        besarData.keteranganStockOpname &&
        besarData.keteranganStockOpname.trim()
      );

      return (hasBahanChanges || hasAlatChanges) || hasCatatan || hasKeteranganKhusus;
    } else {
      // Untuk bahan_baku_harian dan alat, periode tanggal sekarang di-set otomatis berdasarkan jadwal.
      // Jadi hanya anggap ada perubahan_baku_harian jika ada input user di tabel atau catatan.
      const state = getInventoryState(type);

      const hasTableChanges = state.rows.some((r, idx) => rowDirty(r, idx));

      const hasCatatan = !!(state.catatan && state.catatan.trim());

      return hasTableChanges || hasCatatan;
    }
  };

  // Submit inventory data
  const submitInventoryData = (type: InventoryType): void => {
    if (type === "besar_rutin" || type === "besar_khusus") {
      // For besar_rutin and besar_khusus, combine data from bahan_baku_harian and peralatan
      const bahan_baku_harianData = getInventoryState("bahan_baku_harian");
      const alatData = getInventoryState("peralatan");
      const state = getInventoryState(type);
      const newReport = {
        id: Date.now().toString(),
        type,
        from: state.fromDate,
        to: state.toDate,
        rows: [...bahan_baku_harianData.rows, ...alatData.rows],
        submittedAt: Date.now(),
        submittedLabel: new Date().toLocaleDateString("id-ID", {
          day: "2-digit",
          month: "short",
          year: "numeric",
          hour: "2-digit",
          minute: "2-digit",
        }),
        periodeLabel: `${state.fromDate} — ${state.toDate}`,
        catatan: state.catatan || "",
        ...(type === "besar_khusus"
          ? {
              keteranganStockOpname: state.keteranganStockOpname || "",
            }
          : {}),
      };

      // Simpan ke hasil data (local) dengan masa berlaku 2 hari
      saveHasilData(type, newReport);
      // Mark as submitted via form
      setSubmittedViaForm((prev) => ({ ...prev, [type]: true }));
      // Clear both bahan_baku_harian and peralatan data
      clearInventory("bahan_baku_harian");
      clearInventory("peralatan");
      clearInventory(type);
      // Reset periode ke default (non-custom) setelah submit
      setInventoryState("bahan_baku_harian", { fromDate: "" });
      setInventoryState("peralatan", { fromDate: "" });
      setInventoryState(type, { fromDate: "" });
      setShowSuccess(true);
      setTimeout(() => setShowSuccess(false), 3000);
    } else {
      // For bahan_baku_harian and alat, submit normally
      const state = getInventoryState(type);
      const newReport = {
        id: Date.now().toString(),
        type,
        from: state.fromDate,
        to: state.toDate,
        rows: state.rows,
        submittedAt: Date.now(),
        submittedLabel: new Date().toLocaleDateString("id-ID", {
          day: "2-digit",
          month: "short",
          year: "numeric",
          hour: "2-digit",
          minute: "2-digit",
        }),
        periodeLabel: `${state.fromDate} — ${state.toDate}`,
      };

      // Simpan ke hasil data (local) dengan masa berlaku 2 hari
      saveHasilData(type, newReport);
      // Mark as submitted via form
      setSubmittedViaForm((prev) => ({ ...prev, [type]: true }));
      clearInventory(type);
      // Reset periode ke default (non-custom) setelah submit
      setInventoryState(type, { fromDate: "" });
      setShowSuccess(true);
      setTimeout(() => setShowSuccess(false), 3000);
    }
  };


  // ===== USE EFFECTS =====

  // Load data from localStorage on component mount
  useEffect(() => {
    loadInventoryData("bahan_baku_harian");
    loadInventoryData("peralatan");
    loadInventoryData("besar_rutin");
    loadInventoryData("besar_khusus");

    // Load shared data
    try {
      const savedSubmittedViaForm = localStorage.getItem("submittedViaForm");
      if (savedSubmittedViaForm)
        setSubmittedViaForm(JSON.parse(savedSubmittedViaForm));
    } catch (error) {
      console.error("Error loading shared data:", error);
    }
  }, []);

  // Load daftar kategori khusus untuk Stock Opname Besar Khusus
  useEffect(() => {
    // Hanya fetch ketika sedang di halaman laporan.besar-khusus
    if (sectionFromRoute !== "laporan.besar-khusus") return;
    if (specialCategoriesFetchedRef.current) return;
    specialCategoriesFetchedRef.current = true;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/stock-khusus-category");
        if (!res.ok) return;
        const json = await res.json();
        if (!json?.success || !Array.isArray(json.data)) return;
        if (cancelled) return;
        setSpecialCategories(
          json.data.map((c: any) => ({
            id: c.id,
            name: c.name,
            code: c.code || null,
          }))
        );
      } catch (e) {
        console.error("Error fetching special SO categories:", e);
      } finally {
        if (!cancelled) {
          setSpecialCategoriesLoading(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [sectionFromRoute]);

  // Keep global activeInventoryType in sync with current section
  useEffect(() => {
    try {
      const section =
        typeof window !== "undefined"
          ? new URLSearchParams(window.location.search).get("section") || ""
          : "";
      if (section.startsWith("laporan.")) {
        const subType = section.split(".")[1] || "";
        let t: InventoryType | null = null;
        if (subType === "bahan_baku_harian") t = "bahan_baku_harian";
        else if (subType === "alat") t = "peralatan";
        else if (subType === "besar-rutin") t = "besar_rutin";
        else if (subType === "besar-khusus") t = "besar_khusus";
        setActiveInventoryType(t);
      } else if (section.startsWith("riwayat.")) {
        const subType = section.split(".")[1] || "";
        let t: InventoryType | null = null;
        if (subType === "bahan_baku_harian") t = "bahan_baku_harian";
        else if (subType === "alat") t = "peralatan";
        else if (subType === "besar-rutin") t = "besar_rutin";
        else if (subType === "besar-khusus") t = "besar_khusus";
        setActiveInventoryType(t);
      } else {
        setActiveInventoryType(null);
      }
    } catch {}
  }, [setActiveInventoryType]);

  useEffect(() => {
    saveInventoryData("bahan_baku_harian");
  }, [inventoryBahan]);

  useEffect(() => {
    saveInventoryData("peralatan");
  }, [inventoryAlat]);

  useEffect(() => {
    saveInventoryData("besar_rutin");
  }, [inventoryBesarRutin]);

  useEffect(() => {
    saveInventoryData("besar_khusus");
  }, [inventoryBesarKhusus]);

  useEffect(() => {
    if (!authLoading) {
      const role = (user?.role || "").toLowerCase();
      const allowed = role === "penjaga outlet" || role === "cashier";
      if (!user || !allowed) {
        router.push("/login");
      } else {
        setIsLoading(false);
      }
    }
  }, [user, authLoading, router]);

  // Load outlet id sekali (tanpa load draft lokal lagi)
  useEffect(() => {
    if (!user) return;
    if (outletFetchedRef.current) return;
    outletFetchedRef.current = true;
    const fetchOutlet = async () => {
      try {
        const res = await fetch("/api/outlet/current", { cache: "no-store" });
        if (!res.ok) return;
        const json = await res.json();
        if (!json.success) return;
        const currentOutletId = json.data?.id;
        if (!currentOutletId) return;
        setOutletId(currentOutletId);
      } catch {}
    };
    fetchOutlet();
  }, [user]);

  useEffect(() => {
    if (sectionFromRoute !== "laporan.besar-khusus") return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/stock-opname?status=success", {
          cache: "no-store",
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok || !json?.success || !Array.isArray(json.data)) return;
        if (cancelled) return;
        const used = json.data.some((so: any) => {
          const t = String(so.opname_type || "").toLowerCase();
          const isBesarKhusus =
            t === "besar_khusus" || t === "besar khusus";
          return (
            isBesarKhusus &&
            String(so.special_category_code || "") === "first_stock_opname"
          );
        });
        setHasUsedFirstStockOpname(!!used);
      } catch {}
    })();
    return () => {
      cancelled = true;
    };
  }, [sectionFromRoute, reloadFirstStockUsageKey]);

  // Helper: reactive section & tipe aktif
  const searchParams = useSearchParams();
  const currentSection = searchParams?.get("section") || "";
  const currentType: InventoryType | null = useMemo(() => {
    if (!currentSection) return null;
    if (currentSection.endsWith("bahan_baku_harian")) return "bahan_baku_harian";
    if (currentSection.endsWith("alat")) return "peralatan";
    if (currentSection.endsWith("besar-rutin")) return "besar_rutin";
    if (currentSection.endsWith("besar-khusus")) return "besar_khusus";
    return null;
  }, [currentSection]);

  // Load complaint map untuk SO: item dengan report_status = 'menunggu_laporan'
  // Di-refetch setiap pindah section atau setelah Simpan SO sukses agar selalu sinkron.
  // Menggunakan cache: "no-store" agar perubahan_baku_harian dari halaman transaksi/complain
  // langsung tercermin tanpa perlu refresh full page.
  useEffect(() => {
    const loadComplaintForSo = async () => {
      try {
        const res = await fetch("/api/inventory-complaint-system", {
          cache: "no-store",
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok || !json.success || !Array.isArray(json.data)) return;

        const map: Record<
          string,
          { qty_problem: number; complaint_item_ids: string[] }
        > = {};
        for (const row of json.data) {
          const itemId = row?.item_id ? String(row.item_id) : "";
          const qty = Number(row?.qty_problem || 0);
          const cid = row?.complaint_item_id ? String(row.complaint_item_id) : "";
          if (!itemId || !qty || qty <= 0 || !cid) continue;
          if (!map[itemId]) {
            map[itemId] = { qty_problem: 0, complaint_item_ids: [] };
          }
          map[itemId].qty_problem += qty;
          map[itemId].complaint_item_ids.push(cid);
        }
        setComplaintMap(map);
      } catch (e) {
        console.error("Failed to load complaint map for SO:", e);
      }
    };

    loadComplaintForSo();
  }, [currentSection, complaintReloadKey]);

  useEffect(() => {
    try {
      if (typeof window !== "undefined")
        localStorage.setItem(
          "submittedViaForm",
          JSON.stringify(submittedViaForm)
        );
    } catch {}
  }, [submittedViaForm]);

  // Ensure minimal baris kosong per tipe saat membuka form
  useEffect(() => {
    if (
      currentSection === "laporan.bahan_baku_harian" &&
      getInventoryState("bahan_baku_harian").rows.length === 0
    ) {
      addRowToInventory("bahan_baku_harian");
    }
    if (
      currentSection === "laporan.alat" &&
      getInventoryState("peralatan").rows.length === 0
    ) {
      addRowToInventory("peralatan");
    }
    if (
      currentSection === "laporan.besar_rutin" &&
      getInventoryState("besar_rutin").rows.length === 0
    ) {
      addRowToInventory("besar_rutin");
    }
    if (
      currentSection === "laporan.besar_khusus" &&
      getInventoryState("besar_khusus").rows.length === 0
    ) {
      addRowToInventory("besar_khusus");
    }
  }, [currentSection]);

  // Toggle blink color when ada draft untuk tipe laporan aktif
  useEffect(() => {
    const isLaporanSection =
      currentSection && currentSection.startsWith("laporan");
    if (!isLaporanSection) return;
    const isBahan = currentSection === "laporan.bahan_baku_harian";
    // Blink indikator lama berbasis drafts lokal dihapus
  }, [currentSection]);

  // Add beforeunload warning for unsaved data
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      const hasUnsavedData =
        hasUnsavedChanges("bahan_baku_harian") ||
        hasUnsavedChanges("peralatan") ||
        hasUnsavedChanges("besar_rutin") ||
        hasUnsavedChanges("besar_khusus");

      if (hasUnsavedData) {
        e.preventDefault();
        e.returnValue =
          "Anda memiliki data yang belum disimpan. Apakah Anda yakin ingin meninggalkan halaman?";
        return "Anda memiliki data yang belum disimpan. Apakah Anda yakin ingin meninggalkan halaman?";
      }
    };

    window.addEventListener("beforeunload", handleBeforeUnload);

    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
    };
  }, [
    inventoryBahan,
    inventoryAlat,
    inventoryBesarRutin,
    inventoryBesarKhusus,
  ]);

  // Disable popstate-based guard to avoid double prompts; router guard handles it
  useEffect(() => {
    return () => {};
  }, [
    inventoryBahan,
    inventoryAlat,
    inventoryBesarRutin,
    inventoryBesarKhusus,
  ]);

  // Override router navigation methods to check for unsaved data
  useEffect(() => {
    const originalPush = router.push;
    const originalReplace: any = (router as any).replace;

    const guard = (go: any, href: string, options?: any) => {
      if (navBypassRef.current) return go(href, options);

      // Only guard when actually dirty for current section
      try {
        const section =
          typeof window !== "undefined"
            ? new URLSearchParams(window.location.search).get("section") || ""
            : "";
        const onLaporan = section.startsWith("laporan.");
        let type: InventoryType | null = null;
        if (section.endsWith("bahan_baku_harian")) type = "bahan_baku_harian";
        else if (section.endsWith("peralatan")) type = "peralatan";
        else if (section.endsWith("besar_rutin")) type = "besar_rutin";
        else if (section.endsWith("besar_khusus")) type = "besar_khusus";

        if (!type) return go(href, options);
        if (href === "/login") return go(href, options);

        const state = getInventoryState(type);

        // Check for any unsaved changes in laporan sections
        const rowsDirty = onLaporan && hasUnsavedChanges(type);

        // If on Laporan and no edits, proceed without prompt
        if (onLaporan && !rowsDirty) return go(href, options);

        if (rowsDirty) {
          // Use the new modal warning system
          const message =
            "Anda memiliki data yang belum disimpan. Apakah Anda yakin ingin meninggalkan halaman?";

          setNavigationWarningMessage(message);
          // Set state global pendingNavigation untuk mencegah LoadingOverlay muncul
          setPendingNavigation(true);

          // Simpan function untuk navigasi
          setPendingNavigationFn(() => () => {
            navBypassRef.current = true;

            // Reset state global pendingNavigation
            setPendingNavigation(false);

            // Tutup modal dulu
            setShowNavigationWarningModal(false);

            // Reset form SEBELUM navigasi
            if (onLaporan && rowsDirty && type) {
              if (type === "besar_rutin" || type === "besar_khusus") {
                // For besar, save draft with combined data from bahan_baku_harian and alat
                const bahan_baku_harianData = getInventoryState("bahan_baku_harian");
                // Legacy local draft logic dihapus - gunakan API-based draft saving
                clearInventory("bahan_baku_harian");
                clearInventory("peralatan");
                setInventoryState(type, {
                  fromDate: "",
                  toDate: "",
                  catatan: "",
                  ...(type === "besar_khusus"
                    ? {
                        keteranganStockOpname: "",
                      }
                    : {}),
                });
              } else {
                // For bahan_baku_harian and alat, save draft normally
                // Legacy local draft logic dihapus - gunakan API-based draft saving
                clearInventory(type);
                setInventoryState(type, {
                  fromDate: "",
                  toDate: "",
                  catatan: "",
                });
              }

              // Tambahan_baku_harian: pastikan semua tipe inventory lain juga kembali ke kondisi awal untuk periode & catatan
              const allTypes: InventoryType[] = [
                "bahan_baku_harian",
                "peralatan",
                "besar_rutin",
                "besar_khusus",
              ];
              allTypes.forEach((t) => {
                if (t === type) return; // tipe aktif sudah di-reset di atas
                setInventoryState(t, {
                  fromDate: "",
                  toDate: "",
                  catatan: "",
                  ...(t === "besar_khusus"
                    ? {
                        keteranganStockOpname: "",
                      }
                    : {}),
                });
              });
            }

            // Delay kecil setelah reset sebelum navigasi untuk memastikan state ter-update
            setTimeout(() => {
              // Set loading state, lalu navigasi
              setIsPageLoading(true);
              setTimeout(() => {
                go(href, options);
                setTimeout(() => {
                  navBypassRef.current = false;
                }, 300);
              }, 100);
            }, 100);
          });
          setShowNavigationWarningModal(true);
          return Promise.resolve(true);
        }
      } catch {}
      return go(href, options);
    };

    router.push = (href: string, options?: any) =>
      guard(originalPush, href, options);
    (router as any).replace = (href: string, options?: any) =>
      guard(originalReplace, href, options);

    return () => {
      router.push = originalPush;
      (router as any).replace = originalReplace;
    };
  }, [
    router,
    inventoryBahan,
    inventoryAlat,
    inventoryBesarRutin,
    inventoryBesarKhusus,
    currentSection,
  ]);

  // Helpers: format periode & submit time
  const formatPeriode = (from: string, to: string) => {
    if (!from || !to) return "-";

    // Jika dari API berupa tanggal lengkap (YYYY-MM-DD), format sebagai range tanggal lokal
    const fromDate = new Date(from);
    const toDate = new Date(to);
    if (!isNaN(fromDate.getTime()) && !isNaN(toDate.getTime())) {
      const fromLabel = fromDate.toLocaleDateString("id-ID");
      const toLabel = toDate.toLocaleDateString("id-ID");
      return `${fromLabel} - ${toLabel}`;
    }

    // Fallback generik tanpa logika statis
    return `${from} - ${to}`;
  };

  const formatSubmitTime = (timestamp: number) => {
    const d = new Date(timestamp);
    const jam = d.toLocaleTimeString("id-ID");
    const tgl = d
      .toLocaleDateString("id-ID", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      })
      .replaceAll(".", "/");
    return `${jam} | ${tgl}`;
  };

  // Helper untuk update rows dengan callback
  const updateRowsWithCallback = (
    type: InventoryType,
    callback: (rows: InventoryRow[]) => InventoryRow[]
  ) => {
    const currentRows = getInventoryState(type).rows;
    setInventoryState(type, { rows: callback(currentRows) });
  };

  // (Logika deadline SO berbasis tanggal statis sudah digantikan oleh data dari API)

  const handleLogout = () => {
    checkUnsavedDataAndConfirm(() => {
      logout();
      router.push("/login");
    }, "Anda memiliki data yang belum disimpan. Apakah Anda yakin ingin logout?");
  };

  // Function to check for unsaved data and show confirmation
  const checkUnsavedDataAndConfirm = (action: () => void, message?: string) => {
    const hasUnsavedData =
      hasUnsavedChanges("bahan_baku_harian") ||
      hasUnsavedChanges("peralatan") ||
      hasUnsavedChanges("besar_rutin") ||
      hasUnsavedChanges("besar_khusus");

    if (hasUnsavedData) {
      setConfirmationMessage(
        message ||
          "Anda memiliki data yang belum disimpan. Apakah Anda yakin ingin meninggalkan halaman?"
      );
      setOnConfirm(() => () => {
        // Reset input Nama dan STN untuk semua jenis laporan
        ["bahan_baku_harian", "peralatan", "besar_rutin", "besar_khusus"].forEach((type) => {
          setInventoryState(type as InventoryType, {
            rows: getInventoryState(type as InventoryType).rows.map((row) => ({
              ...row,
              name: "",
              stn: "",
            })),
          });
        });
        action();
        setShowConfirmationModal(false);
      });
      setShowConfirmationModal(true);
    } else {
      action();
    }
  };

  // API dari DB tanggal Stock Opname Alat, Bahan, dan Besar (schema baru, tanpa custom)
  const [tanggalOptions, setTanggalOptions] = useState<string[]>([]);
  const [tanggalOptionsBahan, setTanggalOptionsBahan] = useState<string[]>([]);
  const [tanggalOptionsAlat, setTanggalOptionsAlat] = useState<string[]>([]);
  const [tanggalOptionsBesarRutin, setTanggalOptionsBesarRutin] = useState<
    string[]
  >([]);
  const [tanggalOptionsBesarKhusus, setTanggalOptionsBesarKhusus] = useState<
    string[]
  >([]);
  const [isLoadingTanggal, setIsLoadingTanggal] = useState(false);
  const [notificationDismissed, setNotificationDismissed] = useState<{
    bahan_baku_harian: boolean;
    peralatan: boolean;
    besar_rutin: boolean;
    besar_khusus: boolean;
  }>({ bahan_baku_harian: false, peralatan: false, besar_rutin: false, besar_khusus: false });

  const [isDisabledInventory, setIsDisabledInventory] = useState({
    bahan_baku_harian: false,
    peralatan: false,
    besar_rutin: false,
    besar_khusus: false,
  });

  // Tolerance setting untuk SO (dalam hari) - dipakai untuk Bahan, Alat, dan (nanti) Besar Rutin
  const [toleranceDays, setToleranceDays] = useState<number>(0);

  // Helper: normalisasi string angka, menghapus titik di akhir jika ada ("1." -> "1")
  const normalizeNumberString = (value: string | number | undefined | null) => {
    if (value === undefined || value === null) return "";
    let s = String(value).trim();
    if (s === "") return "";
    if (s.endsWith(".")) {
      s = s.slice(0, -1);
    }
    return s;
  };

  // Helper: hitung tanggal SO aktif + apakah boleh simpan berdasarkan tolerance
  const computeActiveSoDate = useCallback(
    (dates: string[]): { activeDate: string | null; canSave: boolean } => {
      if (!dates || dates.length === 0) {
        return { activeDate: null, canSave: false };
      }

      // Gunakan tanggal lokal (bukan Date(d) yang diparse sebagai UTC) agar
      // perbandingan tidak meleset satu hari.
      const today = new Date();
      const todayDate = new Date(
        today.getFullYear(),
        today.getMonth(),
        today.getDate(),
        0,
        0,
        0,
        0
      );

      const parsed = dates
        .map((d) => {
          // d diharapkan format YYYY-MM-DD
          const [y, m, day] = d.split("-").map((v) => parseInt(v, 10));
          const localDate =
            Number.isFinite(y) && Number.isFinite(m) && Number.isFinite(day)
              ? new Date(y, m - 1, day, 0, 0, 0, 0)
              : new Date(NaN);
          return { raw: d, date: localDate };
        })
        .filter((x) => !isNaN(x.date.getTime()))
        .sort((a, b) => a.date.getTime() - b.date.getTime());

      // 1) Cari jadwal yang sedang aktif: tanggal SO s/d tanggal SO + toleranceDays
      for (const p of parsed) {
        const start = new Date(p.date);
        const end = new Date(p.date);
        end.setDate(end.getDate() + toleranceDays);

        if (todayDate >= start && todayDate <= end) {
          return { activeDate: p.raw, canSave: true };
        }
      }

      // 2) Kalau belum waktunya: ambil jadwal SO terdekat di masa depan
      for (const p of parsed) {
        if (p.date > todayDate) {
          return { activeDate: p.raw, canSave: false };
        }
      }

      // 3) Tidak ada jadwal yang relevan
      return { activeDate: null, canSave: false };
    },
    [toleranceDays]
  );

  // Helper khusus untuk SO Besar Khusus: tanggal aktif hanya jika sama persis dengan hari ini (tanpa tolerance)
  const computeActiveSoDateForSpecial = (dates: string[]): string | null => {
    if (!dates || dates.length === 0) return null;

    const today = new Date();
    const yyyy = today.getFullYear();
    const mm = String(today.getMonth() + 1).padStart(2, "0");
    const dd = String(today.getDate()).padStart(2, "0");
    const todayStr = `${yyyy}-${mm}-${dd}`; // YYYY-MM-DD (lokal)

    return dates.includes(todayStr) ? todayStr : null;
  };

  // Guard to prevent duplicate fetch in StrictMode/dev
  const fetchedTanggalRef = useRef<{
    bahan_baku_harian: boolean;
    peralatan: boolean;
    besar_rutin: boolean;
    besar_khusus: boolean;
  }>({ bahan_baku_harian: false, peralatan: false, besar_rutin: false, besar_khusus: false });

  // Ambil tolerance_days dari API sekali di awal
  useEffect(() => {
    const fetchTolerance = async () => {
      try {
        const res = await fetch("/api/tolerance-so-setting");
        if (!res.ok) return;
        const json = await res.json();
        const rows = Array.isArray(json?.data) ? json.data : [];
        if (rows.length > 0 && typeof rows[0].tolerance_days === "number") {
          setToleranceDays(rows[0].tolerance_days);
        }
      } catch (err) {
        console.error("Gagal mengambil tolerance SO setting:", err);
      }
    };

    fetchTolerance();
  }, []);

  // Helper: reload hasil stock opname sukses dari API (per outlet & user)
  const refreshOpnameResults = useCallback(async () => {
    try {
      setLoadingOpnameResults(true);
      const res = await fetch("/api/stock-opname", { cache: "no-store" });
      const json = await res.json();
      if (res.ok && json.success && Array.isArray(json.data)) {
        setOpnameResults(json.data);
      }
    } catch (err) {
      console.error("Gagal mengambil hasil stock opname:", err);
    } finally {
      setLoadingOpnameResults(false);
    }
  }, []);

  // Helper: reload draft stock opname (status = 'draft') dari API
  const refreshDraftOpnameResults = useCallback(async () => {
    try {
      setLoadingDraftOpnameResults(true);
      const res = await fetch("/api/stock-opname?status=draft", {
        cache: "no-store",
      });
      const json = await res.json();
      if (res.ok && json.success && Array.isArray(json.data)) {
        setDraftOpnameResults(json.data);
      }
    } catch (err) {
      console.error("Gagal mengambil draft stock opname:", err);
    } finally {
      setLoadingDraftOpnameResults(false);
    }
  }, []);

  // Muat hasil stock opname sekali di awal
  useEffect(() => {
    refreshOpnameResults();
    refreshDraftOpnameResults();
  }, [refreshOpnameResults, refreshDraftOpnameResults]);

  // Helper: cek apakah user saat ini sudah punya draft di server untuk tipe tertentu
  const hasServerDraftForType = useCallback(
    (type: InventoryType): boolean => {
      if (!user) return false;
      const userId = user.id;
      return draftOpnameResults.some((r: any) => {
        const norm = normalizeOpnameType(r.opname_type);
        if (!norm) return false;
        if (norm !== type) return false;
        return r.user_id === userId;
      });
    },
    [draftOpnameResults, user]
  );

  useEffect(() => {
    const type = currentType;
    if (!type) return;

    const key =
      type === "besar_rutin" || type === "besar_khusus" ? type : type; // same naming

    if (fetchedTanggalRef.current[key]) return;
    fetchedTanggalRef.current[key] = true;

    const fetchTanggal = async () => {
      setIsLoadingTanggal(true);
      try {
        let soCategory = "";
        let applyDates: (dates: string[]) => void = () => {};

        if (type === "bahan_baku_harian") {
          soCategory = "bahan_baku_harian_baku";
          applyDates = (dates) => {
            const sortAsc = (a: string, b: string) =>
              (parseInt(a.split("-")[2] || a, 10) || 0) -
              (parseInt(b.split("-")[2] || b, 10) || 0);
            setTanggalOptionsBahan([...dates].sort(sortAsc));
          };
        } else if (type === "peralatan") {
          soCategory = "peralatan";
          applyDates = (dates) => {
            const sortAsc = (a: string, b: string) =>
              (parseInt(a.split("-")[2] || a, 10) || 0) -
              (parseInt(b.split("-")[2] || b, 10) || 0);
            setTanggalOptionsAlat([...dates].sort(sortAsc));
          };
        } else if (type === "besar_rutin") {
          soCategory = "besar_rutin";
          applyDates = (dates) => {
            const sortAsc = (a: string, b: string) =>
              (parseInt(a.split("-")[2] || a, 10) || 0) -
              (parseInt(b.split("-")[2] || b, 10) || 0);
            setTanggalOptionsBesarRutin([...dates].sort(sortAsc));
          };
        } else if (type === "besar_khusus") {
          soCategory = "besar_khusus";
          applyDates = (dates) => {
            const sortAsc = (a: string, b: string) =>
              (parseInt(a.split("-")[2] || a, 10) || 0) -
              (parseInt(b.split("-")[2] || b, 10) || 0);
            setTanggalOptionsBesarKhusus([...dates].sort(sortAsc));
          };
        }

        if (!soCategory) return;

        const res = await fetch(`/api/stock-opname-date?so_category=${soCategory}`);
        if (!res.ok) throw new Error("Failed to fetch stock-opname-date");
        const json = await res.json();

        const mapDates = (payload: any) =>
          Array.isArray(payload?.data)
            ? payload.data.map((item: any) => String(item.date))
            : [];
        const uniq = (arr: string[]) => Array.from(new Set(arr));

        const arr = uniq(mapDates(json));
        applyDates(arr);

        // Merge unik untuk logika lain yang masih pakai tanggalOptions
        const sortAsc = (a: string, b: string) =>
          (parseInt(a.split("-")[2] || a, 10) || 0) -
          (parseInt(b.split("-")[2] || b, 10) || 0);
        setTanggalOptions((prev) => {
          const mergedSet = new Set<string>(prev || []);
          arr.forEach((d) => mergedSet.add(d));
          return Array.from(mergedSet).sort(sortAsc);
        });
      } catch (err) {
        console.error("Gagal memuat tanggal opname:", err);
      } finally {
        setIsLoadingTanggal(false);
      }
    };

    fetchTanggal();
  }, [currentType]);

  const getColorClass = (color: string) => {
    const colorMap = {
      blue: "bg-blue-500",
      green: "bg-green-500",
      orange: "bg-orange-500",
      red: "bg-red-500",
    };
    return colorMap[color as keyof typeof colorMap] || "bg-gray-500";
  };

  if (isLoading || authLoading) {
    return (
      <div className="min-h-screen bg-gray-100 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <>
      {/* Main Content */}
      <div className="flex-1 flex flex-col lg:ml-0">
        {/* === Laporan Bar + Tabs + Notifikasi === */}
        {(() => {
          const isLaporanSection =
            currentSection && currentSection.startsWith("laporan");

          if (isLaporanSection) {
            const isBahan = currentSection === "laporan.bahan_baku_harian";
            const isAlat = currentSection === "laporan.alat";
            const isBesarRutin = currentSection === "laporan.besar-rutin";
            const isBesarKhusus = currentSection === "laporan.besar-khusus";
            const isBesar = currentSection === "laporan.besar";

            // Get current active tab based on section
            const currentType = getCurrentInventoryType();
            const currentState = getInventoryState(currentType || "bahan_baku_harian");

            // Get current warning indicator
            const currentWarningIndicator = currentState.warningIndicator;

            // Get section name for display
            const sectionName = isBahan
              ? "Stock Opname Bahan Baku"
              : isAlat
              ? "Stock Opname Peralatan"
              : isBesarRutin
              ? "Stock Opname Besar Rutin"
              : isBesarKhusus
              ? "Stock Opname Besar Khusus"
              : "Stock Opname Besar";

            return (
              <div className="bg-[#1283e3] text-white relative w-full">
                <div className="px-4 sm:px-6 lg:px-8 pt-3 ">
                  {/* Tabs Navigation */}
                  <div className="flex flex-row items-center justify-between w-full">
                    <div className="px-6 py-2 text-md font-semibold border-b-2 border-white text-white">
                      Laporan
                    </div>
                    {/* === Icon Notifikasi === */}
                    <div className="relative">
                      <button
                        onClick={() => {
                          // Set current notification tab based on section
                          const currentType = getCurrentInventoryType();
                          if (currentType) {
                            setInventoryState(currentType, {
                              notificationTab: "hasil",
                            });
                          }
                          setShowNotificationModal(true);
                        }}
                        className={`p-1 hover:bg-white/10 rounded ${
                          highlightNotification ? "text-blue-300" : ""
                        }`}
                      >
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          className="h-6 w-6 text-white"
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"
                          />
                        </svg>
                      </button>
                      
                      {/* Show notification indicator based on current section (draft count) */}
                      {(() => {
                        // Get current type for this section
                        const tipe = isBahan
                          ? "bahan_baku_harian"
                          : isAlat
                          ? "peralatan"
                          : isBesarRutin
                          ? "besar_rutin"
                          : isBesarKhusus
                          ? "besar_khusus"
                          : currentType || "bahan_baku_harian";

                        if (!tipe || !user) return null;
                        const userId = user.id;

                        // Hitung jumlah draft untuk tipe & user saat ini
                        const draftCountForType = draftOpnameResults.filter(
                          (r: any) => {
                            const norm = normalizeOpnameType(r.opname_type);
                            if (!norm) return false;
                            if (norm !== tipe) return false;
                            if (r.user_id !== userId) return false;
                            return true;
                          }
                        ).length;

                        if (draftCountForType <= 0) {
                          return null;
                        }

                        // Indikator merah dengan angka jumlah draft, selalu tampil selama draft masih ada
                        const animationClass = "animate-blink-1_5s";

                        return (
                          <span
                            className={`absolute -top-1 right-0 min-w-[16px] h-4 px-1 rounded-full bg-red-500 text-white text-[10px] leading-4 text-center font-bold ${animationClass}`}
                          >
                            {draftCountForType}
                          </span>
                        );
                      })()}
                    </div>
                  </div>
                </div>
              </div>
            );
          }
          return null;
        })()}

        {/* Inventory Content: either Laporan forms or Riwayat list */}
        <div className="flex-1 bg-white p-4">
          <div>
            <div>
              {/* Ambil section dari URL */}
              {(() => {
                if (
                  currentSection === "laporan.bahan_baku_harian" ||
                  currentSection === "laporan.alat" ||
                  currentSection === "laporan.besar-rutin" ||
                  currentSection === "laporan.besar-khusus"
                ) {
                  const isBahan = currentSection === "laporan.bahan_baku_harian";
                  const isAlat = currentSection === "laporan.alat";
                  const isBesarRutin = currentSection === "laporan.besar-rutin";
                  const isBesarKhusus =
                    currentSection === "laporan.besar-khusus";

                  const currentType = getCurrentInventoryType();
                  const currentState = getInventoryState(
                    currentType || "bahan_baku_harian"
                  );
                  const fromDate = currentState.fromDate;
                  const toDate = currentState.toDate;
                  const rows = currentState.rows;
                  const setFromDate = (value: string) =>
                    setInventoryState(currentType || "bahan_baku_harian", {
                      fromDate: value,
                    });
                  const setToDate = (value: string) =>
                    setInventoryState(currentType || "bahan_baku_harian", {
                      toDate: value,
                    });
                  const setRows = (
                    newRowsOrCallback:
                      | InventoryRow[]
                      | ((prev: InventoryRow[]) => InventoryRow[])
                  ) => {
                    const newRows =
                      typeof newRowsOrCallback === "function"
                        ? newRowsOrCallback(currentState.rows)
                        : newRowsOrCallback;
                    setInventoryState(currentType || "bahan_baku_harian", {
                      rows: newRows,
                    });
                  };

                  // Stock Opname Besar Rutin / Besar  Khusus
                  if (isBesarRutin || isBesarKhusus) {
                    const jenisBesar = isBesarRutin
                      ? "besar_rutin"
                      : "besar_khusus";
                    const jenisLabel = isBesarRutin ? "Rutin" : "Khusus";
                    
                    // Check if today is the right day for stock opname
                    let isTodayValidDay = false;
                    let activeDate: string | null = null;
                    let alreadyReported = false;
                    
                    if (isBesarKhusus) {
                      // For Khusus: check if today matches exactly with any date in schedule
                      const datesSpecial = tanggalOptionsBesarKhusus || [];
                      if (!isLoadingTanggal && datesSpecial.length > 0) {
                        activeDate = computeActiveSoDateForSpecial(datesSpecial);
                        isTodayValidDay = !!activeDate;
                        if (isTodayValidDay && activeDate) {
                          alreadyReported = hasSuccessOpnameForDate("besar_khusus", activeDate);
                        }
                      }
                    } else {
                      // For Rutin: check if today is within the active date + tolerance window
                      const allDates = tanggalOptionsBesarRutin || [];
                      if (!isLoadingTanggal && allDates.length > 0) {
                        const { activeDate: active, canSave } = computeActiveSoDate(allDates);
                        activeDate = active;
                        isTodayValidDay = canSave && !!activeDate;
                        if (isTodayValidDay && activeDate) {
                          alreadyReported = hasSuccessOpnameForDate("besar_rutin", activeDate);
                        }
                      }
                    }
                    
                    // If it's not the right day OR already reported, show message instead of features
                    if (!isTodayValidDay || alreadyReported) {
                      return (
                        <>
                          {/* Placeholder jadwal khusus untuk Besar Rutin */}
                          {isBesarRutin && (() => {
                            const allDates = tanggalOptionsBesarRutin || [];
                            if (!allDates || allDates.length === 0) return null;

                            // Ikuti jadwal dari API secara langsung (bisa harian/tanggal/akhir_bulan)
                            const { activeDate, canSave } = computeActiveSoDate(
                              allDates
                            );

                            if (!activeDate) return null;

                            const alreadyReported = hasSuccessOpnameForDate(
                              "besar_rutin",
                              activeDate
                            );

                            const formatDate = (dateStr: string) => {
                              const d = new Date(dateStr);
                              if (isNaN(d.getTime())) return dateStr;
                              return d.toLocaleDateString("id-ID", {
                                day: "2-digit",
                                month: "long",
                                year: "numeric",
                              });
                            };

                            // Cari tanggal SO berikutnya setelah activeDate
                            let nextDateLabel: string | null = null;
                            if (allDates && allDates.length > 0) {
                              const sorted = [...allDates].sort();
                              const idx = sorted.findIndex((d) => d > activeDate);
                              if (idx !== -1) {
                                nextDateLabel = formatDate(sorted[idx]);
                              }
                            }

                            let message: string | null = null;

                            if (alreadyReported) {
                              // Sudah laporan untuk tanggal ini, beri info tanggal berikutnya
                              const currentLabel = formatDate(activeDate);
                              if (nextDateLabel) {
                                message = `Anda sudah melakukan Laporan untuk tanggal ini ${currentLabel}. Untuk melakukan Laporan berikutnya di tanggal ${nextDateLabel}.`;
                              } else {
                                message = `Anda sudah melakukan Laporan untuk tanggal ini ${currentLabel}.`;
                              }
                            } else if (!canSave) {
                              // Belum hari-nya: hari ini sebelum tanggal SO aktif
                              const label = formatDate(activeDate);
                              message = `Untuk melakukan Laporan harus di tanggal ${label}`;
                            } else {
                              // This case shouldn't happen since we're in !isTodayValidDay
                              return null;
                            }

                            if (!message) return null;

                            return (
                              <div className="mb-2 sm:mb-3 text-xs sm:text-sm font-medium text-orange-700 bg-orange-50 border border-orange-300 rounded px-3 py-2">
                                {message}
                              </div>
                            );
                          })()}

                          <div
                            className={`p-4 rounded-xl shadow-md border ${
                              isBesarRutin
                                ? "border-orange-400 bg-orange-50"
                                : "border-red-400 bg-red-50"
                            }`}
                          >
                            <h2
                              className={`text-md sm:text-lg font-semibold mb-4 flex items-center gap-2 ${
                                isBesarRutin ? "text-orange-700" : "text-red-700"
                              }`}
                            >
                              {isBesarRutin ? "🗓️" : "🔍"} Stock Opname Besar -{" "}
                              {jenisLabel}
                            </h2>

                            {/* Message when it's not the right day */}
                            <div className="text-center py-8">
                              <div className="text-gray-500 text-lg font-medium mb-2">
                                📅
                              </div>
                              <div className="text-gray-600 text-base font-semibold">
                                Hari ini belum bisa Stock Opname
                              </div>
                              <div className="text-gray-500 text-sm mt-2">
                                {isBesarKhusus 
                                  ? "Stock Opname Khusus hanya bisa dilakukan pada tanggal yang telah ditentukan"
                                  : "Stock Opname Rutin hanya bisa dilakukan pada jadwal yang telah ditentukan"
                                }
                              </div>
                            </div>
                          </div>
                        </>
                      );
                    }
                    
                    // Warna tema: orange untuk Rutin, merah untuk Khusus
                    return (
                      <>
                        {/* Placeholder jadwal khusus untuk Besar Rutin */}
                        {isBesarRutin && (() => {
                          const allDates = tanggalOptionsBesarRutin || [];
                          if (!allDates || allDates.length === 0) return null;

                          // Ikuti jadwal dari API secara langsung (bisa harian/tanggal/akhir_bulan)
                          const { activeDate, canSave } = computeActiveSoDate(
                            allDates
                          );

                          if (!activeDate) return null;

                          const alreadyReported = hasSuccessOpnameForDate(
                            "besar_rutin",
                            activeDate
                          );

                          const formatDate = (dateStr: string) => {
                            const d = new Date(dateStr);
                            if (isNaN(d.getTime())) return dateStr;
                            return d.toLocaleDateString("id-ID", {
                              day: "2-digit",
                              month: "long",
                              year: "numeric",
                            });
                          };

                          // Cari tanggal SO berikutnya setelah activeDate
                          let nextDateLabel: string | null = null;
                          if (allDates && allDates.length > 0) {
                            const sorted = [...allDates].sort();
                            const idx = sorted.findIndex((d) => d > activeDate);
                            if (idx !== -1) {
                              nextDateLabel = formatDate(sorted[idx]);
                            }
                          }

                          let message: string | null = null;

                          if (alreadyReported) {
                            // Sudah laporan untuk tanggal ini, beri info tanggal berikutnya
                            const currentLabel = formatDate(activeDate);
                            if (nextDateLabel) {
                              message = `Anda sudah melakukan Laporan untuk tanggal ini ${currentLabel}. Untuk melakukan Laporan berikutnya di tanggal ${nextDateLabel}.`;
                            } else {
                              message = `Anda sudah melakukan Laporan untuk tanggal ini ${currentLabel}.`;
                            }
                          } else if (!canSave) {
                            // Belum hari-nya: hari ini sebelum tanggal SO aktif
                            const label = formatDate(activeDate);
                            message = `Untuk melakukan Laporan harus di tanggal ${label}`;
                          } else {
                            // Sudah masuk window tanggal aktif + tolerance
                            const now = new Date();
                            const start = new Date(activeDate);
                            const end = new Date(start);
                            end.setDate(end.getDate() + toleranceDays);
                            end.setHours(23, 59, 0, 0);

                            const remainingMs = end.getTime() - now.getTime();
                            const oneDayMs = 24 * 60 * 60 * 1000;

                            const endDateLabel = formatDate(
                              end.toISOString().split("T")[0]
                            );

                            if (remainingMs > oneDayMs) {
                              // Masih lebih dari 1 hari: tampilkan tanggal akhir window
                              message = `Lakukan Laporan sebelum tanggal ${endDateLabel}`;
                            } else {
                              // Kurang dari 1 hari: tampilkan jam & tanggal terakhir
                              const endTimeLabel = end.toLocaleTimeString(
                                "id-ID",
                                {
                                  hour: "2-digit",
                                  minute: "2-digit",
                                }
                              );
                              message = `Lakukan Laporan sebelum jam ${endTimeLabel} tanggal ${endDateLabel}`;
                            }
                          }

                          if (!message) return null;

                          return (
                            <div className="mb-2 sm:mb-3 text-xs sm:text-sm font-medium text-orange-700 bg-orange-50 border border-orange-300 rounded px-3 py-2">
                              {message}
                            </div>
                          );
                        })()}

                        <div
                          className={`p-4 rounded-xl shadow-md border ${
                            isBesarRutin
                              ? "border-orange-400 bg-orange-50"
                              : "border-red-400 bg-red-50"
                          }`}
                        >
                        <h2
                          className={`text-md sm:text-lg font-semibold mb-4 flex items-center gap-2 ${
                            isBesarRutin ? "text-orange-700" : "text-red-700"
                          }`}
                        >
                          {isBesarRutin ? "🗓️" : "🔍"} Stock Opname Besar -{" "}
                          {jenisLabel}
                        </h2>

                        {/* Garis Pemisah */}
                        <hr className="my-2 sm:my-4 border-gray-300" />

                        {/* Form Periode untuk Stock Opname Besar */}
                        <div className="mb-4 flex flex-wrap items-center gap-1 sm:gap-3">
                          <label className="text-sm sm:text-base font-semibold text-gray-800">
                            Periode Tanggal:
                          </label>

                          {isBesarKhusus ? (
                            // Khusus: gunakan tanggal dari API (besar_khusus), hanya jika sama dengan hari ini
                            (() => {
                              const datesSpecial = tanggalOptionsBesarKhusus || [];
                              let activeDate: string | null = null;

                              if (!isLoadingTanggal && datesSpecial.length > 0) {
                                activeDate = computeActiveSoDateForSpecial(
                                  datesSpecial
                                );
                                if (
                                  activeDate &&
                                  getInventoryState(jenisBesar).fromDate !==
                                    activeDate
                                ) {
                                  setInventoryState(jenisBesar, {
                                    fromDate: activeDate,
                                  });
                                }
                              }

                              let displayText = "";
                              if (isLoadingTanggal) {
                                displayText = "Memuat tanggal...";
                              } else if (!datesSpecial || datesSpecial.length === 0) {
                                displayText = "Tidak ada jadwal";
                              } else if (!activeDate) {
                                displayText = "Menunggu jadwal";
                              } else {
                                const d = new Date(activeDate);
                                if (!isNaN(d.getTime())) {
                                  const day = d.getDate();
                                  displayText = String(day).padStart(2, "0");
                                } else {
                                  displayText = activeDate;
                                }
                              }

                              return (
                                <div className="inline-flex px-3 py-1 sm:py-[6px] border text-gray-600 font-semibold text-sm sm:text-base rounded bg-gray-50">
                                  {displayText}
                                </div>
                              );
                            })()
                          ) : (
                            // Untuk Rutin: gunakan jadwal langsung dari API (besar_rutin)
                            (() => {
                              const allDates = tanggalOptionsBesarRutin || [];

                              let displayText = "";
                              if (isLoadingTanggal) {
                                displayText = "Memuat tanggal...";
                              } else if (!allDates || allDates.length === 0) {
                                displayText = "Tidak ada jadwal";
                              } else {
                                const { activeDate } = computeActiveSoDate(
                                  allDates
                                );

                                if (activeDate) {
                                  if (
                                    getInventoryState(jenisBesar).fromDate !==
                                    activeDate
                                  ) {
                                    setInventoryState(jenisBesar, {
                                      fromDate: activeDate,
                                    });
                                  }

                                  const d = new Date(activeDate);
                                  if (!isNaN(d.getTime())) {
                                    const day = d.getDate();
                                    displayText = String(day).padStart(2, "0");
                                  } else {
                                    displayText = activeDate;
                                  }
                                } else {
                                  displayText = "Menunggu jadwal berikutnya";
                                }
                              }

                              return (
                                <div className="inline-flex px-3 py-1 sm:py-[6px] border text-gray-600 font-semibold text-sm sm:text-base rounded bg-gray-50">
                                  {displayText}
                                </div>
                              );
                            })()
                          )}

                          {(() => {
                            const now = new Date();
                            const monthNames = [
                              "Januari",
                              "Februari",
                              "Maret",
                              "April",
                              "Mei",
                              "Juni",
                              "Juli",
                              "Agustus",
                              "September",
                              "Oktober",
                              "November",
                              "Desember",
                            ];
                            const monthLabel = monthNames[now.getMonth()];
                            const yearLabel = now.getFullYear();

                            return (
                              <>
                                <div className="px-3 py-1 sm:py-[6px] border text-gray-600 font-semibold text-sm sm:text-base rounded bg-gray-50 min-w-[110px] text-center">
                                  {monthLabel}
                                </div>
                                <div className="px-3 py-1 sm:py-[6px] border text-gray-600 font-semibold text-sm sm:text-base rounded w-24 text-center bg-gray-50">
                                  {yearLabel}
                                </div>
                              </>
                            );
                          })()}
                        </div>

                        {/* Keterangan Stock Opname untuk Besar Khusus */}
                        {isBesarKhusus && (
                          <>
                            {/* Garis Pemisah antara tabel */}
                            <hr className="my-2 sm:my-4 md:my-6 border-gray-300" />

                            <div className="mb-4">
                              <label className="block text-sm sm:text-base font-semibold mb-2 text-red-700">
                                Keterangan Stock Opname:
                              </label>
                              {specialCategoriesLoading ? (
                                <div  
                                 className="w-full px-3 py-1 sm:py-2 border-2 text-sm sm:text-base border-red-300 rounded text-gray-700 focus:outline-none focus:ring-2 focus:ring-red-500"
>
                                <p className="text-sm text-gray-500">Memuat...</p>
                                </div>
                              ) : (
                                <select
                                  value={
                                    getInventoryState(jenisBesar)
                                      .keteranganStockOpname || ""
                                  }
                                  onChange={(e) => {
                                    const value = e.target.value;
                                    const selectedCat = specialCategories.find(
                                      (c) => c.name === value
                                    );
                                    if (
                                      selectedCat &&
                                      selectedCat.code === "error_stock_opname"
                                    ) {
                                      setPendingSpecialCategoryName(
                                        selectedCat.name
                                      );
                                      setPinValue("");
                                      setPinError(null);
                                      setShowErrorSoPinModal(true);
                                      return;
                                    }
                                    setInventoryState(jenisBesar, {
                                      keteranganStockOpname: value,
                                    });
                                  }}
                                  className="w-full px-3 py-1 sm:py-2 border-2 text-sm sm:text-base border-red-300 rounded text-gray-700 focus:outline-none focus:ring-2 focus:ring-red-500 cursor-pointer"
                                >
                                  <option value="">Pilih Keterangan</option>
                                  {specialCategories
                                    .filter((cat) =>
                                      cat.code === "first_stock_opname"
                                        ? !hasUsedFirstStockOpname
                                        : true
                                    )
                                    .map((cat) => (
                                      <option key={cat.id} value={cat.name}>
                                        {cat.name}
                                      </option>
                                    ))}
                                </select>
                              )}
                            </div>
                          </>
                        )}

                        {/* Garis Pemisah */}
                        <hr className="my-2 sm:my-4 border-gray-300" />

                        {/* Tabel Stock Bahan Baku (Besar) */}
                        <div className="mb-2 sm:mb-4 md:mb-6">
                          <h3 className="text-[15px] sm:text-lg font-semibold mb-2 sm:mb-4 text-green-700">
                            🌿 Bahan Baku:
                          </h3>
                          <div className="bg-white text-green-700 border-green-600 overflow-x-auto shadow-sm">
                            <table
                              className="w-full table-auto"
                              style={{ minWidth: "800px" }}
                            >
                              <thead>
                                <tr className="text-left text-green-700 bg-green-200">
                                  <th
                                    rowSpan={2}
                                    className="px-2 py-1 sm:py-2 w-12 min-w-[48px] text-[13px] sm:text-[16px] text-center border"
                                  >
                                    No
                                  </th>
                                  <th
                                    rowSpan={2}
                                    className="px-2 py-1 sm:py-2 min-w-[150px] sm:min-w-[200px] text-[13px] sm:text-[16px] text-center border"
                                  >
                                    Nama
                                  </th>
                                  <th
                                    rowSpan={2}
                                    className="px-2 py-1 sm:py-2 w-20 min-w-[60px] text-[13px] sm:text-[16px] text-center border"
                                  >
                                    Stn
                                  </th>
                                  <th
                                    colSpan={3}
                                    className="px-2 py-1 sm:py-2 text-[13px] sm:text-[16px] text-center border"
                                  >
                                    Status
                                  </th>
                                  <th
                                    rowSpan={2}
                                    className="px-2 py-1 sm:py-2 w-12 min-w-[48px] text-[13px] sm:text-[16px] text-center border"
                                  >
                                    Aksi
                                  </th>
                                </tr>
                                <tr className="text-left text-xs sm:text-sm text-green-700 bg-green-200">
                                  <th className="px-2 py-1 sm:py-2 min-w-[80px] sm:min-w-[100px] text-center border">
                                    Qty
                                  </th>
                                  <th className="px-2 py-1 sm:py-2 min-w-[80px] sm:min-w-[100px] text-center border">
                                    Rusak
                                  </th>
                                  <th className="px-2 py-1 sm:py-2 min-w-[120px] sm:min-w-[150px] text-center border">
                                    Keterangan
                                  </th>
                                </tr>
                              </thead>
                              <tbody>
                                {getInventoryState("bahan_baku_harian").rows.length === 0 &&
                                apiBahan.length === 0 ? (
                                  <tr className="hover:bg-gray-50 text-gray-700">
                                    <td className="px-2 py-1 sm:py-2 text-sm sm:text-base text-center font-semibold">
                                      1
                                    </td>
                                    <td className="px-2 py-1 sm:py-2 text-sm sm:text-base">
                                      <div className="relative overflow-visible">
                                        <div className="w-full px-2 py-1 border rounded bg-gray-50">
                                          Memuat...
                                        </div>
                                      </div>
                                    </td>
                                    <td className="px-2 py-1 sm:py-2 text-sm sm:text-base">
                                      <div className="relative">
                                        <div className="w-full px-2 py-1 border rounded bg-gray-50">
                                          Memuat...
                                        </div>
                                      </div>
                                    </td>  
                                    <td
                                      colSpan={3}
                                      className="px-2 py-1 sm:py-2"
                                    ></td>
                                    <td className="px-2 py-1 sm:py-2 text-center"></td>
                                  </tr>
                                ) : (
                                  getInventoryState("bahan_baku_harian").rows.map(
                                    (r, idx) => (
                                      <tr
                                        key={idx}
                                        className="hover:bg-gray-50 text-gray-700"
                                      >
                                        <td className="px-2 py-1 sm:py-2 text-sm sm:text-base text-center font-semibold">
                                          {r.no}
                                        </td>

                                        {/* Nama Barang */}
                                        <td className="px-2 py-1 sm:py-2 text-sm sm:text-base min-w-[150px] sm:min-w-[200px]">
                                          <div className="relative">
                                            <div className="w-full px-2 py-1 border rounded bg-gray-50 break-words whitespace-normal">
                                              {(() => {
                                                const isLoading =
                                                  apiBahan.length === 0 &&
                                                  !r.name;
                                                const isEmpty =
                                                  !r.name && !isLoading;

                                                if (isLoading) {
                                                  return "Memuat...";
                                                }
                                                if (isEmpty) {
                                                  return "Nama Bahan";
                                                }
                                                return r.name;
                                              })()}
                                            </div>
                                          </div>
                                        </td>

                                        {/* STN Barang */}
                                        <td className="px-2 py-1 sm:py-2 text-sm sm:text-base">
                                          <div className="relative">
                                            <div className="w-full px-2 py-1 border rounded bg-gray-50">
                                              {(() => {
                                                const isLoading =
                                                  apiBahan.length === 0 &&
                                                  !r.stn;
                                                const isEmpty =
                                                  !r.stn && !isLoading;

                                                if (isLoading) {
                                                  return "Memuat...";
                                                }
                                                if (isEmpty) {
                                                  return "Stn";
                                                }
                                                return r.stn;
                                              })()}
                                            </div>
                                          </div>
                                        </td>

                                        {/* Qyt */}
                                        <td className="px-2 py-1 sm:py-2 text-sm sm:text-base min-w-[80px] sm:min-w-[100px]">
                                          <input
                                            type="text"
                                            inputMode="decimal"
                                            value={r.qty}
                                            onChange={(e) => {
                                              let raw = e.target.value;

                                              if (raw === "") {
                                                updateRowInInventory(
                                                  "bahan_baku_harian",
                                                  idx,
                                                  "qty",
                                                  ""
                                                );
                                                return;
                                              }

                                              // Hanya angka bulat atau desimal dengan satu titik di tengah (contoh: 1, 1., 1.1)
                                              if (!/^\d+(?:\.\d*)?$/.test(raw)) {
                                                return;
                                              }

                                              updateRowInInventory(
                                                "bahan_baku_harian",
                                                idx,
                                                "qty",
                                                raw
                                              );
                                            }}
                                            className="w-full min-w-[60px] px-2 py-1 border rounded cursor-pointer"
                                            placeholder="Qty"
                                          />
                                        </td>

                                        {/* Rusak */}
                                        <td className="px-2 py-1 sm:py-2 text-sm sm:text-base min-w-[80px] sm:min-w-[100px]">
                                          <input
                                            type="text"
                                            inputMode="decimal"
                                            value={r.rusak || ""}
                                            onChange={(e) => {
                                              let raw = e.target.value;
                                              const minRusak =
                                                typeof r.minRusakFromComplaint === "number"
                                                  ? r.minRusakFromComplaint
                                                  : 0;

                                              if (raw === "") {
                                                updateRowInInventory(
                                                  "bahan_baku_harian",
                                                  idx,
                                                  "rusak",
                                                  ""
                                                );
                                                return;
                                              }

                                              if (!/^\d+(?:\.\d*)?$/.test(raw)) {
                                                return;
                                              }

                                              updateRowInInventory("bahan_baku_harian", idx, "rusak", raw);
                                            }}
                                            onBlur={(e) => {
                                              const minRusak =
                                                typeof r.minRusakFromComplaint === "number"
                                                  ? r.minRusakFromComplaint
                                                  : 0;
                                              if (!(minRusak > 0)) return;

                                              const raw = e.target.value.trim();
                                              const val = parseFloat(raw || "0");
                                              if (
                                                !raw ||
                                                !Number.isFinite(val) ||
                                                val < minRusak
                                              ) {
                                                updateRowInInventory(
                                                  "bahan_baku_harian",
                                                  idx,
                                                  "rusak",
                                                  String(minRusak)
                                                );
                                              }
                                            }}
                                            className="w-full min-w-[60px] px-2 py-1 border rounded cursor-pointer"
                                            placeholder="Rusak"
                                          />
                                        </td>

                                        {/* Keterangan */}
                                        <td className="px-2 py-1 sm:py-2 text-sm sm:text-base min-w-[120px] sm:min-w-[150px]">
                                          <input
                                            value={r.keterangan}
                                            onChange={(e) =>
                                              updateRowInInventory(
                                                "bahan_baku_harian",
                                                idx,
                                                "keterangan",
                                                e.target.value
                                              )
                                            }
                                            className="w-full min-w-[100px] px-2 py-1 border rounded cursor-pointer"
                                            placeholder="Keterangan"
                                          />
                                        </td>

                                        {/* Fitur */}
                                        <td className="px-2 py-2 text-center">
                                          <button
                                            onClick={() => {
                                              updateRowInInventory(
                                                "bahan_baku_harian",
                                                idx,
                                                "qty",
                                                ""
                                              );

                                              const minRusak =
                                                typeof r.minRusakFromComplaint ===
                                                "number"
                                                  ? r.minRusakFromComplaint
                                                  : 0;
                                              if (!(minRusak > 0)) {
                                                updateRowInInventory(
                                                  "bahan_baku_harian",
                                                  idx,
                                                  "rusak",
                                                  ""
                                                );
                                              }
                                              updateRowInInventory(
                                                "bahan_baku_harian",
                                                idx,
                                                "keterangan",
                                                ""
                                              );
                                            }}
                                            className="text-blue-600 hover:text-blue-800 p-1 cursor-pointer"
                                            title="Fitur Reset Baris"
                                          >
                                            <svg
                                              className={`w-4 sm:w-5 h-4 sm:h-5`}
                                              fill="none"
                                              stroke="currentColor"
                                              viewBox="0 0 24 24"
                                            >
                                              <path
                                                strokeLinecap="round"
                                                strokeLinejoin="round"
                                                strokeWidth={2}
                                                d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                                              />
                                            </svg>
                                          </button>
                                        </td>
                                      </tr>
                                    )
                                  )
                                )}
                              </tbody>
                            </table>
                          </div>
                        </div>

                        {/* Garis Pemisah */}
                        <hr className="mb-2 sm:mb-4 mt-4 border-gray-300" />

                        {/* Tombol Fitur Bahan */}
                        <div className="mb-2 sm:mb-4 flex items-center justify-end gap-2">
                          <button
                            onClick={() => {
                              const hasData = getInventoryState(
                                "bahan_baku_harian"
                              ).rows.some(
                                (r) =>
                                  r.qty || r.rusak || r.keterangan
                              );
                              if (hasData) {
                                setConfirmationMessage(
                                  "Apakah Anda Yakin ingin Mereset isi Laporan Tabel ini?"
                                );
                                setOnConfirm(() => () => {
                                  clearInventory("bahan_baku_harian");
                                  setShowConfirmationModal(false);
                                });
                                setShowConfirmationModal(true);
                              } else {
                                clearInventory("bahan_baku_harian");
                              }
                            }}
                            className="px-3 py-1 sm:py-2 bg-gray-700 rounded-lg text-sm text-white cursor-pointer"
                          >
                            Clear
                          </button>
                        </div>

                        {/* Garis Pemisah antara tabel */}
                        <hr className="my-2 sm:my-4 md:my-6 border-gray-300" />

                        {/* Tabel Stock Opname Stock Opname Peralatan */}
                        <div className="mb-2 sm:mb-4 md:mb-6">
                          <h3 className="text-[15px] sm:text-lg mb-2 sm:mb-4 font-semibold text-blue-700">
                            🧰 Peralatan:
                          </h3>
                          <div className="bg-white text-blue-700 border-blue-600 overflow-x-auto shadow-sm">
                            <table
                              className="w-full table-auto"
                              style={{ minWidth: "800px" }}
                            >
                              <thead>
                                <tr className="text-left text-sm text-blue-700 bg-blue-200">
                                  <th
                                    rowSpan={2}
                                    className="px-2 py-1 sm:py-2 w-12 text-[13px] sm:text-[16px]  min-w-[48px] text-center border"
                                  >
                                    No
                                  </th>
                                  <th
                                    rowSpan={2}
                                    className="px-2 py-1 sm:py-2 min-w-[150px] sm:min-w-[200px] text-center border"
                                  >
                                    Nama Alat
                                  </th>
                                  <th
                                    rowSpan={2}
                                    className="px-2 py-1 sm:py-2 w-12 text-[13px] sm:text-[16px] min-w-[60px] text-center border"
                                  >
                                    Stn
                                  </th>
                                  <th
                                    colSpan={3}
                                    className="px-2 py-1 sm:py-2 text-[13px] sm:text-[16px] text-center border"
                                  >
                                    Status
                                  </th>
                                  <th
                                    rowSpan={2}
                                    className="px-2 py-1 sm:py-2 w-12 min-w-[48px] text-center border"
                                  >
                                    Aksi
                                  </th>
                                </tr>
                                <tr className="text-left text-xs sm:text-sm text-blue-700 bg-blue-200">
                                  <th className="x-2 py-1 sm:py-2 min-w-[80px] sm:min-w-[100px] text-center border">
                                    Qty
                                  </th>
                                  <th className="x-2 py-1 sm:py-2 min-w-[80px] sm:min-w-[100px] text-center border">
                                    Rusak
                                  </th>
                                  <th className="x-2 py-1 sm:py-2 min-w-[120px] sm:min-w-[150px] text-center border">
                                    Keterangan
                                  </th>
                                </tr>
                              </thead>
                              <tbody>
                                {getInventoryState("peralatan").rows.length === 0 &&
                                apiAlat.length === 0 ? (
                                  <tr className="hover:bg-gray-50 text-gray-700">
                                    <td className="px-2 py-1 sm:py-2 text-sm sm:text-base text-center font-semibold">
                                      1
                                    </td>
                                    <td className="px-2 py-1 sm:py-2 text-sm sm:text-base">
                                      <div className="relative overflow-visible">
                                        <div className="w-full px-2 py-1 border rounded bg-gray-50">
                                          Memuat...
                                        </div>
                                      </div>
                                    </td>
                                    <td className="px-2 py-1 sm:py-2 text-sm sm:text-base">
                                      <div className="relative">
                                        <div className="w-full px-2 py-1 border rounded bg-gray-50">
                                          Memuat...
                                        </div>
                                      </div>
                                    </td>
                                    <td colSpan={3} className="px-2 py-2"></td>
                                    <td className="px-2 py-1 sm:py-2 text-sm sm:text-base text-center"></td>
                                  </tr>
                                ) : (
                                  getInventoryState("peralatan").rows.map(
                                    (r, idx) => (
                                      <tr
                                        key={idx}
                                        className="hover:bg-gray-50 text-gray-700"
                                      >
                                        <td className="px-2 py-1 sm:py-2 text-sm sm:text-base text-center font-semibold">
                                          {r.no}
                                        </td>

                                        {/* Nama Barang */}
                                        <td className="px-2 py-1 sm:py-2 text-sm sm:text-base min-w-[150px] sm:min-w-[200px]">
                                          <div className="relative">
                                            <div className="w-full px-2 py-1 border rounded bg-gray-50 break-words whitespace-normal">
                                              {(() => {
                                                const isLoading =
                                                  apiAlat.length === 0 &&
                                                  !r.name;
                                                const isEmpty =
                                                  !r.name && !isLoading;

                                                if (isLoading) {
                                                  return "Memuat...";
                                                }
                                                if (isEmpty) {
                                                  return "Nama Alat";
                                                }
                                                return r.name;
                                              })()}
                                            </div>
                                          </div>
                                        </td>

                                        {/* STN Barang */}
                                        <td className="px-2 py-1 sm:py-2 text-sm sm:text-base">
                                          <div className="relative">
                                            <div className="w-full px-2 py-1 border rounded bg-gray-50">
                                              {(() => {
                                                const isLoading =
                                                  apiAlat.length === 0 &&
                                                  !r.stn;
                                                const isEmpty =
                                                  !r.stn && !isLoading;

                                                if (isLoading) {
                                                  return "Memuat...";
                                                }
                                                if (isEmpty) {
                                                  return "Stn";
                                                }
                                                return r.stn;
                                              })()}
                                            </div>
                                          </div>
                                        </td>

                                        {/* Qyt */}
                                        <td className="px-2 py-1 sm:py-2 text-sm sm:text-base min-w-[80px] sm:min-w-[100px]">
                                          <input
                                            type="text"
                                            inputMode="decimal"
                                            value={r.qty}
                                            onChange={(e) => {
                                              let raw = e.target.value;

                                              if (raw === "") {
                                                updateRowsWithCallback("peralatan", (prev) =>
                                                  prev.map((p, i) =>
                                                    i === idx
                                                      ? {
                                                          ...p,
                                                          qty: "",
                                                        }
                                                      : p
                                                  )
                                                );
                                                return;
                                              }

                                              // Hanya angka bulat atau desimal dengan satu titik di tengah (contoh: 1, 1., 1.1)
                                              if (!/^\d+(?:\.\d*)?$/.test(raw)) {
                                                return;
                                              }

                                              updateRowsWithCallback("peralatan", (prev) =>
                                                prev.map((p, i) =>
                                                  i === idx
                                                    ? {
                                                        ...p,
                                                        qty: raw,
                                                      }
                                                    : p
                                                )
                                              );
                                            }}
                                            className="w-full min-w-[60px] px-2 py-1 border rounded cursor-pointer"
                                            placeholder="Qty"
                                          />
                                        </td>


                                        {/* Rusak */}
                                        <td className="px-2 py-1 sm:py-2 text-sm sm:text-base min-w-[80px] sm:min-w-[100px]">
                                          <input
                                            type="text"
                                            inputMode="decimal"
                                            value={r.rusak || ""}
                                            onChange={(e) => {
                                              let raw = e.target.value;
                                              const minRusak =
                                                typeof r.minRusakFromComplaint === "number"
                                                  ? r.minRusakFromComplaint
                                                  : 0;

                                              if (raw === "") {
                                                updateRowsWithCallback("peralatan", (prev) =>
                                                  prev.map((p, i) =>
                                                    i === idx
                                                      ? {
                                                          ...p,
                                                          rusak: "",
                                                        }
                                                      : p
                                                  )
                                                );
                                                return;
                                              }

                                              if (!/^\d+(?:\.\d*)?$/.test(raw)) {
                                                return;
                                              }

                                              updateRowsWithCallback("peralatan", (prev) =>
                                                prev.map((p, i) =>
                                                  i === idx
                                                    ? {
                                                        ...p,
                                                        rusak: raw,
                                                      }
                                                    : p
                                                )
                                              );
                                            }}
                                            onBlur={(e) => {
                                              const minRusak =
                                                typeof r.minRusakFromComplaint === "number"
                                                  ? r.minRusakFromComplaint
                                                  : 0;
                                              if (!(minRusak > 0)) return;

                                              const raw = e.target.value.trim();
                                              const val = parseFloat(raw || "0");
                                              if (
                                                !raw ||
                                                !Number.isFinite(val) ||
                                                val < minRusak
                                              ) {
                                                updateRowsWithCallback("peralatan", (prev) =>
                                                  prev.map((p, i) =>
                                                    i === idx
                                                      ? {
                                                          ...p,
                                                          rusak: String(minRusak),
                                                        }
                                                      : p
                                                  )
                                                );
                                              }
                                            }}
                                            className="w-full min-w-[60px] px-2 py-1 border rounded cursor-pointer"
                                            placeholder="Rusak"
                                          />
                                        </td>

                                        {/* Keterangan */}
                                        <td className="px-2 py-1 sm:py-2 text-sm sm:text-base min-w-[120px] sm:min-w-[150px]">
                                          <input
                                            value={r.keterangan}
                                            onChange={(e) =>
                                              updateRowsWithCallback(
                                                "peralatan",
                                                (prev) =>
                                                  prev.map((p, i) =>
                                                    i === idx
                                                      ? {
                                                          ...p,
                                                          keterangan:
                                                            e.target.value,
                                                        }
                                                      : p
                                                  )
                                              )
                                            }
                                            className="w-full min-w-[100px] px-2 py-1 border rounded cursor-pointer"
                                            placeholder="Keterangan"
                                          />
                                        </td>

                                        {/* Fitur */}
                                        <td className="px-2 py-2 text-center">
                                          <button
                                            onClick={() => {
                                              updateRowsWithCallback(
                                                "peralatan",
                                                (prev) =>
                                                  prev.map((p, i) =>
                                                    i === idx
                                                      ? {
                                                          ...p,
                                                          qty: "",
                                                          rusak: "",
                                                          keterangan: "",
                                                        }
                                                      : p
                                                  )
                                              );
                                            }}
                                            className="text-blue-600 hover:text-blue-800 p-1 cursor-pointer"
                                            title="Fitur Reset Baris"
                                          >
                                            <svg
                                              className={`w-4 sm:w-5 h-4 sm:h-5`}
                                              fill="none"
                                              stroke="currentColor"
                                              viewBox="0 0 24 24"
                                            >
                                              <path
                                                strokeLinecap="round"
                                                strokeLinejoin="round"
                                                strokeWidth={2}
                                                d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                                              />
                                            </svg>
                                          </button>
                                        </td>
                                      </tr>
                                    )
                                  )
                                )}
                              </tbody>
                            </table>
                          </div>
                        </div>

                        {/* Garis Pemisah */}
                        <hr className="mb-2 sm:mb-4 mt-4 border-gray-300" />

                        {/* Tombol Fitur */}
                        <div className="mb-2 sm:mb-4 flex items-center justify-end gap-2">
                          <button
                            onClick={() => {
                              const hasData = getInventoryState(
                                "peralatan"
                              ).rows.some(
                                (r) =>
                                  r.qty || r.rusak || r.keterangan
                              );
                              if (hasData) {
                                setConfirmationMessage(
                                  "Apakah Anda Yakin ingin Mereset isi Laporan Tabel ini?"
                                );
                                setOnConfirm(() => () => {
                                  clearInventory("peralatan");
                                  setShowConfirmationModal(false);
                                });
                                setShowConfirmationModal(true);
                              } else {
                                clearInventory("peralatan");
                              }
                            }}
                            className="px-3 py-1 sm:py-2 bg-gray-700 rounded-lg text-sm text-white cursor-pointer"
                          >
                            Clear
                          </button>
                        </div>

                        {/* Garis Pemisah sebelum tombol simpan */}
                        <hr className="my-2 sm:my-4 md:my-6 border-gray-300" />

                        {/* Catatan untuk SO Besar */}
                        <div className="mt-2 sm:mt-6">
                          <label
                            className={`block text-sm sm:text-base font-semibold mb-2 sm:mb-4 ${
                              isBesarRutin ? "text-orange-700" : "text-red-700"
                            }`}
                          >
                            Catatan:
                          </label>
                          <textarea
                            value={getInventoryState(jenisBesar).catatan || ""}
                            onChange={(e) =>
                              setInventoryState(jenisBesar, {
                                catatan: e.target.value,
                              })
                            }
                            className={`w-full px-3 py-1 sm:py-2 bg-white border-1 ${
                              isBesarRutin
                                ? "border-orange-300 focus:ring-orange-500"
                                : "border-red-300 focus:ring-red-500"
                            } rounded min-h-[80px] text-gray-700 text-sm sm:text-base focus:outline-none focus:ring-2`}
                            placeholder="Tulis Catatan Tambahan_baku_harian di sini"
                          />
                        </div>

                        {/* Garis Pemisah sebelum tombol simpan */}
                        <hr className="my-2 sm:my-4 md:my-6 border-gray-300" />

                        {/* Tombol Simpan untuk Stock Opname Besar */}
                        <div className="p-3 flex items-center justify-between mt-0 sm:mt-3">
                          {/* Simpan Draft */}
                          {(() => {
                            const disableDraftButton =
                              loadingDraftOpnameResults ||
                              savingDraftBesar ||
                              (hasServerDraftForType(jenisBesar) &&
                                !(
                                  editingDraftBesar &&
                                  editingDraftBesar.jenis === jenisBesar
                                ));

                            return (
                              <div className="flex flex-col items-start">
                                <button
                                  disabled={disableDraftButton}
                                  onClick={async () => {
                                    if (savingDraftBesar) return;
                                    const hasDataBahan = getInventoryState(
                                      "bahan_baku_harian"
                                    ).rows.some(
                                      (r) =>
                                        r.name ||
                                        r.stn ||
                                        r.qty ||
                                        r.rusak ||
                                        r.keterangan
                                    );
                                    const hasDataAlat = getInventoryState(
                                      "peralatan"
                                    ).rows.some(
                                      (r) =>
                                        r.name ||
                                        r.stn ||
                                        r.qty ||
                                        r.rusak ||
                                        r.keterangan
                                    );
                                    const hasData = hasDataBahan || hasDataAlat;

                                    if (!hasData) {
                                      return; // Abaikan jika tabel kosong
                                    }

                                    try {
                                      setSavingDraftBesar(true);

                                      const fromDateValue =
                                        getInventoryState(jenisBesar).fromDate;
                                      if (!fromDateValue) {
                                        setWarningMessage(
                                          "Tanggal Stock Opname belum tersedia. Tunggu jadwal tersedia."
                                        );
                                        setShowWarningModal(true);
                                        setSavingDraftBesar(false);
                                        return;
                                      }

                                      // 1. Ambil stock_opname_date_id dari API (sama seperti tombol Simpan)
                                      const isCustomBesarRutin =
                                        !isBesarKhusus &&
                                        !!fromDateValue &&
                                        !(tanggalOptionsBesarRutin || []).includes(
                                          fromDateValue
                                        );

                                      const soCategoryForDate = isBesarKhusus
                                        ? "besar_khusus"
                                        : isCustomBesarRutin
                                        ? "custom_besar_rutin"
                                        : "besar_rutin";

                                      const dateRes = await fetch(
                                        `/api/stock-opname-date?so_category=${soCategoryForDate}`
                                      );
                                      const dateData = await dateRes.json();

                                      if (
                                        !dateRes.ok ||
                                        !Array.isArray(dateData?.data)
                                      ) {
                                        throw new Error(
                                          "Gagal mengambil data tanggal opname"
                                        );
                                      }

                                      const matchingDate = dateData.data.find(
                                        (d: any) => d.date === fromDateValue
                                      );

                                      if (!matchingDate) {
                                        setWarningMessage(
                                          "Tanggal periode tidak ditemukan di sistem"
                                        );
                                        setShowWarningModal(true);
                                        setSavingDraftBesar(false);
                                        return;
                                      }

                                      const stockOpnameDateId = matchingDate.id;

                                      // 2. Gabungkan rows dari bahan_baku_harian dan alat untuk items
                                      const bahan_baku_harianRows =
                                        getInventoryState("bahan_baku_harian").rows;
                                      const alatRows =
                                        getInventoryState("peralatan").rows;
                                      const allRows = [...bahan_baku_harianRows, ...alatRows];

                                      // Cek: jika ada input qty/hilang/rusak yang berakhir dengan titik di salah satu tabel, larang simpan draft
                                      const hasTrailingDotDraftBesar = allRows.some(
                                        (r) => {
                                          const v1 =
                                            typeof r.qty === "string"
                                              ? r.qty
                                              : String(r.qty || "");
                                          const v2 =
                                            typeof r.rusak === "string"
                                              ? r.rusak
                                              : String(r.rusak || "");
                                          return (
                                            v1.trim().endsWith(".") ||
                                            v2.trim().endsWith(".")
                                          );
                                        }
                                      );

                                      if (hasTrailingDotDraftBesar) {
                                        setWarningMessage(
                                          "Input Qty atau Rusak pada tabel Bahan/Alat tidak boleh diakhiri tanda titik (.). Mohon perbaiki terlebih dahulu sebelum menyimpan draft."
                                        );
                                        setShowWarningModal(true);
                                        setSavingDraftBesar(false);
                                        return;
                                      }

                                      const items = allRows
                                        .filter(
                                          (r) =>
                                            r.itemId &&
                                            r.itemId.trim() !== "" &&
                                            (r.qty ||  r.rusak)
                                        )
                                        .map((r) => ({
                                          item_id: String(r.itemId).trim(),
                                          unit_id: r.unitId
                                            ? String(r.unitId).trim() || null
                                            : null,
                                          qty: parseFloat(String(r.qty || 0)),
                                          damaged: parseFloat(String(r.rusak || 0)),
                                          description: String(
                                            r.keterangan || ""
                                          ).trim(),
                                        }));

                                      if (items.length === 0) {
                                        setWarningMessage(
                                          "Tidak ada data valid untuk disimpan (pastikan ada item dan qty atau rusak)"
                                        );
                                        setShowWarningModal(true);
                                        setSavingDraftBesar(false);
                                        return;
                                      }

                                      // 3. Untuk Besar Khusus, ambil special_category_id bila ada
                                      let specialCategoryId: string | undefined =
                                        undefined;
                                      if (isBesarKhusus) {
                                        const selectedName =
                                          getInventoryState(jenisBesar)
                                            .keteranganStockOpname || "";
                                        const selectedCat =
                                          specialCategories.find(
                                            (c) => c.name === selectedName
                                          );
                                        if (selectedCat) {
                                          specialCategoryId = String(
                                            selectedCat.id
                                          );
                                        } else {
                                          setWarningMessage(
                                            "Harap pilih Keterangan Stock Opname terlebih dahulu sebelum menyimpan draft."
                                          );
                                          setShowWarningModal(true);
                                          setSavingDraftBesar(false);
                                          return;
                                        }
                                      }

                                      // Semua validasi lolos -> baru tampilkan overlay progress khusus untuk simpan draft besar
                                      setSaveDraftJenis(
                                        isBesarRutin
                                          ? "stock opname besar rutin (draft)"
                                          : "stock opname besar khusus (draft)"
                                      );
                                      setSaveDraftStatus("loading");
                                      setSaveDraftError(undefined);
                                      setShowSaveDraftModal(true);

                                      // 4. Kirim ke API sebagai status draft (POST baru / PUT edit)
                                      const isEditingThisDraft =
                                        editingDraftBesar &&
                                        editingDraftBesar.jenis === jenisBesar;

                                      const saveUrl = isEditingThisDraft
                                        ? `/api/stock-opname?id=${editingDraftBesar.id}`
                                        : "/api/stock-opname";
                                      const saveMethod = isEditingThisDraft
                                        ? "PUT"
                                        : "POST";

                                      const saveRes = await fetch(
                                        saveUrl,
                                        {
                                          method: saveMethod,
                                          headers: {
                                            "Content-Type": "application/json",
                                          },
                                          body: JSON.stringify({
                                            stock_opname_date_id: stockOpnameDateId,
                                            opname_date: fromDateValue,
                                            opname_type:
                                              jenisBesar === "besar_rutin"
                                                ? "besar_rutin"
                                                : "besar_khusus",
                                            special_category_id: specialCategoryId,
                                            note:
                                              getInventoryState(jenisBesar)
                                                .catatan || "",
                                            items,
                                            status: "draft",
                                          }),
                                        }
                                      );

                                      const saveData = await saveRes.json();
                                      if (!saveRes.ok || !saveData.success) {
                                        throw new Error(
                                          saveData.message ||
                                            saveData.error ||
                                            "Gagal menyimpan draft stock opname"
                                        );
                                      }

                                      // Berhasil simpan draft besar: refresh daftar draft server
                                      await refreshDraftOpnameResults();

                                      if (isEditingThisDraft) {
                                        setEditingDraftBesar(null);
                                      }

                                      clearInventory("bahan_baku_harian");
                                      clearInventory("peralatan");
                                      setInventoryState("bahan_baku_harian", {
                                        fromDate: "",
                                        toDate: "",
                                        year: "",
                                      });
                                      setInventoryState("peralatan", {
                                        fromDate: "",
                                        toDate: "",
                                        year: "",
                                      });
                                      setInventoryState(jenisBesar, {
                                        fromDate: "",
                                        toDate: "",
                                        year: "",
                                        catatan: "",
                                        ...(isBesarKhusus
                                          ? {
                                              keteranganStockOpname: "",
                                            }
                                          : {}),
                                      });

                                      setSaveDraftStatus("success");
                                      setTimeout(() => {
                                        setShowSaveDraftModal(false);
                                      }, 1200);

                                      setShowConfirmationModal(false);
                                    } catch (err: any) {
                                      console.error(
                                        "Error saving draft stock opname besar:",
                                        err
                                      );
                                      setSaveDraftStatus("error");
                                      setSaveDraftError(
                                        String(err?.message || err)
                                      );
                                      setWarningMessage(
                                        err?.message ||
                                          "Gagal menyimpan draft stock opname"
                                      );
                                      setShowWarningModal(true);
                                    } finally {
                                      setSavingDraftBesar(false);
                                    }
                                  }}
                                  className={`px-4 py-1 sm:py-2 rounded text-sm sm:text-base font-semibold ${
                                    disableDraftButton
                                      ? "bg-yellow-300 text-white opacity-60 cursor-not-allowed"
                                      : "bg-yellow-500 text-white hover:bg-yellow-600 cursor-pointer"
                                  }`}
                                >
                                  Simpan Draft
                                </button>
                                {hasServerDraftForType(jenisBesar) && (
                                  <p className="mt-1 text-xs text-yellow-800">
                                    Draft untuk jenis ini sudah ada. Maksimal 1 draft
                                    per jenis.
                                  </p>
                                )}
                              </div>
                            );
                          })()}
                          <div className="flex space-x-2">
                            {/* Batal */}
                            <button
                              onClick={() => {
                                const hasDataBahan = getInventoryState(
                                  "bahan_baku_harian"
                                ).rows.some(
                                  (r) =>
                                    r.name ||
                                    r.stn ||
                                    r.qty ||
                                    r.rusak ||
                                    r.keterangan
                                );
                                const hasDataAlat = getInventoryState(
                                  "peralatan"
                                ).rows.some(
                                  (r) =>
                                    r.name ||
                                    r.stn ||
                                    r.qty ||
                                    r.rusak ||
                                    r.keterangan
                                );
                                const hasData = hasDataBahan || hasDataAlat;

                                if (!hasData) {
                                  return; // Abaikan jika form kosong
                                }

                                setConfirmationMessage(
                                  "Apakah Anda yakin ingin membatalkan laporan ini?"
                                );
                                setOnConfirm(() => () => {
                                  clearInventory("bahan_baku_harian");
                                  clearInventory("peralatan");
                                  setInventoryState(jenisBesar, {
                                    fromDate: "",
                                    toDate: "",
                                    catatan: "",
                                  });
                                  setShowConfirmationModal(false);
                                });
                                setShowConfirmationModal(true);
                              }}
                              className="px-4 py-1 sm:py-2 rounded bg-gray-200 text-gray-700 text-sm sm:text-base font-semibold cursor-pointer"
                            >
                              Batal
                            </button>
                            {/* Simpan */}
                            <button
                              disabled={(() => {
                                const state = getInventoryState(jenisBesar);
                                const fromDateValue = state.fromDate;
                                if (!fromDateValue) return true;

                                const alreadyReported = hasSuccessOpnameForDate(
                                  jenisBesar,
                                  fromDateValue
                                );

                                if (alreadyReported) return true;

                                if (isBesarRutin) {
                                  const today = new Date();
                                  const todayStr = `${today.getFullYear()}-${String(
                                    today.getMonth() + 1
                                  ).padStart(2, "0")}-${String(
                                    today.getDate()
                                  ).padStart(2, "0")}`;

                                  // Hanya boleh klik ketika hari ini sama dengan tanggal aktif (fromDate)
                                  return fromDateValue !== todayStr;
                                }

                                return false;
                              })()}
                              onClick={async () => {
                                // Untuk Besar Rutin: paksa hanya bisa simpan pada tanggal akhir bulan (hari ini == fromDate)
                                if (isBesarRutin) {
                                  const state = getInventoryState(jenisBesar);
                                  const fromDateValue = state.fromDate;

                                  if (!fromDateValue) {
                                    setWarningMessage(
                                      "Tanggal Stock Opname belum tersedia. Tunggu jadwal akhir bulan."
                                    );
                                    setShowWarningModal(true);
                                    return;
                                  }

                                  const today = new Date();
                                  const todayStr = `${today.getFullYear()}-${String(
                                    today.getMonth() + 1
                                  ).padStart(2, "0")}-${String(
                                    today.getDate()
                                  ).padStart(2, "0")}`;

                                  if (fromDateValue !== todayStr) {
                                    setWarningMessage(
                                      "Stock Opname Besar Rutin hanya bisa dilakukan pada tanggal akhir bulan sesuai jadwal."
                                    );
                                    setShowWarningModal(true);
                                    return;
                                  }
                                }

                                // Validasi tanggal: cukup pastikan tanggal SO (fromDate) sudah terisi otomatis dari jadwal
                                if (!getInventoryState(jenisBesar).fromDate) {
                                  setWarningMessage(
                                    "Harap tunggu sampai jadwal Stock Opname tersedia"
                                  );
                                  setShowWarningModal(true);
                                  return;
                                }

                                // Validasi data kosong
                                const hasDataBahan = getInventoryState(
                                  "bahan_baku_harian"
                                ).rows.some(
                                  (r) =>
                                    r.name ||
                                    r.stn ||
                                    r.qty ||
                                    r.rusak ||
                                    r.keterangan
                                );
                                const hasDataAlat = getInventoryState(
                                  "peralatan"
                                ).rows.some(
                                  (r) =>
                                    r.name ||
                                    r.stn ||
                                    r.qty ||
                                    r.rusak ||
                                    r.keterangan
                                );
                                const hasData = hasDataBahan || hasDataAlat;

                                if (!hasData) {
                                  setWarningMessage(
                                    "Data Anda kosong, tolong isi dulu laporan nya"
                                  );
                                  setShowWarningModal(true);
                                  return;
                                }

                                const df = getInventoryState(jenisBesar).fromDate;
                                const dt = getInventoryState(jenisBesar).toDate;

                                try {
                                  // 1. Ambil stock_opname_date_id dari API
                                  // Tentukan kategori SO untuk besar rutin vs custom
                                  const fromDateValue =
                                    getInventoryState(jenisBesar).fromDate;
                                  const isCustomBesarRutin =
                                    !isBesarKhusus &&
                                    !!fromDateValue &&
                                    !(tanggalOptionsBesarRutin || []).includes(
                                      fromDateValue
                                    );

                                  const soCategoryForDate = isBesarKhusus
                                    ? "besar_khusus"
                                    : isCustomBesarRutin
                                    ? "custom_besar_rutin"
                                    : "besar_rutin";

                                  const dateRes = await fetch(
                                    `/api/stock-opname-date?so_category=${soCategoryForDate}`
                                  );
                                  const dateData = await dateRes.json();

                                  if (
                                    !dateRes.ok ||
                                    !Array.isArray(dateData?.data)
                                  ) {
                                    throw new Error(
                                      "Gagal mengambil data tanggal opname"
                                    );
                                  }

                                  // Cari stock_opname_date_id berdasarkan fromDate yang dipilih user
                                  const matchingDate = dateData.data.find(
                                    (d: any) => d.date === fromDateValue
                                  );

                                  if (!matchingDate) {
                                    setWarningMessage(
                                      "Tanggal periode tidak ditemukan di sistem"
                                    );
                                    setShowWarningModal(true);
                                    return;
                                  }

                                  const stockOpnameDateId = matchingDate.id;

                                  // Untuk Besar Khusus, wajib pilih kategori khusus
                                  let specialCategoryId: string | undefined =
                                    undefined;
                                  if (isBesarKhusus) {
                                    const selectedName =
                                      getInventoryState(jenisBesar)
                                        .keteranganStockOpname || "";
                                    const selectedCat =
                                      specialCategories.find(
                                        (c) => c.name === selectedName
                                      );
                                    if (selectedCat) {
                                      specialCategoryId = String(selectedCat.id);
                                    } else {
                                      setWarningMessage(
                                        "Harap pilih Keterangan Stock Opname terlebih dahulu sebelum menyimpan."
                                      );
                                      setShowWarningModal(true);
                                      return;
                                    }
                                  }

                                  // 2. Gabungkan rows dari bahan_baku_harian dan alat
                                  const bahan_baku_harianRows =
                                    getInventoryState("bahan_baku_harian").rows;
                                  const alatRows =
                                    getInventoryState("peralatan").rows;
                                  const allRows = [...bahan_baku_harianRows, ...alatRows];

                                  // Cek: jika ada input qty/hilang/rusak yang berakhir dengan titik di salah satu tabel, larang simpan laporan
                                  const hasTrailingDotFinalBesar = allRows.some(
                                    (r) => {
                                      const v1 =
                                        typeof r.qty === "string"
                                          ? r.qty
                                          : String(r.qty || "");
                                      const v2 =
                                        typeof r.rusak === "string"
                                          ? r.rusak
                                          : String(r.rusak || "");
                                      return (
                                        v1.trim().endsWith(".") ||
                                        v2.trim().endsWith(".")
                                      );
                                    }
                                  );

                                  if (hasTrailingDotFinalBesar) {
                                    setWarningMessage(
                                      "Input Qty atau Rusak pada tabel Bahan atau Alat tidak boleh diakhiri tanda titik (.). Mohon perbaiki terlebih dahulu sebelum menyimpan laporan."
                                    );
                                    setShowWarningModal(true);
                                    return;
                                  }

                                  // 3. Siapkan items untuk API dengan validasi lengkap
                                  const items = allRows
                                    .filter(
                                      (r) =>
                                        r.itemId &&
                                        r.itemId.trim() !== "" &&
                                        (r.qty || r.rusak)
                                    )
                                    .map((r) => ({
                                      item_id: String(r.itemId).trim(),
                                      unit_id: r.unitId
                                        ? String(r.unitId).trim() || null
                                        : null,
                                      qty: parseFloat(String(r.qty || 0)),
                                      damaged: parseFloat(String(r.rusak || 0)),
                                      description: String(
                                        r.keterangan || ""
                                      ).trim(),
                                      // Kirim daftar complaint_item_ids agar backend bisa update report_status
                                      complaint_item_ids:
                                        Array.isArray(r.complaintItemIds)
                                          ? r.complaintItemIds
                                          : [],
                                    }));

                                  if (items.length === 0) {
                                    setWarningMessage(
                                      "Tidak ada data valid untuk disimpan (pastikan ada itemId dan qty/hilang/rusak)"
                                    );
                                    setShowWarningModal(true);
                                    return;
                                  }

                                  // 4. Overlay: start loading
                                  setSaveSoJenis(
                                    jenisBesar === "besar_rutin"
                                      ? "besar_rutin"
                                    : "besar_khusus"
                                  );
                                  setSaveSoStatus("loading");
                                  setSaveSoError(undefined);
                                  setShowSaveSoModal(true);

                                  // 5. POST/PUT ke API (PUT jika sedang edit draft)
                                  const isEditingThisDraftBesar =
                                    editingDraftBesar &&
                                    editingDraftBesar.jenis === jenisBesar;

                                  const saveUrlBesar = isEditingThisDraftBesar
                                    ? `/api/stock-opname?id=${editingDraftBesar.id}`
                                    : "/api/stock-opname";
                                  const saveMethodBesar = isEditingThisDraftBesar
                                    ? "PUT"
                                    : "POST";

                                  const saveRes = await fetch(saveUrlBesar, {
                                    method: saveMethodBesar,
                                    headers: {
                                      "Content-Type": "application/json",
                                    },
                                    body: JSON.stringify({
                                      stock_opname_date_id: stockOpnameDateId,
                                      opname_date: fromDateValue,
                                      // gunakan tipe normalisasi sesuai schema baru
                                      opname_type:
                                        jenisBesar === "besar_rutin"
                                          ? "besar_rutin"
                                          : "besar_khusus",
                                      special_category_id: specialCategoryId,
                                      note:
                                        getInventoryState(jenisBesar).catatan ||
                                        "",
                                      items: items,
                                      status: "success",
                                    }),
                                  });

                                  const saveData = await saveRes.json();

                                  if (!saveRes.ok || !saveData.success) {
                                    console.error("❌ API Error Response:", {
                                      status: saveRes.status,
                                      data: saveData,
                                    });
                                    const err = new Error(
                                      saveData.message ||
                                        saveData.error ||
                                        "Gagal menyimpan data"
                                    );
                                    setSaveSoStatus("error");
                                    setSaveSoError(
                                      String((err as any).message || err)
                                    );
                                    throw err;
                                  }

                                  // Setelah simpan besar sukses, update status complaint (report_status) jika ada
                                  try {
                                    const complaintIdsRaw = allRows.flatMap(
                                      (r) =>
                                        Array.isArray(r.complaintItemIds)
                                          ? r.complaintItemIds
                                          : []
                                    );
                                    const complaintIds = Array.from(
                                      new Set(
                                        complaintIdsRaw
                                          .map((id) =>
                                            id ? String(id).trim() : ""
                                          )
                                          .filter((id) => id.length > 0)
                                      )
                                    );

                                    if (complaintIds.length > 0) {
                                      await fetch(
                                        "/api/inventory-complaint-system",
                                        {
                                          method: "POST",
                                          headers: {
                                            "Content-Type":
                                              "application/json",
                                          },
                                          body: JSON.stringify({
                                            complaint_item_ids: complaintIds,
                                            report_status: "dilaporkan",
                                          }),
                                        }
                                      );
                                    }
                                  } catch (e) {
                                    console.error(
                                      "Error updating complaint report_status after SO besar:",
                                      e
                                    );
                                  }

                                  if (jenisBesar === "besar_rutin") {
                                    try {
                                      const state = getInventoryState(
                                        jenisBesar
                                      );

                                      // Ambil bulan & tahun dari tanggal SO (fromDate)
                                      const fromDateStr = state.fromDate;
                                      let monthNumber: number | null = null;
                                      let yearNumber: number | null = null;

                                      if (fromDateStr) {
                                        const d = new Date(fromDateStr);
                                        if (!isNaN(d.getTime())) {
                                          // getUTCMonth() 0-11, jadikan 1-12
                                          monthNumber = d.getUTCMonth() + 1;
                                          yearNumber = d.getUTCFullYear();
                                        }
                                      }

                                      if (
                                        monthNumber &&
                                        yearNumber &&
                                        items.length > 0
                                      ) {
                                        const summaryItems = items.map(
                                          (it) => ({
                                            item_id: it.item_id,
                                            qty: it.qty,
                                          })
                                        );

                                        await fetch(
                                          "/api/stock-summary-monthly",
                                          {
                                            method: "POST",
                                            headers: {
                                              "Content-Type":
                                                "application/json",
                                            },
                                            body: JSON.stringify({
                                              year: yearNumber,
                                              month: monthNumber,
                                              items: summaryItems,
                                              note:
                                                state.catatan || undefined,
                                            }),
                                          }
                                        );
                                      }
                                    } catch (e) {
                                      console.error(
                                        "Error calling stock-summary-monthly:",
                                        e
                                      );
                                    }
                                  }

                                  // Jika barusan mengedit draft, reset state editing
                                  if (isEditingThisDraftBesar) {
                                    setEditingDraftBesar(null);
                                  }

                                  // 6. Clear form
                                  clearInventory("bahan_baku_harian");
                                  clearInventory("peralatan");
                                  setInventoryState(jenisBesar, {
                                    fromDate: "",
                                    toDate: "",
                                    year: "",
                                    catatan: "",
                                    ...(isBesarKhusus
                                      ? {
                                          keteranganStockOpname: "",
                                        }
                                      : {}),
                                  });

                                  // 7. Refresh hasil notifikasi & daftar draft supaya langsung update
                                  await refreshOpnameResults();
                                  await refreshDraftOpnameResults();

                                  // 8. Paksa refetch status pemakaian first_stock_opname
                                  //    supaya dropdown Keterangan Stock Opname langsung terupdate
                                  setReloadFirstStockUsageKey((prev) => prev + 1);

                                  // Setelah simpan kecil sukses, reload complaint map
                                  setComplaintReloadKey((k) => k + 1);

                                  setSaveSoStatus("success");
                                  setTimeout(
                                    () => setShowSaveSoModal(false),
                                    1200
                                  );
                                } catch (error: any) {
                                  console.error("Error saving to API:", error);
                                  setWarningMessage(
                                    error.message ||
                                      "Gagal menyimpan data ke database"
                                  );
                                  setShowWarningModal(true);
                                  if (showSaveSoModal) {
                                    setSaveSoStatus("error");
                                    setSaveSoError(
                                      String(error?.message || error)
                                    );
                                  }
                                }
                              }}
                              className={`px-4 py-1 sm:py-2 rounded text-white text-sm sm:text-base font-semibold ${(() => {
                                const state = getInventoryState(jenisBesar);
                                const fromDateValue = state.fromDate;
                                if (!fromDateValue)
                                  return "bg-gray-400 cursor-not-allowed opacity-60";

                                const alreadyReported = hasSuccessOpnameForDate(
                                  jenisBesar,
                                  fromDateValue
                                );

                                if (alreadyReported)
                                  return "bg-gray-400 cursor-not-allowed opacity-60";

                                if (isBesarRutin) {
                                  const today = new Date();
                                  const todayStr = `${today.getFullYear()}-${String(
                                    today.getMonth() + 1
                                  ).padStart(2, "0")}-${String(
                                    today.getDate()
                                  ).padStart(2, "0")}`;

                                  return fromDateValue === todayStr
                                    ? "bg-orange-600 cursor-pointer"
                                    : "bg-gray-400 cursor-not-allowed opacity-60";
                                }

                                return "bg-red-600 cursor-pointer";
                              })()}`}
                            >
                              {(() => {
                                const state = getInventoryState(jenisBesar);
                                const fromDateValue = state.fromDate;
                                const alreadyReported = hasSuccessOpnameForDate(
                                  jenisBesar,
                                  fromDateValue
                                );
                                return alreadyReported ? "Sudah Laporan" : "Simpan";
                              })()}
                            </button>
                          </div>
                        </div>

                        {/* Waktu Laporan */}
                        {showSuccess && (
                          <div className="mt-2 text-sm font-semibold text-green-700 transition-opacity duration-500">
                            Laporan berhasil di kirim
                          </div>
                        )}
                      </div>
                      </>
                    );
                  }

                  
                  return (
                    <>
                      {/* Placeholder bahan_baku_harian baku / Peralatan */}
                      {(() => {
                        const datesForType = isBahan
                          ? tanggalOptionsBahan
                          : isAlat
                          ? tanggalOptionsAlat
                          : [];

                        if (!datesForType || datesForType.length === 0) {
                          return null;
                        }

                        const { activeDate, canSave } = computeActiveSoDate(
                          datesForType
                        );

                        if (!activeDate) return null;

                        // Check if today is the right day for stock opname
                        const isTodayValidDay = canSave && !!activeDate;
                        
                        // Check if already reported
                        let alreadyReported = false;
                        if (isTodayValidDay && activeDate) {
                          const currentTypeForMessage: InventoryType = isBahan
                            ? "bahan_baku_harian"
                            : "peralatan";
                          alreadyReported = hasSuccessOpnameForDate(currentTypeForMessage, activeDate);
                        }
                        
                        // If it's not the right day OR already reported, show message instead of features
                        if (!isTodayValidDay || alreadyReported) {
                          const currentTypeForMessage: InventoryType = isBahan
                            ? "bahan_baku_harian"
                            : "peralatan";

                          // If not valid day, we need to check if already reported
                          let alreadyReportedCheck = alreadyReported;
                          if (!isTodayValidDay && !alreadyReportedCheck && activeDate) {
                            alreadyReportedCheck = hasSuccessOpnameForDate(currentTypeForMessage, activeDate);
                          }

                          const soTypeLabel = isBahan
                            ? "Stock Opname Bahan Baku"
                            : "Stock Opname Peralatan";

                          // Helper format tanggal
                          const formatDate = (dateStr: string) => {
                            const d = new Date(dateStr);
                            if (isNaN(d.getTime())) return dateStr;
                            return d.toLocaleDateString("id-ID", {
                              day: "2-digit",
                              month: "long",
                              year: "numeric",
                            });
                          };

                          // Cari tanggal SO berikutnya setelah activeDate
                          let nextDateLabel: string | null = null;
                          if (datesForType && datesForType.length > 0) {
                            const sorted = [...datesForType].sort();
                            const idx = sorted.findIndex((d) => d > activeDate);
                            if (idx !== -1) {
                              nextDateLabel = formatDate(sorted[idx]);
                            }
                          }

                          let message: string | null = null;

                          if (alreadyReportedCheck) {
                            // Sudah laporan untuk tanggal ini, beri info tanggal berikutnya
                            const currentLabel = formatDate(activeDate);
                            if (nextDateLabel) {
                              message = `Anda sudah melakukan Laporan untuk tanggal ini ${currentLabel}. Untuk melakukan Laporan berikutnya di tanggal ${nextDateLabel}.`;
                            } else {
                              message = `Anda sudah melakukan Laporan untuk tanggal ini ${currentLabel}.`;
                            }
                          } else if (!canSave && activeDate) {
                            // Belum hari-nya: hari ini sebelum tanggal SO aktif berikutnya
                            const label = formatDate(activeDate);
                            message = `Untuk melakukan Laporan harus di tanggal ${label}`;
                          } else {
                            // This case shouldn't happen since we're in !isTodayValidDay || alreadyReported
                            return null;
                          }

                          if (!message) return null;

                          return (
                            <>
                              <div className={`mb-2 sm:mb-3 text-xs sm:text-sm font-medium 
                              ${isBahan ? "text-green-700 bg-green-50 border-green-400" : "text-blue-700 bg-blue-50 border-blue-400"}
                              border rounded-xl px-3 py-2`}>
                                {message}
                              </div>

                              {/* Show placeholder for both conditions: not valid day OR already reported */}
                              <div
                                className={`p-4 rounded-xl shadow-md border ${
                                  isBahan
                                    ? "border-green-400 bg-green-50"
                                    : "border-blue-400 bg-blue-50"
                                }`}
                              >
                                <h2
                                  className={`text-md sm:text-lg font-semibold mb-4 flex items-center gap-2 ${
                                    isBahan ? "text-green-700" : "text-blue-700"
                                  }`}
                                >
                                  {isBahan
                                    ? "🌿 Stock Opname Bahan Baku"
                                    : "🧰 Stock Opname Peralatan"}
                                </h2>

                                {/* Message based on condition */}
                                <div className="text-center py-8">
                                  <div className="text-gray-500 text-lg font-medium mb-2">
                                    📅
                                  </div>
                                  <div className="text-gray-600 text-base font-semibold">
                                    {alreadyReportedCheck 
                                      ? "Anda sudah melakukan Laporan untuk tanggal ini"
                                      : "Hari ini belum bisa Stock Opname"
                                    }
                                  </div>
                                  <div className="text-gray-500 text-sm mt-2">
                                    {alreadyReportedCheck 
                                      ? (isBahan 
                                          ? "Stock Opname Bahan Baku sudah dilakukan pada jadwal yang telah ditentukan"
                                          : "Stock Opname Peralatan sudah dilakukan pada jadwal yang telah ditentukan"
                                        )
                                      : (isBahan 
                                          ? "Stock Opname Bahan Baku hanya bisa dilakukan pada jadwal yang telah ditentukan"
                                          : "Stock Opname Peralatan hanya bisa dilakukan pada jadwal yang telah ditentukan"
                                        )
                                    }
                                  </div>
                                </div>
                              </div>
                            </>
                          );
                        }

                        const currentTypeForMessage: InventoryType = isBahan
                          ? "bahan_baku_harian"
                          : "peralatan";

                        const alreadyReportedStatus = hasSuccessOpnameForDate(
                          currentTypeForMessage,
                          activeDate
                        );

                        const soTypeLabel = isBahan
                          ? "Stock Opname Bahan Baku"
                          : "Stock Opname Peralatan";

                        // Helper format tanggal
                        const formatDate = (dateStr: string) => {
                          const d = new Date(dateStr);
                          if (isNaN(d.getTime())) return dateStr;
                          return d.toLocaleDateString("id-ID", {
                            day: "2-digit",
                            month: "long",
                            year: "numeric",
                          });
                        };

                        // Cari tanggal SO berikutnya setelah activeDate
                        let nextDateLabel: string | null = null;
                        if (datesForType && datesForType.length > 0) {
                          const sorted = [...datesForType].sort();
                          const idx = sorted.findIndex((d) => d > activeDate);
                          if (idx !== -1) {
                            nextDateLabel = formatDate(sorted[idx]);
                          }
                        }

                        let message: string | null = null;

                        if (alreadyReportedStatus) {
                          // Sudah laporan untuk tanggal ini, beri info tanggal berikutnya
                          const currentLabel = formatDate(activeDate);
                          if (nextDateLabel) {
                            message = `Anda sudah melakukan Laporan untuk tanggal ini ${currentLabel}. Untuk melakukan Laporan berikutnya di tanggal ${nextDateLabel}.`;
                          } else {
                            message = `Anda sudah melakukan Laporan untuk tanggal ini ${currentLabel}.`;
                          }
                        } else if (!canSave && activeDate) {
                          // Belum hari-nya: hari ini sebelum tanggal SO aktif berikutnya
                          const label = formatDate(activeDate);
                          message = `Untuk melakukan Laporan harus di tanggal ${label}`;
                        } else if (canSave && activeDate) {
                          // Sudah masuk window tanggal SO + tolerance: tampilkan sisa waktu dalam hari atau jam
                          const now = new Date();
                          const start = new Date(activeDate);
                          const end = new Date(start);
                          end.setDate(end.getDate() + toleranceDays);
                          end.setHours(23, 59, 0, 0);

                          const remainingMs = end.getTime() - now.getTime();
                          const oneDayMs = 24 * 60 * 60 * 1000;

                          const endDateLabel = formatDate(
                            end.toISOString().split("T")[0]
                          );

                          if (remainingMs > oneDayMs) {
                            // Masih lebih dari 1 hari: tampilkan tanggal akhir window
                            message = `Lakukan Laporan sebelum tanggal ${endDateLabel}`;
                          } else {
                            // Kurang dari 1 hari: tampilkan jam & tanggal terakhir
                            const endTimeLabel = end.toLocaleTimeString(
                              "id-ID",
                              {
                                hour: "2-digit",
                                minute: "2-digit",
                              }
                            );
                            message = `Lakukan Laporan sebelum jam ${endTimeLabel} tanggal ${endDateLabel}`;
                          }
                        }

                        if (!message) return null;

                        return (
                          <div className={`mb-2 sm:mb-3 text-xs sm:text-sm font-medium 
                          ${isBahan ? "text-green-700 bg-green-50 border-green-400" : "text-blue-700 bg-blue-50 border-blue-400"}
                          border rounded-xl px-3 py-2`}>
                            {message}
                          </div>
                        );
                      })()}

                    {/* Stock Opname Bahan Baku / Peralatan */}
                    {(() => {
                      const datesForType = isBahan
                        ? tanggalOptionsBahan
                        : isAlat
                        ? tanggalOptionsAlat
                        : [];

                      if (!datesForType || datesForType.length === 0) {
                        return null;
                      }

                      const { activeDate, canSave } = computeActiveSoDate(
                        datesForType
                      );

                      if (!activeDate) return null;

                      // Check if today is the right day for stock opname
                      const isTodayValidDay = canSave && !!activeDate;
                      let alreadyReported = false;
                      
                      // Check if already reported
                      if (isTodayValidDay && activeDate) {
                        const currentTypeForMessage: InventoryType = isBahan
                          ? "bahan_baku_harian"
                          : "peralatan";
                        alreadyReported = hasSuccessOpnameForDate(currentTypeForMessage, activeDate);
                      }
                      
                      // Only show table if it's the right day AND not already reported
                      if (!isTodayValidDay || alreadyReported) {
                        return null;
                      }

                      return (
                    <div
                      className={`p-4 rounded-xl shadow-md border ${
                        isBahan
                          ? "border-green-400 bg-green-50"
                          : "border-blue-400 bg-blue-50"
                      }`}
                    >
                      <h2
                        className={`text-md sm:text-lg font-semibold mb-2 sm:mb-4 flex items-center gap-2 ${
                          isBahan ? "text-green-700" : "text-blue-700"
                        }`}
                      >
                        {isBahan
                          ? "🌿 Stock Opname Bahan Baku"
                          : "🧰 Stock Opname Peralatan"}
                      </h2>

                      <hr className="my-2 sm:my-4 border-gray-300" />

                      {/* === Form Periode*/}
                      <div className="mb-4 flex flex-wrap items-center gap-1 sm:gap-3">
                        <label className="text-sm sm:text-base font-semibold text-gray-800">
                          Periode Tanggal:
                        </label>

                        {(() => {
                          const datesForType =
                            currentType === "bahan_baku_harian"
                              ? tanggalOptionsBahan
                              : currentType === "peralatan"
                              ? tanggalOptionsAlat
                              : [];

                          const { activeDate, canSave } = computeActiveSoDate(
                            datesForType
                          );

                          // Simpan ke state fromDate supaya handler lain tetap pakai nilai yang sama
                          if (activeDate && fromDate !== activeDate) {
                            setFromDate(activeDate);
                          }

                          let displayText = "";
                          if (isLoadingTanggal) {
                            displayText = "Memuat tanggal...";
                          } else if (!datesForType || datesForType.length === 0) {
                            displayText = "Tidak ada jadwal";
                          } else if (!activeDate) {
                            displayText = "Menunggu jadwal berikutnya";
                          } else {
                            const d = new Date(activeDate);
                            if (!isNaN(d.getTime())) {
                              // Hanya tampilkan tanggal (hari) saja
                              const day = d.getDate();
                              displayText = String(day).padStart(2, "0");
                            } else {
                              displayText = activeDate;
                            }
                          }

                          return (
                            <div className="inline-flex px-3 py-1 sm:py-[6px] border text-gray-600 font-semibold text-sm sm:text-base rounded bg-gray-50">
                              {displayText}
                            </div>
                          );
                        })()}

                        {(() => {
                          const now = new Date();
                          const monthNames = [
                            "Januari",
                            "Februari",
                            "Maret",
                            "April",
                            "Mei",
                            "Juni",
                            "Juli",
                            "Agustus",
                            "September",
                            "Oktober",
                            "November",
                            "Desember",
                          ];
                          const monthLabel = monthNames[now.getMonth()];
                          const yearLabel = now.getFullYear();

                          return (
                            <>
                              <div className="px-3 py-1 sm:py-[6px] border text-gray-600 font-semibold text-sm sm:text-base rounded bg-gray-50 min-w-[110px] text-center">
                                {monthLabel}
                              </div>
                              <div className="px-3 py-1 sm:py-[6px] border text-gray-600 font-semibold text-sm sm:text-base rounded w-24 text-center bg-gray-50">
                                {yearLabel}
                              </div>
                            </>
                          );
                        })()}
                      </div>

                      {/* Garis Pemisah */}
                      <hr className="my-2 sm:my-4 border-gray-300" />

                      {/* Tombol Fitur */}
                      <div className="mb-2 sm:mb-4 flex items-center justify-end gap-2">
                        <button
                          onClick={() => {
                            const hasData = rows.some(
                              (r) =>
                                r.qty ||  r.rusak || r.keterangan
                            );
                            const type = currentType || "bahan_baku_harian";
                            if (hasData) {
                              setConfirmationMessage(
                                "Apakah Anda yakin ingin membersihkan tabel ini?"
                              );
                              setOnConfirm(() => () => {
                                clearInventory(type);
                                setShowConfirmationModal(false);
                              });
                              setShowConfirmationModal(true);
                            } else {
                              clearInventory(type);
                            }
                          }}
                          className="px-3 py-1 sm:py-2 bg-gray-700 rounded-lg text-sm text-white cursor-pointer"
                        >
                          Clear
                        </button>
                      </div>

                      {/* === Tabel Laporan Stock Opname Alat/Bahan Baku === */}
                      <div
                        className={`bg-white border ${
                          isBahan
                            ? "text-green-700 bg-green-200 border-green-600"
                            : "text-blue-700 bg-blue-200 border-blue-600"
                        } overflow-x-auto shadow-sm`}
                      >
                        <table
                          className="w-full table-auto "
                          style={{ minWidth: "800px" }}
                        >
                          <thead>
                            <tr className="text-left">
                              <th
                                rowSpan={2}
                                className="px-2 py-1 sm:py-2 w-12 text-[13px] sm:text-[16px] min-w-[48px] text-center border"
                              >
                                No
                              </th>
                              <th
                                rowSpan={2}
                                className="px-2 py-1 sm:py-2 w-12 text-[13px] sm:text-[16px] min-w-[150px] sm:min-w-[200px] text-center border"
                              >
                                Nama{" "}
                                {isBahan ? "Bahan" : "Alat"}
                              </th>
                              <th
                                rowSpan={2}
                                className="px-2 py-1 sm:py-2 w-12 text-[13px] sm:text-[16px] min-w-[60px] text-center border"
                              >
                                Stn
                              </th>
                              <th
                                colSpan={3}
                                className="px-2 py-1 sm:py-2 text-[13px] sm:text-[16px] text-center border"
                              >
                                Status
                              </th>
                              <th
                                rowSpan={2}
                                className="px-2 py-1 sm:py-2 w-12 min-w-[48px] text-[13px] sm:text-[16px] text-center border"
                              >
                                Aksi
                              </th>
                            </tr>
                            <tr
                              className={`text-left text-xs sm:text-sm ${
                                isBahan
                                  ? "text-green-700 bg-green-200 border-green-600"
                                  : "text-blue-700 bg-blue-200 border-blue-600"
                              }`}
                            >
                              <th className="px-2 py-1 sm:py-2 min-w-[80px] sm:min-w-[100px] text-center border">
                                Qty
                              </th>
                              <th className="px-2 py-1 sm:py-2 min-w-[80px] sm:min-w-[100px] text-center border">
                                Rusak
                              </th>
                              <th className="px-2 py-1 sm:py-2 min-w-[120px] sm:min-w-[150px] text-center border">
                                Keterangan
                              </th>
                            </tr>
                          </thead>
                          <tbody>
                            {rows.map((r, idx) => (
                              <tr
                                key={idx}
                                className=" hover:bg-gray-50 text-gray-700"
                              >
                                {/* Nomor tabel */}
                                <td className="px-2 py-1 sm:py-2 text-sm sm:text-base text-center font-semibold">
                                  {r.no}
                                </td>

                                {/* Nama Barang */}
                                <td className="px-2 py-1 sm:py-2 text-sm sm:text-base min-w-[150px] sm:min-w-[200px]">
                                  <div className="relative">
                                    <div className="w-full px-2 py-1 border rounded bg-gray-50 break-words whitespace-normal">
                                      {(() => {
                                        const type = currentType || "bahan_baku_harian";
                                        const apiData =
                                          type === "bahan_baku_harian" ? apiBahan : apiAlat;
                                        const isLoading =
                                          apiData.length === 0 && !r.name;
                                        const isEmpty = !r.name && !isLoading;

                                        if (isLoading) {
                                          return "Memuat...";
                                        }
                                        if (isEmpty) {
                                          return `Nama ${
                                            type === "bahan_baku_harian" ? "Bahan" : "Alat"
                                          }`;
                                        }
                                        return r.name;
                                      })()}
                                    </div>
                                  </div>
                                </td>

                                {/* Stn Barang */}
                                <td className="px-2 py-1 sm:py-2 text-sm sm:text-base">
                                  <div className="relative">
                                    <div className="w-full px-2 py-1 border rounded bg-gray-50">
                                      {(() => {
                                        const type = currentType || "bahan_baku_harian";
                                        const apiData =
                                          type === "bahan_baku_harian" ? apiBahan : apiAlat;
                                        const isLoading =
                                          apiData.length === 0 && !r.stn;
                                        const isEmpty = !r.stn && !isLoading;

                                        if (isLoading) {
                                          return "Memuat...";
                                        }
                                        if (isEmpty) {
                                          return "Stn";
                                        }
                                        return r.stn;
                                      })()}
                                    </div>
                                  </div>
                                </td>

                                {/* Qty Barang */}
                                <td className="px-2 py-1 sm:py-2 text-sm sm:text-base min-w-[80px] sm:min-w-[100px]">
                                  <input
                                    type="text"
                                    inputMode="decimal"
                                    value={r.qty}
                                    onChange={(e) => {
                                      let raw = e.target.value;

                                      // Boleh kosong (untuk hapus input)
                                      if (raw === "") {
                                        setRows((prev) =>
                                          prev.map((p, i) =>
                                            i === idx ? { ...p, qty: "" } : p
                                          )
                                        );
                                        return;
                                      }

                                      // Hanya izinkan angka bulat atau desimal dengan satu titik (contoh: 1 atau 1.1 atau 1.)
                                      // Tidak boleh diawali titik (".1") dan tidak boleh ada huruf/simbol lain
                                      if (!/^\d+(?:\.\d*)?$/.test(raw)) {
                                        return;
                                      }

                                      setRows((prev) =>
                                        prev.map((p, i) =>
                                          i === idx ? { ...p, qty: raw } : p
                                        )
                                      );
                                    }}
                                    className="w-full min-w-[60px] px-2 py-1 border rounded text-gray-700 cursor-pointer"
                                    placeholder="Qty"
                                  />
                                </td>


                                {/* Rusak Barang */}
                                <td className="px-2 py-1 sm:py-2 text-sm sm:text-base min-w-[80px] sm:min-w-[100px]">
                                  <input
                                    type="text"
                                    inputMode="decimal"
                                    value={r.rusak || ""}
                                    onChange={(e) => {
                                      let raw = e.target.value;
                                      const minRusak =
                                        typeof r.minRusakFromComplaint === "number"
                                          ? r.minRusakFromComplaint
                                          : 0;

                                      if (raw === "") {
                                        setRows((prev) =>
                                          prev.map((p, i) =>
                                            i === idx
                                              ? { ...p, rusak: "" }
                                              : p
                                          )
                                        );
                                        return;
                                      }

                                      // Sama seperti Qty: hanya angka bulat atau desimal dengan satu titik di tengah
                                      if (!/^\d+(?:\.\d*)?$/.test(raw)) {
                                        return;
                                      }

                                      setRows((prev) =>
                                        prev.map((p, i) =>
                                          i === idx ? { ...p, rusak: raw } : p
                                        )
                                      );
                                    }}
                                    onBlur={(e) => {
                                      const minRusak =
                                        typeof r.minRusakFromComplaint === "number"
                                          ? r.minRusakFromComplaint
                                          : 0;
                                      if (!(minRusak > 0)) return;

                                      const raw = e.target.value.trim();
                                      const val = parseFloat(raw || "0");
                                      if (
                                        !raw ||
                                        !Number.isFinite(val) ||
                                        val < minRusak
                                      ) {
                                        setRows((prev) =>
                                          prev.map((p, i) =>
                                            i === idx
                                              ? { ...p, rusak: String(minRusak) }
                                              : p
                                          )
                                        );
                                      }
                                    }}
                                    className="w-full min-w-[60px] px-2 py-1 border rounded cursor-pointer"
                                    placeholder="Rusak"
                                  />
                                </td>

                                {/* Keterangan */}
                                <td className="px-2 py-1 sm:py-2 text-sm sm:text-base min-w-[120px] sm:min-w-[150px]">
                                  <input
                                    value={r.keterangan}
                                    onChange={(e) =>
                                      setRows((prev) =>
                                        prev.map((p, i) =>
                                          i === idx
                                            ? {
                                                ...p,
                                                keterangan: e.target.value,
                                              }
                                            : p
                                        )
                                      )
                                    }
                                    className="w-full min-w-[100px] px-2 py-1 border rounded text-gray-700 cursor-pointer"
                                    placeholder={`Keterangan`}
                                  />
                                </td>

                                {/* Reset Inputan */}
                                <td className="px-2 py-2 text-center">
                                  <button
                                    onClick={() => {
                                      const minRusak =
                                        typeof r.minRusakFromComplaint === "number"
                                          ? r.minRusakFromComplaint
                                          : 0;
                                      setRows((prev) =>
                                        prev.map((p, i) => {
                                          if (i !== idx) return p;
                                          return {
                                            ...p,
                                            qty: "",
                                            rusak:
                                              minRusak > 0
                                                ? String(minRusak)
                                                : "",
                                            keterangan: "",
                                          };
                                        })
                                      );
                                    }}
                                    className="text-blue-600 hover:text-blue-800 p-1 cursor-pointer"
                                    title="Fitur Reset Baris"
                                  >
                                    <svg
                                      className={`w-4 sm:w-5 h-4 sm:h-5`}
                                      fill="none"
                                      stroke="currentColor"
                                      viewBox="0 0 24 24"
                                    >
                                      <path
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        strokeWidth={2}
                                        d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                                      />
                                    </svg>
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>

                      {/* Garis Pemisah */}
                      <hr className="my-4 border-gray-300" />

                      {/* Catatan */}
                      <div className="mt-4">
                        <label
                          className={`block text-sm sm:text-base font-semibold mb-4 ${
                            isBahan ? "text-green-700" : "text-blue-700"
                          }`}
                        >
                          Catatan:
                        </label>
                        <textarea
                          value={currentState.catatan || ""}
                          onChange={(e) =>
                            setInventoryState(currentType || "bahan_baku_harian", {
                              catatan: e.target.value,
                            })
                          }
                          className={`w-full px-3 py-1 sm:py-2 bg-white border-1 ${
                            isBahan ? "border-green-600" : "border-blue-600"
                          } rounded min-h-[80px] text-gray-700 focus:outline-none focus:ring-2 focus:ring-${
                            isBahan ? "green-500" : "blue-500"
                          } text-sm sm:text-base`}
                          placeholder="Tulis Catatan Tambahan_baku_harian di sini"
                        />
                      </div>

                      {/* === Tombol Untuk Simpan === */}
                      <div className="p-3 border-t flex items-center justify-between mt-3">
                        {/* Simpan Draft */}
                        {(() => {
                          const typeForDraft: InventoryType = currentType || "bahan_baku_harian";
                          const disableDraftButton =
                            loadingDraftOpnameResults ||
                            savingDraftSmall ||
                            (hasServerDraftForType(typeForDraft) &&
                              !(
                                editingDraftSmall &&
                                editingDraftSmall.type === typeForDraft
                              ));

                          const handleSaveDraft = async () => {
                            if (savingDraftSmall) return;
                            const hasData = rows.some(
                              (r) => r.name || r.stn || r.qty || r.keterangan
                            );
                            if (!hasData) {
                              return; // Abaikan jika tabel kosong
                            }

                            try {
                              // Tampilkan overlay progress khusus untuk simpan draft
                              setSaveDraftJenis(
                                typeForDraft === "bahan_baku_harian"
                                  ? "bahan_baku_harian baku (draft)"
                                  : "peralatan (draft)"
                              );
                              setSaveDraftStatus("loading");
                              setSaveDraftError(undefined);
                              setShowSaveDraftModal(true);

                              const type = typeForDraft;
                              const state = getInventoryState(type);
                              const fromDateValue = state.fromDate;

                              if (!fromDateValue) {
                                setWarningMessage(
                                  "Tanggal Stock Opname belum tersedia. Tunggu jadwal tersedia."
                                );
                                setShowWarningModal(true);
                                return;
                              }

                              // 1. Ambil stock_opname_date_id dari API (sama seperti tombol Simpan)
                              const isBahanType = type === "bahan_baku_harian";
                              const defaultDates = isBahanType
                                ? tanggalOptionsBahan || []
                                : tanggalOptionsAlat || [];
                              const isCustom =
                                !!fromDateValue &&
                                !defaultDates.includes(fromDateValue);

                              const soCategoryForDate = isBahanType
                                ? isCustom
                                  ? "custom_bahan_baku_harian_baku"
                                  : "bahan_baku_harian_baku"
                                : isCustom
                                ? "custom_peralatan"
                                : "peralatan";

                              const dateRes = await fetch(
                                `/api/stock-opname-date?so_category=${soCategoryForDate}`
                              );
                              const dateData = await dateRes.json();

                              if (!dateRes.ok || !Array.isArray(dateData?.data)) {
                                throw new Error("Gagal mengambil data tanggal opname");
                              }

                              const matchingDate = dateData.data.find(
                                (d: any) => d.date === fromDateValue
                              );

                              if (!matchingDate) {
                                setWarningMessage(
                                  "Tanggal periode tidak ditemukan di sistem"
                                );
                                setShowWarningModal(true);
                                return;
                              }

                              const stockOpnameDateId = matchingDate.id;

                              // Cek: jika ada input qty/hilang/rusak yang berakhir dengan titik, larang simpan
                              const hasTrailingDotDraft = rows.some((r) => {
                                const v1 = typeof r.qty === "string" ? r.qty : String(r.qty || "");
                                const v2 = typeof r.rusak === "string" ? r.rusak : String(r.rusak || "");
                                return (
                                  v1.trim().endsWith(".") ||
                                  v2.trim().endsWith(".") 
                                );
                              });

                              if (hasTrailingDotDraft) {
                                setWarningMessage(
                                  "Input Qty atau Rusak tidak boleh diakhiri tanda titik (.). Mohon perbaiki terlebih dahulu sebelum menyimpan draft."
                                );
                                setShowWarningModal(true);
                                setSaveDraftStatus("error");
                                setSaveDraftError(
                                  "Terdapat nilai yang diakhiri titik pada kolom Qty atau Rusak."
                                );
                                setShowSaveDraftModal(false);
                                return;
                              }

                              // 2. Siapkan items dari rows tabel aktif
                              const items = rows
                                .filter(
                                  (r) =>
                                    r.itemId &&
                                    r.itemId.trim() !== "" &&
                                    (r.qty ||  r.rusak)
                                )
                                .map((r) => ({
                                  item_id: String(r.itemId).trim(),
                                  unit_id: r.unitId
                                    ? String(r.unitId).trim() || null
                                    : null,
                                  qty: parseFloat(String(r.qty || 0)),
                                  damaged: parseFloat(String(r.rusak || 0)),
                                  description: String(r.keterangan || "").trim(),
                                }));

                              if (items.length === 0) {
                                setWarningMessage(
                                  "Tidak ada data valid untuk disimpan (pastikan ada itemId dan qty atau rusak)"
                                );
                                setShowWarningModal(true);
                                return;
                              }

                              const opnameTypeForApi = isBahanType
                                ? "bahan_baku_harian_baku"
                                : "peralatan";

                              const isEditingThisDraft =
                                editingDraftSmall &&
                                editingDraftSmall.type === typeForDraft;

                              const saveUrl = isEditingThisDraft
                                ? `/api/stock-opname?id=${editingDraftSmall.id}`
                                : "/api/stock-opname";
                              const saveMethod = isEditingThisDraft
                                ? "PUT"
                                : "POST";

                              const saveRes = await fetch(saveUrl, {
                                method: saveMethod,
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({
                                  stock_opname_date_id: stockOpnameDateId,
                                  opname_date: fromDateValue,
                                  opname_type: opnameTypeForApi,
                                  note: state.catatan || "",
                                  items,
                                  status: "draft",
                                }),
                              });

                              const saveData = await saveRes.json();
                              if (!saveRes.ok || !saveData.success) {
                                throw new Error(
                                  saveData.message ||
                                    saveData.error ||
                                    "Gagal menyimpan draft stock opname"
                                );
                              }

                              await refreshDraftOpnameResults();

                              // Jika barusan mengedit draft kecil, reset state editing
                              if (
                                editingDraftSmall &&
                                editingDraftSmall.type === typeForDraft
                              ) {
                                setEditingDraftSmall(null);
                              }

                              clearInventory(type);
                              setInventoryState(type, {
                                fromDate: "",
                                toDate: "",
                                catatan: "",
                              });

                              setSaveDraftStatus("success");
                              setTimeout(() => {
                                setShowSaveDraftModal(false);
                              }, 1200);
                            } catch (err: any) {
                              console.error("Error saving draft stock opname:", err);
                              setSaveDraftStatus("error");
                              setSaveDraftError(String(err?.message || err));
                              setWarningMessage(
                                err?.message || "Gagal menyimpan draft stock opname"
                              );
                              setShowWarningModal(true);
                            } finally {
                              setSavingDraftSmall(false);
                            }
                          };
                          return (
                            <div className="flex flex-col items-start">
                              <button
                                disabled={disableDraftButton}
                                onClick={handleSaveDraft}
                                className={`px-4 py-1 sm:py-2 rounded text-sm sm:text-base font-semibold ${
                                  disableDraftButton
                                    ? "bg-yellow-300 text-white opacity-60 cursor-not-allowed"
                                    : "bg-yellow-500 text-white hover:bg-yellow-600 cursor-pointer"
                                }`}
                              >
                                Simpan Draft
                              </button>
                              {hasServerDraftForType(typeForDraft) && (
                                <p className="mt-1 text-xs text-yellow-800">
                                  Anda sudah Menyimpan Draft untuk Laporan ini. Maksimal 1 draft.
                                </p>
                              )}
                            </div>
                          );
                        })()}
                        <div className="flex space-x-2">
                          {/* Batal */}
                          <button
                            onClick={() => {
                              const hasData = rows.some(
                                (r) =>
                                  r.name ||
                                  r.stn ||
                                  r.qty ||
                                  r.rusak ||
                                  r.keterangan
                              );
                              if (!hasData) {
                                return; // Abaikan jika form kosong
                              }

                              setConfirmationMessage(
                                "Apakah Anda yakin ingin membatalkan laporan ini?"
                              );
                              setOnConfirm(() => () => {
                                const type = currentType || "bahan_baku_harian";
                                clearInventory(type);
                                setInventoryState(type, {
                                  fromDate: "",
                                  toDate: "",
                                  catatan: "",
                                });
                                setShowConfirmationModal(false);
                              });
                              setShowConfirmationModal(true);
                            }}
                            className="px-4 py-1 sm:py-2 rounded bg-gray-200 text-gray-700 text-sm sm:text-base font-semibold cursor-pointer"
                          >
                            Batal
                          </button>

                          {/* Simpan */}
                          <button
                            disabled={(() => {
                              // Gunakan flag isBahan / isAlat untuk menentukan kategori saat ini
                              const datesForType = isBahan
                                ? tanggalOptionsBahan
                                : isAlat
                                ? tanggalOptionsAlat
                                : [];
                              const { activeDate, canSave } = computeActiveSoDate(
                                datesForType
                              );
                              if (!canSave || !activeDate) return true;

                              const currentTypeForButton: InventoryType = isBahan
                                ? "bahan_baku_harian"
                                : "peralatan";

                              const alreadyReported = hasSuccessOpnameForDate(
                                currentTypeForButton,
                                activeDate
                              );

                              return alreadyReported;
                            })()}
                            onClick={async () => {
                              // Tentukan tipe saat ini (bahan_baku_harian / alat) lalu hitung tanggal aktif berdasarkan kategori + tolerance
                              let currentType: InventoryType | null = null;
                              if (isBahan) currentType = "bahan_baku_harian";
                              else if (isAlat) currentType = "peralatan";
                              else if (isBesarRutin)
                                currentType = "besar_rutin";
                              else if (isBesarKhusus)
                                currentType = "besar_khusus";

                              const datesForType =
                                currentType === "bahan_baku_harian"
                                  ? tanggalOptionsBahan
                                  : currentType === "peralatan"
                                  ? tanggalOptionsAlat
                                  : [];

                              const { activeDate, canSave } =
                                computeActiveSoDate(datesForType);

                              if (!activeDate || !canSave) {
                                setWarningMessage(
                                  "Belum masuk tanggal Stock Opname untuk kategori ini"
                                );
                                setShowWarningModal(true);
                                return;
                              }

                              const effectiveFromDate = activeDate;

                              // Validasi data kosong
                              const hasData = rows.some(
                                (r) =>
                                  r.name ||
                                  r.stn ||
                                  r.qty ||
                                  r.rusak ||
                                  r.keterangan
                              );
                              if (!hasData) {
                                setWarningMessage(
                                  "Data Anda kosong, tolong isi dulu laporan nya"
                                );
                                setShowWarningModal(true);
                                return;
                              }

                              const df = fromDate;
                              const dt = toDate;

                              // Untuk Bahan dan Alat, simpan ke API
                              if (
                                currentType === "bahan_baku_harian" ||
                                currentType === "peralatan"
                              ) {
                                try {
                                  // 1. Ambil stock_opname_date_id dari API
                                  const isBahanType = currentType === "bahan_baku_harian";
                                  const fromDateValue = effectiveFromDate;

                                  const defaultDates = isBahanType
                                    ? tanggalOptionsBahan || []
                                    : tanggalOptionsAlat || [];
                                  const isCustom =
                                    !!fromDateValue &&
                                    !defaultDates.includes(fromDateValue);

                                  const soCategoryForDate = isBahanType
                                    ? isCustom
                                      ? "custom_bahan_baku_harian_baku"
                                      : "bahan_baku_harian_baku"
                                    : isCustom
                                    ? "custom_peralatan"
                                    : "peralatan";

                                  const dateRes = await fetch(
                                    `/api/stock-opname-date?so_category=${soCategoryForDate}`
                                  );
                                  const dateData = await dateRes.json();

                                  if (
                                    !dateRes.ok ||
                                    !Array.isArray(dateData?.data)
                                  ) {
                                    throw new Error(
                                      "Gagal mengambil data tanggal opname"
                                    );
                                  }

                                  // Cari stock_opname_date_id berdasarkan fromDate yang dipilih user
                                  const matchingDate = dateData.data.find(
                                    (d: any) => d.date === fromDateValue
                                  );

                                  if (!matchingDate) {
                                    setWarningMessage(
                                      "Tanggal periode tidak ditemukan di sistem"
                                    );
                                    setShowWarningModal(true);
                                    return;
                                  }

                                  const stockOpnameDateId = matchingDate.id;

                                  // Cek: blokir Simpan jika ada nilai yang diakhiri titik pada kolom Qty/Hilang/Rusak
                                  const hasTrailingDotFinal = rows.some((r) => {
                                    const v1 =
                                      typeof r.qty === "string"
                                        ? r.qty
                                        : String(r.qty || "");
                                    const v2 =
                                      typeof r.rusak === "string"
                                        ? r.rusak
                                        : String(r.rusak || "");
                                    return (
                                      v1.trim().endsWith(".") ||
                                      v2.trim().endsWith(".")
                                    );
                                  });

                                  if (hasTrailingDotFinal) {
                                    setWarningMessage(
                                      "Input Qty atau Rusak tidak boleh diakhiri tanda titik (.). Mohon perbaiki terlebih dahulu sebelum menyimpan laporan."
                                    );
                                    setShowWarningModal(true);
                                    if (showSaveSoModal) {
                                      setSaveSoStatus("error");
                                      setSaveSoError(
                                        "Terdapat nilai yang diakhiri titik pada kolom Qty atau Rusak."
                                      );
                                    }
                                    return;
                                  }

                                  // 2. Siapkan items untuk API dengan validasi lengkap
                                  const items = rows
                                    .filter(
                                      (r) =>
                                        r.itemId &&
                                        r.itemId.trim() !== "" &&
                                        (r.qty || r.rusak)
                                    )
                                    .map((r) => {
                                      // Pastikan item_id adalah string UUID yang valid
                                      const itemId = String(
                                        r.itemId || ""
                                      ).trim();
                                      if (!itemId) {
                                        console.error(
                                          "Missing itemId for row:",
                                          r
                                        );
                                        return null;
                                      }

                                      // Pastikan unit_id adalah string UUID atau null
                                      const unitId = r.unitId
                                        ? String(r.unitId).trim() || null
                                        : null;

                                      // Konversi numeric dengan validasi
                                      const qty = parseFloat(
                                        String(r.qty || 0)
                                      );


                                      const damaged = parseFloat(
                                        String(r.rusak || 0)
                                      );

                                      return {
                                        item_id: itemId,
                                        unit_id: unitId,
                                        qty: isNaN(qty) ? 0 : qty,
                                        damaged: isNaN(damaged) ? 0 : damaged,
                                        description: String(
                                          r.keterangan || ""
                                        ).trim(),
                                        // Kirim daftar complaint_item_ids agar backend bisa update report_status
                                        complaint_item_ids:
                                          Array.isArray(r.complaintItemIds)
                                            ? r.complaintItemIds
                                            : [],
                                      };
                                    })
                                    .filter((item) => item !== null) as Array<{
                                    item_id: string;
                                    unit_id: string | null;
                                    qty: number;
                                    damaged: number;
                                    description: string;
                                  }>;

                                  if (items.length === 0) {
                                    setWarningMessage(
                                      "Tidak ada data valid untuk disimpan (pastikan ada itemId dan Qty atau Rusak)"
                                    );
                                    setShowWarningModal(true);
                                    return;
                                  }

                                  // Log data yang akan dikirim untuk debugging
                                  // console.log("📤 Sending stock opname data:", {
                                  //   stock_opname_date_id: stockOpnameDateId,
                                  //   opname_type:
                                  //     currentType === "bahan_baku_harian"
                                  //       ? "bahan_baku_harian_baku"
                                  //       : "peralatan",
                                  //   items_count: items.length,
                                  //   items: items.map((item) => ({
                                  //     item_id: item.item_id,
                                  //     unit_id: item.unit_id,
                                  //     qty: item.qty,
                                  //     damaged: item.damaged,
                                  //   })),
                                  // });

                                  // 4. Overlay: start loading
                                  setSaveSoJenis(
                                    currentType === "bahan_baku_harian"
                                      ? "bahan_baku_harian baku"
                                      : "peralatan"
                                  );
                                  setSaveSoStatus("loading");
                                  setSaveSoError(undefined);
                                  setShowSaveSoModal(true);

                                  // 5. POST/PUT ke API (PUT jika sedang edit draft)
                                  const isEditingThisDraftSmall =
                                    editingDraftSmall &&
                                    editingDraftSmall.type === currentType;

                                  const saveUrlSmall = isEditingThisDraftSmall
                                    ? `/api/stock-opname?id=${editingDraftSmall.id}`
                                    : "/api/stock-opname";
                                  const saveMethodSmall = isEditingThisDraftSmall
                                    ? "PUT"
                                    : "POST";

                                  const saveRes = await fetch(saveUrlSmall, {
                                    method: saveMethodSmall,
                                    headers: {
                                      "Content-Type": "application/json",
                                    },
                                    body: JSON.stringify({
                                      stock_opname_date_id: stockOpnameDateId,
                                      opname_date: fromDateValue,
                                      opname_type:
                                        currentType === "bahan_baku_harian"
                                          ? "bahan_baku_harian_baku"
                                          : "peralatan",
                                      note: currentState.catatan || "",
                                      items: items,
                                      status: "success",
                                    }),
                                  });

                                  const saveData = await saveRes.json();

                                  if (!saveRes.ok || !saveData.success) {
                                    console.error("❌ API Error Response:", {
                                      status: saveRes.status,
                                      data: saveData,
                                    });
                                    const err = new Error(
                                      saveData.message ||
                                        saveData.error ||
                                        "Gagal menyimpan data"
                                    );
                                    setSaveSoStatus("error");
                                    setSaveSoError(
                                      String((err as any).message || err)
                                    );
                                    throw err;
                                  }

                                  // Setelah simpan SO kecil (1 tabel) sukses, update status complaint jika ada
                                  try {
                                    const complaintIdsRaw = rows.flatMap((r) =>
                                      Array.isArray(r.complaintItemIds)
                                        ? r.complaintItemIds
                                        : []
                                    );
                                    const complaintIds = Array.from(
                                      new Set(
                                        complaintIdsRaw
                                          .map((id) =>
                                            id ? String(id).trim() : ""
                                          )
                                          .filter((id) => id.length > 0)
                                      )
                                    );

                                    if (complaintIds.length > 0) {
                                      await fetch(
                                        "/api/inventory-complaint-system",
                                        {
                                          method: "POST",
                                          headers: {
                                            "Content-Type":
                                              "application/json",
                                          },
                                          body: JSON.stringify({
                                            complaint_item_ids: complaintIds,
                                            report_status: "dilaporkan",
                                          }),
                                        }
                                      );
                                    }
                                  } catch (e) {
                                    console.error(
                                      "Error updating complaint report_status after SO kecil (single-table Simpan):",
                                      e
                                    );
                                  }

                                  // Jika barusan mengedit draft, reset state editing
                                  if (isEditingThisDraftSmall) {
                                    setEditingDraftSmall(null);
                                  }

                                  // 6. Clear form
                                  clearInventory(currentType);
                                  setInventoryState(currentType, {
                                    fromDate: "",
                                    toDate: "",
                                    year: "",
                                    catatan: "",
                                  });

                                  // 7. Refresh hasil notifikasi & daftar draft supaya langsung update
                                  await refreshOpnameResults();
                                  await refreshDraftOpnameResults();

                                  // Setelah simpan kecil sukses, reload complaint map
                                  setComplaintReloadKey((k) => k + 1);

                                  setSaveSoStatus("success");
                                  setTimeout(
                                    () => setShowSaveSoModal(false),
                                    1200
                                  );
                                } catch (error: any) {
                                  console.error("Error saving to API:", error);
                                  setWarningMessage(
                                    error.message ||
                                      "Gagal menyimpan data ke database"
                                  );
                                  setShowWarningModal(true);
                                  if (showSaveSoModal) {
                                    setSaveSoStatus("error");
                                    setSaveSoError(
                                      String(error?.message || error)
                                    );
                                  }
                                }
                              } else if (
                                currentType === "besar_rutin" ||
                                currentType === "besar_khusus"
                              ) {
                                // Untuk Besar, tetap simpan ke localStorage seperti sebelumnya
                                const id = (globalThis as any).crypto
                                  ?.randomUUID
                                  ? (globalThis as any).crypto.randomUUID()
                                  : `${Date.now()}-${Math.random()
                                      .toString(16)
                                      .slice(2)}`;
                                try {
                                  if (typeof window !== "undefined") {
                                    localStorage.setItem(
                                      "lastGeneratedReportId",
                                      id
                                    );
                                  }
                                } catch {}

                                const submittedAt = Date.now();
                                // Use currentType directly (already determined as besar-rutin or besar-khusus)
                                const entry = {
                                  id,
                                  type: currentType,
                                  from: df,
                                  to: dt,
                                  submittedAt,
                                  submittedLabel: formatSubmitTime(submittedAt),
                                  periodeLabel: formatPeriode(df, dt),
                                  rows: rows,
                                  catatan: currentState.catatan || "",
                                  ...(isBesarKhusus
                                    ? {
                                        keteranganStockOpname:
                                          currentState.keteranganStockOpname ||
                                          "",
                                      }
                                    : {}),
                                };

                                // Simpan sebagai hasil lokal saja (riwayat pindah)
                                saveHasilData(
                                  currentType as InventoryType,
                                  entry
                                );

                                // Clear both bahan_baku_harian and alat inventories for besar types
                                clearInventory("bahan_baku_harian");
                                clearInventory("peralatan");
                                setInventoryState(currentType, {
                                  fromDate: "",
                                  toDate: "",
                                  year: "",
                                  catatan: "",
                                  ...(isBesarKhusus
                                    ? {
                                        keteranganStockOpname: "",
                                        keteranganStockOpnameLainnya: "",
                                      }
                                    : {}),
                                });
                                setShowSuccess(true);
                                setTimeout(() => setShowSuccess(false), 5000);
                              }
                            }}
                            className={`px-4 py-1 sm:py-2 rounded text-white text-sm sm:text-base font-semibold ${(() => {
                              const datesForType = isBahan
                                ? tanggalOptionsBahan
                                : isAlat
                                ? tanggalOptionsAlat
                                : [];
                              const { activeDate, canSave } = computeActiveSoDate(
                                datesForType
                              );
                              if (!canSave || !activeDate) {
                                return "bg-gray-400 cursor-not-allowed opacity-60";
                              }

                              const currentTypeForButton: InventoryType = isBahan
                                ? "bahan_baku_harian"
                                : "peralatan";

                              const alreadyReported = hasSuccessOpnameForDate(
                                currentTypeForButton,
                                activeDate
                              );

                              if (alreadyReported) {
                                return "bg-gray-400 cursor-not-allowed opacity-60";
                              }

                              return isBahan
                                ? "bg-green-600 hover:bg-green-700 cursor-pointer"
                                : "bg-blue-600 hover:bg-blue-700 cursor-pointer";
                            })()}`}
                          >
                            {(() => {
                              const datesForType = isBahan
                                ? tanggalOptionsBahan
                                : isAlat
                                ? tanggalOptionsAlat
                                : [];
                              const { activeDate, canSave } = computeActiveSoDate(
                                datesForType
                              );
                              if (!canSave || !activeDate) return "Simpan";

                              const currentTypeForButton: InventoryType = isBahan
                                ? "bahan_baku_harian"
                                : "peralatan";

                              const alreadyReported = hasSuccessOpnameForDate(
                                currentTypeForButton,
                                activeDate
                              );

                              return alreadyReported ? "Sudah Laporan" : "Simpan";
                            })()}
                          </button>
                        </div>
                      </div>

                      {/* === Waktu Laporan === */}
                      {showSuccess && (
                        <div className="mt-2 text-sm font-semibold text-green-700 transition-opacity duration-500">
                          Laporan berhasil di kirim
                        </div>
                      )}
                    </div>
                      );
                    })()}
                    </>
                  );
                }
              })()}
            </div>
          </div>
        </div>
      </div>

      {/* Notification Modal */}
      {showNotificationModal && (
        <div
          className="fixed inset-0 bg-black/50 flex items-center justify-center z-50"
          onClick={() => setShowNotificationModal(false)}
        >
          <div
            className="bg-white rounded-lg shadow-xl max-w-2xl w-full mx-4 max-h-[80vh] overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg text-gray-800 font-semibold">
                  Notifikasi
                </h3>
                <button
                  onClick={() => setShowNotificationModal(false)}
                  className="text-gray-400 hover:text-red-500"
                >
                  <svg
                    className="w-6 h-6"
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

              {/* Tabs */}
              <div className="flex border-b mb-4">
                {(() => {
                  // Get current notification tab based on section
                  const isLaporanSection = currentSection.startsWith("laporan");
                  let currentType: InventoryType | null = null;
                  if (currentSection.endsWith("bahan_baku_harian")) currentType = "bahan_baku_harian";
                  else if (currentSection.endsWith("alat"))
                    currentType = "peralatan";
                  else if (currentSection.endsWith("besar-rutin"))
                    currentType = "besar_rutin";
                  else if (currentSection.endsWith("besar-khusus"))
                    currentType = "besar_khusus";

                  const currentNotificationTab =
                    isLaporanSection && currentType
                      ? getInventoryState(currentType as InventoryType)
                          .notificationTab
                      : getInventoryState("bahan_baku_harian").notificationTab;

                  const setCurrentNotificationTab = (
                    tab: "hasil" | "draft"
                  ) => {
                    if (!isLaporanSection || !currentType) {
                      setInventoryState("bahan_baku_harian", { notificationTab: tab });
                      return;
                    }
                    setInventoryState(currentType, { notificationTab: tab });
                  };

                  // Hitung jumlah hasil dari API untuk jenis & user saat ini (7 hari terakhir)
                  const filteredHistory = (() => {
                    if (!user) return [] as any[];
                    const userId = user.id;
                    const now = new Date();
                    const sevenDaysAgo = new Date(
                      now.getTime() - 7 * 24 * 60 * 60 * 1000
                    );

                    const tipeForCount: InventoryType | null = currentType || null;
                    return opnameResults.filter((r: any) => {
                      const norm = normalizeOpnameType(r.opname_type);
                      if (!norm) return false;
                      if (tipeForCount && norm !== tipeForCount) return false;
                      if (r.user_id !== userId) return false;
                      const dateSrc = r.opname_date || r.created_at;
                      if (!dateSrc) return false;
                      const d = new Date(dateSrc);
                      if (isNaN(d.getTime())) return false;
                      return d >= sevenDaysAgo;
                    });
                  })();
                  const filteredDrafts = (() => {
                    if (!user) return [] as any[];
                    const userId = user.id;
                    const tipe = currentType;
                    return draftOpnameResults.filter((r: any) => {
                      const norm = normalizeOpnameType(r.opname_type);
                      if (!norm) return false;
                      if (tipe && norm !== tipe) return false;
                      if (r.user_id !== userId) return false;
                      return true;
                    });
                  })();

                  return (
                    <>
                      <button
                        onClick={() => setCurrentNotificationTab("hasil")}
                        className={`px-4 py-2 font-medium ${
                          currentNotificationTab === "hasil"
                            ? "text-blue-600 border-b-2 border-blue-600"
                            : "text-gray-500 hover:text-gray-700"
                        } cursor-pointer`}
                      >
                        {(() => {
                          const hasilCount = filteredHistory.length;
                          return `Hasil (${hasilCount})`;
                        })()}
                      </button>
                      <button
                        onClick={() => setCurrentNotificationTab("draft")}
                        className={`relative px-4 py-2 font-medium ${
                          currentNotificationTab === "draft"
                            ? "text-blue-600 border-b-2 border-blue-600"
                            : "text-gray-500 hover:text-gray-700"
                        } cursor-pointer`}
                      >
                        {(() => {
                          const draftCount = filteredDrafts.length;
                          return `Draft (${draftCount})`;
                        })()}
                        {(() => {
                          const draftCount = filteredDrafts.length;
                          if (draftCount <= 0) return null;
                          return (
                            <span
                              className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-red-500 text-white text-[10px] leading-4 text-center font-bold"
                            >
                              {draftCount}
                            </span>
                          );
                        })()}
                      </button>

                    </>
                  );
                })()}
              </div>

              {/* Content */}
              <div className="max-h-96 overflow-y-auto">
                {(() => {
                  // Get current notification tab based on section
                  const isLaporanSection = currentSection.startsWith("laporan");
                  let currentType: InventoryType | null = null;
                  if (currentSection.endsWith("bahan_baku_harian")) currentType = "bahan_baku_harian";
                  else if (currentSection.endsWith("alat"))
                    currentType = "peralatan";
                  else if (currentSection.endsWith("besar-rutin"))
                    currentType = "besar_rutin";
                  else if (currentSection.endsWith("besar-khusus"))
                    currentType = "besar_khusus";


                  const currentNotificationTab =
                    isLaporanSection && currentType
                      ? getInventoryState(currentType as InventoryType)
                          .notificationTab
                      : getInventoryState("bahan_baku_harian").notificationTab;

                  if (currentNotificationTab === "hasil") {
                    return (() => {
                      // Ambil hasil dari API stock-opname, filter per jenis & user (7 hari terakhir)
                      if (!user) {
                        return (
                          <div className="text-center text-gray-500 py-8">
                            Belum ada hasil laporan
                          </div>
                        );
                      }

                      let tipe: InventoryType | null = null;
                      if (currentSection.endsWith("bahan_baku_harian")) tipe = "bahan_baku_harian";
                      else if (currentSection.endsWith("alat")) tipe = "peralatan";
                      else if (currentSection.endsWith("besar-rutin"))
                        tipe = "besar_rutin";
                      else if (currentSection.endsWith("besar-khusus"))
                        tipe = "besar_khusus";

                      const now = new Date();
                      const sevenDaysAgo = new Date(
                        now.getTime() - 7 * 24 * 60 * 60 * 1000
                      );

                      const userId = user.id;
                      const list = opnameResults.filter((r: any) => {
                        const norm = normalizeOpnameType(r.opname_type);
                        if (!norm) return false;
                        if (tipe && norm !== tipe) return false;
                        if (r.user_id !== userId) return false;
                        const dateSrc = r.opname_date || r.created_at;
                        if (!dateSrc) return false;
                        const d = new Date(dateSrc);
                        if (isNaN(d.getTime())) return false;
                        return d >= sevenDaysAgo;
                      });

                      if (list.length === 0) {
                        return (
                          <div className="text-center text-gray-500 py-8">
                            Belum ada hasil laporan
                          </div>
                        );
                      }

                      return (
                        <div className="space-y-3">
                          {list.map((item: any) => (
                            <div
                              key={item.id}
                              className="border rounded-lg p-4"
                            >
                              <div className="flex items-center justify-between mb-2 text-gray-800">
                                <div className="font-semibold">
                                  {normalizeOpnameType(item.opname_type) ===
                                  "bahan_baku_harian"
                                    ? "Stock Opname Bahan Baku"
                                    : normalizeOpnameType(item.opname_type) ===
                                      "peralatan"
                                    ? "Stock Opname Peralatan"
                                    : "Stock Opname Besar"}
                                </div>
                                <div className="text-sm">
                                  {item.created_at
                                    ? new Date(
                                        item.created_at
                                      ).toLocaleString("id-ID", {
                                        day: "2-digit",
                                        month: "short",
                                        year: "numeric",
                                        hour: "2-digit",
                                        minute: "2-digit",
                                      })
                                    : ""}
                                </div>
                              </div>
                              <div className="text-sm text-gray-600">
                                Tanggal Pelaporan: {" "}
                                {item.opname_date
                                  ? new Date(
                                      item.opname_date
                                    ).toLocaleDateString("id-ID")
                                  : "-"}
                              </div>
                              <div className="text-sm text-gray-600">
                                Total item: {Array.isArray(item.items)
                                  ? item.items.length
                                  : 0}
                              </div>
                            </div>
                          ))}
                        </div>
                      );
                    })();
                  } else if (currentNotificationTab === "draft") {
                    return (() => {
                      if (!user) {
                        return (
                          <div className="text-center text-gray-500 py-8">
                            Belum ada draft
                          </div>
                        );
                      }

                      let tipe: InventoryType | null = null;
                      if (currentSection.endsWith("bahan_baku_harian")) tipe = "bahan_baku_harian";
                      else if (currentSection.endsWith("alat")) tipe = "peralatan";
                      else if (currentSection.endsWith("besar-rutin"))
                        tipe = "besar_rutin";
                      else if (currentSection.endsWith("besar-khusus"))
                        tipe = "besar_khusus";

                      const userId = user.id;
                      const list = draftOpnameResults.filter((r: any) => {
                        const norm = normalizeOpnameType(r.opname_type);
                        if (!norm) return false;
                        if (tipe && norm !== tipe) return false;
                        if (r.user_id !== userId) return false;
                        return true;
                      });

                      if (list.length === 0) {
                        return (
                          <div className="text-center text-gray-500 py-8">
                            Belum ada draft
                          </div>
                        );
                      }

                      return (
                        <div className="space-y-3">
                          {list.map((item: any) => (
                            <div key={item.id} className="border rounded-lg p-4">
                              <div className="flex items-center justify-between mb-2 text-gray-800">
                                <div className="font-semibold">
                                  Draft{" "}
                                  {normalizeOpnameType(item.opname_type) ===
                                  "bahan_baku_harian"
                                    ? "Stock Opname Bahan Baku"
                                    : normalizeOpnameType(item.opname_type) ===
                                      "peralatan"
                                    ? "Stock Opname Peralatan"
                                    : normalizeOpnameType(item.opname_type) ===
                                      "besar_rutin"
                                    ? "Stock Opname Besar Rutin"
                                    : "Stock Opname Besar Khusus"}
                                </div>
                                <div className="flex gap-2">
                                  <button
                                    className="px-2 py-1 text-xs rounded bg-blue-500 text-white hover:bg-blue-600 cursor-pointer"
                                    onClick={() => {
                                      const tipe = normalizeOpnameType(item.opname_type);
                                      if (!tipe) return;

                                      const applyDraftToForm = () => {
                                        // Siapkan rows dari item.items
                                        const sourceItems = Array.isArray(item.items)
                                          ? item.items
                                          : [];
                                        // Helper untuk mengisi nilai qty/hilang/rusak/keterangan
                                        const fillRowFromDraft = (row: InventoryRow) => {
                                          if (!row.itemId) {
                                            return {
                                              ...row,
                                              qty: "",
                                              rusak: "",
                                              keterangan: "",
                                            };
                                          }

                                          const match = sourceItems.find(
                                            (it: any) =>
                                              String(it.item_id || "").trim() ===
                                              String(row.itemId || "").trim()
                                          );

                                          if (!match) {
                                            // Tidak ada data di draft untuk item ini: kosongkan input user
                                            return {
                                              ...row,
                                              qty: "",
                                              rusak: "",
                                              keterangan: "",
                                            };
                                          }

                                          return {
                                            ...row,
                                            qty:
                                              match.qty !== undefined && match.qty !== null
                                                ? String(match.qty)
                                                : "",
                                            rusak:
                                              match.damaged !== undefined &&
                                              match.damaged !== null
                                                ? String(match.damaged)
                                                : "",
                                            keterangan: match.description || "",
                                          };
                                        };

                                        if (tipe === "bahan_baku_harian" || tipe === "peralatan") {
                                          // SO kecil: gunakan list item yang sudah ada dari API,
                                          // hanya isi nilai dari draft berdasarkan item_id yang cocok
                                          const prevStateForSmall = getInventoryState(tipe);
                                          const newRowsForSmall = (prevStateForSmall.rows || []).map(
                                            fillRowFromDraft
                                          );
                                          setInventoryState(tipe, {
                                            fromDate: item.opname_date || "",
                                            catatan: item.note || "",
                                            rows: newRowsForSmall,
                                          });
                                          setEditingDraftSmall({ type: tipe, id: item.id });
                                        } else if (
                                          tipe === "besar_rutin" ||
                                          tipe === "besar_khusus"
                                        ) {
                                          // SO besar: bahan_baku_harian & alat masing-masing sudah punya list dari API.
                                          // Isi nilai dari draft berdasarkan item_id yang cocok ke tabel bahan_baku_harian & alat.
                                          setInventoryBahan((prev: InventoryState) => ({
                                            ...prev,
                                            rows: (prev.rows || []).map(fillRowFromDraft),
                                          }));
                                          setInventoryAlat((prev: InventoryState) => ({
                                            ...prev,
                                            rows: (prev.rows || []).map(fillRowFromDraft),
                                          }));

                                          const prevStateForBig = getInventoryState(tipe);
                                          setInventoryState(tipe, {
                                            ...prevStateForBig,
                                            fromDate: item.opname_date || "",
                                            catatan: item.note || "",
                                            ...(tipe === "besar_khusus"
                                              ? {
                                                  keteranganStockOpname:
                                                    (item.special_category_name as string) ||
                                                    prevStateForBig.keteranganStockOpname ||
                                                    "",
                                                }
                                              : {}),
                                          });
                                          setEditingDraftBesar({ jenis: tipe, id: item.id });
                                        }

                                        setShowNotificationModal(false);
                                      };

                                      const hasChange = hasUnsavedChanges(tipe);
                                      if (hasChange) {
                                        setConfirmationMessage(
                                          "Apakah Anda yakin ingin melanjutkan edit draft di saat ini? Data pada inputan saat ini akan diganti dengan data draft."
                                        );
                                        setOnConfirm(() => () => {
                                          applyDraftToForm();
                                          setShowConfirmationModal(false);
                                        });
                                        setShowConfirmationModal(true);
                                      } else {
                                        applyDraftToForm();
                                      }
                                    }}
                                  >
                                    Edit
                                  </button>
                                  <button
                                    className="px-2 py-1 text-xs rounded bg-red-500 text-white hover:bg-red-600 cursor-pointer"
                                    onClick={async () => {
                                      try {
                                        const res = await fetch(
                                          `/api/stock-opname?id=${item.id}`,
                                          {
                                            method: "DELETE",
                                          }
                                        );
                                        const data = await res.json();
                                        if (!res.ok || !data.success) {
                                          throw new Error(
                                            data.message ||
                                              data.error ||
                                              "Gagal menghapus draft"
                                          );
                                        }
                                        await refreshDraftOpnameResults();
                                      } catch (err: any) {
                                        console.error("Error deleting draft:", err);
                                        setWarningMessage(
                                          err?.message || "Gagal menghapus draft"
                                        );
                                        setShowWarningModal(true);
                                      }
                                    }}
                                  >
                                    Hapus
                                  </button>
                                </div>
                              </div>
                              <div className="text-sm text-gray-600">
                                Tanggal Draft: {item.opname_date
                                  ? new Date(item.opname_date).toLocaleDateString(
                                      "id-ID"
                                    )
                                  : item.created_at
                                  ? new Date(
                                      item.created_at
                                    ).toLocaleDateString("id-ID")
                                  : "-"}
                              </div>
                              <div className="text-sm text-gray-600">
                                Total item: {Array.isArray(item.items)
                                  ? item.items.length
                                  : 0}
                              </div>
                            </div>
                          ))}
                        </div>
                      );
                    })();
                  } 
                  return null;
                })()}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Warning Modal */}
      {showWarningModal && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full mx-4">
            <div className="p-6">
              <div className="mb-4 text-sm text-gray-800">{warningMessage}</div>
              <div className="flex justify-end gap-2">
                <button
                  onClick={() => setShowWarningModal(false)}
                  className="px-3 py-1.5 rounded bg-blue-600 text-white text-sm"
                >
                  OK
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Konfirmasi Generic Modal */}
      {showConfirmationModal && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full mx-4">
            <div className="p-6">
              <div className="mb-4 text-sm text-gray-800">
                {confirmationMessage}
              </div>
              <div className="flex justify-end gap-2">
                <button
                  onClick={() => setShowConfirmationModal(false)}
                  className="px-3 py-1.5 rounded bg-gray-100 text-gray-700 text-sm"
                >
                  Tidak
                </button>
                <button
                  onClick={() => onConfirm()}
                  className="px-3 py-1.5 rounded bg-blue-600 text-white text-sm"
                >
                  Ya
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Navigation Warning Modal */}
      {showNavigationWarningModal && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full mx-4">
            <div className="p-6">
              <div className="mb-4 text-[15px] text-gray-800">
                {navigationWarningMessage}
              </div>
              <div className="flex justify-end gap-2">
                <button
                  onClick={() => {
                    setShowNavigationWarningModal(false);
                    setPendingNavigation(false);
                    setPendingNavigationFn(null);
                  }}
                  className="px-3 py-1.5 rounded bg-gray-400 text-white text-sm"
                >
                  Tidak
                </button>
                <button
                  onClick={() => {
                    if (pendingNavigationFn) {
                      // pendingNavigationFn sudah menangani reset dan navigasi
                      pendingNavigationFn();
                    }
                    setPendingNavigationFn(null);
                  }}
                  className="px-3 py-1.5 rounded bg-blue-600 text-white text-sm"
                >
                  Ya
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showErrorSoPinModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 bg-opacity-50">
          <div className="bg-white rounded-lg shadow-lg p-6 w-full max-w-sm">
            <h2 className="text-lg font-semibold mb-4 text-gray-800">
              Masukkan PIN Khusus
            </h2>
            <p className="text-sm text-gray-600 mb-3">
              PIN diperlukan untuk memilih kategori ini.
            </p>
            <input
              type="password"
              value={pinValue}
              onChange={(e) => setPinValue(e.target.value)}
              onKeyDown={(e) => {
                if (e.key !== "Enter") return;
                if (!pinValue.trim()) return;
                if (pinValue !== "@NawaTara01") {
                  setPinError("PIN salah. Coba lagi.");
                  return;
                }
                if (pendingSpecialCategoryName) {
                  setInventoryState("besar_khusus", {
                    keteranganStockOpname: pendingSpecialCategoryName,
                  });
                }
                setShowErrorSoPinModal(false);
                setPendingSpecialCategoryName(null);
                setPinValue("");
                setPinError(null);
              }}
              className="w-full px-3 py-2 border rounded mb-2 focus:outline-none focus:ring-2 focus:ring-red-500 text-gray-700"
            />
            {pinError && (
              <p className="text-sm text-red-600 mb-2">{pinError}</p>
            )}
            <div className="flex justify-end space-x-2 mt-2">
              <button
                type="button"
                onClick={() => {
                  setShowErrorSoPinModal(false);
                  setPendingSpecialCategoryName(null);
                  setPinValue("");
                  setPinError(null);
                }}
                className="px-3 py-1 rounded bg-red-600 border border-red-300 text-white text-sm font-semibold cursor-poiter"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={!pinValue.trim()}
                onClick={() => {
                  if (!pinValue.trim()) return;
                  if (pinValue !== "@NawaTara01") {
                    setPinError("PIN salah. Coba lagi.");
                    return;
                  }
                  if (pendingSpecialCategoryName) {
                    setInventoryState("besar_khusus", {
                      keteranganStockOpname: pendingSpecialCategoryName,
                    });
                  }
                  setShowErrorSoPinModal(false);
                  setPendingSpecialCategoryName(null);
                  setPinValue("");
                  setPinError(null);
                }}
                className={`px-3 py-1 rounded bg-green-600 text-white text-sm font-semibold ${
                  pinValue.trim() ? "cursor-pointer" : "opacity-60 cursor-not-allowed"
                }`}
              >
                Konfirmasi
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Global Save Draft Opname Modal (untuk semua Simpan Draft server) */}
      <SaveDraftOpnameModal
        show={showSaveDraftModal}
        status={saveDraftStatus}
        jenis={saveDraftJenis}
        error={saveDraftError}
        onClose={() => setShowSaveDraftModal(false)}
      />

      {/* Global Save Opname Progress Modal (untuk Simpan final) */}
      <SaveOpnameProgressModal
        show={showSaveSoModal}
        status={saveSoStatus}
        jenis={saveSoJenis}
        error={saveSoError}
        onClose={() => setShowSaveSoModal(false)}
      />
    </>
  );
}

export default function InventoryPage() {
  return (
    <Suspense>
      <InventoryPageContent />
    </Suspense>
  );
}
