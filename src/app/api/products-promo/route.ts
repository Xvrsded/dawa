import { NextRequest, NextResponse } from "next/server";
import { getPool } from "@/lib/database";
import {
  getJwtSecret,
  readAuthFromRequest,
  getOutletIdForUser,
} from "@/lib/auth";

export async function GET(req: NextRequest) {
  try {
    const pool = getPool();
    // Resolve outlet_id from query or auth (for per-user/outlet isolation)
    const { searchParams } = new URL(req.url);
    let outletId = searchParams.get("outlet_id");
    if (!outletId) {
      try {
        const secret = getJwtSecret();
        const { user } = readAuthFromRequest(req as any, secret);
        if (user?.id) {
          const resolved = await getOutletIdForUser(user.id);
          if (resolved) outletId = resolved;
        }
      } catch {}
    }

    // Check if mapping table menu_promo_outlet exists to apply scoping when possible
    const tableCheck = await pool.query(
      "SELECT to_regclass('public.menu_promo_outlet') AS t"
    );
    const hasMapping = !!tableCheck.rows?.[0]?.t;

    let promosRes;
    // Scope per-outlet dinonaktifkan: gunakan promo global saja
    if (false && hasMapping && outletId) {
      // Filter promos that are explicitly assigned to the outlet
      promosRes = await pool.query(
        `SELECT p.id, p.name, p.description, p.image, p.is_active, p.is_promo,
                p.promo_start_date, p.promo_end_date, p.created_at, p.updated_at
         FROM menu_promo p
         WHERE COALESCE(p.is_active, true) = true
           AND (
             p.promo_start_date IS NULL OR p.promo_start_date <= CURRENT_DATE
           )
           AND (
             p.promo_end_date IS NULL OR p.promo_end_date >= CURRENT_DATE
           )
           AND EXISTS (
             SELECT 1 FROM menu_promo_outlet mpo
             WHERE mpo.menu_promo_id = p.id AND mpo.outlet_id = $1
           )
         ORDER BY p.created_at DESC`,
        [outletId]
      );
    } else {
      // Global promos untuk semua user/outlet
      promosRes = await pool.query(
        `SELECT p.id, p.name, p.description, p.image, p.is_active, p.is_promo,
                p.promo_start_date, p.promo_end_date, p.created_at, p.updated_at
         FROM menu_promo p
         WHERE COALESCE(p.is_active, true) = true
           AND (
             p.promo_start_date IS NULL OR p.promo_start_date <= CURRENT_DATE
           )
           AND (
             p.promo_end_date IS NULL OR p.promo_end_date >= CURRENT_DATE
           )
         ORDER BY p.created_at DESC`
      );
    }

    const promoIds = promosRes.rows.map((r: any) => r.id);

    let itemsMap: Record<string, any[]> = {};
    if (promoIds.length > 0) {
      const itemsRes = await pool.query(
        `SELECT i.id,
                i.menu_promo_id,
                i.menu_id,
                i.qty,
                i.used_qty,
                i.promo_price,
                i.note,
                i.is_active,
                i.expired_at
         FROM menu_promo_item i
         WHERE i.menu_promo_id = ANY($1::uuid[])
           AND COALESCE(i.is_active, true) = true
           AND (
             i.qty IS NULL
             OR i.qty <= 0
             OR i.used_qty IS NULL
             OR i.used_qty < i.qty
           )
           AND (
             i.expired_at IS NULL OR i.expired_at > NOW() - INTERVAL '2 minutes'
           )`,
        [promoIds]
      );
      for (const it of itemsRes.rows) {
        if (!itemsMap[it.menu_promo_id]) itemsMap[it.menu_promo_id] = [];
        itemsMap[it.menu_promo_id].push(it);
      }
    }

    const data = promosRes.rows
      .filter(
        (p: any) => Array.isArray(itemsMap[p.id]) && itemsMap[p.id].length > 0
      )
      .map((p: any) => ({
        ...p,
        items: itemsMap[p.id] || [],
      }));

    return NextResponse.json({ success: true, data });
  } catch (error: any) {
    console.error("Error fetching products promo:", error);
    return NextResponse.json({ success: true, data: [] });
  }
}
