import React from 'react';

interface CartItemProps {
  item: any;
  index: number;
  products: any[];
  getEffectivePromoPrice: (productId: string, normalPrice: number) => number | null;
  getPromoVariantsForProduct: (productId: string) => any[];
  updateQuantity: (id: string, quantity: number) => void;
  removeFromCart: (id: string, itemType?: string, orderType?: string) => void;
  formatRupiah: (amount: number) => string;
  // Additional props needed for advanced qty functionality
  cartItems: any[];
  setCartItems: (items: any[] | ((prev: any[]) => any[])) => void;
  runStockCheckForMenu: (menuId: string, plannedQty: number, onOk: () => void, options?: any) => Promise<void>;
  cartQtyUpdateInFlightPerMenuRef: React.MutableRefObject<Record<string, boolean>>;
  lastValidQtyPerMenuRef: React.MutableRefObject<Record<string, number>>;
  pendingCartInputQtyRef: React.MutableRefObject<Record<string, number>>;
  pendingCartInputRawRef: React.MutableRefObject<Record<string, string>>;
  setCartInputRevision: (rev: (prev: number) => number) => void;
  setPreserveCartData: (preserve: boolean) => void;
  checkAndSetPreserveCartData: () => void;
}

export const CartItem: React.FC<CartItemProps> = ({
  item,
  index,
  products,
  getEffectivePromoPrice,
  getPromoVariantsForProduct,
  updateQuantity,
  removeFromCart,
  formatRupiah,
  cartItems,
  setCartItems,
  runStockCheckForMenu,
  cartQtyUpdateInFlightPerMenuRef,
  lastValidQtyPerMenuRef,
  pendingCartInputQtyRef,
  pendingCartInputRawRef,
  setCartInputRevision,
  setPreserveCartData,
  checkAndSetPreserveCartData
}) => {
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

  // Helper untuk menghitung global promo quota yang tersedia
  const getGlobalPromoRemaining = () => {
    if (!hasPromo) return undefined;
    
    const variants = getPromoVariantsForProduct(String(item.id));
    const currentPromoId = (item as any).menu_promo_id ?? null;
    const variant = variants.find(
      (v) => String(v.menu_promo_id) === String(currentPromoId || "")
    );

    if (!variant) return undefined;
    
    const totalQuota = variant.remaining != null 
      ? Number(variant.remaining) 
      : (variant.qty != null ? Number(variant.qty) - (variant.used_qty != null ? Number(variant.used_qty) : 0) : undefined);
    
    if (totalQuota === undefined || !Number.isFinite(totalQuota)) {
      return undefined;
    }
    
    // Hitung total quantity yang sudah digunakan di cart untuk promo ini (semua order type)
    const usedQty = cartItems
      .filter((cartItem) => {
        const itemPromoId = (cartItem as any).menu_promo_id || "";
        
        return (
          String(cartItem.id) === String(item.id) &&
          itemPromoId === String(currentPromoId || "") &&
          (cartItem as any).promoType === "PROMO"
        );
      })
      .reduce((sum, cartItem) => sum + (Number(cartItem.quantity) || 0), 0);
    
    return Math.max(0, totalQuota - usedQty);
  };

  // Hitung quota per-variant untuk pesan batas promo
  let quota = 0;
  if (hasPromo) {
    const globalRemaining = getGlobalPromoRemaining();
    quota = globalRemaining !== undefined ? globalRemaining : 0;
  }

  return (
    <div className="flex flex-col border border-gray-200 bg-white rounded-lg">
      {(() => {
        const product = products.find(
          (p) => String(p.id) === String(item.id)
        );
        const normalPrice = Number(
          product?.price ?? item.price ?? 0
        );
        const itemPromoType = (item as any).promoType || "normal";
        const rawItemPromoPrice = (item as any).promo_price;
        const promoPrice =
          itemPromoType === "promo"
            ? rawItemPromoPrice != null
              ? Number(rawItemPromoPrice)
              : getEffectivePromoPrice(
                  String(item.id),
                  normalPrice
                )
            : null;
        const hasPromo =
          itemPromoType === "promo" &&
          promoPrice != null &&
          promoPrice < normalPrice;
        const qty = Number(item.quantity || 0);

        // Hitung quota per-variant untuk pesan batas promo
        let quota = 0;
        if (itemPromoType === "promo") {
          const variants = getPromoVariantsForProduct(
            String(item.id)
          );
          const currentPromoId =
            (item as any).menu_promo_id ?? null;
          const v = variants.find(
            (vv) =>
              String(vv.menu_promo_id) ===
              String(currentPromoId || "")
          );

          if (v) {
            const baseQty =
              v.qty != null ? Number(v.qty) : undefined;
            const used =
              v.used_qty != null ? Number(v.used_qty) : 0;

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

            if (
              rem !== undefined &&
              Number.isFinite(rem) &&
              rem > 0
            ) {
              quota = rem;
            }
          }
        }

        if (hasPromo && quota > 0) {
          return (
            <p className="mt-1 text-xs text-gray-800 text-center p-2">
              Batas Pembelian Promo ini hanya sampai {quota} Produk!
            </p>
          );
        }
        return null;
      })()}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-6 p-4">
        <div className="flex-1 border-b border-gray-600 sm:border-none pb-3 sm:pb-0">
          <h4 className="text-md font-semibold text-gray-900">
            {item.name}
          </h4>
          <div className="text-[14px]">
            {(() => {
              const product = products.find(
                (p) => String(p.id) === String(item.id)
              );
              const normalPrice = Number(
                product?.price ?? item.price ?? 0
              );
              const itemPromoType = (item as any).promoType || "normal";
              const rawItemPromoPrice = (item as any).promo_price;
              const promoPrice =
                itemPromoType === "promo"
                  ? rawItemPromoPrice != null
                    ? Number(rawItemPromoPrice)
                    : getEffectivePromoPrice(
                        String(item.id),
                        normalPrice
                      )
                  : null;
              const hasPromo =
                itemPromoType === "promo" &&
                promoPrice != null &&
                promoPrice < normalPrice;
              const qty = Number(item.quantity || 0);

              if (hasPromo) {
                // Kuota promo per-variant untuk menghitung promoQty
                let quota = 0;
                const variants = getPromoVariantsForProduct(
                  String(item.id)
                );
                const currentPromoId =
                  (item as any).menu_promo_id ?? null;
                const v = variants.find(
                  (vv) =>
                    String(vv.menu_promo_id) ===
                    String(currentPromoId || "")
                );

                if (v) {
                  const baseQty =
                    v.qty != null ? Number(v.qty) : undefined;
                  const used =
                    v.used_qty != null ? Number(v.used_qty) : 0;

                  let rem: number | undefined;
                  // Prioritas: gunakan remaining jika tersedia
                  if (v.remaining != null) {
                    rem = Number(v.remaining);
                  } else if (
                    baseQty !== undefined &&
                    Number.isFinite(baseQty) &&
                    baseQty > 0
                  ) {
                    rem =
                      baseQty - (Number.isFinite(used) ? used : 0);
                  }

                  if (
                    rem !== undefined &&
                    Number.isFinite(rem) &&
                    rem > 0
                  ) {
                    quota = rem;
                  }
                }

                const promoQty = Math.min(quota, qty);
                const normalQty = Math.max(0, qty - promoQty);
                const totalNormal = normalPrice * qty;
                const totalAfter =
                  promoPrice! * promoQty +
                  normalPrice * normalQty;
                const unitDiscount =
                  normalPrice - promoPrice!;
                const discountTotal =
                  Math.max(0, unitDiscount) * promoQty;
                const totalPromoVisual =
                  promoPrice! * promoQty;

                // Versi Promo
                return (
                  <div className="space-y-0.5">
                    {/* Baris Diskon: selisih harga normal - promo per item x qty promo */}
                    <p className="text-[14px] text-gray-800">
                      <span className="text-yellow-600 font-semibold">
                        Rp.
                        {Number(normalPrice - promoPrice!)
                          .toLocaleString("id-ID")}
                      </span>{" "}
                      <span className="text-gray-800">
                        <span className="font-medium">
                          x {promoQty}
                        </span>{" "}
                        <span className="font-semibold">
                          (Diskon)
                        </span>
                      </span>
                    </p>
                  </div>
                );
              }

              // Versi Normal
              return (
                <>
                  <span className="text-[14px] text-blue-600 font-semibold">
                    Rp{formatRupiah(normalPrice)}
                  </span>{" "}
                  <span className="text-[14px] text-gray-800 font-medium">
                    x {item.quantity}
                  </span>
                </>
              );
            })()}
          </div>
        </div>

        <div className="flex flex-row justify-between w-full sm:w-auto text-center px-0 sm:px-2">
          {/* Fitur Qty */}
          <div className="flex items-center justify-start sm:justify-center space-x-1 text-gray-600 font-semibold">
            {(() => {
              const isPromo = (item as any).item_type === "PROMO";
              
              // Hitung global quota secara real-time di dalam scope
              const getRealTimeGlobalRemaining = () => {
                if (!isPromo) return undefined;
                
                const variants = getPromoVariantsForProduct(String(item.id));
                const currentPromoId = (item as any).menu_promo_id ?? null;
                const variant = variants.find(
                  (v) => String(v.menu_promo_id) === String(currentPromoId || "")
                );

                if (!variant) return undefined;
                
                const totalQuota = variant.remaining != null 
                  ? Number(variant.remaining) 
                  : (variant.qty != null ? Number(variant.qty) - (variant.used_qty != null ? Number(variant.used_qty) : 0) : undefined);
                
                if (totalQuota === undefined || !Number.isFinite(totalQuota)) {
                  return undefined;
                }
                
                // Hitung total quantity yang sudah digunakan di cart untuk promo ini (semua order type)
                const usedQty = cartItems
                  .filter((cartItem) => {
                    const itemPromoId = (cartItem as any).menu_promo_id || "";
                    
                    return (
                      String(cartItem.id) === String(item.id) &&
                      itemPromoId === String(currentPromoId || "") &&
                      (cartItem as any).item_type === "PROMO"  // ← Gunakan item_type bukan promoType
                    );
                  })
                  .reduce((sum, cartItem) => sum + (Number(cartItem.quantity) || 0), 0);
                
                return Math.max(0, totalQuota - usedQty);
              };

              // Hitung available quota untuk item ini (setelah mengurangi quantity dari order type lain)
              const getAvailableForThisItem = () => {
                if (!isPromo) return undefined;
                
                const variants = getPromoVariantsForProduct(String(item.id));
                const currentPromoId = (item as any).menu_promo_id ?? null;
                const variant = variants.find(
                  (v) => String(v.menu_promo_id) === String(currentPromoId || "")
                );

                if (!variant) return undefined;
                
                const totalQuota = variant.remaining != null 
                  ? Number(variant.remaining) 
                  : (variant.qty != null ? Number(variant.qty) - (variant.used_qty != null ? Number(variant.used_qty) : 0) : undefined);
                
                if (totalQuota === undefined || !Number.isFinite(totalQuota)) {
                  return undefined;
                }
                
                // Hitung quantity dari order type LAIN untuk promo yang sama
                const currentOrderType = (item as any).order_type || "DINE_IN";
                const otherOrderTypeQty = cartItems
                  .filter((cartItem) => {
                    const itemPromoId = (cartItem as any).menu_promo_id || "";
                    const itemOrderType = (cartItem as any).order_type || "DINE_IN";
                    
                    return (
                      String(cartItem.id) === String(item.id) &&
                      itemPromoId === String(currentPromoId || "") &&
                      (cartItem as any).item_type === "PROMO" &&  // ← Gunakan item_type bukan promoType
                      itemOrderType !== currentOrderType
                    );
                  })
                  .reduce((sum, cartItem) => sum + (Number(cartItem.quantity) || 0), 0);
                
                const availableQty = Math.max(0, totalQuota - otherOrderTypeQty);
                
                // Debug detail
                // console.log('getAvailableForThisItem Debug:', {
                //   itemName: item.name,
                //   currentOrderType,
                //   totalQuota,
                //   otherOrderTypeQty,
                //   availableQty
                // });
                
                return availableQty;
              };
              
              let maxQty: number | undefined;
              if (isPromo) {
                maxQty = getAvailableForThisItem();
                // Debug: log untuk memastikan perhitungan benar
                // console.log('CartItem Debug:', {
                //   itemName: item.name,
                //   orderType: (item as any).order_type,
                //   promoId: (item as any).menu_promo_id,
                //   maxQty,
                //   currentQty: item.quantity
                // });
              }

              const clampToMax = (val: number) => {
                if (
                  maxQty !== undefined &&
                  Number.isFinite(maxQty) &&
                  maxQty > 0
                ) {
                  return Math.min(val, maxQty);
                }
                return val;
              };

              const isAtMax =
                maxQty !== undefined &&
                Number.isFinite(maxQty) &&
                maxQty > 0 &&
                (() => {
                  // Hitung total quantity untuk promo ini (semua order type)
                  const currentPromoId = (item as any).menu_promo_id || "";
                  const totalPromoQty = cartItems
                    .filter((cartItem) => {
                      const itemPromoId = (cartItem as any).menu_promo_id || "";
                      return (
                        String(cartItem.id) === String(item.id) &&
                        itemPromoId === currentPromoId &&
                        (cartItem as any).item_type === "PROMO"  // ← Gunakan item_type bukan promoType
                      );
                    })
                    .reduce((sum, cartItem) => sum + (Number(cartItem.quantity) || 0), 0);
                  
                  // Hitung total quota dari variant
                  const variants = getPromoVariantsForProduct(String(item.id));
                  const variant = variants.find(
                    (v) => String(v.menu_promo_id) === String(currentPromoId || "")
                  );
                  const totalQuota = variant?.remaining != null 
                    ? Number(variant.remaining) 
                    : (variant?.qty != null ? Number(variant.qty) - (variant?.used_qty != null ? Number(variant.used_qty) : 0) : undefined);
                  
                  return totalQuota !== undefined && totalPromoQty >= totalQuota;
                })();

              const menuId = String(item.id);
              // Kunci khusus per-baris cart: bedakan normal vs promo dan order_type
              const cartLineKey = `${String(item.id)}|${
                (item as any).promoType || "normal"
              }|${(item as any).menu_promo_id ?? ""}|${(item as any).order_type || "DINE_IN"}`;
              
              // Key untuk stock check (gabungan semua order_type dan variant untuk stock sistem)
              const stockCheckKey = menuId;

              const applyQtyToCart = (newQty: number) => {
                setCartItems((prev) =>
                  prev.map((cartItem: any) => {
                    if (cartItem !== item) return cartItem;
                    const nextQty = clampToMax(
                      newQty <= 0 ? 0 : newQty
                    );
                    return {
                      ...cartItem,
                      quantity: nextQty,
                      totalPrice: cartItem.price * nextQty,
                    };
                  })
                );

                // Setiap kali qty benar-benar di-commit (baik dari input maupun +/-),
                // buang draft (numeric & raw) untuk baris ini agar input selalu
                // mengikuti qty terbaru dari state.
                delete pendingCartInputQtyRef.current[cartLineKey];
                delete pendingCartInputRawRef.current[cartLineKey];
              };

              const handleDecrease = async () => {
                const currentQtyForThis = Number(item.quantity || 0) || 0;

                // Jika qty 1 atau kurang, tetap gunakan logika hapus seperti sebelumnya
                if (currentQtyForThis <= 1) {
                  const orderType = (item as any).order_type || "DINE_IN";
                  const itemType = (item as any).item_type || "NORMAL";
                  const orderTypeDisplay = orderType === "DINE_IN" ? "Dine In" : "Take Away";
                  const itemTypeDisplay = itemType === "NORMAL" ? "Normal" : "Promo";
                  
                  const ok = window.confirm(
                    `Apakah Anda yakin ingin menghapus pesanan ${orderTypeDisplay} tipe ${itemTypeDisplay} dari ${item.name}?`
                  );
                  if (!ok) return;
                  setCartItems((prev) => {
                    const newItems = prev.filter((cartItem) => {
                      const isSameItem = 
                        String(cartItem.id) === String(item.id) &&
                        (cartItem as any).item_type === (item as any).item_type &&
                        (cartItem as any).order_type === (item as any).order_type;
                      return !isSameItem;
                    });
                    
                    // Jika ini adalah produk terakhir dan keranjang akan kosong, cek kondisi untuk preserve cart data
                    if (newItems.length === 0 && prev.length > 0) {
                      // Cek kondisi untuk preserve cart data
                      checkAndSetPreserveCartData();
                    }
                    
                    return newItems;
                  });
                  return;
                }

                if (!menuId) return;

                // Hindari beberapa request paralel untuk menu yang sama
                if (cartQtyUpdateInFlightPerMenuRef.current[stockCheckKey]) {
                  return;
                }

                const proposedQtyForThis = clampToMax(currentQtyForThis - 1);

                // Hanya hitung untuk order_type yang sama
                const currentOrderType = (item as any).order_type || "DINE_IN";
                const totalPlannedForMenu = cartItems
                  .filter((ci: any) => 
                    String(ci.id) === menuId && 
                    ((ci as any).order_type || "DINE_IN") === currentOrderType
                  )
                  .reduce((sum: number, ci: any) => {
                    const base = Number(ci.quantity || 0) || 0;
                    if (ci === item) {
                      return sum + proposedQtyForThis;
                    }
                    return sum + base;
                  }, 0);

                if (totalPlannedForMenu <= 0) {
                  return;
                }

                cartQtyUpdateInFlightPerMenuRef.current[stockCheckKey] = true;
                try {
                  await runStockCheckForMenu(
                    stockCheckKey,
                    totalPlannedForMenu,
                    () => {
                      applyQtyToCart(proposedQtyForThis);
                      lastValidQtyPerMenuRef.current[stockCheckKey] =
                        totalPlannedForMenu;
                    },
                    { order_type: (item as any).order_type || "DINE_IN" }
                  );
                } finally {
                  cartQtyUpdateInFlightPerMenuRef.current[stockCheckKey] = false;
                }
              };

              const handleIncrease = async () => {
                if (isAtMax) return;
                if (!menuId) return;

                // Hindari beberapa request paralel untuk menu yang sama
                if (cartQtyUpdateInFlightPerMenuRef.current[stockCheckKey]) {
                  return;
                }

                const currentQtyForThis = Number(item.quantity || 0) || 0;
                const proposedQtyForThis = clampToMax(currentQtyForThis + 1);

                // Hanya hitung untuk order_type yang sama
                const currentOrderType = (item as any).order_type || "DINE_IN";
                const totalPlannedForMenu = cartItems
                  .filter((ci: any) => 
                    String(ci.id) === menuId && 
                    ((ci as any).order_type || "DINE_IN") === currentOrderType
                  )
                  .reduce((sum: number, ci: any) => {
                    const base = Number(ci.quantity || 0) || 0;
                    if (ci === item) {
                      return sum + proposedQtyForThis;
                    }
                    return sum + base;
                  }, 0);

                if (
                  typeof lastValidQtyPerMenuRef.current[stockCheckKey] !==
                  "number"
                ) {
                  const currentTotalForMenu = cartItems
                    .filter((ci: any) => 
                      String(ci.id) === menuId && 
                      ((ci as any).order_type || "DINE_IN") === currentOrderType
                    )
                    .reduce(
                      (sum: number, ci: any) =>
                        sum + (Number(ci.quantity || 0) || 0),
                      0
                    );
                  lastValidQtyPerMenuRef.current[stockCheckKey] =
                    currentTotalForMenu;
                }

                cartQtyUpdateInFlightPerMenuRef.current[stockCheckKey] = true;
                try {
                  await runStockCheckForMenu(
                    stockCheckKey,
                    totalPlannedForMenu,
                    () => {
                      applyQtyToCart(proposedQtyForThis);
                      lastValidQtyPerMenuRef.current[stockCheckKey] =
                        totalPlannedForMenu;
                    },
                    { order_type: (item as any).order_type || "DINE_IN" }
                  );
                } finally {
                  cartQtyUpdateInFlightPerMenuRef.current[stockCheckKey] = false;
                }
              };

              const handleInputCommit = async () => {
                const menuIdLocal = String(item.id);
                if (!menuIdLocal) return;

                const currentQty = Number(item.quantity || 0) || 0;
                const draftQty = pendingCartInputQtyRef.current[cartLineKey];

                // Jika tidak ada draft, atau draft sama dengan qty sekarang, tidak perlu cek stok
                if (
                  typeof draftQty !== "number" ||
                  draftQty === currentQty
                ) {
                  // Kembalikan tampilan input ke qty sebelumnya dan abaikan cek stok.
                  applyQtyToCart(currentQty);
                  return;
                }

                // Normalisasi draft ke batas promo jika perlu
                const desiredQty = clampToMax(draftQty <= 0 ? 0 : draftQty);

                // Bangun totalPlannedForMenu dengan mengganti qty baris ini ke desiredQty
                // Hanya hitung untuk order_type yang sama
                const currentOrderType = (item as any).order_type || "DINE_IN";
                const totalPlannedForMenu = cartItems
                  .filter((ci: any) => 
                    String(ci.id) === menuIdLocal && 
                    ((ci as any).order_type || "DINE_IN") === currentOrderType
                  )
                  .reduce((sum: number, ci: any) => {
                    const base = Number(ci.quantity || 0) || 0;
                    if (ci === item) {
                      return sum + desiredQty;
                    }
                    return sum + base;
                  }, 0);

                if (totalPlannedForMenu <= 0) {
                  // Jika hasil total <= 0, perlakukan seperti revert
                  pendingCartInputQtyRef.current[cartLineKey] = currentQty;
                  applyQtyToCart(currentQty);
                  return;
                }

                if (cartQtyUpdateInFlightPerMenuRef.current[stockCheckKey]) {
                  return;
                }

                cartQtyUpdateInFlightPerMenuRef.current[stockCheckKey] = true;
                try {
                  await runStockCheckForMenu(
                    stockCheckKey,
                    totalPlannedForMenu,
                    () => {
                      // Jika OK / warning disetujui, commit draft ke cart
                      applyQtyToCart(desiredQty);
                      lastValidQtyPerMenuRef.current[stockCheckKey] =
                        totalPlannedForMenu;
                    },
                    {
                      order_type: (item as any).order_type || "DINE_IN",
                      onCancel: () => {
                        pendingCartInputQtyRef.current[cartLineKey] = currentQty;
                        applyQtyToCart(currentQty);
                      },
                    }
                  );
                } finally {
                  cartQtyUpdateInFlightPerMenuRef.current[stockCheckKey] =
                    false;
                }
              };

              const displayValue = (() => {
                // Jika user sedang mengedit, selalu utamakan raw text yang terakhir diketik.
                const raw = pendingCartInputRawRef.current[cartLineKey];
                if (typeof raw === "string") {
                  return raw;
                }

                // Jika tidak ada raw, gunakan qty numeric (draft atau state) sebagai fallback.
                const draft =
                  typeof pendingCartInputQtyRef.current[cartLineKey] ===
                  "number"
                    ? pendingCartInputQtyRef.current[cartLineKey]
                    : undefined;
                const effectiveQty =
                  typeof draft === "number" ? draft : item.quantity || 0;
                return effectiveQty && effectiveQty > 0
                  ? String(effectiveQty)
                  : "";
              })();
              const charLen = displayValue.length || 1;

              return (
                <>
                  <button
                    onClick={handleDecrease}
                    className="w-6 sm:w-8 h-6 sm:h-8 rounded-full bg-gray-100 flex items-center justify-center hover:bg-gray-200 cursor-pointer"
                  >
                    -
                  </button>
                  <input
                    type="text"
                    inputMode="numeric"
                    className="text-center border border-gray-300 rounded text-sm sm:text-base text-gray-800 px-1"
                    style={{
                      minWidth: "3ch",
                      width: `${charLen + 2}ch`,
                    }}
                    value={displayValue}
                    onChange={(e) => {
                      const raw = e.target.value ?? "";
                      const digits = raw.replace(/\D+/g, "");

                      // Simpan raw apa adanya agar user bisa melihat apa yang sedang diketik
                      // (termasuk sementara kosong).
                      pendingCartInputRawRef.current[cartLineKey] = raw;

                      if (!digits) {
                        // Tidak ada angka valid: hapus draft numeric, biarkan raw saja.
                        delete pendingCartInputQtyRef.current[cartLineKey];
                        setCartInputRevision((prev: number) => prev + 1);
                        return;
                      }

                      const val = parseInt(digits, 10);
                      if (!Number.isFinite(val) || val < 0) {
                        delete pendingCartInputQtyRef.current[cartLineKey];
                        setCartInputRevision((prev: number) => prev + 1);
                        return;
                      }

                      // Jika val = 0, tampilkan konfirmasi hapus
                      if (val === 0) {
                        // Tampilkan konfirmasi dulu, jangan update input
                        const orderType = (item as any).order_type || "DINE_IN";
                        const itemType = (item as any).item_type || "NORMAL";
                        const orderTypeDisplay = orderType === "DINE_IN" ? "Dine In" : "Take Away";
                        const itemTypeDisplay = itemType === "NORMAL" ? "Normal" : "Promo";
                        
                        const ok = window.confirm(
                          `Apakah Anda yakin ingin menghapus pesanan ${orderTypeDisplay} tipe ${itemTypeDisplay} dari ${item.name}?`
                        );
                        if (ok) {
                          // Update input ke 0, lalu hapus
                          pendingCartInputQtyRef.current[cartLineKey] = val;
                          setCartInputRevision((prev: number) => prev + 1);
                          removeFromCart(item.id, (item as any).item_type, (item as any).order_type);
                        } else {
                          // Cancel: kembali ke quantity semula
                          delete pendingCartInputRawRef.current[cartLineKey];
                          delete pendingCartInputQtyRef.current[cartLineKey];
                          setCartInputRevision((prev: number) => prev + 1);
                        }
                        return;
                      }

                      pendingCartInputQtyRef.current[cartLineKey] = clampToMax(val);
                      setCartInputRevision((prev: number) => prev + 1);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        // Gunakan blur sebagai satu-satunya titik commit,
                        // supaya tidak ada double fetch (Enter + blur).
                        (e.currentTarget as HTMLInputElement).blur();
                      }
                    }}
                    onBlur={async () => {
                      await handleInputCommit();
                    }}
                    // Tambahkan validasi max untuk mencegah input melebihi quota
                    onInput={(e) => {
                      const inputVal = parseInt(e.currentTarget.value) || 0;
                      if (maxQty !== undefined && Number.isFinite(maxQty) && maxQty > 0 && inputVal > maxQty) {
                        e.currentTarget.value = String(maxQty);
                      }
                    }}
                  />
                  <button
                    disabled={isAtMax}
                    onClick={handleIncrease}
                    className={`w-6 sm:w-8 h-6 sm:h-8 rounded-full flex items-center justify-center ${
                      isAtMax
                        ? "bg-gray-100 text-gray-400 cursor-not-allowed"
                        : "bg-gray-100 hover:bg-gray-200 cursor-pointer"
                    }`}
                  >
                    +
                  </button>
                </>
              );
            })()}
          </div>

          {/* Hapus Per Produk */}
          <div className="block sm:hidden">
            <button
              onClick={() => {
                const orderType = (item as any).order_type || "DINE_IN";
                const itemType = (item as any).item_type || "NORMAL";
                const orderTypeDisplay = orderType === "DINE_IN" ? "Dine In" : "Take Away";
                const itemTypeDisplay = itemType === "NORMAL" ? "Normal" : "Promo";
                
                const ok = window.confirm(
                  `Apakah Anda yakin ingin menghapus pesanan ${orderTypeDisplay} tipe ${itemTypeDisplay} dari ${item.name}?`
                );
                if (ok) {
                  // Hapus item spesifik berdasarkan id + item_type + order_type
                  removeFromCart(item.id, (item as any).item_type, (item as any).order_type);
                }
              }}
              className="text-red-500 hover:text-red-700 p-2 cursor-pointer"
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
                  d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                />
              </svg>
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between w-full sm:w-auto">
          {/* Subtotal Per Produk Nya */}
          <div className="sm:block flex flex-row justify-between text-center sm:text-right w-full sm:w-auto mt-1 sm:mt-0 border-t border-gray-600 sm:border-none pt-2 sm:pt-0">
            <p className="font-semibold text-gray-900 block sm:hidden">
              Subtotal:
            </p>

            <div className="font-medium text-gray-900 text-right">
              {(() => {
                const product = products.find(
                  (p) => String(p.id) === String(item.id)
                );
                const normalPrice = Number(
                  product?.price ?? item.price ?? 0
                );
                const itemPromoType = (item as any).promoType || "normal";
                const rawItemPromoPrice = (item as any).promo_price;
                const promoPrice =
                  itemPromoType === "promo"
                    ? rawItemPromoPrice != null
                      ? Number(rawItemPromoPrice)
                      : getEffectivePromoPrice(
                          String(item.id),
                          normalPrice
                        )
                    : null;
                const hasPromo =
                  itemPromoType === "promo" &&
                  promoPrice != null &&
                  promoPrice < normalPrice;
                const qty = Number(item.quantity || 0);

                if (hasPromo) {
                  // Kuota promo per-variant untuk subtotal per-item
                  let quota = 0;
                  const variants = getPromoVariantsForProduct(
                    String(item.id)
                  );
                  const currentPromoId =
                    (item as any).menu_promo_id ?? null;
                  const v = variants.find(
                    (vv) =>
                      String(vv.menu_promo_id) ===
                      String(currentPromoId || "")
                  );

                  if (v) {
                    const baseQty =
                      v.qty != null ? Number(v.qty) : undefined;
                    const used =
                      v.used_qty != null ? Number(v.used_qty) : 0;

                    let rem: number | undefined;
                    if (
                      baseQty !== undefined &&
                      Number.isFinite(baseQty) &&
                      baseQty > 0
                    ) {
                      rem =
                        baseQty - (Number.isFinite(used) ? used : 0);
                    } else if (v.remaining != null) {
                      rem = Number(v.remaining);
                    }

                    if (
                      rem !== undefined &&
                      Number.isFinite(rem) &&
                      rem > 0
                    ) {
                      quota = rem;
                    }
                  }

                  const promoQty = Math.min(quota, qty);
                  const normalQty = Math.max(0, qty - promoQty);
                  const subtotalNormal = normalPrice * qty;
                  const subtotalAfter =
                    promoPrice! * promoQty +
                    normalPrice * normalQty;
                  const subtotalPromoVisual =
                    promoPrice! * promoQty;
                  const subtotalDiscount = Math.max(
                    0,
                    subtotalNormal - subtotalPromoVisual
                  );

                  // Debug: lihat nilai per-item promo di cart
                  // console.log("[PROMO ITEM DEBUG]", {
                  //   itemName: item.name,
                  //   itemId: item.id,
                  //   qty,
                  //   promoQty,
                  //   normalQty,
                  //   normalPrice,
                  //   promoPrice,
                  //   subtotalNormal,
                  //   subtotalPromoVisual,
                  //   subtotalAfter,
                  //   subtotalDiscount,
                  // });

                  // Sub Versi promo
                  return (
                    <div className="space-y-0.5">
                      {/* Baris 1: Total harga normal */}
                      <p className="text-sm sm:text-base text-gray-900">
                        Rp{" "}
                        {Number(subtotalNormal).toLocaleString(
                          "id-ID"
                        )}
                      </p>

                      {/* Baris 2: Total promo visual (promo_price x qty) */}
                      <p className="text-sm sm:text-base text-red-500">
                        Rp{" "}
                        {Number(
                          subtotalPromoVisual
                        ).toLocaleString("id-ID")}
                      </p>

                      {/* Baris 3: Separator visual */}
                      <div className="border-t border-dashed border-gray-300 my-0.5" />

                      {/* Baris 4: Total normal dicoret */}
                      <p className="text-sm sm:text-base text-gray-500 line-through">
                        Rp{" "}
                        {Number(subtotalNormal).toLocaleString(
                          "id-ID"
                        )}
                      </p>

                      {/* Baris 5: Diskon gabungan */}
                      <p className="text-sm sm:text-base text-gray-900 font-semibold">
                        Rp{" "}
                        {Number(
                          subtotalDiscount
                        ).toLocaleString("id-ID")}
                      </p>
                    </div>
                  );
                }

                // Sub versi Normal
                const fallback =
                  item.totalPrice || item.price * item.quantity;
                return (
                  <p className="text-gray-900 font-semibold">
                    Rp {formatRupiah(fallback)}
                  </p>
                );
              })()}
            </div>
          </div>

          {/* Hapus Per Produk */}
          <button
            onClick={() => {
              const orderType = (item as any).order_type || "DINE_IN";
              const itemType = (item as any).item_type || "NORMAL";
              const orderTypeDisplay = orderType === "DINE_IN" ? "Dine In" : "Take Away";
              const itemTypeDisplay = itemType === "NORMAL" ? "Normal" : "Promo";
              
              const ok = window.confirm(
                `Apakah Anda yakin ingin menghapus pesanan ${orderTypeDisplay} tipe ${itemTypeDisplay} dari ${item.name}?`
              );
              if (ok) {
                // Hapus item spesifik berdasarkan id + item_type + order_type
                removeFromCart(item.id, (item as any).item_type, (item as any).order_type);
              }
            }}
            className="hidden sm:block text-red-500 hover:text-red-700 p-2 ml-2 cursor-pointer"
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
                d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
              />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
}; 
