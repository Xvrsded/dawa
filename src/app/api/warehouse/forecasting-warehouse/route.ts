import { NextRequest, NextResponse } from "next/server";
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
    `SELECT i.id,
            i.sku,
            i.name,
            ws.qty,
            u.code AS unit_code,
            ic.name AS category_name,
            wi.base_cost
       FROM warehouse_stock ws
       JOIN item i ON i.id = ws.item_id
       LEFT JOIN warehouse_item wi
         ON wi.item_id = ws.item_id
        AND wi.warehouse_id = ws.warehouse_id
       LEFT JOIN item_category ic ON ic.id = i.item_category_id AND COALESCE(ic.archived, FALSE) = FALSE
       LEFT JOIN unit u ON u.id = i.unit_id AND COALESCE(u.archived, FALSE) = FALSE
      WHERE ws.warehouse_id = $1
        AND ws.archived = FALSE`,
    [primaryWarehouseId]
  );

  // Map stok gudang per SKU agar bisa di-link dengan data penggunaan yang juga di-key berdasarkan SKU.
  const warehouseItemDetails = warehouseStockRes.rows.reduce((acc, row) => {
    const key = (row.sku as string | null) || (row.id as string);
    
    let unitCode = row.unit_code as string | null;
    let stokGudang = Number(row.qty) || 0;
    let baseCost = row.base_cost !== null && row.base_cost !== undefined ? Number(row.base_cost) : 0;
    
    if (unitCode?.toLowerCase() === 'kg') {
      stokGudang *= 1000;
      baseCost /= 1000;
      unitCode = 'gr';
    }
    
    acc[key] = {
      sku: row.sku as string,
      name: row.name as string,
      stokGudang,
      unitCode,
      baseCost,
      categoryName: row.category_name as string | null,
    };
    return acc;
  }, {} as Record<string, { sku: string | null; name: string; stokGudang: number; unitCode: string | null; baseCost: number; categoryName: string | null }>);

  // 3. Aggregate usage and stock opname from all outlets
  const itemAggregates: Record<string, { penggunaan: number; sisaStok: number; unitBasic: string | null; sku: string | null }> = {};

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
         LEFT JOIN unit ub ON ub.id = i.unit_id AND COALESCE(ub.archived, FALSE) = FALSE
        WHERE t.outlet_id = $1
          AND t.status = 'success'
          AND t.archived = FALSE
          AND (t.created_at AT TIME ZONE 'Asia/Jakarta') >= $2
          AND (t.created_at AT TIME ZONE 'Asia/Jakarta') < $3
        GROUP BY ri.item_id, i.sku`,
      [outlet.id, startDate, endDate]
    );

    // Get latest real-time stock for this outlet
    const outletStockRes = await pool.query(
      `SELECT item_id, qty FROM outlet_stock
       WHERE outlet_id = $1`,
      [outlet.id]
    );
    const opnameStockMap = outletStockRes.rows.reduce((acc, row) => {
      const qty = Number(row.qty) || 0;
      if (row.item_id) {
        acc[row.item_id] = qty;
      }
      return acc;
    }, {} as Record<string, number>);

    // Aggregate data per item.
    //  - Pertama, gabungkan usage per item.
    //  - Kedua, pastikan item yang hanya punya stok opname (tanpa usage) juga ikut masuk.
    for (const usageRow of usageRes.rows) {
      const itemId = usageRow.item_id as string;
      if (!itemId) continue; // Skip invalid IDs

      const sku = (usageRow.item_sku as string | null) || null;
      const unitBasic = (usageRow.unit_basic as string | null) || null;
      if (!itemAggregates[itemId]) {
        itemAggregates[itemId] = {
          penggunaan: 0,
          sisaStok: 0,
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
    }

    // Tambahkan item yang hanya punya stok opname (sisa stok > 0) tapi tidak ada usage di minggu ini.
    for (const [itemId, qty] of Object.entries(opnameStockMap)) {
      if (!itemId || itemId === 'null' || itemId === 'undefined') continue;

      const stok = Number(qty) || 0;
      if (stok <= 0) continue;
      if (!itemAggregates[itemId]) {
        itemAggregates[itemId] = {
          penggunaan: 0,
          sisaStok: 0,
          unitBasic: null,
          sku: null,
        };
      }
      itemAggregates[itemId].sisaStok += stok;
    }
  }

  // Setelah semua outlet diproses, ambil master data item (nama, SKU, unit) untuk semua item_id
  const rawItemIds = Object.keys(itemAggregates);
  // Filter only valid UUIDs to prevent crash in SQL query
  const allItemIds = rawItemIds.filter(id =>
    id &&
    id !== 'null' &&
    id !== 'undefined' &&
    // Simple regex check for UUID format (8-4-4-4-12 hex digits)
    /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/.test(id)
  );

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
  const detailedItemsMap: Record<string, any> = {};
  let totalKebutuhanMingguan = 0; // now represents total NOMINAL kebutuhan mingguan (Rp)
  let totalRekomendasiKirim = 0; // now represents total NOMINAL rekomendasi kirim (Rp)

  const warehouseItemDetailsByName: Record<string, any> = {};
  for (const key in warehouseItemDetails) {
    const item = warehouseItemDetails[key];
    if (item.name) {
      warehouseItemDetailsByName[item.name.trim().toLowerCase()] = item;
    }
  }

  for (const itemId in itemAggregates) {
    // Skip if ID was filtered out from master query (safeguard)
    if (!allItemIds.includes(itemId)) continue;

    const itemData = itemAggregates[itemId];
    const masterInfo = itemMasterDetails[itemId] || { sku: null, name: null, unitCode: null, categoryName: null };

    const effectiveSku = itemData.sku || masterInfo.sku || null;

    // Normalize usage data
    let unitBasic = itemData.unitBasic || masterInfo.unitCode;
    let penggunaan = itemData.penggunaan;
    let sisaStok = itemData.sisaStok;

    if (unitBasic?.toLowerCase() === 'kg') {
      penggunaan *= 1000;
      sisaStok *= 1000;
      unitBasic = 'gr';
    }

    // Try finding warehouse data by SKU or ID
    const warehouseKeyLookup = effectiveSku || itemId;
    let warehouseInfo = warehouseItemDetails[warehouseKeyLookup];

    // If not found, try by name
    const rawName = masterInfo.name || warehouseInfo?.name || '';
    const itemName = rawName.trim().toLowerCase();
    
    if (!warehouseInfo && itemName) {
      warehouseInfo = warehouseItemDetailsByName[itemName];
    }
    
    // Group Key prioritizes SKU, then Name, then Item ID
    const groupKey = effectiveSku || (itemName || itemId);

    if (!detailedItemsMap[groupKey]) {
      const finalCategoryName = masterInfo.categoryName || warehouseInfo?.categoryName;
      let bahanBakuName = warehouseInfo?.name || masterInfo.name || '';
      let displaySku = effectiveSku || warehouseInfo?.sku || '';
      let bahanBakuDisplay = displaySku ? `${displaySku} / ${bahanBakuName}` : bahanBakuName;
      
      detailedItemsMap[groupKey] = {
        id: groupKey,
        bahanBaku: bahanBakuDisplay.trim(),
        penggunaanMingguan: 0,
        sisaStokOpname: 0,
        rekomendasiKirim: 0,
        stokGudang: warehouseInfo ? warehouseInfo.stokGudang : 0,
        unitCode: warehouseInfo?.unitCode || unitBasic,
        unitBasic: unitBasic,
        baseCost: warehouseInfo ? warehouseInfo.baseCost : 0,
        categoryName: finalCategoryName,
      };
    }

    detailedItemsMap[groupKey].penggunaanMingguan += penggunaan;
    detailedItemsMap[groupKey].sisaStokOpname += sisaStok;
    if (!detailedItemsMap[groupKey].unitBasic && unitBasic) {
      detailedItemsMap[groupKey].unitBasic = unitBasic;
    }
  }

  const detailedItems = Object.values(detailedItemsMap).map((item: any) => {
    const rekomendasiKirim = item.penggunaanMingguan * multiplier - item.stokGudang;
    const finalRekomendasi = Math.max(0, rekomendasiKirim);

    item.rekomendasiKirim = finalRekomendasi;

    const baseCost = item.baseCost;
    if (baseCost > 0) {
      if (item.penggunaanMingguan > 0) {
        totalKebutuhanMingguan += baseCost * item.penggunaanMingguan;
      }
      if (finalRekomendasi > 0) {
        totalRekomendasiKirim += baseCost * finalRekomendasi;
      }
    }

    // Dihapus baris delete item.baseCost agar frontend bisa memakainya
    return item;
  });

  return {
    summary: {
      totalKebutuhanMingguan,
      totalRekomendasiKirim,
    },
    detailedItems,
  };
}

export async function GET(req: NextRequest) {
  try {
    const { user, error } = await readAuthFromRequestPerUserAsync(req);
    if (error || !user) {
      return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
    }
    const primaryWarehouseId = await getPrimaryWarehouseIdForUser(user.id);
    if (!primaryWarehouseId) {
      return NextResponse.json({ success: false, message: "User warehouse not configured" }, { status: 400 });
    }

    const url = new URL(req.url);
    const multiplier = Number(url.searchParams.get("multiplier")) || 1.2;

    const reqStartDate = url.searchParams.get("startDate");
    const reqEndDate = url.searchParams.get("endDate");

    let startOfWeek: Date;
    let endOfWeek: Date;
    let startOfLastWeek: Date | null = null;
    let endOfLastWeek: Date | null = null;

    if (reqStartDate && reqEndDate) {
      // Menghindari timezone bug (JavaScript parser will assume local timezone if not specified,
      // and database compares it with AT TIME ZONE 'Asia/Jakarta').
      // We explicitly set it to Asia/Jakarta (+07:00).
      startOfWeek = new Date(`${reqStartDate}T00:00:00+07:00`);
      // Use next-day midnight as exclusive upper bound so all transactions on endDate are included
      const nextDay = new Date(`${reqEndDate}T00:00:00+07:00`);
      nextDay.setDate(nextDay.getDate() + 1);
      endOfWeek = nextDay;
    } else {
      const today = new Date();
      const dayOfWeek = today.getDay();
      startOfWeek = new Date(today);
      startOfWeek.setDate(today.getDate() - dayOfWeek + (dayOfWeek === 0 ? -6 : 1));
      startOfWeek.setHours(0, 0, 0, 0);
      endOfWeek = new Date(startOfWeek);
      endOfWeek.setDate(startOfWeek.getDate() + 7);

      startOfLastWeek = new Date(startOfWeek);
      startOfLastWeek.setDate(startOfWeek.getDate() - 7);
      endOfLastWeek = new Date(startOfWeek);
    }

    // Fetch data for the requested period
    const currentWeekData = await calculateWarehouseForecast(startOfWeek, endOfWeek, primaryWarehouseId, multiplier);

    let lastWeekData = null;
    if (startOfLastWeek && endOfLastWeek) {
      lastWeekData = await calculateWarehouseForecast(startOfLastWeek, endOfLastWeek, primaryWarehouseId, multiplier);
    }

    return NextResponse.json({
      success: true,
      data: {
        current: {
          summary: currentWeekData.summary,
          details: currentWeekData.detailedItems,
          dateRange: {
            startDate: startOfWeek.toISOString(),
            endDate: new Date(endOfWeek.getTime() - 1).toISOString(),
          },
        },
        ...(lastWeekData && {
          last: {
            summary: lastWeekData.summary,
            details: lastWeekData.detailedItems,
            dateRange: {
              startDate: startOfLastWeek!.toISOString(),
              endDate: new Date(endOfLastWeek!.getTime() - 1).toISOString(),
            },
          }
        }),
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
