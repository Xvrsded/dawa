import { NextResponse } from "next/server";
import { getPool } from "@/lib/database";
import { readAuthFromRequestPerUserAsync } from "@/lib/auth";

// Helper to get the primary warehouse for the current user
async function getPrimaryWarehouseIdForUser(userId: string) {
  const pool = getPool();
  const waRes = await pool.query(
    `SELECT w.id
       FROM warehouse_admin wa
       JOIN warehouse w ON w.id = wa.warehouse_id
      WHERE wa.user_id = $1 AND COALESCE(wa.archived, FALSE) = FALSE
      ORDER BY w.created_at ASC
      LIMIT 1`,
    [userId]
  );
  return (waRes.rows[0]?.id as string | undefined) || null;
}

// Main function to calculate aggregated forecast for a given date range
async function calculateWarehouseForecast(startDate: Date, endDate: Date, primaryWarehouseId: string, multiplier: number) {
  const pool = getPool();

  // 1. Get all active outlets
  const outlets = (await pool.query(`SELECT id, name FROM outlet WHERE archived = FALSE`)).rows;

  // 2. Get current stock & details for all items in the main warehouse
  //    Hanya ambil kategori bahan baku (exclude Peralatan dan kategori lain yang tidak relevan).
  const warehouseStockRes = await pool.query(
    `SELECT i.id, i.sku, i.name, ws.qty, u.code AS unit_code, ic.name AS category_name
     FROM warehouse_stock ws
     JOIN item i ON i.id = ws.item_id
     LEFT JOIN item_category ic ON ic.id = i.item_category_id AND COALESCE(ic.archived, FALSE) = FALSE
     LEFT JOIN unit u ON u.id = i.unit_id AND COALESCE(u.archived, FALSE) = FALSE
     WHERE ws.warehouse_id = $1
       AND ws.archived = FALSE
       AND (ic.name IS NULL OR LOWER(ic.name) <> 'peralatan')`,
    [primaryWarehouseId]
  );

  // Map stok gudang per SKU agar bisa di-link dengan data penggunaan yang juga di-key berdasarkan SKU.
  const warehouseItemDetails = warehouseStockRes.rows.reduce((acc, row) => {
    const key = (row.sku as string | null) || (row.id as string);
    acc[key] = {
      sku: row.sku as string,
      name: row.name as string,
      stokGudang: Number(row.qty) || 0,
      unitCode: row.unit_code as string | null,
    };
    return acc;
  }, {} as Record<string, { sku: string; name: string; stokGudang: number; unitCode: string | null }>);

  // 3. Aggregate usage and stock opname from all outlets
  const itemAggregates: Record<string, { penggunaan: number; sisaStok: number; outletImpact: Set<string>; unitBasic: string | null; sku: string | null }> = {};

  for (const outlet of outlets) {
    // Get usage for this outlet in the date range
    const usageRes = await pool.query(
      `SELECT ri.item_id,
              i.sku AS item_sku,
              SUM(ti.qty * ri.qty_basic) AS total_usage,
              MAX(ub.code) AS unit_basic
         FROM transaction t
         JOIN transaction_item ti ON ti.transaction_id = t.id
         JOIN menu m ON m.id = ti.menu_id
         JOIN (
           SELECT DISTINCT ON (menu_id) id, menu_id
           FROM recipe
           WHERE archived = FALSE
           ORDER BY menu_id, created_at DESC
         ) r ON r.menu_id = m.id
         JOIN recipe_item ri ON ri.recipe_id = r.id
         JOIN item i ON i.id = ri.item_id
         LEFT JOIN unit ub ON ub.id = ri.unit_basic_id AND COALESCE(ub.archived, FALSE) = FALSE
        WHERE t.outlet_id = $1
          AND t.status = 'success'
          AND t.archived = FALSE
          AND (t.created_at AT TIME ZONE 'Asia/Jakarta') >= $2
          AND (t.created_at AT TIME ZONE 'Asia/Jakarta') < $3
        GROUP BY ri.item_id, i.sku`,
      [outlet.id, startDate, endDate]
    );

    // Get latest stock opname for this outlet (all bahan baku categories)
    const opnameRes = await pool.query(
      `WITH latest_so AS (
         SELECT so.id FROM stock_opname so
         JOIN master_stock_opname_category cat ON cat.id = so.so_category
         WHERE so.outlet_id = $1
           AND so.status = 'success'
           AND cat.code IN ('bahan_baku_harian', 'besar_rutin', 'besar_khusus')
         ORDER BY so.created_at DESC, so.created_at DESC
         LIMIT 1
       )
       SELECT soi.item_id, soi.qty, soi.damaged FROM stock_opname_item soi
       JOIN latest_so ls ON ls.id = soi.stock_opname_id`,
      [outlet.id]
    );
    const opnameStockMap = opnameRes.rows.reduce((acc, row) => {
      const qty = Number(row.qty) || 0;
      const damaged = Number(row.damaged) || 0;
      acc[row.item_id] = qty - damaged;
      return acc;
    }, {} as Record<string, number>);

    // Aggregate data per item.
    //  - Pertama, gabungkan usage per item.
    //  - Kedua, pastikan item yang hanya punya stok opname (tanpa usage) juga ikut masuk.
    for (const usageRow of usageRes.rows) {
      const itemId = usageRow.item_id as string;
      const sku = (usageRow.item_sku as string | null) || null;
      const unitBasic = (usageRow.unit_basic as string | null) || null;
      if (!itemAggregates[itemId]) {
        itemAggregates[itemId] = {
          penggunaan: 0,
          sisaStok: 0,
          outletImpact: new Set(),
          unitBasic,
          sku,
        };
      }
      const usage = Number(usageRow.total_usage) || 0;
      itemAggregates[itemId].penggunaan += usage;
      itemAggregates[itemId].sisaStok += opnameStockMap[itemId] || 0;
      if (!itemAggregates[itemId].sku && sku) {
        itemAggregates[itemId].sku = sku;
      }
      if (!itemAggregates[itemId].unitBasic && unitBasic) {
        itemAggregates[itemId].unitBasic = unitBasic;
      }
      if (usage > (opnameStockMap[itemId] || 0)) {
        itemAggregates[itemId].outletImpact.add(outlet.name);
      }
    }

    // Tambahkan item yang hanya punya stok opname (sisa stok > 0) tapi tidak ada usage di minggu ini.
    for (const [itemId, qty] of Object.entries(opnameStockMap)) {
      const stok = Number(qty) || 0;
      if (stok <= 0) continue;
      if (!itemAggregates[itemId]) {
        itemAggregates[itemId] = {
          penggunaan: 0,
          sisaStok: 0,
          outletImpact: new Set(),
          unitBasic: null,
          sku: null,
        };
      }
      itemAggregates[itemId].sisaStok += stok;
      // outletImpact tidak ditandai karena belum ada kebutuhan kirim (usage = 0).
    }
  }

  // Setelah semua outlet diproses, ambil master data item (nama, SKU, unit) untuk semua item_id
  const allItemIds = Object.keys(itemAggregates);
  let itemMasterDetails: Record<string, { sku: string | null; name: string | null; unitCode: string | null; categoryName: string | null }> = {};

  if (allItemIds.length > 0) {
    const masterRes = await pool.query(
      `SELECT i.id,
              i.sku,
              i.name,
              u.code AS unit_code,
              ic.name AS category_name
         FROM item i
         LEFT JOIN unit u ON u.id = i.unit_id AND COALESCE(u.archived, FALSE) = FALSE
         LEFT JOIN item_category ic ON ic.id = i.item_category_id AND COALESCE(ic.archived, FALSE) = FALSE
        WHERE i.id = ANY($1::uuid[])`,
      [allItemIds]
    );

    itemMasterDetails = masterRes.rows.reduce((acc, row) => {
      acc[row.id] = {
        sku: (row.sku as string | null) || null,
        name: (row.name as string | null) || null,
        unitCode: (row.unit_code as string | null) || null,
        categoryName: (row.category_name as string | null) || null,
      };
      return acc;
    }, {} as Record<string, { sku: string | null; name: string | null; unitCode: string | null; categoryName: string | null }>);
  }

  // 4. Calculate detailed items and summary metrics
  const detailedItems: any[] = [];
  let totalKebutuhanMingguan = 0;
  let totalRekomendasiKirim = 0;
  let skuDefisit = 0;
  const allAffectedOutlets = new Set<string>();

  for (const itemId in itemAggregates) {
    const itemData = itemAggregates[itemId];
    const masterInfo = itemMasterDetails[itemId] || { sku: null, name: null, unitCode: null, categoryName: null };

    // Hanya proses kategori bahan baku.
    // Exclude: Peralatan, Kemasan, dan kategori lain yang ingin dikecualikan.
    if (masterInfo.categoryName) {
      const cat = masterInfo.categoryName.toLowerCase();
      if (cat === 'peralatan' || cat === 'kemasan') {
        continue;
      }
    }

    // Link stok gudang menggunakan SKU (agar konsisten dengan warehouse-item),
    // fallback ke itemId jika SKU tidak tersedia.
    const effectiveSku = itemData.sku || masterInfo.sku || null;
    const warehouseKey = effectiveSku || itemId;
    const warehouseInfo = warehouseItemDetails[warehouseKey];

    const rekomendasiKirim = itemData.penggunaan * multiplier - itemData.sisaStok;
    const finalRekomendasi = Math.max(0, rekomendasiKirim);

    // Outlet impact hanya relevan jika memang ada rekomendasi kirim (> 0).
    const effectiveOutletImpact = finalRekomendasi > 0 ? itemData.outletImpact : new Set<string>();

    const stokGudang = warehouseInfo ? warehouseInfo.stokGudang : 0;

    // Coverage mengikuti definisi di UI:
    // Coverage = (Stok Gudang − Total Rekomendasi Kirim) ÷ Total Penggunaan Mingguan
    const remainingStock = stokGudang - finalRekomendasi; // stok sisa di gudang setelah semua rekomendasi dikirim
    const usage = itemData.penggunaan;

    const coverage = usage > 0 ? remainingStock / usage : Infinity;

    // Penentuan status konsisten dengan tooltip di frontend:
    // Jika Coverage ≤ 0      → Defisit
    // Jika 0 < Coverage < 1  → Risky
    // Jika Coverage ≥ 1      → Aman
    let status: 'aman' | 'risky' | 'defisit' = 'aman';
    if (Number.isFinite(coverage)) {
      if (coverage <= 0) {
        status = 'defisit';
      } else if (coverage < 1) {
        status = 'risky';
      } else {
        status = 'aman';
      }
    }

    detailedItems.push({
      id: itemId,
      bahanBaku: `${effectiveSku || warehouseInfo?.sku || ''} / ${warehouseInfo?.name || masterInfo.name || ''}`.trim(),
      penggunaanMingguan: itemData.penggunaan,
      sisaStokOpname: itemData.sisaStok,
      rekomendasiKirim: finalRekomendasi,
      stokGudang,
      coverage,
      outletImpact: Array.from(effectiveOutletImpact).join(', '),
      unitCode: warehouseInfo?.unitCode || masterInfo.unitCode,
      unitBasic: itemData.unitBasic,
      status,
    });

    // Update summary metrics
    totalKebutuhanMingguan += itemData.penggunaan;
    totalRekomendasiKirim += finalRekomendasi;
    if (status === 'defisit') {
      skuDefisit++;
    }
    effectiveOutletImpact.forEach(name => allAffectedOutlets.add(name));
  }

  return {
    summary: {
      totalKebutuhanMingguan,
      totalRekomendasiKirim,
      itemDefisit: skuDefisit,
      outletTerpengaruh: allAffectedOutlets.size,
    },
    detailedItems,
  };
}

export async function GET(req: Request) {
  try {
    const { user, error } = await readAuthFromRequestPerUserAsync(req as any);
    if (error || !user) {
      return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
    }
    const primaryWarehouseId = await getPrimaryWarehouseIdForUser(user.id);
    if (!primaryWarehouseId) {
      return NextResponse.json({ success: false, message: "User warehouse not configured" }, { status: 400 });
    }

    const url = new URL(req.url);
    const multiplier = Number(url.searchParams.get("multiplier")) || 1.2;

    // Define date ranges
    const today = new Date();
    const dayOfWeek = today.getDay();
    const startOfWeek = new Date(today);
    startOfWeek.setDate(today.getDate() - dayOfWeek + (dayOfWeek === 0 ? -6 : 1));
    startOfWeek.setHours(0, 0, 0, 0);
    const endOfWeek = new Date(startOfWeek);
    endOfWeek.setDate(startOfWeek.getDate() + 7);

    const startOfLastWeek = new Date(startOfWeek);
    startOfLastWeek.setDate(startOfWeek.getDate() - 7);
    const endOfLastWeek = new Date(startOfWeek);

    // Fetch data for both weeks
    const currentWeekData = await calculateWarehouseForecast(startOfWeek, endOfWeek, primaryWarehouseId, multiplier);
    const lastWeekData = await calculateWarehouseForecast(startOfLastWeek, endOfLastWeek, primaryWarehouseId, multiplier);

    const perubahanVsMingguLalu = (
        (currentWeekData.summary.totalKebutuhanMingguan - lastWeekData.summary.totalKebutuhanMingguan) /
        (lastWeekData.summary.totalKebutuhanMingguan || 1)
    ) * 100;

    // Combine summary with comparison
    const finalSummary = {
      ...currentWeekData.summary,
      perubahanVsMingguLalu,
    };
    
    // For week-toggle functionality, we can send both summaries
    const lastWeekSummary = {
        ...lastWeekData.summary,
        perubahanVsMingguLalu: 0, // Or calculate its own change if needed
    };

    return NextResponse.json({
      success: true,
      data: {
        current: {
          summary: finalSummary,
          details: currentWeekData.detailedItems,
        },
        last: {
          summary: lastWeekSummary, // Sending last week's summary for the toggle
          details: lastWeekData.detailedItems, // and details
        }
      },
    });

  } catch (err: any) {
    console.error("Error in forecasting-warehouse API:", err);
    return NextResponse.json(
      { success: false, message: "Internal Server Error", error: err.message },
      { status: 500 }
    );
  }
}
