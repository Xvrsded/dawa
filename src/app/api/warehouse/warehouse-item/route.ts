import { NextRequest, NextResponse } from "next/server";
import { getPool } from "@/lib/database";
import { readAuthFromRequestPerUserAsync } from "@/lib/auth";
import { promises as fs } from "fs";
import path from "path";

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

async function moveImageToItemUploadsFolder(imagePath: string | null | undefined) {
  if (!imagePath) return null;
  if (!imagePath.startsWith("/images/")) return imagePath;

  try {
    const fileName = path.basename(imagePath);
    const srcDir = path.join(process.cwd(), "public", "images");
    const srcFullPath = path.join(srcDir, fileName);

    const destDir = path.join(process.cwd(), "public", "uploads", "item");
    await fs.mkdir(destDir, { recursive: true });
    const destFullPath = path.join(destDir, fileName);

    await fs.rename(srcFullPath, destFullPath).catch(async () => {
      try {
        const data = await fs.readFile(srcFullPath);
        await fs.writeFile(destFullPath, data);
      } catch {
        return imagePath;
      }
    });

    return `/uploads/item/${fileName}`;
  } catch {
    return imagePath;
  }
}

export async function GET(req: NextRequest) {
  try {
    const { user, error } = await readAuthFromRequestPerUserAsync(req);
    if (error || !user) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }

    const pool = getPool();

    // Pastikan kolom is_deleted tersedia untuk soft delete
    try {
      await pool.query(
        `ALTER TABLE item ADD COLUMN IF NOT EXISTS is_deleted BOOLEAN DEFAULT FALSE`
      );
    } catch {}

    // Tentukan warehouse utama untuk user ini lewat warehouse_admin
    const primaryWarehouseId = await getPrimaryWarehouseIdForUser(user.id);

    if (!primaryWarehouseId) {
      return NextResponse.json(
        {
          success: false,
          message:
            "User belum dikonfigurasi di warehouse_admin, sehingga tidak ada gudang yang bisa diakses.",
        },
        { status: 400 }
      );
    }

    const result = await pool.query(
      `
      SELECT
        i.id AS item_id,
        i.name AS item_name,
        i.sku,
        i.description,
        i.image,
        i.safety_stock,
        u.id AS unit_id,
        u.name AS unit_name,
        ic.id AS category_id,
        ic.name AS category_name,
        wi.id AS warehouse_item_id,
        wi.warehouse_id,
        wi.base_cost,
        wi.transfer_price,
        wi.markup_percent,
        -- Gunakan transfer_price sebagai harga utama jika ada, fallback ke base_cost
        COALESCE(wi.transfer_price, wi.base_cost) AS cost_per_qty,
        COALESCE(stock_sum.qty, 0) AS qty,
        i.created_at,
        i.updated_at  
      FROM item i
      JOIN warehouse_item wi ON wi.item_id = i.id AND wi.warehouse_id = $1
      LEFT JOIN item_category ic ON i.item_category_id = ic.id
      LEFT JOIN unit u ON i.unit_id = u.id
      LEFT JOIN LATERAL (
        SELECT SUM(ws.qty) AS qty
        FROM warehouse_stock ws
        WHERE ws.item_id = i.id
          AND ws.warehouse_id = $1
      ) stock_sum ON TRUE
      WHERE COALESCE(i.is_deleted, FALSE) = FALSE
      ORDER BY ic.name NULLS LAST, i.name
    `,
      [primaryWarehouseId]
    );

    return NextResponse.json({
      success: true,
      data: result.rows,
    });
  } catch (error: any) {
    console.error("Error fetching warehouse item data:", error);
    return NextResponse.json(
      {
        success: false,
        message: "Gagal mengambil data produk warehouse",
        error: error.message,
      },
      { status: 500 }
    );
  }
}

export async function PUT(req: Request) {
  try {
    // Baca user dan tentukan warehouse utama berdasarkan warehouse_admin
    // @ts-ignore
    const nextReq = req as any;
    const { user, error } = await readAuthFromRequestPerUserAsync(nextReq);
    if (error || !user) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }

    const body = await req.json();
    const {
      id,
      sku,
      name,
      description,
      safety_stock,
      qty,
      base_cost,
      transfer_price,
      item_category_id,
      unit_id,
    }: {
      id?: number;
      sku?: string;
      name?: string;
      description?: string;
      safety_stock?: string | number;
      qty?: string | number;
      base_cost?: string | number;
      transfer_price?: string | number;
      item_category_id?: string | null;
      unit_id?: string | null;
    } = body || {};

    if (!id) {
      return NextResponse.json(
        { success: false, message: "ID barang wajib diisi" },
        { status: 400 }
      );
    }

    if (!name || typeof name !== "string") {
      return NextResponse.json(
        {
          success: false,
          message: "Nama barang wajib diisi",
        },
        { status: 400 }
      );
    }

    const pool = getPool();

    const primaryWarehouseId = await getPrimaryWarehouseIdForUser(user.id);
    if (!primaryWarehouseId) {
      return NextResponse.json(
        {
          success: false,
          message:
            "User belum dikonfigurasi di warehouse_admin, sehingga tidak ada gudang yang bisa diakses.",
        },
        { status: 400 }
      );
    }

    const rawSku = (sku || "").toString().trim();
    const finalSku = rawSku || null;

    const rawImage = (body as any).image || null;
    const finalImage = await moveImageToItemUploadsFolder(rawImage);

    const result = await pool.query(
      `
      UPDATE item
      SET
        name = $1,
        sku = COALESCE($2, sku),
        description = COALESCE($3, description),
        safety_stock = COALESCE($4, safety_stock),
        image = COALESCE($5, image),
        item_category_id = COALESCE($6, item_category_id),
        unit_id = COALESCE($7, unit_id),
        updated_at = NOW()
      WHERE id = $8
      RETURNING id, name, sku, description, image, safety_stock, item_category_id, unit_id, created_at, updated_at
    `,
      [
        name,
        finalSku,
        description ?? null,
        safety_stock !== undefined && safety_stock !== null
          ? Number(safety_stock) || 0
          : null,
        finalImage,
        item_category_id || null,
        unit_id || null,
        id,
      ]
    );

    if (result.rowCount === 0) {
      return NextResponse.json(
        { success: false, message: "Barang tidak ditemukan" },
        { status: 404 }
      );
    }

    const updatedItem = result.rows[0];

    // Jika base_cost dikirim, sinkronkan ke tabel warehouse_item (harga dasar per gudang untuk user ini)
    if (base_cost !== undefined && base_cost !== null) {
      const poolPricing = getPool();
      const newBaseCost = Number(base_cost) || 0;

      const wiRes = await poolPricing.query(
        `SELECT id FROM warehouse_item WHERE item_id = $1 AND warehouse_id = $2 LIMIT 1`,
        [id, primaryWarehouseId]
      );

      if (wiRes.rowCount === 0) {
        await poolPricing.query(
          `INSERT INTO warehouse_item (warehouse_id, item_id, base_cost, created_at, updated_at)
           VALUES ($1, $2, $3, NOW(), NOW())`,
          [primaryWarehouseId, id, newBaseCost]
        );
      } else {
        await poolPricing.query(
          `UPDATE warehouse_item SET base_cost = $1, updated_at = NOW() WHERE id = $2`,
          [newBaseCost, wiRes.rows[0].id]
        );
      }
    }

    // Jika transfer_price (harga jual) dikirim, simpan ke warehouse_item.transfer_price
    if (transfer_price !== undefined && transfer_price !== null) {
      const poolPricing = getPool();
      const newTransferPrice = Number(transfer_price) || 0;

      const wiRes = await poolPricing.query(
        `SELECT id FROM warehouse_item WHERE item_id = $1 AND warehouse_id = $2 LIMIT 1`,
        [id, primaryWarehouseId]
      );

      if (wiRes.rowCount === 0) {
        await poolPricing.query(
          `INSERT INTO warehouse_item (warehouse_id, item_id, transfer_price, created_at, updated_at)
           VALUES ($1, $2, $3, NOW(), NOW())`,
          [primaryWarehouseId, id, newTransferPrice]
        );
      } else {
        await poolPricing.query(
          `UPDATE warehouse_item SET transfer_price = $1, updated_at = NOW() WHERE id = $2`,
          [newTransferPrice, wiRes.rows[0].id]
        );
      }
    }

    // Jika qty dikirim, sinkronkan sebagai stok absolut di tabel warehouse_stock untuk item ini di gudang user
    if (qty !== undefined && qty !== null) {
      const newQty = Number(qty) || 0;

      const stockRes = await pool.query(
        `SELECT id FROM warehouse_stock WHERE item_id = $1 AND warehouse_id = $2 LIMIT 1`,
        [id, primaryWarehouseId]
      );

      if (stockRes.rowCount === 0) {
        await pool.query(
          `INSERT INTO warehouse_stock (warehouse_id, item_id, qty, created_at, updated_at)
           VALUES ($1, $2, $3, NOW(), NOW())`,
          [primaryWarehouseId, id, newQty]
        );
      } else {
        await pool.query(
          `UPDATE warehouse_stock SET qty = $1, updated_at = NOW() WHERE id = $2`,
          [newQty, stockRes.rows[0].id]
        );
      }
    }

    return NextResponse.json({ success: true, data: updatedItem });
  } catch (error: any) {
    console.error("Error updating warehouse item:", error);
    return NextResponse.json(
      {
        success: false,
        message: "Gagal mengubah data barang gudang",
        error: error.message,
      },
      { status: 500 }
    );
  }
}

export async function DELETE(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const { id }: { id?: number } = body || {};

    if (!id) {
      return NextResponse.json(
        { success: false, message: "ID barang wajib diisi" },
        { status: 400 }
      );
    }

    const pool = getPool();

    try {
      // Mulai transaksi supaya konsisten
      await pool.query("BEGIN");

      // 1) Hapus semua histori audit stok yang mereferensikan item ini
      await pool.query(
        `DELETE FROM stock_audit WHERE item_id = $1`,
        [id]
      );

      // 2) Hapus relasi resep yang menggunakan item ini
      await pool.query(
        `DELETE FROM recipe_item WHERE item_id = $1`,
        [id]
      );

      // 3) Hapus detail barang masuk (goods_receipt_item)
      await pool.query(
        `DELETE FROM goods_receipt_item WHERE item_id = $1`,
        [id]
      );

      // 4) Hapus stok batch untuk item ini
      await pool.query(
        `DELETE FROM stock_batch WHERE item_id = $1`,
        [id]
      );

      // 5) Hapus stok agregat gudang untuk item ini
      await pool.query(
        `DELETE FROM warehouse_stock WHERE item_id = $1`,
        [id]
      );

      // 6) Hapus data item wajib SO
      await pool.query(
        `DELETE FROM item_required_so WHERE item_id = $1`,
        [id]
      );

      // 7) Hapus detail item stock opname
      await pool.query(
        `DELETE FROM stock_opname_item WHERE item_id = $1`,
        [id]
      );

      // 8) Hapus ringkasan stok bulanan
      await pool.query(
        `DELETE FROM stock_monthly_summary WHERE item_id = $1`,
        [id]
      );

      // 9) Hapus ringkasan stok harian/umum
      await pool.query(
        `DELETE FROM stock_summary WHERE item_id = $1`,
        [id]
      );

      // 10) Hapus detail penjualan warehouse yang refer ke warehouse_item untuk item ini
      await pool.query(
        `DELETE FROM warehouse_sale_item WHERE warehouse_item_id IN (
           SELECT id FROM warehouse_item WHERE item_id = $1
         )`,
        [id]
      );

      // 11) Hapus record warehouse_item untuk item ini
      await pool.query(
        `DELETE FROM warehouse_item WHERE item_id = $1`,
        [id]
      );

      // 12) Hapus detail penjualan warehouse yang refer langsung ke item (fallback)
      await pool.query(
        `DELETE FROM warehouse_sale_item WHERE item_id = $1`,
        [id]
      );

      // 13) Hapus detail pengeluaran barang
      await pool.query(
        `DELETE FROM goods_issue_item WHERE item_id = $1`,
        [id]
      );

      // 14) Hapus detail permintaan transfer
      await pool.query(
        `DELETE FROM transfer_request_item WHERE item_id = $1`,
        [id]
      );

      // 15) Terakhir, hapus item itu sendiri
      const result = await pool.query(
        `DELETE FROM item WHERE id = $1`,
        [id]
      );

      if (result.rowCount === 0) {
        await pool.query("ROLLBACK");
        return NextResponse.json(
          { success: false, message: "Barang tidak ditemukan" },
          { status: 404 }
        );
      }

      await pool.query("COMMIT");
      return NextResponse.json({ success: true });
    } catch (innerErr: any) {
      console.error("Error in DELETE transaction:", innerErr);
      try {
        await pool.query("ROLLBACK");
      } catch {}

      // Jika gagal karena foreign key (item sudah dipakai di transaksi), balas dengan pesan yang jelas
      if (innerErr && innerErr.code === "23503") {
        return NextResponse.json(
          {
            success: false,
            message:
              "Barang sudah pernah dipakai di transaksi (misalnya pengeluaran/penjualan), jadi tidak bisa dihapus.",
            error: "FOREIGN_KEY_CONSTRAINT",
          },
          { status: 400 }
        );
      }

      return NextResponse.json(
        {
          success: false,
          message: "Gagal menghapus data barang gudang",
          error: innerErr?.message || String(innerErr),
          detail: (innerErr as any)?.detail || null,
        },
        { status: 500 }
      );
    }
  } catch (error: any) {
    console.error("Error deleting warehouse item (outer):", error);
    return NextResponse.json(
      {
        success: false,
        message: "Gagal menghapus data barang gudang",
        error: error?.message || String(error),
      },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    // Baca user dan tentukan warehouse utama berdasarkan warehouse_admin
    // @ts-ignore
    const nextReq = req as any;
    const { user, error } = await readAuthFromRequestPerUserAsync(nextReq);
    if (error || !user) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }

    const body = await req.json();
    const {
      sku,
      name,
      description,
      safety_stock,
      qty,
      image,
      base_cost,
      transfer_price,
      item_category_id,
      unit_id,
    }: {
      sku?: string;
      name?: string;
      description?: string;
      safety_stock?: string | number;
      qty?: string | number;
      image?: string;
      base_cost?: string | number;
      transfer_price?: string | number;
      item_category_id?: string | null;
      unit_id?: string | null;
    } = body || {};

    if (!name || typeof name !== "string") {
      return NextResponse.json(
        {
          success: false,
          message: "Nama barang wajib diisi",
        },
        { status: 400 }
      );
    }

    const pool = getPool();

    const primaryWarehouseId = await getPrimaryWarehouseIdForUser(user.id);
    if (!primaryWarehouseId) {
      return NextResponse.json(
        {
          success: false,
          message:
            "User belum dikonfigurasi di warehouse_admin, sehingga tidak ada gudang yang bisa diakses.",
        },
        { status: 400 }
      );
    }

    // Simpan sku apa adanya di database. Jika kosong, buat kode otomatis dengan prefix WH- agar tetap unik.
    const rawSku = (sku || "").toString().trim();
    const finalSku = rawSku || `WH-${Date.now()}`;

    const finalImage = await moveImageToItemUploadsFolder(image || null);

    const result = await pool.query(
      `
      INSERT INTO item (name, sku, description, image, safety_stock, item_category_id, unit_id)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING id, name, sku, description, image, safety_stock, item_category_id, unit_id, created_at, updated_at
    `,
      [
        name,
        finalSku,
        description || null,
        finalImage,
        safety_stock !== undefined && safety_stock !== null
          ? Number(safety_stock) || 0
          : 0,
        item_category_id || null,
        unit_id || null,
      ]
    );

    const createdItem = result.rows[0];

    // Jika ada base_cost atau transfer_price, simpan ke warehouse_item
    if (base_cost !== undefined || transfer_price !== undefined) {
      const newBaseCost =
        base_cost !== undefined && base_cost !== null ? Number(base_cost) || 0 : null;
      const newTransferPrice =
        transfer_price !== undefined && transfer_price !== null
          ? Number(transfer_price) || 0
          : null;

      await pool.query(
        `INSERT INTO warehouse_item (warehouse_id, item_id, base_cost, transfer_price, created_at, updated_at)
         VALUES ($1, $2, $3, $4, NOW(), NOW())`,
        [primaryWarehouseId, createdItem.id, newBaseCost, newTransferPrice]
      );
    }

    // Jika ada qty awal (boleh 0), set sebagai stok awal di tabel warehouse_stock untuk gudang user ini
    const initialQty = qty !== undefined && qty !== null ? Number(qty) || 0 : 0;

    // Pastikan selalu ada baris di tabel warehouse_stock untuk item ini di gudang ini, meskipun qty = 0
    {
      const stockRes = await pool.query(
        `SELECT id, qty FROM warehouse_stock WHERE item_id = $1 AND warehouse_id = $2 LIMIT 1`,
        [createdItem.id, primaryWarehouseId]
      );

      if (stockRes.rowCount === 0) {
        await pool.query(
          `INSERT INTO warehouse_stock (warehouse_id, item_id, qty, created_at, updated_at)
           VALUES ($1, $2, $3, NOW(), NOW())`,
          [primaryWarehouseId, createdItem.id, initialQty]
        );
      } else {
        // Untuk create item baru, kasus normalnya tidak ada row sebelumnya.
        // Jika ada, anggap initialQty adalah nilai absolut terbaru untuk stok agregat.
        await pool.query(
          `UPDATE warehouse_stock SET qty = $1, updated_at = NOW() WHERE id = $2`,
          [initialQty, stockRes.rows[0].id]
        );
      }
    }

    return NextResponse.json({
      success: true,
      data: createdItem,
    });
  } catch (error: any) {
    console.error("Error creating warehouse item:", error);
    return NextResponse.json(
      {
        success: false,
        message: "Gagal menyimpan data barang gudang",
        error: error.message,
      },
      { status: 500 }
    );
  }
}

