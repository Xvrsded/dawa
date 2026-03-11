import { NextRequest, NextResponse } from "next/server";
import { getPool } from "@/lib/database";
import { readAuthFromRequestPerUserAsync } from "@/lib/auth";

async function getPrimaryWarehouseIdForUser(userId: string) {
  const pool = getPool();
  const waRes = await pool.query(
    `SELECT w.id
       FROM warehouse_admin wa
       JOIN warehouse w ON w.id = wa.warehouse_id
      WHERE wa.user_id = $1
        AND COALESCE(wa.archived, FALSE) = FALSE
      ORDER BY w.created_at ASC
      LIMIT 1`,
    [userId]
  );
  return (waRes.rows[0]?.id as string | undefined) || null;
}

export async function GET(req: NextRequest) {
  try {
    // Autentikasi user warehouse (sama seperti API warehouse-item)
    const { user, error } = await readAuthFromRequestPerUserAsync(req as any);
    if (error || !user) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }

    const pool = getPool();
    const url = new URL(req.url);

    const outletId = url.searchParams.get("outlet_id");
    const rawOpnameType = url.searchParams.get("opname_type") || "bahan_baku";
    const month = url.searchParams.get("month"); // format: YYYY-MM
    const week = url.searchParams.get("week"); // 1, 2, 3, 4, last
    const week_str = url.searchParams.get("week_str"); // format: YYYY-Www (ISO 8601 week)
    const multiplierRaw = url.searchParams.get("multiplier_factor");
    const multiplierFactor = (() => {
      if (!multiplierRaw) return 1;
      const n = Number(multiplierRaw);
      if (!Number.isFinite(n) || n <= 0) return 1;
      return n;
    })();

    // Semua query di bawah hanya menggunakan outlet_id parameter dari request —
    // tidak butuh scope warehouse khusus, sehingga owner/admin juga bisa mengakses.

    // =========================
    // 1) DATA OUTLET (UNTUK FILTER + TOTAL OUTLET AKTIF)
    // =========================
    const outletRes = await pool.query(
      `
      SELECT 
        o.id,
        o.code,
        o.name,
        o.address,
        COALESCE(o.phone, MAX(ok.wa_number)) AS phone
      FROM outlet o
      LEFT JOIN outlet_keeper ok ON ok.outlet_id = o.id AND ok.archived = FALSE
      WHERE o.archived = FALSE
      GROUP BY o.id, o.code, o.name, o.address
      ORDER BY o.name ASC
    `
    );

    const outletList = outletRes.rows;
    const totalOutletAktif = outletList.length;

    // =========================
    // 2) DATA BAHAN BAKU PER OUTLET (outlet_stock) + usage_per_kg dari recipe_item
    //    – Setiap outlet menampilkan semua bahan baku berdasarkan outlet_stock 
    // =========================
    let outletItems: any[] = [];
    let outletStockMap: Record<string, number> = {};
    if (outletId) {
      const stockRes = await pool.query(
        `SELECT item_id, qty FROM outlet_stock WHERE outlet_id = $1`,
        [outletId]
      );
      for (const row of stockRes.rows) {
        outletStockMap[String(row.item_id)] = Number(row.qty) || 0;
      }
    }

    // =========================
    // 3) SISA STOK (LATEST STOCK OPNAME) UNTUK OUTLET TERPILIH
    //    – Sumber data dan query mengikuti API /api/warehouse/monitor-so-outlet
    // =========================
    let latestOpname: any = null;

    // Normalisasi opnameType ke daftar kode kategori SO yang dipakai di sistem
    // Jika user kirim 'bahan_baku', kita ambil gabungan dari bahan_baku_harian, besar_rutin, besar_khusus
    const opnameTypeCodes: string[] = (() => {
      if (rawOpnameType === "bahan_baku") {
        return ["bahan_baku_harian", "besar_rutin", "besar_khusus"];
      }
      return [rawOpnameType];
    })();

    const stockOpnameId = url.searchParams.get("stock_opname_id");

    let fromDateStr = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
    let toDateStr = new Date().toISOString();

    if (week_str) {
      const parts = week_str.split('-W');
      if (parts.length === 2) {
        const year = parseInt(parts[0], 10);
        const weekNum = parseInt(parts[1], 10);
        const simpleDate = new Date(year, 0, 1 + (weekNum - 1) * 7);
        const dow = simpleDate.getDay();
        const ISOweekStart = simpleDate;
        if (dow <= 4)
            ISOweekStart.setDate(simpleDate.getDate() - simpleDate.getDay() + 1);
        else
            ISOweekStart.setDate(simpleDate.getDate() + 8 - simpleDate.getDay());
        const ISOweekEnd = new Date(ISOweekStart);
        ISOweekEnd.setDate(ISOweekStart.getDate() + 6);
        
        const toSqlFormat = (d: Date) => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${d.getHours() === 0 ? '00:00:00' : '23:59:59'}`;
        fromDateStr = toSqlFormat(ISOweekStart);
        ISOweekEnd.setHours(23, 59, 59);
        toDateStr = toSqlFormat(ISOweekEnd);
      }
    } else if (month) {
      const [y, m] = month.split('-');
      const yN = Number(y);
      const mN = Number(m);
      if (week === '1') {
        fromDateStr = `${y}-${m}-01 00:00:00`;
        toDateStr = `${y}-${m}-07 23:59:59`;
      } else if (week === '2') {
        fromDateStr = `${y}-${m}-08 00:00:00`;
        toDateStr = `${y}-${m}-14 23:59:59`;
      } else if (week === '3') {
        fromDateStr = `${y}-${m}-15 00:00:00`;
        toDateStr = `${y}-${m}-21 23:59:59`;
      } else if (week === '4') {
        const endOfMonth = new Date(yN, mN, 0).getDate();
        fromDateStr = `${y}-${m}-22 00:00:00`;
        toDateStr = `${y}-${m}-${endOfMonth} 23:59:59`;
      } else {
        const endOfMonth = new Date(yN, mN, 0).getDate();
        fromDateStr = `${y}-${m}-01 00:00:00`;
        toDateStr = `${y}-${m}-${endOfMonth} 23:59:59`;
      }
    }

    if (outletId) {
      let soWaitQuery = `
          SELECT
            so.id AS stock_opname_id,
            cat.code AS opname_type,
            so.created_at,
            sos.opname_date
          FROM stock_opname so
          JOIN master_stock_opname_category cat ON cat.id = so.so_category
          LEFT JOIN stock_opname_session sos ON so.stock_opname_session_id = sos.id
          WHERE so.outlet_id = $1
            AND so.status = 'success'
            AND cat.code = ANY($2)
      `;

      const queryParams: any[] = [outletId, opnameTypeCodes];

      if (stockOpnameId) {
        soWaitQuery += ` AND so.id = $${queryParams.length + 1}`;
        queryParams.push(stockOpnameId);
      } else if (week_str || month) {
        soWaitQuery += ` AND COALESCE(sos.opname_date, so.created_at) >= $${queryParams.length + 1}::timestamp AND COALESCE(sos.opname_date, so.created_at) <= $${queryParams.length + 2}::timestamp`;
        queryParams.push(fromDateStr, toDateStr);
      }

      soWaitQuery += ` ORDER BY COALESCE(sos.opname_date, so.created_at) DESC, so.created_at DESC LIMIT 1`;

      const opnameRes = await pool.query(
        `
        WITH latest_so AS (
          ${soWaitQuery}
        )
        SELECT 
          ls.stock_opname_id,
          ls.opname_type,
          ls.opname_date,
          so.note,
          o.id AS outlet_id,
          o.name AS outlet_name,
          soi.id AS item_detail_id,
          i.id AS item_id,
          i.name AS item_name,
          u.id AS unit_id,
          u.name AS unit_name,
          soi.qty,
          soi.damaged,
          soi.remaining_stock
        FROM latest_so ls
        JOIN stock_opname so ON so.id = ls.stock_opname_id
        LEFT JOIN outlet o ON so.outlet_id = o.id
        LEFT JOIN stock_opname_item soi ON soi.stock_opname_id = so.id
        LEFT JOIN item i ON soi.item_id = i.id
        LEFT JOIN unit u ON soi.unit_id = u.id
        ORDER BY soi.created_at ASC;
      `,
        queryParams
      );

      const rows = opnameRes.rows;
      if (rows.length > 0) {
        const header = rows[0];
        latestOpname = {
          stock_opname_id: header.stock_opname_id,
          opname_type: header.opname_type,
          opname_date: header.opname_date,
          note: header.note,
          outlet_id: header.outlet_id,
          outlet_name: header.outlet_name,
          items: rows
            .filter((r) => r.item_id)
            .map((r) => ({
              id: r.item_detail_id,
              item_id: r.item_id,
              item_name: r.item_name,
              unit_id: r.unit_id,
              unit_name: r.unit_name,
              qty: Number(r.qty),
              damaged: Number(r.damaged),
              remaining_stock: r.remaining_stock !== null ? Number(r.remaining_stock) : null,
            })),
        };
      }
    }
    if (outletId && latestOpname?.stock_opname_id) {
      const itemRes = await pool.query(
        `
        SELECT
          soi.item_id,
          so.outlet_id,
          (soi.qty - COALESCE(soi.damaged, 0)) AS outlet_qty,
          soi.qty,
          soi.damaged,
          soi.remaining_stock,
          i.name AS item_name,
          i.sku,
          i.description,
          i.image,
          COALESCE(ios.safety_stock, 0) AS safety_stock,
          COALESCE(ios.safety_stock, 0) AS safety_stock_outlet,
          soi.unit_id AS unit_id,
          u.name AS unit_name,
          ic.id AS category_id,
          ic.name AS category_name,
          i.created_at,
          i.updated_at
        FROM stock_opname_item soi
        JOIN stock_opname so ON so.id = soi.stock_opname_id
        LEFT JOIN item i ON i.id = soi.item_id
        LEFT JOIN item_category ic ON i.item_category_id = ic.id
        LEFT JOIN unit u ON u.id = soi.unit_id
        LEFT JOIN item_outlet_safety_stock ios
          ON ios.item_id = soi.item_id AND ios.outlet_id = so.outlet_id
        WHERE soi.stock_opname_id = $1
          AND ic.name ILIKE '%bahan baku%'
        ORDER BY i.name ASC
      `,
        [latestOpname.stock_opname_id]
      );
      outletItems = itemRes.rows;
    }

    // =========================
    // 4) PENGGUNAAN BAHAN BAKU DARI TRANSAKSI (7 HARI TERAKHIR)
    //    transaction, transaction_item, menu, recipe, recipe_item
    //    usage = SUM(ti.qty * ri.qty_basic) per item_id
    //    sekaligus ambil satuan dasar dari recipe_item.unit_basic_id
    // =========================
    let itemUsageMap: Record<string, number> = {};
    let itemUnitBasicMap: Record<string, string> = {};

    if (outletId) {
      const usageRes = await pool.query(
        `
        WITH bounds AS (
          SELECT
            $2::timestamp AS from_date,
            $3::timestamp AS to_date
        ), latest_recipe AS (
          SELECT DISTINCT ON (r.menu_id)
            r.id,
            r.menu_id
          FROM recipe r
          WHERE COALESCE(r.archived, FALSE) = FALSE
          ORDER BY r.menu_id, r.created_at DESC, r.updated_at DESC
        )
        SELECT
          ri.item_id,
          SUM(ti.qty * ri.qty_basic) AS total_usage,
          MAX(ub.code) AS unit_basic
        FROM transaction t
        JOIN transaction_item ti ON ti.transaction_id = t.id
        JOIN menu m ON m.id = ti.menu_id
        JOIN latest_recipe r ON r.menu_id = m.id
        JOIN recipe_item ri ON ri.recipe_id = r.id
        LEFT JOIN unit ub ON ub.id = ri.unit_basic_id AND COALESCE(ub.archived, FALSE) = FALSE
        CROSS JOIN bounds b
        WHERE t.outlet_id = $1
          AND t.status = 'success'
          AND COALESCE(t.archived, FALSE) = FALSE
          AND COALESCE(ti.archived, FALSE) = FALSE
          AND COALESCE(m.archived, FALSE) = FALSE
          AND COALESCE(ri.archived, FALSE) = FALSE
          AND ri.item_type = 'RAW_MATERIAL'
          AND (t.created_at AT TIME ZONE 'Asia/Jakarta') >= b.from_date
          AND (t.created_at AT TIME ZONE 'Asia/Jakarta') <= b.to_date
        GROUP BY ri.item_id
      `,
        [outletId, fromDateStr, toDateStr]
      );

      itemUsageMap = usageRes.rows.reduce((acc: Record<string, number>, row: any) => {
        const key = String(row.item_id);
        const val = Number(row.total_usage) || 0;
        acc[key] = val;

        if (row.unit_basic) {
          itemUnitBasicMap[key] = String(row.unit_basic);
        }

        return acc;
      }, {} as Record<string, number>);
    }

    // Map sisa stok opname per item_id dari latestOpname (jika ada)
    const opnameStockMap: Record<string, number> = (latestOpname?.items || []).reduce(
      (acc: Record<string, number>, it: any) => {
        const key = String(it.item_id);
        const qty = Number(it.qty) || 0;
        const damaged = Number((it as any).damaged ?? 0) || 0;
        const val = qty - damaged;
        acc[key] = val;
        return acc;
      },
      {} as Record<string, number>
    );

    // Gabungkan ke outletItems: pastikan item yang hanya punya usage (tanpa SO) juga ikut muncul.
    const outletItemById = new Map<string, any>();
    for (const row of outletItems) {
      outletItemById.set(String(row.item_id), row);
    }

    const missingUsageItemIds = Object.keys(itemUsageMap).filter(
      (id) => !outletItemById.has(id)
    );

    if (outletId) {
      let conditionStr = `ic.name ILIKE '%bahan baku%'`;
      if (missingUsageItemIds.length > 0) {
        conditionStr = `(${conditionStr} OR i.id = ANY($2::uuid[]))`;
      }

      const extraRes = await pool.query(
        `
        SELECT
          i.id AS item_id,
          $1::uuid AS outlet_id,
          0 AS outlet_qty,
          0 AS qty,
          0 AS damaged,
          0 AS remaining_stock,
          i.name AS item_name,
          i.sku,
          i.description,
          i.image,
          COALESCE(ios.safety_stock, 0) AS safety_stock,
          COALESCE(ios.safety_stock, 0) AS safety_stock_outlet,
          i.unit_id AS unit_id,
          u.name AS unit_name,
          ic.id AS category_id,
          ic.name AS category_name,
          i.created_at,
          i.updated_at
        FROM item i
        LEFT JOIN item_category ic ON i.item_category_id = ic.id
        LEFT JOIN unit u ON u.id = i.unit_id
        LEFT JOIN item_outlet_safety_stock ios
          ON ios.item_id = i.id AND ios.outlet_id = $1::uuid
        WHERE ${conditionStr}
          AND COALESCE(i.archived, FALSE) = FALSE
      `,
        missingUsageItemIds.length > 0 ? [outletId, missingUsageItemIds] : [outletId]
      );

      for (const row of extraRes.rows) {
        if (!outletItemById.has(String(row.item_id))) {
          outletItemById.set(String(row.item_id), row);
        }
      }
    }

    const allBaseItems = Array.from(outletItemById.values());

    // Tambahkan usage & rekomendasi kirim per item di union (SO ∪ usage)
    const enrichedOutletItems = allBaseItems.map((row) => {
      const key = String(row.item_id);
      const usage = Number(itemUsageMap[key] ?? 0);

      // Sisa Stok berdasarkan sistem: Prioritaskan remaining_stock (jika ada),
      // jika tidak ada fallback ke (qty - damaged).
      // Ini harus konsisten dengan tampilan di Monitoring SO.
      const qty = Number(row.qty ?? 0);
      const damaged = Number(row.damaged ?? 0);

      const sisaStok = (row.remaining_stock !== null && row.remaining_stock !== undefined)
        ? Number(row.remaining_stock)
        : (outletStockMap[key] || 0);

      // X1 is strictly the historical system data.
      const opnameStock = sisaStok;
      
      const stokAwal = opnameStock + usage + damaged;

      const physicalStock = (row.qty !== undefined && row.qty !== null) ? qty : opnameStock;
      const rekomendasi = usage * multiplierFactor - physicalStock;

      const unitBasic = itemUnitBasicMap[key];

      return {
        ...row,
        // Pakai satuan dasar dari recipe_item.unit_basic_id jika tersedia,
        // fallback ke unit_name existing jika tidak ada mapping.
        unit_name: unitBasic || row.unit_name,
        usage_qty: usage,
        damaged_qty: damaged,
        stok_awal: stokAwal,
        opname_stock_qty: opnameStock,       // Sisa Stok (System) historis saat opname
        actual_opname_qty: qty,           // Stok Opname (Counted)
        rekomendasi_kirim: rekomendasi > 0 ? rekomendasi : 0,
      };
    });

    // MERGE BY NAME LOGIC
    // Menggabungkan item dengan nama yang sama (case-insensitive) dan satuan yang sama.
    // Ini menangani kasus kotornya data master item (ada 2 ID berbeda untuk item bernama sama, misal dipakai beda di SO & Resep).
    const mergedMap = new Map<string, any>();

    for (const row of enrichedOutletItems) {
      const nameNorm = (row.item_name || "").trim().toLowerCase();
      const unitNorm = (row.unit_name || "").trim().toLowerCase();
      const key = `${nameNorm}|${unitNorm}`;

      if (!mergedMap.has(key)) {
        mergedMap.set(key, { ...row });
      } else {
        const prev = mergedMap.get(key);
        // Sum numeric fields
        prev.stok_awal = (Number(prev.stok_awal) || 0) + (Number(row.stok_awal) || 0);
        prev.usage_qty = (Number(prev.usage_qty) || 0) + (Number(row.usage_qty) || 0);
        prev.damaged_qty = (Number(prev.damaged_qty) || 0) + (Number(row.damaged_qty) || 0);
        prev.opname_stock_qty = (Number(prev.opname_stock_qty) || 0) + (Number(row.opname_stock_qty) || 0);
        prev.actual_opname_qty = (Number(prev.actual_opname_qty) || 0) + (Number(row.actual_opname_qty) || 0);
        prev.rekomendasi_kirim = (Number(prev.rekomendasi_kirim) || 0) + (Number(row.rekomendasi_kirim) || 0);

        // Prioritize non-zero fields if needed/attributes
        if (!prev.image && row.image) prev.image = row.image;
        if (!prev.sku && row.sku) prev.sku = row.sku;
      }
    }

    const finalItems = Array.from(mergedMap.values());

    return NextResponse.json({
      success: true,
      data: {
        outlets: {
          list: outletList,
          total_active: totalOutletAktif,
        },
        warehouse_items: finalItems,
        latest_opname: latestOpname,
      },
    });
  } catch (err: any) {
    console.error("Error in GET /api/warehouse/forecasting:", err);
    return NextResponse.json(
      {
        success: false,
        message: "Gagal mengambil data forecasting gudang",
        error: err?.message || String(err),
      },
      { status: 500 }
    );
  }
}
