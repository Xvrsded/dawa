"use client";

import { Suspense, useEffect, useRef, useState, useCallback } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { CartItem } from "../components/CartItem";
import { OrderTypeSection } from "../components/SectionItems";
import { useAuth } from "../../../app/contexts/AuthContext";
import { getPersistentPrinterSession } from "../utils/printerStorageApi";
import { useCashierState } from "../StateContext";
import { notifyWithVibration } from "../utils/notificationUtils";
import { generateOrderNumberTransaction } from "../utils/transactionGenerator";
import {
  formatEnhancedReceipt,
  EnhancedReceiptData,
  ReceiptPrintMode,
} from "../utils/receiptFormatter";
import { saveTransaction } from "../utils/printerStorageApi";
import { connectionService } from "../utils/bluetoothConnectionService";
import PrintProgressModal, {
  PrintStage,
} from "../components/PrintProgressModal";
import SaveDraftTransactionModal from "../components/SaveDraftTransactionModal";
import SavePDFSrtukModal from "../components/SavePDFSrtukModal";
import SaveStrukKasirAndCustomer from "../components/SaveStrukKasirAndCustomer";
import PackagingUsedModal from "../components/PackagingUsedModal";
import { loadPrinterSettings } from "../utils/printerUtilsUpdated";

const SaveTransactionProgressModal = dynamic(
  () => import("../components/SaveTransactionProgressModal"),
  { ssr: false },
);

interface ReceiptData {
  header: string;
  date: string;
  items: Array<{ name: string; qty: number; price: number }>;
  total: number;
  footer: string;
  paymentMethod?: string;
  change?: number;
}

export default function POSPage() {
  const router = useRouter();
  const [showPrinterWarning, setShowPrinterWarning] = useState(false);
  const { hasEverConnected, isDarkMode } = useCashierState();
  const [sessionHasEverConnected, setSessionHasEverConnected] =
    useState<boolean>(false);
  useEffect(() => {
    getPersistentPrinterSession()
      .then((s) => setSessionHasEverConnected(!!s?.hasEverConnected))
      .catch(() => setSessionHasEverConnected(false));
  }, []);

  // State untuk menjaga note dan hitungan saat keranjang kosong karena hapus terakhir
  const [preserveCartData, setPreserveCartData] = useState(false);

  // Promo state
  const [promos, setPromos] = useState<any[]>([]);
  const [isAddingToCart, setIsAddingToCart] = useState(false);
  const [addingToCartProgress, setAddingToCartProgress] = useState(0);
  // Tick kecil khusus untuk memaksa re-render saat user mengedit qty input di cart,
  // supaya React selalu sinkron dengan draft di ref dan tidak ada karakter yang "hilang".
  const [_cartInputRevision, setCartInputRevision] = useState(0);
  // Mode khusus: ketika modal dibuka setelah block dari klik grid,
  // qty di modal dianggap sebagai qty TOTAL yang harus menimpa cart,
  // bukan ditambahkan di atas qty yang sudah ada.
  const [modalOverrideExistingQty, setModalOverrideExistingQty] =
    useState(false);
  const [promosLoading, setPromosLoading] = useState<boolean>(true);
  // Map of productId -> promo detail (first matched)
  const [promoByProduct, setPromoByProduct] = useState<
    Record<
      string,
      {
        promo_price?: number;
        note?: string;
        promo_name?: string;
        qty?: number;
        used_qty?: number;
        remaining?: number;
      }
    >
  >({});
  const [promosRefreshFast, setPromosRefreshFast] = useState<boolean>(false);
  // In-flight flag khusus untuk forced refresh sebelum transaksi,
  // terpisah dari inFlight lokal di auto-refresh useEffect.
  const promoForcedFetchInFlightRef = useRef<boolean>(false);

  // Image loading placeholders (top-level hooks)
  const [gridImgLoaded, setGridImgLoaded] = useState<Record<string, boolean>>(
    {},
  );
  const [promoImgLoaded, setPromoImgLoaded] = useState<Record<string, boolean>>(
    {},
  );
  const [selectedImgLoaded, setSelectedImgLoaded] = useState<boolean>(false);

  // Promo slider state
  const [activePromoIndex, setActivePromoIndex] = useState(0);
  const [promoDescVisible, setPromoDescVisible] = useState(true);
  const [selectedPromoId, setSelectedPromoId] = useState<string | null>(null);
  const [lastPromoClickTs, setLastPromoClickTs] = useState<number>(0);

  // Clear active promo when clicking outside promo boxes
  const handleGlobalProdukClick = () => {
    if (selectedPromoId !== null) {
      setSelectedPromoId(null);
    }
  };

  // ===== Safety Stock Warning State =====
  const [showStockWarningModal, setShowStockWarningModal] = useState(false);
  const [stockWarningMode, setStockWarningMode] = useState<
    "ok" | "warning" | "block"
  >("ok");
  const [stockWarningMessage, setStockWarningMessage] = useState<string>("");
  const [stockWarningExhaustList, setStockWarningExhaustList] = useState<
    {
      name: string;
      current_qty: number;
      usage: number;
      remaining: number;
      safety_stock: number | null;
    }[]
  >([]);

  // ===== Transaction Mode State =====
  const [transactionMode, setTransactionMode] = useState<
    "transaction" | "cancel"
  >("transaction");

  const pendingAddToCartRef = useRef<null | (() => void)>(null);
  const pendingBlockActionRef = useRef<null | (() => void)>(null);
  const pendingCancelActionRef = useRef<null | (() => void)>(null);
  // Antrian per-menu untuk klik spam di grid produk, agar beberapa klik dapat dibatch
  // menjadi lebih sedikit request pengecekan stok.
  const pendingQtyPerMenuRef = useRef<Record<string, number>>({});
  const stockCheckInFlightPerMenuRef = useRef<Record<string, boolean>>({});
  // Tracking qty terakhir yang valid per menu (dipakai di Cart Page ketika terjadi block)
  const lastValidQtyPerMenuRef = useRef<Record<string, number>>({});
  const cartQtyUpdateInFlightPerMenuRef = useRef<Record<string, boolean>>({});
  const pendingCartInputQtyRef = useRef<Record<string, number>>({});
  const pendingCartInputRawRef = useRef<Record<string, string>>({});

  // State untuk animasi titik-titik pada tombol "Memasukan ke keranjang..."
  const [addToCartDots, setAddToCartDots] = useState<number>(1);

  // Cart & Product Modal State

  // Draft State
  const [showDraftSaveModal, setShowDraftSaveModal] = useState<boolean>(false);
  const [draftSaveStatus, setDraftSaveStatus] = useState<
    "loading" | "success" | "error"
  >("loading");
  const [draftSaveMessage, setDraftSaveMessage] = useState<string>("");

  // Animasi titik-titik pada tombol "Memasukan ke keranjang..."
  useEffect(() => {
    if (!isAddingToCart) {
      setAddToCartDots(1);
      return;
    }

    const id = setInterval(() => {
      setAddToCartDots((prev: number) => {
        const next = prev + 1;
        return next > 3 ? 1 : next;
      });
    }, 1000);

    return () => clearInterval(id);
  }, [isAddingToCart]);

  const runStockCheckForMenu = useCallback(
    async (
      menuId: string,
      plannedQty: number,
      onOk: () => void,
      options?: {
        onBlock?: () => void;
        onCancel?: () => void;
        order_type?: "DINE_IN" | "TAKE_AWAY"; // Tambah order_type
      },
    ) => {
      try {
        if (!menuId || !plannedQty || plannedQty <= 0) {
          onOk();
          return;
        }

        // Reset aksi block / cancel sebelumnya
        pendingBlockActionRef.current = null;
        pendingCancelActionRef.current = null;

        // Simpan aksi yang akan dijalankan jika check OK / user menyetujui warning.
        pendingAddToCartRef.current = () => {
          onOk();
          pendingAddToCartRef.current = null;
        };

        // Bangun snapshot seluruh menu + qty di keranjang, dengan
        // menuId target diganti ke plannedQty (qty rencana terbaru).
        const menuQtyMap = new Map<string, number>();

        // 1) Mulai dari isi cart saat ini (pakai ref agar selalu terbaru)
        (cartItemsRef.current || []).forEach((it: any) => {
          const mId = String(it.id);
          const q = Number(it.quantity || it.qty || 0) || 0;
          const orderType = (it as any).order_type || "DINE_IN";
          if (!mId || q <= 0) return;

          // Gunakan key yang unik per menu_id + order_type
          const key = `${mId}:${orderType}`;
          const prev = menuQtyMap.get(key) || 0;
          menuQtyMap.set(key, prev + q);
        });

        // 2) Override menuId yang sedang dicek dengan plannedQty baru
        const targetKey = `${String(menuId)}:${options?.order_type || "DINE_IN"}`;
        if (targetKey) {
          // plannedQty adalah total baru untuk order_type ini
          menuQtyMap.set(targetKey, plannedQty);
        }

        const menusPayload = Array.from(menuQtyMap.entries())
          .map(([key, qty]) => {
            const [menu_id, order_type] = key.split(":");
            return {
              menu_id,
              qty,
              order_type: order_type as "DINE_IN" | "TAKE_AWAY",
            };
          })
          .filter((m) => m.qty > 0);

        const res = await fetch("/api/stock-outlet-system", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mode: "check",
            menus: menusPayload,
            // Beritahu backend bahwa fokus pengecekan adalah menuId ini,
            // supaya warning/block hanya berdasarkan bahan yang dikandung produk ini.
            focus_menu_id: menuId,
          }),
        });

        const json: any = await res.json().catch(() => ({}));
        if (!res.ok || !json?.success || !json?.status) {
          console.error("Stock check failed:", json);
          if (!res.ok)
            alert(`System Error: ${json?.message || "Unknown error"}`);
          // Jika API gagal, fallback: tetap izinkan tambah ke keranjang agar tidak memblokir penjualan
          pendingAddToCartRef.current?.();
          return;
        }

        const status = json.status as "ok" | "warning" | "block";
        const details = Array.isArray(json.details)
          ? (json.details as any[])
          : [];

        // Kumpulkan daftar bahan yang stoknya akan kritis atau habis
        const willExhaust = details.filter((d: any) => {
          const r = typeof d?.remaining === "number" ? d.remaining : NaN;
          const s =
            d?.safety_stock === null || typeof d?.safety_stock === "undefined"
              ? null
              : Number(d.safety_stock);

          if (!Number.isFinite(r)) return false;

          // Merah: sisa <= 0
          if (r <= 0) return true;
          // Kuning: 0 < sisa < safety_stock (jika safety_stock ada)
          if (s !== null && Number.isFinite(s) && r < s) return true;

          return false;
        });

        const exhaustList = willExhaust
          .map((d: any) => {
            const name = d?.item_name
              ? String(d.item_name)
              : d?.item_id
                ? String(d.item_id)
                : "(unknown)";
            const current_qty =
              typeof d?.current_qty === "number"
                ? d.current_qty
                : Number(d?.current_qty ?? 0) || 0;
            const usage =
              typeof d?.usage === "number"
                ? d.usage
                : Number(d?.usage ?? 0) || 0;
            const remaining =
              typeof d?.remaining === "number"
                ? d.remaining
                : Number(d?.remaining ?? 0) || 0;
            const safety_stockRaw =
              d?.safety_stock === null || typeof d?.safety_stock === "undefined"
                ? null
                : Number(d.safety_stock);
            const safety_stock =
              safety_stockRaw !== null && Number.isFinite(safety_stockRaw)
                ? safety_stockRaw
                : null;

            return {
              name,
              current_qty,
              usage,
              remaining,
              safety_stock,
            };
          })
          .filter((x: any) => !!x && typeof x.name === "string");

        setStockWarningExhaustList(exhaustList);

        if (status === "ok") {
          pendingAddToCartRef.current?.();
          return;
        }

        if (status === "warning") {
          // Simpan aksi cancel khusus (misalnya untuk revert qty input/cart)
          pendingCancelActionRef.current = options?.onCancel ?? null;
          setStockWarningMode("warning");
          setStockWarningMessage(
            "Beberapa stok bahan untuk produk ini akan melewati batas aman (safety stock). Lanjutkan tambah ke keranjang?",
          );
          setShowStockWarningModal(true);
          return;
        }

        if (status === "block") {
          setStockWarningMode("block");
          setStockWarningMessage(
            "Stok bahan untuk produk ini tidak mencukupi dan akan habis jika transaksi dilanjutkan. Silakan kurangi jumlah pesanan atau cek stok terlebih dahulu.",
          );

          if (options?.onBlock) {
            pendingBlockActionRef.current = () => {
              options.onBlock && options.onBlock();
            };
          }

          // Untuk kasus block dari input/cart, kita juga bisa punya onCancel
          // (misalnya untuk revert qty kembali ke nilai sebelumnya).
          pendingCancelActionRef.current = options?.onCancel ?? null;

          setShowStockWarningModal(true);
          return;
        }

        // Fallback
        pendingAddToCartRef.current?.();
      } catch {
        // Jika terjadi error jaringan / internal, jangan blokir transaksi
        pendingAddToCartRef.current?.();
      }
    },
    [],
  );

  // Jenis struk & overlay kontrol
  const [showReceiptTypeOverlay, setShowReceiptTypeOverlay] = useState(false);
  const [showFollowupReceiptOverlay, setShowFollowupReceiptOverlay] =
    useState(false);
  const [lastPrintedMode, setLastPrintedMode] =
    useState<ReceiptPrintMode | null>(null);

  // Auto slide effect for promo slider
  useEffect(() => {
    if (!promos || promos.length <= 1) return;

    let cancelled = false;

    const schedule = () => {
      if (cancelled) return;
      // Fade out description first
      setPromoDescVisible(false);

      // Setelah fade-out (300ms), pindah slide dan fade-in lagi
      setTimeout(() => {
        if (cancelled) return;
        setActivePromoIndex((prev) => {
          const next = (prev + 1) % promos.length;
          return next;
        });

        // Beri sedikit delay sebelum fade-in agar animasi lebih halus
        setTimeout(() => {
          if (cancelled) return;
          setPromoDescVisible(true);
        }, 100);
      }, 300);
    };

    const intervalId = setInterval(schedule, 5000);

    return () => {
      cancelled = true;
      clearInterval(intervalId);
    };
  }, [promos]);

  const productMatchesSelectedPromo = (productId: string): boolean => {
    if (!selectedPromoId) return false;
    const promo = promos.find(
      (p: any) => String(p.id) === String(selectedPromoId),
    );
    if (!promo || !Array.isArray(promo.items)) return false;
    return promo.items.some(
      (it: any) => String(it.menu_id) === String(productId),
    );
  };

  const handleSelectPromo = (promoId: string) => {
    const now = Date.now();
    // Simple debounce to prevent spam click
    if (now - lastPromoClickTs < 300) return;
    setLastPromoClickTs(now);

    setSelectedPromoId((prev) =>
      prev && prev === String(promoId) ? null : String(promoId),
    );
  };

  // Helper function untuk build promo map (bisa digunakan di berbagai tempat)
  const buildPromoMap = (list: any[]) => {
    const m: Record<
      string,
      {
        promo_price?: number;
        note?: string;
        promo_name?: string;
        qty?: number;
        used_qty?: number;
        remaining?: number;
      }
    > = {};
    for (const p of list) {
      const items = Array.isArray(p.items) ? p.items : [];
      for (const it of items) {
        const k = String(it.menu_id);
        if (!m[k]) {
          const rawQty =
            it.qty !== null && it.qty !== undefined
              ? Number(it.qty)
              : undefined;
          const used =
            it.used_qty !== null && it.used_qty !== undefined
              ? Number(it.used_qty)
              : 0;
          const remaining =
            rawQty && rawQty > 0 ? Math.max(0, rawQty - used) : undefined;

          m[k] = {
            promo_price: it.promo_price ? Number(it.promo_price) : undefined,
            note: it.note || undefined,
            promo_name: p.name || "Promo",
            qty: rawQty,
            used_qty: used,
            remaining,
          };
        }
      }
    }
    return m;
  };

  // Helper: ambil semua varian promo untuk satu produk (bisa lebih dari satu menu_promo_id)
  const getPromoVariantsForProduct = (productId: string) => {
    const variants: {
      menu_promo_id: string;
      menu_promo_item_id?: string;
      promo_price?: number;
      note?: string;
      promo_name?: string;
      qty?: number;
      used_qty?: number;
      remaining?: number;
    }[] = [];

    for (const p of promos || []) {
      const items = Array.isArray(p.items) ? p.items : [];
      for (const it of items) {
        if (String(it.menu_id) !== String(productId)) continue;
        const rawQty =
          it.qty !== null && it.qty !== undefined ? Number(it.qty) : undefined;
        const used =
          it.used_qty !== null && it.used_qty !== undefined
            ? Number(it.used_qty)
            : 0;
        const remaining =
          rawQty && rawQty > 0 ? Math.max(0, rawQty - used) : undefined;

        variants.push({
          menu_promo_id: String(it.menu_promo_id),
          menu_promo_item_id: it.id != null ? String(it.id) : undefined,
          promo_price: it.promo_price ? Number(it.promo_price) : undefined,
          note: it.note || undefined,
          promo_name: p.name || "Promo",
          qty: rawQty,
          used_qty: used,
          remaining,
        });
      }
    }
    return variants;
  };

  // Packaging modal handlers
  const handlePackagingConfirm = async (data: {
    packagingItems: any[];
    packagingRequirements: {
      item_id: string;
      quantity: number;
      name: string;
    }[];
  }) => {
    console.log("DEBUG POS: handlePackagingConfirm called with data:", data);
    if (!pendingProductData || !selectedProduct) {
      console.log(
        "DEBUG POS: handlePackagingConfirm early return - missing data",
      );
      return;
    }

    try {
      const { packagingItems, packagingRequirements } = data;
      setIsAddingToCart(true);

      // Build comprehensive menus list for combined stock check
      const combinedMenusToCheck = [
        // Add existing raw material menus (if any) - these are already calculated properly
        ...(rawMaterialStockData?.menus || []),
        // Add TAKE_AWAY packaging check
        {
          menu_id: String(selectedProduct.id),
          qty: pendingProductData.takeAwayQty,
          order_type: "TAKE_AWAY",
        },
      ];

      // Build custom_quantities that properly multiply packaging usage by selected quantities
      const combinedCustomQuantities = [
        // Add any existing raw material custom quantities (if any)
        ...(rawMaterialStockData?.metadata?.custom_quantities || []),
        // Add packaging requirements with proper quantity multiplication
        ...packagingRequirements.map((req) => ({
          item_id: req.item_id,
          qty: req.quantity, // This is the selected quantity for packaging
        })),
      ];

      // Build comprehensive payload with both raw material and packaging data
      const combinedPayload = {
        mode: "check" as const,
        menus: combinedMenusToCheck,
        focus_menu_id: String(selectedProduct.id),
        custom_quantities: combinedCustomQuantities,
      };

      const combinedCheckRes = await fetch("/api/stock-outlet-system", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(combinedPayload),
      });

      const combinedCheckJson = await combinedCheckRes.json();

      if (!combinedCheckJson?.success || combinedCheckJson.status !== "ok") {
        alert(
          "Stok gabungan (bahan + kemasan) tidak mencukupi. Silakan periksa kembali jumlah penggunaan.",
        );
        return;
      }

      // If packaging check passes, save to cart with packaging info
      const cartItem = {
        id: selectedProduct.id,
        name: selectedProduct.name,
        price: selectedProduct.price,
        quantity: pendingProductData.totalQuantity,
        dineInQuantity: pendingProductData.dineInQty,
        takeAwayQuantity: pendingProductData.takeAwayQty,
        packagingItems: packagingItems,
        order_type: pendingProductData.dineInQty > 0 ? "DINE_IN" : "TAKE_AWAY",
        promoType: selectedPromoVariant ? "promo" : "normal",
        menu_promo_id: selectedPromoVariant?.menu_promo_id || null,
        notes: productNotes,
      };

      // Add to cart
      setCartItems((prev) => {
        const existing = prev.filter(
          (item) =>
            String(item.id) === String(selectedProduct.id) &&
            (item as any).promoType ===
            (selectedPromoVariant ? "promo" : "normal") &&
            (item as any).menu_promo_id ===
            (selectedPromoVariant?.menu_promo_id || null) &&
            (item as any).order_type === cartItem.order_type,
        );

        if (existing.length > 0 && !modalOverrideExistingQty) {
          // Add to existing quantity
          return prev.map((item) => {
            const isMatch =
              String(item.id) === String(selectedProduct.id) &&
              (item as any).promoType ===
              (selectedPromoVariant ? "promo" : "normal") &&
              (item as any).menu_promo_id ===
              (selectedPromoVariant?.menu_promo_id || null) &&
              (item as any).order_type === cartItem.order_type;

            if (isMatch) {
              return {
                ...item,
                quantity: Number(item.quantity || 0) + cartItem.quantity,
                dineInQuantity:
                  Number(item.dineInQuantity || 0) + cartItem.dineInQuantity,
                takeAwayQuantity:
                  Number(item.takeAwayQuantity || 0) +
                  cartItem.takeAwayQuantity,
                packagingItems: data.packagingItems,
              };
            }
            return item;
          });
        } else {
          // Add new item or replace existing (edit mode)
          const filtered = modalOverrideExistingQty
            ? prev.filter(
              (item) =>
                String(item.id) !== String(selectedProduct.id) ||
                (item as any).promoType !==
                (selectedPromoVariant ? "promo" : "normal") ||
                (item as any).menu_promo_id !==
                (selectedPromoVariant?.menu_promo_id || null) ||
                (item as any).order_type !== cartItem.order_type,
            )
            : prev;

          const newCart = [...filtered, cartItem];
          // console.log('DEBUG POS: New cart after add:', newCart.length);
          return newCart;
        }
      });

      // Reset and close modals
      setShowPackagingModal(false);
      setPendingProductData(null);
      setPackagingItems([]);
      setRawMaterialStockData(null);
      closeProductModal();
    } catch (error) {
      console.error("Error confirming packaging:", error);
      alert("Terjadi kesalahan saat memproses kemasan. Silakan coba lagi.");
    } finally {
      setIsAddingToCart(false);
    }
  };

  const handlePackagingCancel = () => {
    setShowPackagingModal(false);
    setPendingProductData(null);
    setPackagingItems([]);
    // Reopen product modal
    setShowProductModal(true);
  };

  // Helper function untuk fetch promos (bisa digunakan di berbagai tempat)
  const fetchPromosData = async () => {
    try {
      const res = await fetch(`/api/products-promo`, {
        cache: "no-store",
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json?.success && Array.isArray(json.data)) {
        console.debug("[POS] fetchPromosData success", {
          count: json.data.length,
        });
        setPromos(json.data);
        setPromoByProduct(buildPromoMap(json.data));
        return true;
      } else {
        console.debug("[POS] fetchPromosData failed shape", {
          ok: res.ok,
          success: json?.success,
        });
        setPromos([]);
        setPromoByProduct({});
        return false;
      }
    } catch (e) {
      console.error("Error fetching promos:", e);
      setPromos([]);
      setPromoByProduct({});
      return false;
    }
  };

  // Helper: paksa refresh promo hanya jika ada item promo di keranjang,
  // dan hormati flag in-flight agar tidak terjadi multiple concurrent fetch.
  const forceRefreshPromosIfNeeded = async () => {
    // Cari apakah ada item promo di cart
    const hasPromoInCart = cartItems.some((ci: any) => {
      const type = (ci as any).promoType || "normal";
      return type === "promo";
    });

    if (!hasPromoInCart) {
      // Tidak ada item promo, tidak perlu refresh khusus
      console.debug("[POS] forceRefreshPromosIfNeeded: no promo in cart, skip");
      return true;
    }

    if (promoForcedFetchInFlightRef.current) {
      // Sudah ada forced refresh yang berjalan; anggap ok saja
      console.debug(
        "[POS] forceRefreshPromosIfNeeded: already in-flight, skip new fetch",
      );
      return true;
    }

    promoForcedFetchInFlightRef.current = true;
    try {
      console.debug("[POS] forceRefreshPromosIfNeeded: start forced fetch");
      const ok = await fetchPromosData();
      console.debug("[POS] forceRefreshPromosIfNeeded: done", { ok });
      return ok;
    } finally {
      promoForcedFetchInFlightRef.current = false;
    }
  };

  // Fetch promos with auto-refresh and outlet scoping
  useEffect(() => {
    let intervalId: any;
    let aborter: AbortController | null = null;

    // Hindari overlapping fetch: jika satu request masih jalan, skip yang baru
    let inFlight = false;

    const fetchPromos = async () => {
      try {
        if (inFlight) return;
        inFlight = true;
        if (aborter) aborter.abort();
        aborter = new AbortController();
        // Promo sekarang bersifat global untuk semua outlet/user
        const res = await fetch(`/api/products-promo`, {
          signal: aborter.signal,
          cache: "no-store",
        });

        const json = await res.json().catch(() => ({}));
        if (res.ok && json?.success && Array.isArray(json.data)) {
          setPromos(json.data);
          setPromoByProduct(buildPromoMap(json.data));
        } else {
          setPromos([]);
          setPromoByProduct({});
        }
      } catch (e) {
        if ((e as any)?.name === "AbortError") return;
        setPromos([]);
        setPromoByProduct({});
      } finally {
        inFlight = false;
        setPromosLoading(false);
      }
    };

    // initial
    fetchPromos();

    // auto-refresh:
    // - 15s saat promosRefreshFast = true (setelah transaksi)
    // - 30s saat halaman keranjang/proses payment terbuka
    // - 60s pada kondisi normal
    let intervalMs = 60000;
    if (promosRefreshFast) {
      intervalMs = 15000;
    } else if (showCartPage) {
      intervalMs = 30000;
    }
    intervalId = setInterval(fetchPromos, intervalMs);

    // refresh on tab focus/visibility
    const onVis = () => {
      if (!document.hidden) fetchPromos();
    };
    document.addEventListener("visibilitychange", onVis);

    return () => {
      if (intervalId) clearInterval(intervalId);
      document.removeEventListener("visibilitychange", onVis);
      if (aborter) aborter.abort();
    };
  }, [promosRefreshFast]);

  // Reset modal image loading on product change (must be after selectedProduct is declared, so we place it later)
  const checkPrinterConnected = () => {
    try {
      const settings = loadPrinterSettings();
      // Anggap printer "terhubung" hanya jika setting benar-benar lengkap
      return !!(
        settings &&
        settings.printerEnabled &&
        settings.printerMac &&
        settings.printerName
      );
    } catch {
      return false;
    }
  };

  const guardPrintOrGoToSettings = (onContinue?: () => void) => {
    if (!checkPrinterConnected()) {
      const go = window.confirm(
        "Anda belum menghubungkan Printer!! pergi ke Pengaturan dan Setting printer nya",
      );
      if (go) {
        router.push("/cashier/pengaturan");
      }
      return false;
    }
    if (onContinue) onContinue();
    return true;
  };
  // Loading state
  const [isLoading, setIsLoading] = useState(true);

  // POS States - semua state yang terkait POS
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("Semua Kategori");
  const [cartTotal, setCartTotal] = useState(0);
  const [cartItems, setCartItems] = useState<any[]>([]);
  const cartItemsRef = useRef<any[]>([]);
  cartItemsRef.current = cartItems;
  // Barcode & Custom features removed
  const [showDraftModal, setShowDraftModal] = useState(false);
  const [showProductModal, setShowProductModal] = useState(false);
  // Packaging modal state
  const [showPackagingModal, setShowPackagingModal] = useState(false);
  const [packagingItems, setPackagingItems] = useState<any[]>([]);
  const [pendingProductData, setPendingProductData] = useState<any>(null);
  const [rawMaterialStockData, setRawMaterialStockData] = useState<any>(null);

  // Validation error states
  const [cancelNoteError, setCancelNoteError] = useState("");
  const [payerNameError, setPayerNameError] = useState("");
  const [payerWhatsappError, setPayerWhatsappError] = useState("");
  const [selectedProduct, setSelectedProduct] = useState<any>(null);
  const [selectedPromoVariant, setSelectedPromoVariant] = useState<{
    menu_promo_id: string;
    promo_price?: number;
    note?: string;
    promo_name?: string;
    qty?: number;
    used_qty?: number;
    remaining?: number;
    menu_promo_item_id?: string;
  } | null>(null);

  // Ref untuk menyimpan nilai awal quantity saat modal dibuka
  const initialQuantityRef = useRef<{
    dineIn: string;
    takeAway: string;
  }>({ dineIn: "", takeAway: "" });
  const [productQuantity, setProductQuantity] = useState(1);
  const [dineInQuantity, setDineInQuantity] = useState("");
  const [takeAwayQuantity, setTakeAwayQuantity] = useState("");
  const [productNotes, setProductNotes] = useState("");
  const [showPromoBreakdown, setShowPromoBreakdown] = useState(false);
  const [showCartPage, setShowCartPage] = useState(false);
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [isCancelProcessing, setIsCancelProcessing] = useState(false);
  const [cancelNote, setCancelNote] = useState("");
  const [orderNotes, setOrderNotes] = useState("");
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState("");
  const [showCashPayment, setShowCashPayment] = useState(false);
  const [cashPaymentMethod, setCashPaymentMethod] = useState<
    "CASH" | "QRIS" | "GOFOOD"
  >("CASH");
  const [lastPaymentStep, setLastPaymentStep] = useState<
    "cash" | "method" | null
  >(null);
  const [cashAmount, setCashAmount] = useState<string>("");
  const [cashInput, setCashInput] = useState("");
  const [showPaymentSuccess, setShowPaymentSuccess] = useState(false);
  const [hasPrintedReceipt, setHasPrintedReceipt] = useState(false);
  const [successTransaction, setSuccessTransaction] = useState<any>(null);
  const [orderNumber, setOrderNumber] = useState<string>("");
  const [emailReceipt, setEmailReceipt] = useState("");
  const [whatsappReceipt, setWhatsappReceipt] = useState("");
  const [showPrePaymentForm, setShowPrePaymentForm] = useState(false);

  // Accordion states for receipt
  const [expandedSections, setExpandedSections] = useState({
    TAKE_AWAY: true,
    DINE_IN: true,
  });
  const [expandedTypes, setExpandedTypes] = useState({
    TAKE_AWAY_NORMAL: true,
    TAKE_AWAY_PROMO: true,
    DINE_IN_NORMAL: true,
    DINE_IN_PROMO: true,
  });

  // Refs for hold functionality
  const holdTimeoutRef = useRef<any>(null);
  const holdIntervalRef = useRef<any>(null);

  // Force scrollbar visibility - modal-specific fix
  useEffect(() => {
    const forceScrollbar = () => {
      // Remove existing if any
      const existing = document.getElementById("force-scrollbar");
      if (existing) existing.remove();

      const style = document.createElement("style");
      style.textContent = `
        /* Main content scrollbar - always visible */
        #main-content::-webkit-scrollbar { width: 8px !important; height: 8px !important; }
        #main-content::-webkit-scrollbar-track { background: #f1f1f1 !important; border-radius: 4px !important; }
        #main-content::-webkit-scrollbar-thumb { background: #c1c1c1 !important; border-radius: 4px !important; }
        #main-content::-webkit-scrollbar-thumb:hover { background: #a8a8a8 !important; }
        #main-content::-webkit-scrollbar-corner { background: #f1f1f1 !important; }
        #main-content { scrollbar-width: thin !important; scrollbar-color: #c1c1c1 #f1f1f1 !important; }
        
        /* Modal scrollbar - always visible */
        .overflow-y-auto::-webkit-scrollbar { width: 8px !important; height: 8px !important; }
        .overflow-y-auto::-webkit-scrollbar-track { background: #f1f1f1 !important; border-radius: 4px !important; }
        .overflow-y-auto::-webkit-scrollbar-thumb { background: #c1c1c1 !important; border-radius: 4px !important; }
        .overflow-y-auto::-webkit-scrollbar-thumb:hover { background: #a8a8a8 !important; }
        .overflow-y-auto::-webkit-scrollbar-corner { background: #f1f1f1 !important; }
        .overflow-y-auto { scrollbar-width: thin !important; scrollbar-color: #c1c1c1 #f1f1f1 !important; }
      `;
      style.id = "force-scrollbar";
      document.head.appendChild(style);
    };

    // Force on mount
    forceScrollbar();

    // Force when modal opens/closes
    if (showProductModal) {
      setTimeout(forceScrollbar, 50);
      setTimeout(forceScrollbar, 200);
      setTimeout(forceScrollbar, 500);
      setTimeout(forceScrollbar, 1000);
    }

    // Force periodically to maintain
    const interval = setInterval(forceScrollbar, 3000);

    return () => {
      clearInterval(interval);
      // Keep style persistent - don't remove
    };
  }, [showProductModal]);

  // Normal click ditangani oleh onClick di tombol.
  const startHold = (fn: () => void, stepDelay = 120) => {
    if (holdTimeoutRef.current) {
      clearTimeout(holdTimeoutRef.current);
      holdTimeoutRef.current = null;
    }
    if (holdIntervalRef.current) {
      clearInterval(holdIntervalRef.current);
      holdIntervalRef.current = null;
    }

    holdTimeoutRef.current = setTimeout(() => {
      holdIntervalRef.current = setInterval(fn, stepDelay);
    }, 500); // mulai auto setelah 0.5s ditahan
  };

  const stopHold = () => {
    if (holdTimeoutRef.current) {
      clearTimeout(holdTimeoutRef.current);
      holdTimeoutRef.current = null;
    }
    if (holdIntervalRef.current) {
      clearInterval(holdIntervalRef.current);
      holdIntervalRef.current = null;
    }
  };
  const [payerName, setPayerName] = useState("");
  const [payerWhatsapp, setPayerWhatsapp] = useState("");

  // Customer Selection State
  const [customerSelectionMode, setCustomerSelectionMode] = useState<
    "choice" | "new" | "existing"
  >("choice");
  const [selectedCustomer, setSelectedCustomer] = useState<any>(null);
  const [customers, setCustomers] = useState<any[]>([]);
  const [customersLoading, setCustomersLoading] = useState(false);
  const [customerSearch, setCustomerSearch] = useState("");
  const [customerPage, setCustomerPage] = useState(1);
  const [customerTotalPages, setCustomerTotalPages] = useState(0);
  const [hasSelectedModeBefore, setHasSelectedModeBefore] = useState(false); // Track if user has selected mode before
  const [lastSelectedMode, setLastSelectedMode] = useState<
    "new" | "existing" | null
  >(null); // Remember last selected mode
  const [searchTimeout, setSearchTimeout] = useState<any>(null); // For debouncing
  const [showAutoSaveNotification, setShowAutoSaveNotification] =
    useState(false);
  const [showPdfOverlay, setShowPdfOverlay] = useState(false);
  const [pdfStatus, setPdfStatus] = useState<
    "idle" | "loading" | "success" | "error"
  >("idle");
  const [pdfBlob, setPdfBlob] = useState<Blob | null>(null);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [isSharingPdf, setIsSharingPdf] = useState(false);

  // Promo exhausted handling
  const [showPromoExhaustModal, setShowPromoExhaustModal] = useState(false);
  const [promoExhaustData, setPromoExhaustData] = useState<any | null>(null);
  const [forceIgnorePromo, setForceIgnorePromo] = useState(false);
  const [promoRemovedMessage, setPromoRemovedMessage] = useState<string | null>(
    null,
  );
  const [ignorePromoIds, setIgnorePromoIds] = useState<string[]>([]);
  // Pilihan per-produk saat promo exhausted: "normal" | "split" | "change"
  const [promoExhaustChoices, setPromoExhaustChoices] = useState<
    Record<string, "normal" | "split" | "change">
  >({});
  // Track timestamp terakhir promo exhausted untuk skip modal jika sudah lama
  const [promoExhaustTimestamps, setPromoExhaustTimestamps] = useState<
    Record<string, number>
  >({});

  // Payment Methods State
  const [paymentMethods, setPaymentMethods] = useState<any[]>([]);
  const [paymentMethodsLoading, setPaymentMethodsLoading] = useState(false);

  // Flag pembatalan print supaya PrintProgressModal benar-benar bisa membatalkan proses
  const cancelPrintRef = useRef(false);

  // Compute promo price helpers (top-level)
  // Sekarang promo hanya berdasarkan kolom promo_price (harga setelah diskon).
  // Note tidak lagi dipakai untuk menghitung diskon.
  const computePromoPriceFromNote = (
    _rawNote: string | undefined,
    _basePrice: number,
  ): number | null => {
    return null;
  };

  const getEffectivePromoPrice = (
    productId: string,
    _basePrice: number,
  ): number | null => {
    const p = promoByProduct[String(productId)];
    if (!p || p.promo_price == null) return null;
    const val = Number(p.promo_price);
    if (!Number.isFinite(val)) return null;
    return val;
  };

  // Promo helpers
  const getConsumedPromoQty = (productId: string) => {
    const base = Number(
      products.find((p) => String(p.id) === String(productId))?.price ?? 0,
    );
    const effective = getEffectivePromoPrice(String(productId), base);
    if (!effective) return 0;
    return cartItems
      .filter(
        (ci) =>
          String(ci.id) === String(productId) &&
          Number(ci.price) === Number(effective),
      )
      .reduce((sum, ci) => sum + (Number(ci.quantity) || 0), 0);
  };
  const getRemainingPromoQty = (productId: string) => {
    const promo = promoByProduct[String(productId)];
    const base = Number(
      products.find((p) => String(p.id) === String(productId))?.price ?? 0,
    );
    const effective = getEffectivePromoPrice(String(productId), base);
    if (!promo || !effective) return 0;

    // Base cap dari server: sisa kuota global (qty - used_qty),
    // fallback ke qty jika remaining belum dihitung.
    const serverCap = Number(promo.remaining ?? promo.qty ?? 0);

    // Jika tidak ada batasan dari server, anggap tak terbatas.
    if (!Number.isFinite(serverCap) || serverCap <= 0)
      return Number.MAX_SAFE_INTEGER;

    // Kurangi lagi dengan jumlah yang sudah dipakai di keranjang lokal.
    const consumed = getConsumedPromoQty(String(productId));
    return Math.max(0, serverCap - consumed);
  };

  // Kuota promo dari server untuk kebutuhan tampilan (tanpa mengurangi isi keranjang)
  const getServerPromoQuota = (productId: string) => {
    const promo = promoByProduct[String(productId)];
    if (!promo) return 0;
    const serverCap = Number(promo.remaining ?? promo.qty ?? 0);
    if (!Number.isFinite(serverCap) || serverCap <= 0) return 0;
    return Math.max(0, serverCap);
  };

  // Custom item success notification removed

  // Active draft tracking - prevents multiple drafts for single payment process
  const [activeDraftId, setActiveDraftId] = useState<string | null>(null);

  // Draft visibility management - controls which drafts appear in Draft Page UI
  const [draftVisibility, setDraftVisibility] = useState<{
    [key: string]: boolean;
  }>({});

  type AttendanceGateStatus =
    | "ok"
    | "needCheckIn"
    | "alreadyCheckedOut"
    | "unknown";
  const [attendanceGateMessage, setAttendanceGateMessage] =
    useState<string>("");
  const [showAttendanceGateModal, setShowAttendanceGateModal] = useState(false);
  const hasAutoShownAttendanceGateRef = useRef(false);

  useEffect(() => {
    if (!showAttendanceGateModal) return;
    setShowCartPage(false);
  }, [showAttendanceGateModal]);

  // Reset modal image loading when product changes (now safe, after selectedProduct is declared)
  useEffect(() => {
    setSelectedImgLoaded(false);
  }, [selectedProduct]);

  // Print progress modal states
  const [showPrintProgress, setShowPrintProgress] = useState(false);
  const [printProgress, setPrintProgress] = useState(0);
  const [printStage, setPrintStage] = useState<PrintStage>("preparing");
  const [printError, setPrintError] = useState<string | null>(null);
  // Guard sederhana untuk mencegah spam klik saat proses cetak masih berjalan
  const [isPrintingReceipt, setIsPrintingReceipt] = useState(false);
  // Save transaction overlay
  const [showSaveTxModal, setShowSaveTxModal] = useState(false);
  const [saveTxStatus, setSaveTxStatus] = useState<
    "loading" | "success" | "error"
  >("loading");
  const [saveTxError, setSaveTxError] = useState<string | undefined>();
  const [isClient, setIsClient] = useState(false);

  // State dari Context
  const {
    sidebarOpen,
    activeTab,
    drafts,
    setDrafts,
    showDraftPage,
    setShowDraftPage,
    showMergeModal,
    setShowMergeModal,
  } = useCashierState();

  const { user } = useAuth();

  // State for outlet data
  const [outletName, setOutletName] = useState<string>("Loading...");
  const [outletId, setOutletId] = useState<string>("");

  // Fetch current outlet data
  useEffect(() => {
    const fetchOutletData = async () => {
      try {
        const response = await fetch("/api/outlet/current");

        if (response.ok) {
          const data = await response.json();
          const outletName =
            data.data?.name || data.name || data.outlet_name || "Dawa Kasira";
          const outletId = data.data?.id || data.id || data.outlet_id || "";
          setOutletName(outletName);
          setOutletId(String(outletId));
        } else {
          setOutletName("Dawa Kasira");
          setOutletId("");
        }
      } catch (error) {
        console.error("Error fetching outlet:", error);
        setOutletName("Dawa Kasira");
        setOutletId("");
      }
    };

    fetchOutletData();
  }, []);

  const evaluateAttendanceGate = useCallback(async (): Promise<{
    status: AttendanceGateStatus;
    message: string;
  }> => {
    try {
      const outletRes = await fetch("/api/outlet/current", {
        cache: "no-store",
      });
      const outletJson = await outletRes.json();
      const outlet = outletJson?.data || outletJson;
      const scheduleIn: string | null = outlet?.schedule_in ?? null;
      const scheduleOut: string | null = outlet?.schedule_out ?? null;

      const attendanceRes = await fetch("/api/cashier-absence", {
        cache: "no-store",
      });
      const attendanceJson = await attendanceRes.json();
      const rows: any[] = Array.isArray(attendanceJson?.data)
        ? attendanceJson.data
        : [];

      if (!scheduleIn || !scheduleOut) {
        return {
          status: "unknown",
          message:
            "Jadwal outlet belum disetel. Hubungi admin untuk mengatur jadwal.",
        };
      }

      const now = new Date();
      const getJakartaYMD = (d: Date) =>
        d.toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });

      const makeJakartaDateTime = (ymd: string, t: string) => {
        const tt = String(t).trim();
        return new Date(`${ymd}T${tt}+07:00`);
      };

      const parseDbWibDateTime = (v: any): Date | null => {
        if (!v) return null;
        if (v instanceof Date) return v;
        const s = String(v).trim();
        if (!s) return null;
        // If DB stores timestamp without timezone as 'YYYY-MM-DD HH:mm:ss', treat as WIB.
        if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}/.test(s)) {
          const iso = s.replace(" ", "T");
          return new Date(`${iso}+07:00`);
        }
        // ISO with timezone / Z
        return new Date(s);
      };

      const [inH, inM] = scheduleIn
        .split(":")
        .map((x: string) => Number(x) || 0);
      const [outH, outM] = scheduleOut
        .split(":")
        .map((x: string) => Number(x) || 0);
      const inMinutes = inH * 60 + inM;
      const outMinutes = outH * 60 + outM;
      const isCrossMidnight = outMinutes <= inMinutes;
      const nowJakartaStr = now.toLocaleString("en-US", {
        timeZone: "Asia/Jakarta",
      });
      const nowJakarta = new Date(nowJakartaStr);
      const nowMinutes = nowJakarta.getHours() * 60 + nowJakarta.getMinutes();

      let baseYMD = getJakartaYMD(now);
      if (nowMinutes < inMinutes) {
        const baseMidnightJakarta = new Date(`${baseYMD}T00:00:00+07:00`);
        const prev = new Date(
          baseMidnightJakarta.getTime() - 24 * 60 * 60 * 1000,
        );
        baseYMD = getJakartaYMD(prev);
      }

      const scheduleInToday = makeJakartaDateTime(baseYMD, scheduleIn);
      const scheduleOutTodayRaw = makeJakartaDateTime(baseYMD, scheduleOut);
      const scheduleOutToday = isCrossMidnight
        ? new Date(scheduleOutTodayRaw.getTime() + 24 * 60 * 60 * 1000)
        : scheduleOutTodayRaw;

      const nextScheduleIn = new Date(
        scheduleInToday.getTime() + 24 * 60 * 60 * 1000,
      );

      const windowStart = scheduleInToday;
      const windowEnd = nextScheduleIn;

      const ws = windowStart.getTime();
      const we = windowEnd.getTime();

      // Jika ada sesi absensi yang masih terbuka (belum checkout) tapi check-in-nya
      // berada di luar window saat ini, maka dianggap sesi lama/nyangkut (mis. sampai besok)
      // dan transaksi harus diblokir.
      const openSession =
        rows.find((r) => r?.check_in_time && !r?.check_out_time) || null;
      if (openSession?.check_in_time) {
        // Jika user sudah check-in dan belum check-out, izinkan transaksi
        // SELAMA check-in tersebut masih berada pada window absensi saat ini.
        // Ini mencegah kasus: sudah check-in kemarin, tapi window baru sudah mulai,
        // namun gate tidak pernah muncul lagi.
        const openD = parseDbWibDateTime(openSession.check_in_time);
        const openT = openD ? openD.getTime() : NaN;
        const isInCurrentWindow = openT >= ws && openT <= we;
        if (isInCurrentWindow) {
          return { status: "ok", message: "" };
        }
      }

      const todayRecord =
        rows.find((r) => {
          if (!r?.check_in_time) return false;
          const d = parseDbWibDateTime(r.check_in_time);
          const t = d ? d.getTime() : NaN;
          return t >= ws && t <= we;
        }) || null;

      // Fallback lintas device: jika window timestamp gagal (mis. perbedaan format/tz),
      // gunakan perbandingan tanggal Jakarta dari check_in_time.
      const todayRecordByJakartaDate =
        todayRecord ||
        rows.find((r) => {
          if (!r?.check_in_time) return false;
          const d = parseDbWibDateTime(r.check_in_time);
          if (!d) return false;
          const ymd = d.toLocaleDateString("en-CA", {
            timeZone: "Asia/Jakarta",
          });
          return ymd === baseYMD;
        }) ||
        null;

      if (!todayRecordByJakartaDate?.check_in_time) {
        return {
          status: "needCheckIn",
          message:
            "Anda Tidak boleh Melukukan transaksi karena  belum melakukan absen masuk hari ini",
        };
      }

      // Rule baru: jika sudah ada check-in pada window absensi saat ini,
      // maka transaksi boleh dilakukan dan gate tidak muncul lagi sampai window berikutnya,
      // terlepas dari sudah check-out atau belum.
      return { status: "ok", message: "" };
    } catch {
      return {
        status: "unknown",
        message:
          "Gagal memeriksa status absensi. Coba refresh atau periksa koneksi.",
      };
    }
  }, []);

  const ensureAttendanceForTransaction =
    useCallback(async (): Promise<boolean> => {
      const gate = await evaluateAttendanceGate();
      setAttendanceGateMessage(gate.message);

      if (gate.status !== "ok") {
        setShowAttendanceGateModal(true);
        return false;
      }
      return true;
    }, [evaluateAttendanceGate]);

  useEffect(() => {
    if (!isClient) return;
    if (activeTab !== "produk") return;
    if (showAttendanceGateModal) return;
    if (hasAutoShownAttendanceGateRef.current) return;

    hasAutoShownAttendanceGateRef.current = true;

    (async () => {
      const gate = await evaluateAttendanceGate();
      setAttendanceGateMessage(gate.message);
      if (gate.status !== "ok") {
        setShowAttendanceGateModal(true);
      }
    })();
  }, [activeTab, evaluateAttendanceGate, isClient, showAttendanceGateModal]);

  useEffect(() => {
    if (!isClient) return;
    if (!showAttendanceGateModal) return;

    let cancelled = false;

    const recheck = async () => {
      const gate = await evaluateAttendanceGate();
      if (cancelled) return;
      setAttendanceGateMessage(gate.message);
      if (gate.status === "ok") {
        setShowAttendanceGateModal(false);
      }
    };

    // Initial recheck immediately
    recheck();

    // Poll while modal is open (handles absensi done on another device)
    const id = setInterval(recheck, 12_000);

    // Also recheck when tab becomes visible
    const onVis = () => {
      if (document.visibilityState === "visible") {
        recheck();
      }
    };
    document.addEventListener("visibilitychange", onVis);

    return () => {
      cancelled = true;
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [evaluateAttendanceGate, isClient, showAttendanceGateModal]);

  // Auto-select mode based on previous selection
  useEffect(() => {
    if (showPrePaymentForm && customerSelectionMode === "choice") {
      if (hasSelectedModeBefore && lastSelectedMode) {
        // Auto-select last used mode
        setCustomerSelectionMode(lastSelectedMode);
        if (lastSelectedMode === "existing") {
          fetchCustomers(1, "");
        }
      }
    }
  }, [
    showPrePaymentForm,
    customerSelectionMode,
    hasSelectedModeBefore,
    lastSelectedMode,
  ]);

  // Cleanup search timeout on unmount
  useEffect(() => {
    return () => {
      if (searchTimeout) {
        clearTimeout(searchTimeout);
      }
    };
  }, [searchTimeout]);

  // Fetch customers untuk existing customer selection
  const fetchCustomers = async (page = 1, search = "") => {
    try {
      setCustomersLoading(true);
      const response = await fetch(
        `/api/customer-all?page=${page}&limit=10&search=${search}`,
      );
      const data = await response.json();

      if (data.success) {
        setCustomers(data.data);
        setCustomerTotalPages(data.pagination.totalPages);
        setCustomerPage(page);
      } else {
        console.error("Error fetching customers:", data.message);
        setCustomers([]);
      }
    } catch (error) {
      console.error("Error fetching customers:", error);
      setCustomers([]);
    } finally {
      setCustomersLoading(false);
    }
  };

  // Fetch payment methods from API
  const fetchPaymentMethods = async () => {
    try {
      setPaymentMethodsLoading(true);
      const response = await fetch("/api/payment-method");
      const data = await response.json();

      if (data.success) {
        // Sort payment methods: active & oldest created_at first, then by API order
        const sortedMethods = data.data.sort((a: any, b: any) => {
          // Active methods always come first
          if (a.is_active !== b.is_active) {
            return b.is_active ? 1 : -1;
          }

          // If both active or both inactive, sort by created_at (oldest first)
          if (a.is_active && b.is_active) {
            const dateA = a.created_at ? new Date(a.created_at).getTime() : 0;
            const dateB = b.created_at ? new Date(b.created_at).getTime() : 0;
            return dateA - dateB;
          }

          // If both inactive, maintain API order (by category priority)
          return 0;
        });

        setPaymentMethods(sortedMethods);
      } else {
        console.error("Error fetching payment methods:", data.message);
        setPaymentMethods([]);
      }
    } catch (error) {
      console.error("Error fetching payment methods:", error);
      setPaymentMethods([]);
    } finally {
      setPaymentMethodsLoading(false);
    }
  };

  // Fetch payment methods when modal opens
  useEffect(() => {
    if (showPaymentModal) {
      fetchPaymentMethods();
    }
  }, [showPaymentModal]);

  // Helper: format rupiah dengan 2 desimal
  const formatRupiah = (amount: any): string => {
    return Number(amount ?? 0).toLocaleString("id-ID", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  };

  // Helper: normalisasi nomor WA ke format +62
  const normalizeToPlus62 = (raw: string) => {
    if (!raw) return "";
    // hapus semua karakter non-digit dan non-plus
    let s = (raw || "").trim();
    // Jika mulai dengan +, keep it, else remove non-digits
    s = s.replace(/[^0-9+]/g, "");

    // Jika dimulai dengan +, ubah +62xxx sesuai kebutuhan
    if (s.startsWith("+")) {
      // jika +62 sudah ada, return
      if (s.startsWith("+62")) return s;
      // jika +0x atau +8x coba ambil angka setelah + dan normalisasi
      // fallback: ubah +xxx menjadi +62 + digits (but prefer to try replace leading +0 or +8)
      const digits = s.replace(/\D/g, "");
      if (digits.startsWith("62")) return `+${digits}`;
      // jika tidak bisa dipastikan, return +62 + digits terakhir (abaikan leading 0)
      const cleaned = digits.replace(/^0+/, "");
      return `+62${cleaned}`;
    }

    // Jika mulai dengan 0 (contoh: 0812...), ganti leading 0 -> +62
    if (s.startsWith("0")) {
      const cleaned = s.replace(/^0+/, "");
      return `+62${cleaned}`;
    }

    // Jika mulai dengan 62 (mis. 62812...), tambahkan +
    if (s.startsWith("62")) return `+${s}`;

    // Jika angka lainnya (mis. 812...), tambahkan +62 di depan
    const digitsOnly = s.replace(/\D/g, "");
    return `+62${digitsOnly}`;
  };

  // Function to make active draft visible when errors occur
  const makeDraftVisible = () => {
    if (activeDraftId) {
      const existingDrafts = JSON.parse(
        localStorage.getItem("posDrafts") || "[]",
      );
      const currentUser = user?.username || user?.id || "unknown";
      const draftIndex = existingDrafts.findIndex(
        (d: any) =>
          d.id === activeDraftId && (d.kasir === currentUser || !d.kasir),
      );
      if (draftIndex >= 0) {
        existingDrafts[draftIndex].isVisible = true;
        localStorage.setItem("posDrafts", JSON.stringify(existingDrafts));

        // Update drafts state to show the newly visible draft (filtered by current user)
        const visibleDrafts = existingDrafts.filter(
          (d: any) =>
            d.isVisible !== false && (d.kasir === currentUser || !d.kasir),
        );
        setDrafts(visibleDrafts);
      }
    }
  };

  // Function to hide active draft during payment process
  const hideActiveDraft = () => {
    if (activeDraftId) {
      const existingDrafts = JSON.parse(
        localStorage.getItem("posDrafts") || "[]",
      );
      const currentUser = user?.username || user?.id || "unknown";
      const draftIndex = existingDrafts.findIndex(
        (d: any) =>
          d.id === activeDraftId && (d.kasir === currentUser || !d.kasir),
      );
      if (draftIndex >= 0) {
        existingDrafts[draftIndex].isVisible = false;
        localStorage.setItem("posDrafts", JSON.stringify(existingDrafts));

        // Update drafts state to hide the draft (filtered by current user)
        const visibleDrafts = existingDrafts.filter(
          (d: any) =>
            d.isVisible !== false && (d.kasir === currentUser || !d.kasir),
        );
        setDrafts(visibleDrafts);
      }
    }
  };

  // Draft Management Functions
  // Save draft to database
  const saveDraftToDatabase = async () => {
    if (cartItems.length === 0 || cartTotal === 0) return;

    // Show modal with loading status
    setShowDraftSaveModal(true);
    setDraftSaveStatus("loading");
    setDraftSaveMessage("");

    try {
      // Generate order number with outlet ID for draft
      const draftOrderNumber = await generateOrderNumberTransaction(
        outletId,
        "draft",
        selectedPaymentMethod,
      );

      // Calculate totals
      const { subtotalAll, sumPromoAfterAll, totalAll } =
        getCartTotalsWithDiscount();

      // Build transaction items
      const draftTransactionItems = buildTransactionItems();

      // Prepare payload for draft
      const payload = {
        customer_name: payerName?.trim() || "",
        wa_number: normalizeToPlus62(payerWhatsapp || whatsappReceipt || ""),
        customer_id: selectedCustomer?.id || null,
        order_number: draftOrderNumber,
        total_amount: subtotalAll,
        discount_amount: sumPromoAfterAll,
        paid_amount: getEvaluatedCashInput(),
        change_amount: Math.max(0, getEvaluatedCashInput() - totalAll),
        payment_method_code: selectedPaymentMethod || "CASH",
        reciept_url: null,
        note: orderNotes,
        status: "draft", // Draft status
        items: draftTransactionItems,
        ignore_promo: false, // Keep promos like processPayment
        ignore_promo_ids: [],
      };

      // Save to database
      const response = await fetch("/api/transaction", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        throw new Error("Gagal menyimpan draft ke database");
      }

      const result = await response.json();

      // Show success modal
      setDraftSaveStatus("success");
      setDraftSaveMessage("Draft berhasil disimpan ke database");

      // Hide active draft after successful save
      hideActiveDraft();

      await notifyWithVibration("success", "Draft berhasil disimpan!");
    } catch (error) {
      console.error("Error saving draft:", error);
      setDraftSaveStatus("error");
      setDraftSaveMessage(
        error instanceof Error
          ? error.message
          : "Gagal menyimpan draft ke database",
      );
      await notifyWithVibration("error", "Gagal menyimpan draft");
    }
  };

  // Close draft save modal
  const closeDraftSaveModal = () => {
    // If draft was successfully saved, reset the transaction
    if (draftSaveStatus === "success") {
      resetPaymentProcess();
    }

    setShowDraftSaveModal(false);
    setDraftSaveStatus("loading");
    setDraftSaveMessage("");
  };

  // Retry draft save
  const retryDraftSave = () => {
    closeDraftSaveModal();
    setTimeout(() => saveDraftToDatabase(), 5000);
  };

  const getCurrentPaymentStep = () => {
    if (showCashPayment) return "cash-payment";
    if (showPaymentModal) return "payment-method";
    if (showPrePaymentForm) return "pre-payment";
    if (showCartPage) return "cart";
    return "items";
  };

  const loadDraft = (draftId: string) => {
    const existingDrafts = JSON.parse(
      localStorage.getItem("posDrafts") || "[]",
    );
    const loggedInUser = user?.username || user?.id || "unknown";
    const draft = existingDrafts.find(
      (d: any) => d.id === draftId && (d.kasir === loggedInUser || !d.kasir), // Only load drafts from current user
    );

    if (!draft) return false;

    // Check if there's already a payment in progress
    if (
      cartItems.length > 0 ||
      showCartPage ||
      showPrePaymentForm ||
      showPaymentModal ||
      showCashPayment
    ) {
      const confirm = window.confirm(
        "Selesaikan Proses Pembayaran yang sedang anda lakukan Baru lanjut ke Proses Pembayaran Ini!",
      );
      if (!confirm) return false;
    }

    // Reset promo exhausted / ignore-promo state sebelum menerapkan draft
    setShowPromoExhaustModal(false);
    setPromoExhaustData(null);
    setPromoExhaustChoices({});
    setForceIgnorePromo(false);
    setIgnorePromoIds([]);

    // Load draft data dengan normalisasi ulang terhadap promo yang masih berlaku
    const normalizedItems = (draft.cartItems || []).map((item: any) => {
      const product = products.find((p) => String(p.id) === String(item.id));
      const basePrice = Number(product?.price ?? item.price ?? 0);
      const promo = promoByProduct[String(item.id)];
      const hasPromoNow =
        promo &&
        promo.promo_price != null &&
        Number(promo.promo_price) > 0 &&
        Number(promo.promo_price) < basePrice;

      const qty = Number(item.quantity || 0);

      if (hasPromoNow) {
        const promoPrice = Number(promo.promo_price);
        return {
          ...item,
          price: promoPrice,
          totalPrice: promoPrice * qty,
        };
      }

      return {
        ...item,
        price: basePrice,
        totalPrice: basePrice * qty,
      };
    });

    setCartItems(normalizedItems);
    setCartTotal(draft.cartTotal || 0);
    setPayerName(draft.payerName || "");
    setPayerWhatsapp(draft.payerWhatsapp || "");
    setOrderNotes(draft.orderNotes || "");

    // Restore to the correct payment step
    const step = draft.paymentStep || "items";
    setShowCartPage(step === "cart");
    setShowPrePaymentForm(step === "pre-payment");
    setShowPaymentModal(step === "payment-method");
    setShowCashPayment(step === "cash-payment");

    // Set this as active draft - will update instead of creating new
    setActiveDraftId(draftId);

    // Remove draft from storage (since it's being loaded/edited)
    const updatedDrafts = existingDrafts.filter((d: any) => d.id !== draftId);
    localStorage.setItem("posDrafts", JSON.stringify(updatedDrafts));

    // Update drafts state to hide the loaded draft and filter by current user
    const visibleDrafts = updatedDrafts.filter(
      (d: any) =>
        d.isVisible !== false && (d.kasir === loggedInUser || !d.kasir),
    );
    setDrafts(visibleDrafts);

    return true;
  };

  const deleteDraft = (draftId: string) => {
    const existingDrafts = JSON.parse(
      localStorage.getItem("posDrafts") || "[]",
    );
    const currentUser = user?.username || user?.id || "unknown";
    // Only allow deleting drafts from current user
    const draft = existingDrafts.find(
      (d: any) => d.id === draftId && (d.kasir === currentUser || !d.kasir),
    );
    if (!draft) return; // Don't delete if not owned by current user

    const updatedDrafts = existingDrafts.filter((d: any) => d.id !== draftId);
    localStorage.setItem("posDrafts", JSON.stringify(updatedDrafts));

    // Update drafts state to show only visible drafts and filter by current user
    const visibleDrafts = updatedDrafts.filter(
      (d: any) =>
        d.isVisible !== false && (d.kasir === currentUser || !d.kasir),
    );
    setDrafts(visibleDrafts);
  };

  const deleteAllDraftsForCurrentUser = () => {
    const existingDrafts = JSON.parse(
      localStorage.getItem("posDrafts") || "[]",
    );
    const currentUser = user?.username || user?.id || "unknown";

    // Hanya hapus draft milik user saat ini (atau draft lama tanpa kasir)
    const updatedDrafts = existingDrafts.filter(
      (d: any) => !(d.kasir === currentUser || !d.kasir),
    );

    localStorage.setItem("posDrafts", JSON.stringify(updatedDrafts));

    const visibleDrafts = updatedDrafts.filter(
      (d: any) =>
        d.isVisible !== false && (d.kasir === currentUser || !d.kasir),
    );
    setDrafts(visibleDrafts);

    // Reset activeDraftId jika draft aktif milik user ini ikut terhapus
    if (activeDraftId) {
      const stillExists = updatedDrafts.some(
        (d: any) => d.id === activeDraftId,
      );
      if (!stillExists) {
        setActiveDraftId(null);
      }
    }
  };

  // Load drafts on component mount - ensure it runs after user is loaded and on every render
  useEffect(() => {
    if (!user) return; // Wait for user to be loaded

    const loadDrafts = () => {
      const savedDrafts = JSON.parse(localStorage.getItem("posDrafts") || "[]");
      const currentUser = user?.username || user?.id || "unknown";

      // Check if a draft was made visible after page reload (only for current user)
      const draftMadeVisible = localStorage.getItem("draftMadeVisible");
      const lastVisibleDraftId = localStorage.getItem("lastVisibleDraftId");

      if (draftMadeVisible === "true" && lastVisibleDraftId) {
        // Find and ensure the draft is visible (only if owned by current user)
        const draftIndex = savedDrafts.findIndex(
          (d: any) =>
            d.id === lastVisibleDraftId &&
            (d.kasir === currentUser || !d.kasir),
        );
        if (draftIndex >= 0) {
          savedDrafts[draftIndex].isVisible = true;
          localStorage.setItem("posDrafts", JSON.stringify(savedDrafts));
        }

        // Clear the flags
        localStorage.removeItem("draftMadeVisible");
        localStorage.removeItem("lastVisibleDraftId");
      }

      // After page refresh, ensure all valid drafts are visible (only for current user)
      // This fixes the issue where drafts stay hidden after refresh
      let hasChanges = false;
      savedDrafts.forEach((draft: any) => {
        // Only process drafts owned by current user
        if (draft.kasir && draft.kasir !== currentUser) return;

        if (
          draft &&
          draft.id &&
          draft.timestamp &&
          Array.isArray(draft.cartItems) &&
          draft.cartItems.length > 0 &&
          typeof draft.cartTotal === "number" &&
          draft.cartTotal > 0
        ) {
          if (draft.isVisible === false) {
            draft.isVisible = true;
            hasChanges = true;
          }
        }
      });

      if (hasChanges) {
        localStorage.setItem("posDrafts", JSON.stringify(savedDrafts));
      }

      // Filter out corrupted drafts, empty drafts, and filter by current user
      const validDrafts = savedDrafts.filter((draft: any) => {
        // Check all required fields exist
        if (!draft || !draft.id || !draft.timestamp) return false;

        // Filter by current user (include drafts without kasir for backward compatibility)
        if (draft.kasir && draft.kasir !== currentUser) return false;

        // Check cartItems exists and is not empty
        if (!Array.isArray(draft.cartItems) || draft.cartItems.length === 0)
          return false;

        // Check cartTotal exists and is greater than 0
        if (typeof draft.cartTotal !== "number" || draft.cartTotal <= 0)
          return false;

        return true;
      });

      // Update state with all valid drafts filtered by current user
      setDrafts(validDrafts);

      // Always save the cleaned version to prevent empty drafts from persisting
      localStorage.setItem("posDrafts", JSON.stringify(savedDrafts));

      // Also clean the old "drafts" key if it exists
      const oldDrafts = JSON.parse(localStorage.getItem("drafts") || "[]");
      const validOldDrafts = oldDrafts.filter(
        (draft: any) =>
          draft &&
          draft.items &&
          Array.isArray(draft.items) &&
          draft.items.length > 0 &&
          draft.total > 0,
      );
      if (validOldDrafts.length !== oldDrafts.length) {
        localStorage.setItem("drafts", JSON.stringify(validOldDrafts));
      }
    };

    // Load drafts immediately
    loadDrafts();

    // Also set up a listener for storage changes (in case drafts are updated from another tab)
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === "posDrafts") {
        loadDrafts();
      }
    };

    window.addEventListener("storage", handleStorageChange);

    return () => {
      window.removeEventListener("storage", handleStorageChange);
    };
  }, [user, setDrafts]);

  // API-based products and categories
  const [products, setProducts] = useState<any[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [productsLoading, setProductsLoading] = useState(true);
  const [categoriesLoading, setCategoriesLoading] = useState(true);

  // Network state tracking
  const [isOnline, setIsOnline] = useState(true);
  const [networkError, setNetworkError] = useState(false);

  // Payment state persistence
  const savePaymentState = () => {
    if (
      cartItems.length > 0 &&
      (showCartPage ||
        showPrePaymentForm ||
        showPaymentModal ||
        showCashPayment)
    ) {
      const state = {
        cartItems,
        cartTotal,
        payerName,
        payerWhatsapp,
        orderNotes,
        currentStep: getCurrentPaymentStep(),
        timestamp: new Date().toISOString(),
      };
      localStorage.setItem("activePayment", JSON.stringify(state));
    }
  };

  const restorePaymentState = () => {
    // Don't restore after refresh, clear it to prevent payment continuation
    localStorage.removeItem("activePayment");
  };

  // Fetch products from API sekali saat halaman dirender
  useEffect(() => {
    let aborter: AbortController | null = null;

    const fetchProducts = async () => {
      try {
        if (aborter) aborter.abort();
        aborter = new AbortController();
        const response = await fetch("/api/products", {
          signal: aborter.signal,
          cache: "no-store",
        });
        if (!response.ok) throw new Error("Failed to fetch products");
        const data = await response.json();

        if (data.success && data.data) {
          const mappedProducts = data.data.map((item: any) => ({
            id: item.id,
            name: item.product_name,
            price: item.selling_price,
            image: item.image || "/images/placeholders/150x150.svg",
            category: item.category_name || "Uncategorized",
            unit_cost: Number(item.modal_plus_head || 0),
          }));

          const getPrio = (cat: string) => {
            const low = cat.toLowerCase();
            if (low.includes("minuman")) return 1;
            if (low.includes("makanan")) return 2;
            if (low.includes("add on")) return 3;
            return 4;
          };
          mappedProducts.sort((a: any, b: any) => {
            const pA = getPrio(a.category);
            const pB = getPrio(b.category);
            if (pA !== pB) return pA - pB;
            return a.name.localeCompare(b.name);
          });

          setProducts(mappedProducts);
        }
      } catch (error) {
        if ((error as any)?.name === "AbortError") return;
        console.error("Error fetching products:", error);
        // Make draft visible when API fails during payment process
        makeDraftVisible();
        // Jangan kosongkan products secara paksa di sini agar data lama tidak hilang
      } finally {
        setProductsLoading(false);
      }
    };

    // Initial fetch ketika halaman dirender
    fetchProducts();

    return () => {
      if (aborter) aborter.abort();
    };
  }, []);

  // Fetch categories from API
  useEffect(() => {
    const fetchCategories = async () => {
      try {
        const response = await fetch("/api/products-category");
        if (!response.ok) throw new Error("Failed to fetch categories");
        const data = await response.json();

        if (data.success && data.data) {
          const categoryNames = data.data.map((item: any) => item.name);
          const getPrio = (name: string) => {
            const low = name.toLowerCase();
            if (low.includes("minuman")) return 1;
            if (low.includes("makanan")) return 2;
            if (low.includes("add on")) return 3;
            return 4;
          };
          categoryNames.sort((a: string, b: string) => {
            const pA = getPrio(a);
            const pB = getPrio(b);
            if (pA !== pB) return pA - pB;
            return a.localeCompare(b);
          });
          setCategories(["Semua Kategori", ...categoryNames]);
        }
      } catch (error) {
        console.error("Error fetching categories:", error);
        // Make draft visible when API fails during payment process
        makeDraftVisible();
        // Fallback to default categories
        setCategories([
          "Semua Kategori",
          "Makanan",
          "Minuman",
          "Snack",
          "Dessert",
        ]);
      } finally {
        setCategoriesLoading(false);
      }
    };

    fetchCategories();
  }, []);

  // Network state detection
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      setNetworkError(false);
    };

    const handleOffline = () => {
      setIsOnline(false);
      setNetworkError(true);
      // Make draft visible when going offline during payment process
      makeDraftVisible();
    };

    // Set initial state
    setIsOnline(navigator.onLine);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  // Smart auto-save draft - only save under specific conditions
  useEffect(() => {
    // Conditions for auto-save:
    // 1. Payment process active (steps 2-5)
    // 2. Network issues OR multi-step form (wizard)
    const inPaymentProcess =
      (showCartPage ||
        showPrePaymentForm ||
        showPaymentModal ||
        showCashPayment) &&
      cartItems.length > 0 &&
      cartTotal > 0 &&
      !showPaymentSuccess;

    if (inPaymentProcess) {
      // Check if we should auto-save based on conditions
      const shouldAutoSave =
        networkError || // 1. Network issues
        !isOnline || // 1. Offline mode
        inPaymentProcess; // 6. Multi-step form (always for payment process)

      // Auto-save disabled - using manual draft save to database instead
      // Users can now manually save drafts using the "Simpan Draft" button
    }
  }, [
    showCartPage,
    showPrePaymentForm,
    showPaymentModal,
    showCashPayment,
    cartItems,
    cartTotal,
    payerName,
    payerWhatsapp,
    orderNotes,
    showPaymentSuccess,
    networkError,
    isOnline,
  ]);

  // Restore payment state on mount
  useEffect(() => {
    restorePaymentState();
  }, []);

  // Auto-save payment state on changes
  useEffect(() => {
    savePaymentState();
  }, [
    cartItems,
    cartTotal,
    payerName,
    payerWhatsapp,
    orderNotes,
    showCartPage,
    showPrePaymentForm,
    showPaymentModal,
    showCashPayment,
  ]);

  // Handle beforeunload to show confirmation dialog on refresh/close
  useEffect(() => {
    // Capture current state values
    const stateSnapshot = {
      cartItems,
      cartTotal,
      payerName,
      payerWhatsapp,
      orderNotes,
      showCartPage,
      showPrePaymentForm,
      showPaymentModal,
      showCashPayment,
      activeDraftId,
    };

    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      // Condition 1: Regular page (not in payment process 2-5)
      const hasItemsButNotInPayment =
        stateSnapshot.cartItems.length > 0 &&
        !stateSnapshot.showCartPage &&
        !stateSnapshot.showPrePaymentForm &&
        !stateSnapshot.showPaymentModal &&
        !stateSnapshot.showCashPayment;

      // Condition 2: In payment process (steps 2-5)
      const inPaymentProcess =
        stateSnapshot.cartItems.length > 0 &&
        stateSnapshot.cartTotal > 0 &&
        (stateSnapshot.showCartPage ||
          stateSnapshot.showPrePaymentForm ||
          stateSnapshot.showPaymentModal ||
          stateSnapshot.showCashPayment);

      if (hasItemsButNotInPayment) {
        // Regular page with items - show standard confirmation
        e.preventDefault();
        e.returnValue = ""; // Browser's default message
      } else if (inPaymentProcess) {
        // Payment process - show custom confirmation
        e.preventDefault();
        e.returnValue = "Changes you made may not be saved.";
      }
      // If neither condition, allow normal refresh without confirmation
    };

    // Handle page unload to save draft
    const handleUnload = () => {
      const inPaymentProcess =
        stateSnapshot.cartItems.length > 0 &&
        stateSnapshot.cartTotal > 0 &&
        (stateSnapshot.showCartPage ||
          stateSnapshot.showPrePaymentForm ||
          stateSnapshot.showPaymentModal ||
          stateSnapshot.showCashPayment);

      if (inPaymentProcess) {
        try {
          const existingDrafts = JSON.parse(
            localStorage.getItem("posDrafts") || "[]",
          );

          // Determine current payment step
          let currentStep = "items";
          if (stateSnapshot.showCashPayment) currentStep = "cash-payment";
          else if (stateSnapshot.showPaymentModal)
            currentStep = "payment-method";
          else if (stateSnapshot.showPrePaymentForm)
            currentStep = "pre-payment";
          else if (stateSnapshot.showCartPage) currentStep = "cart";

          // Use activeDraftId if exists, otherwise create new
          const draftId = stateSnapshot.activeDraftId || Date.now().toString();

          const draftData = {
            id: draftId,
            timestamp: stateSnapshot.activeDraftId
              ? existingDrafts.find((d: any) => d.id === draftId)?.timestamp ||
              new Date().toISOString()
              : new Date().toISOString(),
            isVisible: true, // Make draft visible in Draft Page after unload
            cartItems: [...stateSnapshot.cartItems],
            cartTotal: stateSnapshot.cartTotal,
            payerName: stateSnapshot.payerName,
            payerWhatsapp: stateSnapshot.payerWhatsapp,
            orderNotes: stateSnapshot.orderNotes,
            paymentStep: currentStep,
            kasir: user?.username || user?.id || "unknown", // Add kasir field
          };

          const existingDraftIndex = existingDrafts.findIndex(
            (d: any) => d.id === draftId,
          );

          if (existingDraftIndex >= 0) {
            // Update existing draft and make it visible
            existingDrafts[existingDraftIndex] = draftData;
          } else {
            // Create new draft
            existingDrafts.unshift(draftData);
          }

          // Save to localStorage with synchronous method
          localStorage.setItem("posDrafts", JSON.stringify(existingDrafts));

          // Also save a backup flag to ensure draft is visible after reload
          localStorage.setItem("draftMadeVisible", "true");
          localStorage.setItem("lastVisibleDraftId", draftId);
        } catch (error) {
          console.error("Error saving draft on unload:", error);
        }
      }
    };

    window.addEventListener("beforeunload", handleBeforeUnload);
    window.addEventListener("unload", handleUnload);
    window.addEventListener("pagehide", handleUnload); // Use pagehide for better reliability

    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
      window.removeEventListener("unload", handleUnload);
      window.removeEventListener("pagehide", handleUnload);
    };
  }, [
    cartItems,
    cartTotal,
    payerName,
    payerWhatsapp,
    orderNotes,
    showCartPage,
    showPrePaymentForm,
    showPaymentModal,
    showCashPayment,
    activeDraftId,
  ]);

  // Simulate loading
  useEffect(() => {
    const timer = setTimeout(() => {
      setIsLoading(false);
    }, 1000);
    return () => clearTimeout(timer);
  }, []);
  useEffect(() => {
    setIsClient(true);
  }, []);

  // Lock background scroll when modals/pages are open
  useEffect(() => {
    const html = document.documentElement;
    const shouldLock =
      showDraftPage ||
      showMergeModal ||
      showProductModal ||
      showAttendanceGateModal;

    const body = document.body;

    const preventScroll = (e: Event) => {
      const target = e.target as HTMLElement | null;
      if (target && typeof (target as any).closest === "function") {
        // Allow scroll interactions inside whitelisted modal containers.
        // This prevents global scroll-lock from breaking modal internal scrolling.
        const allowed = (target as any).closest(
          "[data-scroll-lock-ignore='true']",
        );
        if (allowed) return;
      }
      e.preventDefault();
    };

    const preventKeys = (e: KeyboardEvent) => {
      const keys = [
        "ArrowUp",
        "ArrowDown",
        "PageUp",
        "PageDown",
        "Home",
        "End",
        " ",
      ];
      if (keys.includes(e.key)) {
        e.preventDefault();
      }
    };

    if (shouldLock) {
      const scrollY = window.scrollY;

      body.style.overflow = "hidden";
      html.style.overflow = "hidden";
      body.style.position = "fixed";
      body.style.top = `-${scrollY}px`;
      body.style.left = "0";
      body.style.right = "0";
      body.style.width = "100%";

      window.addEventListener("wheel", preventScroll, { passive: false });
      window.addEventListener("touchmove", preventScroll, { passive: false });
      window.addEventListener("keydown", preventKeys, { passive: false });

      return () => {
        window.removeEventListener("wheel", preventScroll as any);
        window.removeEventListener("touchmove", preventScroll as any);
        window.removeEventListener("keydown", preventKeys as any);

        body.style.overflow = "";
        html.style.overflow = "";
        body.style.position = "";
        body.style.top = "";
        body.style.left = "";
        body.style.right = "";
        body.style.width = "";

        window.scrollTo(0, scrollY);
      };
    }

    body.style.overflow = "";
    html.style.overflow = "";
    body.style.position = "";
    body.style.top = "";
    body.style.left = "";
    body.style.right = "";
    body.style.width = "";
    return;
  }, [
    showDraftPage,
    showMergeModal,
    showProductModal,
    showAttendanceGateModal,
  ]);

  // Check preserve cart data when cart items change from >0 to 0
  useEffect(() => {
    if (cartItems.length === 0) {
      checkAndSetPreserveCartData();
    }
  }, [cartItems.length]);

  // Show auto-save notification
  const showAutoSaveToast = () => {
    setShowAutoSaveNotification(true);
    setTimeout(() => {
      setShowAutoSaveNotification(false);
    }, 3000);
  };

  // Update quantity function for CartItem component
  const updateQuantity = (id: string, quantity: number) => {
    setCartItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, quantity } : item)),
    );
  };

  // Fungsi untuk mengecek kondisi form dan menetapkan preserve flag
  const checkAndSetPreserveCartData = () => {
    // Cek apakah keranjang kosong
    const isCartEmpty = cartItems.length === 0;

    if (!isCartEmpty) return;

    // Cek apakah ada data yang perlu dipreserve
    const hasNote = orderNotes && orderNotes.trim() !== "";
    const hasCustomerMode =
      customerSelectionMode !== "choice" || hasSelectedModeBefore;
    const hasCustomerName =
      customerSelectionMode === "new" ? true : selectedCustomer !== null;
    const hasCustomerWhatsapp =
      customerSelectionMode === "new"
        ? payerWhatsapp && payerWhatsapp.trim() !== ""
        : selectedCustomer?.wa_number;
    const hasPaymentMethod =
      selectedPaymentMethod && selectedPaymentMethod !== "";
    const hasCashInput = cashInput && cashInput.trim() !== "";

    // Jika ada note atau data form yang berarti, set preserve flag
    // Hanya hitung sebagai data berarti jika ada note ATAU customer info lengkap ATAU payment info lengkap
    const hasMeaningfulData =
      hasNote ||
      (hasCustomerMode && hasCustomerName && hasCustomerWhatsapp) ||
      (hasPaymentMethod && hasCashInput);

    // Set preserve flag berdasarkan apakah ada data berarti
    setPreserveCartData(hasMeaningfulData);
  };

  // Remove from cart function for CartItem component
  const removeFromCart = (
    id: string,
    itemType?: string,
    orderType?: string,
  ) => {
    setCartItems((prev) => {
      let newItems;

      // Jika itemType dan orderType disediakan, filter berdasarkan ketiganya
      if (itemType && orderType) {
        newItems = prev.filter((item) => {
          const isSameItem =
            String(item.id) === String(id) &&
            (item as any).item_type === itemType &&
            (item as any).order_type === orderType;
          return !isSameItem;
        });
      } else {
        // Fallback: filter hanya by id (untuk compatibility)
        newItems = prev.filter((item) => item.id !== id);
      }

      console.log("New cartItems length:", newItems.length);
      console.log("Previous cartItems length:", prev.length);

      // Jika ini adalah produk terakhir dan keranjang akan kosong, cek kondisi untuk preserve cart data
      if (newItems.length === 0 && prev.length > 0) {
        // Cek kondisi untuk preserve cart data
        checkAndSetPreserveCartData();
      }
      return newItems;
    });
  };

  const addToCart = (product: any) => {
    const existingItem = cartItems.find((item) => item.id === product.id);
    if (existingItem) {
      setCartItems(
        cartItems.map((item) =>
          item.id === product.id
            ? {
              ...item,
              quantity: item.quantity + 1,
              totalPrice: item.price * (item.quantity + 1),
            }
            : item,
        ),
      );
    } else {
      const newItem = {
        ...product,
        quantity: 1,
        notes: "",
        totalPrice: product.price,
        isCustom: false,
      };
      setCartItems([...cartItems, newItem]);
    }
  };

  const handleProductClick = async (
    product: any,
    variant?: {
      menu_promo_id: string;
      promo_price?: number;
      note?: string;
      promo_name?: string;
      qty?: number;
      used_qty?: number;
      remaining?: number;
    } | null,
  ) => {
    const ok = await ensureAttendanceForTransaction();
    if (!ok) return;
    // Langsung buka modal tanpa menambah ke cart
    openProductModal(product, variant);
  };

  // Helper untuk menghitung global promo quota yang tersedia
  const getGlobalPromoRemaining = (productId: string, promoVariant: any) => {
    if (!promoVariant) return undefined;

    const totalQuota =
      promoVariant.remaining != null
        ? Number(promoVariant.remaining)
        : undefined;

    if (totalQuota === undefined || !Number.isFinite(totalQuota)) {
      return undefined;
    }

    // Hitung total quantity yang sudah digunakan di cart untuk promo ini (semua order type)
    const usedQty = cartItems
      .filter((item) => {
        const itemPromoId = (item as any).menu_promo_id || "";
        const variantPromoId = promoVariant?.menu_promo_id || "";

        return (
          String(item.id) === String(productId) &&
          itemPromoId === variantPromoId &&
          (item as any).promoType === "PROMO"
        );
      })
      .reduce((sum, item) => sum + (Number(item.quantity) || 0), 0);

    return Math.max(0, totalQuota - usedQty);
  };

  const openProductModal = (
    product: any,
    variant: {
      menu_promo_id: string;
      promo_price?: number;
      note?: string;
      promo_name?: string;
      qty?: number;
      used_qty?: number;
      remaining?: number;
    } | null = null,
  ) => {
    // Ensure no other modals are open
    if (showDraftModal || showCartPage || showCancelModal || showPaymentModal) {
      return; // Don't open if other modals are open
    }

    // Cek apakah produk sudah ada di cart
    const existingItems = cartItems.filter(
      (item) => String(item.id) === String(product.id),
    );

    // Default values
    let dineInQty = "";
    let takeAwayQty = "";
    let shouldOverride = false;

    if (existingItems.length > 0) {
      // Produk sudah ada di cart, tampilkan quantity yang sudah ada
      existingItems.forEach((item: any) => {
        const itemType = (item as any).promoType || "normal";
        const orderType = (item as any).order_type || "DINE_IN";
        const itemPromoId = (item as any).menu_promo_id || "";
        const variantPromoId = variant?.menu_promo_id || "";

        // Cek apakah ini item yang sama (id + promo type + order type)
        const isSameItem =
          String(item.id) === String(product.id) &&
          itemType === (variant ? "promo" : "normal") &&
          itemPromoId === variantPromoId;

        if (isSameItem) {
          if (orderType === "DINE_IN") {
            dineInQty = String(item.quantity || "");
          } else if (orderType === "TAKE_AWAY") {
            takeAwayQty = String(item.quantity || "");
          }
        }
      });

      // Jika ada item yang cocok, set flag untuk override
      if (dineInQty || takeAwayQty) {
        shouldOverride = true;
      }
    }

    // Set flag untuk override qty yang ada
    setModalOverrideExistingQty(shouldOverride);

    // Simpan nilai awal quantity untuk revert logic
    initialQuantityRef.current = {
      dineIn: dineInQty,
      takeAway: takeAwayQty,
    };

    setSelectedProduct(product);
    setSelectedPromoVariant(variant);
    setProductQuantity(1);
    setDineInQuantity(dineInQty);
    setTakeAwayQuantity(takeAwayQty);
    setProductNotes("");
    setShowPromoBreakdown(false);
    setShowProductModal(true);
  };

  const closeProductModal = () => {
    setShowProductModal(false);
    setSelectedProduct(null);
    setSelectedPromoVariant(null);
    setModalOverrideExistingQty(false);
    setProductQuantity(1);
    setDineInQuantity("");
    setTakeAwayQuantity("");
    setProductNotes("");

    // Update drafts state to show only visible drafts (filtered by current user)
    const existingDrafts = JSON.parse(
      localStorage.getItem("posDrafts") || "[]",
    );
    const currentUser = user?.username || user?.id || "unknown";
    const visibleDrafts = existingDrafts.filter(
      (d: any) =>
        d.isVisible !== false && (d.kasir === currentUser || !d.kasir),
    );
    setDrafts(visibleDrafts);
  };

  // Removed: addCustomItemToCart (Custom item feature deprecated)

  const saveProductToCart = () => {
    if (!selectedProduct) {
      closeProductModal();
      return;
    }

    const dineInQty = parseInt(dineInQuantity) || 0;
    const takeAwayQty = parseInt(takeAwayQuantity) || 0;
    const totalQuantity = dineInQty + takeAwayQty;

    if (totalQuantity <= 0) {
      closeProductModal();
      return;
    }

    // Jika modal dibuka untuk mengedit item yang ada, hapus dulu item lama
    if (modalOverrideExistingQty) {
      setCartItems((prev) => {
        return prev.filter((item) => {
          const itemType = (item as any).promoType || "normal";
          const orderType = (item as any).order_type || "DINE_IN";
          const itemPromoId = (item as any).menu_promo_id || "";
          const variantPromoId = selectedPromoVariant?.menu_promo_id || "";

          // Hapus item yang cocok dengan id + promo type + order type
          // Hapus regardless of qty karena ini mode override
          const shouldRemove =
            String(item.id) === String(selectedProduct.id) &&
            itemType === (selectedPromoVariant ? "promo" : "normal") &&
            itemPromoId === variantPromoId &&
            (orderType === "DINE_IN" || orderType === "TAKE_AWAY");

          return !shouldRemove;
        });
      });
    }

    // Add Dine In items if any
    if (dineInQty > 0) {
      addProductWithOrderType(
        selectedProduct,
        dineInQty,
        productNotes || "",
        selectedPromoVariant,
        "DINE_IN",
      );
    }

    // Add Take Away items if any
    if (takeAwayQty > 0) {
      addProductWithOrderType(
        selectedProduct,
        takeAwayQty,
        productNotes || "",
        selectedPromoVariant,
        "TAKE_AWAY",
      );
    }

    closeProductModal();
  };

  // Helper untuk menambah produk dengan order type (DINE_IN/TAKE_AWAY)
  const addProductWithOrderType = (
    product: any,
    qty: number,
    notes: string,
    variant: any,
    orderType: "DINE_IN" | "TAKE_AWAY",
  ) => {
    const unitPrice = variant?.promo_price || product.price || 0;
    const itemType = variant ? "PROMO" : "NORMAL";

    const newItem = {
      ...product,
      quantity: qty,
      notes: notes || "",
      totalPrice: unitPrice * qty,
      isCustom: false,
      order_type: orderType,
      item_type: itemType,
      promoType: variant ? "promo" : "normal",
      menu_promo_id: variant ? String(variant.menu_promo_id) : null,
      promo_name: variant?.promo_name || null,
      promo_price: variant?.promo_price || null,
      menu_promo_item_id: variant?.menu_promo_item_id || null,
    };

    setCartItems((prev) => [...prev, newItem]);
  };

  // Helper untuk menambah atau menaikkan item - sekarang bedakan normal vs promo per varian
  const addOrIncrementItem = (
    product: any,
    unitPrice: number,
    qty: number,
    notes: string,
    meta?: {
      promoType?: "normal" | "promo";
      menu_promo_id?: string | null;
      promo_name?: string | null;
      promo_price?: number | null;
      menu_promo_item_id?: string | null;
    },
  ) => {
    setCartItems((prev) => {
      // Cari item dengan product id + tipe promo yang sama
      const idx = prev.findIndex((it) => {
        const baseIdMatch = String(it.id) === String(product.id);
        const itType = (it as any).promoType || "normal";
        const targetType = meta?.promoType || "normal";
        const itPromoId = (it as any).menu_promo_id ?? null;
        const targetPromoId = meta?.menu_promo_id ?? null;
        const itPromoItemId = (it as any).menu_promo_item_id ?? null;
        const targetPromoItemId = meta?.menu_promo_item_id ?? null;
        return (
          baseIdMatch &&
          itType === targetType &&
          String(itPromoId || "") === String(targetPromoId || "") &&
          String(itPromoItemId || "") === String(targetPromoItemId || "")
        );
      });
      if (idx >= 0) {
        const next = [...prev];
        const item = next[idx];
        const newQty = (Number(item.quantity) || 0) + qty;
        // Harga diset langsung dari unitPrice (tidak diblending lintas tipe promo)
        const effectivePrice = Number(unitPrice);
        next[idx] = {
          ...item,
          price: effectivePrice,
          quantity: newQty,
          totalPrice: effectivePrice * newQty,
          notes: notes || item.notes || "",
          promoType: meta?.promoType || (item as any).promoType || "normal",
          menu_promo_id:
            meta?.menu_promo_id !== undefined
              ? meta.menu_promo_id
              : ((item as any).menu_promo_id ?? null),
          menu_promo_item_id:
            meta?.menu_promo_item_id !== undefined
              ? meta.menu_promo_item_id
              : ((item as any).menu_promo_item_id ?? null),
          promo_name:
            meta?.promo_name !== undefined
              ? meta.promo_name
              : ((item as any).promo_name ?? null),
          promo_price:
            meta?.promo_price !== undefined
              ? meta.promo_price
              : ((item as any).promo_price ?? null),
        };
        return next;
      }
      return [
        ...prev,
        {
          ...product,
          price: Number(unitPrice),
          quantity: qty,
          notes: notes || "",
          totalPrice: Number(unitPrice) * qty,
          isCustom: false,
          promoType: meta?.promoType || "normal",
          menu_promo_id: meta?.menu_promo_id ?? null,
          promo_name: meta?.promo_name ?? null,
          promo_price:
            meta?.promo_price != null ? Number(meta.promo_price) : null,
          menu_promo_item_id: meta?.menu_promo_item_id ?? null,
        },
      ];
    });
  };

  // Tambahkan produk dengan memperhitungkan sisa kuota promo (cap) PER VARIAN
  const addProductWithPromoSplit = (
    product: any,
    qty: number,
    notes: string,
    variant?: {
      menu_promo_id: string;
      promo_price?: number;
      note?: string;
      promo_name?: string;
      qty?: number;
      used_qty?: number;
      remaining?: number;
      menu_promo_item_id?: string;
    } | null,
  ) => {
    const normalPrice = Number(product.price);

    // Jika ada varian spesifik, gunakan kuota & harga dari varian tersebut
    if (variant) {
      const promoPrice =
        variant.promo_price != null ? Number(variant.promo_price) : null;
      const remaining =
        variant.remaining != null ? Number(variant.remaining) : 0;

      if (!promoPrice || !Number.isFinite(remaining) || remaining <= 0) {
        // Tidak ada promo atau kuota varian habis: semua ke harga normal
        addOrIncrementItem(product, normalPrice, qty, notes, {
          promoType: "normal",
        });
        return;
      }

      const promoQty = Math.min(remaining, qty);
      const normalQty = Math.max(0, qty - promoQty);

      if (promoQty > 0) {
        addOrIncrementItem(product, promoPrice, promoQty, notes, {
          promoType: "promo",
          menu_promo_id: String(variant.menu_promo_id),
          promo_name: variant.promo_name ?? null,
          promo_price: promoPrice,
          menu_promo_item_id: variant.menu_promo_item_id
            ? String(variant.menu_promo_item_id)
            : null,
        });
      }

      if (normalQty > 0) {
        addOrIncrementItem(product, normalPrice, normalQty, notes, {
          promoType: "normal",
        });
      }

      return;
    }

    // Tanpa varian khusus: treat semuanya sebagai pembelian NORMAL penuh,
    // meskipun produk punya promo di server. Pemisahan promo sekarang
    // dikontrol eksplisit lewat kartu promo/varian.
    addOrIncrementItem(product, normalPrice, qty, notes, {
      promoType: "normal",
    });
  };

  const filteredProducts = products
    .filter((product) => {
      const matchesSearch = product.name
        .toLowerCase()
        .includes(searchQuery.toLowerCase());
      const matchesCategory =
        selectedCategory === "Semua Kategori" ||
        product.category === selectedCategory;
      return matchesSearch && matchesCategory;
    })
    .filter(
      (product, index, self) =>
        // Remove duplicates by ID
        self.findIndex((item) => item.id === product.id) === index,
    );

  // Calculate total quantity of all items in cart
  const totalCartQuantity = cartItems.reduce(
    (total, item) => total + item.quantity,
    0,
  );

  const keypadButtons = [
    // Row 1
    "7",
    "8",
    "9",
    "÷",
    // Row 2
    "4",
    "5",
    "6",
    "x",
    // Row 3
    "1",
    "2",
    "3",
    "-",
    // Row 4
    "0",
    "00",
    "(",
    ")",
    // Row 5
    "C",
    "⌫",
    "+",
    "=",
  ];

  const getCartTotalsWithDiscount = () => {
    let subtotalAll = 0; // total harga normal semua produk (promo + normal)
    let sumPromoDiscountAll = 0; // total diskon murni semua item promo (selisih normal - promo)
    let sumPromoAfterAll = 0; // total nominal promo (promoPrice x promoQty) semua item promo (dipakai sebagai Diskon yang tampil ke user)

    cartItems.forEach((item) => {
      const product = products.find((p) => String(p.id) === String(item.id));
      const normalPrice = Number(product?.price ?? item.price ?? 0);
      const itemPromoType = (item as any).promoType || "normal";
      const rawItemPromoPrice = (item as any).promo_price;
      const promoPrice =
        itemPromoType === "promo"
          ? rawItemPromoPrice != null
            ? Number(rawItemPromoPrice)
            : getEffectivePromoPrice(String(item.id), normalPrice)
          : null;
      const hasPromo =
        itemPromoType === "promo" &&
        promoPrice != null &&
        promoPrice < normalPrice;
      const qty = Number(item.quantity || 0);

      if (qty <= 0) return;

      const subtotalNormal = normalPrice * qty;
      subtotalAll += subtotalNormal;

      if (hasPromo) {
        // Hitung quota promo per-variant (berdasarkan menu_promo_id)
        let quota = 0;
        const variants = getPromoVariantsForProduct(String(item.id));
        const currentPromoId = (item as any).menu_promo_id ?? null;
        const v = variants.find(
          (vv) => String(vv.menu_promo_id) === String(currentPromoId || ""),
        );

        if (v) {
          const baseQty = v.qty != null ? Number(v.qty) : undefined;
          const used = v.used_qty != null ? Number(v.used_qty) : 0;

          let rem: number | undefined;
          // Prioritas: gunakan remaining jika tersedia
          if (v.remaining != null) {
            rem = Number(v.remaining);
          } else if (
            baseQty !== undefined &&
            Number.isFinite(baseQty) &&
            baseQty > 0
          ) {
            rem = baseQty - (Number.isFinite(used) ? used : 0);
          }

          if (rem !== undefined && Number.isFinite(rem) && rem > 0) {
            quota = rem;
          }
        }

        const promoQty = Math.min(quota, qty);

        // Nominal promo untuk item ini (yang kamu sebut Diskon gabungan)
        const subtotalPromoVisual = promoPrice! * promoQty;

        // Diskon murni per item = (harga normal - harga promo) * qty promo
        const discountPerItem = Math.max(0, normalPrice - promoPrice!);
        const discountTotal = discountPerItem * promoQty;

        // console.log("[CART TOTAL DEBUG][PROMO ITEM]", {
        //   itemName: item.name,
        //   itemId: item.id,
        //   qty,
        //   quota,
        //   promoQty,
        //   normalPrice,
        //   promoPrice,
        //   subtotalNormal,
        //   discountPerItem,
        //   discountTotal,
        // });

        // Akumulasi total nominal promo + total diskon murni
        sumPromoAfterAll += subtotalPromoVisual;
        sumPromoDiscountAll += discountTotal;
      }
    });

    const hasDiscount = sumPromoAfterAll > 0;
    const totalAll = subtotalAll - sumPromoAfterAll;

    return {
      subtotalAll,
      sumPromoAfterAll,
      sumPromoDiscountAll,
      totalAll,
      hasDiscount,
    };
  };

  const { totalAll: effectiveTotalForShortcuts } = getCartTotalsWithDiscount();
  const { subtotalAll, sumPromoAfterAll } = getCartTotalsWithDiscount();
  const quickAmountShortcuts = [
    5000,
    10000,
    20000,
    50000,
    100000,
    ...(effectiveTotalForShortcuts > 0 ? [effectiveTotalForShortcuts] : []),
  ];

  // Helper: bangun item transaksi ter-group per produk
  const buildTransactionItems = () => {
    // console.log("=== BUILD TRANSACTION ITEMS DEBUG ===");
    // console.log("Cart items:", cartItems.map(item => ({
    //   id: item.id,
    //   name: item.name,
    //   order_type: (item as any).order_type,
    //   promoType: (item as any).promoType,
    //   price: item.price,
    //   promo_price: (item as any).promo_price,
    //   quantity: item.quantity
    // })));

    const grouped: Record<string, any[]> = {};

    // Kelompokkan cartItems per produk + order_type + promo_type
    cartItems.forEach((item) => {
      const productId = String(item.id);
      const orderType = (item as any).order_type || "DINE_IN"; // ✅ Gunakan order_type yang konsisten
      const promoType = (item as any).promoType || "normal";

      // Key unik per kombinasi: productId|orderType|promoType (gunakan | untuk menghindari konflik dengan underscore)
      const key = `${productId}|${orderType}|${promoType}`;

      if (!grouped[key]) {
        grouped[key] = [];
      }

      grouped[key].push(item);
    });

    const itemsPayload: any[] = [];

    Object.entries(grouped).forEach(([key, items]) => {
      const [productId, orderType, promoType] = key.split("|"); // Pisahkan komponen dengan |
      const product = products.find((p) => String(p.id) === String(productId));

      const normalPrice = Number(product?.price ?? items[0]?.price ?? 0);
      const unitCost = Number(
        // unit_cost sudah ada di products dari API (modal_plus_head)
        product?.unit_cost || 0,
      );

      const totalQty = items.reduce(
        (sum, it) => sum + Number(it.quantity || 0),
        0,
      );

      if (totalQty <= 0) return;

      if (promoType === "normal") {
        // Normal items (DINE_IN atau TAKE_AWAY)
        const payloadItem = {
          menu_id: productId,
          qty: totalQty,
          unit_price: normalPrice,
          discount: 0,
          promo_qty: 0,
          unit_cost: unitCost * totalQty, // modal_plus_head × qty
          item_type: "NORMAL", // Normal items selalu NORMAL
          order_type: orderType, // DINE_IN atau TAKE_AWAY
          note: items[0]?.notes || null,
          packaging_items: (items[0] as any)?.packagingItems || null, // Add packaging items
        };
        // console.debug("[POS] buildTransactionItems: normal items", {
        //   combination: `${promoType} + ${orderType}`,
        //   menu_id: payloadItem.menu_id,
        //   qty: payloadItem.qty,
        //   item_type: payloadItem.item_type,
        //   order_type: payloadItem.order_type,
        // });
        itemsPayload.push(payloadItem);
      } else {
        // Promo items (DINE_IN atau TAKE_AWAY)
        const promoPrice = Number(
          (items[0] as any)?.promo_price || normalPrice,
        );
        // Discount = promo_price × qty (sesuai requirement)
        const discount = promoPrice * totalQty;

        const payloadItem = {
          menu_id: productId,
          qty: totalQty,
          unit_price: normalPrice,
          discount: discount,
          promo_qty: totalQty, // Seluruh qty adalah promo
          unit_cost: unitCost * totalQty, // modal_plus_head × qty
          item_type: "PROMO", // Promo items selalu PROMO
          order_type: orderType, // DINE_IN atau TAKE_AWAY
          menu_promo_item_id: (items[0] as any)?.menu_promo_item_id ?? null,
          note: items[0]?.notes || null,
        };
        // console.debug("[POS] buildTransactionItems: promo items", {
        //   combination: `${promoType} + ${orderType}`,
        //   menu_id: payloadItem.menu_id,
        //   qty: payloadItem.qty,
        //   item_type: payloadItem.item_type,
        //   order_type: payloadItem.order_type,
        //   menu_promo_item_id: payloadItem.menu_promo_item_id,
        //   normalPrice,
        //   promoPrice,
        //   discount: payloadItem.discount,
        // });
        itemsPayload.push(payloadItem);
      }
    });

    // console.log("=== FINAL TRANSACTION ITEMS ===");
    // console.log("Items payload:", itemsPayload);
    // console.log("==============================");

    return itemsPayload;
  };

  // Update cart total whenever cart items change
  useEffect(() => {
    const newTotal = cartItems.reduce((total, item) => {
      const product = products.find((p) => String(p.id) === String(item.id));
      const normalPrice = Number(product?.price ?? item.price ?? 0);
      const promoPrice = getEffectivePromoPrice(String(item.id), normalPrice);
      const hasPromo = promoPrice != null && promoPrice < normalPrice;
      const qty = Number(item.quantity || 0);

      if (hasPromo && qty > 0) {
        const quota = getServerPromoQuota(String(item.id));
        const promoQty = Math.min(quota, qty);
        const normalQty = Math.max(0, qty - promoQty);
        const lineTotal = promoPrice! * promoQty + normalPrice * normalQty;
        return total + lineTotal;
      }

      const fallback = item.totalPrice || item.price * item.quantity;
      return total + Number(fallback || 0);
    }, 0);
    setCartTotal(newTotal);
  }, [cartItems]);

  // Open cart page directly (no more order type selection)
  const openCartPage = () => {
    if (showAttendanceGateModal) return;
    setShowCartPage(true);
  };

  const closeCartPage = () => {
    // Direct reset without confirmation
    resetPaymentProcess();
  };

  const resetPaymentProcess = () => {
    // Reset all payment process states
    setCartItems([]);
    setCartTotal(0);
    setOrderNotes("");
    setCashInput("");
    setShowCashPayment(false);
    setShowPaymentModal(false);
    setShowPrePaymentForm(false);
    setPreserveCartData(false); // Reset preserve flag

    // Reset payment method selection
    setSelectedPaymentMethod("");

    // Reset WhatsApp and payer input
    setPayerWhatsapp("");
    setPayerName("");
    setWhatsappReceipt("");
    setEmailReceipt("");

    // Reset customer selection states
    setCustomerSelectionMode("choice");
    setSelectedCustomer(null);
    setCustomers([]);
    setCustomerSearch("");
    setCustomerPage(1);
    setCustomerTotalPages(0);
    setHasSelectedModeBefore(false);
    setLastSelectedMode(null);

    // Reset validation errors
    setCancelNoteError("");
    setPayerNameError("");
    setPayerWhatsappError("");

    // Reset promo exhausted / ignore-promo state
    setShowPromoExhaustModal(false);
    setPromoExhaustData(null);
    setPromoExhaustChoices({});
    setForceIgnorePromo(false);
    setPromoExhaustTimestamps({});
    setPromoRemovedMessage(null);
    setIgnorePromoIds([]);

    // Delete active draft
    if (activeDraftId) {
      const existingDrafts = JSON.parse(
        localStorage.getItem("posDrafts") || "[]",
      );
      const loggedInUser = user?.username || user?.id || "unknown";
      // Only delete if draft belongs to current user
      const draft = existingDrafts.find(
        (d: any) =>
          d.id === activeDraftId && (d.kasir === loggedInUser || !d.kasir),
      );
      if (draft) {
        const updatedDrafts = existingDrafts.filter(
          (d: any) => d.id !== activeDraftId,
        );
        localStorage.setItem("posDrafts", JSON.stringify(updatedDrafts));

        // Update drafts state to show only visible drafts (filtered by current user)
        const visibleDrafts = updatedDrafts.filter(
          (d: any) =>
            d.isVisible !== false && (d.kasir === loggedInUser || !d.kasir),
        );
        setDrafts(visibleDrafts);
      }
    }

    setActiveDraftId(null);
    setShowCartPage(false);

    // Clear payment state from localStorage
    localStorage.removeItem("activePayment");
  };

  const openCancelModal = () => {
    setShowCancelModal(true);
  };

  // Close cancel modal and return to cart page
  const closeCancelModal = () => {
    setShowCancelModal(false);
    setCancelNote("");
    setCancelNoteError("");
    setIsCancelProcessing(false);

    // Update drafts state to show only visible drafts (filtered by current user)
    const existingDrafts = JSON.parse(
      localStorage.getItem("posDrafts") || "[]",
    );
    const currentUser = user?.username || user?.id || "unknown";
    const visibleDrafts = existingDrafts.filter(
      (d: any) =>
        d.isVisible !== false && (d.kasir === currentUser || !d.kasir),
    );
    setDrafts(visibleDrafts);
  };

  // Retry cancel order
  const retryCancelOrder = () => {
    closeCancelModal();
    setTimeout(() => confirmCancelOrder(), 100);
  };

  const confirmCancelOrder = async () => {
    if (isCancelProcessing) return;
    setTransactionMode("cancel");
    setPromosRefreshFast(true);
    try {
      // Validate cancel note
      if (!(cancelNote || "").trim()) {
        setCancelNoteError("Alasan harus diisi, tidak boleh kosong");
        await notifyWithVibration("error", "Catatan pembatalan wajib diisi!");
        return;
      }

      setCancelNoteError("");
      setIsCancelProcessing(true);

      // Simpan transaksi yang dibatalkan (untuk localStorage/riwayat lokal)
      const cancelledTransaction = {
        id: Date.now().toString(),
        waktu: new Date().toLocaleString("id-ID"),
        kasir: user?.username || "Kasir",
        createdAt: new Date().toISOString(),
        status: "cancelled",
        total: cartTotal,
        metode: "-",
        keterangan: cancelNote,
        items: cartItems
          .map((item) => `${item.quantity}x ${item.name}`)
          .join(", "),
      };

      // Kirim juga ke API sebagai transaksi berstatus batal
      try {
        setShowSaveTxModal(true);
        setSaveTxStatus("loading");
        setSaveTxError(undefined);

        // Generate order number for cancelled transaction
        const cancelOrderNumber = await generateOrderNumberTransaction(
          outletId,
          "cancelled",
          selectedPaymentMethod,
        );

        // Hitung subtotal & diskon seperti di tampilan, untuk dikirim ke backend
        const { subtotalAll, sumPromoAfterAll, totalAll } =
          getCartTotalsWithDiscount();

        // Helper: bangun item transaksi ter-group per produk
        const buildTransactionItems = () => {
          const grouped: Record<
            string,
            {
              normalItems: any[];
              promoItems: any[];
            }
          > = {};

          // Kelompokkan cartItems per produk + tipe promo
          cartItems.forEach((item) => {
            const productId = String(item.id);
            const key = productId;
            const promoType = (item as any).promoType || "normal";

            if (!grouped[key]) {
              grouped[key] = { normalItems: [], promoItems: [] };
            }

            if (promoType === "promo") {
              grouped[key].promoItems.push(item);
            } else {
              grouped[key].normalItems.push(item);
            }
          });

          const itemsPayload: any[] = [];

          Object.entries(grouped).forEach(([productId, group]) => {
            const { normalItems, promoItems } = group;
            const product = products.find(
              (p) => String(p.id) === String(productId),
            );

            const normalPrice = Number(
              product?.price ??
              normalItems[0]?.price ??
              promoItems[0]?.price ??
              0,
            );
            const unitCost = Number(
              // unit_cost sudah ada di products dari API (modal_plus_head)
              product?.unit_cost || 0,
            );

            const totalNormalQty = normalItems.reduce(
              (sum, it) => sum + Number(it.quantity || 0),
              0,
            );

            if (!promoItems.length) {
              // Hanya pembelian normal: satu baris item
              const qty = totalNormalQty;
              if (qty <= 0) return;

              itemsPayload.push({
                menu_id: productId,
                qty,
                unit_price: normalPrice,
                discount: 0,
                // Tidak ada bagian promo pada baris ini
                promo_qty: 0,
                unit_cost: unitCost * qty, // modal_plus_head × qty
                note: normalItems[0]?.notes || null,
              });
              return;
            }

            // Ada satu atau lebih varian promo. Pilih satu varian utama (V1) untuk digabung
            // dengan pembelian normal. Jika tidak ada V1, pilih promo dengan harga promo
            // paling rendah sebagai "V1". Varian promo lainnya akan dibuat baris sendiri.
            const promoGroups: Record<
              string,
              { items: any[]; promoPrice: number }
            > = {};

            promoItems.forEach((it) => {
              const promoId = String((it as any).menu_promo_id || "default");
              const pPrice = Number((it as any).promo_price || it.price || 0);
              if (!promoGroups[promoId]) {
                promoGroups[promoId] = { items: [], promoPrice: pPrice };
              }
              promoGroups[promoId].items.push(it);
            });

            const promoEntries = Object.entries(promoGroups);
            // Urutkan promo berdasarkan harga promo paling rendah (diskon terbesar)
            promoEntries.sort(([, a], [, b]) => a.promoPrice - b.promoPrice);

            const [primaryPromoId, primaryPromo] = promoEntries[0];
            const otherPromos = promoEntries.slice(1);

            const primaryPromoQty = primaryPromo.items.reduce(
              (sum, it) => sum + Number(it.quantity || 0),
              0,
            );
            const primaryPromoPrice = primaryPromo.promoPrice;

            const combinedQty = totalNormalQty + primaryPromoQty;
            if (combinedQty > 0) {
              // Discount = promo_price × promo_qty (sesuai requirement)
              const discountCombined = primaryPromoPrice * primaryPromoQty;

              itemsPayload.push({
                menu_id: productId,
                qty: combinedQty,
                unit_price: normalPrice,
                discount: discountCombined,
                // Hanya primaryPromoQty yang benar-benar memakai promo
                promo_qty: primaryPromoQty,
                unit_cost: unitCost * combinedQty, // modal_plus_head × qty
                note:
                  normalItems[0]?.notes || primaryPromo.items[0]?.notes || null,
              });
            }

            // Varian promo lain (V2, V3, dst) dibuat baris transaksi terpisah per varian
            otherPromos.forEach(([, grp]) => {
              const promoQty = grp.items.reduce(
                (sum, it) => sum + Number(it.quantity || 0),
                0,
              );
              if (promoQty <= 0) return;

              const promoPrice = grp.promoPrice;
              // Discount = promo_price × qty (sesuai requirement)
              const discountVariant = promoPrice * promoQty;

              itemsPayload.push({
                menu_id: productId,
                qty: promoQty,
                unit_price: normalPrice,
                discount: discountVariant,
                // Seluruh qty baris ini adalah pembelian promo
                promo_qty: promoQty,
                unit_cost: unitCost * promoQty, // modal_plus_head × qty
                note: grp.items[0]?.notes || null,
              });
            });
          });

          return itemsPayload;
        };

        const payload = {
          customer_name: payerName?.trim() || "",
          wa_number: normalizeToPlus62(payerWhatsapp || whatsappReceipt || ""),
          customer_id: selectedCustomer?.id || null,
          // order_number hanya informasi; backend akan pakai id transaksi sebagai order_number
          order_number: cancelOrderNumber,
          total_amount: subtotalAll,
          // Gunakan sumPromoAfterAll sebagai Diskon (total nominal promo)
          discount_amount: sumPromoAfterAll,
          paid_amount: getEvaluatedCashInput(),
          change_amount: Math.max(0, getEvaluatedCashInput() - totalAll),
          payment_method_code: selectedPaymentMethod || "",
          reciept_url: null,
          note: cancelNote,
          status: "cancelled",
          items: cartItems.map((item) => {
            const product = products.find(
              (p) => String(p.id) === String(item.id),
            );
            const normalPrice = Number(product?.price ?? item.price ?? 0);
            const promoPrice = getEffectivePromoPrice(
              String(item.id),
              normalPrice,
            );
            const hasPromo = promoPrice != null && promoPrice < normalPrice;
            const qty = Number(item.quantity || 0);

            let discount = 0;
            if (hasPromo && qty > 0) {
              const quota = getServerPromoQuota(String(item.id));
              const promoQty = Math.min(quota, qty);
              // Sesuai instruksi: discount = promoPrice * promoQty
              discount = promoPrice! * promoQty;
            }

            const unitCost = Number(
              (products.find((p) => p.id === item.id)?.unit_cost as number) ||
              0,
            );

            return {
              menu_id: item.id,
              qty,
              unit_price: normalPrice,
              discount,
              unit_cost: unitCost * qty, // modal_plus_head × qty
              note: item.notes || null,
            };
          }),
          ignore_promo: true, // Abaikan semua promo untuk pembatalan
          ignore_promo_ids: [],
        };

        const resp = await fetch("/api/transaction", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        let json: any = {};
        try {
          json = await resp.json();
        } catch { }

        // Handle promo exhausted (409) juga untuk pembatalan jika backend mengirim kode ini
        if (resp.status === 409 && json?.code === "PROMO_EXHAUSTED") {
          setShowSaveTxModal(false);

          const enrichedExhaustedItems: any[] = [];

          (json?.exhausted_items || []).forEach((ex: any) => {
            const menuId = String(ex.menu_id);

            // Cari semua cart items dengan menu_id ini
            const cartItemsForMenu = cartItems.filter(
              (ci) =>
                String(ci.id) === menuId && (ci as any).promoType === "promo",
            );

            // Group by order_type
            const groupedByOrderType: Record<string, any[]> = {};
            cartItemsForMenu.forEach((ci) => {
              const orderType = (ci as any).order_type || "DINE_IN";
              if (!groupedByOrderType[orderType]) {
                groupedByOrderType[orderType] = [];
              }
              groupedByOrderType[orderType].push(ci);
            });

            // Buat exhausted item untuk setiap order_type
            Object.entries(groupedByOrderType).forEach(([orderType, items]) => {
              const totalRequested = items.reduce(
                (sum, item) => sum + Number(item.quantity || 0),
                0,
              );

              const enrichedItem = {
                ...ex,
                order_type: orderType,
                requested_qty: totalRequested, // Update requested_qty untuk order_type ini
                // available_qty tetap sama (backend tidak bedakan order_type)
              };

              enrichedExhaustedItems.push(enrichedItem);
            });
          });

          // Update promoExhaustData dengan exhausted items yang sudah diperkaya
          const enrichedJson = {
            ...json,
            exhausted_items: enrichedExhaustedItems,
          };

          setPromoExhaustData(enrichedJson);
          setShowPromoExhaustModal(true);
          // Jangan lempar error, biarkan user memilih aksi selanjutnya
          return;
        }

        if (!resp.ok) {
          throw new Error(
            json?.message || json?.error || "Gagal menyimpan pembatalan",
          );
        }

        // Success - show success state
        setSaveTxStatus("success");
        // Untuk mode cancel, modal progress sebaiknya langsung hilang setelah sukses
        // agar layar kembali ke POS dan notifikasi sukses bisa muncul tanpa menahan overlay.
        if (transactionMode === "cancel") {
          setShowSaveTxModal(false);
        } else {
          await new Promise((r) => setTimeout(r, 5000)); // Show success for 5 seconds
          setShowSaveTxModal(false);
        }
      } catch (e: any) {
        setSaveTxStatus("error");
        setSaveTxError(String(e?.message || e));
      } finally {
        setPromosRefreshFast(false);
      }

      // Simpan ke localStorage (simulasi database)
      const existingTransactions = JSON.parse(
        localStorage.getItem("transactions") || "[]",
      );
      existingTransactions.unshift(cancelledTransaction);
      localStorage.setItem(
        "transactions",
        JSON.stringify(existingTransactions),
      );

      // Reset cart
      setCartItems([]);
      setCartTotal(0);
      closeCartPage();
      closeCancelModal();

      // Clear payment state from localStorage
      localStorage.removeItem("activePayment");

      // Update drafts state to show only visible drafts (filtered by current user)
      const existingDrafts = JSON.parse(
        localStorage.getItem("posDrafts") || "[]",
      );
      const currentUser = user?.username || user?.id || "unknown";
      const visibleDrafts = existingDrafts.filter(
        (d: any) =>
          d.isVisible !== false && (d.kasir === currentUser || !d.kasir),
      );
      setDrafts(visibleDrafts);

      await new Promise<void>((resolve) => setTimeout(resolve, 0));
      await notifyWithVibration("success", "Pesanan berhasil dibatalkan!");
    } catch (e: any) {
      console.error("Error canceling order:", e);

      // Error - show error state
      setSaveTxStatus("error");
      setSaveTxError(String(e?.message || e));
      await notifyWithVibration("error", "Gagal membatalkan pesanan");
    } finally {
      setIsCancelProcessing(false);
      setPromosRefreshFast(false);
    }
  };

  const openPaymentModal = async () => {
    const ok = await ensureAttendanceForTransaction();
    if (!ok) return;

    // Create new draft when starting payment process
    if (!activeDraftId) {
      const newDraftId = Date.now().toString();
      setActiveDraftId(newDraftId);

      // Create initial hidden draft
      const existingDrafts = JSON.parse(
        localStorage.getItem("posDrafts") || "[]",
      );

      const initialDraft = {
        id: newDraftId,
        timestamp: new Date().toISOString(),
        isVisible: false,
        cartItems: [...cartItems],
        cartTotal,
        payerName: "",
        payerWhatsapp: "",
        orderNotes: "",
        paymentStep: "pre-payment",
        kasir: user?.username || user?.id || "unknown",
      };

      existingDrafts.unshift(initialDraft);
      localStorage.setItem("posDrafts", JSON.stringify(existingDrafts));

      // Update drafts state to hide the new draft (filtered by current user)
      const currentUser = user?.username || user?.id || "unknown";
      const visibleDrafts = existingDrafts.filter(
        (d: any) =>
          d.isVisible !== false && (d.kasir === currentUser || !d.kasir),
      );
      setDrafts(visibleDrafts);
    }

    if (!payerName && !payerWhatsapp) {
      setPayerName("");
      setPayerWhatsapp(whatsappReceipt || "");
    }
    setShowPrePaymentForm(true);
    setShowCartPage(false);
  };

  const closePaymentModal = () => {
    setShowPaymentModal(false);
    setLastPaymentStep(null);

    const existingDrafts = JSON.parse(
      localStorage.getItem("posDrafts") || "[]",
    );
    const currentUser = user?.username || user?.id || "unknown";
    const visibleDrafts = existingDrafts.filter(
      (d: any) =>
        d.isVisible !== false && (d.kasir === currentUser || !d.kasir),
    );
    setDrafts(visibleDrafts);
  };

  const closePrePaymentForm = () => {
    setShowPrePaymentForm(false);

    const existingDrafts = JSON.parse(
      localStorage.getItem("posDrafts") || "[]",
    );
    const currentUser = user?.username || user?.id || "unknown";
    const visibleDrafts = existingDrafts.filter(
      (d: any) =>
        d.isVisible !== false && (d.kasir === currentUser || !d.kasir),
    );
    setDrafts(visibleDrafts);
  };

  const handlePrePaymentNext = async () => {
    if (customerSelectionMode === "existing") {
      if (!selectedCustomer) {
        await notifyWithVibration("error", "Pilih pelanggan terlebih dahulu");
        return;
      }

      setPayerName(selectedCustomer.full_name);
      setWhatsappReceipt(selectedCustomer.wa_number);

      setShowPrePaymentForm(false);
      await new Promise((resolve) => setTimeout(resolve, 150));
      setShowPaymentModal(true);
      setLastPaymentStep("method");
      return;
    }

    setPayerNameError("");
    setPayerWhatsappError("");

    let hasError = false;

    // Nama Pembeli opsional. Jika diisi, validasi minimal 3 huruf (tidak termasuk spasi dan simbol)
    const payerNameTrimmed = (payerName || "").trim();
    if (payerNameTrimmed) {
      const lettersOnly = payerNameTrimmed.replace(/[^a-zA-Z]/g, "");
      if (lettersOnly.length < 3) {
        setPayerNameError("Nama minimal harus 3 huruf");
        hasError = true;
      }
    }

    const whatsappValue = (payerWhatsapp || "").trim();
    if (whatsappValue) {
      const digits = whatsappValue.replace(/\D/g, "");
      if (!digits.startsWith("62") && !digits.startsWith("0")) {
        setPayerWhatsappError(
          "Nomor WhatsApp harus diawali dengan 62 atau 0 dan hanya berisi angka",
        );
        hasError = true;
      } else if (digits.length < 10) {
        setPayerWhatsappError("Nomor WhatsApp minimal 10 digit");
        hasError = true;
      }
    }

    if (hasError) {
      await notifyWithVibration("error", "Periksa kembali data yang diisi");
      return;
    }

    setWhatsappReceipt(whatsappValue);

    setShowPrePaymentForm(false);
    await new Promise((resolve) => setTimeout(resolve, 150));
    setShowPaymentModal(true);
    setLastPaymentStep("method");
  };

  const choosePaymentMethod = (method: string) => {
    setSelectedPaymentMethod(method);
  };

  const executePaymentMethod = async () => {
    if (!selectedPaymentMethod) return;

    const selectPaymentMethod = async (method: string) => {
      setSelectedPaymentMethod(method);

      if (method === "CASH" || method === "QRIS" || method === "GOFOOD") {
        setCashPaymentMethod(method as "CASH" | "QRIS" | "GOFOOD");
        setShowCashPayment(true);
        setShowPaymentModal(false);
        setLastPaymentStep("cash");
      } else {
        setShowCashPayment(false);
        setShowPaymentModal(false);
        setLastPaymentStep("method");
      }

      const currentUser = user?.username || user?.id || "unknown";
      if (currentUser) {
        const filteredDrafts = drafts.filter(
          (draft) => draft.user_id === currentUser,
        );
        setDrafts(filteredDrafts);
      }
    };

    await selectPaymentMethod(selectedPaymentMethod);
  };

  const processPayment = async (method: string) => {
    const ok = await ensureAttendanceForTransaction();
    if (!ok) return;

    setPromosRefreshFast(true);
    try {
      const promoOk = await forceRefreshPromosIfNeeded();
      if (!promoOk) {
        await notifyWithVibration(
          "error",
          "Gagal menyegarkan data promo, coba lagi sebentar lagi.",
        );
        return;
      }

      setSelectedPaymentMethod(method);
      setLastPaymentStep(
        method === "CASH" || method === "QRIS" ? "cash" : "method",
      );

      // Generate order number with outlet ID
      const generatedOrderNumber = await generateOrderNumberTransaction(
        outletId,
        "success",
        method,
      );
      setOrderNumber(generatedOrderNumber);

      const { subtotalAll, sumPromoAfterAll, totalAll } =
        getCartTotalsWithDiscount();

      const transactionItems = buildTransactionItems();

      const transaction = {
        orderNumber: generatedOrderNumber,
        createdAt: new Date().toISOString(),
        date: new Date().toLocaleString("id-ID"),
        kasir: user?.username || "Kasir",
        buyerName: payerName?.trim() || "",
        buyerWhatsapp: normalizeToPlus62(
          payerWhatsapp || whatsappReceipt || "",
        ),
        items: cartItems.map((item) => {
          const itemName = (
            item?.name ||
            (item as any)?.nama ||
            "Unknown Item"
          ).trim();

          const matchingProduct = products.find((p) => {
            const productIdMatches =
              (item as any)?.id && String(p.id) === String((item as any).id);
            const productNameMatches = String(p.name).trim() === itemName;
            return productIdMatches || productNameMatches;
          });

          const normalUnitPrice = Number(
            (matchingProduct as any)?.price ??
            (item as any)?.harga_normal ??
            item?.price ??
            (item as any)?.harga ??
            0,
          );

          const actualUnitPrice = Number(
            item?.price ?? (item as any)?.unit_price ?? normalUnitPrice,
          );

          return {
            name: item.name,
            qty: item.quantity,
            price: actualUnitPrice,
            notes: item.notes,
            normal_unit_price: normalUnitPrice,
            promo_unit_price: actualUnitPrice,
          };
        }),
        subtotal: subtotalAll,
        discount: sumPromoAfterAll,
        discountType: "rp" as const,
        total: cartTotal,
        paymentMethod: method,
        cashReceived:
          method === "CASH" ? parseInt(cashInput) : getEvaluatedCashInput(),
        change:
          method === "CASH"
            ? Math.max(0, parseInt(cashInput) - cartTotal)
            : Math.max(0, getEvaluatedCashInput() - cartTotal),
        notes: orderNotes,
        status: "success",
        metode: method,
        waktu: new Date().toLocaleString("id-ID"),
        keterangan: orderNotes || "-",
      };

      console.log("[POS PAYMENT] === PAYMENT DEBUG START ===");
      console.log("[POS PAYMENT] Method:", method);
      console.log("[POS PAYMENT] Subtotal:", subtotalAll);
      console.log("[POS PAYMENT] Discount:", sumPromoAfterAll);
      console.log("[POS PAYMENT] Total:", subtotalAll - sumPromoAfterAll);
      console.log("[POS PAYMENT] Cash Input:", cashInput);
      console.log("[POS PAYMENT] Evaluated Cash:", getEvaluatedCashInput());

      console.info("[POS PAYMENT] Transaction data to be saved to DB:", {
        transactionData: {
          subtotal: transaction.subtotal,
          discount: transaction.discount,
          total: transaction.total,
          paymentMethod: transaction.paymentMethod,
          cashReceived: transaction.cashReceived,
          change: transaction.change,
          paid_amount: getEvaluatedCashInput(),
        },
        payloadData: {
          total_amount: subtotalAll,
          discount_amount: sumPromoAfterAll,
          paid_amount: getEvaluatedCashInput(),
          change_amount: Math.max(0, getEvaluatedCashInput() - totalAll),
          payment_method_code: method,
        },
      });
      console.log("[POS PAYMENT] === PAYMENT DEBUG END ===");

      setShowSaveTxModal(true);
      setSaveTxStatus("loading");
      setSaveTxError(undefined);

      const payload = {
        customer_name: payerName?.trim() || "",
        wa_number: normalizeToPlus62(payerWhatsapp || whatsappReceipt || ""),
        customer_id: selectedCustomer?.id || null,
        order_number: generatedOrderNumber,
        total_amount: subtotalAll,
        discount_amount: sumPromoAfterAll,
        paid_amount: getEvaluatedCashInput(),
        change_amount: Math.max(0, getEvaluatedCashInput() - totalAll),
        payment_method_code: method,
        reciept_url: null,
        note: orderNotes,
        status: "success",
        items: transactionItems,
        ignore_promo: false,
        ignore_promo_ids: [],
      };

      const saveRes = await fetch("/api/transaction", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      let saveJson: any = {};
      let responseText: string = "";
      try {
        saveJson = await saveRes.json();
      } catch (e) {
        console.error("Failed to parse save response", e);
        // Jika json gagal, coba baca sebagai text untuk debugging
        try {
          responseText = await saveRes.text();
          console.error("Response text:", responseText);
        } catch (textError) {
          console.error("Failed to read response text", textError);
        }
      }

      if (saveRes.status === 409 && saveJson?.code === "PROMO_EXHAUSTED") {
        const now = Date.now();
        const EXHAUST_SKIP_THRESHOLD = 5 * 60 * 1000; // dalam ms
        let exhaustedItems = saveJson?.exhausted_items || [];

        const enrichedItems: any[] = [];

        exhaustedItems.forEach((ex: any) => {
          const menuId = String(ex.menu_id);

          const cartItemsForMenu = cartItems.filter(
            (ci) =>
              String(ci.id) === menuId && (ci as any).promoType === "promo",
          );

          const groupedByOrderType: Record<string, any[]> = {};
          cartItemsForMenu.forEach((ci) => {
            const orderType = (ci as any).order_type || "DINE_IN";
            if (!groupedByOrderType[orderType]) {
              groupedByOrderType[orderType] = [];
            }
            groupedByOrderType[orderType].push(ci);
          });

          Object.entries(groupedByOrderType).forEach(([orderType, items]) => {
            const totalRequested = items.reduce(
              (sum, item) => sum + Number(item.quantity || 0),
              0,
            );

            const enrichedItem = {
              ...ex,
              order_type: orderType,
              requested_qty: totalRequested,
              available_qty: ex.available_qty,
            };

            enrichedItems.push(enrichedItem);
          });
        });

        const allItemsOld = exhaustedItems.every((ex: any) => {
          const menuId = String(ex.menu_id);
          const lastExhaustTime = promoExhaustTimestamps[menuId] || 0;
          return (
            lastExhaustTime > 0 &&
            now - lastExhaustTime > EXHAUST_SKIP_THRESHOLD
          );
        });

        if (allItemsOld && exhaustedItems.length > 0) {
          const exhaustedIds = exhaustedItems.map((ex: any) =>
            String(ex.menu_id),
          );

          setCartItems((prev) =>
            prev.map((ci) => {
              if (!exhaustedIds.includes(String(ci.id))) return ci;
              const baseProduct = products.find(
                (p) => String(p.id) === String(ci.id),
              );
              const normalUnitPrice = Number(
                baseProduct?.price ?? ci.price ?? 0,
              );
              const qty = Number(ci.quantity || 0);
              return {
                ...ci,
                price: normalUnitPrice,
                totalPrice: normalUnitPrice * qty,
              };
            }),
          );

          setPromoByProduct((prev) => {
            const next = { ...prev };
            exhaustedIds.forEach((id: string) => {
              delete next[id];
            });
            return next;
          });

          setIgnorePromoIds((prev) =>
            Array.from(new Set([...prev, ...exhaustedIds])),
          );

          const retryPayload = {
            ...payload,
            ignore_promo: false,
            ignore_promo_ids: exhaustedIds,
          };
          const retryRes = await fetch("/api/transaction", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(retryPayload),
          });
          let retryJson: any = {};
          try {
            retryJson = await retryRes.json();
          } catch { }
          if (!retryRes.ok || !retryJson.success) {
            const errMsg =
              retryJson.message ||
              retryJson.error ||
              "Gagal menyimpan transaksi";
            setSaveTxStatus("error");
            setSaveTxError(String(errMsg));
            throw new Error(errMsg);
          }
          setSaveTxStatus("success");
          await new Promise((r) => setTimeout(r, 2000));
          setShowSaveTxModal(false);

          const backendTransactionId = retryJson?.data?.transaction_id;

          const finalTransaction = {
            ...transaction,
            id: backendTransactionId,
            transactionId: backendTransactionId,
          };

          const enhancedReceiptData: EnhancedReceiptData = {
            transactionId: backendTransactionId,
            date: new Date().toLocaleString("id-ID"),
            kasir: user?.username || "Kasir",
            buyerName: (payerName || "")?.trim(),
            buyerWhatsapp: normalizeToPlus62(
              payerWhatsapp || whatsappReceipt || "",
            ),
            items: cartItems.map((item) => ({
              name: item.name,
              qty: item.quantity,
              price: item.price,
              notes: item.notes,
            })),
            subtotal: cartTotal,
            total: cartTotal,
            paymentMethod: method,
            cashReceived:
              method === "CASH" ? parseInt(cashInput) : getEvaluatedCashInput(),
            change:
              method === "CASH"
                ? Math.max(0, parseInt(cashInput) - cartTotal)
                : Math.max(0, getEvaluatedCashInput() - cartTotal),
            notes: orderNotes,
          };

          setSuccessTransaction(finalTransaction);
          setShowPaymentSuccess(true);

          setCartItems([]);
          setCartTotal(0);
          setOrderNotes("");
          setCashInput("");
          closeCartPage();
          closePaymentModal();
          closeCashPayment();

          localStorage.removeItem("activePayment");

          if (activeDraftId) {
            const existingDrafts = JSON.parse(
              localStorage.getItem("posDrafts") || "[]",
            );
            const updatedDrafts = existingDrafts.filter(
              (d: any) => d.id !== activeDraftId,
            );
            localStorage.setItem("posDrafts", JSON.stringify(updatedDrafts));

            const currentUser = user?.username || user?.id || "unknown";
            const visibleDrafts = updatedDrafts.filter(
              (d: any) =>
                d.isVisible !== false && (d.kasir === currentUser || !d.kasir),
            );
            setDrafts(visibleDrafts);
          }

          setActiveDraftId(null);

          // Reset preserve flag setelah pembayaran berhasil
          setPreserveCartData(false);

          await notifyWithVibration("success", "Pembayaran berhasil diproses!");
          return;
        }

        // Update timestamp untuk item yang exhausted
        const newTimestamps = { ...promoExhaustTimestamps };
        exhaustedItems.forEach((ex: any) => {
          newTimestamps[String(ex.menu_id)] = now;
        });
        setPromoExhaustTimestamps(newTimestamps);

        const enrichedItemsForSave: any[] = [];

        (saveJson?.exhausted_items || []).forEach((ex: any) => {
          const menuId = String(ex.menu_id);

          const cartItemsForMenu = cartItems.filter(
            (ci) =>
              String(ci.id) === menuId && (ci as any).promoType === "promo",
          );

          // Group by order_type
          const groupedByOrderType: Record<string, any[]> = {};
          cartItemsForMenu.forEach((ci) => {
            const orderType = (ci as any).order_type || "DINE_IN";
            if (!groupedByOrderType[orderType]) {
              groupedByOrderType[orderType] = [];
            }
            groupedByOrderType[orderType].push(ci);
          });

          // Buat exhausted item untuk setiap order_type
          Object.entries(groupedByOrderType).forEach(([orderType, items]) => {
            const totalRequested = items.reduce(
              (sum, item) => sum + Number(item.quantity || 0),
              0,
            );

            const enrichedItem = {
              ...ex,
              order_type: orderType,
              requested_qty: totalRequested,
              available_qty: ex.available_qty,
            };

            enrichedItemsForSave.push(enrichedItem);
          });
        });

        // Update promoExhaustData dengan exhausted items yang sudah diperkaya
        const enrichedSaveJson = {
          ...saveJson,
          exhausted_items: enrichedItemsForSave,
        };

        setShowSaveTxModal(false);
        setPromoExhaustData(enrichedSaveJson);
        setShowPromoExhaustModal(true);
        return;
      }

      if (!saveRes.ok || !saveJson.success) {
        const errMsg =
          saveJson.message || saveJson.error || "Gagal menyimpan transaksi";
        setSaveTxStatus("error");
        setSaveTxError(String(errMsg));
        throw new Error(errMsg);
      }
      setSaveTxStatus("success");
      await new Promise((r) => setTimeout(r, 2000));
      setShowSaveTxModal(false);

      // Gunakan UUID v4 dari backend sebagai ID transaksi final
      const backendTransactionId = saveJson?.data?.transaction_id;

      const finalTransaction = {
        ...transaction,
        id: backendTransactionId,
        transactionId: backendTransactionId,
        date: new Date().toLocaleString("id-ID"),
        kasir: user?.username || "Kasir",
        buyerName: (payerName || "")?.trim(),
        buyerWhatsapp: normalizeToPlus62(
          payerWhatsapp || whatsappReceipt || "",
        ),
        items: cartItems.map((item) => ({
          name: item.name,
          qty: item.quantity,
          price: item.price,
          notes: item.notes,
        })),
        // Add items_data from backend response for receipt display
        items_data: saveJson?.data?.items_data || saveJson?.items_data || [],
        subtotal: cartTotal,
        total: cartTotal,
        paymentMethod: method,
        cashReceived:
          method === "CASH" ? parseInt(cashInput) : getEvaluatedCashInput(), // QRIS: use cash input
        change:
          method === "CASH"
            ? Math.max(0, parseInt(cashInput) - cartTotal)
            : Math.max(0, getEvaluatedCashInput() - cartTotal), // QRIS: calculate change too
        notes: orderNotes,
      };

      // Tampilkan halaman sukses dengan ID dari backend (UUID v4)
      setSuccessTransaction(finalTransaction);
      setShowPaymentSuccess(true);

      // Reset cart
      setCartItems([]);
      setCartTotal(0);
      setOrderNotes("");
      setCashInput("");
      closeCartPage();
      closePaymentModal();
      closeCashPayment();

      // Clear payment state from localStorage and active draft
      localStorage.removeItem("activePayment");

      // Delete the draft since payment is successful
      if (activeDraftId) {
        const existingDrafts = JSON.parse(
          localStorage.getItem("posDrafts") || "[]",
        );
        const updatedDrafts = existingDrafts.filter(
          (d: any) => d.id !== activeDraftId,
        );
        localStorage.setItem("posDrafts", JSON.stringify(updatedDrafts));

        // Update drafts state to show only visible drafts (filtered by current user)
        const currentUser = user?.username || user?.id || "unknown";
        const visibleDrafts = updatedDrafts.filter(
          (d: any) =>
            d.isVisible !== false && (d.kasir === currentUser || !d.kasir),
        );
        setDrafts(visibleDrafts);
      }

      setActiveDraftId(null);

      await notifyWithVibration("success", "Pembayaran berhasil diproses!");
    } catch (error) {
      console.error("Error processing payment:", error);
      // Make draft visible when payment fails due to server error
      makeDraftVisible();
      await notifyWithVibration("error", "Gagal memproses pembayaran");
      // Keep overlay if error to let user close it
    } finally {
      setPromosRefreshFast(false);
    }
  };

  // Batalkan seluruh proses pembayaran saat promo exhausted (reset PAYMENT FLOW)
  const handlePromoExhaustCancelAll = () => {
    setShowPromoExhaustModal(false);
    setPromoExhaustData(null);
    setPromoExhaustChoices({});

    // Reset seluruh payment flow seperti closeCartPage yang dikonfirmasi
    resetPaymentProcess();
  };

  // Terapkan pilihan per-produk saat promo exhausted, lalu lanjut ke Cart Page
  const handlePromoExhaustApplyChoices = async (
    overrideChoices?: Record<string, "normal" | "split" | "change">,
  ) => {
    if (!promoExhaustData || !Array.isArray(promoExhaustData.exhausted_items)) {
      setShowPromoExhaustModal(false);
      setPromoExhaustData(null);
      setPromoExhaustChoices({});
      return;
    }

    const exhaustedItems: Array<{
      menu_id: string | number;
      requested_qty: number;
      available_qty: number;
    }> = promoExhaustData.exhausted_items || [];

    setCartItems((prevCart) => {
      let nextCart = [...prevCart];

      exhaustedItems.forEach((ex: any) => {
        const menuId = String(ex.menu_id);
        const exhaustedOrderType = ex.order_type || "DINE_IN";
        const choiceKey = `${menuId}_${exhaustedOrderType}`; // Key unik berdasarkan menu_id + order_type
        const requested = Number(ex.requested_qty || 0);
        const available = Number(ex.available_qty || 0);
        const basePromoQty = Math.max(0, Math.min(requested, available));
        const baseExcessQty = Math.max(0, requested - basePromoQty);

        const choice: "normal" | "split" | "change" =
          (overrideChoices && overrideChoices[choiceKey]) ||
          promoExhaustChoices[choiceKey] ||
          (basePromoQty > 0 && baseExcessQty > 0 ? "split" : "normal");

        // Tentukan berapa qty yang tetap promo dan berapa yang menjadi normal,
        // tergantung pilihan:
        // - "normal": semua requested jadi normal (tidak ada promo).
        // - "split" : sisa kuota (basePromoQty) tetap promo, excess jadi normal.
        // - "change": hanya sisa promo (basePromoQty), excess dibatalkan.
        const promoQty = choice === "normal" ? 0 : basePromoQty;
        const normalFromExcess = choice === "split" ? baseExcessQty : 0;
        const normalFromAll = choice === "normal" ? requested : 0;
        const normalQty = normalFromAll + normalFromExcess;

        // Cari semua baris cart untuk produk ini dengan order_type yang sesuai
        const promoLinesIdx: number[] = [];
        const normalLinesIdx: number[] = [];

        nextCart.forEach((ci, idx) => {
          if (String(ci.id) !== menuId) return;
          const type = (ci as any).promoType || "normal";
          const orderType = (ci as any).order_type || "DINE_IN";
        });

        // Tidak ada baris promo untuk menu ini -> abaikan (normal produk tidak dianggap exhausted)
        if (promoLinesIdx.length === 0) return;

        // 1) Atur ulang qty promo: batasi ke promoQty (sisa promo yang masih berlaku)
        let remainingPromoToKeep = promoQty;
        promoLinesIdx.forEach((idx) => {
          const line = nextCart[idx];
          const currentQty = Number(line.quantity || 0);
          if (remainingPromoToKeep <= 0) {
            // Hapus baris promo yang tidak lagi bisa dapat kuota
            nextCart[idx] = { ...line, quantity: 0 };
            return;
          }

          const keepHere = Math.min(currentQty, remainingPromoToKeep);
          remainingPromoToKeep -= keepHere;
          nextCart[idx] = {
            ...line,
            quantity: keepHere,
            totalPrice: keepHere * Number(line.price || 0),
          };
        });

        // Bersihkan baris promo dengan qty 0 - gunakan approach yang lebih aman

        const promoLinesToRemove = new Set<number>();
        promoLinesIdx.forEach((idx) => {
          const qty = Number(nextCart[idx]?.quantity || 0);
          if (qty <= 0) {
            promoLinesToRemove.add(idx);
          }
        });

        // Hapus baris dengan qty 0 dari belakang ke depan untuk menghindari index shift
        Array.from(promoLinesToRemove)
          .sort((a, b) => b - a)
          .forEach((idx) => {
            nextCart.splice(idx, 1);
          });

        if (normalQty > 0) {
          // Tambahkan qty normal ke produk normal dengan order_type yang sesuai
          const baseProduct = products.find((p) => String(p.id) === menuId);
          const normalUnitPrice = Number(baseProduct?.price || 0);

          //
          const baseExcessQty = Math.max(0, requested - basePromoQty);

          // Cari baris normal existing untuk produk ini dengan order_type yang sama
          let normalLineFound = false;
          nextCart = nextCart.map((ci) => {
            if (String(ci.id) !== menuId) return ci;
            const type = (ci as any).promoType || "normal";
            const orderType = (ci as any).order_type || "DINE_IN";
            if (type !== "normal" || orderType !== exhaustedOrderType)
              return ci;

            const currentQty = Number(ci.quantity || 0);
            const newQty = currentQty + normalQty;
            normalLineFound = true;
            return {
              ...ci,
              promoType: "normal",
              price: normalUnitPrice,
              quantity: newQty,
              totalPrice: normalUnitPrice * newQty,
            };
          });

          // Jika belum ada baris normal dengan order_type yang sama, tambahkan baru
          if (!normalLineFound) {
            nextCart.push({
              id: menuId,
              name:
                products.find((p) => String(p.id) === menuId)?.name ||
                `Produk ${menuId}`,
              price: normalUnitPrice,
              quantity: normalQty,
              totalPrice: normalUnitPrice * normalQty,
              promoType: "normal",
              order_type: exhaustedOrderType, // Gunakan order_type yang sama dengan exhausted item
              item_type: "NORMAL", // Tambahkan item_type untuk grouping yang benar
            } as any);
          }
        } else if (choice === "change") {
          // Opsi 3: Ganti produk -> HAPUS SEMUA promo items untuk produk ini

          // Hapus semua promo lines untuk produk ini dengan order_type yang sesuai
          const promoLinesToRemove = new Set<number>();
          promoLinesIdx.forEach((idx) => {
            promoLinesToRemove.add(idx);
          });

          // Hapus baris promo dari belakang ke depan untuk menghindari index shift
          Array.from(promoLinesToRemove)
            .sort((a, b) => b - a)
            .forEach((idx) => {
              nextCart.splice(idx, 1);
            });

          // Jika ini adalah produk terakhir dan keranjang akan kosong, cek kondisi untuk preserve cart data
          if (nextCart.length === 0 && prevCart.length > 0) {
            // Cek kondisi untuk preserve cart data
            checkAndSetPreserveCartData();
          }
        }
      });

      return nextCart;
    });

    // Tutup modal dan reset pilihan
    setShowPromoExhaustModal(false);
    setPromoExhaustData(null);
    setPromoExhaustChoices({});

    // Fetch ulang product-promo untuk update data terbaru
    await fetchPromosData();

    // Kembali ke Cart Page untuk review, tapi JANGAN reset input pembayaran
    setShowPaymentSuccess(false);
    setSuccessTransaction(null);
    setShowCashPayment(false);
    setShowPaymentModal(false);
    setShowPrePaymentForm(false);
    setShowCartPage(true);
  };

  const closeCashPayment = () => {
    setShowCashPayment(false);
    setCashAmount("");
    setCashInput("");

    // Update drafts state to show only visible drafts (filtered by current user)
    const existingDrafts = JSON.parse(
      localStorage.getItem("posDrafts") || "[]",
    );
    const currentUser = user?.username || user?.id || "unknown";
    const visibleDrafts = existingDrafts.filter(
      (d: any) =>
        d.isVisible !== false && (d.kasir === currentUser || !d.kasir),
    );
    setDrafts(visibleDrafts);

    // Kembali ke Payment Modal, bukan Cart Page
    setShowPaymentModal(true);
  };

  const hasBalancedParentheses = (expr: string): boolean => {
    let balance = 0;
    for (const ch of expr) {
      if (ch === "(") balance++;
      if (ch === ")") balance--;
      if (balance < 0) return false;
    }
    return balance === 0;
  };

  const evaluateCashExpression = (expr: string): number => {
    if (!expr) return 0;

    // Potong operator di ujung (mis. "1000+" -> "1000") supaya tidak error
    let trimmed = expr.trim();
    trimmed = trimmed.replace(/[+\-xX÷*/\s]+$/g, "");

    if (!trimmed) return 0;

    // Normalisasi operator ke bentuk JS
    const normalized = trimmed
      .replace(/x/gi, "*")
      .replace(/÷/g, "/")
      .replace(/,/g, "")
      .replace(/[^0-9+\-*/().]/g, "");

    if (!normalized.trim()) return 0;

    try {
      // Evaluasi ekspresi secara sederhana
      // eslint-disable-next-line no-new-func
      const fn = new Function(`return (${normalized});`);
      const val = fn();
      const num = typeof val === "number" ? val : Number(val);
      if (!Number.isFinite(num) || num <= 0) return 0;

      const MAX_CASH = 1_000_000_000_000_000_000; // 1 Triliun lebih
      return Math.min(MAX_CASH, Math.floor(num));
    } catch {
      return 0;
    }
  };

  // Evaluate current cashInput safely (for display, change, and validation)
  const getEvaluatedCashInput = (): number => {
    const raw = (cashInput || "").trim();
    if (!raw) return 0;

    // Jika kurung tidak seimbang, jangan paksa evaluasi
    if (!hasBalancedParentheses(raw)) return 0;

    return evaluateCashExpression(raw) || 0;
  };

  const handleNumberInput = (input: string) => {
    if (input === "C") {
      setCashInput("");
      return;
    }
    if (input === "⌫") {
      setCashInput((prev) => prev.slice(0, -1));
      return;
    }
    if (input === "=") {
      setCashInput((prev) => {
        if (prev && !hasBalancedParentheses(prev)) {
          notifyWithVibration(
            "error",
            "Tanda kurung tidak valid, periksa kembali ekspresi Anda.",
          );
          return prev;
        }
        const evaluated = evaluateCashExpression(prev || "");
        return evaluated > 0 ? evaluated.toString() : "";
      });
      return;
    }

    // Tambah digit atau operator ke ekspresi dengan spasi untuk operator utama
    if (["+", "-", "x", "÷"].includes(input)) {
      setCashInput((prev) => `${(prev || "").trim()} ${input} `);
      return;
    }

    // Penanganan khusus angka untuk menghindari banyak nol di awal
    if (["0", "00"].includes(input)) {
      setCashInput((prev) => {
        const trimmed = (prev || "").trim();
        // Jika belum ada apa-apa atau hanya nol, tetap jadi "0"
        if (!trimmed || /^0+$/.test(trimmed)) {
          return "0";
        }
        return `${prev || ""}${input}`;
      });
      return;
    }

    if (/^[1-9]$/.test(input)) {
      setCashInput((prev) => {
        const trimmed = (prev || "").trim();
        // Jika sebelumnya kosong atau hanya nol, ganti dengan digit baru
        if (!trimmed || /^0+$/.test(trimmed)) {
          return input;
        }
        return `${prev || ""}${input}`;
      });
      return;
    }

    // Fallback: tambahkan apa adanya
    setCashInput((prev) => `${prev || ""}${input}`);
  };

  const handleQuickAdd = (amount: number) => {
    if (!amount || amount <= 0) return;
    setCashInput((prev) => {
      const raw = (prev || "").trim();

      // Jika belum ada operator, tetap pakai perilaku lama: tambah ke total saat ini
      if (!/[+xX÷\-]/.test(raw)) {
        const current = evaluateCashExpression(raw || "0");
        const next = current + amount;
        return next.toString();
      }

      // Jika sudah ada operator, treat shortcut sebagai operand kedua (atau menambah operand kedua)
      // Cari operator terakhir (+, -, x, X, ÷)
      let lastOpIndex = -1;
      for (let i = 0; i < raw.length; i++) {
        const ch = raw[i];
        if (/[+xX÷\-]/.test(ch)) {
          // Abaikan minus paling depan yang berfungsi sebagai tanda negatif
          if (ch === "-" && i === 0) continue;
          lastOpIndex = i;
        }
      }

      if (lastOpIndex === -1) {
        const current = evaluateCashExpression(raw || "0");
        const next = current + amount;
        return next.toString();
      }

      const before = raw.slice(0, lastOpIndex + 1); // termasuk operator
      const after = raw.slice(lastOpIndex + 1); // bagian setelah operator (operand kedua)

      const afterTrimmed = after.trim();
      const currentSecond = afterTrimmed ? Number(afterTrimmed) || 0 : 0;
      const nextSecond = currentSecond + amount;

      // Pertahankan spasi setelah operator jika sebelumnya ada
      const hasSpaceAfterOp = /^\s+/.test(after);
      const spacer = hasSpaceAfterOp ? after.match(/^\s+/)?.[0] || " " : " ";

      return `${before}${spacer}${nextSecond}`;
    });
  };

  // State untuk mencegah spam klik
  const [isProcessingPayment, setIsProcessingPayment] = useState(false);

  const processCashPayment = async () => {
    // Prevent multiple clicks
    if (isProcessingPayment) return;
    setIsProcessingPayment(true);

    try {
      const ok = await ensureAttendanceForTransaction();
      if (!ok) return;

      const selectedPaymentMethodData = paymentMethods.find(
        (pm) => pm.code === cashPaymentMethod,
      );

      if (selectedPaymentMethodData?.code === "CASH") {
        const cashReceived = getEvaluatedCashInput();
        const { totalAll } = getCartTotalsWithDiscount();
        const total = totalAll;

        if (cashReceived < total) {
          await notifyWithVibration(
            "error",
            `Uang tidak cukup! Kekurangan: Rp ${(
              total - cashReceived
            ).toLocaleString("id-ID")}`,
          );
          return;
        }
      }

      // Sequential modal transitions: Close cash payment, wait, then process payment
      setShowCashPayment(false);
      // Wait for animation to complete
      await new Promise((resolve) => setTimeout(resolve, 150));

      const methodToUse = cashPaymentMethod;
      processPayment(methodToUse);

      // Reset preserve flag setelah pembayaran berhasil diproses
      setPreserveCartData(false);
    } finally {
      setIsProcessingPayment(false);
    }
  };

  // Fungsi untuk retry transaksi
  const retryTransaction = async () => {
    // Prevent multiple clicks
    if (saveTxStatus === "loading") return;

    // Tutup modal error, tampilkan loading lagi
    setShowSaveTxModal(true);
    setSaveTxStatus("loading");
    setSaveTxError(undefined);

    // Retry dengan method yang sama
    processPayment(cashPaymentMethod);
  };

  // Fungsi untuk kembali ke modal pembayaran
  const backToPayment = () => {
    // Tutup modal error, kembali ke modal pembayaran
    setShowSaveTxModal(false);
    setShowCashPayment(true);
  };

  const closePaymentSuccess = () => {
    setShowPaymentSuccess(false);
    setHasPrintedReceipt(false);
    setSuccessTransaction(null);
    setEmailReceipt("");
    setWhatsappReceipt("");

    // Update drafts state to show only visible drafts (filtered by current user)
    const existingDrafts = JSON.parse(
      localStorage.getItem("posDrafts") || "[]",
    );
    const currentUser = user?.username || user?.id || "unknown";
    const visibleDrafts = existingDrafts.filter(
      (d: any) =>
        d.isVisible !== false && (d.kasir === currentUser || !d.kasir),
    );
    setDrafts(visibleDrafts);

    // Kembali ke halaman pesanan
    setShowCartPage(true);
  };

  const startNewTransaction = () => {
    // Reset cart dan tutup semua overlay
    setCartItems([]);
    setCartTotal(0);
    setOrderNotes("");
    setCashInput("");
    setShowProductModal(false);
    setShowAttendanceGateModal(false);
    setShowPaymentSuccess(false);
    setHasPrintedReceipt(false);
    setSuccessTransaction(null);
    setShowCashPayment(false);
    setShowPaymentModal(false);
    setShowPrePaymentForm(false);

    // Pastikan modal/page dari context juga ditutup agar scroll-lock global dilepas
    setShowDraftPage(false);
    setShowMergeModal(false);

    // Reset WhatsApp and payer input after successful payment
    setPayerWhatsapp("");
    setPayerName("");
    setWhatsappReceipt("");
    setEmailReceipt("");

    // Reset validation errors
    setCancelNoteError("");
    setPayerNameError("");
    setPayerWhatsappError("");

    // Clear active draft ID - start fresh
    setActiveDraftId(null);

    // Update drafts state to show only visible drafts (filtered by current user)
    const existingDrafts = JSON.parse(
      localStorage.getItem("posDrafts") || "[]",
    );
    const currentUser = user?.username || user?.id || "unknown";
    const visibleDrafts = existingDrafts.filter(
      (d: any) =>
        d.isVisible !== false && (d.kasir === currentUser || !d.kasir),
    );
    setDrafts(visibleDrafts);

    // Kembali ke halaman utama kasir (tanpa halaman pesanan aktif)
    setShowCartPage(false);

    // Clear payment state from localStorage
    localStorage.removeItem("activePayment");
  };

  // Helper function untuk mengkonversi items dengan aman
  const convertItemsToArray = (
    items: any,
  ): Array<{ name: string; qty: number; price: number }> => {
    if (!items) return [];

    if (Array.isArray(items)) {
      return items.map((item: any) => ({
        name: item.name || "Unknown Item",
        qty: item.quantity || item.qty || 1,
        price: item.price || 0,
      }));
    }

    if (typeof items === "object") {
      return Object.values(items).map((item: any) => ({
        name: item.name || "Unknown Item",
        qty: item.quantity || item.qty || 1,
        price: item.price || 0,
      }));
    }

    return [];
  };

  // Trigger utama dari tombol "Cetak Struk" di UI:
  // hanya membuka overlay pemilihan jenis struk jika printer terhubung.
  const handlePrintButtonClick = () => {
    const canPrint = checkPrinterConnected();
    if (!canPrint) return;
    // setShowReceiptTypeOverlay(true); // User requested no more print receipt choices
    printReceiptWithMode("customer");
  };

    const printReceiptWithMode = async (mode: ReceiptPrintMode) => {
      if (isPrintingReceipt) return;
      setIsPrintingReceipt(true);

      // Simpan setting printer agar bisa dipakai juga saat recovery di blok catch
      let printerSettings: any = null;

      try {
        // Reset flag cancel setiap mulai proses print baru
        cancelPrintRef.current = false;

        // Load printer settings to check auto/manual mode
        const { loadPrinterSettings } =
          await import("../utils/printerUtilsUpdated");
        printerSettings = loadPrinterSettings();

        if (!printerSettings || !printerSettings.printerName) {
          const go = window.confirm(
            "Belum ada Printer yg di hubungkan, Cek dan atur di Pengaturan",
          );
          if (go) {
            router.push("/cashier/pengaturan");
          }
          return;
        }

        // Check auto/manual mode
        if (printerSettings.autoPrintManual) {
          const confirmPrint = await notifyWithVibration(
            "info",
            "Cetak struk pembayaran sekarang?",
          );
          if (!confirmPrint) return;
        }

        if (!successTransaction) {
          await notifyWithVibration(
            "error",
            "Tidak ada transaksi untuk dicetak!",
          );
          return;
        }

        // Show progress modal
        setShowPrintProgress(true);
        setPrintProgress(0);
        setPrintStage("preparing");
        setPrintError(null);

        // Stage 1: Preparing (0-25%) with 0.5s delay
        setPrintStage("preparing");
        setPrintProgress(25);
        await new Promise((resolve) => setTimeout(resolve, 1500));
        if (cancelPrintRef.current) {
          throw new Error("__PRINT_CANCELLED__");
        }

        // Stage 2: Connecting (25-50%) with 0.5s delay
        setPrintStage("connecting");
        setPrintProgress(50);
        await new Promise((resolve) => setTimeout(resolve, 500));
        if (cancelPrintRef.current) {
          throw new Error("__PRINT_CANCELLED__");
        }

        // Get connection for printing (auto-connects if needed)
        const connection = await connectionService.getConnectionForPrinting();

        // Stage 3: Formatting (50-75%) with 0.5s delay
        setPrintStage("formatting");
        setPrintProgress(75);
        await new Promise((resolve) => setTimeout(resolve, 1500));
        if (cancelPrintRef.current) {
          throw new Error("__PRINT_CANCELLED__");
        }

        // Ambil data outlet untuk header struk (nama, alamat, telepon) mengikuti pola UserDetailModal
        let outletName: string | undefined;
        let outletAddress: string | undefined;
        let outletPhone: string | undefined;
        try {
          const outletRes = await fetch("/api/outlet/current", {
            cache: "no-store",
          });
          const outletJson: any = await outletRes.json().catch(() => ({}));
          const outletData =
            outletJson?.data ?? outletJson?.outlet ?? outletJson ?? null;
          if (outletData) {
            outletName = outletData.name || outletData.outlet_name || "Dawa";
            outletAddress = outletData.address || outletData.alamat || "";
            outletPhone = outletData.phone || outletData.whatsapp || "";
          }
        } catch {
          // Jika gagal, biarkan tetap undefined agar formatter pakai default
        }

        // Gunakan nama kasir dari full_name (kata pertama) agar konsisten dengan tampilan profil
        const fullName = (user as any)?.full_name || user?.username || "Kasir";
        const cashierFirstName = String(fullName).trim().split(" ")[0] || "Kasir";

        // Create enhanced receipt data (harus konsisten dengan blok PAYMENT di modal)
        // UTAMA: gunakan angka yang sudah disimpan di successTransaction
        // (subtotal, discount=sumPromoAfterAll, total). Cart bisa saja sudah kosong
        // saat tombol cetak ditekan, jadi jangan lagi mengandalkan cart untuk hitung ulang.

        // Diskon untuk print: ambil dari successTransaction.discount; jika tidak ada,
        // fallback ke sumPromoAfterAll dari getCartTotalsWithDiscount().
        const fallbackTotals = getCartTotalsWithDiscount();
        const rawDiscountForPrint =
          typeof successTransaction.discount === "number"
            ? Number(successTransaction.discount || 0)
            : Number(fallbackTotals.sumPromoAfterAll || 0);

        // Calculate correct subtotal from items_data (sum of normal prices)
        const calculatedSubtotal = Array.isArray(successTransaction.items_data)
          ? successTransaction.items_data.reduce((sum: number, item: any) => {
            const normalPrice = Number(item.unit_price || 0);
            const qty = Number(item.qty || 0);
            return sum + normalPrice * qty;
          }, 0)
          : 0;

        // Subtotal untuk print: gunakan calculatedSubtotal yang benar
        const subtotalForPrint = calculatedSubtotal;

        // Total untuk print: subtotal - discount
        const totalForPrint = Math.max(
          0,
          calculatedSubtotal - rawDiscountForPrint,
        );

        const enhancedReceiptData: EnhancedReceiptData = {
          transactionId: successTransaction.transactionId,
          orderNumber: successTransaction.orderNumber || orderNumber,
          date: successTransaction.waktu || new Date().toLocaleString("id-ID"),
          // Paksa nama kasir pakai kata pertama dari full_name agar konsisten
          kasir: cashierFirstName,
          buyerName: successTransaction.buyerName,
          buyerWhatsapp: successTransaction.buyerWhatsapp,
          items: Array.isArray(successTransaction.items_data)
            ? successTransaction.items_data.map((it: any, index: number) => {
              // Get name from successTransaction.items (has name field)
              const itemsArray = Array.isArray(successTransaction.items)
                ? successTransaction.items
                : [];
              const correspondingItem = itemsArray[index];
              const itemName = (
                correspondingItem?.name ||
                it?.name ||
                it?.nama ||
                "Unknown Item"
              ).trim();

              // Cari produk sumber di daftar products berdasarkan menu_id atau nama untuk
              // mendapatkan HARGA NORMAL (bukan harga promo).
              const matchingProduct = products.find((p) => {
                const productIdMatches =
                  it?.menu_id && String(p.id) === String(it.menu_id);
                const productNameMatches = String(p.name).trim() === itemName;
                return productIdMatches || productNameMatches;
              });

              const normalUnitPrice = Number(
                matchingProduct?.price ??
                it?.unit_cost ??
                it?.harga_normal ??
                it?.price ??
                it?.harga ??
                0,
              );

              // Harga aktual per unit yang tersimpan di transaksi (sudah termasuk promo jika ada)
              const actualUnitPrice = Number(
                it?.unit_price ?? it?.price ?? normalUnitPrice,
              );

              const txDiscount = Number(it?.discount || 0);
              const promoQty = Number(it?.promo_qty ?? 0);
              const hasPromoId = Boolean(it?.menu_promo_item_id);

              const isPromoPrice =
                Number.isFinite(normalUnitPrice) &&
                normalUnitPrice > 0 &&
                actualUnitPrice > 0 &&
                actualUnitPrice < normalUnitPrice;

              const isPromoLine =
                it?.item_type === "PROMO" ||
                txDiscount > 0 ||
                promoQty > 0 ||
                hasPromoId ||
                isPromoPrice;

              let promoUnitPrice = undefined;
              let promoDiscountPerUnit = undefined;

              if (isPromoLine && txDiscount > 0) {
                // For promo items, calculate actual promo price
                promoDiscountPerUnit = txDiscount; // discount is already per unit
                promoUnitPrice = Math.max(
                  0,
                  normalUnitPrice - promoDiscountPerUnit,
                );
              } else if (isPromoLine) {
                promoUnitPrice = actualUnitPrice;
                promoDiscountPerUnit = Math.max(
                  0,
                  normalUnitPrice - actualUnitPrice,
                );
              }

              const itemOrderType = it?.order_type || "DINE_IN";
              const itemIsPromo = isPromoLine;

              return {
                name: itemName,
                qty: (it?.qty ?? it?.quantity ?? it?.jumlah ?? 0) as number,
                // price tetap dikirim sebagai harga normal agar kompatibel
                price: normalUnitPrice,
                notes:
                  it?.notes || it?.catatan || correspondingItem?.notes || "",
                // Order and item type for grouping
                order_type: itemOrderType,
                item_type: itemIsPromo ? "PROMO" : "NORMAL",
                // Price fields for receipt formatter
                normal_unit_price: normalUnitPrice,
                promo_unit_price: promoUnitPrice,
                unitDiscount: promoDiscountPerUnit,
                // Line total for accurate promo price calculation
                line_total: Number(it?.line_total || 0),
                // info tambahan khusus untuk formatter thermal printer (legacy)
                isPromo: isPromoLine,
                normalPrice: normalUnitPrice,
                promoUnitPrice,
                promoDiscountPerUnit,
              };
            })
            : [],
          // Subtotal = total harga normal semua produk (gunakan calculatedSubtotal)
          subtotal: calculatedSubtotal,
          // Diskon = sumPromoAfterAll yang sudah disimpan di successTransaction
          discount: rawDiscountForPrint,
          // Total = harga yang dibayar setelah diskon (gunakan calculatedTotal)
          total: totalForPrint,
          paymentMethod:
            successTransaction.paymentMethod || successTransaction.metode,
          cashReceived: successTransaction.cashReceived,
          // Change = kembalian yang dihitung dari cashReceived - total
          change: successTransaction.cashReceived - totalForPrint,
          notes: successTransaction.notes || successTransaction.keterangan || "",
          outletName,
          outletAddress,
          outletPhone,
        };

        // Format enhanced receipt sesuai jenis struk (pelanggan/kasir)
        const logoPath = "/images/dawa-logo-1.png";
        const receiptData = await formatEnhancedReceipt(
          enhancedReceiptData,
          logoPath,
          mode,
        );
        // Jika user membatalkan saat proses formatting, hentikan di sini
        if (cancelPrintRef.current) {
          throw new Error("__PRINT_CANCELLED__");
        }
        setPrintProgress(75);

        // Stage 4: Sending (75-90%) with 0.5s delay
        setPrintStage("sending");
        setPrintProgress(90);
        await new Promise((resolve) => setTimeout(resolve, 1500));
        if (cancelPrintRef.current) {
          throw new Error("__PRINT_CANCELLED__");
        }

        // Use enhanced printing with Uint8Array data
        const { printUint8ArrayData } =
          await import("../utils/printerUtilsUpdated");
        // Satu kali lagi cek sebelum benar-benar mengirim ke printer
        if (cancelPrintRef.current) {
          throw new Error("__PRINT_CANCELLED__");
        }
        await printUint8ArrayData(receiptData, printerSettings);
        // Jika user membatalkan tepat setelah data terkirim, jangan lanjut animasi sukses
        if (cancelPrintRef.current) {
          throw new Error("__PRINT_CANCELLED__");
        }
        setPrintProgress(85);

        // Stage 5: Printing (90-100%) with 0.5s delay
        setPrintStage("printing");
        setPrintProgress(100);
        await new Promise((resolve) => setTimeout(resolve, 1500));

        // Stage 6: Complete
        setPrintStage("complete");

        await notifyWithVibration("success", "Resi berhasil dikirim ke printer!");
        setHasPrintedReceipt(true);

        // Simpan mode terakhir dan tawarkan cetak struk versi satunya
        setLastPrintedMode(mode);
        // setShowFollowupReceiptOverlay(true); // User requested no more print receipt options after printing

        // Tutup progress modal setelah 2 detik
        setTimeout(() => {
          setShowPrintProgress(false);
        }, 2000);
      } catch (error) {
        const isCancelled =
          error instanceof Error && error.message === "__PRINT_CANCELLED__";

        if (!isCancelled) {
          console.error("Error printing receipt:", error);
        }

        const errorMessage =
          error instanceof Error ? error.message : "Unknown error";

        if (!isCancelled) {
          setPrintStage("error");
          setPrintError(errorMessage);
          setPrintProgress(0);
        } else {
          // Jika dibatalkan user, cukup sembunyikan modal tanpa error
          setShowPrintProgress(false);
        }

        if (!isCancelled) {
          // Make draft visible when print fails
          makeDraftVisible();

          await notifyWithVibration(
            "error",
            "Error saat mencetak resi: " + errorMessage,
          );

          // Recovery: setelah gagal print, tunggu sebentar lalu feed kertas sedikit
          try {
            // Tunggu sekitar 5 detik agar printer siap kembali
            await new Promise((resolve) => setTimeout(resolve, 5000));

            if (printerSettings) {
              const { printUint8ArrayData } =
                await import("../utils/printerUtilsUpdated");
              // Kirim beberapa baris LF agar kertas maju sedikit
              const feedBytes = new Uint8Array([0x0a, 0x0a, 0x0a, 0x0a]);
              await printUint8ArrayData(feedBytes, printerSettings);
            }
          } catch (feedError) {
            // Silent failure: jika feed recovery juga gagal, abaikan saja tanpa error tambahan
          }
        }
      } finally {
        setIsPrintingReceipt(false);
      }
    };

    const handleGenerateEReceiptPdf = async () => {
      if (!successTransaction) {
        await notifyWithVibration(
          "error",
          "Tidak ada transaksi yang dapat dicetak ke PDF!",
        );
        return;
      }

      setShowPdfOverlay(true);
      setPdfStatus("loading");
      setPdfError(null);
      setPdfBlob(null);

      try {
        const outletRes = await fetch("/api/outlet/current", {
          cache: "no-store",
        });
        const outletJson: any = await outletRes.json().catch(() => ({}));
        const outletData =
          outletJson?.data ?? outletJson?.outlet ?? outletJson ?? {};

        const buyerName =
          successTransaction.buyerName || payerName || "Pelanggan";
        const buyerWhatsappRaw =
          successTransaction.buyerWhatsapp || payerWhatsapp || "";

        const fullName = (user as any)?.full_name || user?.username || "Kasir";
        const cashierFirstName = String(fullName).trim().split(" ")[0] || "Kasir";

        // Calculate original subtotal before discount by summing all items
        const originalSubtotal = Array.isArray(successTransaction.items_data)
          ? successTransaction.items_data.reduce((sum: number, item: any) => {
            const itemTotal =
              Number(item.unit_price || 0) * Number(item.qty || 0);
            console.log("[POS PDF] Item calculation:", {
              name: item.name || item.product_name || "Unknown",
              unit_price: item.unit_price,
              qty: item.qty,
              itemTotal,
              // Debug all fields in items_data
              allFields: Object.keys(item),
              discount: item.discount,
              item_type: item.item_type,
              menu_promo_item_id: item.menu_promo_item_id,
            });
            return sum + itemTotal;
          }, 0)
          : 0;

        const transactionForPdf = {
          // Use items_data as primary source with fallback to items
          items: Array.isArray(successTransaction.items_data)
            ? successTransaction.items_data.map((it: any, index: number) => {
              const originalItem = Array.isArray(successTransaction.items)
                ? (successTransaction.items as any[])[index]
                : {};
              const qty =
                Number(
                  originalItem?.qty ??
                  it?.qty ??
                  originalItem?.quantity ??
                  it?.quantity ??
                  (originalItem as any)?.jumlah ??
                  1,
                ) || 1;

              const normalUnitPrice = Number(
                originalItem?.normal_unit_price ??
                it?.normal_unit_price ??
                originalItem?.price ??
                it?.price ??
                0,
              );
              const promoUnitPrice = Number(
                originalItem?.promo_unit_price ??
                it?.promo_unit_price ??
                it?.price ??
                normalUnitPrice,
              );

              // Calculate promo price and unit discount from available data
              // Use items_data directly since successTransaction.items might be empty
              const hasDiscount = it?.discount && it.discount > 0;
              let calculatedPromoPrice = promoUnitPrice;
              let unitDiscount = 0;

              if (hasDiscount) {
                // discount is total discount for all qty
                // unitDiscount is discount per unit
                unitDiscount = Math.round(it.discount / qty);
                // calculatedPromoPrice is the actual promo price per unit
                calculatedPromoPrice = normalUnitPrice - unitDiscount;
              } else {
                unitDiscount = Math.max(0, normalUnitPrice - promoUnitPrice);
              }

              const lineTotal = Number(
                originalItem?.total ??
                it?.total ??
                originalItem?.line_total ??
                (unitDiscount > 0
                  ? unitDiscount * qty
                  : calculatedPromoPrice * qty),
              );

              const isPromoLine = unitDiscount > 0;

              return {
                ...originalItem,
                ...it,
                name: originalItem?.name || it?.name,
                qty,
                price: calculatedPromoPrice, // Use calculated promo price
                total: lineTotal,
                normal_unit_price: normalUnitPrice,
                promo_unit_price: calculatedPromoPrice, // Use calculated promo price
                order_type:
                  originalItem?.order_type || it?.order_type || "DINE_IN",
                item_type: originalItem?.item_type || it?.item_type || "NORMAL",
                menu_promo_item_id: originalItem?.menu_promo_item_id,
                promo_price: calculatedPromoPrice, // Send calculated promo price
                discount: originalItem?.discount,
                unitDiscount, // Send unit discount to API
                unit_cost: originalItem?.unit_cost,
              };
            })
            : [],
          subtotal: originalSubtotal, // Use calculated original subtotal before discount
          discount: Number((successTransaction as any).discount ?? 0),
          total:
            originalSubtotal - Number((successTransaction as any).discount ?? 0),
          cashReceived: successTransaction.cashReceived,
          change:
            successTransaction.cashReceived -
            (originalSubtotal -
              Number((successTransaction as any).discount ?? 0)),
          paid_amount: successTransaction.cashReceived,
          paymentMethod:
            successTransaction.paymentMethod || successTransaction.metode,
        };

        const payload = {
          transaction: {
            ...transactionForPdf,
            orderNumber: successTransaction.orderNumber || orderNumber,
            notes:
              successTransaction.notes || successTransaction.keterangan || "",
          },
          items: transactionForPdf.items, // Tambahkan items di level root juga
          outlet: {
            name: outletData.name || outletData.outlet_name || "Dawa",
            address: outletData.address || outletData.alamat || "",
            phone: outletData.phone || outletData.whatsapp || "",
            logoUrl: "/images/dawa-logo.png",
          },
          buyer: {
            name: buyerName,
            whatsapp: normalizeToPlus62(buyerWhatsappRaw || ""),
          },
          cashier: cashierFirstName,
          hideTransactionId: true,
          instagramQrUrl:
            "https://www.instagram.com/dawaminumanrempah?igsh=MTlsejF4ZTFncmVyZA==",
        };

        // Debug: Log payload yang dikirim ke API
        // console.info("[POS PDF] Payload being sent to API:", {
        //   items: transactionForPdf.items.map((item: any) => ({
        //     name: item.name,
        //     item_type: item.item_type,
        //     order_type: item.order_type,
        //     allFields: Object.keys(item)
        //   })),
        //   fullPayload: payload
        // });

        const res = await fetch("/api/generate-receipt", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });

        if (!res.ok) {
          throw new Error("Gagal membuat E-Struk PDF");
        }

        const json: any = await res.json().catch(() => ({}));
        const base64: string | undefined =
          json?.pdfBase64 || json?.data?.pdfBase64;

        if (!base64) {
          throw new Error("File PDF tidak ditemukan pada response API");
        }

        const binary = atob(base64);
        const len = binary.length;
        const buffer = new Uint8Array(len);
        for (let i = 0; i < len; i++) {
          buffer[i] = binary.charCodeAt(i);
        }

        const blob = new Blob([buffer], { type: "application/pdf" });
        setPdfBlob(blob);
        setPdfStatus("success");
        setHasPrintedReceipt(true);

        await notifyWithVibration(
          "success",
          "Struk berhasil dicetak ke dalam PDF",
        );
      } catch (error: any) {
        console.error("Error generate E-Struk PDF:", error);
        setPdfStatus("error");
        setPdfError(
          error?.message || "Terjadi kesalahan saat mencetak struk ke PDF",
        );
        await notifyWithVibration("error", "Struk gagal dicetak ke dalam PDF");
      }
    };

    const buildEReceiptFileName = () => {
      const customerName = successTransaction.orderNumber || "Pelanggan";
      const kode = String(customerName)
        .trim()
        .replace(/[\\/:*?"<>|]/g, "-");
      return `Struk ${kode || "Pelanggan"}.pdf`;
    };

    const handleShareEReceiptPdf = async () => {
      if (!pdfBlob || !successTransaction) return;

      try {
        setIsSharingPdf(true);

        const message =
          "Hallo Pelanggan Setia Dawa, Terima kasih atas kunjungannya hari ini, berikut struk belanja anda";

        const ua = (navigator && navigator.userAgent) || "";
        const isMobile =
          /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
            ua,
          );

        // Ambil nomor WhatsApp pelanggan
        const buyerWhatsappRaw =
          successTransaction.buyerWhatsapp || payerWhatsapp || "";
        const normalized = normalizeToPlus62(buyerWhatsappRaw || "");
        const digits = (normalized || "").replace(/\D+/g, "");
        const waNumber = digits.startsWith("62")
          ? digits
          : `62${digits.replace(/^0+/, "")}`;

        // Coba Web Share API untuk mobile (agar file bisa ter-attach)
        if (isMobile) {
          const fileName = buildEReceiptFileName();
          const file = new File([pdfBlob], fileName, {
            type: "application/pdf",
          });

          const anyNavigator: any = navigator;
          if (
            anyNavigator?.canShare &&
            anyNavigator.canShare({ files: [file] }) &&
            anyNavigator.share
          ) {
            await anyNavigator.share({
              files: [file],
              text: message,
              title: "E-Struk Belanja",
            });
            return;
          }
        }

        // Langsung buka WhatsApp (mobile atau desktop) tanpa pilihan
        const waUrl = isMobile
          ? `https://wa.me/${waNumber}?text=${encodeURIComponent(message)}`
          : `https://web.whatsapp.com/send?phone=${waNumber}&text=${encodeURIComponent(message)}`;

        // Auto download PDF untuk desktop agar mudah diattach
        if (!isMobile) {
          handleDownloadEReceiptPdf();
        }

        window.open(waUrl, "_blank");

        // Notifikasi untuk desktop
        if (!isMobile) {
          await notifyWithVibration(
            "info",
            "PDF terdownload! Silakan drag & drop file PDF ke WhatsApp Web.",
          );
        }
      } catch (error) {
        console.error("Error share E-Struk PDF:", error);
        await notifyWithVibration(
          "error",
          "Gagal membuka WhatsApp untuk mengirim E-Struk",
        );
      } finally {
        setIsSharingPdf(false);
      }
    };

    const handleDownloadEReceiptPdf = () => {
      if (!pdfBlob) return;

      const fileName = buildEReceiptFileName();
      const url = URL.createObjectURL(pdfBlob);
      const a = document.createElement("a");
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    };

    const handlePreviewEReceiptPdf = () => {
      if (!pdfBlob) return;

      const url = URL.createObjectURL(pdfBlob);
      window.open(url, "_blank");

      // Biarkan URL tetap hidup untuk sesi ini; akan dibersihkan otomatis ketika tab ditutup.
      // Jika ingin lebih ketat, bisa tambahkan timeout untuk revokeObjectURL.
    };

    // Loading UI
    if (isLoading || productsLoading) {
      return (
        <div className="min-h-screen bg-gray-100 flex items-center justify-center">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
            <p className="text-gray-600">Memuat Halaman POS...</p>
          </div>
        </div>
      );
    }

    return (
      <>
        <div
          className={`flex-1 w-full min-w-0 overflow-x-hidden min-h-screen relative ${showAttendanceGateModal ? "overflow-hidden" : ""} ${isDarkMode ? "pos-dark bg-[#0f172a]" : "bg-white"}`}
          id="main-content"
        >
          <style jsx global>{`
          /* Promo animations only */
          .promo-animated-bg {
            background: linear-gradient(120deg, #dbeafe, #bfdbfe, #e0f2fe);
            background-size: 200% 200%;
            animation: promoGradient 6s ease-in-out infinite;
          }
          .promo-pulse {
            will-change: transform;
            transform-origin: center;
            /* animasi pulse dinonaktifkan, biarkan kartu tetap statis */
          }
          .promo-pulse:hover {
            transform: scale(1);
          }
          @keyframes promoGradient {
            0% {
              background-position: 0% 50%;
            }
            50% {
              background-position: 100% 50%;
            }
            100% {
              background-position: 0% 50%;
            }
          }
        `}</style>

          {showAttendanceGateModal && (
            <div className={`absolute inset-0 bg-black/50 z-[400] p-4 `}>
              <div className="absolute left-1/2 top-[50vh] -translate-x-1/2 -translate-y-1/2 bg-white rounded-lg w-full max-w-md overflow-hidden">
                <div className="p-5">
                  <div className="text-lg font-bold text-gray-900 mb-2">
                    Wajib Absensi
                  </div>
                  <div className="text-sm text-gray-700 mb-4">
                    {attendanceGateMessage ||
                      "Anda Tidak boleh Melukukan transaksi karena  belum melakukan absen masuk hari ini"}
                  </div>

                  <div className="flex flex-col sm:flex-row gap-2">
                    <button
                      onClick={() => {
                        setShowAttendanceGateModal(false);
                        router.push("/cashier/absensi");
                      }}
                      className="w-full bg-[#1283e3] text-white font-semibold py-2 px-4 rounded-lg hover:bg-[#0f6bb8] transition-colors cursor-pointer"
                    >
                      Ke Menu Absensi
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Sections - render by activeTab */}
          <>
            {/* POS Content */}
            {activeTab === "produk" && (
              <div onClick={handleGlobalProdukClick}>
                {/* Search and Filter Bar */}
                <div className="border-b border-gray-200">
                  <div className="max-w-full mx-auto px-4 sm:px-6 lg:px-8 py-3 sm:py-4 min-w-0">
                    <div className="flex flex-col sm:flex-row gap-3 sm:gap-4 min-w-0">
                      {/* Search Input */}
                      <div className="flex-1 relative">
                        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                          <svg
                            className="h-4 w-4 sm:h-5 sm:w-5 text-gray-400"
                            fill="currentColor"
                            viewBox="0 0 20 20"
                          >
                            <path
                              fillRule="evenodd"
                              d="M8 4a4 4 0 100 8 4 4 0 000-8zM2 8a6 6 0 1110.89 3.476l4.817 4.817a1 1 0 01-1.414 1.414l-4.816-4.816A6 6 0 012 8z"
                              clipRule="evenodd"
                            />
                          </svg>
                        </div>
                        <input
                          type="text"
                          placeholder="Cari produk..."
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          className="block w-full pl-9 sm:pl-10 pr-3 py-2 sm:py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#1283e3] focus:border-[#1283e3] outline-none text-sm sm:text-base text-gray-900 placeholder-gray-500 bg-white"
                        />
                      </div>

                      {/* Category Filter */}
                      <div className="relative text-right min-w-0">
                        <select
                          value={selectedCategory}
                          onChange={(e) => setSelectedCategory(e.target.value)}
                          className="appearance-none bg-white border border-gray-300 rounded-lg px-3 sm:px-4 py-2 sm:py-3 pr-10 sm:pr-12 focus:ring-2 focus:ring-[#1283e3] focus:border-[#1283e3] outline-none text-sm sm:text-base text-gray-700"
                        >
                          {categoriesLoading ? (
                            <option value="">Memuat...</option>
                          ) : (
                            categories.map((category) => (
                              <option key={category} value={category}>
                                {category}
                              </option>
                            ))
                          )}
                        </select>
                        <div className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2">
                          <svg
                            className="h-4 w-4 sm:h-5 sm:w-5 text-gray-400"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={2}
                              d="M19 9l-7 7-7-7"
                            />
                          </svg>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Products Grid */}
                <div className="p-4 sm:p-6 relative min-w-0 w-full overflow-x-hidden sm:overflow-visible">
                  {/* Promo Boxes / Slider */}
                  {promosLoading ? (
                    <div className="mb-4 space-y-2">
                      <div className="flex items-center gap-3 p-3 rounded-lg border bg-white overflow-hidden">
                        <div className="w-14 h-14 flex-shrink-0 rounded-md bg-gray-200 animate-pulse" />
                        <div className="flex-1 min-w-0 space-y-2">
                          <div className="h-4 w-1/3 bg-gray-200 rounded animate-pulse" />
                          <div className="h-4 w-2/3 bg-gray-200 rounded animate-pulse" />
                        </div>
                      </div>
                    </div>
                  ) : promos.length > 0 ? (
                    <div
                      className="mb-4"
                      onClick={(e) => {
                        // Jangan reset promo saat klik di dalam area promo
                        e.stopPropagation();
                      }}
                    >
                      {promos.length === 1 ? (
                        <div className="space-y-2">
                          {promos.map((promo: any) => {
                            const start = promo.promo_start_date
                              ? new Date(promo.promo_start_date)
                              : null;
                            const end = promo.promo_end_date
                              ? new Date(promo.promo_end_date)
                              : null;
                            const dateText =
                              start || end
                                ? `${start
                                  ? start.toLocaleDateString("id-ID")
                                  : "-"
                                } - ${end ? end.toLocaleDateString("id-ID") : "-"
                                }`
                                : "";

                            return (
                              <div
                                key={promo.id}
                                onClick={() =>
                                  handleSelectPromo(String(promo.id))
                                }
                                className={`flex items-center gap-3 p-3 rounded-lg border bg-white overflow-hidden cursor-pointer transition-transform duration-200 ${selectedPromoId === String(promo.id)
                                  ? "scale-[1.02] border-blue-400 shadow-sm"
                                  : ""
                                  }`}
                              >
                                <div className="w-15 sm:w-17 h-15 sm:h-17 flex-shrink-0 rounded-md overflow-hidden bg-gray-100 relative">
                                  {!promoImgLoaded[String(promo.id)] && (
                                    <div className="absolute inset-0 bg-gray-200 animate-pulse" />
                                  )}
                                  <img
                                    src={
                                      promo.image ||
                                      "/images/placeholders/80x80.svg"
                                    }
                                    alt={promo.name}
                                    className={`w-full h-full object-cover transition-opacity duration-300 ${promoImgLoaded[String(promo.id)]
                                      ? "opacity-100"
                                      : "opacity-0"
                                      }`}
                                    onLoad={() =>
                                      setPromoImgLoaded(
                                        (p: Record<string, boolean>) => ({
                                          ...p,
                                          [String(promo.id)]: true,
                                        }),
                                      )
                                    }
                                    onError={(e) => {
                                      const target = e.target as HTMLImageElement;
                                      target.src =
                                        "/images/placeholders/80x80.svg";
                                    }}
                                  />
                                </div>
                                <div className="flex-1 min-w-0">
                                  <div className="text-xs sm:text-base font-semibold text-gray-900 truncate">
                                    Promo: {promo.name || "Promo"}
                                  </div>
                                  {promo.description && (
                                    <div className="mt-1 text-xs sm:text-sm text-gray-600 line-clamp-2">
                                      {promo.description}
                                    </div>
                                  )}
                                  {dateText && (
                                    <div className="mt-1 text-xs sm:text-sm text-gray-500">
                                      {dateText}
                                    </div>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      ) : promos.length > 1 ? (
                        <div
                          className="relative border rounded-lg bg-white overflow-hidden flex items-stretch"
                          onClick={(e) => {
                            // Jangan reset promo saat klik di dalam slider promo
                            e.stopPropagation();
                          }}
                        >
                          {(() => {
                            const current = promos[activePromoIndex];
                            if (!current) return null;
                            const start = current.promo_start_date
                              ? new Date(current.promo_start_date)
                              : null;
                            const end = current.promo_end_date
                              ? new Date(current.promo_end_date)
                              : null;
                            const dateText =
                              start || end
                                ? `${start
                                  ? start.toLocaleDateString("id-ID")
                                  : "-"
                                } - ${end ? end.toLocaleDateString("id-ID") : "-"
                                }`
                                : "";

                            const handlePrev = (e?: React.MouseEvent) => {
                              if (e) e.stopPropagation();
                              setPromoDescVisible(false);
                              setTimeout(() => {
                                setActivePromoIndex((prev) =>
                                  prev === 0 ? promos.length - 1 : prev - 1,
                                );
                                setTimeout(() => setPromoDescVisible(true), 100);
                              }, 300);
                            };

                            const handleNext = (e?: React.MouseEvent) => {
                              if (e) e.stopPropagation();
                              setPromoDescVisible(false);
                              setTimeout(() => {
                                setActivePromoIndex(
                                  (prev) => (prev + 1) % promos.length,
                                );
                                setTimeout(() => setPromoDescVisible(true), 100);
                              }, 300);
                            };

                            return (
                              <div
                                className="flex items-center justify-center w-full cursor-pointer"
                                onClick={() =>
                                  handleSelectPromo(String(current.id))
                                }
                              >
                                <div className="w-20 sm:w-24 h-20 sm:h-24 flex-shrink-0 relative bg-gray-100 ml-8 rounded">
                                  {!promoImgLoaded[String(current.id)] && (
                                    <div className="absolute inset-0 bg-gray-200 animate-pulse" />
                                  )}
                                  <img
                                    src={
                                      current.image ||
                                      "/images/placeholders/80x80.svg"
                                    }
                                    alt={current.name}
                                    className={`w-full h-full object-cover transition-opacity duration-300 rounded ${promoImgLoaded[String(current.id)]
                                      ? "opacity-100"
                                      : "opacity-0"
                                      }`}
                                    onLoad={() =>
                                      setPromoImgLoaded(
                                        (p: Record<string, boolean>) => ({
                                          ...p,
                                          [String(current.id)]: true,
                                        }),
                                      )
                                    }
                                    onError={(e) => {
                                      const target = e.target as HTMLImageElement;
                                      target.src =
                                        "/images/placeholders/80x80.svg";
                                    }}
                                  />
                                </div>
                                <div className="flex-1 min-w-0 p-3 sm:p-4 flex flex-col justify-center">
                                  <div className="text-xs sm:text-sm font-semibold text-gray-900 truncate">
                                    Promo: {current.name || "Promo"}
                                  </div>
                                  {current.description && (
                                    <div
                                      className={`mt-1 text-xs sm:text-sm text-gray-700 transition-opacity duration-300 ease-in-out ${promoDescVisible
                                        ? "opacity-100 translate-y-0"
                                        : "opacity-0 translate-y-1"
                                        }`}
                                    >
                                      {current.description}
                                    </div>
                                  )}
                                  {dateText && (
                                    <div className="mt-1 text-xs sm:text-sm text-gray-500">
                                      {dateText}
                                    </div>
                                  )}
                                  <div className="mt-1 text-[11px] text-gray-400">
                                    {activePromoIndex + 1} / {promos.length}
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  onClick={(e) => handlePrev(e)}
                                  className="absolute inset-y-0 left-0 w-8 flex items-center justify-center bg-gradient-to-r from-white/80 to-transparent text-blue-600 hover:text-blue-900 text-md sm:text-lg font-bold cursor-pointer"
                                >
                                  {"<"}
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => handleNext(e)}
                                  className="absolute inset-y-0 right-0 w-8 flex items-center justify-center bg-gradient-to-l from-white/80 to-transparent text-blue-600 hover:text-blue-900 text-md sm:text-lg font-bold cursor-pointer"
                                >
                                  {">"}
                                </button>
                              </div>
                            );
                          })()}
                        </div>
                      ) : null}
                    </div>
                  ) : null}

                  {productsLoading ? (
                    <div className="absolute inset-0 flex items-center justify-center bg-white/80 z-10">
                      <div className="flex flex-col items-center gap-3">
                        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#1283e3]"></div>
                        <p className="text-gray-600 font-medium">
                          Memuat produk...
                        </p>
                      </div>
                    </div>
                  ) : products.length === 0 ? (
                    <div className="flex items-center justify-center py-24">
                      <div className="text-center">
                        <div className="text-6xl mb-4">📦</div>
                        <p className="text-gray-600 font-semibold text-lg">
                          Tidak ada Data Produk
                        </p>
                      </div>
                    </div>
                  ) : filteredProducts.length === 0 ? (
                    <div className="flex items-center justify-center py-24">
                      <div className="text-center">
                        <div className="text-6xl mb-4">🔍</div>
                        <p className="text-gray-600 font-semibold text-lg">
                          {searchQuery
                            ? "Tidak ada Data yang Sesuai dengan Pencarian"
                            : `Tidak ada Data Produk yang sesuai dengan Kategori ${selectedCategory}`}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3 sm:gap-4">
                        {filteredProducts.map((product) => {
                          const variants = getPromoVariantsForProduct(
                            String(product.id),
                          );

                          return (
                            <div className="contents" key={product.id}>
                              {/* Normal card */}
                              <div
                                onClick={() => handleProductClick(product)}
                                className={`border rounded-lg p-3 sm:p-4 hover:shadow-md transition-all duration-500 cursor-pointer group bg-white border-gray-200`}
                              >
                                <div className="aspect-square bg-gray-100 rounded-lg mb-2 sm:mb-3 flex items-center justify-center overflow-hidden relative">
                                  {!gridImgLoaded[String(product.id)] && (
                                    <div className="absolute inset-0 bg-gray-200 animate-pulse" />
                                  )}
                                  <img
                                    src={product.image}
                                    alt={product.name}
                                    className={`w-full h-full object-cover group-hover:scale-105 transition-transform duration-300 ${gridImgLoaded[String(product.id)]
                                      ? "opacity-100"
                                      : "opacity-0"
                                      }`}
                                    onLoad={() =>
                                      setGridImgLoaded(
                                        (p: Record<string, boolean>) => ({
                                          ...p,
                                          [String(product.id)]: true,
                                        }),
                                      )
                                    }
                                    onError={(e) => {
                                      const target = e.target as HTMLImageElement;
                                      target.src =
                                        "/images/placeholders/150x150.svg";
                                    }}
                                  />
                                </div>
                                <h3 className="text-xs sm:text-sm font-semibold text-gray-700 mb-1 line-clamp-2">
                                  {product.name}
                                </h3>
                                <p className="text-xs sm:text-sm font-bold text-[#1283e3] line-clamp-2">
                                  Rp{formatRupiah(Number(product.price))}
                                </p>
                              </div>

                              {/* Promo variant cards */}
                              {variants.map((variant) => {
                                const rem = Number(variant.remaining ?? 0);
                                if (!Number.isFinite(rem) || rem <= 0)
                                  return null;

                                const normal = Number(product.price);
                                const promoPrice =
                                  variant.promo_price ??
                                  getEffectivePromoPrice(
                                    String(product.id),
                                    normal,
                                  );
                                const hasValidPromo =
                                  promoPrice != null && promoPrice < normal;
                                const discountAmount = hasValidPromo
                                  ? normal - (promoPrice as number)
                                  : null;

                                const isSelected =
                                  selectedPromoId &&
                                  String(selectedPromoId) ===
                                  String(variant.menu_promo_id);

                                return (
                                  <div
                                    key={`${product.id}-${variant.menu_promo_id}`}
                                    onClick={() =>
                                      handleProductClick(product, variant)
                                    }
                                    className={`border rounded-lg p-3 sm:p-4 hover:shadow-md transition-all duration-500 cursor-pointer group promo-animated-bg promo-pulse 
                                  ${isSelected
                                        ? "border-blue-400 ring-2 ring-blue-300 scale-[1.03]"
                                        : "border-blue-300 ring-1 ring-blue-200"
                                      }`}
                                  >
                                    <div className="aspect-square bg-gray-100 rounded-lg mb-2 sm:mb-3 flex items-center justify-center overflow-hidden relative">
                                      {!gridImgLoaded[String(product.id)] && (
                                        <div className="absolute inset-0 bg-gray-200 animate-pulse" />
                                      )}
                                      <img
                                        src={product.image}
                                        alt={product.name}
                                        className={`w-full h-full object-cover group-hover:scale-105 transition-transform duration-300 ${gridImgLoaded[String(product.id)]
                                          ? "opacity-100"
                                          : "opacity-0"
                                          }`}
                                        onLoad={() =>
                                          setGridImgLoaded(
                                            (p: Record<string, boolean>) => ({
                                              ...p,
                                              [String(product.id)]: true,
                                            }),
                                          )
                                        }
                                        onError={(e) => {
                                          const target =
                                            e.target as HTMLImageElement;
                                          target.src =
                                            "/images/placeholders/150x150.svg";
                                        }}
                                      />
                                    </div>
                                    <h3 className="text-xs sm:text-sm font-semibold text-gray-700 mb-1 line-clamp-2">
                                      {product.name}
                                    </h3>
                                    {hasValidPromo && discountAmount !== null ? (
                                      <p className="text-xs sm:text-sm font-bold text-yellow-600">
                                        Rp{formatRupiah(discountAmount)}
                                      </p>
                                    ) : (
                                      <p className="text-xs sm:text-sm font-bold text-[#1283e3] line-clamp-2">
                                        Rp{formatRupiah(normal)}
                                      </p>
                                    )}
                                    <div className="relative z-10 px-1.5 py-0.5 rounded bg-black/60 text-[11px] sm:text-xs text-white flex items-center justify-between gap-1 mt-3">
                                      <span className="whitespace-nowrap">
                                        {sidebarOpen
                                          ? `Kouta: ${rem}`
                                          : `Promo: ${rem} Produk!`}
                                      </span>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          );
                        })}
                      </div>
                    </>
                  )}
                </div>
              </div>
            )}
          </>
        </div>

        {/* Footer Cart Bar */}
        <div
          className={`fixed bottom-0 right-0 bg-green-600 text-white shadow-lg z-40 transition-all duration-300 ${sidebarOpen ? "left-0 sm:left-60 lg:left-72" : "left-0 sm:left-16"
            }`}
        >
          <div
            className={`flex flex-row items-center ${sidebarOpen
              ? "sm:justify-between justify-center"
              : "justify-between"
              } px-2 sm:px-4 py-2 sm:py-2.5`}
          >
            {/* Icon, Total, Item */}
            <div
              className={`${sidebarOpen ? "sm:flex hidden" : "flex"
                } items-center space-x-2`}
            >
              <div className="relative">
                <svg
                  className="w-7 h-7 sm:w-9 sm:h-9"
                  fill="currentColor"
                  viewBox="0 0 20 20"
                >
                  <path d="M3 1a1 1 0 000 2h1.22l.305 1.222a.997.997 0 00.01.042l1.358 5.43-.893.892C3.74 11.846 4.632 14 6.414 14H15a1 1 0 000-2H6.414l1-1H14a1 1 0 00.894-.553l3-6A1 1 0 0017 3H6.28l-.31-1.243A1 1 0 005 1H3zM16 16.5a1.5 1.5 0 11-3 0 1.5 1.5 0 013 0zM6.5 18a1.5 1.5 0 100-3 1.5 1.5 0 000 3z" />
                </svg>
              </div>
              <div>
                <div className="text-sm sm:text-base font-medium">
                  {(() => {
                    const { subtotalAll, totalAll, hasDiscount } =
                      getCartTotalsWithDiscount();

                    if (hasDiscount) {
                      return (
                        <p className="flex flex-row items-start gap-2">
                          <span
                            className={`hidden sm:block text-gray-400 line-through`}
                          >
                            Rp.{subtotalAll.toLocaleString("id-ID")}
                          </span>
                          <span>Rp.{totalAll.toLocaleString("id-ID")}</span>
                          <span
                            className={`${sidebarOpen ? "hidden" : "sm:hidden block"
                              }`}
                          >
                            (Promo)
                          </span>
                        </p>
                      );
                    }

                    return <>Rp.{subtotalAll.toLocaleString("id-ID")}</>;
                  })()}
                </div>
                <p className="text-sm text-green-100">{totalCartQuantity} item</p>
              </div>
            </div>

            <div
              className={`relative ${sidebarOpen ? "sm:block hidden" : "block"}`}
            >
              {totalCartQuantity > 0 && (
                <span className="absolute -top-1.5 -right-1.5 bg-red-500 text-white text-[10px] sm:text-xs rounded-full h-4 w-4 sm:h-5 sm:w-5 flex items-center justify-center font-bold">
                  {totalCartQuantity}
                </span>
              )}
              <button
                onClick={openCartPage}
                className="bg-white text-green-600 px-3 py-1.5 rounded-lg font-medium hover:bg-green-50 transition-colors text-sm sm:text-base cursor-pointer"
              >
                <span className="sm:hidden block">Keranjang</span>
                <span className="hidden sm:block">Lihat Keranjang</span>
              </button>
            </div>

            <div
              className={`relative items-center justify-center ${sidebarOpen ? "flex sm:hidden" : "hidden"
                }`}
            >
              {totalCartQuantity > 0 && (
                <span className="absolute -top-0.5 left-[28px] bg-red-500 text-white text-[10px] sm:text-xs rounded-full h-4 w-4 sm:h-5 sm:w-5 flex items-center justify-center font-bold">
                  {totalCartQuantity}
                </span>
              )}
              <button
                onClick={openCartPage}
                className="bg-white text-green-600 px-2 py-1.5 rounded-full font-medium hover:bg-green-50 transition-colors text-sm sm:text-base cursor-pointer"
              >
                <svg className="w-7 h-7" fill="currentColor" viewBox="0 0 20 20">
                  <path d="M3 1a1 1 0 000 2h1.22l.305 1.222a.997.997 0 00.01.042l1.358 5.43-.893.892C3.74 11.846 4.632 14 6.414 14H15a1 1 0 000-2H6.414l1-1H14a1 1 0 00.894-.553l3-6A1 1 0 0017 3H6.28l-.31-1.243A1 1 0 005 1H3zM16 16.5a1.5 1.5 0 11-3 0 1.5 1.5 0 013 0zM6.5 18a1.5 1.5 0 100-3 1.5 1.5 0 000 3z" />
                </svg>
              </button>
            </div>
          </div>
        </div>

        {/* Add bottom padding to account for fixed cart bar */}
        <div className="h-16 sm:h-20"></div>

        {/* PAYMENT FLOW */}

        {/* 1. Product Modal */}
        {showProductModal && selectedProduct && (
          <div
            className={`fixed inset-0 bg-black/50 flex items-center justify-center z-[400] p-4`}
            onClick={() => {
              setProductQuantity(1);
              closeProductModal();
            }}
            style={{
              zIndex: 9999,
              scrollbarWidth: "thin",
              scrollbarColor: "#c1c1c1 #f1f1f1",
            }}
          >
            <div
              className="bg-white rounded-lg max-w-md w-full max-h-[95vh] sm:max-h-[90vh] flex flex-col"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-4 py-3 sm:px-5 sm:py-4 border-b border-gray-200 shrink-0">
                <div className="flex items-center justify-between">
                  <div className="flex flex-col gap-0.5 min-w-0">
                    <h3 className="text-lg font-semibold text-gray-900">
                      {selectedProduct.name}
                      {selectedPromoVariant && " (Promo)"}
                    </h3>
                    {selectedPromoVariant?.promo_name && (
                      <p className="text-xs sm:text-sm text-gray-600 line-clamp-1">
                        {selectedPromoVariant.promo_name}
                      </p>
                    )}
                  </div>

                  <button
                    onClick={closeProductModal}
                    className="text-gray-400 hover:text-red-600 cursor-pointer"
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
              </div>

              <div
                className="flex-1 overflow-y-auto px-4 py-4 sm:px-5 sm:py-5"
                style={{
                  scrollbarWidth: "thin",
                  scrollbarColor: "#c1c1c1 #f1f1f1",
                }}
              >
                <div className="flex flex-row items-center sm:items-start gap-4 sm:gap-6">
                  <div className="aspect-square bg-gray-100 rounded-lg flex-shrink-0 flex items-center justify-center w-24 h-24 sm:w-32 sm:h-32">
                    <img
                      src={
                        selectedProduct.image ||
                        "/images/placeholders/150x150.svg"
                      }
                      alt={selectedProduct.name}
                      className="w-full h-full object-cover rounded-lg"
                      onError={(e) => {
                        const target = e.target as HTMLImageElement;
                        target.src = "/images/placeholders/150x150.svg";
                      }}
                    />
                  </div>

                  <div className="space-y-4 flex flex-1 flex-col justify-center min-w-0">
                    {/* Dine In Quantity */}
                    <div className="flex flex-col justify-start gap-1">
                      <label className="block text-sm sm:text-[15px] font-semibold text-gray-700">
                        Jumlah Produk Dine In:
                      </label>
                      <div className="flex items-center space-x-2 text-gray-600 font-semibold">
                        {(() => {
                          const variant = selectedPromoVariant;
                          const globalRemaining = getGlobalPromoRemaining(
                            String(selectedProduct?.id || ""),
                            variant,
                          );
                          const maxQty = globalRemaining;
                          const clampToMax = (val: number) => {
                            if (
                              maxQty !== undefined &&
                              Number.isFinite(maxQty) &&
                              maxQty > 0
                            ) {
                              const otherOrderTypeQty =
                                parseInt(takeAwayQuantity) || 0;
                              const availableForThisOrderType = Math.max(
                                0,
                                maxQty - otherOrderTypeQty,
                              );
                              return Math.min(val, availableForThisOrderType);
                            }
                            return val;
                          };
                          const isAtMax =
                            maxQty !== undefined &&
                            Number.isFinite(maxQty) &&
                            maxQty > 0 &&
                            (parseInt(dineInQuantity) || 0) +
                            (parseInt(takeAwayQuantity) || 0) >=
                            maxQty;

                          const displayValue = dineInQuantity || "";
                          const charLen = displayValue.length || 1;

                          return (
                            <>
                              <button
                                onClick={() =>
                                  setDineInQuantity((prev) => {
                                    const currentVal = parseInt(prev) || 0;
                                    return currentVal > 1
                                      ? String(currentVal - 1)
                                      : "";
                                  })
                                }
                                onMouseDown={() =>
                                  startHold(() =>
                                    setDineInQuantity((prev) => {
                                      const currentVal = parseInt(prev) || 0;
                                      return currentVal > 1
                                        ? String(currentVal - 1)
                                        : "";
                                    }),
                                  )
                                }
                                onMouseUp={stopHold}
                                onMouseLeave={stopHold}
                                onTouchStart={() =>
                                  startHold(() =>
                                    setDineInQuantity((prev) => {
                                      const currentVal = parseInt(prev) || 0;
                                      return currentVal > 1
                                        ? String(currentVal - 1)
                                        : "";
                                    }),
                                  )
                                }
                                onTouchEnd={stopHold}
                                className="w-8 h-8 rounded-full bg-gray-200 flex items-center justify-center hover:bg-gray-300 cursor-pointer"
                              >
                                -
                              </button>
                              <input
                                type="text"
                                inputMode="numeric"
                                value={displayValue}
                                onChange={(e) => {
                                  const raw = e.target.value || "";
                                  const digits = raw.replace(/\D+/g, "");
                                  if (!digits) {
                                    setDineInQuantity("");
                                    return;
                                  }
                                  const val = parseInt(digits, 10);
                                  if (!Number.isFinite(val) || val < 0) {
                                    setDineInQuantity("");
                                    return;
                                  }
                                  setDineInQuantity(String(clampToMax(val)));
                                }}
                                className="text-center border border-gray-300 rounded px-1 text-lg text-gray-800"
                                style={{
                                  minWidth: "3ch",
                                  width: `${charLen + 2}ch`,
                                }}
                              />
                              <button
                                disabled={isAtMax}
                                onClick={() => {
                                  if (isAtMax) return;
                                  setDineInQuantity((prev) => {
                                    const currentVal = parseInt(prev) || 0;
                                    return String(clampToMax(currentVal + 1));
                                  });
                                }}
                                onMouseDown={() => {
                                  if (isAtMax) return;
                                  startHold(() =>
                                    setDineInQuantity((prev) => {
                                      const currentVal = parseInt(prev) || 0;
                                      return String(clampToMax(currentVal + 1));
                                    }),
                                  );
                                }}
                                onMouseUp={stopHold}
                                onMouseLeave={stopHold}
                                onTouchStart={() => {
                                  if (isAtMax) return;
                                  startHold(() =>
                                    setDineInQuantity((prev) => {
                                      const currentVal = parseInt(prev) || 0;
                                      return String(clampToMax(currentVal + 1));
                                    }),
                                  );
                                }}
                                onTouchEnd={stopHold}
                                className={`w-8 h-8 rounded-full flex items-center justify-center ${isAtMax
                                  ? "bg-gray-200 text-gray-400 cursor-not-allowed"
                                  : "bg-gray-200 hover:bg-gray-300 cursor-pointer"
                                  }`}
                              >
                                +
                              </button>
                            </>
                          );
                        })()}
                      </div>
                    </div>

                    {/* Take Away Quantity */}
                    <div className="flex flex-col justify-start gap-1">
                      <label className="block text-sm sm:text-[15px] font-semibold text-gray-700">
                        Jumlah Produk Take Away:
                      </label>
                      <div className="flex items-center space-x-2 text-gray-600 font-semibold">
                        {(() => {
                          const variant = selectedPromoVariant;
                          const globalRemaining = getGlobalPromoRemaining(
                            String(selectedProduct?.id || ""),
                            variant,
                          );
                          const maxQty = globalRemaining;
                          const clampToMax = (val: number) => {
                            if (
                              maxQty !== undefined &&
                              Number.isFinite(maxQty) &&
                              maxQty > 0
                            ) {
                              const otherOrderTypeQty =
                                parseInt(dineInQuantity) || 0;
                              const availableForThisOrderType = Math.max(
                                0,
                                maxQty - otherOrderTypeQty,
                              );
                              return Math.min(val, availableForThisOrderType);
                            }
                            return val;
                          };
                          const isAtMax =
                            maxQty !== undefined &&
                            Number.isFinite(maxQty) &&
                            maxQty > 0 &&
                            (parseInt(dineInQuantity) || 0) +
                            (parseInt(takeAwayQuantity) || 0) >=
                            maxQty;

                          const displayValue = takeAwayQuantity || "";
                          const charLen = displayValue.length || 1;

                          return (
                            <>
                              <button
                                onClick={() =>
                                  setTakeAwayQuantity((prev) => {
                                    const currentVal = parseInt(prev) || 0;
                                    return currentVal > 1
                                      ? String(currentVal - 1)
                                      : "";
                                  })
                                }
                                onMouseDown={() =>
                                  startHold(() =>
                                    setTakeAwayQuantity((prev) => {
                                      const currentVal = parseInt(prev) || 0;
                                      return currentVal > 1
                                        ? String(currentVal - 1)
                                        : "";
                                    }),
                                  )
                                }
                                onMouseUp={stopHold}
                                onMouseLeave={stopHold}
                                onTouchStart={() =>
                                  startHold(() =>
                                    setTakeAwayQuantity((prev) => {
                                      const currentVal = parseInt(prev) || 0;
                                      return currentVal > 1
                                        ? String(currentVal - 1)
                                        : "";
                                    }),
                                  )
                                }
                                onTouchEnd={stopHold}
                                className="w-8 h-8 rounded-full bg-gray-200 flex items-center justify-center hover:bg-gray-300 cursor-pointer"
                              >
                                -
                              </button>
                              <input
                                type="text"
                                inputMode="numeric"
                                value={displayValue}
                                onChange={(e) => {
                                  const raw = e.target.value || "";
                                  const digits = raw.replace(/\D+/g, "");
                                  if (!digits) {
                                    setTakeAwayQuantity("");
                                    return;
                                  }
                                  const val = parseInt(digits, 10);
                                  if (!Number.isFinite(val) || val < 0) {
                                    setTakeAwayQuantity("");
                                    return;
                                  }
                                  setTakeAwayQuantity(String(clampToMax(val)));
                                }}
                                className="text-center border border-gray-300 rounded px-1 text-lg text-gray-800"
                                style={{
                                  minWidth: "3ch",
                                  width: `${charLen + 2}ch`,
                                }}
                              />
                              <button
                                disabled={isAtMax}
                                onClick={() => {
                                  if (isAtMax) return;
                                  setTakeAwayQuantity((prev) => {
                                    const currentVal = parseInt(prev) || 0;
                                    return String(clampToMax(currentVal + 1));
                                  });
                                }}
                                onMouseDown={() => {
                                  if (isAtMax) return;
                                  startHold(() =>
                                    setTakeAwayQuantity((prev) => {
                                      const currentVal = parseInt(prev) || 0;
                                      return String(clampToMax(currentVal + 1));
                                    }),
                                  );
                                }}
                                onMouseUp={stopHold}
                                onMouseLeave={stopHold}
                                onTouchStart={() => {
                                  if (isAtMax) return;
                                  startHold(() =>
                                    setTakeAwayQuantity((prev) => {
                                      const currentVal = parseInt(prev) || 0;
                                      return String(clampToMax(currentVal + 1));
                                    }),
                                  );
                                }}
                                onTouchEnd={stopHold}
                                className={`w-8 h-8 rounded-full flex items-center justify-center ${isAtMax
                                  ? "bg-gray-200 text-gray-400 cursor-not-allowed"
                                  : "bg-gray-200 hover:bg-gray-300 cursor-pointer"
                                  }`}
                              >
                                +
                              </button>
                            </>
                          );
                        })()}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Note table menu_promo_item (Opttional) */}
                {/* {(() => {
                  const variant = selectedPromoVariant;
                  const noteFromVariant = variant?.note;
                  const baseNote =
                    promoByProduct[String(selectedProduct.id)]?.note;
                  const note = noteFromVariant ?? baseNote;
                  return note ? (
                    <div className="mt-3 text-xs sm:text-sm text-blue-800 bg-blue-50 border border-blue-200 rounded px-3 py-2">
                      {note}
                    </div>
                  ) : null;
                })()} */}
              </div>

              <div className="p-4 sm:p-5 border-t border-gray-200 bg-white rounded-b-lg shrink-0 shadow-[0_-4px_6px_-1px_rgba(0,0,0,0.05)]">
                <div className="space-y-1 mb-3">
                  {(() => {
                    const basePromo = promoByProduct[String(selectedProduct.id)];
                    const variant = selectedPromoVariant;
                    const normalPrice = Number(selectedProduct?.price ?? 0);

                    const promoPrice =
                      variant?.promo_price != null
                        ? Number(variant.promo_price)
                        : basePromo?.promo_price
                          ? Number(basePromo.promo_price)
                          : null;

                    const remFromVariant =
                      variant?.remaining != null
                        ? Number(variant.remaining)
                        : undefined;
                    const rem =
                      remFromVariant !== undefined &&
                        Number.isFinite(remFromVariant)
                        ? remFromVariant
                        : getRemainingPromoQty(String(selectedProduct.id));

                    const qty =
                      (parseInt(dineInQuantity) || 0) +
                      (parseInt(takeAwayQuantity) || 0);
                    const totalNormal = normalPrice * qty;

                    if (promoPrice && rem > 0 && variant) {
                      const promoQty = Math.min(rem, qty);
                      const normalQty = Math.max(0, qty - promoQty);
                      const totalPromo = promoPrice * promoQty;
                      const totalAfterNormal = totalNormal - totalPromo;

                      return (
                        <>
                          {(parseInt(dineInQuantity) || 0) +
                            (parseInt(takeAwayQuantity) || 0) >=
                            rem && (
                              <p className="text-xs text-gray-500">
                                Batas Maksimal Pemesanan hanya sampai {rem} Produk!
                              </p>
                            )}
                          {showPromoBreakdown && totalPromo > 0 && (
                            <>
                              <div className="flex justify-between text-sm sm:text-base text-red-600">
                                <span className="font-semibold">Diskon:</span>
                                <span className="font-medium">
                                  -Rp {Number(totalPromo).toLocaleString("id-ID")}
                                </span>
                              </div>
                              <div className="flex justify-between text-sm sm:text-base text-gray-700">
                                <span className="font-semibold">
                                  Harga Normal:
                                </span>
                                <span className="font-medium">
                                  Rp {Number(totalNormal).toLocaleString("id-ID")}
                                </span>
                              </div>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={() => setShowPromoBreakdown((prev) => !prev)}
                            className="w-full mt-1 flex justify-between items-end text-left"
                          >
                            <span className="text-base sm:text-lg font-bold text-gray-900">
                              Total
                            </span>
                            <div className="text-right">
                              {showPromoBreakdown && (
                                <>
                                  <hr className="border border-gray-400 mb-1" />
                                  <div className="text-sm sm:text-base text-gray-400 line-through">
                                    Rp{" "}
                                    {Number(totalNormal).toLocaleString("id-ID")}
                                  </div>
                                </>
                              )}
                              <div className="text-lg font-bold text-[#1283e3]">
                                Rp{" "}
                                {Number(totalAfterNormal).toLocaleString("id-ID")}
                              </div>
                            </div>
                          </button>
                        </>
                      );
                    }

                    return (
                      <div className="flex justify-between text-lg font-bold">
                        <span className="text-gray-900">Total</span>
                        <span className="text-[#1283e3]">
                          Rp {Number(totalNormal).toLocaleString("id-ID")}
                        </span>
                      </div>
                    );
                  })()}
                </div>

                <button
                  disabled={
                    isAddingToCart ||
                    ((parseInt(dineInQuantity) || 0) <= 0 &&
                      (parseInt(takeAwayQuantity) || 0) <= 0)
                  }
                  onClick={async () => {
                    // Early return jika disabled conditions terpenuhi
                    if (
                      isAddingToCart ||
                      ((parseInt(dineInQuantity) || 0) <= 0 &&
                        (parseInt(takeAwayQuantity) || 0) <= 0)
                    ) {
                      return;
                    }

                    const ok = await ensureAttendanceForTransaction();
                    if (!ok) return;

                    try {
                      setIsAddingToCart(true);
                      if (!selectedProduct) {
                        return;
                      }

                      const dineInQty = parseInt(dineInQuantity) || 0;
                      const takeAwayQty = parseInt(takeAwayQuantity) || 0;
                      const totalQuantity = dineInQty + takeAwayQty;

                      // Simpan nilai quantity asli untuk revert jika block
                      // Logic smart: cek apakah user sudah mengubah nilai dari default
                      const getOriginalQuantity = () => {
                        const initialDineIn = initialQuantityRef.current.dineIn;
                        const initialTakeAway =
                          initialQuantityRef.current.takeAway;

                        if (modalOverrideExistingQty) {
                          // Edit mode: gunakan nilai dari cart (initialDineIn/initialTakeAway)
                          return {
                            originalDineIn: initialDineIn,
                            originalTakeAway: initialTakeAway,
                          };
                        } else {
                          // New item: original quantity adalah empty string (belum ada input)
                          const defaultDineIn = "";
                          const defaultTakeAway = "";

                          return {
                            originalDineIn: defaultDineIn, // Selalu empty string untuk new item
                            originalTakeAway: defaultTakeAway, // Selalu empty string untuk new item
                          };
                        }
                      };

                      const { originalDineIn, originalTakeAway } =
                        getOriginalQuantity();

                      // console.log('DEBUG: Stock check logic:', {
                      //   dineInQuantity,
                      //   takeAwayQuantity,
                      //   dineInQty,
                      //   takeAwayQty,
                      //   originalDineIn,
                      //   originalTakeAway,
                      //   modalOverrideExistingQty,
                      //   totalQuantity
                      // });

                      if (totalQuantity <= 0) {
                        return;
                      }

                      // Cek apakah ada perubahan quantity
                      // Jika tidak ada perubahan, tidak perlu lakukan stock check
                      const hasQuantityChanged =
                        dineInQuantity !== originalDineIn ||
                        takeAwayQuantity !== originalTakeAway;

                      // Special case: untuk new item, jika dari kosong ke ada nilai, tetap lakukan stock check
                      const isNewItemWithQuantity =
                        !modalOverrideExistingQty && // New item mode
                        ((originalDineIn === "" && dineInQty > 0) ||
                          (originalTakeAway === "" && takeAwayQty > 0));

                      // Jika tidak ada perubahan quantity DAN bukan new item dengan quantity, langsung tambah ke cart tanpa stock check
                      if (!hasQuantityChanged && !isNewItemWithQuantity) {
                        saveProductToCart();
                        return;
                      }

                      saveProductToCart();
                    } finally {
                      setIsAddingToCart(false);
                    }
                  }}
                  className={`w-full text-[15px] py-3 px-4 rounded-lg font-semibold transition-colors ${isAddingToCart ||
                    ((parseInt(dineInQuantity) || 0) <= 0 &&
                      (parseInt(takeAwayQuantity) || 0) <= 0)
                    ? "bg-gray-300 text-gray-500 cursor-not-allowed"
                    : "bg-[#1283e3] text-white hover:bg-[#0f6bb8] cursor-pointer"
                    }`}
                >
                  {isAddingToCart
                    ? (() => {
                      const dots = ".".repeat(addToCartDots || 1);
                      return `Memasukan ke keranjang${dots}`;
                    })()
                    : "Tambah ke Keranjang"}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Packaging Used Modal */}
        <PackagingUsedModal
          isVisible={showPackagingModal}
          onClose={handlePackagingCancel}
          onConfirm={handlePackagingConfirm}
          productName={selectedProduct?.name || ""}
          isPromo={!!selectedPromoVariant}
          productId={selectedProduct?.id || ""}
          takeAwayQty={pendingProductData?.takeAwayQty || 0}
        />

        {/* 2 Cart Page */}
        {showCartPage &&
          !showAttendanceGateModal &&
          !showCancelModal &&
          !showPrePaymentForm &&
          !showPaymentModal &&
          !showCashPayment && (
            <div
              className={`fixed inset-0 bg-black/50 flex items-center justify-center z-[400] p-4 transition-opacity duration-200`}
              onClick={() => {
                // Jika cart kosong dan preserveCartData false, langsung tutup
                if (cartItems.length === 0 && !preserveCartData) {
                  setShowCartPage(false);
                  setShowPrePaymentForm(false);
                  setShowPaymentModal(false);
                  setShowCashPayment(false);
                  setPreserveCartData(false); // Reset flag
                }
              }}
            >
              <div className="bg-white rounded-lg shadow-xl w-full max-w-4xl max-h-[90vh] overflow-y-auto">
                <div className="p-6">
                  <div className="border-b border-gray-200 pb-4 mb-6">
                    <div className="flex items-center justify-between">
                      <h3 className="text-lg sm:text-xl font-semibold text-gray-900">
                        Keranjang Belanja
                      </h3>
                      <button
                        onClick={() => {
                          // Jika cart kosong dan preserveCartData true, tampilkan peringatan
                          if (cartItems.length === 0 && preserveCartData) {
                            const ok = window.confirm(
                              "Perhatian! Anda memiliki Data yang Tersimpan (Catatan, Informasi Pelanggan, atau Pembayaran). Apakah Anda Yakin ingin Menutup dan Menghapus Semua Data?",
                            );
                            if (ok) {
                              setShowCartPage(false);
                              setShowPrePaymentForm(false);
                              setShowPaymentModal(false);
                              setShowCashPayment(false);
                              setPreserveCartData(false); // Reset flag
                              resetPaymentProcess(); // Reset semua data
                            }
                            return;
                          }

                          // Jika cart kosong dan tidak ada preserve data, langsung tutup
                          if (cartItems.length === 0) {
                            setShowCartPage(false);
                            setShowPrePaymentForm(false);
                            setShowPaymentModal(false);
                            setShowCashPayment(false);
                            setPreserveCartData(false); // Reset flag
                            return;
                          }

                          // Jika cart ada isinya, tampilkan konfirmasi
                          const ok = window.confirm(
                            "Apakah Anda yakin ingin menutup keranjang? Proses pembayaran akan direset dan draft akan dihapus.",
                          );
                          if (ok) {
                            resetPaymentProcess();
                          }
                        }}
                        className="text-gray-400 hover:text-red-600"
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
                  </div>

                  {/* Data Keranjang */}
                  {cartItems.length > 0 ? (
                    <div className="space-y-6">
                      {(() => {
                        // Group cart items by order_type and item_type
                        const groupedItems = {
                          DINE_IN: {
                            NORMAL: cartItems.filter(
                              (item) =>
                                (item as any).order_type === "DINE_IN" &&
                                ((item as any).item_type === "NORMAL" ||
                                  !(item as any).item_type),
                            ),
                            PROMO: cartItems.filter(
                              (item) =>
                                (item as any).order_type === "DINE_IN" &&
                                (item as any).item_type === "PROMO",
                            ),
                          },
                          TAKE_AWAY: {
                            NORMAL: cartItems.filter(
                              (item) =>
                                (item as any).order_type === "TAKE_AWAY" &&
                                ((item as any).item_type === "NORMAL" ||
                                  !(item as any).item_type),
                            ),
                            PROMO: cartItems.filter(
                              (item) =>
                                (item as any).order_type === "TAKE_AWAY" &&
                                (item as any).item_type === "PROMO",
                            ),
                          },
                        };

                        const hasDineInItems =
                          groupedItems.DINE_IN.NORMAL.length > 0 ||
                          groupedItems.DINE_IN.PROMO.length > 0;
                        const hasTakeAwayItems =
                          groupedItems.TAKE_AWAY.NORMAL.length > 0 ||
                          groupedItems.TAKE_AWAY.PROMO.length > 0;

                        return (
                          <>
                            {/* DINE_IN Section */}
                            {hasDineInItems && (
                              <div className="bg-gray-50 border border-gray-100 p-4 rounded-lg">
                                <h4 className="text-lg font-semibold text-gray-900 mb-4">
                                  Pesanan Jumlah Produk Dine In:
                                </h4>

                                {/* Normal Items */}
                                {groupedItems.DINE_IN.NORMAL.length > 0 && (
                                  <div className="mb-6">
                                    <h5 className="text-md font-medium text-gray-700 mb-3">
                                      Normal:
                                    </h5>
                                    <div className="space-y-3">
                                      {groupedItems.DINE_IN.NORMAL.map(
                                        (item, index) => (
                                          <CartItem
                                            key={`dinein-normal-${index}`}
                                            item={item}
                                            index={index}
                                            products={products}
                                            getEffectivePromoPrice={
                                              getEffectivePromoPrice
                                            }
                                            getPromoVariantsForProduct={
                                              getPromoVariantsForProduct
                                            }
                                            updateQuantity={updateQuantity}
                                            removeFromCart={removeFromCart}
                                            formatRupiah={formatRupiah}
                                            cartItems={cartItems}
                                            setCartItems={setCartItems}
                                            runStockCheckForMenu={
                                              runStockCheckForMenu
                                            }
                                            cartQtyUpdateInFlightPerMenuRef={
                                              cartQtyUpdateInFlightPerMenuRef
                                            }
                                            lastValidQtyPerMenuRef={
                                              lastValidQtyPerMenuRef
                                            }
                                            pendingCartInputQtyRef={
                                              pendingCartInputQtyRef
                                            }
                                            pendingCartInputRawRef={
                                              pendingCartInputRawRef
                                            }
                                            setCartInputRevision={
                                              setCartInputRevision
                                            }
                                            setPreserveCartData={
                                              setPreserveCartData
                                            }
                                            checkAndSetPreserveCartData={
                                              checkAndSetPreserveCartData
                                            }
                                          />
                                        ),
                                      )}
                                    </div>
                                  </div>
                                )}

                                {/* Promo Items */}
                                {groupedItems.DINE_IN.PROMO.length > 0 && (
                                  <div className="mb-6">
                                    <h5 className="text-md font-medium text-gray-700 mb-3">
                                      Promo:
                                    </h5>
                                    <div className="space-y-3">
                                      {groupedItems.DINE_IN.PROMO.map(
                                        (item, index) => (
                                          <CartItem
                                            key={`dinein-promo-${index}`}
                                            item={item}
                                            index={index}
                                            products={products}
                                            getEffectivePromoPrice={
                                              getEffectivePromoPrice
                                            }
                                            getPromoVariantsForProduct={
                                              getPromoVariantsForProduct
                                            }
                                            updateQuantity={updateQuantity}
                                            removeFromCart={removeFromCart}
                                            formatRupiah={formatRupiah}
                                            cartItems={cartItems}
                                            setCartItems={setCartItems}
                                            runStockCheckForMenu={
                                              runStockCheckForMenu
                                            }
                                            cartQtyUpdateInFlightPerMenuRef={
                                              cartQtyUpdateInFlightPerMenuRef
                                            }
                                            lastValidQtyPerMenuRef={
                                              lastValidQtyPerMenuRef
                                            }
                                            pendingCartInputQtyRef={
                                              pendingCartInputQtyRef
                                            }
                                            pendingCartInputRawRef={
                                              pendingCartInputRawRef
                                            }
                                            setCartInputRevision={
                                              setCartInputRevision
                                            }
                                            setPreserveCartData={
                                              setPreserveCartData
                                            }
                                            checkAndSetPreserveCartData={
                                              checkAndSetPreserveCartData
                                            }
                                          />
                                        ),
                                      )}
                                    </div>
                                  </div>
                                )}
                              </div>
                            )}

                            {/* TAKE_AWAY Section */}
                            {hasTakeAwayItems && (
                              <div className="bg-gray-50 border border-gray-100 p-4 rounded-lg">
                                <h4 className="text-lg font-semibold text-gray-900 mb-4">
                                  Pesanan Jumlah Produk Take Away:
                                </h4>

                                {/* Normal Items */}
                                {groupedItems.TAKE_AWAY.NORMAL.length > 0 && (
                                  <div className="mb-6">
                                    <h5 className="text-md font-medium text-gray-700 mb-3">
                                      Normal:
                                    </h5>
                                    <div className="space-y-3">
                                      {groupedItems.TAKE_AWAY.NORMAL.map(
                                        (item, index) => (
                                          <CartItem
                                            key={`takeaway-normal-${index}`}
                                            item={item}
                                            index={index}
                                            products={products}
                                            getEffectivePromoPrice={
                                              getEffectivePromoPrice
                                            }
                                            getPromoVariantsForProduct={
                                              getPromoVariantsForProduct
                                            }
                                            updateQuantity={updateQuantity}
                                            removeFromCart={removeFromCart}
                                            formatRupiah={formatRupiah}
                                            cartItems={cartItems}
                                            setCartItems={setCartItems}
                                            runStockCheckForMenu={
                                              runStockCheckForMenu
                                            }
                                            cartQtyUpdateInFlightPerMenuRef={
                                              cartQtyUpdateInFlightPerMenuRef
                                            }
                                            lastValidQtyPerMenuRef={
                                              lastValidQtyPerMenuRef
                                            }
                                            pendingCartInputQtyRef={
                                              pendingCartInputQtyRef
                                            }
                                            pendingCartInputRawRef={
                                              pendingCartInputRawRef
                                            }
                                            setCartInputRevision={
                                              setCartInputRevision
                                            }
                                            setPreserveCartData={
                                              setPreserveCartData
                                            }
                                            checkAndSetPreserveCartData={
                                              checkAndSetPreserveCartData
                                            }
                                          />
                                        ),
                                      )}
                                    </div>
                                  </div>
                                )}

                                {/* Promo Items */}
                                {groupedItems.TAKE_AWAY.PROMO.length > 0 && (
                                  <div className="mb-6">
                                    <h5 className="text-md font-medium text-gray-700 mb-3">
                                      Promo:
                                    </h5>
                                    <div className="space-y-3">
                                      {groupedItems.TAKE_AWAY.PROMO.map(
                                        (item, index) => (
                                          <CartItem
                                            key={`takeaway-promo-${index}`}
                                            item={item}
                                            index={index}
                                            products={products}
                                            getEffectivePromoPrice={
                                              getEffectivePromoPrice
                                            }
                                            getPromoVariantsForProduct={
                                              getPromoVariantsForProduct
                                            }
                                            updateQuantity={updateQuantity}
                                            removeFromCart={removeFromCart}
                                            formatRupiah={formatRupiah}
                                            cartItems={cartItems}
                                            setCartItems={setCartItems}
                                            runStockCheckForMenu={
                                              runStockCheckForMenu
                                            }
                                            cartQtyUpdateInFlightPerMenuRef={
                                              cartQtyUpdateInFlightPerMenuRef
                                            }
                                            lastValidQtyPerMenuRef={
                                              lastValidQtyPerMenuRef
                                            }
                                            pendingCartInputQtyRef={
                                              pendingCartInputQtyRef
                                            }
                                            pendingCartInputRawRef={
                                              pendingCartInputRawRef
                                            }
                                            setCartInputRevision={
                                              setCartInputRevision
                                            }
                                            setPreserveCartData={
                                              setPreserveCartData
                                            }
                                            checkAndSetPreserveCartData={
                                              checkAndSetPreserveCartData
                                            }
                                          />
                                        ),
                                      )}
                                    </div>
                                  </div>
                                )}
                              </div>
                            )}
                          </>
                        );
                      })()}
                    </div>
                  ) : (
                    <div className="flex items-center justify-center min-h-full text-center py-8 font-semibold">
                      <p className="text-gray-500">Keranjang kosong</p>
                    </div>
                  )}

                  {/* Note */}
                  {(cartItems.length > 0 || preserveCartData) && (
                    <div className="mt-4 mb-6 bg-gray-50 border border-gray-200 rounded-lg p-3 sm:p-4">
                      <label className="block text-[15px] sm:text-[16px] font-semibold text-gray-700 mb-2">
                        Catatan Pesanan:
                      </label>
                      <textarea
                        value={orderNotes}
                        onChange={(e) => setOrderNotes(e.target.value)}
                        placeholder="Tambahkan catatan pesanan..."
                        rows={3}
                        className="w-full text-[15px] sm:text-[16px] px-3 py-2 text-gray-700 border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-[#1283e3] focus:border-[#1283e3] outline-none resize-none bg-white"
                      />
                    </div>
                  )}

                  {/* Hitungan Semua Keranjang */}
                  {(cartItems.length > 0 || preserveCartData) && (
                    <div className="sticky bottom-0 bg-white border-t border-gray-300 pt-4 z-10 -mx-6 px-6 pb-6 -mb-6 shadow-[0_-15px_15px_-15px_rgba(0,0,0,0.1)]">
                      <div className="flex justify-between items-center border-b border-gray-600 pb-4 mb-4">
                        {(() => {
                          const {
                            subtotalAll,
                            sumPromoAfterAll,
                            totalAll,
                            hasDiscount,
                          } = getCartTotalsWithDiscount();

                          // Versi Promo: tampilkan subtotal normal, total nominal promo, dan total bayar
                          if (hasDiscount) {
                            return (
                              <div className="grid grid-cols-2 gap-1 sm:gap-2 w-full">
                                <p className="text-lg sm:text-xl font-bold text-gray-700">
                                  Subtotal:{" "}
                                </p>
                                <span className="text-lg sm:text-xl font-bold text-gray-700 text-right">
                                  Rp.{subtotalAll.toLocaleString("id-ID")}
                                </span>

                                <p className="text-lg sm:text-xl font-bold text-red-600">
                                  Diskon:{" "}
                                </p>
                                <span className="text-lg sm:text-xl font-bold text-red-600 text-right">
                                  Rp.{sumPromoAfterAll.toLocaleString("id-ID")}
                                </span>

                                <p className="text-lg sm:text-xl font-bold text-[#1283e3]">
                                  Total:
                                </p>
                                <p
                                  className={`text-lg sm:text-xl font-bold text-right ${totalAll === 0 ? "text-red-600" : "text-[#1283e3]"}`}
                                >
                                  <span className="mr-1">
                                    Rp.{totalAll.toLocaleString("id-ID")}
                                  </span>{" "}
                                  <span className="line-through">
                                    Rp.{subtotalAll.toLocaleString("id-ID")}
                                  </span>
                                </p>
                              </div>
                            );
                          }

                          // Versi Tanpa Promo: total sama dengan subtotal normal
                          return (
                            <>
                              <span className="text-md sm:text-lg text-gray-700 font-semibold">
                                Total:
                              </span>
                              <span
                                className={`text-lg sm:text-xl font-bold ${subtotalAll === 0 ? "text-red-600" : "text-[#1283e3]"}`}
                              >
                                Rp{formatRupiah(subtotalAll)}
                              </span>
                            </>
                          );
                        })()}
                      </div>
                      <div className="flex flex-col sm:flex-row gap-2 sm:space-x-3">
                        <button
                          onClick={openCancelModal}
                          className="flex-1 bg-red-500 text-white font-semibold py-2 px-4 rounded-lg hover:bg-red-600 transition-colors cursor-pointer"
                        >
                          Batalkan Pesanan
                        </button>
                        <button
                          onClick={() => {
                            setShowCartPage(false);
                          }}
                          className="flex-1 bg-green-500 text-white font-semibold py-2 px-4 rounded-lg hover:bg-green-600 transition-colors cursor-pointer"
                        >
                          Tambah
                        </button>
                        <button
                          onClick={() => {
                            void openPaymentModal();
                          }}
                          className="flex-1 bg-[#1283e3] text-white py-2 px-4 font-semibold rounded-lg hover:bg-[#0f6bb8] transition-colors cursor-pointer"
                        >
                          Berikutnya
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

        {/* 3.2 Cancel Modal */}
        {showCancelModal && (
          <div
            className={`fixed inset-0 bg-black/50 flex items-center justify-center z-[400] p-4 transition-opacity duration-200`}
          >
            <div className="bg-white rounded-lg w-full sm:max-w-2xl h-[100vh] sm:h-auto max-h-[37vh] sm:max-h-[48vh] md:max-h-[90vh] overflow-y-auto modal-enter">
              <div className="p-4 sm:p-6">
                <h3 className="text-lg sm:text-xl font-semibold text-gray-900 mb-8">
                  Batalkan Pesanan
                </h3>
                <div className="mb-4">
                  <label className="block text-[15px] sm:text-[16px] font-semibold text-gray-700 mb-3">
                    Alasan Pembatalan:
                  </label>
                  <textarea
                    value={cancelNote}
                    onChange={(e) => {
                      setCancelNote(e.target.value);
                      setCancelNoteError(""); // Clear error on change
                    }}
                    placeholder="Masukkan alasan pembatalan..."
                    rows={3}
                    disabled={isCancelProcessing}
                    className={`text-gray-700 text-[15px] sm:text-[16px] w-full px-3 py-2 border-2 ${cancelNoteError ? "border-red-500" : "border-gray-400"
                      } rounded-lg focus:ring-2 focus:ring-[#1283e3] focus:border-[#1283e3] outline-none resize-none`}
                  />
                  {cancelNoteError && (
                    <p className="text-red-600 text-xs sm:text-sm mt-1">
                      {cancelNoteError}
                    </p>
                  )}
                </div>
                <div className="flex space-x-3">
                  <button
                    onClick={closeCancelModal}
                    disabled={isCancelProcessing}
                    className={`flex-1 bg-gray-300 text-gray-700 text-[15px] sm:text-[16px] font-semibold py-2 px-4 rounded-lg hover:bg-gray-400 transition-colors ${isCancelProcessing ? "opacity-60 cursor-not-allowed" : ""}`}
                  >
                    Kembali
                  </button>
                  <button
                    onClick={confirmCancelOrder}
                    disabled={isCancelProcessing}
                    className={`flex-1 bg-red-600 text-white text-[15px] sm:text-[16px] font-semibold py-2 px-4 rounded-lg hover:bg-red-700 transition-colors ${isCancelProcessing ? "opacity-60 cursor-not-allowed" : ""}`}
                  >
                    {isCancelProcessing ? (
                      <span className="inline-flex items-center justify-center gap-2">
                        <span className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></span>
                        Memproses...
                      </span>
                    ) : (
                      "Konfirmasi"
                    )}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
        {/* 3.1 Pre-Payment Form Modal */}
        {showPrePaymentForm && (
          <div
            className={`fixed inset-0 bg-black/50 flex items-center justify-center z-[400] p-4 sm:p-7 transition-opacity duration-200`}
          >
            <div className="bg-white rounded-lg w-full sm:max-w-2xl max-h-[90vh] overflow-y-auto modal-enter">
              <div className="p-4 sm:p-6">
                <h3 className="text-lg sm:text-xl font-semibold text-gray-900 mb-4 sm:mb-6">
                  Informasi Pembeli
                </h3>

                {/* Choice Mode ( Default Mode ) */}
                {customerSelectionMode === "choice" && !hasSelectedModeBefore && (
                  <div className="space-y-2 sm:space-y-4">
                    <div className="text-center mb-4 sm:mb-6">
                      {/* Panduan Kasir */}
                      <div className="text-left bg-blue-50 border-l-4 border-blue-500 p-3 sm:p-4 mb-4 sm:mb-6 rounded-r-lg">
                        <div className="flex items-start">
                          <div className="flex-shrink-0">
                            <svg className="h-5 w-5 text-blue-500 mt-0.5" fill="currentColor" viewBox="0 0 20 20">
                              <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
                            </svg>
                          </div>
                          <div className="ml-3">
                            <h4 className="text-xs sm:text-sm font-bold text-blue-800">Panduan Menawarkan Member:</h4>
                            <div className="mt-1 text-xs sm:text-sm text-blue-700 space-y-1">
                              <p>1. Sapa pelanggan dengan ramah dan senyum.</p>
                              <p>2. Tawarkan: <i>&quot;Kak, boleh dibantu nama sama nomor WA-nya? Biar nanti ke depannya bisa dapetin info diskon sama promo spesial lho.&quot;</i></p>
                              <p>3. Jika pelanggan <b>menolak minta dilewati</b>, tidak apa-apa. Langsung klik tombol <b>&quot;Skip Gamau Daftar Member&quot;</b> di bawah.</p>
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        {/* Tambah Pelanggan Baru */}
                        <button
                          onClick={() => {
                            setCustomerSelectionMode("new");
                            setHasSelectedModeBefore(true);
                            setLastSelectedMode("new");
                          }}
                          className="group bg-gradient-to-br from-blue-50 to-blue-100 border-2 border-blue-200 rounded-xl p-3 hover:from-blue-100 hover:to-blue-200 transition-all duration-200 cursor-pointer flex items-center gap-3 text-left"
                        >
                          <div className="text-2xl flex-shrink-0">👤</div>
                          <div className="min-w-0">
                            <h4 className="text-sm font-bold text-blue-800 leading-tight">
                              Tambah Pelanggan Baru
                            </h4>
                            <p className="text-xs text-blue-500 mt-0.5 group-hover:text-blue-700 transition-colors font-medium">
                              Lanjutkan →
                            </p>
                          </div>
                        </button>

                        {/* Pilih Pelanggan */}
                        <button
                          onClick={() => {
                            setCustomerSelectionMode("existing");
                            setHasSelectedModeBefore(true);
                            setLastSelectedMode("existing");
                            fetchCustomers(1, "");
                          }}
                          className="group bg-gradient-to-br from-blue-50 to-blue-100 border-2 border-blue-200 rounded-xl p-3 hover:from-blue-100 hover:to-blue-200 transition-all duration-200 cursor-pointer flex items-center gap-3 text-left"
                        >
                          <div className="text-2xl flex-shrink-0">👥</div>
                          <div className="min-w-0">
                            <h4 className="text-sm font-bold text-blue-800 leading-tight">
                              Pilih Pelanggan
                            </h4>
                            <p className="text-xs text-blue-500 mt-0.5 group-hover:text-blue-700 transition-colors font-medium">
                              Lanjutkan →
                            </p>
                          </div>
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-2 sm:space-x-3 mt-4 sm:mt-6 pt-2">
                      <button
                        onClick={() => {
                          setShowPrePaymentForm(false);
                          setShowCartPage(true);
                          setCustomerSelectionMode("choice");
                          setHasSelectedModeBefore(false); // Reset untuk next time
                          setLastSelectedMode(null);
                        }}
                        className="flex-1 bg-gray-200 text-gray-700 text-[15px] sm:text-[16px] font-semibold py-2 px-4 rounded-lg hover:bg-gray-300 transition-colors"
                      >
                        Kembali
                      </button>
                      <button
                        onClick={() => {
                          // Bypass directly to payment method
                          setPayerName('');
                          setPayerWhatsapp('');
                          setWhatsappReceipt('');
                          setSelectedCustomer(null);
                          setPayerNameError('');
                          setPayerWhatsappError('');

                          setShowPrePaymentForm(false);
                          setTimeout(() => {
                            setShowPaymentModal(true);
                            setLastPaymentStep("method");
                          }, 150);
                        }}
                        className="flex-1 bg-red-600 text-white text-[15px] sm:text-[16px] font-semibold py-2 px-4 rounded-lg hover:bg-red-700 transition-colors"
                      >
                        Skip Gamau Daftar Member
                      </button>
                    </div>
                  </div>
                )}

                {/* New Customer Mode */}
                {customerSelectionMode === "new" && (
                  <div className="space-y-3 sm:space-y-4">
                    <div className="mb-2 sm:mb-4 hidden sm:block">
                      <h4 className="text-lg font-semibold text-gray-800">
                        Tambah Pelanggan Baru
                      </h4>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                      {/* Nama */}
                      <div>
                        <label className="block text-sm sm:text-[15px] font-semibold text-gray-700 mb-1 sm:mb-2">
                          Nama Pembeli: (opsional)
                        </label>
                        <input
                          type="text"
                          value={payerName}
                          onChange={(e) => {
                            // Hanya menerima huruf, spasi, titik, koma, apostrofe, dan strip
                            const validNamePattern = /^[a-zA-Z\s\.,'\-]*$/;
                            let value = e.target.value;

                            // Validasi karakter yang diperbolehkan
                            if (!validNamePattern.test(value)) {
                              // Hapus karakter yang tidak valid
                              value = value.replace(/[^a-zA-Z\s\.,'\-]/g, "");
                            }

                            setPayerName(value);

                            // Validasi minimal 3 huruf (tidak termasuk spasi dan simbol)
                            const lettersOnly = value.replace(/[^a-zA-Z]/g, "");
                            if (lettersOnly.length < 3 && value.length > 0) {
                              setPayerNameError("Nama minimal harus 3 huruf");
                            } else {
                              setPayerNameError(""); // Clear error on change
                            }

                            // Cek kondisi untuk preserve cart data
                            checkAndSetPreserveCartData();
                          }}
                          placeholder="Masukkan Nama Pembeli..."
                          className={`w-full text-[15px] sm:text-[16px] px-3 py-2 text-gray-700 border-2 ${payerNameError ? "border-red-500" : "border-gray-400"
                            } rounded-lg focus:ring-2 focus:ring-[#1283e3] focus:border-[#1283e3] outline-none`}
                        />
                        {payerNameError && (
                          <p className="text-red-600 text-xs sm:text-sm mt-1">
                            {payerNameError}
                          </p>
                        )}
                      </div>

                      {/* Whatsapp */}
                      <div>
                        <label className="block text-sm sm:text-[15px] font-semibold text-gray-700 mb-1 sm:mb-2">
                          Nomor WhatsApp: (opsional)
                        </label>
                        <input
                          type="tel"
                          value={payerWhatsapp}
                          onChange={(e) => {
                            const digitsOnly = e.target.value.replace(
                              /[^0-9]/g,
                              "",
                            );
                            setPayerWhatsapp(digitsOnly);
                            setPayerWhatsappError(""); // Clear error on change

                            // Cek kondisi untuk preserve cart data
                            checkAndSetPreserveCartData();
                          }}
                          placeholder="Masukkan Nomor WhatsApp..."
                          className={`w-full text-[15px] sm:text-[16px] px-3 py-2 text-gray-700 border-2 ${payerWhatsappError
                            ? "border-red-500"
                            : "border-gray-400"
                            } rounded-lg focus:ring-2 focus:ring-[#1283e3] focus:border-[#1283e3] outline-none`}
                        />
                        {payerWhatsappError && (
                          <p className="text-red-600 text-xs sm:text-sm mt-1">
                            {payerWhatsappError}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-2 sm:space-x-3 mt-4 sm:mt-6 pt-2">
                      <button
                        onClick={() => {
                          setShowPrePaymentForm(false);
                          setShowCartPage(true);
                          setCustomerSelectionMode("choice");
                          setSelectedCustomer(null);
                          // Reset error messages
                          setPayerNameError("");
                          setPayerWhatsappError("");
                          // Keep tracking states untuk next time
                        }}
                        className="flex-1 bg-gray-200 text-gray-700 text-[15px] sm:text-[16px] font-semibold py-2 px-4 rounded-lg hover:bg-gray-300 transition-colors"
                      >
                        Kembali
                      </button>
                      <button
                        onClick={() => {
                          // Check if there's any input or selection
                          const hasInputOrSelection =
                            payerName.trim() !== "" ||
                            payerWhatsapp.trim() !== "";

                          if (hasInputOrSelection) {
                            const confirmChange = window.confirm(
                              "Apakah Anda yakin ingin mengganti Pilihan ini?",
                            );
                            if (confirmChange) {
                              // Reset inputs
                              setPayerName("");
                              setPayerWhatsapp("");
                              setPayerNameError("");
                              setPayerWhatsappError("");
                              // Reset tracking to show choice mode
                              setHasSelectedModeBefore(false);
                              setLastSelectedMode(null);
                              // Change mode
                              setCustomerSelectionMode("choice");
                            }
                            // If cancel, do nothing
                          } else {
                            // No input, just change mode but reset tracking to show choice
                            setHasSelectedModeBefore(false);
                            setLastSelectedMode(null);
                            // Reset error messages
                            setPayerNameError("");
                            setPayerWhatsappError("");
                            setCustomerSelectionMode("choice");
                          }
                        }}
                        className="flex-1 bg-blue-100 text-blue-700 text-[15px] sm:text-[16px] font-semibold py-2 px-4 rounded-lg hover:bg-blue-200 transition-colors"
                      >
                        Ganti Pilihan
                      </button>
                      <button
                        onClick={handlePrePaymentNext}
                        className="flex-1 bg-[#1283e3] text-white text-[15px] sm:text-[16px] font-semibold py-2 px-4 rounded-lg hover:bg-[#0f6bb8] transition-colors"
                      >
                        Berikutnya
                      </button>
                    </div>
                  </div>
                )}

                {/* Existing Customer Mode */}
                {customerSelectionMode === "existing" && (
                  <div className="space-y-3 sm:space-y-4">
                    <div className="mb-2 sm:mb-4 hidden sm:block">
                      <h4 className="text-lg font-semibold text-gray-800">
                        Pilih Pelanggan
                      </h4>
                    </div>

                    {/* Search */}
                    <div className="relative">
                      <input
                        type="text"
                        value={customerSearch}
                        onChange={(e) => {
                          const searchValue = e.target.value;
                          setCustomerSearch(searchValue);

                          // Clear existing timeout
                          if (searchTimeout) {
                            clearTimeout(searchTimeout);
                          }

                          // Set new timeout for debouncing (500ms)
                          const newTimeout = setTimeout(() => {
                            fetchCustomers(1, searchValue);
                          }, 500);

                          setSearchTimeout(newTimeout);
                        }}
                        placeholder="Cari nama atau nomor WhatsApp..."
                        className="w-full text-[15px] sm:text-[16px] px-4 py-2 pl-10 text-gray-700 border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                      />
                      <div className="absolute left-3 top-2.5 text-gray-400">
                        🔍
                      </div>
                    </div>

                    {/* Customer List */}
                    <div className="max-h-[30vh] sm:max-h-64 overflow-y-auto space-y-2">
                      {customersLoading ? (
                        <div className="text-center py-8">
                          <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
                          <p className="text-gray-700 mt-2">Memuat data...</p>
                        </div>
                      ) : customers.length === 0 ? (
                        <div className="text-center py-8">
                          <div className="text-4xl mb-2">🔍</div>
                          <p className="text-gray-700 font-semibold">
                            Tidak ada Pelanggan Ditemukan
                          </p>
                          <button
                            onClick={() => {
                              // Reset search
                              setCustomerSearch("");
                              setCustomerPage(1);
                              setCustomers([]);
                              // Set tracking to new mode
                              setHasSelectedModeBefore(true);
                              setLastSelectedMode("new");
                              // Change to new mode
                              setCustomerSelectionMode("new");
                            }}
                            className="mt-3 text-blue-600 hover:text-blue-800 text-sm font-medium cursor-pointer"
                          >
                            Tambah pelanggan baru
                          </button>
                        </div>
                      ) : (
                        customers.map((customer) => (
                          <div
                            key={customer.id}
                            onClick={() => setSelectedCustomer(customer)}
                            className={`border-2 rounded-lg p-4 cursor-pointer transition-all duration-200 ${selectedCustomer?.id === customer.id
                              ? "border-blue-500 bg-blue-50"
                              : "border-gray-200 hover:border-blue-300 hover:bg-gray-50"
                              }`}
                          >
                            <div className="flex items-center space-x-4">
                              {/* Nomor Urutan */}
                              <div className="flex-shrink-0 w-2 h-8 bg-gray-100 rounded-full flex items-center justify-center">
                                <span className="text-xs font-semibold text-gray-600">
                                  {customers.indexOf(customer) + 1}
                                </span>
                              </div>

                              {/* Profile */}
                              <div className="flex-shrink-0 w-12 h-12 bg-gradient-to-br from-blue-400 to-blue-600 rounded-full flex items-center justify-center shadow-md">
                                <span className="text-white text-lg">👤</span>
                              </div>

                              {/* Info Pelanggan */}
                              <div className="flex-grow">
                                <h5 className="font-semibold text-gray-800 text-base">
                                  {customer.full_name}
                                </h5>
                                <p className="text-sm text-gray-600">
                                  {customer.wa_number}
                                </p>
                              </div>

                              {/* Selected Indicator */}
                              <div className="flex-shrink-0">
                                {selectedCustomer?.id === customer.id && (
                                  <div className="w-6 h-6 rounded-full bg-blue-500 flex items-center justify-center shadow-sm">
                                    <span className="text-white text-xs font-bold">
                                      ✓
                                    </span>
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                        ))
                      )}
                    </div>

                    {/* Pagination */}
                    {customerTotalPages > 1 && (
                      <div className="flex items-center justify-center space-x-2 mt-2 sm:mt-4">
                        <button
                          onClick={() =>
                            fetchCustomers(customerPage - 1, customerSearch)
                          }
                          disabled={customerPage <= 1}
                          className="px-3 py-1 text-sm bg-gray-200 rounded hover:bg-gray-300 disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          ←
                        </button>
                        <span className="text-sm text-gray-600">
                          Halaman {customerPage} dari {customerTotalPages}
                        </span>
                        <button
                          onClick={() =>
                            fetchCustomers(customerPage + 1, customerSearch)
                          }
                          disabled={customerPage >= customerTotalPages}
                          className="px-3 py-1 text-sm bg-gray-200 rounded hover:bg-gray-300 disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          →
                        </button>
                      </div>
                    )}

                    <div className="flex flex-col sm:flex-row gap-2 sm:space-x-3 mt-4 sm:mt-6 pt-2">
                      <button
                        onClick={() => {
                          setShowPrePaymentForm(false);
                          setShowCartPage(true);
                          setCustomerSelectionMode("choice");
                          // Reset error messages
                          setPayerNameError("");
                          setPayerWhatsappError("");
                          // Keep tracking states untuk next time
                        }}
                        className="flex-1 bg-gray-200 text-gray-700 text-[15px] sm:text-[16px] font-semibold py-2 px-4 rounded-lg hover:bg-gray-300 transition-colors"
                      >
                        Kembali
                      </button>
                      <button
                        onClick={() => {
                          // Check if there's any selection
                          const hasSelection = selectedCustomer !== null;

                          if (hasSelection) {
                            const confirmChange = window.confirm(
                              "Apakah Anda yakin ingin mengganti Pilihan ini?",
                            );
                            if (confirmChange) {
                              // Reset selection
                              setSelectedCustomer(null);
                              setCustomerSearch("");
                              // Reset error messages
                              setPayerNameError("");
                              setPayerWhatsappError("");
                              // Reset tracking to show choice mode
                              setHasSelectedModeBefore(false);
                              setLastSelectedMode(null);
                              // Change mode
                              setCustomerSelectionMode("choice");
                            }
                            // If cancel, do nothing
                          } else {
                            // No selection, just change mode but reset tracking to show choice
                            setHasSelectedModeBefore(false);
                            setLastSelectedMode(null);
                            // Reset error messages
                            setPayerNameError("");
                            setPayerWhatsappError("");
                            setCustomerSelectionMode("choice");
                          }
                        }}
                        className="flex-1 bg-blue-100 text-blue-700 text-[15px] sm:text-[16px] font-semibold py-2 px-4 rounded-lg hover:bg-blue-200 transition-colors"
                      >
                        Ganti Pilihan
                      </button>
                      <button
                        onClick={handlePrePaymentNext}
                        disabled={!selectedCustomer}
                        className={`flex-1 text-[15px] sm:text-[16px] font-semibold py-2 px-4 rounded-lg transition-colors ${selectedCustomer
                          ? "bg-[#1283e3] text-white hover:bg-[#0f6bb8]"
                          : "bg-gray-300 text-gray-500 cursor-not-allowed"
                          }`}
                      >
                        {selectedCustomer ? "Berikutnya" : "Pilih Pelanggan"}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* 4. Payment Method Modal */}
        {showPaymentModal && (
          <div
            className={`fixed inset-0 bg-black/50 flex items-center justify-center z-[400] p-4 transition-opacity duration-200`}
          >
            <div className="bg-white rounded-lg w-full sm:max-w-md max-h-[90vh] overflow-y-auto modal-enter">
              <div className="p-4 sm:p-6">
                <h3 className="text-md sm:text-lg font-semibold text-gray-900 mb-4">
                  Pilih Metode Pembayaran
                </h3>
                <div className="space-y-3">
                  {paymentMethodsLoading ? (
                    <div className="flex flex-col items-center justify-center text-center py-8 h-88">
                      <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-blue-600 mx-auto"></div>
                      <p className="text-gray-500 mt-4">
                        Memuat metode pembayaran...
                      </p>
                    </div>
                  ) : (
                    paymentMethods.map((method) => {
                      const isSelected = selectedPaymentMethod === method.code;
                      return (
                        <button
                          key={method.code}
                          disabled={!method.is_active}
                          onClick={() => choosePaymentMethod(method.code)}
                          className={`w-full p-3 sm:p-4 border-2 rounded-lg text-left ${!method.is_active
                            ? "border-gray-200 bg-gray-100 cursor-not-allowed opacity-50"
                            : isSelected
                              ? "border-blue-500 bg-blue-50 cursor-pointer"
                              : "border-gray-300 hover:bg-gray-50 cursor-pointer"
                            } transition-colors`}
                        >
                          <div className="flex items-center justify-between">
                            <span
                              className={`font-semibold text-[15px] sm:text-[16px] ${!method.is_active
                                ? "text-gray-400"
                                : isSelected
                                  ? "text-blue-700"
                                  : "text-gray-700"
                                }`}
                            >
                              {method.name}
                            </span>
                            {isSelected && (
                              <svg
                                className="w-5 h-5 text-blue-600"
                                fill="none"
                                stroke="currentColor"
                                viewBox="0 0 24 24"
                              >
                                <path
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  strokeWidth={2}
                                  d="M5 13l4 4L19 7"
                                />
                              </svg>
                            )}
                            {!isSelected && (
                              <svg
                                className={`w-5 h-5 font-semibold text-[14px] sm:text-[15px] ${method.is_active
                                  ? "text-gray-700"
                                  : "text-gray-400"
                                  }`}
                                fill="none"
                                stroke="currentColor"
                                viewBox="0 0 24 24"
                              >
                                <path
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  strokeWidth={2}
                                  d="M9 5l7 7-7 7"
                                />
                              </svg>
                            )}
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
                <div className="mt-6 space-y-3">
                  <button
                    onClick={executePaymentMethod}
                    disabled={!selectedPaymentMethod}
                    className={`w-full py-3 px-4 rounded-lg font-semibold transition-colors ${selectedPaymentMethod
                      ? "bg-blue-600 text-white hover:bg-blue-700 cursor-pointer"
                      : "bg-gray-200 text-gray-400 cursor-not-allowed"
                      }`}
                  >
                    Berikutnya
                  </button>
                  <button
                    onClick={() => {
                      setShowPaymentModal(false);
                      setShowPrePaymentForm(true);
                    }}
                    className="w-full bg-gray-200 text-gray-700 font-semibold py-2 px-4 rounded-lg hover:bg-gray-300 transition-colors cursor-pointer"
                  >
                    Kembali
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 5. Cash Payment Method Page (Opsional) */}
        {showCashPayment && (
          <div
            className={`fixed inset-0 bg-black/50 flex items-center justify-center z-[400] p-4 transition-opacity duration-200`}
          >
            <div className="bg-white rounded-lg w-full sm:max-w-md max-h-[90vh] overflow-y-auto modal-enter">
              <div className="p-4 sm:p-6">
                <h3 className="text-lg sm:text-xl font-semibold text-gray-900 mb-4">
                  Pembayaran{" "}
                  {paymentMethods.find((pm) => pm.code === cashPaymentMethod)
                    ?.name || cashPaymentMethod}
                </h3>
                <div className="space-y-3">
                  <div>
                    <label className="block text-[14px] sm:text-[15px] font-semibold text-gray-700 mb-1">
                      Total Pembayaran:
                    </label>
                    <div className="text-xl sm:text-2xl font-bold text-blue-600">
                      {(() => {
                        const totals = getCartTotalsWithDiscount();
                        const totalAll = totals.totalAll || 0;
                        const hasDiscount = totals.hasDiscount;

                        if (hasDiscount) {
                          return (
                            <span>
                              <span className="mr-1.5">
                                Rp.{formatRupiah(totalAll)}
                              </span>{" "}
                              <span className="line-through text-xl sm:text-2xl font-bold text-gray-500">
                                Rp.
                                {(totals.subtotalAll || 0).toLocaleString(
                                  "id-ID",
                                )}
                              </span>
                            </span>
                          );
                        }

                        return <span>Rp{formatRupiah(totalAll)}</span>;
                      })()}
                    </div>
                  </div>
                  <div>
                    <label className="block text-[14px] sm:text-[15px] font-semibold text-gray-700 mb-1">
                      {cashPaymentMethod === "QRIS"
                        ? "Nominal Pembayaran:"
                        : "Uang Diterima:"}
                    </label>
                    <div className="text-lg sm:text-xl font-semibold text-gray-900 mb-2">
                      Rp.
                      {(() => {
                        const raw = (cashInput || "").trim();
                        if (!raw) return "0";

                        // Jika mengandung operator, tampilkan ekspresi dengan semua angka sudah diberi pemisah ribuan
                        if (/[+xX÷\-()]/.test(raw)) {
                          return raw.replace(/\d+/g, (num) => {
                            const n = Number(num);
                            if (!Number.isFinite(n)) return num;
                            return n.toLocaleString("id-ID");
                          });
                        }

                        const val = getEvaluatedCashInput();
                        const MAX_CASH = 1_000_000_000_000_000_000_000;

                        if (val >= MAX_CASH) {
                          return "Maksimal 1.000.000.000.000.000.000";
                        }

                        return val.toLocaleString("id-ID");
                      })()}
                    </div>

                    {/* Kembalian */}
                    {(() => {
                      const totals = getCartTotalsWithDiscount();
                      const totalAll = totals.totalAll || 0;
                      const paid = getEvaluatedCashInput();

                      // Tampilkan kembalian jika ada kelebihan
                      if (
                        !Number.isFinite(paid) ||
                        paid <= totalAll ||
                        totalAll <= 0
                      )
                        return null;

                      return (
                        <div className="pr-3 py-2 text-gray-800 flex flex-col justify-start items-start">
                          <div className="text-[14px] sm:text-[15px] text-gray-700 font-semibold mr-2 mb-1">
                            Kembalian:
                          </div>
                          <div className="text-lg sm:text-xl font-semibold text-green-700">
                            Rp.
                            {formatRupiah(paid - totalAll)}
                          </div>
                        </div>
                      );
                    })()}

                    <div className="grid grid-cols-4 gap-2 border-t-2 border-gray-600 pt-4 mb-6">
                      {keypadButtons.map((btn) => {
                        const baseClasses = `p-1.5 sm:p-3 border-2 rounded-lg ${btn === "⌫" ? "font-bold" : "font-semibold"
                          } cursor-pointer transform transition-colors transition-transform duration-150 active:scale-95`;
                        const colorClasses =
                          btn === "C"
                            ? "border-red-400 bg-red-50 text-red-600 hover:bg-red-100 active:bg-red-200"
                            : btn === "="
                              ? "border-green-400 bg-green-50 text-green-700 hover:bg-green-100 active:bg-green-200"
                              : btn === "⌫"
                                ? `border-orange-400 bg-orange-50 text-orange-700 hover:bg-orange-100 active:bg-orange-200`
                                : `border-blue-400 bg-blue-50 text-blue-700 hover:bg-blue-100 active:bg-blue-200`;
                        return (
                          <button
                            key={btn}
                            onClick={() => handleNumberInput(btn)}
                            className={`${baseClasses} ${colorClasses}`}
                          >
                            {btn}
                          </button>
                        );
                      })}
                    </div>
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-2 text-center mb-4">
                      {quickAmountShortcuts.map((amount, index) => (
                        <button
                          key={`${amount}-${index}`}
                          onClick={() => handleQuickAdd(amount)}
                          className="p-2 bg-blue-100 text-blue-700 rounded-lg hover:bg-blue-200 transition-colors text-xs sm:text-sm font-semibold cursor-pointer"
                        >
                          {amount.toLocaleString("id-ID")}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
                <div className="flex flex-col sm:flex-row gap-2 sm:space-x-2 mt-4">
                  <button
                    onClick={() => {
                      setShowCashPayment(false);
                      setShowPaymentModal(true);
                    }}
                    className="flex-1 bg-gray-200 text-gray-700 text-[15px] sm:text-[16px] font-semibold py-2 px-4 rounded-lg hover:bg-gray-300 transition-colors cursor-pointer"
                  >
                    Kembali
                  </button>

                  {/* <button
                  onClick={saveDraftToDatabase}
                  className="bg-blue-500 text-white text-sm sm:text-[16px] font-semibold py-3 px-4 rounded-lg hover:bg-blue-600 transition-colors cursor-pointer"
                >
                  Draft
                </button> */}

                  {(() => {
                    const totals = getCartTotalsWithDiscount();
                    const totalAll = totals.totalAll || 0;
                    const paid = getEvaluatedCashInput();
                    const canPay =
                      Number.isFinite(paid) &&
                      paid >= totalAll &&
                      totalAll > 0 &&
                      !isProcessingPayment;

                    return (
                      <button
                        onClick={canPay ? processCashPayment : undefined}
                        disabled={!canPay}
                        className={`flex-1 text-[15px] sm:text-[16px] font-semibold py-2 px-4 rounded-lg transition-colors ${canPay
                          ? "bg-[#1283e3] text-white hover:bg-[#0f6bb8] cursor-pointer"
                          : "bg-blue-200 text-blue-100 cursor-not-allowed"
                          }`}
                      >
                        {isProcessingPayment ? "Memproses..." : "Bayar"}
                      </button>
                    );
                  })()}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 6.1 Payment Success Page */}
        {showPaymentSuccess && successTransaction && (
          <div
            onClick={hasPrintedReceipt ? startNewTransaction : undefined}
            className={`fixed inset-0 bg-black/50 flex items-center justify-center z-[400] p-4`}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              data-scroll-lock-ignore="true"
              className="bg-white rounded-lg w-full sm:max-w-2xl h-[100vh] sm:h-auto max-h-[90vh] overflow-y-auto modal-enter"
            >
              <div className="p-6 relative">
                <button
                  onClick={startNewTransaction}
                  className="absolute top-4 right-4 text-gray-400 hover:text-gray-600 focus:outline-none rounded-full p-1 transition-colors cursor-pointer"
                  aria-label="Tutup"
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
                {/* Success Header */}
                <div className="text-center mb-4">
                  <div className="w-14 sm:w-16 h-14 sm:h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                    <svg
                      className="w-7 sm:w-8 h-7 sm:h-8 text-green-600"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M5 13l4 4L19 7"
                      />
                    </svg>
                  </div>
                  <h3 className="text-xl sm:text-2xl font-bold text-gray-900 mb-2">
                    Pembayaran Berhasil!
                  </h3>

                  <div className="text-md sm:text-[17px] text-gray-500 mt-2 space-y-1">
                    <p className="font-semibold">
                      📍 Outlet {outletName || "Loading..."}
                    </p>
                    <p className="font-semibold mt-1">
                      👤 Kasir {user?.full_name || "Dawa"}
                    </p>
                    <p className="font-semibold mt-1">
                      ⌨️ {orderNumber || "Kode..."}
                    </p>
                    <p className="font-semibold mt-1">
                      🕒 {successTransaction.date || successTransaction.waktu}
                    </p>
                  </div>
                </div>

                {/* Receipt Content */}
                <div className="border-2 border-gray-300 rounded-lg mb-4">
                  {/* Items Section */}
                  <div className="">
                    <h4 className="bg-gradient-to-r from-blue-500 to-blue-600 text-white font-bold text-center text-lg sm:text-xl text-white border-b-2 border-blue-300 py-3 px-2 rounded-t-lg">
                      📋 DAFTAR PESANAN
                    </h4>
                    <div className="bg-white space-y-4 p-4">
                      {(() => {
                        // Debug logs untuk receipt items

                        // Group items by order_type and item_type
                        const groupedItems: Record<
                          string,
                          Record<string, any[]>
                        > = {
                          TAKE_AWAY: { NORMAL: [], PROMO: [] },
                          DINE_IN: { NORMAL: [], PROMO: [] },
                        };

                        // Process successTransaction items
                        const itemsDataSource =
                          successTransaction.items_data ||
                          successTransaction.items ||
                          [];

                        if (itemsDataSource && Array.isArray(itemsDataSource)) {
                          // Use items_data from backend response (contains order_type and item_type)
                          itemsDataSource.forEach((itemData: any) => {
                            // Handle both items_data (backend) and items (cart) structures
                            const menuId = itemData.menu_id || itemData.id;
                            const qty = itemData.qty || itemData.quantity;
                            const orderType = itemData.order_type || "DINE_IN";
                            const itemType =
                              itemData.item_type ||
                              (itemData.promoType === "promo"
                                ? "PROMO"
                                : "NORMAL");

                            const sourceProduct = products.find(
                              (p) => String(p.id) === String(menuId),
                            );

                            const normalUnitPrice = Number(
                              sourceProduct?.price ?? 0,
                            );

                            // For promo items, try to get promo_price from menu_promo_item or use unit_price as fallback
                            let actualUnitPrice = Number(
                              itemData.unit_price ??
                              itemData.price ??
                              normalUnitPrice,
                            );

                            // If it's a promo item and unit_price equals normal price, try alternative approaches
                            if (
                              itemType === "PROMO" &&
                              actualUnitPrice === normalUnitPrice
                            ) {
                              // Try to find the promo variant to get the promo_price
                              const promoVariants = getPromoVariantsForProduct(
                                String(menuId),
                              );

                              const matchingVariant = promoVariants.find(
                                (variant) =>
                                  variant.promo_name &&
                                  variant.promo_price &&
                                  variant.promo_price > 0 &&
                                  variant.promo_price < normalUnitPrice,
                              );

                              if (
                                matchingVariant &&
                                matchingVariant.promo_price
                              ) {
                                actualUnitPrice = Number(
                                  matchingVariant.promo_price,
                                );
                              } else {
                                // Alternative: Try to calculate from discount if available
                                // console.log("Discount data:", {
                                //   discount: itemData.discount,
                                //   normalUnitPrice: normalUnitPrice,
                                //   unit_price: itemData.unit_price,
                                //   line_total: itemData.line_total,
                                //   qty: itemData.qty
                                // });

                                if (itemData.discount && itemData.discount > 0) {
                                  // If discount is available, calculate actual price
                                  const calculatedPrice = Math.max(
                                    0,
                                    normalUnitPrice - itemData.discount,
                                  );
                                  // console.log("Price calculation:", {
                                  //   normalUnitPrice: normalUnitPrice,
                                  //   discount: itemData.discount,
                                  //   calculatedPrice: calculatedPrice,
                                  //   isValid: calculatedPrice < normalUnitPrice && calculatedPrice > 0
                                  // });

                                  if (
                                    calculatedPrice < normalUnitPrice &&
                                    calculatedPrice > 0
                                  ) {
                                    actualUnitPrice = calculatedPrice;
                                  } else {
                                    // Alternative: Try to calculate from line_total / qty
                                    if (itemData.line_total && itemData.qty) {
                                      const priceFromLineTotal =
                                        itemData.line_total / itemData.qty;

                                      if (
                                        priceFromLineTotal < normalUnitPrice &&
                                        priceFromLineTotal > 0
                                      ) {
                                        actualUnitPrice = priceFromLineTotal;
                                      } else {
                                      }
                                    } else {
                                    }
                                  }
                                } else {
                                }
                              }
                            }

                            // Use order_type and item_type from backend data (already defined above)
                            const normalizedOrderType = orderType;
                            const isPromo = itemType === "PROMO";

                            // console.log("Receipt item mapping:", {
                            //   menu_id: menuId,
                            //   name: sourceProduct?.name || 'Unknown',
                            //   orderType,
                            //   itemType,
                            //   isPromo,
                            //   normalUnitPrice,
                            //   actualUnitPrice,
                            //   discount: itemData.discount,
                            //   unit_price: itemData.unit_price,
                            //   calculatedDiscount: Math.max(0, normalUnitPrice - actualUnitPrice)
                            // });

                            if (
                              groupedItems[normalizedOrderType] &&
                              groupedItems[normalizedOrderType][itemType]
                            ) {
                              // Calculate discount properly for promo items
                              let calculatedDiscount = 0;
                              if (isPromo) {
                                // Use promo_price from cart item if available, otherwise calculate from actualUnitPrice
                                const promoPrice =
                                  (itemData as any)?.promo_price ||
                                  actualUnitPrice;
                                calculatedDiscount = promoPrice; // For display, use the actual promo price
                              }

                              groupedItems[normalizedOrderType][itemType].push({
                                ...itemData,
                                name: sourceProduct?.name || "Unknown",
                                normalUnitPrice,
                                actualUnitPrice,
                                isPromo,
                                unitDiscount: calculatedDiscount,
                                calculatedDiscount: calculatedDiscount, // Add calculatedDiscount for rendering
                                qty: qty,
                                quantity: qty, // Add both for compatibility
                              });
                            }
                          });
                        } else {
                        }

                        return (
                          <>
                            {/* Dine In Section */}
                            <OrderTypeSection
                              title="Dine In"
                              icon="🍽️"
                              normalItems={groupedItems.DINE_IN.NORMAL}
                              promoItems={groupedItems.DINE_IN.PROMO}
                              orderType="DINE_IN"
                              isExpanded={expandedSections.DINE_IN}
                              onToggle={() =>
                                setExpandedSections((prev) => ({
                                  ...prev,
                                  DINE_IN: !prev.DINE_IN,
                                }))
                              }
                              expandedTypes={expandedTypes}
                              setExpandedTypes={setExpandedTypes}
                            />

                            {/* Take Away Section */}
                            <OrderTypeSection
                              title="Take Away"
                              icon="🥡"
                              normalItems={groupedItems.TAKE_AWAY.NORMAL}
                              promoItems={groupedItems.TAKE_AWAY.PROMO}
                              orderType="TAKE_AWAY"
                              isExpanded={expandedSections.TAKE_AWAY}
                              onToggle={() =>
                                setExpandedSections((prev) => ({
                                  ...prev,
                                  TAKE_AWAY: !prev.TAKE_AWAY,
                                }))
                              }
                              expandedTypes={expandedTypes}
                              setExpandedTypes={setExpandedTypes}
                            />
                          </>
                        );
                      })()}
                    </div>
                  </div>

                  {/* Customer Info */}
                  {(successTransaction.buyerName ||
                    successTransaction.buyerWhatsapp) && (
                      <div className="border-b-2 border-gray-300">
                        <h4 className="bg-gray-200 font-bold text-center text-sm sm:text-lg text-gray-900 border-b-2 border-gray-300 py-2">
                          PELANGGAN
                        </h4>
                        {successTransaction.buyerName && (
                          <p className="text-sm sm:text-[15px] text-gray-700 px-2 pt-4 pb-1">
                            <span className="font-semibold">Nama:</span>{" "}
                            {successTransaction.buyerName}
                          </p>
                        )}
                        {successTransaction.buyerWhatsapp && (
                          <p className="text-sm sm:text-[15px] text-gray-700 px-2 pb-4">
                            <span className="font-semibold">WhatsApp:</span>{" "}
                            {successTransaction.buyerWhatsapp}
                          </p>
                        )}
                      </div>
                    )}

                  {/* Notes Section */}
                  {successTransaction.notes && (
                    <div className="border-b-2 border-gray-300">
                      <h4 className="bg-gray-200 font-bold text-center text-sm sm:text-lg text-gray-900 border-b-2 border-gray-300 py-2">
                        CATATAN
                      </h4>
                      <p className="text-sm sm:text-[16px] text-gray-700 italic px-2 py-2 sm:py-4">
                        {successTransaction.notes}
                      </p>
                    </div>
                  )}

                  {/* Payment Summary */}
                  <div>
                    <h4 className="bg-gray-200 font-bold text-center text-sm sm:text-lg text-gray-900 border-b-2 border-gray-300 py-2">
                      PAYMENT
                    </h4>
                    <div className="flex justify-between py-1 sm:py-2 border-b-2 border-gray-300 px-2">
                      <span className="text-gray-700 font-semibold text-sm sm:text-lg">
                        Subtotal:
                      </span>
                      <span className="text-gray-900 font-semibold text-sm sm:text-lg">
                        Rp
                        {(() => {
                          // Calculate subtotal from items_data
                          if (
                            successTransaction.items_data &&
                            Array.isArray(successTransaction.items_data)
                          ) {
                            const calculatedSubtotal =
                              successTransaction.items_data.reduce(
                                (sum: number, item: any) => {
                                  return (
                                    sum +
                                    Number(item.unit_price || 0) *
                                    Number(item.qty || 0)
                                  );
                                },
                                0,
                              );
                            return formatRupiah(calculatedSubtotal);
                          }
                          return formatRupiah(successTransaction.total || 0);
                        })()}
                      </span>
                    </div>

                    {Number(successTransaction.discount || 0) > 0 && (
                      <div className="flex justify-between py-1 sm:py-2 border-b-2 border-gray-300 px-2">
                        <span className="text-red-600 font-semibold text-sm sm:text-lg">
                          Diskon:
                        </span>
                        <span className="text-red-600 font-semibold text-sm sm:text-lg">
                          Rp.
                          {Number(
                            successTransaction.discount || 0,
                          ).toLocaleString("id-ID")}
                        </span>
                      </div>
                    )}

                    <div className="flex justify-between py-2 border-b-2 border-gray-300 px-2">
                      <span className="text-gray-900 font-bold text-sm sm:text-lg">
                        Total:
                      </span>
                      <div className="flex flex-row items-end gap-4">
                        <span className="text-[#1283e3] font-bold text-sm sm:text-lg">
                          Rp
                          {(() => {
                            // Calculate total as subtotal - discount
                            if (
                              successTransaction.items_data &&
                              Array.isArray(successTransaction.items_data)
                            ) {
                              const calculatedSubtotal =
                                successTransaction.items_data.reduce(
                                  (sum: number, item: any) => {
                                    return (
                                      sum +
                                      Number(item.unit_price || 0) *
                                      Number(item.qty || 0)
                                    );
                                  },
                                  0,
                                );
                              const discount = Number(
                                successTransaction.discount || 0,
                              );
                              const calculatedTotal =
                                calculatedSubtotal - discount;
                              return formatRupiah(calculatedTotal);
                            }
                            return formatRupiah(successTransaction.total || 0);
                          })()}
                        </span>
                        {Number(successTransaction.discount || 0) > 0 && (
                          <span className="font-bold text-sm sm:text-lg text-gray-700 line-through">
                            Rp.
                            {(() => {
                              // Calculate subtotal from items_data for strikethrough
                              if (
                                successTransaction.items_data &&
                                Array.isArray(successTransaction.items_data)
                              ) {
                                const calculatedSubtotal =
                                  successTransaction.items_data.reduce(
                                    (sum: number, item: any) => {
                                      return (
                                        sum +
                                        Number(item.unit_price || 0) *
                                        Number(item.qty || 0)
                                      );
                                    },
                                    0,
                                  );
                                return calculatedSubtotal.toLocaleString("id-ID");
                              }
                              const disc = Number(
                                successTransaction.discount || 0,
                              );
                              const sub = Number(
                                (successTransaction.total || 0) + disc,
                              );
                              return sub.toLocaleString("id-ID");
                            })()}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex justify-between py-2 border-b-2 border-gray-300 px-2">
                      <span className="text-gray-700 font-semibold text-sm sm:text-lg">
                        Metode Payment:
                      </span>
                      <span className="text-gray-900 font-semibold text-sm sm:text-lg">
                        {paymentMethods.find(
                          (pm) =>
                            pm.code ===
                            (successTransaction.paymentMethod ||
                              successTransaction.metode),
                        )?.name ||
                          successTransaction.paymentMethod ||
                          successTransaction.metode}
                      </span>
                    </div>

                    <div className="flex justify-between py-2 border-b-2 border-gray-300 px-2">
                      <span className="text-gray-700 font-semibold text-sm sm:text-lg">
                        Jumlah Uang:
                      </span>
                      <span className="text-gray-900 font-semibold text-sm sm:text-lg">
                        Rp
                        {formatRupiah(
                          (() => {
                            // Untuk QRIS, gunakan cashReceived dari transaction object (dari processPayment)
                            // Untuk CASH, gunakan cashReceived dari transaction object
                            const amount =
                              successTransaction.paymentMethod === "QRIS"
                                ? successTransaction.cashReceived ||
                                getEvaluatedCashInput() ||
                                successTransaction.total ||
                                0
                                : successTransaction.cashReceived ||
                                getEvaluatedCashInput() ||
                                successTransaction.total ||
                                0;

                            // Debug data yang ditampilkan

                            return amount;
                          })(),
                        )}
                      </span>
                    </div>

                    {(() => {
                      // Calculate change correctly
                      const cashReceived =
                        successTransaction.paymentMethod === "QRIS"
                          ? successTransaction.cashReceived ||
                          getEvaluatedCashInput() ||
                          successTransaction.total ||
                          0 // QRIS: use cashReceived
                          : successTransaction.cashReceived ||
                          getEvaluatedCashInput() ||
                          0;
                      const total = (() => {
                        if (
                          successTransaction.items_data &&
                          Array.isArray(successTransaction.items_data)
                        ) {
                          const calculatedSubtotal =
                            successTransaction.items_data.reduce(
                              (sum: number, item: any) => {
                                return (
                                  sum +
                                  Number(item.unit_price || 0) *
                                  Number(item.qty || 0)
                                );
                              },
                              0,
                            );
                          const discount = Number(
                            successTransaction.discount || 0,
                          );
                          return calculatedSubtotal - discount;
                        }
                        return Number(successTransaction.total || 0);
                      })();
                      const calculatedChange = cashReceived - total;

                      // Tampilkan kembalian hanya untuk CASH dan jika ada kelebihan
                      return (
                        successTransaction.paymentMethod &&
                        calculatedChange > 0 && (
                          <div className="flex justify-between py-2 bg-green-50 rounded px-2">
                            <span className="text-green-700 font-bold text-sm sm:text-lg">
                              Kembalian:
                            </span>
                            <span className="text-green-700 font-bold text-sm sm:text-lg">
                              Rp{formatRupiah(calculatedChange)}
                            </span>
                          </div>
                        )
                      );
                    })()}
                  </div>

                  {/* Footer */}
                  <div className="text-center py-4 border-t-2 border-gray-300">
                    <p className="text-xs sm:text-[16px] text-gray-600 font-semibold">
                      Terima kasih atas kunjungan Anda!
                    </p>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="space-y-3">
                  <button
                    onClick={checkPrinterConnected() ? handlePrintButtonClick : undefined}
                    disabled={!checkPrinterConnected()}
                    className={`w-full text-sm sm:text-[16px] font-semibold py-3 px-4 rounded-lg transition-colors cursor-pointer ${checkPrinterConnected()
                      ? "bg-blue-600 text-white hover:bg-blue-700"
                      : "bg-gray-300 text-gray-500 cursor-not-allowed"
                      }`}
                  >
                    🖨️ Cetak Struk
                  </button>
                  {!checkPrinterConnected() && (
                    <p className="text-xs sm:text-sm text-red-600 text-center mt-1">
                      Untuk melakukan Print, koneksikan printer di halaman{" "}
                      <button
                        type="button"
                        onClick={() => router.push("/cashier/pengaturan")}
                        className="underline-none font-semibold text-red-600"
                      >
                        "⚙️ Pengaturan"
                      </button>
                      .
                    </p>
                  )}
                  <button
                    onClick={handleGenerateEReceiptPdf}
                    className="w-full bg-red-500 text-white text-sm sm:text-[16px] font-semibold py-3 px-4 rounded-lg hover:bg-red-600 transition-colors cursor-pointer"
                  >
                    📄 Cetak E-Struk (PDF)
                  </button>
                  <button
                    onClick={startNewTransaction}
                    className="w-full bg-[#1283e3] text-white text-sm sm:text-[16px] font-semibold py-3 px-4 rounded-lg hover:bg-[#0f6bb8] transition-colors cursor-pointer"
                  >
                    Transaksi Baru
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Auto-save Notification */}
        {showAutoSaveNotification && (
          <div className="fixed top-4 right-4 bg-blue-500 text-white px-3 py-2 sm:px-4 sm:py-2 rounded-lg shadow-lg pointer-events-none z-[400] text-sm sm:text-base">
            <span className="font-medium">Pesanan Berhasil di Cadangkan!</span>
          </div>
        )}

        {/* Promo removed notification */}
        {promoRemovedMessage && (
          <div className="fixed top-4 right-4 bg-red-500 text-white px-3 py-2 sm:px-4 sm:py-2 rounded-lg shadow-lg z-[400] text-xs sm:text-sm">
            <span className="font-semibold">{promoRemovedMessage}</span>
          </div>
        )}

        {/* Struk Kasir & Customer Modal */}
        <SaveStrukKasirAndCustomer
          showReceiptTypeOverlay={showReceiptTypeOverlay}
          showFollowupReceiptOverlay={showFollowupReceiptOverlay}
          lastPrintedMode={lastPrintedMode}
          onCloseReceiptType={() => setShowReceiptTypeOverlay(false)}
          onCloseFollowup={() => setShowFollowupReceiptOverlay(false)}
          onSelectCustomer={() => {
            setShowReceiptTypeOverlay(false);
            printReceiptWithMode("customer");
          }}
          onSelectKasir={() => {
            setShowReceiptTypeOverlay(false);
            printReceiptWithMode("cashier");
          }}
          onContinue={() => {
            const nextMode: ReceiptPrintMode =
              lastPrintedMode === "customer"
                ? ("cashier" as ReceiptPrintMode)
                : ("customer" as ReceiptPrintMode);
            setShowFollowupReceiptOverlay(false);
            printReceiptWithMode(nextMode);
          }}
        />

        {/* 6.2 Promo Exhausted Modal */}
        {showPromoExhaustModal && promoExhaustData && (
          <div
            className={`fixed inset-0 bg-black/50 flex items-center justify-center z-[400] p-4`}
          >
            <div className="bg-white rounded-lg w-full sm:max-w-3xl max-h-[85vh] overflow-y-auto p-4 sm:p-6">
              <h3 className="text-lg sm:text-xl font-bold text-gray-900 mb-2">
                Promo yang Anda Pesan Sudah Habis!
              </h3>
              <p className="text-sm sm:text-[15px] text-gray-700 mb-4">
                Beberapa produk yang Anda beli sudah kehabisan kuota promo. Pilih
                untuk
                <span className="font-semibold">
                  {" "}
                  membeli dengan harga normal
                </span>{" "}
                atau
                <span className="font-semibold"> mengganti produk</span> untuk
                setiap produk di bawah ini.
              </p>

              {Array.isArray(promoExhaustData.exhausted_items) &&
                promoExhaustData.exhausted_items.length > 0 && (
                  <div className="mb-4 border rounded-lg bg-gray-50 overflow-x-auto">
                    <div className="w-full sm:min-w-[640px]">
                      <div className="grid grid-cols-1 sm:grid-cols-4 bg-gray-100 text-xs sm:text-sm font-semibold text-gray-700">
                        <div className="px-3 py-2 border-b sm:border-b-0 sm:border-r text-center sm:text-left">
                          Produk
                        </div>
                        <div className="px-3 py-2 border-b sm:border-b-0 sm:border-r text-center hidden sm:block">
                          Beli Harga Normal
                        </div>
                        <div className="px-3 py-2 border-b sm:border-b-0 sm:border-r text-center hidden sm:block">
                          Pakai Sisa Promo
                        </div>
                        <div className="px-3 py-2 text-center hidden sm:block">
                          Ganti Produk
                        </div>
                      </div>

                      {promoExhaustData.exhausted_items.map(
                        (ex: any, idx: number) => {
                          const menuId = String(ex.menu_id);
                          const exhaustedOrderType = ex.order_type || "DINE_IN";
                          const choiceKey = `${menuId}_${exhaustedOrderType}`; // Key unik berdasarkan menu_id + order_type

                          // Cari cart item yang sesuai dengan menu_id DAN order_type
                          const cartItem =
                            cartItems.find(
                              (ci) =>
                                String(ci.id) === menuId &&
                                (ci as any).order_type === exhaustedOrderType,
                            ) ||
                            cartItems.find(
                              (ci) => String(ci.id) === menuId, // Fallback jika tidak ada yang cocok dengan order_type
                            );
                          const requested = Number(ex.requested_qty || 0);
                          const available = Number(ex.available_qty || 0);
                          const basePromoQty = Math.max(
                            0,
                            Math.min(requested, available),
                          );
                          const baseExcessQty = Math.max(
                            0,
                            requested - basePromoQty,
                          );
                          const hasPartialPromo =
                            basePromoQty > 0 && baseExcessQty > 0;
                          const choice =
                            promoExhaustChoices[choiceKey] ||
                            (hasPartialPromo ? "split" : "normal");

                          return (
                            <div
                              key={idx}
                              className="grid grid-cols-1 sm:grid-cols-4 text-xs sm:text-[13px] border-t border-gray-200"
                            >
                              <div className="px-3 py-2 sm:border-r flex flex-col gap-0.5">
                                <div className="font-semibold text-gray-900">
                                  {cartItem?.name || `Produk ${menuId}`}
                                  <span className="ml-2 text-xs text-blue-600 font-normal">
                                    (
                                    {exhaustedOrderType === "TAKE_AWAY"
                                      ? "Take Away"
                                      : "Dine In"}
                                    )
                                  </span>
                                </div>
                                <div className="text-gray-600">
                                  Pembelian: {requested}
                                </div>
                                <div className="text-gray-600">
                                  Tersedia kuota promo: {available}
                                </div>
                              </div>

                              <div className="px-3 py-1 sm:py-2 sm:border-r flex items-center justify-start sm:justify-center">
                                <label className="inline-flex items-center space-x-2 cursor-pointer">
                                  <input
                                    type="radio"
                                    name={`promo-choice-${choiceKey}`}
                                    className="form-radio text-[#1283e3]"
                                    checked={choice === "normal"}
                                    onChange={() =>
                                      setPromoExhaustChoices((prev) => ({
                                        ...prev,
                                        [choiceKey]: "normal",
                                      }))
                                    }
                                  />
                                  <span className="text-xs sm:text-[13px] text-gray-800">
                                    Beli harga normal
                                  </span>
                                </label>
                              </div>

                              {hasPartialPromo ? (
                                <div className="px-3 py-1 sm:py-2 sm:border-r flex items-center justify-start sm:justify-center">
                                  <label className="inline-flex items-center space-x-2 cursor-pointer">
                                    <input
                                      type="radio"
                                      name={`promo-choice-${choiceKey}`}
                                      className="form-radio text-amber-500"
                                      checked={choice === "split"}
                                      onChange={() =>
                                        setPromoExhaustChoices((prev) => ({
                                          ...prev,
                                          [choiceKey]: "split",
                                        }))
                                      }
                                    />
                                    <span className="text-xs sm:text-[13px] text-gray-800">
                                      {`${basePromoQty} Promo, ${baseExcessQty} Normal`}
                                    </span>
                                  </label>
                                </div>
                              ) : (
                                <div className="px-3 py-2 sm:border-r hidden sm:flex items-center justify-center text-xs sm:text-[13px] text-gray-500">
                                  Tidak ada sisa promo
                                </div>
                              )}

                              <div className="px-3 py-1 sm:py-2 flex items-center justify-start sm:justify-center">
                                <label className="inline-flex items-center space-x-2 cursor-pointer">
                                  <input
                                    type="radio"
                                    name={`promo-choice-${choiceKey}`}
                                    className="form-radio text-red-500"
                                    checked={choice === "change"}
                                    onChange={() =>
                                      setPromoExhaustChoices((prev) => ({
                                        ...prev,
                                        [choiceKey]: "change",
                                      }))
                                    }
                                  />
                                  <span className="text-xs sm:text-[13px] text-gray-800">
                                    Ganti Produk
                                  </span>
                                </label>
                              </div>
                            </div>
                          );
                        },
                      )}
                    </div>
                  </div>
                )}

              <div className="flex flex-col sm:flex-row gap-3 mt-4">
                <button
                  onClick={handlePromoExhaustCancelAll}
                  className="flex-1 bg-red-100 text-red-700 text-[14px] sm:text-[15px] font-semibold py-2.5 px-4 rounded-lg hover:bg-red-200 transition-colors"
                >
                  Batalkan Pembelian
                </button>
                <button
                  onClick={() => handlePromoExhaustApplyChoices()}
                  className="flex-1 bg-[#1283e3] text-white text-[14px] sm:text-[15px] font-semibold py-2.5 px-4 rounded-lg hover:bg-[#0f6bb8] transition-colors"
                >
                  Lanjutkan Pembayaran
                </button>
              </div>
            </div>
          </div>
        )}

        {/* PDF STRUK Modal */}
        <SavePDFSrtukModal
          isOpen={showPdfOverlay}
          status={pdfStatus}
          error={pdfError}
          context="ereceipt"
          onClose={() => {
            setIsSharingPdf(false);
            setShowPdfOverlay(false);
          }}
          onRetry={handleGenerateEReceiptPdf}
          onShare={handleShareEReceiptPdf}
          onPreview={handlePreviewEReceiptPdf}
          onDownload={handleDownloadEReceiptPdf}
          isSharing={isSharingPdf}
        />

        {/* 7.1 Print Progress Modal */}
        <PrintProgressModal
          show={showPrintProgress}
          progress={printProgress}
          stage={printStage}
          error={printError ?? undefined}
          onCancel={() => {
            // Set flag batal supaya proses print di tengah jalan benar-benar berhenti
            cancelPrintRef.current = true;
            setShowPrintProgress(false);
          }}
        />

        {/* Stock Warning Modal */}
        {showStockWarningModal && (
          <div
            className={`fixed inset-0 bg-black/50 flex items-center justify-center z-[400] p-4`}
            onClick={() => {
              // Klik overlay hanya menutup untuk mode block; untuk warning biarkan user pilih tombol
              if (stockWarningMode === "block") {
                setShowStockWarningModal(false);

                // Jika ada aksi cancel tertunda (misalnya revert qty input/cart), jalankan.
                const cancelFn = pendingCancelActionRef.current;
                pendingCancelActionRef.current = null;
                cancelFn && cancelFn();

                // Reset juga pending add to cart
                pendingAddToCartRef.current = null;

                // Reset loading state
                setIsAddingToCart(false);

                // Jalankan juga aksi block khusus jika ada.
                const blockFn = pendingBlockActionRef.current;
                pendingBlockActionRef.current = null;
                blockFn && blockFn();
              }
            }}
          >
            <div
              className="bg-white rounded-lg max-w-md w-full p-5 shadow-lg"
              onClick={(e) => e.stopPropagation()}
            >
              <h3 className="text-lg font-semibold text-gray-900 mb-3">
                Peringatan Stok
              </h3>
              <p className="text-sm text-gray-700 mb-4 whitespace-pre-line">
                {stockWarningMessage}
              </p>

              {stockWarningExhaustList.length > 0 && (
                <div className="mb-5 rounded-md border border-amber-200 bg-amber-50 px-3 py-2">
                  <p className="text-xs font-semibold text-amber-800 mb-1">
                    Bahan yang stoknya berpotensi habis jika transaksi ini
                    dilanjutkan:
                  </p>
                  <ul className="space-y-1">
                    {stockWarningExhaustList.map((it, idx) => {
                      const safety = it.safety_stock;
                      const rem = it.remaining;
                      const remainingColor =
                        rem <= 0
                          ? "text-red-600"
                          : safety != null && rem < safety
                            ? "text-amber-600"
                            : "text-green-600";

                      return (
                        <li
                          key={idx}
                          className="text-xs text-amber-900 border-t border-amber-100 first:border-t-0 pt-1 first:pt-0"
                        >
                          <div className="font-semibold">{it.name}</div>
                          <div className="flex flex-wrap gap-x-3 gap-y-0.5 mt-0.5">
                            <span>Qty: {it.current_qty}</span>
                            <span>Penggunaan: {it.usage}</span>
                            <span className={remainingColor}>
                              Sisa: {it.remaining}
                            </span>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}

              {stockWarningMode === "warning" && (
                <div className="flex justify-end space-x-3">
                  <button
                    type="button"
                    className="px-4 py-2 rounded-lg border border-gray-300 text-sm font-semibold text-gray-700 hover:bg-gray-50 cursor-pointer"
                    onClick={() => {
                      setShowStockWarningModal(false);

                      // Batalkan perubahan (misalnya qty input) jika ada.
                      const cancelFn = pendingCancelActionRef.current;
                      pendingCancelActionRef.current = null;
                      cancelFn && cancelFn();

                      // Reset juga pending add to cart
                      pendingAddToCartRef.current = null;

                      // Reset loading state
                      setIsAddingToCart(false);
                    }}
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    className="px-4 py-2 rounded-lg bg-[#1283e3] text-sm font-semibold text-white hover:bg-[#0f6bb8] cursor-pointer"
                    onClick={() => {
                      const fn = pendingAddToCartRef.current;
                      setShowStockWarningModal(false);

                      // Reset pending refs
                      pendingAddToCartRef.current = null;
                      pendingCancelActionRef.current = null;

                      // Setelah user menyetujui warning, aksi cancel tidak dibutuhkan lagi.
                      fn && fn();
                    }}
                  >
                    Ya, Lanjutkan
                  </button>
                </div>
              )}

              {stockWarningMode === "block" && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    className="px-4 py-2 rounded-lg bg-gray-200 text-sm font-semibold text-gray-800 hover:bg-gray-300 cursor-pointer"
                    onClick={() => {
                      setShowStockWarningModal(false);
                      pendingAddToCartRef.current = null;

                      // Untuk block, selalu revert perubahan jika ada.
                      const cancelFn = pendingCancelActionRef.current;
                      pendingCancelActionRef.current = null;
                      cancelFn && cancelFn();

                      const fn = pendingBlockActionRef.current;
                      pendingBlockActionRef.current = null;
                      fn && fn();
                    }}
                  >
                    Tutup
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Draft Page */}
        {showDraftPage && (
          <div
            className={`fixed inset-0 bg-black/50 flex items-center justify-center z-[400] p-4`}
            onClick={() => setShowDraftPage(false)}
          >
            <div
              className="bg-white rounded-lg max-w-4xl w-full max-h-[90vh] overflow-y-auto modal-enter"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="p-4 sm:p-6">
                <div className="flex items-center justify-between mb-4 sm:mb-6">
                  <h3 className="text-md sm:text-xl font-semibold text-gray-900">
                    Draft Pesanan
                  </h3>
                  <div className="flex items-center space-x-2">
                    <button
                      onClick={() => {
                        if (
                          window.confirm(
                            "Hapus semua draft pesanan untuk kasir ini?",
                          )
                        ) {
                          deleteAllDraftsForCurrentUser();
                        }
                      }}
                      className="px-3 py-1.5 bg-red-100 text-red-600 rounded-lg hover:bg-red-200 transition-colors text-xs sm:text-sm font-semibold"
                    >
                      Delete All
                    </button>
                    <button
                      onClick={() => setShowDraftPage(false)}
                      className="text-gray-400 hover:text-red-600"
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
                </div>

                {drafts.length === 0 ? (
                  <div className="text-center py-8">
                    <div className="w-14 sm:w-16 h-14 sm:h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
                      <svg
                        className="w-7 sm:w-8 h-7 sm:h-8 text-gray-400"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                        />
                      </svg>
                    </div>
                    <p className="text-gray-500">Tidak ada draft pesanan</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {drafts.map((draft) => (
                      <div
                        key={draft.id}
                        className="border border-gray-200 rounded-lg p-4 hover:bg-gray-50 transition-colors"
                      >
                        <div className="flex flex-col sm:flex-row text-left sm:items-center justify-between">
                          <div className="flex-none sm:flex-1 mb-2 sm:mb-0 text-left">
                            <div className="flex items-start flex-col space-x-0 sm:space-x-4 mb-2">
                              <div className="flex flex-col mb-2">
                                {/* Waktu */}
                                <span className="text-sm text-gray-500 font-semibold">
                                  Tanggal:
                                </span>
                                <p className="text-sm text-gray-500">
                                  {new Date(draft.timestamp).toLocaleString(
                                    "id-ID",
                                  )}
                                </p>
                              </div>
                              {/* Total */}
                              <div className="flex flex-row gap-2 mb-0 sm:mb-2">
                                <p className="text-sm text-gray-500 font-semibold">
                                  Total:{" "}
                                </p>
                                <p className="text-sm font-semibold text-gray-900">
                                  Rp{" "}
                                  {(draft.cartTotal || 0).toLocaleString("id-ID")}
                                </p>
                              </div>
                              {/* Status / Tempat Terakhir */}
                              <div className="flex flex-row gap-2">
                                <p className="text-sm text-gray-500 font-semibold">
                                  Status:{" "}
                                </p>
                                <p className="text-sm font-semibold text-blue-600">
                                  {draft.paymentStep === "items" &&
                                    "Menambah Item"}
                                  {draft.paymentStep === "cart" && "Keranjang"}
                                  {draft.paymentStep === "pre-payment" &&
                                    "Informasi Pembeli"}
                                  {draft.paymentStep === "payment-method" &&
                                    "Metode Pembayaran"}
                                  {draft.paymentStep === "cash-payment" &&
                                    "Pembayaran Tunai"}
                                </p>
                              </div>
                            </div>
                            {/* Nama item */}
                            <div className="text-sm text-gray-600">
                              <p className="font-semibold">
                                {(draft.cartItems || []).length} item:
                              </p>
                              {(draft.cartItems || [])
                                .slice(0, 2)
                                .map((item: any, index: number) => (
                                  <span key={index}>
                                    {item.quantity}x {item.name}
                                    {index <
                                      Math.min(
                                        (draft.cartItems || []).length,
                                        2,
                                      ) -
                                      1 && ", "}
                                  </span>
                                ))}
                              {(draft.cartItems || []).length > 2 && (
                                <span>
                                  {" "}
                                  dan {(draft.cartItems || []).length - 2} item
                                  lainnya
                                </span>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center space-x-2 pt-2">
                            <button
                              onClick={() => {
                                if (loadDraft(draft.id)) {
                                  setShowDraftPage(false);
                                }
                              }}
                              className="px-3 sm:px-4 py-1.5 sm:py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-xs sm:text-sm font-semibold"
                            >
                              Edit
                            </button>
                            <button
                              onClick={() => {
                                if (window.confirm("Hapus draft ini?")) {
                                  deleteDraft(draft.id);
                                }
                              }}
                              className="px-3 sm:px-4 py-1.5 sm:py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors text-xs sm:text-sm font-semibold"
                            >
                              Hapus
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Save Transaction Progress Modal */}
        <SaveTransactionProgressModal
          show={showSaveTxModal}
          status={saveTxStatus}
          error={saveTxError}
          mode={transactionMode}
          onClose={() => setShowSaveTxModal(false)}
          onRetry={transactionMode === "cancel" ? retryCancelOrder : undefined}
          onBackToPayment={() => {
            setShowSaveTxModal(false);
            if (transactionMode === "cancel") {
              setShowCancelModal(true);
            } else {
              backToPayment();
            }
          }}
        />

        {/* Draft Save Modal */}
        <SaveDraftTransactionModal
          isOpen={showDraftSaveModal}
          status={draftSaveStatus}
          message={draftSaveMessage}
          onClose={closeDraftSaveModal}
          onRetry={retryDraftSave}
        />
      </>
    );
  }
