import { NextRequest, NextResponse } from "next/server";
import { getPool } from "@/lib/database";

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

interface MenuForecastInput {
  menu_id: string;
  qty: number;
}

interface ForecastingUsageRequestBody {
  menus: MenuForecastInput[];
  focus_menu_id?: string | null;
}

export async function POST(req: NextRequest) {
  try {
    const pool = getPool();
    const body = (await req.json().catch(() => null)) as
      | ForecastingUsageRequestBody
      | null;

    if (!body || typeof body !== "object" || !Array.isArray(body.menus)) {
      return NextResponse.json(
        { success: false, message: "Body harus berisi field menus[]" },
        { status: 400 }
      );
    }

    let menus: MenuForecastInput[] = (body.menus || [])
      .map((m) => ({
        menu_id: String(m.menu_id || ""),
        qty: Number(m.qty || 0),
      }))
      .filter((m) => m.menu_id && Number.isFinite(m.qty) && m.qty > 0);

    console.log(`[Forecasting Usage] Received ${menus.length} menus`);

    if (!menus.length) {
      return NextResponse.json(
        { success: false, message: "menus[] wajib diisi dengan qty > 0" },
        { status: 400 }
      );
    }

    const focusMenuIdRaw = body.focus_menu_id
      ? String(body.focus_menu_id)
      : null;
    const focusMenuId = focusMenuIdRaw && focusMenuIdRaw.length > 0
      ? focusMenuIdRaw
      : null;

    // 1) Bangun peta total qty per menu (jika ada duplikat menu_id, qty dijumlah)
    const menuQtyMap = new Map<string, number>();
    for (const m of menus) {
      const prev = menuQtyMap.get(m.menu_id) || 0;
      menuQtyMap.set(m.menu_id, prev + m.qty);
    }

    const menuIds = Array.from(menuQtyMap.keys());
    if (!menuIds.length) {
      return NextResponse.json(
        { success: false, message: "menus[] kosong setelah normalisasi" },
        { status: 400 }
      );
    }

    // 2) Cari semua recipe untuk menu-menu tersebut
    const recipeRes = await pool.query(
      `SELECT DISTINCT ON (menu_id)
          id,
          menu_id
         FROM recipe
        WHERE menu_id = ANY($1::uuid[])
          AND COALESCE(archived, FALSE) = FALSE
        ORDER BY menu_id, created_at DESC, updated_at DESC`,
      [menuIds]
    );

    if (recipeRes.rowCount === 0) {
      // Tidak ada recipe => anggap tidak pakai stok
      return NextResponse.json({
        success: true,
        data: [],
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
      return NextResponse.json({ success: true, data: [] });
    }

    // 3) Ambil semua recipe_item untuk recipe tersebut.
    //    Gunakan kolom qty_basic sebagai dasar perhitungan usage per item.
    const riRes = await pool.query(
      `SELECT recipe_id, item_id, qty_basic
         FROM recipe_item
        WHERE recipe_id = ANY($1::uuid[])
          AND COALESCE(archived, FALSE) = FALSE
          AND item_type = 'RAW_MATERIAL'`,
      [recipeIds]
    );
    const recipeItems = riRes.rows as {
      recipe_id: string;
      item_id: string;
      qty_basic: any;
    }[];

    if (!recipeItems.length) {
      return NextResponse.json({ success: true, data: [] });
    }

    // 4) Hitung kebutuhan stok per item_id dengan menggabungkan semua menu
    const needsMap = new Map<string, number>();

    for (const ri of recipeItems) {
      if (!ri.item_id) continue;

      // perUnit merepresentasikan kebutuhan per 1 unit dasar (qty_basic)
      const perUnit = parseRecipeQty(ri.qty_basic);
      if (!Number.isFinite(perUnit) || perUnit <= 0) continue;

      const recipeId = String(ri.recipe_id);
      const menuId = recipeIdToMenuId.get(recipeId);
      if (!menuId) continue;

      const productQty = menuQtyMap.get(menuId) || 0;
      if (!productQty || productQty <= 0) continue;

      const need = perUnit * productQty;
      if (!need || need <= 0) continue;

      const prev = needsMap.get(ri.item_id) || 0;
      needsMap.set(ri.item_id, prev + need);
    }

    if (needsMap.size === 0) {
      return NextResponse.json({ success: true, data: [] });
    }

    // 5) Jika ada focus_menu_id, batasi hanya item yg berasal dari menu tsb
    //    (mirip behaviour stock-outlet-system, tapi hanya untuk filter output)
    let focusItemIds: Set<string> | null = null;
    if (focusMenuId) {
      focusItemIds = new Set<string>();
      for (const ri of recipeItems) {
        const recipeId = String(ri.recipe_id);
        const menuId = recipeIdToMenuId.get(recipeId);
        if (menuId === focusMenuId && ri.item_id) {
          focusItemIds.add(String(ri.item_id));
        }
      }
    }

    type UsageRow = {
      item_id: string;
      usage: number;
    };

    const data: UsageRow[] = [];
    // Gunakan pembulatan 3 desimal agar konsisten dengan numeric(10,3)
    const round3 = (value: number) => Math.round(value * 1000) / 1000;

    for (const [itemId, usageRaw] of needsMap.entries()) {
      if (focusItemIds && !focusItemIds.has(itemId)) {
        continue;
      }

      const usage = round3(usageRaw);
      if (!usage || usage <= 0) continue;

      data.push({ item_id: itemId, usage });
    }

    return NextResponse.json({ success: true, data });
  } catch (err: any) {
    console.error("Error in POST /api/warehouse/forecasting-usage:", err);
    return NextResponse.json(
      {
        success: false,
        message: "Gagal menghitung forecasting usage",
        error: err?.message || String(err),
      },
      { status: 500 }
    );
  }
}
