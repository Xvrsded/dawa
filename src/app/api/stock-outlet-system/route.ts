import { NextRequest, NextResponse } from "next/server";
import { getPool } from "@/lib/database";
import {
  readAuthFromRequestPerUserAsync,
  getOutletIdForUser,
} from "@/lib/auth";

type SingleMenuCheck = {
  menu_id: string;
  qty: number;
};

type CheckRequestBody =
  | {
      mode: "check";
      // Bentuk lama: satu menu saja
      menu_id: string;
      qty: number;
      order_type: "DINE_IN" | "TAKE_AWAY"; // Tambahkan order_type
      // Opsional: menu yang sedang difokuskan (untuk warning/block per produk)
      focus_menu_id?: string;
      // Opsional: filter item types yang akan di-include
      include_item_types?: ("RAW_MATERIAL" | "PACKAGING")[];
      // Opsional: filter item types yang akan di-exclude
      exclude_item_types?: ("RAW_MATERIAL" | "PACKAGING")[];
      // Opsional: custom quantities untuk specific items (overrides recipe qty)
      custom_quantities?: Array<{
        item_id: string;
        qty: number;
      }>;
    }
  | {
      mode: "check";
      // Bentuk baru: beberapa menu sekaligus dengan qty masing-masing
      menus: Array<{
        menu_id: string;
        qty: number;
        order_type: "DINE_IN" | "TAKE_AWAY"; // Tambahkan order_type
      }>;
      // Opsional: menu yang sedang difokuskan (untuk warning/block per produk)
      focus_menu_id?: string;
      // Opsional: filter item types yang akan di-include
      include_item_types?: ("RAW_MATERIAL" | "PACKAGING")[];
      // Opsional: filter item types yang akan di-exclude
      exclude_item_types?: ("RAW_MATERIAL" | "PACKAGING")[];
      // Opsional: custom quantities untuk specific items (overrides recipe qty)
      custom_quantities?: Array<{
        item_id: string;
        qty: number;
      }>;
    };

type AdjustChange = {
  outlet_id: string;
  item_id: string;
  delta_qty: number;
};

type AdjustRequestBody = {
  mode: "adjust";
  changes: AdjustChange[];
};

type RequestBody = CheckRequestBody | AdjustRequestBody;

function parseRecipeQty(value: unknown): number {
  if (value == null) return 0;
  if (typeof value === "number") return Number.isFinite(value) ? value : 0;
  if (typeof value === "string") {
    const normalized = value.trim().replace(/,/g, ".");
    const n = Number.parseFloat(normalized);
    return Number.isFinite(n) ? n : 0;
  }
  const n = Number(value as any);
  return Number.isFinite(n) ? n : 0;
}

export async function POST(req: NextRequest) {
  try {
    const pool = getPool();
    const body = (await req.json()) as RequestBody;

    if (!body || typeof body !== "object" || !("mode" in body)) {
      return NextResponse.json(
        { success: false, message: "Invalid request body" },
        { status: 400 }
      );
    }

    if (body.mode === "check") {
      return await handleCheck(req, pool, body as CheckRequestBody);
    }

    if (body.mode === "adjust") {
      return await handleAdjust(pool, body as AdjustRequestBody);
    }

    return NextResponse.json(
      { success: false, message: "Unsupported mode" },
      { status: 400 }
    );
  } catch (err: any) {
    console.error("stock-outlet-system error:", err);
    console.error("Stack trace:", err?.stack); // Added stack trace log
    return NextResponse.json(
      { success: false, message: String(err?.message || err) },
      { status: 500 }
    );
  }
}

async function handleCheck(
  req: NextRequest,
  pool: ReturnType<typeof getPool>,
  body: CheckRequestBody
) {
  console.log("DEBUG: handleCheck started", { body }); 
  
  // Auto-migration: Ensure safety_stock column exists
  try {
    await pool.query(
      `ALTER TABLE item ADD COLUMN IF NOT EXISTS safety_stock NUMERIC DEFAULT 0`
    );
  } catch (err) {
    console.warn("Auto-migration for safety_stock failed:", err);
  }

  // Normalisasi input: dukung request lama (menu_id + qty) dan baru (menus[])
  let menus: Array<{
    menu_id: string;
    qty: number;
    order_type: "DINE_IN" | "TAKE_AWAY";
  }> = [];

  const focusMenuIdRaw =
    "focus_menu_id" in body && (body as any).focus_menu_id
      ? String((body as any).focus_menu_id)
      : "menu_id" in body && (body as any).menu_id
      ? String((body as any).menu_id)
      : null;
  const focusMenuId = focusMenuIdRaw && focusMenuIdRaw.length > 0
    ? focusMenuIdRaw
    : null;

  // Extract custom_quantities if provided
  const customQuantities = ("custom_quantities" in body && Array.isArray(body.custom_quantities))
    ? body.custom_quantities.map(cq => ({
        item_id: String(cq.item_id),
        qty: Number(cq.qty || 0)
      })).filter(cq => cq.item_id && Number.isFinite(cq.qty) && cq.qty > 0)
    : [];

  // Create a map for quick lookup of custom quantities
  const customQtyMap = new Map<string, number>();
  for (const cq of customQuantities) {
    customQtyMap.set(cq.item_id, cq.qty);
  }

  if ("menus" in body && Array.isArray(body.menus) && body.menus.length > 0) {
    menus = body.menus
      .map((m) => ({
        menu_id: String(m.menu_id),
        qty: Number(m.qty || 0),
        order_type: String(m.order_type || "DINE_IN") as "DINE_IN" | "TAKE_AWAY",
      }))
      .filter((m) => m.menu_id && Number.isFinite(m.qty) && m.qty > 0 && ["DINE_IN", "TAKE_AWAY"].includes(m.order_type));
  } else if ("menu_id" in body && "qty" in body && "order_type" in body) {
    const qty = Number(body.qty || 0);
    const menuId = String(body.menu_id || "");
    const orderType = String(body.order_type || "DINE_IN") as "DINE_IN" | "TAKE_AWAY";
    if (menuId && Number.isFinite(qty) && qty > 0 && ["DINE_IN", "TAKE_AWAY"].includes(orderType)) {
      menus = [{ menu_id: menuId, qty, order_type: orderType }];
    }
  }

  if (!menus.length) {
    return NextResponse.json(
      { success: false, message: "menu_id/menus, qty, dan order_type wajib diisi" },
      { status: 400 }
    );
  }

  // Auth & outlet
  const { user, error } = await readAuthFromRequestPerUserAsync(req as any);
  if (error || !user) {
    return NextResponse.json(
      { success: false, message: "Unauthorized" },
      { status: 401 }
    );
  }
  const outletId = await getOutletIdForUser(user.id);
  if (!outletId) {
    return NextResponse.json(
      { success: false, message: "Outlet pengguna tidak ditemukan" },
      { status: 400 }
    );
  }

  // 1) Bangun peta total qty per menu dan order_type
  const menuQtyMap = new Map<string, { qty: number; order_type: "DINE_IN" | "TAKE_AWAY" }>();
  for (const m of menus) {
    const key = `${m.menu_id}:${m.order_type}`;
    const prev = menuQtyMap.get(key);
    if (prev) {
      menuQtyMap.set(key, { qty: prev.qty + m.qty, order_type: m.order_type });
    } else {
      menuQtyMap.set(key, { qty: m.qty, order_type: m.order_type });
    }
  }

  const menuIds = Array.from(new Set(menus.map(m => m.menu_id)));

  // 2) Cari semua recipe untuk menu-menu tersebut (filter archived = FALSE)
  const recipeRes = await pool.query(
    `SELECT id, menu_id
       FROM recipe
      WHERE menu_id = ANY($1::uuid[]) 
        AND archived = FALSE`,
    [menuIds]
  );

  if (recipeRes.rowCount === 0) {
    // Tidak ada recipe => anggap tidak pakai stok
    return NextResponse.json({
      success: true,
      status: "ok",
      details: [],
    });
  }

  const recipeIdToMenuId = new Map<string, string>();
  const recipeIds: string[] = [];
  for (const row of recipeRes.rows || []) {
    const rId = String(row.id);
    const mId = String(row.menu_id);
    recipeIdToMenuId.set(rId, mId);
    recipeIds.push(rId);
  }

  if (!recipeIds.length) {
    return NextResponse.json({
      success: true,
      status: "ok",
      details: [],
    });
  }

  // Extract include/exclude filters from request body
  const includeItemTypes = ("include_item_types" in body && Array.isArray(body.include_item_types)) 
    ? body.include_item_types as ("RAW_MATERIAL" | "PACKAGING")[] 
    : null;
  const excludeItemTypes = ("exclude_item_types" in body && Array.isArray(body.exclude_item_types)) 
    ? body.exclude_item_types as ("RAW_MATERIAL" | "PACKAGING")[] 
    : null;

  // 3) Ambil semua recipe_item untuk recipe tersebut (filter archived = FALSE)
  // Include is_optional and parent untuk handling optional items
  let itemFilterClause = "";
  let queryParams: any[] = [recipeIds];
  
  if (includeItemTypes && includeItemTypes.length > 0) {
    itemFilterClause = `AND ri.item_type = ANY($2::text[])`;
    queryParams.push(includeItemTypes);
  } else if (excludeItemTypes && excludeItemTypes.length > 0) {
    itemFilterClause = `AND ri.item_type != ALL($2::text[])`;
    queryParams.push(excludeItemTypes);
  }
  
  const riRes = await pool.query(
    `SELECT ri.id, recipe_id, item_id, qty, item_type, is_optional, parent_item_id, created_at
       FROM recipe_item ri
      WHERE recipe_id = ANY($1::uuid[]) 
        AND archived = FALSE
        ${itemFilterClause}
      ORDER BY is_optional ASC, created_at ASC`, // Default items first, then optional by creation date
    queryParams
  );
  const recipeItems = riRes.rows as {
    id: string;              // Tambahkan id untuk debugging
    recipe_id: string;
    item_id: string;
    qty: any;
    item_type: string;
    is_optional: boolean;
    parent_item_id: string | null;
    created_at: string;
  }[];

  // console.log('DEBUG: All recipe items from database:', recipeItems.map(ri => ({
  //   id: ri.id,
  //   recipe_id: ri.recipe_id,
  //   item_id: ri.item_id,
  //   item_type: ri.item_type,
  //   qty: ri.qty,
  //   is_optional: ri.is_optional,
  //   parent_item_id: ri.parent_item_id
  // })));

  // 3a) Ambil outlet_stock untuk mengecek ketersediaan default items
  // Ambil SEMUA default items yang mungkin menjadi parent, tidak hanya untuk recipe ini
  const allDefaultItemsRes = await pool.query(
    `SELECT ri.id, ri.item_id, ri.recipe_id, ri.item_type, ri.is_optional, ri.parent_item_id, ri.created_at, ri.qty
       FROM recipe_item ri
      WHERE ri.is_optional = FALSE 
        AND ri.archived = FALSE
        AND ri.item_id IS NOT NULL
        AND ri.recipe_id IS NOT NULL
        AND ri.qty IS NOT NULL
        AND ri.item_type IS NOT NULL`,
    []
  );

  // console.log('DEBUG: Raw allDefaultItemsRes query result:', allDefaultItemsRes.rows);
  // console.log('DEBUG: Total allDefaultItems found:', allDefaultItemsRes.rowCount);

  const allDefaultItems = allDefaultItemsRes.rows as {
    id: string;              // Tambahkan id untuk debugging
    recipe_id: string;
    item_id: string;
    item_type: string;
    is_optional: boolean;
    parent_item_id: string | null;
    created_at: string;
    qty: any;
  }[];

  // console.log('DEBUG: All default items in database:', allDefaultItems.map(ri => ({
  //   id: ri.id,                    // Tambahkan id untuk debugging
  //   item_id: ri.item_id,
  //   recipe_id: ri.recipe_id,
  //   item_type: ri.item_type,
  //   parent_item_id: ri.parent_item_id,
  //   created_at: ri.created_at,
  //   qty: ri.qty
  // })));

  // // Debug: Cek apakah parent ID ada di allDefaultItems
  // const targetParentId = '16b444b1-d8e7-4af8-89d6-025b54d00e52';
  // const parentInAllDefaults = allDefaultItems.find(ri => ri.id === targetParentId); // Cek di kolom id, bukan item_id
  // console.log(`DEBUG: Looking for parent ${targetParentId} in allDefaultItems:`, parentInAllDefaults ? {
  //   id: parentInAllDefaults.id,                    // Tambahkan id untuk debugging
  //   item_id: parentInAllDefaults.item_id,
  //   recipe_id: parentInAllDefaults.recipe_id,
  //   qty: parentInAllDefaults.qty,
  //   item_type: parentInAllDefaults.item_type
  // } : 'NOT FOUND');

  // // Debug: Cek semua data untuk parent ID ini di database
  // const parentCheckRes = await pool.query(
  //   `SELECT ri.id, ri.item_id, ri.recipe_id, ri.is_optional, ri.parent_item_id, ri.qty, ri.item_type, ri.archived, ri.created_at
  //      FROM recipe_item ri
  //     WHERE ri.id = $1  -- Cek di kolom id, bukan item_id
  //     ORDER BY ri.created_at DESC`,
  //   [targetParentId]
  // );
  
  // console.log('DEBUG: Raw parent check result:', parentCheckRes.rows);
  // console.log('DEBUG: Parent check row count:', parentCheckRes.rowCount);

  // // Debug: Cek semua optional items untuk parent ini
  // const optionalCheckRes = await pool.query(
  //   `SELECT ri.id, ri.item_id, ri.recipe_id, ri.is_optional, ri.parent_item_id, ri.qty, ri.item_type, ri.archived, ri.created_at
  //      FROM recipe_item ri
  //     WHERE ri.parent_item_id = $1  -- Cek optional items yang parent-nya ini
  //       AND ri.archived = FALSE
  //     ORDER BY ri.created_at ASC`,
  //   [targetParentId]
  // );
  
  // console.log('DEBUG: Raw optional check result:', optionalCheckRes.rows);
  // console.log('DEBUG: Optional check row count:', optionalCheckRes.rowCount);

  const defaultItemIds = allDefaultItems.map(ri => ri.item_id);

  let availableDefaultItems = new Set<string>();
  let problematicDefaultItems = new Set<string>();
  
  if (defaultItemIds.length > 0) {
    const stockRes = await pool.query(
      `SELECT item_id, qty 
         FROM outlet_stock 
        WHERE outlet_id = $1 AND item_id = ANY($2::uuid[]) AND archived = FALSE`,
      [outletId, defaultItemIds]
    );
    
    // Item dianggap available jika ada di outlet_stock (qty >= 0)
    availableDefaultItems = new Set(
      stockRes.rows.map(row => String(row.item_id))
    );

    // Cari default items yang bermasalah (hanya data tidak lengkap atau qty = 0.0)
    // JANGAN masukkan items yang stock-nya kurang dari safety_stock atau qty = 0
    for (const defaultItem of allDefaultItems) {
      const hasStock = availableDefaultItems.has(defaultItem.item_id);
      const hasIncompleteData = !defaultItem.item_id || !defaultItem.recipe_id || !defaultItem.qty || !defaultItem.item_type;
      const hasZeroQty = Number(defaultItem.qty) === 0;
      
      // Hanya anggap problematic jika: tidak ada stock record ATAU data tidak lengkap ATAU qty = 0.0
      // JANGAN anggap problematic jika stock kurang dari safety_stock atau qty = 0 (masih ada stock record)
      if (!hasStock || hasIncompleteData || hasZeroQty) {
        problematicDefaultItems.add(defaultItem.id); // Gunakan id (PRIMARY KEY), bukan item_id
        // console.log(`DEBUG: Default item ${defaultItem.id} has issues: no_stock_record=${!hasStock}, incomplete_data=${hasIncompleteData}, zero_qty=${hasZeroQty}`);
      }
    }
    
    // console.log(`DEBUG: Available default items:`, Array.from(availableDefaultItems));
    // console.log(`DEBUG: Problematic default items:`, Array.from(problematicDefaultItems));
  }

  // 3b) Filter recipe_items berdasarkan ketersediaan stok
  let finalRecipeItems: typeof recipeItems = [];
  const processedParents = new Set<string>();

  // Debug: Log semua recipe items
  // console.log('DEBUG: All recipe items:', recipeItems.map(ri => ({
  //   id: ri.id,                    // Tambahkan id untuk debugging
  //   recipe_id: ri.recipe_id,
  //   item_id: ri.item_id,
  //   item_type: ri.item_type,
  //   is_optional: ri.is_optional,
  //   parent_item_id: ri.parent_item_id,
  //   created_at: ri.created_at
  // })));

  // Debug: Log available default items
  // console.log('DEBUG: Available default items:', Array.from(availableDefaultItems));

  // Pertama, kumpulkan SEMUA default items (baik yang ada stok maupun tidak)
  const defaultItems = recipeItems.filter(ri => !ri.is_optional);
  // console.log('DEBUG: All default items (regardless of stock):', defaultItems.map(ri => ({ 
  //   item_id: ri.item_id, 
  //   item_type: ri.item_type,
  //   available: availableDefaultItems.has(ri.item_id)
  // })));
  
  // Kedua, kumpulkan SEMUA optional items dan group berdasarkan parent_item_id
  const optionalItems = recipeItems.filter(ri => ri.is_optional);
  // console.log('DEBUG: All optional items:', optionalItems.map(ri => ({ 
  //   item_id: ri.item_id, 
  //   parent_item_id: ri.parent_item_id, 
  //   created_at: ri.created_at,
  //   item_type: ri.item_type
  // })));

  // Group optional items by parent_item_id
  const optionalByParent = new Map<string, typeof recipeItems>();
  for (const ri of optionalItems) {
    if (ri.parent_item_id) {
      if (!optionalByParent.has(ri.parent_item_id)) {
        optionalByParent.set(ri.parent_item_id, []);
      }
      optionalByParent.get(ri.parent_item_id)!.push(ri);
    }
  }

  // Debug: Log grouping
  // console.log('DEBUG: Optional items grouped by parent:');
  // for (const [parentItemId, items] of optionalByParent.entries()) {
  //   console.log(`  Parent ${parentItemId}:`, items.map(ri => ({ 
  //     item_id: ri.item_id, 
  //     created_at: ri.created_at,
  //     item_type: ri.item_type
  //   })));
  // }

  // Process setiap default item dan optionalsnya
  for (const defaultItem of defaultItems) {
    const parentItemId = defaultItem.id; // Gunakan id (PRIMARY KEY), bukan item_id
    // console.log(`DEBUG: Processing default item ${parentItemId}`);
    
    // Cek apakah default item bermasalah (tidak ada stok atau data tidak lengkap)
    const hasStock = availableDefaultItems.has(defaultItem.item_id);
    const hasIncompleteData = !defaultItem.item_id || !defaultItem.recipe_id || !defaultItem.qty || !defaultItem.item_type;
    const isProblematic = problematicDefaultItems.has(parentItemId); // Gunakan parentItemId (id)
    
    // console.log(`DEBUG: Default item ${parentItemId} - has_stock: ${hasStock}, incomplete_data: ${hasIncompleteData}, is_problematic: ${isProblematic}`);
    
    if (hasStock && !hasIncompleteData && !isProblematic) {
      // Gunakan default item jika ada stok dan data lengkap
      finalRecipeItems.push(defaultItem);
      processedParents.add(parentItemId);
      // console.log(`DEBUG: Added default item ${parentItemId}`);
      
      // Special handling: Jika ini packaging item dan ada custom_quantities untuk optional items,
      // kita tetap perlu memproses optional items karena user memilihnya secara manual
      const isPackagingDefault = defaultItem.item_type === 'PACKAGING';
      const hasPackagingCustomQtys = Array.from(customQtyMap.keys()).some(item_id => {
        const optionalItem = optionalByParent.get(parentItemId)?.find(oi => oi.item_id === item_id);
        return optionalItem && optionalItem.item_type === 'PACKAGING';
      });
      
      if (isPackagingDefault && hasPackagingCustomQtys) {
        // Process optional packaging items yang memiliki custom quantities
        const optionals = optionalByParent.get(parentItemId) || [];
        const packagingOptionals = optionals.filter(oi => oi.item_type === 'PACKAGING' && customQtyMap.has(oi.item_id));
        
        console.log(`DEBUG: Processing ${packagingOptionals.length} packaging optionals with custom quantities for parent ${parentItemId}`);
        
        for (const optionalItem of packagingOptionals) {
          finalRecipeItems.push(optionalItem);
          console.log(`DEBUG: Added optional packaging item ${optionalItem.item_id} with custom qty ${customQtyMap.get(optionalItem.item_id)}`);
        }
      } else {
        // JANGAN process optionals untuk parent ini jika default digunakan (normal behavior)
        const optionals = optionalByParent.get(parentItemId) || [];
        if (optionals.length > 0) {
          // console.log(`DEBUG: Skipping ${optionals.length} optionals for parent ${parentItemId} (default is used)`);
        }
      }
    } else {
      // Default item bermasalah, cari optional items
      // console.log(`DEBUG: Default item ${parentItemId} has issues, looking for optionals`);
      
      const optionals = optionalByParent.get(parentItemId) || [];
      if (optionals.length === 0) {
        // console.log(`DEBUG: No optionals found for parent ${parentItemId}`);
        continue;
      }

      // Urutkan optional items by created_at (yang paling lama pertama)
      const sortedOptionals = optionals.sort((a, b) => 
        new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
      );

      // console.log(`DEBUG: Sorted optionals for parent ${parentItemId}:`, sortedOptionals.map((ri, index) => ({ 
      //   index: index + 1,
      //   item_id: ri.item_id, 
      //   created_at: ri.created_at,
      //   item_type: ri.item_type
      // })));

      // Cek stok untuk setiap optional item berurutan
      let foundAvailable = false;
      for (const optionalItem of sortedOptionals) {
        // console.log(`DEBUG: Checking optional item ${optionalItem.item_id} (created: ${optionalItem.created_at})`);
        
        // Cek stok untuk optional item
        const optionalStockRes = await pool.query(
          `SELECT os.qty, i.safety_stock 
             FROM outlet_stock os
             LEFT JOIN item i ON os.item_id = i.id
            WHERE os.outlet_id = $1 AND os.item_id = $2 AND os.archived = FALSE`,
          [outletId, optionalItem.item_id]
        );
        
        // console.log(`DEBUG: Stock query result for ${optionalItem.item_id}:`, {
        //   rowCount: optionalStockRes.rowCount,
        //   rows: optionalStockRes.rows,
        //   recipeQty: optionalItem.qty
        // });
        
        const hasOptionalStock = (optionalStockRes.rowCount ?? 0) > 0;
        const hasValidRecipeQty = Number(optionalItem.qty) > 0;
        
        // Cek apakah stock valid (tidak kosong dan tidak di bawah safety_stock)
        let hasValidStock = false;
        if (hasOptionalStock && optionalStockRes.rows[0]) {
          const stockQty = Number(optionalStockRes.rows[0].qty);
          const safetyStock = Number(optionalStockRes.rows[0].safety_stock) || 0;
          hasValidStock = stockQty > 0 && stockQty >= safetyStock;
        }
        
        // console.log(`DEBUG: Optional item ${optionalItem.item_id} - has_stock: ${hasOptionalStock}, valid_qty: ${hasValidRecipeQty}, valid_stock: ${hasValidStock}`);
        
        // Special handling for packaging items with custom_quantities
        const isPackagingItem = optionalItem.item_type === 'PACKAGING';
        const hasCustomQty = customQtyMap.has(optionalItem.item_id);
        
        // Hanya gunakan optional jika: ada stock, qty valid, dan stock valid
        // ATAU jika ini packaging item dan ada custom quantity (user sudah memilih)
        if ((hasOptionalStock && hasValidRecipeQty && hasValidStock) || (isPackagingItem && hasCustomQty)) {
          // Gunakan optional item ini
          finalRecipeItems.push(optionalItem);
          processedParents.add(parentItemId);
          // console.log(`DEBUG: Added optional item ${optionalItem.item_id} for parent ${parentItemId} (replaced problematic default)`);
          foundAvailable = true;
          
          // Untuk packaging items, jANGAN break - kita perlu semua packaging items yang dipilih user
          if (!isPackagingItem) {
            break; // Hanya gunakan satu optional item yang pertama kali tersedia (untuk non-packaging)
          }
        } else {
          // let reason = "unknown";
          // if (!hasOptionalStock) reason = "no stock record";
          // else if (!hasValidRecipeQty) reason = "invalid recipe qty (0.0)";
          // else if (!hasValidStock) reason = "insufficient stock (below safety_stock or zero)";
          
          // console.log(`DEBUG: Optional item ${optionalItem.item_id} has ${reason}, trying next...`);
        }
      }
      
      if (!foundAvailable) {
        // console.log(`DEBUG: No available optional items found for parent ${parentItemId}`);
      }
      if (!foundAvailable && sortedOptionals.length > 0) {
        finalRecipeItems.push(sortedOptionals[0]);
        processedParents.add(parentItemId);
        // console.log(`DEBUG: Fallback: added oldest optional ${sortedOptionals[0].item_id} for parent ${parentItemId} (no available optionals)`);
      }
    }
  }

  // Process optional items yang parent-nya tidak ada di default items yang sedang di-query (orphan optionals)
  // console.log('DEBUG: Processing orphan optionals for replacement...');
  let allOptionalItems: typeof recipeItems = [];
  for (const [parentItemId, optionals] of optionalByParent.entries()) {
    // Skip jika parent sudah diproses
    if (processedParents.has(parentItemId)) {
      // console.log(`DEBUG: Parent ${parentItemId} already processed, skipping`);
      continue;
    }

    // Skip jika parent ada di default items yang sedang di-query (bukan orphan)
    const parentExistsInCurrentDefaults = defaultItems.some(ri => ri.item_id === parentItemId);
    if (parentExistsInCurrentDefaults) {
      // console.log(`DEBUG: Parent ${parentItemId} exists in current default items, skipping orphan processing`);
      continue;
    }

    // TAPI: Cek apakah parent ada di semua default items di database (bukan orphan sebenarnya)
    const parentExistsInAllDefaults = allDefaultItems.some(ri => ri.item_id === parentItemId);
    if (!parentExistsInAllDefaults) {
      // console.log(`DEBUG: Parent ${parentItemId} truly orphan (not in any default items), skipping`);
      continue;
    }

    // Parent ada di database sebagai default tapi tidak ada di current query
    // Cek apakah parent bermasalah (tidak ada stok atau data tidak lengkap)
    const parentHasStock = availableDefaultItems.has(parentItemId);
    const parentIsProblematic = problematicDefaultItems.has(parentItemId);
    
    // console.log(`DEBUG: Parent ${parentItemId} - exists_in_db: ${parentExistsInAllDefaults}, has_stock: ${parentHasStock}, is_problematic: ${parentIsProblematic}`);

    if (parentHasStock && !parentIsProblematic) {
      // Parent normal, skip optionals
      // console.log(`DEBUG: Parent ${parentItemId} is normal, skipping optionals`);
      continue;
    }

    // Parent bermasalah, process optionals untuk replacement
    // console.log(`DEBUG: Parent ${parentItemId} is problematic, processing optionals for replacement`);
    
    // Urutkan optional items by created_at (yang paling lama pertama)
    const sortedOptionals = optionals.sort((a, b) => 
      new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
    );

    // console.log(`DEBUG: Sorted optionals for parent ${parentItemId}:`, sortedOptionals.map(ri => ({ 
    //   item_id: ri.item_id, 
    //   created_at: ri.created_at,
    //   item_type: ri.item_type
    // })));

    // Cek stok untuk setiap optional item berurutan
    let foundAvailable = false;
    for (const optionalItem of sortedOptionals) {
      // console.log(`DEBUG: Checking optional item ${optionalItem.item_id} (created: ${optionalItem.created_at})`);
      
      // Cek stok untuk optional item ini
      const optionalStockRes = await pool.query(
        `SELECT item_id, qty 
           FROM outlet_stock 
          WHERE outlet_id = $1 AND item_id = $2 AND archived = FALSE
          LIMIT 1`,
        [outletId, optionalItem.item_id]
      );
      
      const hasStock = optionalStockRes.rows.length > 0;
      // console.log(`DEBUG: Optional item ${optionalItem.item_id} has stock: ${hasStock}`);
      
      if (hasStock) {
        // Optional item tersedia di stok, gunakan ini
        finalRecipeItems.push(optionalItem);
        processedParents.add(parentItemId);
        foundAvailable = true;
        // console.log(`DEBUG: Added optional item ${optionalItem.item_id} for parent ${parentItemId} (replaced problematic default)`);
        break; // Stop begitu dapat yang tersedia
      } else {
        // console.log(`DEBUG: Optional item ${optionalItem.item_id} has no stock, checking next...`);
      }
    }

    // Jika tidak ada optional yang tersedia, gunakan optional pertama (yang paling lama) sebagai fallback
    if (!foundAvailable && sortedOptionals.length > 0) {
      finalRecipeItems.push(sortedOptionals[0]);
      processedParents.add(parentItemId);
      // console.log(`DEBUG: Fallback: added oldest optional ${sortedOptionals[0].item_id} for parent ${parentItemId} (no available optionals)`);
    }

    // Jika tidak ada optional items sama sekali, berikan error
    if (sortedOptionals.length === 0) {
      // console.log(`DEBUG: Parent ${parentItemId} is problematic but no optional items available, this should be an error case`);
      // Tidak tambahkan apa-apa ke finalRecipeItems, biarkan kosong untuk trigger error
    }

    // Tambahkan semua optional items ke metadata
    allOptionalItems.push(...optionals);
    // console.log(`DEBUG: Added ${optionals.length} optional items for parent ${parentItemId} to metadata`);
  }

  // console.log('DEBUG: All optional items for metadata:', allOptionalItems.map(ri => ({
  //   item_id: ri.item_id,
  //   parent_item_id: ri.parent_item_id,
  //   created_at: ri.created_at
  // })));

  // console.log('DEBUG: Final recipe items:', finalRecipeItems.map(ri => ({ 
  //   item_id: ri.item_id, 
  //   is_optional: ri.is_optional,
  //   parent_item_id: ri.parent_item_id,
  //   created_at: ri.created_at,
  //   item_type: ri.item_type
  // })));

  // 3c) Jika tidak ada items yang tersedia, coba fallback ke optional items tanpa parent check
  if (finalRecipeItems.length === 0 && recipeItems.length > 0) {
    // Group optional items by parent and take the first one for each parent
    const optionalByParent = new Map<string, typeof recipeItems[0]>();
    
    for (const ri of recipeItems) {
      if (ri.is_optional && ri.parent_item_id) {
        const parent = ri.parent_item_id;
        if (!optionalByParent.has(parent)) {
          optionalByParent.set(parent, ri);
        }
      }
    }
    
    finalRecipeItems.push(...Array.from(optionalByParent.values()));
  }

  // Use finalRecipeItems instead of recipeItems for further processing
  const workingRecipeItems = finalRecipeItems.length > 0 ? finalRecipeItems : recipeItems;

  console.log('DEBUG: Final working recipe items:', workingRecipeItems.map(ri => ({
    item_id: ri.item_id,
    item_type: ri.item_type,
    qty: ri.qty,
    is_optional: ri.is_optional
  })));

  if (!workingRecipeItems.length) {
    return NextResponse.json({
      success: true,
      status: "ok",
      details: [],
    });
  }

  // 4) Hitung kebutuhan stok per item_id dengan menggabungkan semua menu
  const needsMap = new Map<string, number>();
  const focusItemIds =
    focusMenuId !== null ? new Set<string>() : null;

  for (const ri of workingRecipeItems) {
    if (!ri.item_id) continue;

    const perUnit = parseRecipeQty(ri.qty);
    if (!Number.isFinite(perUnit) || perUnit <= 0) continue;

    const recipeId = String(ri.recipe_id);
    const menuId = recipeIdToMenuId.get(recipeId);
    if (!menuId) continue;

    // Tandai item-item yang memang berasal dari menu fokus
    if (focusItemIds && menuId === focusMenuId) {
      focusItemIds.add(String(ri.item_id));
    }

    // Hitung kebutuhan untuk setiap order_type
    for (const [key, menuData] of menuQtyMap.entries()) {
      const [keyMenuId, orderType] = key.split(':');
      
      if (keyMenuId !== menuId) continue;
      
      // Filter item_type berdasarkan order_type
      if (orderType === "DINE_IN" && ri.item_type !== "RAW_MATERIAL") {
        continue; // DINE_IN hanya RAW_MATERIAL
      }
      
      if (orderType === "TAKE_AWAY" && !["RAW_MATERIAL", "PACKAGING"].includes(ri.item_type)) {
        continue; // TAKE_AWAY RAW_MATERIAL + PACKAGING
      }

      const productQty = menuData.qty;
      if (!productQty || productQty <= 0) continue;

      // Check if we have a custom quantity for this item
      const customQty = customQtyMap.get(ri.item_id);
      let actualQty = productQty;
      
      if (customQty && customQty > 0) {
        // Use custom quantity instead of menu quantity
        actualQty = customQty;
        console.log(`DEBUG: Using custom qty for needsMap - Item ${ri.item_id}, perUnit: ${perUnit}, customQty: ${customQty}, actualQty: ${actualQty}`);
      }

      const need = perUnit * actualQty;
      if (!need || need <= 0) continue;

      // Debug: Log packaging calculation
      // if (ri.item_type === "PACKAGING") {
      //   console.log(`PACKAGING DEBUG (STOCK CHECK): Item ${ri.item_id}, Recipe qty: ${perUnit}, Menu qty: ${productQty}, Custom qty: ${customQty || 'N/A'}, Actual qty: ${actualQty}, Need: ${need}, Order type: ${orderType}`);
      // }

      const prev = needsMap.get(ri.item_id) || 0;
      needsMap.set(ri.item_id, prev + need);
    }
  }

  if (needsMap.size === 0) {
    return NextResponse.json({
      success: true,
      status: "ok",
      details: [],
    });
  }

  const itemIds = Array.from(needsMap.keys());

  // 4) Ambil stok & safety_stock untuk item-item tersebut
  const stockRes = await pool.query(
    `SELECT item_id, qty
       FROM outlet_stock
      WHERE outlet_id = $1 AND item_id = ANY($2::uuid[])`,
    [outletId, itemIds]
  );
  const stockMap = new Map<string, number>();
  for (const row of stockRes.rows) {
    stockMap.set(row.item_id, Number(row.qty ?? 0));
  }

  const itemRes = await pool.query(
    `SELECT id, safety_stock, name FROM item WHERE id = ANY($1::uuid[])`,
    [itemIds]
  );
  const safetyMap = new Map<string, number | null>();
  const nameMap = new Map<string, string>();
  for (const row of itemRes.rows) {
    const v = row.safety_stock;
    safetyMap.set(row.id, v == null ? null : Number(v));
    if (row.name) {
      nameMap.set(row.id, String(row.name));
    }
  }

  type Detail = {
    item_id: string;
    item_name: string | null;
    item_type: string;
    current_qty: number;
    safety_stock: number | null;
    usage: number;
    remaining: number;
  };

  const details: Detail[] = [];
  let hasBlock = false;
  let hasWarning = false;

  const round1 = (value: number) => Math.round(value * 10) / 10;

  for (const itemId of itemIds) {
    const usageRaw = needsMap.get(itemId) || 0;
    const currentRaw = stockMap.get(itemId) ?? 0;
    const safety = safetyMap.has(itemId)
      ? (safetyMap.get(itemId) ?? null)
      : null;

    const usage = round1(usageRaw);
    const current = round1(currentRaw);
    const remaining = round1(current - usage);

    let status: "ok" | "warning" | "block" = "ok";
    if (safety != null && safety > 0) {
      if (remaining <= 0) {
        status = "block";
        hasBlock = true;
      } else if (remaining < safety) {
        status = "warning";
        hasWarning = true;
      }
    } else if (remaining <= 0) {
      status = "warning";
      hasWarning = true;
    }

    // Get item_type from recipe_items untuk detail yang lebih rapih
    const itemTypes = new Set<string>();
    for (const ri of workingRecipeItems) {
      if (ri.item_id === itemId) {
        itemTypes.add(ri.item_type);
      }
    }

    console.log(`DEBUG: Processing item ${itemId}, found item types:`, Array.from(itemTypes));
    console.log(`DEBUG: Working recipe items for ${itemId}:`, workingRecipeItems.map(ri => ({
      item_id: ri.item_id,
      item_type: ri.item_type,
      qty: ri.qty
    })));

    // Jika item memiliki multiple item_type, buat detail terpisah
    if (itemTypes.size > 1) {
      for (const itemType of itemTypes) {
        // Hitung usage per item_type
        let usagePerType = 0;
        for (const [key, menuData] of menuQtyMap.entries()) {
          const [keyMenuId, orderType] = key.split(':');
          
          for (const ri of workingRecipeItems) {
            if (ri.item_id === itemId && ri.item_type === itemType) {
              const recipeId = String(ri.recipe_id);
              const menuId = recipeIdToMenuId.get(recipeId);
              
              if (menuId === keyMenuId) {
                // Filter item_type berdasarkan order_type
                if (orderType === "DINE_IN" && ri.item_type !== "RAW_MATERIAL") {
                  continue;
                }
                
                if (orderType === "TAKE_AWAY" && !["RAW_MATERIAL", "PACKAGING"].includes(ri.item_type)) {
                  continue;
                }

                const perUnit = parseRecipeQty(ri.qty);
                if (Number.isFinite(perUnit) && perUnit > 0) {
                  // Check if we have a custom quantity for this item
                  const customQty = customQtyMap.get(ri.item_id);
                  // console.log(`DEBUG: Item ${ri.item_id} - perUnit: ${perUnit}, customQty: ${customQty}, menuQty: ${menuData.qty}`);
                  
                  if (customQty && customQty > 0) {
                    // Use custom quantity instead of menu quantity
                    usagePerType += perUnit * customQty;
                    // console.log(`DEBUG: Using custom qty - ${perUnit} × ${customQty} = ${perUnit * customQty}`);
                  } else {
                    // Use normal menu quantity
                    usagePerType += perUnit * menuData.qty;
                    // console.log(`DEBUG: Using menu qty - ${perUnit} × ${menuData.qty} = ${perUnit * menuData.qty}`);
                  }
                }
              }
            }
          }
        }

        const usagePerTypeRounded = round1(usagePerType);
        const remainingPerType = round1(current - usagePerTypeRounded);

        let statusPerType: "ok" | "warning" | "block" = "ok";
        if (safety != null && safety > 0) {
          if (remainingPerType <= 0) {
            statusPerType = "block";
            hasBlock = true;
          } else if (remainingPerType < safety) {
            statusPerType = "warning";
            hasWarning = true;
          }
        } else if (remainingPerType <= 0) {
          statusPerType = "warning";
          hasWarning = true;
        }

        details.push({
          item_id: itemId,
          item_name: nameMap.get(itemId) ?? null,
          item_type: itemType,
          current_qty: current,
          safety_stock: safety,
          usage: usagePerTypeRounded,
          remaining: remainingPerType,
        });
      }
    } else {
      // Single item_type
      const itemType = itemTypes.size > 0 ? Array.from(itemTypes)[0] : "UNKNOWN";
      
      details.push({
        item_id: itemId,
        item_name: nameMap.get(itemId) ?? null,
        item_type: itemType,
        current_qty: current,
        safety_stock: safety,
        usage,
        remaining,
      });
    }
  }

  let status: "ok" | "warning" | "block" = "ok";
  if (hasBlock) status = "block";
  else if (hasWarning) status = "warning";

  // 5) Build response dengan informasi optional items
  const optionalItemsUsed = workingRecipeItems.filter(ri => ri.is_optional);
  const hasOptionalReplacements = optionalItemsUsed.length > 0;

  return NextResponse.json({
    success: true,
    status,
    details,
    focus_menu_id: focusMenuId,
    focus_item_ids: focusItemIds ? Array.from(focusItemIds) : [],
    // Metadata untuk debugging dan tracking
    metadata: {
      total_recipe_items: workingRecipeItems.length,
      optional_items_used: optionalItemsUsed.length,
      has_optional_replacements: hasOptionalReplacements,
      optional_items: allOptionalItems.map(ri => ({
        item_id: ri.item_id,
        recipe_id: ri.recipe_id,
        parent_item_id: ri.parent_item_id,
        item_type: ri.item_type
      }))
    }
  });
}

async function handleAdjust(
  pool: ReturnType<typeof getPool>,
  body: AdjustRequestBody
) {
  const { changes } = body;
  if (!Array.isArray(changes) || changes.length === 0) {
    return NextResponse.json(
      { success: false, message: "changes tidak boleh kosong" },
      { status: 400 }
    );
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    for (const ch of changes) {
      if (!ch.outlet_id || !ch.item_id || !ch.delta_qty) continue;
      const delta = Number(ch.delta_qty);
      if (!Number.isFinite(delta) || delta === 0) continue;

      // Coba update stok yang sudah ada, clamp agar tidak pernah kurang dari 0
      const updRes = await client.query(
        `UPDATE outlet_stock
           SET qty = GREATEST(COALESCE(qty, 0) + $3, 0),
               updated_at = NOW()
         WHERE outlet_id = $1 AND item_id = $2`,
        [ch.outlet_id, ch.item_id, delta]
      );

      if (updRes.rowCount === 0 && delta > 0) {
        // Jika belum ada dan delta positif, buat baris baru dengan qty awal = delta
        await client.query(
          `INSERT INTO outlet_stock (id, outlet_id, item_id, qty, created_at, updated_at)
           VALUES (uuid_generate_v4(), $1, $2, $3, NOW(), NOW())`,
          [ch.outlet_id, ch.item_id, delta]
        );
      }
      // Jika updRes.rowCount === 0 dan delta < 0, kita tidak membuat baris baru.
      // Ini memastikan stok tidak "turun" di bawah 0 untuk item yang belum punya stok.
    }

    await client.query("COMMIT");
    return NextResponse.json({ success: true });
  } catch (err: any) {
    await client.query("ROLLBACK");
    console.error("stock-outlet-system adjust error:", err);
    return NextResponse.json(
      { success: false, message: String(err?.message || err) },
      { status: 500 }
    );
  } finally {
    client.release();
  }
}

