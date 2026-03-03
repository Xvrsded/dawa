import { NextRequest, NextResponse } from "next/server";
import { getPool } from "@/lib/database";
import {
  getOutletIdForUser,
  readAuthFromRequestPerUserAsync,
} from "@/lib/auth";

function getMonthRange(bulan: string) {
  // bulan format: YYYY-MM
  const [y, m] = bulan.split("-").map(Number);
  if (!y || !m) throw new Error("Format bulan tidak valid");
  const start = new Date(Date.UTC(y, m - 1, 1, 0, 0, 0));
  const end = new Date(Date.UTC(y, m, 1, 0, 0, 0)); // exclusive
  return { start, end };
}

export async function GET(req: NextRequest) {
  const pool = getPool();
  try {
    const { searchParams } = new URL(req.url);
    const bulan = searchParams.get("bulan");
    if (!bulan) {
      return NextResponse.json(
        { success: false, message: "Parameter bulan (YYYY-MM) wajib diisi" },
        { status: 400 }
      );
    }
    const { start, end } = getMonthRange(bulan);
    const [yearStr, monthStr] = bulan.split("-");
    const year = Number(yearStr);
    const month = Number(monthStr);

    // Auth -> resolve user dari cookie JWT (per-user secret, sama seperti endpoint login lain)
    const { user, error } = await readAuthFromRequestPerUserAsync(req);
    if (error || !user) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Sesi login sudah berakhir. Silakan login ulang untuk melihat selisih bahan.",
        },
        { status: 401 }
      );
    }

    // outlet_id logic:
    // - param tidak ada (null dari searchParams) → auto-detect dari user
    // - param ada tapi kosong ("") → semua outlet (null)
    // - param ada dan berisi uuid → filter outlet tertentu
    const hasOutletParam = searchParams.has("outlet_id");
    const outletIdParam = searchParams.get("outlet_id");
    let outletId: string | null = null;

    if (!hasOutletParam) {
      // Auto-detect dari mapping user
      const mapped = await getOutletIdForUser(user.id);
      outletId = mapped || null;
    } else if (outletIdParam) {
      // Outlet spesifik
      outletId = outletIdParam;
    } else {
      // outlet_id="" → semua outlet
      outletId = null;
    }

    // SQL: Hitung X1 berdasarkan recipe_item.qty_basic sebagai qty per 1 menu
    // X1 = SUM( ti.qty * ri.qty_basic ) group by item
    const x1Query = `
      SELECT 
        ri.item_id,
        i.name AS item_name,
        u.name AS unit_name,
        COALESCE(SUM(ti.qty * ri.qty_basic), 0) AS x1
      FROM transaction t
      JOIN transaction_item ti ON ti.transaction_id = t.id
      LEFT JOIN recipe r ON r.menu_id = ti.menu_id
      LEFT JOIN recipe_item ri ON ri.recipe_id = r.id
      LEFT JOIN item i ON i.id = ri.item_id
      LEFT JOIN unit u ON u.id = i.unit_id
      WHERE ($1::uuid IS NULL OR t.outlet_id = $1)
        AND t.created_at >= $2
        AND t.created_at < $3
        AND ri.item_id IS NOT NULL
        AND COALESCE(ri.archived, FALSE) = FALSE
      GROUP BY ri.item_id, i.name, u.name
    `;
    const x1Res = await pool.query(x1Query, [outletId, start, end]);
    const x1Map = new Map<string, { item_id: string; item_name: string; unit_name: string | null; x1: number }>();
    for (const row of x1Res.rows) {
      x1Map.set(row.item_id, {
        item_id: row.item_id,
        item_name: row.item_name,
        unit_name: row.unit_name,
        x1: Number(row.x1) || 0,
      });
    }

    // SQL: Hitung X2 dari stock_monthly_summary per item untuk outlet & bulan tersebut
    // stok_awal = opening_stock + goods_in
    // stok_akhir = closing_stock
    // X2 = stok_awal - stok_akhir
    const x2Query = `
      SELECT
        sms.item_id,
        COALESCE(sms.opening_stock, 0) + COALESCE(sms.goods_in, 0) AS stok_awal,
        COALESCE(sms.closing_stock, 0) AS stok_akhir,
        (COALESCE(sms.opening_stock, 0) + COALESCE(sms.goods_in, 0)) - COALESCE(sms.closing_stock, 0) AS x2
      FROM stock_monthly_summary sms
      WHERE ($1::uuid IS NULL OR sms.outlet_id = $1)
        AND sms.year = $2
        AND sms.month = $3
    `;

    const x2Res = await pool.query(x2Query, [outletId, year, month]);
    const x2Map = new Map<string, { x2: number; stok_awal: number; stok_akhir: number }>();
    for (const row of x2Res.rows) {
      x2Map.set(row.item_id, {
        x2: Number(row.x2) || 0,
        stok_awal: Number(row.stok_awal) || 0,
        stok_akhir: Number(row.stok_akhir) || 0,
      });
    }

    // Gabungkan
    const itemIds = new Set<string>([...x1Map.keys(), ...x2Map.keys()]);
    const results: any[] = [];
    for (const id of itemIds) {
      const x1row = x1Map.get(id);
      const x2row = x2Map.get(id);
      const x1 = x1row?.x1 ?? 0;
      const x2 = x2row?.x2 ?? 0;
      const selisih = x1 - x2;
      const status = x1 === x2 ? "Normal" : "Upnormal";

      // enrich name/unit from item table when missing
      let itemName = x1row?.item_name || null;
      let unitName = x1row?.unit_name || null;
      if (!itemName) {
        const r = await pool.query(
          `SELECT i.name AS item_name, u.name AS unit_name FROM item i LEFT JOIN unit u ON u.id = i.unit_id WHERE i.id = $1 LIMIT 1`,
          [id]
        );
        itemName = r.rows[0]?.item_name || "-";
        unitName = r.rows[0]?.unit_name || null;
      }

      results.push({
        item_id: id,
        item_name: itemName,
        unit_name: unitName,
        x1,
        x2,
        selisih,
        status,
      });
    }

    // Sort: greatest absolute selisih first
    results.sort((a, b) => Math.abs(b.selisih) - Math.abs(a.selisih));

    return NextResponse.json({ success: true, outlet_id: outletId, bulan, data: results });
  } catch (error: any) {
    console.error("/api/usage error", error);
    return NextResponse.json(
      { success: false, message: error?.message || "Gagal menghitung usage" },
      { status: 500 }
    );
  }
}
