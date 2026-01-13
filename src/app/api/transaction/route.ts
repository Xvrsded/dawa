import { NextRequest, NextResponse } from "next/server";
import { getPool } from "@/lib/database";
import { v4 as uuidv4 } from "uuid";
import {
  readAuthFromRequestPerUserAsync,
  getOutletIdForUser,
} from "@/lib/auth";

// Simple in-memory lock per-outlet to prevent concurrent transaction writes
// NOTE: This is process-local and won't sync across multiple server instances.
// It's suitable for single-process dev or when a shared lock is not required.
// ======================
// 🟢 GET: Ambil data transaksi lengkap (2 hari terakhir)
// ======================
export async function GET(req: NextRequest) {
  try {
    const pool = getPool();

    // Filter by current user's outlet (optional)
    const { user, error } = await readAuthFromRequestPerUserAsync(req);
    if (error || !user) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }
    const url = new URL(req.url);
    const startDateParam = url.searchParams.get("start_date");
    const endDateParam = url.searchParams.get("end_date");
    const outletIdParam = url.searchParams.get("outlet_id");

    // Resolve outlet yang terkait dengan user yang login (opsional)
    // Urutan prioritas:
    // 1. Jika client mengirim outlet_id -> gunakan itu untuk filter
    // 2. Jika tidak, fallback ke mapping outlet_keeper (getOutletIdForUser)
    // 3. Jika tetap tidak ada -> jangan filter by outlet (lihat semua outlet)
    let resolvedOutletId: string | null = outletIdParam;
    if (!resolvedOutletId) {
      resolvedOutletId = await getOutletIdForUser(user.id);
    }

    // Get full_name from user
    const userRes = await pool.query(
      'SELECT full_name FROM "user" WHERE id = $1 LIMIT 1',
      [user.id]
    );
    const userFullName =
      userRes.rows.length > 0 ? userRes.rows[0].full_name : null;

    const query = `
      SELECT 
        t.id AS transaction_id,
        t.order_number,
        t.total_amount,
        t.total_cost,
        t.discount_amount,
        t.payment_method_id,
        t.reciept_url,
        t.note,
        t.status,
        t.created_at,
        t.updated_at,
        t.customer_id AS customer_id,
        c.full_name AS customer_name,
        c.wa_number AS customer_wa,
        t.outlet_id AS outlet_id,
        o.name AS outlet_name,
        ti.id AS item_id,
        ti.menu_id,
        m.name AS menu_name,
        ti.qty,
        ti.unit_price,
        ti.discount,
        ti.unit_cost,
        ti.line_total,
        ti.note AS item_note,
        ti.created_at AS item_created_at,
        ti.updated_at AS item_updated_at
      FROM transaction t
      LEFT JOIN customer c ON c.id = t.customer_id
      LEFT JOIN outlet o ON o.id = t.outlet_id
      LEFT JOIN transaction_item ti ON ti.transaction_id = t.id
      LEFT JOIN menu m ON m.id = ti.menu_id
      WHERE t.status <> 'draft'
      /*DATE_FILTER*/
      /*OUTLET_FILTER*/
      ORDER BY t.created_at DESC, ti.id ASC;
    `;

    let finalQuery = query;
    const params: any[] = [];

    // Date filter (optional)
    if (startDateParam && endDateParam) {
      finalQuery = finalQuery.replace(
        "/*DATE_FILTER*/",
        `AND t.created_at >= $${params.length + 1} AND t.created_at < ($${
          params.length + 2
        }::timestamp + INTERVAL '1 day')`
      );
      params.push(startDateParam, endDateParam);
    } else if (startDateParam) {
      finalQuery = finalQuery.replace(
        "/*DATE_FILTER*/",
        `AND t.created_at >= $${params.length + 1}`
      );
      params.push(startDateParam);
    } else if (endDateParam) {
      finalQuery = finalQuery.replace(
        "/*DATE_FILTER*/",
        `AND t.created_at < ($${
          params.length + 1
        }::timestamp + INTERVAL '1 day')`
      );
      params.push(endDateParam);
    } else {
      finalQuery = finalQuery.replace("/*DATE_FILTER*/", "");
    }

    // Filter berdasarkan outlet jika tersedia
    if (resolvedOutletId) {
      finalQuery = finalQuery.replace(
        "/*OUTLET_FILTER*/",
        ` AND t.outlet_id = $${params.length + 1}`
      );
      params.push(resolvedOutletId);
    } else {
      finalQuery = finalQuery.replace("/*OUTLET_FILTER*/", "");
    }

    let result = await pool.query(finalQuery, params);

    // Fallback: if no rows, try without joins (just transaction table)
    if (result.rowCount === 0) {
      let q = `
        SELECT
          t.id AS transaction_id,
          t.order_number,
          t.total_amount,
          t.total_cost,
          t.discount_amount,
          t.payment_method,
          t.reciept_url,
          t.note,
          t.status,
          t.created_at,
          t.updated_at,
          t.customer_id AS customer_id,
          t.outlet_id AS outlet_id
        FROM transaction t
        WHERE t.status <> 'draft'
        /*DATE_FILTER*/
        /*OUTLET_FILTER*/
        ORDER BY t.created_at DESC, t.id ASC
      `;
      let p: any[] = [];
      // reuse same filters
      if (startDateParam && endDateParam) {
        q = q.replace(
          "/*DATE_FILTER*/",
          `AND t.created_at >= $${p.length + 1} AND t.created_at < ($${
            p.length + 2
          }::timestamp + INTERVAL '1 day')`
        );
        p.push(startDateParam, endDateParam);
      } else if (startDateParam) {
        q = q.replace(
          "/*DATE_FILTER*/",
          `AND t.created_at >= $${p.length + 1}`
        );
        p.push(startDateParam);
      } else if (endDateParam) {
        q = q.replace(
          "/*DATE_FILTER*/",
          `AND t.created_at < ($${p.length + 1}::timestamp + INTERVAL '1 day')`
        );
        p.push(endDateParam);
      } else {
        q = q.replace("/*DATE_FILTER*/", "");
      }
      // Filter berdasarkan outlet jika tersedia
      if (resolvedOutletId) {
        q = q.replace(
          "/*OUTLET_FILTER*/",
          ` AND t.outlet_id = $${p.length + 1}`
        );
        p.push(resolvedOutletId);
      } else {
        q = q.replace("/*OUTLET_FILTER*/", "");
      }
      result = await pool.query(q, p);
    }

    // 🔄 Kelompokkan item berdasarkan transaksi
    const transactions: Record<string, any> = {};

    for (const row of result.rows) {
      const txId = row.transaction_id || row.id;

      if (!transactions[txId]) {
        transactions[txId] = {
            id: txId,
            order_number: row.order_number,
            total_amount: row.total_amount,
            total_cost: row.total_cost,
            discount_amount: row.discount_amount,
            payment_method_id: row.payment_method_id,
            reciept_url: row.reciept_url,
            note: row.note,
            status: row.status,
            created_at: row.created_at,
            updated_at: row.updated_at,
            full_name: userFullName, // Add full_name to response
            customer: {
              id: row.customer_id,
              name: row.customer_name,
              wa_number: row.customer_wa,
            },
            outlet: {
              id: row.outlet_id,
              name: row.outlet_name,
            },
            items: [],
          };
      }

      if (row.item_id) {
        transactions[txId].items.push({
          id: row.item_id,
          menu_id: row.menu_id,
          menu_name: row.menu_name,
          qty: row.qty,
          unit_price: row.unit_price,
          discount: row.discount,
          unit_cost: row.unit_cost,
          line_total: row.line_total,
          note: row.item_note,
          created_at: row.item_created_at,
          updated_at: row.item_updated_at,
        });
      }
    }

    // Backfill order_number if it's missing in query results (to ensure UI shows TRX-...)
    const missingOrderNumberTxIds = Object.values(transactions)
      .filter((t: any) => !t?.order_number)
      .map((t: any) => t?.id)
      .filter(Boolean);

    if (missingOrderNumberTxIds.length > 0) {
      const backfillRes = await pool.query(
        `SELECT id, order_number FROM transaction WHERE id = ANY($1::uuid[])`,
        [missingOrderNumberTxIds]
      );
      const map = new Map<string, any>();
      for (const r of backfillRes.rows || []) {
        map.set(r.id, r.order_number);
      }
      for (const txId of missingOrderNumberTxIds) {
        if (transactions[txId] && map.has(txId)) {
          transactions[txId].order_number = map.get(txId);
        }
      }
    }

    return NextResponse.json({
      success: true,
      total: Object.keys(transactions).length,
      data: Object.values(transactions),
    });
  } catch (error: any) {
    console.error("Error fetching transaction data:", error);
    return NextResponse.json(
      {
        success: false,
        message: "Gagal mengambil data transaksi",
        error: error.message,
      },
      { status: 500 }
    );
  }
}

export async function PUT(request: NextRequest) {
  const client = await getPool().connect();
  let outlet_id: string | null = null;
  const menuLocks: string[] = []; // Track menu promo locks for cleanup

  try {
    const {
      customer_name,
      wa_number,
      order_number,
      total_amount,
      total_cost,
      discount_amount,
      paid_amount,
      change_amount,
      payment_method_id,
      order_type,
      reciept_url,
      note,
      status,
      items, // array: [{ menu_id, qty, unit_price, unit_cost }]
      ignore_promo,
      ignore_promo_ids,
    } = await request.json();

    const effectiveOrderNumber =
      typeof order_number === "string" && order_number.trim()
        ? order_number.trim()
        : null;

    // Status transaksi yang telah dinormalisasi, digunakan untuk insert dan logika stok
    let normalizedStatus: string = "draft";

    const { user, error } = await readAuthFromRequestPerUserAsync(request);
    if (error || !user) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }
    outlet_id = await getOutletIdForUser(user.id);
    if (!outlet_id) {
      return NextResponse.json(
        { success: false, message: "Outlet pengguna tidak ditemukan" },
        { status: 400 }
      );
    }

    // PostgreSQL advisory lock per-outlet (blocking) untuk mencegah penulisan
    // transaksi bersamaan pada outlet yang sama. Request lain akan menunggu
    // sampai lock tersedia, bukan menerima error khusus.
    await client.query("SELECT pg_advisory_lock(hashtext($1))", [
      String(outlet_id),
    ]);
    console.info("[TX PUT] advisory lock acquired", {
      outlet_id,
    });

    await client.query("BEGIN");

    // Opsi: abaikan seluruh logika promo jika diminta oleh client (global)
    const skipPromo = Boolean(ignore_promo);
    // Opsi: abaikan promo hanya untuk menu_id tertentu (per-produk)
    const ignorePromoIdsSet = new Set(
      Array.isArray(ignore_promo_ids)
        ? ignore_promo_ids.map((v: any) => String(v))
        : []
    );

    // 0️⃣ Validasi kuota promo (menu_promo_item.used_qty).
    //    - Jika kuota TIDAK cukup untuk salah satu item => ROLLBACK dan kirim 409 PROMO_EXHAUSTED.
    //    - Jika kuota cukup => baru update used_qty di akhir (tetap di dalam transaksi + advisory lock).
    if (!skipPromo && Array.isArray(items) && items.length > 0) {
      // Debug: log payload items mentah yang akan dicek promonya
      try {
        console.info("[TX POST] promo raw items", {
          outlet_id,
          items: items.map((it: any) => ({
            menu_id: it?.menu_id,
            qty: it?.qty,
            promo_qty: (it as any)?.promo_qty,
            discount: it?.discount,
            unit_price: it?.unit_price,
          })),
        });
      } catch {}
      const exhaustedItems: {
        menu_id: string;
        requested_qty: number;
        available_qty: number;
      }[] = [];

      // Pass 1: hitung ketersediaan promo tanpa mengubah data
      // Lock per menu_id untuk mencegah race condition antar outlet.
      // Menggunakan advisory lock blocking sehingga request lain menunggu
      // daripada menerima error khusus.
      menuLocks.length = 0; // Reset array
      for (const item of items) {
        const menuId = item?.menu_id;
        const requestedQty = Number(item?.qty || 0);
        if (!menuId || !requestedQty || requestedQty <= 0) continue;

        // Jika menu ini diminta untuk mengabaikan promo, lewati cek kuota
        if (ignorePromoIdsSet.has(String(menuId))) {
          continue;
        }

        // Jika menu ini diminta untuk mengabaikan promo, lewati cek kuota
        if (ignorePromoIdsSet.has(String(menuId))) {
          continue;
        }

        // Advisory lock per menu_id (global, bukan per outlet) - blocking
        await client.query("SELECT pg_advisory_lock(hashtext($1))", [
          `menu_promo_${menuId}`,
        ]);
        console.info("[TX PUT] menu promo lock acquired", {
          menu_id: menuId,
          outlet_id,
        });
        menuLocks.push(String(menuId));

        const promoRowsRes = await client.query(
          `SELECT i.id,
                  i.menu_promo_id,
                  i.menu_id,
                  i.qty,
                  i.used_qty,
                  i.expired_at
           FROM menu_promo_item i
           JOIN menu_promo p ON p.id = i.menu_promo_id
           WHERE i.menu_id = $1
             -- Jangan filter i.is_active di sini; kita tetap perlu tahu kalau kuota sudah habis
             AND COALESCE(p.is_active, true) = true
             AND (
               p.promo_start_date IS NULL OR p.promo_start_date <= CURRENT_DATE
             )
             AND (
               p.promo_end_date IS NULL OR p.promo_end_date >= CURRENT_DATE
             )
             -- Abaikan baris yang expired lebih dari ~2 menit lalu
             AND (
               i.expired_at IS NULL OR i.expired_at > NOW() - INTERVAL '2 minutes'
             )
           FOR UPDATE`,
          [menuId]
        );

        const promoRows = promoRowsRes.rows || [];
        if (promoRows.length === 0) continue;

        let totalAvailable = 0;
        let unlimited = false;
        const debugPromoRows: any[] = [];
        for (const row of promoRows) {
          const q = row.qty == null ? null : Number(row.qty);
          const u = row.used_qty == null ? 0 : Number(row.used_qty);

          if (q == null || !Number.isFinite(q) || q <= 0) {
            // Kuota tak terbatas untuk baris ini
            unlimited = true;
            break;
          }

          const avail = Math.max(0, q - u);
          totalAvailable += avail;

          debugPromoRows.push({
            id: row.id,
            menu_promo_id: row.menu_promo_id,
            qty: q,
            used_qty: u,
            avail,
          });
        }

        // Jika kuota TIDAK mencukupi untuk qty yang diminta (totalAvailable < requestedQty)
        // dan bukan kuota tak terbatas, tandai sebagai exhausted agar transaksi diblok
        // dan frontend bisa menampilkan Promo Exhausted Modal.
        // Anggap exhausted hanya ketika sama sekali tidak ada kuota promo tersisa
        // untuk menu ini (totalAvailable <= 0). Dengan begitu, jika masih ada
        // kuota > 0, transaksi pertama yang masuk akan diloloskan dan memakai
        // kuota terakhir, dan baru transaksi berikutnya yang akan menerima
        // 409 PROMO_EXHAUSTED.
        const exhausted = !unlimited && totalAvailable <= 0;
        console.info("[TX PUT] promo check", {
          menu_id: menuId,
          requestedQty,
          totalAvailable,
          unlimited,
          exhausted,
        });

        if (exhausted) {
          exhaustedItems.push({
            menu_id: String(menuId),
            requested_qty: requestedQty,
            available_qty: totalAvailable,
          });
        }
      }

      // Jika ada item yang kehabisan kuota promo, batalkan transaksi ini dan beri tahu frontend
      if (exhaustedItems.length > 0) {
        console.warn("[TX PUT] promo exhausted, rollback & 409", {
          outlet_id,
          exhaustedItems,
        });
        // Release menu locks sebelum rollback
        for (const menuId of menuLocks) {
          try {
            await client.query("SELECT pg_advisory_unlock(hashtext($1))", [
              `menu_promo_${menuId}`,
            ]);
          } catch (e) {
            console.warn("Failed to release menu promo lock:", e);
          }
        }
        await client.query("ROLLBACK");
        return NextResponse.json(
          {
            success: false,
            code: "PROMO_EXHAUSTED",
            message: "Kuota promo tidak mencukupi untuk beberapa produk.",
            exhausted_items: exhaustedItems,
          },
          { status: 409 }
        );
      }

      // Pass 2: semua aman => update used_qty hanya untuk baris yang benar-benar memakai promo
      for (const item of items) {
        const menuId = item?.menu_id;
        const qty = Number(item?.qty || 0);
        const promoQtyRaw = Number((item as any)?.promo_qty ?? 0);
        // Jika promo_qty tersedia (>0) gunakan itu, kalau tidak gunakan qty penuh
        const requestedQty = promoQtyRaw > 0 ? promoQtyRaw : qty;
        const rawDiscount = Number(item?.discount || 0);
        if (!menuId || !requestedQty || requestedQty <= 0) continue;

        // Jangan update kuota promo untuk pembelian normal (tanpa diskon).
        // Jika promo_qty tidak dikirim namun discount > 0, kita tetap
        // menganggap seluruh qty baris ini memakai promo.
        if (!rawDiscount || rawDiscount <= 0) {
          continue;
        }

        // Abaikan juga untuk menu yang diminta di-ignore promonya
        if (ignorePromoIdsSet.has(String(menuId))) {
          continue;
        }

        const promoRowsRes = await client.query(
          `SELECT i.id,
                  i.menu_promo_id,
                  i.menu_id,
                  i.qty,
                  i.used_qty,
                  i.expired_at
           FROM menu_promo_item i
           JOIN menu_promo p ON p.id = i.menu_promo_id
           WHERE i.menu_id = $1
             -- Jangan filter i.is_active di sini; kuota habis tetap harus terdeteksi
             AND COALESCE(p.is_active, true) = true
             AND (
               p.promo_start_date IS NULL OR p.promo_start_date <= CURRENT_DATE
             )
             AND (
               p.promo_end_date IS NULL OR p.promo_end_date >= CURRENT_DATE
             )
             -- Abaikan baris yang expired lebih dari ~2 menit lalu
             AND (
               i.expired_at IS NULL OR i.expired_at > NOW() - INTERVAL '2 minutes'
             )
           FOR UPDATE`,
          [menuId]
        );

        const promoRows = promoRowsRes.rows || [];
        if (promoRows.length === 0) continue;

        let totalAvailable = 0;
        let unlimited = false;

        for (const row of promoRows) {
          const q = row.qty == null ? null : Number(row.qty);
          const u = row.used_qty == null ? 0 : Number(row.used_qty);

          if (q == null || !Number.isFinite(q) || q <= 0) {
            unlimited = true;
            break;
          }

          const avail = Math.max(0, q - u);
          totalAvailable += avail;
        }

        const effectiveRequested = unlimited
          ? requestedQty
          : Math.min(totalAvailable, requestedQty);

        let remainingToApply = unlimited ? 0 : effectiveRequested;

        for (const row of promoRows) {
          if (remainingToApply <= 0) break;

          const q = row.qty == null ? null : Number(row.qty);
          const u = row.used_qty == null ? 0 : Number(row.used_qty);

          if (q == null || !Number.isFinite(q) || q <= 0) {
            // Baris dengan kuota tak terbatas tidak perlu update used_qty
            break;
          }

          const avail = Math.max(0, q - u);
          if (avail <= 0) continue;

          const applyQty = Math.min(avail, remainingToApply);
          const newUsed = u + applyQty;
          const deactivate = q > 0 && newUsed >= q;

          await client.query(
            `UPDATE menu_promo_item
               SET used_qty = $1,
                   is_active = CASE WHEN $3 THEN false ELSE is_active END,
                   expired_at = CASE WHEN $3 THEN NOW() ELSE expired_at END,
                   updated_at = NOW()
             WHERE id = $2`,
            [newUsed, row.id, deactivate]
          );

          remainingToApply -= applyQty;
        }
      }
    }

    // 1️⃣ Simpan customer baru
    const customerId = uuidv4();
    await client.query(
      `INSERT INTO customer (id, full_name, wa_number, created_at)
       VALUES ($1, $2, $3, NOW())`,
      [customerId, customer_name, wa_number]
    );

    // 2️⃣ Hitung total_cost dari item (jumlah semua unit_cost)
    const totalCost = items.reduce(
      (sum: number, item: any) =>
        sum + Number(item.unit_cost || 0),
      0
    );

    // 3️⃣ Simpan transaction utama
    const transactionId = uuidv4();
    // Normalisasi status agar selalu sesuai dengan constraint kolom
    const rawStatus = (status || "").toString().toLowerCase();
    if (rawStatus === "success" || rawStatus === "sukses") {
      normalizedStatus = "success";
    } else if (rawStatus === "failed" || rawStatus === "gagal") {
      normalizedStatus = "failed";
    } else if (
      rawStatus === "cancelled" ||
      rawStatus === "batal" ||
      rawStatus === "dibatalkan"
    ) {
      normalizedStatus = "cancelled";
    }

    await client.query(
      `INSERT INTO transaction (
         id, outlet_id, customer_id, order_number, total_amount, total_cost,
         discount_amount, paid_amount, change_amount,
         payment_method_id, reciept_url, note, status, created_at, updated_at
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)`,
      [
        transactionId,
        outlet_id,
        customerId,
        effectiveOrderNumber || transactionId,
        total_amount,
        totalCost,
        discount_amount || 0, // Default to 0 if not provided
        paid_amount || totalCost, // Default to total_cost if not provided
        change_amount || 0, // Default to 0 if not provided
        payment_method_id,
        reciept_url,
        note,
        normalizedStatus,
        new Date(), // created_at
        new Date(), // updated_at
      ]
    );

    // 4️⃣ Simpan semua item transaksi
    for (const item of items) {
      const qty = Number(item.qty || 0);
      const unitPrice = Number(item.unit_price || 0);
      const unitCostPerProduct = Number(item.unit_cost || 0);
      const line_total = qty * unitPrice;
      const line_cost = unitCostPerProduct * qty; // total modal per baris

      await client.query(
        `INSERT INTO transaction_item (
           id, transaction_id, menu_id, order_type, item_type, qty, unit_price, discount, unit_cost, line_total, note, created_at, updated_at
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)`,
        [
          uuidv4(),
          transactionId,
          item.menu_id,
          item?.order_type || 'DINE_IN',
          item?.item_type || 'NORMAL',
          qty,
          unitPrice,
          0, // discount - PUT handler tidak menggunakan discount
          line_cost,
          line_total,
          item.note || null,
          new Date(), // created_at
          new Date(), // updated_at
        ]
      );
    }

    await client.query("COMMIT");

    return NextResponse.json({
      success: true,
      message: "Transaksi berhasil disimpan",
      data: { transaction_id: transactionId, customer_id: customerId },
    });
  } catch (error: any) {
    try {
      await client.query("ROLLBACK");
    } catch (rollbackError) {
      console.error("❌ Error during rollback:", rollbackError);
    }
    console.error("Error saving transaction:", error);
    return NextResponse.json(
      {
        success: false,
        message: "Gagal menyimpan transaksi",
        error: error.message,
      },
      { status: 500 }
    );
  } finally {
    // release lock (if any) and DB client
    try {
      // outlet_id may be null if auth failed earlier
      if (outlet_id) {
        try {
          await client.query("SELECT pg_advisory_unlock(hashtext($1))", [
            String(outlet_id),
          ]);
        } catch (e) {
          console.warn("Failed to release advisory lock:", e);
        }
      }
      // Release menu promo locks (if any)
      for (const menuId of menuLocks) {
        try {
          await client.query("SELECT pg_advisory_unlock(hashtext($1))", [
            `menu_promo_${menuId}`,
          ]);
        } catch (e) {
          console.warn("Failed to release menu promo lock:", e);
        }
      }
    } catch (e) {
      console.warn("Failed to release outlet lock:", e);
    }
    client.release();
  }
}

// ======================
// 🟢 POST: Simpan transaksi baru
// ======================
export async function POST(request: NextRequest) {
  console.log("=== POST API START ===");
  console.log("=== NEW VERSION ACTIVE ===");
  console.log("=== CACHE ISSUE DEBUG ===");
  const client = await getPool().connect();
  let outlet_id: string | null = null;
  const menuLocks: string[] = []; // Track menu promo locks for cleanup

  try {
    const {
      customer_name,
      wa_number,
      customer_id,
      order_number,
      total_amount,
      total_cost,
      discount_amount,
      paid_amount,
      change_amount,
      payment_method_code,
      order_type,
      reciept_url,
      note,
      status,
      items, // array: [{ menu_id, qty, unit_price, discount, unit_cost }]
      ignore_promo,
      ignore_promo_ids,
    } = await request.json();

    // Mapping payment_method_code ke payment_method_id
    let payment_method_id = null;
    if (payment_method_code) {
      const paymentMethodQuery = `
        SELECT id FROM payment_method 
        WHERE code = $1 AND archived = FALSE
      `;
      const paymentMethodResult = await client.query(paymentMethodQuery, [payment_method_code]);
      if (paymentMethodResult.rows.length > 0) {
        payment_method_id = paymentMethodResult.rows[0].id;
      }
    }

    // Status transaksi yang telah dinormalisasi, digunakan untuk insert dan logika stok
    let normalizedStatus: string = "draft";

    const { user, error } = await readAuthFromRequestPerUserAsync(request);
    if (error || !user) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }
    outlet_id = await getOutletIdForUser(user.id);
    if (!outlet_id) {
      return NextResponse.json(
        { success: false, message: "Outlet pengguna tidak ditemukan" },
        { status: 400 }
      );
    }

    // PostgreSQL advisory lock per-outlet (blocking). Request lain untuk
    // outlet yang sama akan menunggu sampai lock tersedia.
    await client.query("SELECT pg_advisory_lock(hashtext($1))", [
      String(outlet_id),
    ]);
    console.info("[TX POST] advisory lock acquired", {
      outlet_id,
    });

    await client.query("BEGIN");

    // Opsi: abaikan seluruh logika promo jika diminta oleh client
    const skipPromo = Boolean(ignore_promo);
    // Opsi: abaikan promo hanya untuk menu_id tertentu (per-produk)
    const ignorePromoIdsSet = new Set(
      Array.isArray(ignore_promo_ids)
        ? ignore_promo_ids.map((v: any) => String(v))
        : []
    );

    // 0️⃣ Validasi kuota promo (menu_promo_item.used_qty) — sama konsep dengan PUT:
    //    - Jika kuota tidak cukup => ROLLBACK + 409 PROMO_EXHAUSTED
    //    - Jika cukup        => update used_qty di akhir
    if (!skipPromo && Array.isArray(items) && items.length > 0) {
      const exhaustedItems: {
        menu_id: string;
        menu_promo_item_id?: string | null;
        requested_qty: number;
        available_qty: number;
      }[] = [];

      // Pass 1: cek ketersediaan tanpa update
      // Lock per menu_id untuk mencegah race condition antar outlet.
      // Menggunakan advisory lock blocking supaya request lain menunggu.
      menuLocks.length = 0; // Reset array
      for (const item of items) {
        const menuId = item?.menu_id;
        const menuPromoItemId = (item as any)?.menu_promo_item_id
          ? String((item as any).menu_promo_item_id)
          : null;
        const qty = Number(item?.qty || 0);
        const promoQtyRaw = Number((item as any)?.promo_qty ?? 0);
        // Jika promo_qty tersedia (>0) gunakan itu, kalau tidak gunakan qty penuh
        const requestedQty = promoQtyRaw > 0 ? promoQtyRaw : qty;
        const rawDiscount = Number(item?.discount || 0);
        if (!menuId || !requestedQty || requestedQty <= 0) continue;

        const ignoreThis = ignorePromoIdsSet.has(String(menuId));

        // Debug: log keputusan apakah item ini ikut cek kuota
        console.info("[TX POST] promo candidate", {
          outlet_id,
          menu_id: String(menuId),
          menu_promo_item_id: menuPromoItemId,
          qty,
          promoQtyRaw,
          requestedQty,
          discount: rawDiscount,
          ignore: ignoreThis,
        });

        // Baris murni normal (tanpa diskon) tidak ikut cek kuota promo.
        // Untuk payload lama yang belum mengirim promo_qty, selama discount > 0
        // baris tetap dihitung dengan requestedQty = qty.
        if (!rawDiscount || rawDiscount <= 0) {
          console.info("[TX POST] promo skip (no discount)", {
            outlet_id,
            menu_id: String(menuId),
          });
          continue;
        }

        // Jika menu ini diminta untuk mengabaikan promo, lewati cek kuota
        if (ignoreThis) {
          console.info("[TX POST] promo skip (ignore_promo_ids)", {
            outlet_id,
            menu_id: String(menuId),
          });
          continue;
        }

        // Advisory lock per menu_id (global, bukan per outlet) - blocking
        await client.query("SELECT pg_advisory_lock(hashtext($1))", [
          `menu_promo_${menuId}`,
        ]);
        console.info("[TX POST] menu promo lock acquired", {
          menu_id: menuId,
          outlet_id,
        });
        menuLocks.push(String(menuId));

        // Jika payload mengirim menu_promo_item_id, cek kuota HANYA untuk baris promo tersebut.
        // Jika tidak, fallback ke perilaku lama: cek semua baris promo aktif untuk menu_id ini.
        let promoRowsRes;
        if (menuPromoItemId) {
          promoRowsRes = await client.query(
            `SELECT i.id,
                    i.menu_promo_id,
                    i.menu_id,
                    i.qty,
                    i.used_qty,
                    i.expired_at
             FROM menu_promo_item i
             JOIN menu_promo p ON p.id = i.menu_promo_id
             WHERE i.id = $1
               AND COALESCE(p.is_active, true) = true
               AND (
                 p.promo_start_date IS NULL OR p.promo_start_date <= CURRENT_DATE
               )
               AND (
                 p.promo_end_date IS NULL OR p.promo_end_date >= CURRENT_DATE
               )
               -- Abaikan baris yang expired lebih dari ~2 menit lalu
               AND (
                 i.expired_at IS NULL OR i.expired_at > NOW() - INTERVAL '2 minutes'
               )
             FOR UPDATE`,
            [menuPromoItemId]
          );
        } else {
          promoRowsRes = await client.query(
            `SELECT i.id,
                    i.menu_promo_id,
                    i.menu_id,
                    i.qty,
                    i.used_qty,
                    i.expired_at
             FROM menu_promo_item i
             JOIN menu_promo p ON p.id = i.menu_promo_id
             WHERE i.menu_id = $1
               AND COALESCE(p.is_active, true) = true
               AND (
                 p.promo_start_date IS NULL OR p.promo_start_date <= CURRENT_DATE
               )
               AND (
                 p.promo_end_date IS NULL OR p.promo_end_date >= CURRENT_DATE
               )
               -- Hanya hitung baris promo yang masih aktif & punya sisa kuota
               AND COALESCE(i.is_active, true) = true
               AND (
                 i.qty IS NULL
                 OR i.qty <= 0
                 OR i.used_qty IS NULL
                 OR i.used_qty < i.qty
               )
               -- Abaikan baris yang expired lebih dari ~2 menit lalu
               AND (
                 i.expired_at IS NULL OR i.expired_at > NOW() - INTERVAL '2 minutes'
               )
             FOR UPDATE`,
            [menuId]
          );
        }

        const promoRows = promoRowsRes.rows || [];
        if (promoRows.length === 0) continue;

        let totalAvailable = 0;
        let unlimited = false;

        for (const row of promoRows) {
          const q = row.qty == null ? null : Number(row.qty);
          const u = row.used_qty == null ? 0 : Number(row.used_qty);

          if (q == null || !Number.isFinite(q) || q <= 0) {
            unlimited = true;
            break;
          }

          const avail = Math.max(0, q - u);
          totalAvailable += avail;
        }

        // Anggap exhausted jika sisa kuota promo LEBIH KECIL dari qty yang diminta
        // (totalAvailable < requestedQty) dan bukan kuota tak terbatas.
        // Ini memastikan kasus dua user beli 4 dengan kuota 6:
        // - Transaksi pertama (totalAvailable=6, requestedQty=4) -> tidak exhausted.
        // - Setelah kuota terpakai, sisa ~2.
        // - Transaksi kedua (totalAvailable~2, requestedQty=4) -> exhausted -> 409.
        const exhausted =
          !unlimited && requestedQty > 0 && totalAvailable < requestedQty;
        console.info("[TX POST] promo check", {
          outlet_id,
          menu_id: String(menuId),
          menu_promo_item_id: menuPromoItemId,
          requestedQty,
          totalAvailable,
          unlimited,
          exhausted,
        });

        if (exhausted) {
          exhaustedItems.push({
            menu_id: String(menuId),
            menu_promo_item_id: menuPromoItemId,
            requested_qty: requestedQty,
            available_qty: totalAvailable,
          });
        }
      }

      if (exhaustedItems.length > 0) {
        console.warn("[TX POST] promo exhausted, rollback & 409", {
          outlet_id,
          exhaustedItems,
        });
        // Release menu locks sebelum rollback
        for (const menuId of menuLocks) {
          try {
            await client.query("SELECT pg_advisory_unlock(hashtext($1))", [
              `menu_promo_${menuId}`,
            ]);
          } catch (e) {
            console.warn("Failed to release menu promo lock:", e);
          }
        }
        await client.query("ROLLBACK");
        return NextResponse.json(
          {
            success: false,
            code: "PROMO_EXHAUSTED",
            message: "Kuota promo tidak mencukupi untuk beberapa produk.",
            exhausted_items: exhaustedItems,
          },
          { status: 409 }
        );
      }

      // Pass 2: kuota cukup => update used_qty hanya untuk baris yang benar-benar memakai promo
      for (const item of items) {
        const menuId = item?.menu_id;
        const menuPromoItemId = (item as any)?.menu_promo_item_id
          ? String((item as any).menu_promo_item_id)
          : null;
        const qty = Number(item?.qty || 0);
        const promoQtyRaw = Number((item as any)?.promo_qty ?? 0);
        // Jika promo_qty tersedia (>0) gunakan itu, kalau tidak gunakan qty penuh
        const requestedQty = promoQtyRaw > 0 ? promoQtyRaw : qty;
        const rawDiscount = Number(item?.discount || 0);
        if (!menuId || !requestedQty || requestedQty <= 0) continue;

        // Jangan update kuota promo untuk pembelian normal (tanpa diskon).
        // Jika promo_qty tidak dikirim namun discount > 0, kita tetap
        // menganggap seluruh qty baris ini memakai promo.
        if (!rawDiscount || rawDiscount <= 0) {
          continue;
        }

        // Abaikan juga untuk menu yang diminta di-ignore promonya
        if (ignorePromoIdsSet.has(String(menuId))) {
          continue;
        }

        let promoRowsRes;
        if (menuPromoItemId) {
          promoRowsRes = await client.query(
            `SELECT i.id,
                    i.menu_promo_id,
                    i.menu_id,
                    i.qty,
                    i.used_qty,
                    i.expired_at
             FROM menu_promo_item i
             JOIN menu_promo p ON p.id = i.menu_promo_id
             WHERE i.id = $1
               AND COALESCE(p.is_active, true) = true
               AND (
                 p.promo_start_date IS NULL OR p.promo_start_date <= CURRENT_DATE
               )
               AND (
                 p.promo_end_date IS NULL OR p.promo_end_date >= CURRENT_DATE
               )
               -- Abaikan baris yang expired lebih dari ~2 menit lalu
               AND (
                 i.expired_at IS NULL OR i.expired_at > NOW() - INTERVAL '2 minutes'
               )
             FOR UPDATE`,
            [menuPromoItemId]
          );
        } else {
          promoRowsRes = await client.query(
            `SELECT i.id,
                    i.menu_promo_id,
                    i.menu_id,
                    i.qty,
                    i.used_qty,
                    i.expired_at
             FROM menu_promo_item i
             JOIN menu_promo p ON p.id = i.menu_promo_id
             WHERE i.menu_id = $1
               -- Jangan filter i.is_active di sini; kuota habis tetap harus terdeteksi
               AND COALESCE(p.is_active, true) = true
               AND (
                 p.promo_start_date IS NULL OR p.promo_start_date <= CURRENT_DATE
               )
               AND (
                 p.promo_end_date IS NULL OR p.promo_end_date >= CURRENT_DATE
               )
               -- Abaikan baris yang expired lebih dari ~2 menit lalu
               AND (
                 i.expired_at IS NULL OR i.expired_at > NOW() - INTERVAL '2 minutes'
               )
             FOR UPDATE`,
            [menuId]
          );
        }

        const promoRows = promoRowsRes.rows || [];
        if (promoRows.length === 0) continue;

        let totalAvailable = 0;
        let unlimited = false;

        for (const row of promoRows) {
          const q = row.qty == null ? null : Number(row.qty);
          const u = row.used_qty == null ? 0 : Number(row.used_qty);

          if (q == null || !Number.isFinite(q) || q <= 0) {
            unlimited = true;
            break;
          }

          const avail = Math.max(0, q - u);
          totalAvailable += avail;
        }

        const effectiveRequested = unlimited
          ? requestedQty
          : Math.min(totalAvailable, requestedQty);

        let remainingToApply = unlimited ? 0 : effectiveRequested;

        for (const row of promoRows) {
          if (remainingToApply <= 0) break;

          const q = row.qty == null ? null : Number(row.qty);
          const u = row.used_qty == null ? 0 : Number(row.used_qty);

          if (q == null || !Number.isFinite(q) || q <= 0) {
            // Baris dengan kuota tak terbatas tidak perlu update used_qty
            break;
          }

          const avail = Math.max(0, q - u);
          if (avail <= 0) continue;

          const applyQty = Math.min(avail, remainingToApply);
          const newUsed = u + applyQty;
          const deactivate = q > 0 && newUsed >= q;

          await client.query(
            `UPDATE menu_promo_item
               SET used_qty = $1,
                   is_active = CASE WHEN $3 THEN false ELSE is_active END,
                   expired_at = CASE WHEN $3 THEN NOW() ELSE expired_at END,
                   updated_at = NOW()
             WHERE id = $2`,
            [newUsed, row.id, deactivate]
          );

          remainingToApply -= applyQty;
        }
      }
    }

    // 1️⃣ Simpan customer (baru atau existing)
    let customerId: string;
    if (customer_id && customer_id !== 'null' && customer_id !== null) {
      // Use existing customer
      customerId = customer_id;
      // console.log("[TX POST] Using existing customer:", customerId);
    } else {
      // Create new customer
      customerId = uuidv4();
      await client.query(
        `INSERT INTO customer (id, full_name, wa_number, created_at)
         VALUES ($1, $2, $3, NOW())`,
        [customerId, customer_name, wa_number]
      );
      // console.log("[TX POST] Created new customer:", customerId);
    }

    // 2️⃣ Hitung total_cost dari item (jumlah semua unit_cost)
    const totalCost = items.reduce(
      (sum: number, item: any) =>
        sum + Number(item.unit_cost || 0),
      0
    );

    // 3️⃣ Simpan transaction utama
    const transactionId = uuidv4();
    // Normalisasi status agar selalu sesuai dengan constraint kolom
    const rawStatus = (status || "").toString().toLowerCase();
    if (rawStatus === "success" || rawStatus === "sukses") {
      normalizedStatus = "success";
    } else if (rawStatus === "failed" || rawStatus === "gagal") {
      normalizedStatus = "failed";
    } else if (
      rawStatus === "cancelled" ||
      rawStatus === "batal" ||
      rawStatus === "dibatalkan"
    ) {
      normalizedStatus = "cancelled";
    }

    // Gunakan discount_amount yang dikirim client (POS) sebagai sumber kebenaran
    // untuk kolom transaction.discount_amount, agar konsisten dengan tampilan
    // di POS, struk thermal, dan struk PDF. Jika skipPromo aktif, paksa 0.
    const discountFromClient = Number(discount_amount ?? 0);
    const effectiveDiscountAmount = skipPromo
      ? 0
      : Number.isFinite(discountFromClient)
      ? discountFromClient
      : 0;

    // Debug: Log INSERT statement dan values
    // console.log("=== DEBUG TRANSACTION INSERT ===");
    // console.log("INSERT INTO transaction (id, outlet_id, customer_id, order_number, total_amount, total_cost, discount_amount, paid_amount, change_amount, payment_method_id, reciept_url, note, status, created_at, updated_at)");
    // console.log("VALUES count:", 15);
    // console.log("PARAMETERS:", [
    //   transactionId,
    //   outlet_id,
    //   customerId,
    //   order_number,      // ✅ BENAR! order_number
    //   total_amount,
    //   totalCost,
    //   effectiveDiscountAmount,
    //   paid_amount || totalCost,
    //   change_amount || 0,
    //   payment_method_id,
    //   null,
    //   note,
    //   normalizedStatus,
    //   new Date(),
    //   new Date()
    // ]);
    // console.log("===================");

    try {
    const result = await client.query(
      `INSERT INTO transaction (
         id, outlet_id, customer_id, order_number, total_amount, total_cost,
         discount_amount, paid_amount, change_amount,
         payment_method_id, reciept_url, note, status, created_at, updated_at
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)`,
      [
        transactionId,
        outlet_id,
        customerId,
        transactionId, // Gunakan transactionId sebagai order_number
        total_amount,
        totalCost,
        effectiveDiscountAmount,
        paid_amount || totalCost, // Default to total_cost if not provided
        change_amount || 0, // Default to 0 if not provided
        payment_method_id,
        null, // reciept_url sementara selalu NULL
        note,
        normalizedStatus,
        new Date(), // created_at
        new Date(), // updated_at
      ]
    );
    
  } catch (transactionError) {
    console.error("Transaction insert error:", transactionError);
    
    // Return detailed error to frontend
    return NextResponse.json({
      success: false,
      message: "Gagal menyimpan transaksi",
      error: (transactionError as any)?.message || String(transactionError),
      debug: {
        type: "TRANSACTION_INSERT_ERROR",
        data: {
          transactionId,
          outlet_id,
          customerId,
          order_number,
          total_amount,
          totalCost,
          effectiveDiscountAmount,
          paid_amount,
          change_amount,
          payment_method_id,
          note,
          normalizedStatus
        }
      }
    }, { status: 500 });
  }

    // 4️⃣ Simpan semua item transaksi
    const transactionItemsData: any[] = []; // Store item data for receipt
    
    // Auto-create columns if they don't exist (one-time operation)
    try {
      await client.query(`
        DO $$
        BEGIN
            IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                          WHERE table_name = 'transaction_item' AND column_name = 'order_type') THEN
                ALTER TABLE transaction_item ADD COLUMN order_type VARCHAR(20) DEFAULT 'DINE_IN';
            END IF;
            
            IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                          WHERE table_name = 'transaction_item' AND column_name = 'item_type') THEN
                ALTER TABLE transaction_item ADD COLUMN item_type VARCHAR(20) DEFAULT 'NORMAL';
            END IF;
        END $$;
      `);
      console.log("Database columns checked/created successfully");
    } catch (columnError) {
      console.log("Column check failed (might already exist):", columnError);
    }
    
    for (const item of Array.isArray(items) ? items : []) {
      const qty = Number(item?.qty || 0);
      const unit_price = Number(item?.unit_price || 0);
      const rawDiscount = Number(item?.discount || 0);
      const discount = skipPromo ? 0 : rawDiscount;
      const unit_cost_per_product = Number(item?.unit_cost || 0);
      const line_total = qty * unit_price - discount;
      const line_cost = unit_cost_per_product * qty; // total modal per baris
      const order_type = item?.order_type || 'DINE_IN';
      // Normalize order_type values
      const normalizedOrderType = order_type === 'DINE' ? 'DINE_IN' : 
                                 order_type === 'TAKE' ? 'TAKE_AWAY' : 
                                 order_type;
      const item_type = item?.item_type || 'NORMAL';

      // Store item data for receipt
      transactionItemsData.push({
        menu_id: item?.menu_id,
        order_type: normalizedOrderType,
        item_type: item_type,
        qty: qty,
        unit_price: unit_price,
        discount: discount,
        unit_cost: unit_cost_per_product,
        line_total: line_total,
        note: item?.note || null
      });

      try {
      await client.query(
        `INSERT INTO transaction_item (
           id, transaction_id, menu_id, order_type, item_type, qty, unit_price, discount, unit_cost, line_total, note, created_at, updated_at
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)`,
        [
          uuidv4(),
          transactionId,
          item?.menu_id || null,
          normalizedOrderType,
          item_type,
          qty,
          unit_price,
          discount,
          unit_cost_per_product,
          line_total,
          item?.note || null,
          new Date(),
          new Date(),
        ]
      );
      
      // console.log("Transaction item inserted with order_type:", normalizedOrderType, "item_type:", item_type);
    } catch (itemError) {
      console.error("Transaction item insert error:", itemError);
      
      // Return detailed error to frontend
      return NextResponse.json({
        success: false,
        message: "Gagal menyimpan transaksi",
        error: (itemError as any)?.message || String(itemError),
        debug: {
          type: "TRANSACTION_ITEM_INSERT_ERROR",
          data: {
            item,
            rawOrderType: order_type,
            order_type: normalizedOrderType,
            item_type,
            qty,
            unit_price,
            discount,
            unit_cost_per_product,
            line_total
          }
        }
      }, { status: 500 });
    }
    }

    // 5️⃣ Hitung kebutuhan stok berdasarkan recipe untuk semua menu dalam transaksi
    //    (digunakan untuk memanggil API stock-outlet-system setelah COMMIT)
    //    Gunakan logic yang sama dengan stock-outlet-system API untuk optional items
    const menuQtyMap = new Map<string, { qty: number; order_type: string }>();
    
    // Extract custom_quantities from items for packaging stock calculation
    const customQuantities: { item_id: string; qty: number }[] = [];
    
    for (const item of Array.isArray(items) ? items : []) {
      const menuId = item?.menu_id ? String(item.menu_id) : null;
      const qty = Number(item?.qty || 0);
      const orderType = item?.order_type || "DINE_IN";
      
      if (!menuId || !qty || qty <= 0) continue;
      
      // IMPORTANT: Pastikan order_type tidak undefined
      if (!orderType || orderType === "undefined") {
        console.log(`WARNING: Invalid order_type for menu ${menuId}, skipping item`);
        continue;
      }
      
      const key = `${menuId}:${orderType}`;
      const prev = menuQtyMap.get(key);
      if (prev) {
        menuQtyMap.set(key, { qty: prev.qty + qty, order_type: orderType });
      } else {
        menuQtyMap.set(key, { qty, order_type: orderType });
      }
      
      // Extract packaging custom quantities from item data
      if (item.packaging_items && Array.isArray(item.packaging_items)) {
        for (const packagingItem of item.packaging_items) {
          if (packagingItem.selected_qty && packagingItem.selected_qty > 0) {
            customQuantities.push({
              item_id: String(packagingItem.id),
              qty: Number(packagingItem.selected_qty)
            });
          }
        }
      }
    }
    
    // Create custom quantity map for quick lookup
    const customQtyMap = new Map<string, number>();
    for (const cq of customQuantities) {
      const existing = customQtyMap.get(cq.item_id) || 0;
      customQtyMap.set(cq.item_id, existing + cq.qty);
    }

    type StockChange = { outlet_id: string; item_id: string; delta_qty: number };
    const stockChanges: StockChange[] = [];

    // Hanya kurangi stok untuk transaksi yang benar-benar sukses dibayar.
    // Untuk transaksi batal / gagal / draft, stok tidak boleh berkurang.
    if (normalizedStatus === "success" && menuQtyMap.size > 0 && outlet_id) {
      const menuIds = Array.from(new Set(Array.from(menuQtyMap.keys()).map(key => key.split(':')[0])));

      // Ambil semua recipe untuk menu-menu yang terlibat (filter archived = FALSE)
      const recipeRes = await client.query(
        `SELECT id, menu_id
           FROM recipe
          WHERE menu_id = ANY($1::uuid[]) 
            AND archived = FALSE`,
        [menuIds]
      );

      const recipeIdToMenuId = new Map<string, string>();
      const recipeIds: string[] = [];
      for (const row of recipeRes.rows || []) {
        const rId = String(row.id);
        const mId = String(row.menu_id);
        recipeIdToMenuId.set(rId, mId);
        recipeIds.push(rId);
      }

      if (recipeIds.length > 0) {
        // Ambil semua recipe_item dengan optional logic (filter archived = FALSE)
        const riRes = await client.query(
          `SELECT ri.id, ri.recipe_id, ri.item_id, ri.qty, ri.item_type, ri.is_optional, ri.parent_item_id, ri.created_at
             FROM recipe_item ri
            WHERE ri.recipe_id = ANY($1::uuid[]) 
              AND ri.archived = FALSE
            ORDER BY ri.is_optional ASC, ri.created_at ASC`,
          [recipeIds]
        );

        // Group recipe_items
        const allRecipeItems = riRes.rows as any[];
        const defaultItems = allRecipeItems.filter(ri => !ri.is_optional);
        const optionalItems = allRecipeItems.filter(ri => ri.is_optional);

        // Group optionals by parent
        const optionalByParent = new Map<string, any[]>();
        for (const optional of optionalItems) {
          const parentId = optional.parent_item_id;
          if (parentId) {
            const list = optionalByParent.get(parentId) || [];
            list.push(optional);
            optionalByParent.set(parentId, list);
          }
        }

        // Build final recipe items dengan optional logic
        const finalRecipeItems: any[] = [];
        const processedParents = new Set<string>();

        // Process default items
        for (const defaultItem of defaultItems) {
          const parentItemId = defaultItem.id;
          
          // Cek apakah default item bermasalah (gunakan logic yang sama dengan stock-outlet-system)
          const hasStockRecord = await client.query(
            `SELECT 1 FROM outlet_stock WHERE outlet_id = $1 AND item_id = $2 AND archived = FALSE LIMIT 1`,
            [outlet_id, defaultItem.item_id]
          ).then(res => (res.rowCount ?? 0) > 0);
          
          const hasIncompleteData = !defaultItem.item_id || !defaultItem.recipe_id || !defaultItem.qty || !defaultItem.item_type;
          const hasZeroRecipeQty = Number(defaultItem.qty) === 0;

          // Ambil detail stock untuk default item
          let currentStockQty = 0;
          let currentSafetyStock = 0;
          if (hasStockRecord) {
            const stockDetailRes = await client.query(
              `SELECT os.qty, i.safety_stock 
                 FROM outlet_stock os
                 LEFT JOIN item i ON os.item_id = i.id
                WHERE os.outlet_id = $1 AND os.item_id = $2 AND os.archived = FALSE`,
              [outlet_id, defaultItem.item_id]
            );
            if (stockDetailRes.rowCount && stockDetailRes.rowCount > 0) {
              currentStockQty = Number(stockDetailRes.rows[0].qty);
              currentSafetyStock = Number(stockDetailRes.rows[0].safety_stock) || 0;
            }
          }

          const isStockSufficient = currentStockQty > 0 && currentStockQty >= currentSafetyStock;
          const shouldLookForOptional = !hasStockRecord || hasIncompleteData || hasZeroRecipeQty;

          if (!shouldLookForOptional && hasStockRecord && isStockSufficient) {
            // Gunakan default item
            finalRecipeItems.push(defaultItem);
            processedParents.add(parentItemId);
          } else if (!shouldLookForOptional && hasStockRecord && !isStockSufficient) {
            // Gunakan default item (stock tidak cukup)
            finalRecipeItems.push(defaultItem);
            processedParents.add(parentItemId);
          } else {
            // Cari optional items
            const optionals = optionalByParent.get(parentItemId) || [];
            if (optionals.length === 0) {
              finalRecipeItems.push(defaultItem);
              processedParents.add(parentItemId);
            } else {
              // Urutkan optionals by created_at
              const sortedOptionals = optionals.sort((a, b) => 
                new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
              );

              // Cari optional yang tersedia
              for (const optionalItem of sortedOptionals) {
                const optionalStockRes = await client.query(
                  `SELECT os.qty, i.safety_stock 
                     FROM outlet_stock os
                     LEFT JOIN item i ON os.item_id = i.id
                    WHERE os.outlet_id = $1 AND os.item_id = $2 AND os.archived = FALSE`,
                  [outlet_id, optionalItem.item_id]
                );
                
                const hasOptionalStockRecord = (optionalStockRes.rowCount ?? 0) > 0;
                const hasValidRecipeQty = Number(optionalItem.qty) > 0;

                let isOptionalStockSufficient = false;
                if (hasOptionalStockRecord && optionalStockRes.rows[0]) {
                  const stockQty = Number(optionalStockRes.rows[0].qty);
                  const safetyStock = Number(optionalStockRes.rows[0].safety_stock) || 0;
                  isOptionalStockSufficient = stockQty > 0 && stockQty >= safetyStock;
                }

                if (hasOptionalStockRecord && isOptionalStockSufficient && hasValidRecipeQty) {
                  finalRecipeItems.push(optionalItem);
                  processedParents.add(parentItemId);
                  break;
                } else if (!hasOptionalStockRecord || !hasValidRecipeQty) {
                  // Optional bermasalah, cari berikutnya
                  continue;
                } else {
                  // Optional stock tidak cukup, gunakan ini dan stop
                  finalRecipeItems.push(optionalItem);
                  processedParents.add(parentItemId);
                  break;
                }
              }
            }
          }
        }

        // Calculate stock usage berdasarkan finalRecipeItems
        const itemUsageMap = new Map<string, number>();
        for (const recipeItem of finalRecipeItems) {
          const recipeId = String(recipeItem.recipe_id);
          const itemId = recipeItem.item_id ? String(recipeItem.item_id) : null;
          if (!itemId) continue;

          const menuId = recipeIdToMenuId.get(recipeId);
          if (!menuId) continue;

          // Hitung total usage untuk semua order_type dari menu ini
          let totalUsage = 0;
          for (const [key, menuData] of menuQtyMap.entries()) {
            const [keyMenuId] = key.split(':');
            if (keyMenuId === menuId) {
              // Filter item_type berdasarkan order_type
              if (menuData.order_type === "DINE_IN" && recipeItem.item_type !== "RAW_MATERIAL") {
                continue; // DINE_IN hanya RAW_MATERIAL
              }
              
              if (menuData.order_type === "TAKE_AWAY" && !["RAW_MATERIAL", "PACKAGING"].includes(recipeItem.item_type)) {
                continue; // TAKE_AWAY RAW_MATERIAL + PACKAGING
              }

              const perUnitRaw = Number(recipeItem.qty) || 0;
              if (!Number.isFinite(perUnitRaw) || perUnitRaw <= 0) continue;

              // Check if we have a custom quantity for this item (mainly for packaging)
              const customQty = customQtyMap.get(recipeItem.item_id);
              
              let usage = 0;
              if (customQty && customQty > 0 && recipeItem.item_type === "PACKAGING") {
                // Use custom quantity for packaging items
                usage = perUnitRaw * customQty;
              } else {
                // Use normal menu quantity
                usage = perUnitRaw * menuData.qty;
              }
              
              if (usage && usage > 0) {
                totalUsage += usage;
              }
            }
          }

          if (totalUsage > 0) {
            const prevUsage = itemUsageMap.get(itemId) || 0;
            itemUsageMap.set(itemId, prevUsage + totalUsage);
          }
        }

        // Build stock changes
        for (const [itemId, usage] of itemUsageMap.entries()) {
          if (!usage || usage <= 0) continue;
          stockChanges.push({
            outlet_id: String(outlet_id),
            item_id: itemId,
            delta_qty: -usage,
          });
        }
      }
    }

    // 6️⃣ Commit transaksi utama (tanpa menunggu update stok)
    await client.query("COMMIT");

    // 7️⃣ Panggil API stock-outlet-system (mode adjust) setelah COMMIT.
    //    Jika gagal, lempar error agar response ke client menandakan kegagalan,
    //    sehingga frontend tahu bahwa stok belum dikurangi dan bisa menindaklanjuti.
    //    Hanya dijalankan untuk transaksi dengan status 'success'.
    if (normalizedStatus === "success" && stockChanges.length > 0) {
      const url = new URL("/api/stock-outlet-system", (request as any).url);
      try {
        const stockRes = await fetch(url.toString(), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mode: "adjust",
            changes: stockChanges,
          }),
        });

        const stockJson: any = await stockRes.json().catch(() => ({}));
        if (!stockRes.ok || !stockJson?.success) {
          console.error("[TX POST] stock-outlet-system adjust failed:", {
            status: stockRes.status,
            body: stockJson,
          });
          throw new Error(
            stockJson?.message ||
              "Gagal mengupdate stok outlet untuk transaksi ini."
          );
        }
      } catch (e) {
        console.error("[TX POST] stock-outlet-system adjust failed:", e);
        // Lempar ulang supaya ditangkap blok catch luar dan response ke client gagal.
        throw e;
      }
    }

    return NextResponse.json({
      success: true,
      message: "Transaksi berhasil disimpan",
      data: { 
        transaction_id: transactionId, 
        customer_id: customerId,
        items_data: transactionItemsData // Include item data for receipt
      },
    });
  } catch (error: any) {
    try {
      await client.query("ROLLBACK");
    } catch (rollbackError) {
      console.error("❌ Error during rollback:", rollbackError);
    }
    console.error("Error saving transaction:", error);
    return NextResponse.json(
      {
        success: false,
        message: "Gagal menyimpan transaksi",
        error: error?.message,
      },
      { status: 500 }
    );
  } finally {
    // release lock (if any) and DB client
    try {
      // outlet_id may be undefined if auth failed earlier
      // @ts-ignore
      if (typeof outlet_id !== "undefined" && outlet_id) {
        try {
          await client.query("SELECT pg_advisory_unlock(hashtext($1))", [
            String(outlet_id),
          ]);
        } catch (e) {
          console.warn("Failed to release advisory lock:", e);
        }
      }
      // Release menu promo locks (if any)
      for (const menuId of menuLocks) {
        try {
          await client.query("SELECT pg_advisory_unlock(hashtext($1))", [
            `menu_promo_${menuId}`,
          ]);
        } catch (e) {
          console.warn("Failed to release menu promo lock:", e);
        }
      }
    } catch (e) {
      console.warn("Failed to release outlet lock:", e);
    }
    client.release();
  }
}
