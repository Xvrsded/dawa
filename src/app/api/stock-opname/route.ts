import { NextResponse } from "next/server";
import { getPool } from "@/lib/database";
import {
  readAuthFromRequestPerUserAsync,
  getOutletIdForUser,
  getOutletKeeperIdForUser,
} from "@/lib/auth";
import { v4 as uuidv4 } from "uuid"; // ✅ Tambahkan ini

// =======================================================
// 🧾 POST: Simpan data ke tabel stock_opname dan stock_opname_item
// =======================================================
export async function POST(req: Request) {
  const client = await getPool().connect();

  try {
    const body = await req.json();
    const {
      stock_opname_date_id,
      opname_type,
      note,
      items,
      special_category_id,
      opname_date,
      status,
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
      opname_type,
      items_count: items?.length || 0,
    });

    if (!outlet_id || !stock_opname_date_id || !opname_type) {
      return NextResponse.json(
        {
          success: false,
          message:
            "outlet_id, stock_opname_date_id, dan opname_type wajib diisi",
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

    // Cek foreign key
    const outletCheck = await client.query(
      "SELECT 1 FROM outlet WHERE id = $1 LIMIT 1",
      [outlet_id]
    );
    if (outletCheck.rowCount === 0) {
      return NextResponse.json(
        { success: false, message: "outlet_id tidak ditemukan di database" },
        { status: 400 }
      );
    }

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

    // Tentukan status penyimpanan: success (default) atau draft
    const rawStatus = typeof status === "string" ? status.toLowerCase() : "";
    const statusValue = rawStatus === "draft" ? "draft" : "success";

    // Map opname_type (UI text) ke so_category / tipe tersimpan
    const opnameTypeStr = String(opname_type).toLowerCase();
    let soCategory: string;
    if (opnameTypeStr === "bahan baku") {
      soCategory = "bahan_baku";
    } else if (opnameTypeStr === "peralatan") {
      soCategory = "peralatan";
    } else if (opnameTypeStr === "besar rutin") {
      soCategory = "besar_rutin";
    } else if (opnameTypeStr === "besar khusus") {
      soCategory = "besar_khusus";
    } else if (
      opnameTypeStr === "bahan_baku" ||
      opnameTypeStr === "peralatan" ||
      opnameTypeStr === "besar_rutin" ||
      opnameTypeStr === "besar_khusus"
    ) {
      // Jika frontend sudah mengirimkan dalam bentuk normal
      soCategory = opnameTypeStr;
    } else {
      return NextResponse.json(
        {
          success: false,
          message:
            "opname_type tidak dikenal. Harus salah satu dari: 'bahan baku', 'peralatan', 'besar rutin', 'besar khusus'",
        },
        { status: 400 }
      );
    }

    // special_category_id hanya relevan untuk besar_khusus, selain itu NULL
    const specialCategoryIdForInsert =
      soCategory === "besar_khusus" && special_category_id
        ? String(special_category_id).trim() || null
        : null;

    // Jika akan menyimpan sebagai success, pastikan belum ada laporan success
    // untuk outlet + so_category + stock_opname_date_id ini.
    // Catatan: untuk kategori "besar_khusus" tidak dibatasi jumlah laporan,
    // jadi pengecekan ini hanya berlaku untuk kategori lain.
    if (statusValue === "success" && soCategory !== "besar_khusus") {
      const existing = await client.query(
        `
        SELECT 1
        FROM stock_opname so
        JOIN stock_opname_session sos
          ON so.stock_opname_session_id = sos.id
        WHERE so.outlet_id = $1
          AND sos.stock_opname_date_id = $2
          AND so.opname_type = $3
          AND so.status = 'success'
        LIMIT 1;
        `,
        [outlet_id, stock_opname_date_id, soCategory]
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
      VALUES ($1, $2, $3, $4, NULL, NOW(), NOW());
      `,
      [stockOpnameSessionId, opnameDateValue, soCategory, stock_opname_date_id]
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
        opname_type,
        status,
        special_category_id,
        note,
        created_at
      )
      VALUES ($1, $2, NULL, $3, $4, $5, NULL, $6, $7, $8, $9, NOW());
      `,
      [
        stockOpnameId,
        stockOpnameSessionId,
        outlet_id,
        user.id,
        outlet_keeper_id,
        soCategory,
        statusValue,
        specialCategoryIdForInsert,
        note || "",
      ]
    );

    console.log("✅ Stock opname header saved:", stockOpnameId);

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
          item.item_id,
          item.unit_id,
          qty,
          damaged,
          description,
        ]
      );
    }

    // Jika laporan berhasil dikirim (status success), kategori besar_khusus,
    // dan kode kategori khusus tertentu, lakukan penyesuaian stok outlet
    // melalui stock-outlet-system.
    const shouldAdjustStock =
      statusValue === "success" &&
      soCategory === "besar_khusus" &&
      (specialCategoryCode === "error_stock_opname" ||
        specialCategoryCode === "first_stock_opname");

    if (shouldAdjustStock) {
      try {
        // Ambil stok outlet saat ini untuk item-item yang dilaporkan,
        // supaya penyesuaian bisa MENIMPA (set ke netQty) bukan menambah.
        const itemIds = Array.from(
          new Set(
            items
              .map((item: any) =>
                item.item_id ? String(item.item_id).trim() : null
              )
              .filter(Boolean)
          )
        );

        const currentStockMap = new Map<string, number>();
        if (itemIds.length > 0) {
          const stockRes = await client.query(
            `SELECT item_id, qty FROM outlet_stock WHERE outlet_id = $1 AND item_id = ANY($2::uuid[])`,
            [outlet_id, itemIds]
          );
          for (const row of stockRes.rows || []) {
            currentStockMap.set(String(row.item_id), Number(row.qty ?? 0));
          }
        }

        const changes = items
          .map((item: any) => {
            const qty = parseFloat(item.qty || 0);
            const damaged = parseFloat(item.damaged || 0);
            const netQty = qty - damaged; // qty bersih yang diinginkan di stok outlet

            const itemIdStr = item.item_id ? String(item.item_id) : "";
            if (!itemIdStr) return null;

            const currentQty = currentStockMap.get(itemIdStr) ?? 0;
            const delta = netQty - currentQty; // supaya stok akhir = netQty

            if (delta === 0) return null;

            return {
              outlet_id,
              item_id: itemIdStr,
              delta_qty: delta,
              note: "stock_opname_besar_khusus",
              reference_id: stockOpnameId,
            };
          })
          .filter(Boolean);

        if (changes.length > 0) {
          const reqUrl = new URL(req.url);
          const baseUrl = `${reqUrl.protocol}//${reqUrl.host}`;
          const stockRes = await fetch(`${baseUrl}/api/stock-outlet-system`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            // Gunakan field 'mode' agar sesuai dengan RequestBody di stock-outlet-system
            body: JSON.stringify({ mode: "adjust", changes }),
          });

          const stockJson = await stockRes.json().catch(() => ({}));
          if (!stockRes.ok || !stockJson?.success) {
            await client.query("ROLLBACK");
            return NextResponse.json(
              {
                success: false,
                message:
                  stockJson?.message ||
                  "Gagal memperbarui stok outlet berdasarkan stock opname.",
              },
              { status: 500 }
            );
          }
        }
      } catch (err: any) {
        console.error("❌ Error calling stock-outlet-system for stock opname:", err);
        await client.query("ROLLBACK");
        return NextResponse.json(
          {
            success: false,
            message:
              "Terjadi kesalahan saat memperbarui stok outlet berdasarkan stock opname.",
          },
          { status: 500 }
        );
      }
    }

    // Jika tidak perlu penyesuaian stok, atau penyesuaian stok berhasil,
    // commit transaksi penyimpanan stock_opname.
    await client.query("COMMIT");

    return NextResponse.json({
      success: true,
      message: "Data stock opname berhasil disimpan",
      data: { stock_opname_id: stockOpnameId },
    });
  } catch (error: any) {
    await client.query("ROLLBACK");
    console.error("❌ Error saving stock opname:", error);
    return NextResponse.json(
      {
        success: false,
        message: "Gagal menyimpan data stock opname",
        error: error.message,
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
      opname_type,
      note,
      items,
      special_category_id,
      opname_date,
      status,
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

    if (!stock_opname_date_id || !opname_date || !opname_type) {
      return NextResponse.json(
        {
          success: false,
          message:
            "stock_opname_date_id, opname_date, dan opname_type wajib diisi",
        },
        { status: 400 }
      );
    }

    const opnameDateValue = String(opname_date);

    const rawStatus = typeof status === "string" ? status.toLowerCase() : "";
    const statusValue = rawStatus === "draft" ? "draft" : "success";

    const opnameTypeStr = String(opname_type).toLowerCase();
    let soCategory: string;
    if (opnameTypeStr === "bahan baku") {
      soCategory = "bahan_baku";
    } else if (opnameTypeStr === "peralatan") {
      soCategory = "peralatan";
    } else if (opnameTypeStr === "besar rutin") {
      soCategory = "besar_rutin";
    } else if (opnameTypeStr === "besar khusus") {
      soCategory = "besar_khusus";
    } else if (
      opnameTypeStr === "bahan_baku" ||
      opnameTypeStr === "peralatan" ||
      opnameTypeStr === "besar_rutin" ||
      opnameTypeStr === "besar_khusus"
    ) {
      soCategory = opnameTypeStr;
    } else {
      return NextResponse.json(
        {
          success: false,
          message:
            "opname_type tidak dikenal. Harus salah satu dari: 'bahan baku', 'peralatan', 'besar rutin', 'besar khusus'",
        },
        { status: 400 }
      );
    }

    const specialCategoryIdForUpdate =
      soCategory === "besar_khusus" && special_category_id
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

    // Pastikan record milik outlet & user ini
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
      [opnameDateValue, soCategory, stock_opname_date_id, sessionId]
    );

    // Update header
    await client.query(
      `
      UPDATE stock_opname
      SET opname_type = $1,
          status = $2,
          special_category_id = $3,
          note = $4,
          updated_at = NOW()
      WHERE id = $5;
      `,
      [soCategory, statusValue, specialCategoryIdForUpdate, note || "", id]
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

    // Jika laporan sudah berstatus success, kategori besar_khusus,
    // dan kode kategori khusus tertentu, lakukan penyesuaian stok outlet
    // melalui stock-outlet-system.
    const shouldAdjustStock =
      statusValue === "success" &&
      soCategory === "besar_khusus" &&
      (specialCategoryCode === "error_stock_opname" ||
        specialCategoryCode === "first_stock_opname");

    if (shouldAdjustStock) {
      try {
        // Ambil stok outlet saat ini untuk item-item yang dilaporkan,
        // supaya penyesuaian bisa MENIMPA (set ke netQty) bukan menambah.
        const itemIds = Array.from(
          new Set(
            items
              .map((item: any) =>
                item.item_id ? String(item.item_id).trim() : null
              )
              .filter(Boolean)
          )
        );

        const currentStockMap = new Map<string, number>();
        if (itemIds.length > 0) {
          const stockRes = await client.query(
            `SELECT item_id, qty FROM outlet_stock WHERE outlet_id = $1 AND item_id = ANY($2::uuid[])`,
            [outlet_id, itemIds]
          );
          for (const row of stockRes.rows || []) {
            currentStockMap.set(String(row.item_id), Number(row.qty ?? 0));
          }
        }

        const changes = items
          .map((item: any) => {
            const qty = parseFloat(item.qty || 0);
            const damaged = parseFloat(item.damaged || 0);
            const netQty = qty - damaged;

            const itemIdStr = item.item_id ? String(item.item_id) : "";
            if (!itemIdStr) return null;

            const currentQty = currentStockMap.get(itemIdStr) ?? 0;
            const delta = netQty - currentQty; // supaya stok akhir = netQty

            if (delta === 0) return null;

            return {
              outlet_id,
              item_id: itemIdStr,
              delta_qty: delta,
              note: "stock_opname_besar_khusus",
              reference_id: id,
            };
          })
          .filter(Boolean);

        if (changes.length > 0) {
          const reqUrl = new URL(req.url);
          const baseUrl = `${reqUrl.protocol}//${reqUrl.host}`;
          const stockRes = await fetch(`${baseUrl}/api/stock-outlet-system`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            // Sesuaikan dengan RequestBody di stock-outlet-system (mode: "adjust")
            body: JSON.stringify({ mode: "adjust", changes }),
          });

          const stockJson = await stockRes.json().catch(() => ({}));
          if (!stockRes.ok || !stockJson?.success) {
            await client.query("ROLLBACK");
            return NextResponse.json(
              {
                success: false,
                message:
                  stockJson?.message ||
                  "Gagal memperbarui stok outlet berdasarkan stock opname.",
              },
              { status: 500 }
            );
          }
        }
      } catch (err: any) {
        console.error(
          "❌ Error calling stock-outlet-system for stock opname (PUT):",
          err
        );
        await client.query("ROLLBACK");
        return NextResponse.json(
          {
            success: false,
            message:
              "Terjadi kesalahan saat memperbarui stok outlet berdasarkan stock opname.",
          },
          { status: 500 }
        );
      }
    }

    // Jika tidak perlu penyesuaian stok, atau penyesuaian stok berhasil,
    // commit transaksi update stock_opname.
    await client.query("COMMIT");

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

    const result = await pool.query(
      `
      SELECT 
        so.id AS stock_opname_id,
        so.opname_type,
        so.note,
        so.user_id,
        so.created_at,
        so.updated_at,
        so.special_category_id,
        sc.name AS special_category_name,
        sc.code AS special_category_code,
        sod.id AS stock_opname_date_id,
        sos.opname_date,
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
      LEFT JOIN stock_opname_date sod ON sos.stock_opname_date_id = sod.id
      LEFT JOIN outlet o ON so.outlet_id = o.id
      LEFT JOIN stock_opname_item soi ON soi.stock_opname_id = so.id
      LEFT JOIN item i ON soi.item_id = i.id
      LEFT JOIN item_category ic ON i.item_category_id = ic.id
      LEFT JOIN unit u ON soi.unit_id = u.id
      LEFT JOIN stock_opname_special_category sc ON so.special_category_id = sc.id
      WHERE so.outlet_id = $1
        AND so.status = $2
        AND (
          so.opname_type IN (
            'bahan baku',
            'peralatan',
            'besar rutin',
            'besar khusus',
            'bahan_baku',
            'peralatan',
            'besar_rutin',
            'besar_khusus'
          )
        )
      ORDER BY so.created_at DESC, soi.created_at ASC;
    `,
      [OUTLET_ID, allowedStatus]
    );

    const opnameMap: Record<string, any> = {};
    for (const row of result.rows) {
      if (!opnameMap[row.stock_opname_id]) {
        opnameMap[row.stock_opname_id] = {
          id: row.stock_opname_id,
          opname_type: row.opname_type,
          note: row.note,
          user_id: row.user_id,
          special_category_id: row.special_category_id,
          special_category_name: row.special_category_name,
          special_category_code: row.special_category_code,
          opname_date: row.opname_date,
          outlet_id: row.outlet_id,
          outlet_name: row.outlet_name,
          created_at: row.created_at,
          updated_at: row.updated_at,
          full_name: userFullName, // Add full_name to response
          items: [],
        };
      }

      if (row.item_id) {
        opnameMap[row.stock_opname_id].items.push({
          id: row.item_detail_id,
          item_id: row.item_id,
          item_name: row.item_name,
          item_category: row.item_category,
          unit_id: row.unit_id,
          unit_name: row.unit_name,
          qty: row.qty,
          damaged: row.damaged,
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
