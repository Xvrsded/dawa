import { NextResponse } from "next/server";
import { getPool } from "@/lib/database";
import {
  readAuthFromRequestPerUserAsync,
  getOutletIdForUser,
  getOutletKeeperIdForUser,
} from "@/lib/auth";
import { v4 as uuidv4 } from "uuid"; // ✅ Tambahkan ini

function getMonthRangeUtc(dateStr: string): { start: string; end: string } {
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) {
    return { start: dateStr, end: dateStr };
  }
  const start = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1));
  const end = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1));
  return {
    start: start.toISOString().slice(0, 10),
    end: end.toISOString().slice(0, 10),
  };
}

// =======================================================
// 🔧 Helper function untuk handle stock_monthly_summary (khusus besar_rutin)
// =======================================================
async function handleStockMonthlySummary(client: any, outlet_id: string, items: any[], opnameDate: string) {

  const opnameDateObj = new Date(opnameDate);
  const currentYear = opnameDateObj.getFullYear();
  const currentMonth = opnameDateObj.getMonth() + 1; // 1-12


  for (const item of items) {
    if (!item.item_id || !item.qty || parseFloat(item.qty) <= 0) {
      continue;
    }

    const qtyValue = parseFloat(item.qty);

    try {
      // 1. Cari data bulan ini untuk update closing_stock
      // Pertama cek dengan opening_stock tidak null dan > 0
      const existingCurrentQuery = `
        SELECT id, opening_stock 
        FROM stock_monthly_summary 
        WHERE outlet_id = $1 
          AND item_id = $2 
          AND year = $3 
          AND month = $4
          AND opening_stock IS NOT NULL 
          AND opening_stock > 0
        ORDER BY created_at DESC 
        LIMIT 1
      `;

      const currentResult = await client.query(existingCurrentQuery, [
        outlet_id,
        item.item_id,
        currentYear,
        currentMonth
      ]);

      if (currentResult.rows.length > 0) {
        const currentRecord = currentResult.rows[0];
        // console.log(`📝 Found current record for item ${item.item_id}, updating closing_stock to ${qtyValue}`);

        // Update closing_stock pada bulan ini
        await client.query(
          `UPDATE stock_monthly_summary 
           SET closing_stock = $1, updated_at = NOW()
           WHERE id = $2`,
          [qtyValue, currentRecord.id]
        );
      } else {
        // Fallback: cek apakah ada data bulan ini (meskipun opening_stock null)
        // console.log(`ℹ️ No valid current record found, checking for any existing record in ${currentYear}-${currentMonth.toString().padStart(2, '0')}`);

        const fallbackQuery = `
          SELECT id, opening_stock 
          FROM stock_monthly_summary 
          WHERE outlet_id = $1 
            AND item_id = $2 
            AND year = $3 
            AND month = $4
          ORDER BY created_at DESC 
          LIMIT 1
        `;

        const fallbackResult = await client.query(fallbackQuery, [
          outlet_id,
          item.item_id,
          currentYear,
          currentMonth
        ]);

        if (fallbackResult.rows.length > 0) {
          const fallbackRecord = fallbackResult.rows[0];
          // console.log(`📝 Found fallback record for item ${item.item_id}, updating closing_stock to ${qtyValue} (opening_stock was: ${fallbackRecord.opening_stock})`);

          // Update closing_stock meskipun opening_stock null
          await client.query(
            `UPDATE stock_monthly_summary 
             SET closing_stock = $1, updated_at = NOW()
             WHERE id = $2`,
            [qtyValue, fallbackRecord.id]
          );
        } else {
          // console.log(`ℹ️ No record found for item ${item.item_id} in ${currentYear}-${currentMonth.toString().padStart(2, '0')}`);

          // Create record untuk bulan ini jika tidak ada
          // console.log(`➕ Creating current month record for item ${item.item_id} in ${currentYear}-${currentMonth.toString().padStart(2, '0')} with closing_stock ${qtyValue}`);

          await client.query(
            `INSERT INTO stock_monthly_summary (
              id, outlet_id, item_id, year, month, opening_stock, 
              goods_in, goods_out, closing_stock, note, created_at, updated_at
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, NOW(), NOW())`,
            [
              uuidv4(),
              outlet_id,
              item.item_id,
              currentYear,
              currentMonth,
              null,     // opening_stock null karena ini record pertama
              null,     // goods_in
              null,     // goods_out  
              qtyValue, // closing_stock diisi dari qty SO
              `Memulai summary form ${opnameDate}`, // note
            ]
          );
        }
      }

      // 2. Create data baru untuk bulan depan (next month)
      // Jika laporan bulan Januari, maka buat data untuk Februari
      const nextMonth = currentMonth === 12 ? 1 : currentMonth + 1;
      const nextYear = currentMonth === 12 ? currentYear + 1 : currentYear;

      // Cek apakah data untuk bulan depan sudah ada
      const existingNextQuery = `
        SELECT id 
        FROM stock_monthly_summary 
        WHERE outlet_id = $1 
          AND item_id = $2 
          AND year = $3 
          AND month = $4
      `;

      const nextResult = await client.query(existingNextQuery, [
        outlet_id,
        item.item_id,
        nextYear,
        nextMonth
      ]);

      if (nextResult.rows.length === 0) {
        // console.log(`➕ Creating new record for item ${item.item_id} in ${nextYear}-${nextMonth.toString().padStart(2, '0')} with opening_stock ${qtyValue}`);

        // Create data baru untuk bulan depan dengan opening_stock dari Qty SO
        await client.query(
          `INSERT INTO stock_monthly_summary (
            id, outlet_id, item_id, year, month, opening_stock, 
            goods_in, goods_out, closing_stock, note, created_at, updated_at
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, NOW(), NOW())`,
          [
            uuidv4(),
            outlet_id,
            item.item_id,
            nextYear,
            nextMonth,
            qtyValue, // opening_stock untuk bulan depan
            null,     // goods_in (akan diisi nanti)
            null,     // goods_out (akan diisi nanti)
            null,     // closing_stock (akan diupdate bulan depan)
            `Created from SO besar_rutin ${opnameDate}`, // note
          ]
        );
      } else {
        console.log(`ℹ️ Record already exists for item ${item.item_id} in ${nextYear}-${nextMonth.toString().padStart(2, '0')}`);
      }

    } catch (error) {
      console.error(`❌ Error processing item ${item.item_id}:`, error);
      // Continue processing other items even if one fails
    }
  }

  // console.log("✅ Stock monthly summary processing completed");
}

// =======================================================
// 🔧 Helper function updateOutletStockRealtime
// Update tabel outlet_stock (real-time) sesuai hasil opname
// =======================================================
async function updateOutletStockRealtime(client: any, outlet_id: string, items: any[]) {
  // console.log("🔄 Updating real-time outlet_stock from SO...");
  for (const item of items) {
    const qty = parseFloat(item.qty || 0);
    const damaged = parseFloat(item.damaged || 0);
    const sisa_stok = Math.max(0, qty - damaged);

    if (!item.item_id) continue;

    // Update or Insert
    const check = await client.query(
      `SELECT id FROM outlet_stock WHERE outlet_id = $1 AND item_id = $2`,
      [outlet_id, item.item_id]
    );

    if (check.rows.length > 0) {
      await client.query(
        `UPDATE outlet_stock 
           SET qty = $1, 
               sisa_stok = $3, 
               updated_at = NOW() 
         WHERE id = $2`,
        [qty, check.rows[0].id, sisa_stok]
      );
    } else {
      await client.query(
        `INSERT INTO outlet_stock (id, outlet_id, item_id, qty, sisa_stok, created_at, updated_at)
            VALUES ($1, $2, $3, $4, $5, NOW(), NOW())`,
        [uuidv4(), outlet_id, item.item_id, qty, sisa_stok]
      );
    }
  }
  // console.log("✅ Real-time outlet_stock updated.");
}

// =======================================================
// 🧾 POST: Simpan data ke tabel stock_opname_session, stock_opname dan stock_opname_item
// =======================================================
export async function POST(req: Request) {
  const client = await getPool().connect();

  try {
    const body = await req.json();
    const {
      stock_opname_date_id,
      so_category, // Ganti dari opname_type
      note,
      items,
      special_category_id,
      opname_date,
      status,
      report_number,
    } = body;

    // Resolve outlet_id from logged-in user via helper auth
    // @ts-ignore NextRequest vs Request: we only need cookies header; fallback unauthorized if missing
    const nextReq = req as any;
    const { user, error } = await readAuthFromRequestPerUserAsync(nextReq);
    if (error || !user) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }
    const outlet_id = await getOutletIdForUser(user.id);
    const outlet_keeper_id = await getOutletKeeperIdForUser(user.id);

    console.log("📥 Received stock opname data:", {
      outlet_id,
      outlet_keeper_id,
      user_id: user.id,
      stock_opname_date_id,
      so_category,
      items_count: items?.length || 0,
    });

    if (!outlet_id || !stock_opname_date_id || !so_category) {
      return NextResponse.json(
        {
          success: false,
          message: "outlet_id, stock_opname_date_id, dan so_category wajib diisi",
        },
        { status: 400 }
      );
    }

    if (!items || !Array.isArray(items) || items.length === 0) {
      return NextResponse.json(
        {
          success: false,
          message: "items harus berupa array dan tidak boleh kosong",
        },
        { status: 400 }
      );
    }

    // Cek foreign key untuk so_category (master_stock_opname_category)
    const categoryCheck = await client.query(
      "SELECT id, code FROM master_stock_opname_category WHERE id = $1 LIMIT 1",
      [so_category]
    );
    if (categoryCheck.rowCount === 0) {
      return NextResponse.json(
        { success: false, message: "so_category tidak ditemukan di master_stock_opname_category" },
        { status: 400 }
      );
    }
    let soCategoryId = categoryCheck.rows[0].id;
    let soCategoryCode = categoryCheck.rows[0].code; // Dapatkan code untuk validasi

    // Normalisasi legacy code -> canonical code
    // Kasus utama: peralatan (legacy) harus disimpan sebagai peralatan_bulanan (canonical)
    if (String(soCategoryCode || "").toLowerCase() === "peralatan") {
      const canonicalRes = await client.query(
        "SELECT id, code FROM master_stock_opname_category WHERE LOWER(code) = 'peralatan_bulanan' AND (archived IS FALSE OR archived IS NULL) LIMIT 1"
      );
      if (canonicalRes.rowCount && canonicalRes.rowCount > 0) {
        soCategoryId = canonicalRes.rows[0].id;
        soCategoryCode = canonicalRes.rows[0].code;
      }
    }

    // Cek foreign key untuk stock_opname_date
    const dateCheck = await client.query(
      "SELECT 1 FROM stock_opname_date WHERE id = $1 LIMIT 1",
      [stock_opname_date_id]
    );
    if (dateCheck.rowCount === 0) {
      return NextResponse.json(
        { success: false, message: "stock_opname_date_id tidak ditemukan" },
        { status: 400 }
      );
    }

    if (!opname_date) {
      return NextResponse.json(
        {
          success: false,
          message: "opname_date wajib diisi dan harus berupa tanggal (YYYY-MM-DD)",
        },
        { status: 400 }
      );
    }

    const opnameDateValue = String(opname_date);

    const getMonthRangeUtc = (dateStr: string): { start: string; end: string } => {
      const d = new Date(dateStr);
      if (Number.isNaN(d.getTime())) {
        return { start: dateStr, end: dateStr };
      }
      const start = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1));
      const end = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1));
      return {
        start: start.toISOString().slice(0, 10),
        end: end.toISOString().slice(0, 10),
      };
    };

    // Tentukan status penyimpanan: success (default) atau draft
    const rawStatus = typeof status === "string" ? status.toLowerCase() : "";
    const statusValue = rawStatus === "draft" ? "draft" : "success";

    // special_category_id hanya relevan untuk besar_khusus, selain itu NULL
    const specialCategoryIdForInsert =
      soCategoryCode === "besar_khusus" && special_category_id
        ? String(special_category_id).trim() || null
        : null;

    // Jika akan menyimpan sebagai success, pastikan belum ada laporan success
    // untuk outlet + so_category + stock_opname_date_id ini.
    // Catatan: untuk kategori "besar_khusus" tidak dibatasi jumlah laporan,
    // jadi pengecekan ini hanya berlaku untuk kategori lain.
    if (statusValue === "success" && soCategoryCode !== "besar_khusus") {
      // Khusus peralatan: data lama bisa tersimpan sebagai legacy code 'peralatan'
      // sehingga perlu cek dua category id sekaligus.
      let duplicateCategoryIds: string[] = [String(soCategoryId)];
      if (String(soCategoryCode || "").toLowerCase() === "peralatan_bulanan") {
        const legacyRes = await client.query(
          "SELECT id FROM master_stock_opname_category WHERE LOWER(code) = 'peralatan' AND (archived IS FALSE OR archived IS NULL) LIMIT 1"
        );
        const legacyId = legacyRes.rows?.[0]?.id;
        if (legacyId) {
          duplicateCategoryIds = Array.from(new Set([...duplicateCategoryIds, String(legacyId)]));
        }
      }

      // Untuk peralatan_bulanan, aturan bisnis: 1 laporan per bulan.
      // Jangan hanya bergantung pada stock_opname_date_id karena frontend bisa memilih jadwal berikutnya.
      const isPeralatanBulanan = String(soCategoryCode || "").toLowerCase() === "peralatan_bulanan";
      const monthRange = isPeralatanBulanan ? getMonthRangeUtc(opnameDateValue) : null;

      // Untuk laporan harian, cek berdasarkan tanggal hari ini, bukan stock_opname_date_id
      // karena bisa ada multiple stock_opname_date_id untuk hari yang sama (tolerance dates)
      const isBahanBakuHarian = String(soCategoryCode || "").toLowerCase() === "bahan_baku_harian";
      const todayDate = new Date(opnameDateValue).toISOString().split('T')[0]; // Format: YYYY-MM-DD

      // Untuk laporan mingguan, cek berdasarkan minggu ini (Senin - Minggu)
      const isBahanBakuMingguan = String(soCategoryCode || "").toLowerCase() === "bahan_baku_mingguan";
      let weekStart: string | null = null;
      let weekEnd: string | null = null;
      
      if (isBahanBakuMingguan) {
        const opnameDate = new Date(opnameDateValue);
        const dayOfWeek = opnameDate.getDay(); // 0 = Minggu, 1 = Senin, ..., 6 = Sabtu
        
        // Hitung hari Senin minggu ini (awal minggu)
        const daysToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek; // Jika Minggu, mundur 6 hari
        const monday = new Date(opnameDate);
        monday.setDate(opnameDate.getDate() + daysToMonday);
        weekStart = monday.toISOString().split('T')[0];
        
        // Hitung hari Minggu minggu ini (akhir minggu)
        const sunday = new Date(monday);
        sunday.setDate(monday.getDate() + 6);
        weekEnd = sunday.toISOString().split('T')[0];
      }

      const existing = await client.query(
        isPeralatanBulanan
          ? `
            SELECT 1
            FROM stock_opname so
            JOIN stock_opname_session sos
              ON so.stock_opname_session_id = sos.id
            JOIN master_stock_opname_category msc
              ON msc.id = COALESCE(so.so_category, sos.so_category)
            WHERE so.outlet_id = $1
              AND (so.archived IS FALSE OR so.archived IS NULL)
              AND so.status = 'success'
              AND (msc.archived IS FALSE OR msc.archived IS NULL)
              AND LOWER(msc.code) IN ('peralatan_bulanan', 'peralatan')
              AND sos.opname_date::date >= $2
              AND sos.opname_date::date < $3
            LIMIT 1;
          `
          : isBahanBakuHarian
          ? `
            SELECT 1
            FROM stock_opname so
            JOIN stock_opname_session sos
              ON so.stock_opname_session_id = sos.id
            WHERE so.outlet_id = $1
              AND sos.opname_date::date = $2::date
              AND so.so_category = ANY($3::uuid[])
              AND so.status = 'success'
            LIMIT 1;
          `
          : isBahanBakuMingguan
          ? `
            SELECT 1
            FROM stock_opname so
            JOIN stock_opname_session sos
              ON so.stock_opname_session_id = sos.id
            WHERE so.outlet_id = $1
              AND sos.opname_date::date >= $2::date
              AND sos.opname_date::date <= $3::date
              AND so.so_category = ANY($4::uuid[])
              AND so.status = 'success'
            LIMIT 1;
          `
          : `
            SELECT 1
            FROM stock_opname so
            JOIN stock_opname_session sos
              ON so.stock_opname_session_id = sos.id
            WHERE so.outlet_id = $1
              AND sos.stock_opname_date_id = $2
              AND so.so_category = ANY($3::uuid[])
              AND so.status = 'success'
            LIMIT 1;
          `,
        isPeralatanBulanan
          ? [outlet_id, monthRange?.start, monthRange?.end]
          : isBahanBakuHarian
          ? [outlet_id, todayDate, duplicateCategoryIds]
          : isBahanBakuMingguan
          ? [outlet_id, weekStart, weekEnd, duplicateCategoryIds]
          : [outlet_id, stock_opname_date_id, duplicateCategoryIds]
      );

      const existingCount = existing.rowCount ?? 0;

      if (existingCount > 0) {
        return NextResponse.json(
          {
            success: false,
            message:
              "Laporan Stock Opname untuk periode ini sudah pernah dikirim. Tunggu jadwal berikutnya untuk membuat laporan baru.",
          },
          { status: 400 }
        );
      }
    }

    await client.query("BEGIN");

    // 🔍 Validasi item_id sesuai required category untuk so_category ini
    for (const item of items) {
      if (!item.item_id) {
        await client.query("ROLLBACK");
        return NextResponse.json(
          { success: false, message: "item_id wajib diisi untuk semua item" },
          { status: 400 }
        );
      }

      // Cek apakah item_id ini ada di item_required_so untuk so_category ini
      const validationQuery = `
        SELECT irs.item_id, i.name as item_name
        FROM item_required_so irs
        JOIN item i ON i.id = irs.item_id
        WHERE irs.item_id = $1 AND irs.so_category = $2
        LIMIT 1
      `;

      const validationResult = await client.query(validationQuery, [item.item_id, soCategoryId]);

      if (validationResult.rows.length === 0) {
        await client.query("ROLLBACK");
        return NextResponse.json(
          {
            success: false,
            message: `Item dengan ID ${item.item_id} tidak valid untuk kategori ${soCategoryId}. Item tidak ditemukan di required category.`
          },
          { status: 400 }
        );
      }
    }

    // ✅ Generate ID manual dengan library uuid
    const stockOpnameId = uuidv4();

    // Simpan sesi stock opname ke tabel stock_opname_session
    const stockOpnameSessionId = uuidv4();
    await client.query(
      `
      INSERT INTO stock_opname_session (
        id,
        opname_date,
        so_category,
        stock_opname_date_id,
        note,
        created_at,
        updated_at
      )
      VALUES ($1, $2, $3, $4, $5, NOW(), NOW());
      `,
      [stockOpnameSessionId, opnameDateValue, soCategoryId, stock_opname_date_id, note || ""]
    );

    // Simpan data utama ke tabel stock_opname dengan relasi ke session
    await client.query(
      `
      INSERT INTO stock_opname (
        id,
        stock_opname_session_id,
        warehouse_id,
        outlet_id,
        user_id,
        outlet_keeper_id,
        warehouse_admin_id,
        so_category,
        status,
        special_category_id,
        note,
        report_number,
        created_at
      )
      VALUES ($1, $2, NULL, $3, $4, $5, NULL, $6, $7, $8, $9, $10, NOW());
      `,
      [
        stockOpnameId,
        stockOpnameSessionId,
        outlet_id,
        user.id,
        outlet_keeper_id,
        soCategoryId,
        statusValue,
        specialCategoryIdForInsert,
        note || "",
        report_number || null,
      ]
    );

    // Ambil kode kategori khusus (jika ada) untuk logika bisnis lanjutan
    let specialCategoryCode: string | null = null;
    if (specialCategoryIdForInsert) {
      const scRes = await client.query(
        `SELECT code FROM stock_opname_special_category WHERE id = $1 LIMIT 1`,
        [specialCategoryIdForInsert]
      );
      if (scRes.rows.length > 0) {
        specialCategoryCode = scRes.rows[0].code || null;
      }
    }

    // Simpan item detail
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      const qty = parseFloat(item.qty || 0);
      const damaged = parseFloat(item.damaged || 0);
      const description = item.description || "";
      const remainingStock = Math.max(0, qty - damaged);

      const itemId = uuidv4();
      await client.query(
        `
        INSERT INTO stock_opname_item (
          id,
          stock_opname_id,
          item_id,
          unit_id,
          qty,
          damaged,
          description,
          created_at
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, NOW());
        `,
        [
          itemId,
          stockOpnameId,
          item.item_id || null,
          item.unit_id || null,
          qty,
          damaged,
          description,
        ]
      );
    }

    // 🔄 Update Real-time Stock (Outlet Stock) jika status success
    if (statusValue === 'success') {
      try {
        await updateOutletStockRealtime(client, outlet_id, items);
      } catch (stockError) {
        console.error("❌ Error resetting real-time stock:", stockError);
      }
    }

    // Jika tidak perlu penyesuaian stok, atau penyesuaian stok berhasil,
    // commit transaksi penyimpanan stock_opname.
    await client.query("COMMIT");

    // 🔄 Khusus untuk besar_rutin: handle stock_monthly_summary
    if (soCategoryCode === 'besar_rutin' && statusValue === 'success') {
      try {
        await handleStockMonthlySummary(client, outlet_id, items, opnameDateValue);
      } catch (summaryError) {
        console.error("❌ Error processing stock monthly summary:", summaryError);
        // Continue flow even if summary processing fails
      }
    }

    return NextResponse.json({
      success: true,
      message: `Data stock opname berhasil disimpan sebagai ${statusValue}`,
      data: {
        stock_opname_id: stockOpnameId,
        stock_opname_session_id: stockOpnameSessionId,
        status: statusValue,
        items_count: items.length,
      },
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("❌ Error saving stock opname:", error);
    return NextResponse.json(
      {
        success: false,
        message: "Terjadi kesalahan saat menyimpan data stock opname",
        error: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    );
  } finally {
    client.release();
  }
}

// =======================================================
// PUT: Digunakan untuk update draft atau mengubah status menjadi success
// =======================================================
export async function PUT(req: Request) {
  const client = await getPool().connect();

  try {
    const url = new URL(req.url);
    const id = url.searchParams.get("id");

    if (!id) {
      return NextResponse.json(
        { success: false, message: "Parameter id wajib diisi" },
        { status: 400 }
      );
    }

    const body = await req.json();
    const {
      stock_opname_date_id,
      note,
      items,
      special_category_id,
      opname_date,
      status,
      report_number,
    } = body;

    // Auth user
    // @ts-ignore
    const nextReq = req as any;
    const { user, error } = await readAuthFromRequestPerUserAsync(nextReq);
    if (error || !user) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }

    const outlet_id = await getOutletIdForUser(user.id);
    if (!outlet_id) {
      return NextResponse.json(
        { success: false, message: "Outlet pengguna tidak ditemukan" },
        { status: 400 }
      );
    }

    if (!items || !Array.isArray(items) || items.length === 0) {
      return NextResponse.json(
        { success: false, message: "items tidak boleh kosong" },
        { status: 400 }
      );
    }

    if (!stock_opname_date_id || !opname_date) {
      return NextResponse.json(
        {
          success: false,
          message:
            "stock_opname_date_id dan opname_date wajib diisi",
        },
        { status: 400 }
      );
    }

    const opnameDateValue = String(opname_date);

    const rawStatus = typeof status === "string" ? status.toLowerCase() : "";
    const statusValue = rawStatus === "draft" ? "draft" : "success";

    // Pastikan record milik outlet & user ini dan dapatkan so_category
    const existingRes = await client.query(
      `
      SELECT so.id, so.stock_opname_session_id, so.so_category
      FROM stock_opname so
      WHERE so.id = $1 AND so.outlet_id = $2
      LIMIT 1;
      `,
      [id, outlet_id]
    );

    if (existingRes.rowCount === 0) {
      return NextResponse.json(
        { success: false, message: "Data stock opname tidak ditemukan" },
        { status: 404 }
      );
    }

    const sessionId = existingRes.rows[0].stock_opname_session_id as string;
    let soCategoryId = existingRes.rows[0].so_category as string;

    // Dapatkan code dari so_category untuk validasi
    const categoryCodeRes = await client.query(
      "SELECT id, code FROM master_stock_opname_category WHERE id = $1 LIMIT 1",
      [soCategoryId]
    );
    let soCategoryCode = categoryCodeRes.rows[0]?.code || "";

    // Normalisasi legacy code -> canonical code
    // Kasus utama: peralatan (legacy) harus diperlakukan sebagai peralatan_bulanan (canonical)
    if (String(soCategoryCode || "").toLowerCase() === "peralatan") {
      const canonicalRes = await client.query(
        "SELECT id, code FROM master_stock_opname_category WHERE LOWER(code) = 'peralatan_bulanan' AND (archived IS FALSE OR archived IS NULL) LIMIT 1"
      );
      if (canonicalRes.rowCount && canonicalRes.rowCount > 0) {
        soCategoryId = canonicalRes.rows[0].id;
        soCategoryCode = canonicalRes.rows[0].code;
      }
    }

    // 🛑 VALIDASI DUPLIKASI: Jika status diubah menjadi 'success', cek apakah sudah ada laporan success
    // untuk outlet + so_category + stock_opname_date_id ini (Kecuali besar_khusus).
    if (statusValue === "success" && soCategoryCode !== "besar_khusus") {
      // Khusus peralatan: data lama bisa tersimpan sebagai legacy code 'peralatan'
      // sehingga perlu cek dua category id sekaligus.
      let duplicateCategoryIds: string[] = [String(soCategoryId)];
      if (String(soCategoryCode || "").toLowerCase() === "peralatan_bulanan") {
        const legacyRes = await client.query(
          "SELECT id FROM master_stock_opname_category WHERE LOWER(code) = 'peralatan' AND (archived IS FALSE OR archived IS NULL) LIMIT 1"
        );
        const legacyId = legacyRes.rows?.[0]?.id;
        if (legacyId) {
          duplicateCategoryIds = Array.from(new Set([...duplicateCategoryIds, String(legacyId)]));
        }
      }

      const isPeralatanBulanan = String(soCategoryCode || "").toLowerCase() === "peralatan_bulanan";
      const monthRange = isPeralatanBulanan ? getMonthRangeUtc(opnameDateValue) : null;

      // Untuk laporan harian, cek berdasarkan tanggal hari ini, bukan stock_opname_date_id
      const isBahanBakuHarian = String(soCategoryCode || "").toLowerCase() === "bahan_baku_harian";
      const todayDate = new Date(opnameDateValue).toISOString().split('T')[0]; // Format: YYYY-MM-DD

      // Untuk laporan mingguan, cek berdasarkan minggu ini (Senin - Minggu)
      const isBahanBakuMingguan = String(soCategoryCode || "").toLowerCase() === "bahan_baku_mingguan";
      let weekStart: string | null = null;
      let weekEnd: string | null = null;
      
      if (isBahanBakuMingguan) {
        const opnameDate = new Date(opnameDateValue);
        const dayOfWeek = opnameDate.getDay(); // 0 = Minggu, 1 = Senin, ..., 6 = Sabtu
        
        // Hitung hari Senin minggu ini (awal minggu)
        const daysToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek; // Jika Minggu, mundur 6 hari
        const monday = new Date(opnameDate);
        monday.setDate(opnameDate.getDate() + daysToMonday);
        weekStart = monday.toISOString().split('T')[0];
        
        // Hitung hari Minggu minggu ini (akhir minggu)
        const sunday = new Date(monday);
        sunday.setDate(monday.getDate() + 6);
        weekEnd = sunday.toISOString().split('T')[0];
      }

      const existing = await client.query(
        isPeralatanBulanan
          ? `
            SELECT so.id
            FROM stock_opname so
            JOIN stock_opname_session sos
              ON so.stock_opname_session_id = sos.id
            JOIN master_stock_opname_category msc
              ON msc.id = COALESCE(so.so_category, sos.so_category)
            WHERE so.outlet_id = $1
              AND (so.archived IS FALSE OR so.archived IS NULL)
              AND so.status = 'success'
              AND (msc.archived IS FALSE OR msc.archived IS NULL)
              AND LOWER(msc.code) IN ('peralatan_bulanan', 'peralatan')
              AND sos.opname_date::date >= $2
              AND sos.opname_date::date < $3
              AND so.id <> $4
            LIMIT 1;
          `
          : isBahanBakuHarian
          ? `
            SELECT so.id
            FROM stock_opname so
            JOIN stock_opname_session sos
              ON so.stock_opname_session_id = sos.id
            WHERE so.outlet_id = $1
              AND sos.opname_date::date = $2::date
              AND so.so_category = ANY($3::uuid[])
              AND so.status = 'success'
              AND so.id <> $4
            LIMIT 1;
          `
          : isBahanBakuMingguan
          ? `
            SELECT so.id
            FROM stock_opname so
            JOIN stock_opname_session sos
              ON so.stock_opname_session_id = sos.id
            WHERE so.outlet_id = $1
              AND sos.opname_date::date >= $2::date
              AND sos.opname_date::date <= $3::date
              AND so.so_category = ANY($4::uuid[])
              AND so.status = 'success'
              AND so.id <> $5
            LIMIT 1;
          `
          : `
            SELECT so.id
            FROM stock_opname so
            JOIN stock_opname_session sos
              ON so.stock_opname_session_id = sos.id
            WHERE so.outlet_id = $1
              AND sos.stock_opname_date_id = $2
              AND so.so_category = ANY($3::uuid[])
              AND so.status = 'success'
              AND so.id <> $4
            LIMIT 1;
          `,
        isPeralatanBulanan
          ? [outlet_id, monthRange?.start, monthRange?.end, id]
          : isBahanBakuHarian
          ? [outlet_id, todayDate, duplicateCategoryIds, id]
          : isBahanBakuMingguan
          ? [outlet_id, weekStart, weekEnd, duplicateCategoryIds, id]
          : [outlet_id, stock_opname_date_id, duplicateCategoryIds, id]
      );

      if (existing.rowCount && existing.rowCount > 0) {
        return NextResponse.json(
          {
            success: false,
            message: "Laporan Stock Opname untuk periode ini sudah pernah dikirim. Silakan hapus draft ini atau tunggu jadwal berikutnya.",
          },
          { status: 400 }
        );
      }
    }

    const specialCategoryIdForUpdate =
      soCategoryCode === "besar_khusus" && special_category_id
        ? String(special_category_id).trim() || null
        : null;

    // Siapkan kode kategori khusus (jika ada) untuk logika bisnis lanjutan
    let specialCategoryCode: string | null = null;
    if (specialCategoryIdForUpdate) {
      const scRes = await client.query(
        `SELECT code FROM stock_opname_special_category WHERE id = $1 LIMIT 1`,
        [specialCategoryIdForUpdate]
      );
      if (scRes.rows.length > 0) {
        specialCategoryCode = scRes.rows[0].code || null;
      }
    }

    await client.query("BEGIN");

    // 🔍 Validasi item_id sesuai required category untuk so_category ini
    for (const item of items) {
      if (!item.item_id) {
        await client.query("ROLLBACK");
        return NextResponse.json(
          { success: false, message: "item_id wajib diisi untuk semua item" },
          { status: 400 }
        );
      }

      // Cek apakah item_id ini ada di item_required_so untuk so_category ini
      const validationQuery = `
        SELECT irs.item_id, i.name as item_name
        FROM item_required_so irs
        JOIN item i ON i.id = irs.item_id
        WHERE irs.item_id = $1 AND irs.so_category = $2
        LIMIT 1
      `;

      const validationResult = await client.query(validationQuery, [item.item_id, soCategoryId]);

      if (validationResult.rows.length === 0) {
        await client.query("ROLLBACK");
        return NextResponse.json(
          {
            success: false,
            message: `Item dengan ID ${item.item_id} tidak valid untuk kategori ${soCategoryId}. Item tidak ditemukan di required category.`
          },
          { status: 400 }
        );
      }
    }


    // Update session (tanggal & kategori)
    await client.query(
      `
      UPDATE stock_opname_session
      SET opname_date = $1,
          so_category = $2,
          stock_opname_date_id = $3,
          updated_at = NOW()
      WHERE id = $4;
      `,
      [opnameDateValue, soCategoryId, stock_opname_date_id, sessionId]
    );

    // Update header
    await client.query(
      `
      UPDATE stock_opname
      SET status = $1,
          so_category = $6,
          special_category_id = $2,
          note = $3,
          report_number = $4,
          updated_at = NOW()
      WHERE id = $5;
      `,
      [statusValue, specialCategoryIdForUpdate, note || "", report_number || null, id, soCategoryId]
    );

    // Hapus semua item lama lalu insert ulang
    await client.query(
      `DELETE FROM stock_opname_item WHERE stock_opname_id = $1;`,
      [id]
    );

    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      const qty = parseFloat(item.qty || 0);
      const damaged = parseFloat(item.damaged || 0);
      const description = item.description || "";
      const remainingStock = Math.max(0, qty - damaged);

      const itemId = uuidv4();
      await client.query(
        `
        INSERT INTO stock_opname_item (
          id,
          stock_opname_id,
          item_id,
          unit_id,
          qty,
          damaged,
          description,
          created_at
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, NOW());
        `,
        [
          itemId,
          id,
          item.item_id,
          item.unit_id,
          qty,
          damaged,
          description,
        ]
      );
    }

    // 🔄 Update Real-time Stock (Outlet Stock) jika status success
    if (statusValue === 'success') {
      try {
        // Get outlet_id for safety (though it should be same as verified above)
        await updateOutletStockRealtime(client, outlet_id, items);
      } catch (stockError) {
        console.error("❌ Error resetting real-time stock:", stockError);
      }
    }

    // Jika tidak perlu penyesuaian stok, atau penyesuaian stok berhasil,
    // commit transaksi update stock_opname.
    await client.query("COMMIT");

    // 🔄 Khusus untuk besar_rutin: handle stock_monthly_summary
    if (soCategoryCode === 'besar_rutin' && statusValue === 'success') {
      try {
        // Get outlet_id from the updated record
        const outletRes = await client.query(
          `SELECT outlet_id FROM stock_opname WHERE id = $1`,
          [id]
        );

        if (outletRes.rows.length > 0) {
          const outlet_id = outletRes.rows[0].outlet_id;
          await handleStockMonthlySummary(client, outlet_id, items, opnameDateValue);
        }
      } catch (summaryError) {
        console.error("❌ Error processing stock monthly summary (PUT):", summaryError);
        // Continue flow even if summary processing fails
      }
    }

    return NextResponse.json({
      success: true,
      message: "Data stock opname berhasil diperbarui",
    });
  } catch (error: any) {
    await client.query("ROLLBACK");
    console.error("❌ Error updating stock opname:", error);
    return NextResponse.json(
      {
        success: false,
        message: "Gagal memperbarui data stock opname",
        error: error.message,
      },
      { status: 500 }
    );
  } finally {
    client.release();
  }
}

// =======================================================
// 🗑️ DELETE: Hapus 1 data stock_opname + items + session
// =======================================================
export async function DELETE(req: Request) {
  const client = await getPool().connect();

  try {
    const url = new URL(req.url);
    const id = url.searchParams.get("id");

    if (!id) {
      return NextResponse.json(
        { success: false, message: "Parameter id wajib diisi" },
        { status: 400 }
      );
    }

    // Auth user
    // @ts-ignore
    const nextReq = req as any;
    const { user, error } = await readAuthFromRequestPerUserAsync(nextReq);
    if (error || !user) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }

    const outlet_id = await getOutletIdForUser(user.id);
    if (!outlet_id) {
      return NextResponse.json(
        { success: false, message: "Outlet pengguna tidak ditemukan" },
        { status: 400 }
      );
    }

    const existingRes = await client.query(
      `
      SELECT so.id, so.stock_opname_session_id
      FROM stock_opname so
      WHERE so.id = $1 AND so.outlet_id = $2
      LIMIT 1;
      `,
      [id, outlet_id]
    );

    if (existingRes.rowCount === 0) {
      return NextResponse.json(
        { success: false, message: "Data stock opname tidak ditemukan" },
        { status: 404 }
      );
    }

    const sessionId = existingRes.rows[0].stock_opname_session_id as string;

    await client.query("BEGIN");

    await client.query(
      `DELETE FROM stock_opname_item WHERE stock_opname_id = $1;`,
      [id]
    );

    await client.query(`DELETE FROM stock_opname WHERE id = $1;`, [id]);

    await client.query(`DELETE FROM stock_opname_session WHERE id = $1;`, [
      sessionId,
    ]);

    await client.query("COMMIT");

    return NextResponse.json({
      success: true,
      message: "Data stock opname berhasil dihapus",
    });
  } catch (error: any) {
    await client.query("ROLLBACK");
    console.error("❌ Error deleting stock opname:", error);
    return NextResponse.json(
      {
        success: false,
        message: "Gagal menghapus data stock opname",
        error: error.message,
      },
      { status: 500 }
    );
  } finally {
    client.release();
  }
}

// =======================================================
// 📦 GET: Ambil semua data opname + item lengkap (filtered by user's outlet)
// =======================================================
export async function GET(req: Request) {
  try {
    const pool = getPool();

    const url = new URL(req.url);
    const statusFilter = url.searchParams.get("status") || "success";
    const allowedStatus = statusFilter === "draft" ? "draft" : "success";
    const soCategoryFilter = url.searchParams.get("so_category");
    const specialCategoryCodeFilter = url.searchParams.get("special_category_code");
    const fromDateFilter = url.searchParams.get("from_date");
    const userIdFilter = url.searchParams.get("user_id");

    // Filter by current user's outlet
    // @ts-ignore
    const nextReq = req as any;
    const { user, error } = await readAuthFromRequestPerUserAsync(nextReq);
    if (error || !user) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }
    const outletIdParam = url.searchParams.get("outlet_id");

    let OUTLET_ID: string | null = outletIdParam;
    if (!OUTLET_ID) {
      OUTLET_ID = await getOutletIdForUser(user.id);
    }

    if (!OUTLET_ID) {
      return NextResponse.json(
        { success: false, message: "Outlet pengguna tidak ditemukan" },
        { status: 400 }
      );
    }

    // Get full_name from user
    const userRes = await pool.query(
      'SELECT full_name FROM "user" WHERE id = $1 LIMIT 1',
      [user.id]
    );
    const userFullName =
      userRes.rows.length > 0 ? userRes.rows[0].full_name : null;

    // Build WHERE conditions dynamically
    let whereConditions = [
      'so.outlet_id = $1',
      'AND so.status = $2',
      'AND COALESCE(so.archived, FALSE) = FALSE',
      'AND COALESCE(msc.archived, FALSE) = FALSE'
    ];
    let queryParams: any[] = [OUTLET_ID, allowedStatus];
    let paramIndex = 3;

    // Add so_category filter if provided
    if (soCategoryFilter) {
      whereConditions.push(`AND msc.code = $${paramIndex}`);
      queryParams.push(soCategoryFilter);
      paramIndex++;
    }

    // Add special_category_code filter if provided
    if (specialCategoryCodeFilter) {
      whereConditions.push(`AND sc.code = $${paramIndex}`);
      queryParams.push(specialCategoryCodeFilter);
      paramIndex++;
    }

    // Add user_id filter if provided
    if (userIdFilter) {
      whereConditions.push(`AND so.user_id = $${paramIndex}`);
      queryParams.push(userIdFilter);
      paramIndex++;
    }

    // Add from_date filter if provided
    if (fromDateFilter) {
      whereConditions.push(`AND sos.opname_date >= $${paramIndex}`);
      queryParams.push(fromDateFilter);
      paramIndex++;
    }

    const result = await pool.query(
      `
      SELECT 
        so.id AS stock_opname_id,
        so.report_number,
        so.so_category,
        so.note,
        so.user_id,
        so.created_at,
        so.updated_at,
        so.special_category_id,
        so.status,
        sc.name AS special_category_name,
        sc.code AS special_category_code,
        msc.code AS category_code,
        msc.name AS category_name,
        msc.description AS category_description,
        msc.default_frequency AS category_frequency,
        msc.is_active AS category_is_active,
        sos.opname_date,
        sos.opname_date AS periode_date,
        sos.stock_opname_date_id,
        so.stock_opname_session_id,
        o.id AS outlet_id,
        o.name AS outlet_name,
        soi.id AS item_detail_id,
        i.id AS item_id,
        i.name AS item_name,
        ic.name AS item_category,
        u.id AS unit_id,
        u.name AS unit_name,
        soi.qty,
        soi.damaged,
        soi.description AS item_description,
        soi.created_at AS item_created_at,
        soi.updated_at AS item_updated_at
      FROM stock_opname so
      LEFT JOIN stock_opname_session sos ON so.stock_opname_session_id = sos.id
      LEFT JOIN outlet o ON so.outlet_id = o.id
      LEFT JOIN stock_opname_item soi ON soi.stock_opname_id = so.id
      LEFT JOIN item i ON soi.item_id = i.id
      LEFT JOIN item_category ic ON i.item_category_id = ic.id
      LEFT JOIN unit u ON soi.unit_id = u.id
      LEFT JOIN stock_opname_special_category sc ON so.special_category_id = sc.id
      LEFT JOIN master_stock_opname_category msc ON so.so_category = msc.id
      WHERE ${whereConditions.join(' ')}
      ORDER BY sos.opname_date DESC, so.created_at DESC, soi.created_at ASC;
    `,
      queryParams
    );

    const opnameMap: Record<string, any> = {};
    for (const row of result.rows) {
      if (!opnameMap[row.stock_opname_id]) {
        opnameMap[row.stock_opname_id] = {
          id: row.stock_opname_id,
          report_number: row.report_number,
          so_category: row.so_category,
          category_code: row.category_code,
          category_name: row.category_name,
          category_description: row.category_description,
          category_frequency: row.category_frequency,
          category_is_active: row.category_is_active,
          note: row.note,
          user_id: row.user_id,
          special_category_id: row.special_category_id,
          special_category_name: row.special_category_name,
          special_category_code: row.special_category_code,
          stock_opname_date_id: row.stock_opname_date_id,
          stock_opname_session_id: row.stock_opname_session_id,
          opname_date: row.opname_date,
          periode_date: row.periode_date,
          status: row.status,
          outlet_id: row.outlet_id,
          outlet_name: row.outlet_name,
          created_at: row.created_at,
          updated_at: row.updated_at,
          full_name: userFullName,
          items: [],
        };
      }

      if (row.item_id) {
        const qty = parseFloat(row.qty || 0);
        const damaged = parseFloat(row.damaged || 0);
        opnameMap[row.stock_opname_id].items.push({
          id: row.item_detail_id,
          item_id: row.item_id,
          item_name: row.item_name,
          item_category: row.item_category,
          unit_id: row.unit_id,
          unit_name: row.unit_name,
          qty: row.qty,
          damaged: row.damaged,
          remaining_stock: Math.max(0, qty - damaged),
          description: row.item_description,
          created_at: row.item_created_at,
          updated_at: row.item_updated_at,
        });
      }
    }

    return NextResponse.json({
      success: true,
      data: Object.values(opnameMap),
    });
  } catch (error: any) {
    console.error("❌ Error fetching stock opname:", error);
    return NextResponse.json(
      {
        success: false,
        message: "Gagal mengambil data stock opname lengkap",
        error: error.message,
      },
      { status: 500 }
    );
  }
}
