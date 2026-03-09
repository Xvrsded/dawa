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

async function itemHasSubcategoryColumn(pool: ReturnType<typeof getPool>) {
  try {
    const res = await pool.query(
      `
      SELECT 1
      FROM information_schema.columns
      WHERE table_name = 'item'
        AND column_name = 'item_subcategory_id'
      LIMIT 1
    `
    );
    return (res?.rowCount ?? 0) > 0;
  } catch {
    return false;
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

    const hasSubcategory = await itemHasSubcategoryColumn(pool);

    const searchParams = req.nextUrl.searchParams;
    const requestedWarehouseId = searchParams.get("warehouse_id");

    // Jika warehouse_id tidak dikirim, fallback ke warehouse utama user
    const effectiveWarehouseId =
      requestedWarehouseId || (await getPrimaryWarehouseIdForUser(user.id));

    if (!effectiveWarehouseId) {
      return NextResponse.json(
        {
          success: false,
          message:
            "User belum dikonfigurasi di warehouse_admin, sehingga tidak ada gudang yang bisa diakses.",
        },
        { status: 400 }
      );
    }

    const sql = hasSubcategory
      ? `
      SELECT
        i.id AS item_id,
        i.name AS item_name,
        i.sku,
        i.description,
        i.image,
        i.item_subcategory_id,
        COALESCE(iws.safety_stock, 0) AS safety_stock_warehouse,
        COALESCE(iws.safety_stock, 0) AS safety_stock,
        u.id AS unit_id,
        u.name AS unit_name,
        ic.id AS category_id,
        ic.name AS category_name,
        isc.name AS subcategory_name,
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
      LEFT JOIN item_subcategory isc ON i.item_subcategory_id = isc.id
      LEFT JOIN unit u ON i.unit_id = u.id
      LEFT JOIN item_warehouse_safety_stock iws
        ON iws.item_id = i.id AND iws.warehouse_id = $1
      LEFT JOIN LATERAL (
        SELECT SUM(ws.qty) AS qty
        FROM warehouse_stock ws
        WHERE ws.item_id = i.id
          AND ws.warehouse_id = $1
      ) stock_sum ON TRUE
      WHERE COALESCE(i.archived, FALSE) = FALSE
      ORDER BY ic.name NULLS LAST, i.name
    `
      : `
      SELECT
        i.id AS item_id,
        i.name AS item_name,
        i.sku,
        i.description,
        i.image,
        NULL::uuid AS item_subcategory_id,
        COALESCE(iws.safety_stock, 0) AS safety_stock_warehouse,
        COALESCE(iws.safety_stock, 0) AS safety_stock,
        u.id AS unit_id,
        u.name AS unit_name,
        ic.id AS category_id,
        ic.name AS category_name,
        NULL::text AS subcategory_name,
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
      LEFT JOIN item_warehouse_safety_stock iws
        ON iws.item_id = i.id AND iws.warehouse_id = $1
      LEFT JOIN LATERAL (
        SELECT SUM(ws.qty) AS qty
        FROM warehouse_stock ws
        WHERE ws.item_id = i.id
          AND ws.warehouse_id = $1
      ) stock_sum ON TRUE
      WHERE COALESCE(i.archived, FALSE) = FALSE
      ORDER BY ic.name NULLS LAST, i.name
    `;

    const result = await pool.query(sql, [effectiveWarehouseId]);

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
      safety_stock_warehouse,
      qty,
      base_cost,
      transfer_price,
      item_category_id,
      item_subcategory_id,
      unit_id,
      warehouse_id,
    }: {
      id?: string | number;
      sku?: string;
      name?: string;
      description?: string;
      safety_stock_warehouse?: string | number;
      qty?: string | number;
      base_cost?: string | number;
      transfer_price?: string | number;
      item_category_id?: string | null;
      item_subcategory_id?: string | null;
      unit_id?: string | null;
      warehouse_id?: string | null;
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
    const hasSubcategory = await itemHasSubcategoryColumn(pool);
    const finalName = name.trim();

    const isUuid = (value: string) =>
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
        value
      );

    // Normalisasi ID: beberapa client lama bisa mengirim warehouse_item_id sebagai "id".
    // Endpoint ini butuh item.id. Jika id tidak ditemukan di tabel item, coba map dari warehouse_item.
    const rawId = String(id).trim();
    if (!rawId || !isUuid(rawId)) {
      return NextResponse.json(
        { success: false, message: "ID barang tidak valid" },
        { status: 400 }
      );
    }

    let effectiveItemId = rawId;
    const itemExistsRes = await pool.query(
      `SELECT 1 FROM item WHERE id = $1 LIMIT 1`,
      [effectiveItemId]
    );
    if ((itemExistsRes?.rowCount ?? 0) === 0) {
      const mapRes = await pool.query(
        `SELECT item_id
           FROM warehouse_item
          WHERE id = $1
          LIMIT 1`,
        [effectiveItemId]
      );
      const mapped = mapRes.rows?.[0]?.item_id;
      if (mapped !== undefined && mapped !== null) {
        const mappedId = String(mapped).trim();
        if (mappedId && isUuid(mappedId)) {
          effectiveItemId = mappedId;
        }
      }
    }

    const effectiveWarehouseId =
      (warehouse_id && String(warehouse_id)) ||
      (await getPrimaryWarehouseIdForUser(user.id));

    if (!effectiveWarehouseId) {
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

    const updateSql = hasSubcategory
      ? `
      UPDATE item
      SET
        name = $1,
        sku = COALESCE($2, sku),
        description = COALESCE($3, description),
        image = COALESCE($4, image),
        item_category_id = COALESCE($5, item_category_id),
        item_subcategory_id = COALESCE($6, item_subcategory_id),
        unit_id = COALESCE($7, unit_id),
        updated_at = NOW()
      WHERE id = $8
      RETURNING id, name, sku, description, image, item_category_id, item_subcategory_id, unit_id, created_at, updated_at
    `
      : `
      UPDATE item
      SET
        name = $1,
        sku = COALESCE($2, sku),
        description = COALESCE($3, description),
        image = COALESCE($4, image),
        item_category_id = COALESCE($5, item_category_id),
        unit_id = COALESCE($6, unit_id),
        updated_at = NOW()
      WHERE id = $7
      RETURNING id, name, sku, description, image, item_category_id, unit_id, created_at, updated_at
    `;

    const updateParams = hasSubcategory
      ? [
          finalName,
          finalSku,
          description ?? null,
          finalImage,
          item_category_id || null,
          item_subcategory_id || null,
          unit_id || null,
          effectiveItemId,
        ]
      : [
          finalName,
          finalSku,
          description ?? null,
          finalImage,
          item_category_id || null,
          unit_id || null,
          effectiveItemId,
        ];

    const result = await pool.query(updateSql, updateParams);

    if (result.rowCount === 0) {
      return NextResponse.json(
        { success: false, message: "Barang tidak ditemukan" },
        { status: 404 }
      );
    }

    const updatedItem = result.rows[0];

    let warehouseBaseCost: number | null = null;

    // Sinkronkan safety stock gudang per warehouse ke tabel item_warehouse_safety_stock
    if (safety_stock_warehouse !== undefined && safety_stock_warehouse !== null) {
      const newSafetyStock = Number(safety_stock_warehouse) || 0;
      await pool.query(
        `
        INSERT INTO item_warehouse_safety_stock (item_id, warehouse_id, safety_stock, created_at, updated_at)
        VALUES ($1, $2, $3, NOW(), NOW())
        ON CONFLICT (item_id, warehouse_id)
        DO UPDATE SET safety_stock = EXCLUDED.safety_stock, updated_at = NOW()
      `,
        [effectiveItemId, effectiveWarehouseId, newSafetyStock]
      );
    }

    // Jika base_cost dikirim, sinkronkan ke tabel warehouse_item (harga dasar per gudang untuk user ini)
    if (base_cost !== undefined && base_cost !== null) {
      const poolPricing = getPool();
      const newBaseCost = Number(base_cost) || 0;

      const wiRes = await poolPricing.query(
        `SELECT id FROM warehouse_item WHERE item_id = $1 AND warehouse_id = $2 LIMIT 1`,
        [effectiveItemId, effectiveWarehouseId]
      );

      if (wiRes.rowCount === 0) {
        await poolPricing.query(
          `INSERT INTO warehouse_item (warehouse_id, item_id, base_cost, created_at, updated_at)
           VALUES ($1, $2, $3, NOW(), NOW())`,
          [effectiveWarehouseId, effectiveItemId, newBaseCost]
        );
      } else {
        await poolPricing.query(
          `UPDATE warehouse_item SET base_cost = $1, updated_at = NOW() WHERE id = $2`,
          [newBaseCost, wiRes.rows[0].id]
        );
      }

      const baseCostRes = await poolPricing.query(
        `SELECT base_cost FROM warehouse_item WHERE item_id = $1 AND warehouse_id = $2 LIMIT 1`,
        [effectiveItemId, effectiveWarehouseId]
      );
      if ((baseCostRes?.rowCount ?? 0) > 0) {
        const raw = baseCostRes.rows?.[0]?.base_cost;
        warehouseBaseCost = raw !== undefined && raw !== null && !isNaN(Number(raw)) ? Number(raw) : null;
      }
    }

    // Jika transfer_price (harga jual) dikirim, simpan ke warehouse_item.transfer_price
    if (transfer_price !== undefined && transfer_price !== null) {
      const poolPricing = getPool();
      const newTransferPrice = Number(transfer_price) || 0;

      const wiRes = await poolPricing.query(
        `SELECT id FROM warehouse_item WHERE item_id = $1 AND warehouse_id = $2 LIMIT 1`,
        [effectiveItemId, effectiveWarehouseId]
      );

      if (wiRes.rowCount === 0) {
        await poolPricing.query(
          `INSERT INTO warehouse_item (warehouse_id, item_id, transfer_price, created_at, updated_at)
           VALUES ($1, $2, $3, NOW(), NOW())`,
          [effectiveWarehouseId, effectiveItemId, newTransferPrice]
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
        [effectiveItemId, effectiveWarehouseId]
      );

      if (stockRes.rowCount === 0) {
        await pool.query(
          `INSERT INTO warehouse_stock (warehouse_id, item_id, qty, created_at, updated_at)
           VALUES ($1, $2, $3, NOW(), NOW())`,
          [effectiveWarehouseId, effectiveItemId, newQty]
        );
      } else {
        await pool.query(
          `UPDATE warehouse_stock SET qty = $1, updated_at = NOW() WHERE id = $2`,
          [newQty, stockRes.rows[0].id]
        );
      }
    }

    return NextResponse.json({ success: true, data: updatedItem, warehouse_base_cost: warehouseBaseCost });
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
      // Soft delete: tandai item sebagai diarsipkan, tanpa menghapus data transaksi
      const result = await pool.query(
        `UPDATE item
            SET archived = TRUE,
                updated_at = NOW()
          WHERE id = $1
            AND COALESCE(archived, FALSE) = FALSE`,
        [id]
      );

      if (result.rowCount === 0) {
        return NextResponse.json(
          {
            success: false,
            message: "Barang tidak ditemukan atau sudah diarsipkan",
          },
          { status: 404 }
        );
      }

      return NextResponse.json({ success: true });
    } catch (innerErr: any) {
      console.error("Error soft-deleting warehouse item:", innerErr);

      // Jika gagal karena foreign key (jarang terjadi untuk UPDATE), tetap kirim pesan jelas
      if (innerErr && innerErr.code === "23503") {
        return NextResponse.json(
          {
            success: false,
            message:
              "Barang sudah dipakai di transaksi dan tidak bisa diarsipkan.",
            error: "FOREIGN_KEY_CONSTRAINT",
          },
          { status: 400 }
        );
      }

      return NextResponse.json(
        {
          success: false,
          message: "Gagal mengarsipkan data barang gudang",
          error: innerErr?.message || String(innerErr),
        },
        { status: 500 }
      );
    }
  } catch (error: any) {
    console.error("Error in DELETE (warehouse-item):", error);
    return NextResponse.json(
      {
        success: false,
        message: "Gagal mengarsipkan data barang gudang",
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
      item_subcategory_id,
      unit_id,
      warehouse_id,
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
      item_subcategory_id?: string | null;
      unit_id?: string | null;
      warehouse_id?: string | null;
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
    const hasSubcategory = await itemHasSubcategoryColumn(pool);

    const finalName = name.trim();
    const dupNameCheck = await pool.query(
      `SELECT 1
       FROM item
       WHERE LOWER(TRIM(name)) = LOWER($1)
         AND COALESCE(archived, FALSE) = FALSE
       LIMIT 1`,
      [finalName]
    );
    if ((dupNameCheck?.rowCount ?? 0) > 0) {
      return NextResponse.json(
        {
          success: false,
          message: "Nama barang sudah ada (duplikat). Gunakan nama yang berbeda atau periksa daftar barang Anda agar tidak terjadi kesalahan pemotongan stok.",
        },
        { status: 400 }
      );
    }

    const effectiveWarehouseId =
      (warehouse_id && String(warehouse_id)) ||
      (await getPrimaryWarehouseIdForUser(user.id));

    if (!effectiveWarehouseId) {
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

    // Cegah SKU duplikat di level aplikasi (tanpa constraint unik di database).
    // Dibuat case-insensitive dan di-trim agar "B-001" dan "b-001" dianggap sama.
    if (finalSku) {
      const dupCheck = await pool.query(
        `SELECT 1
         FROM item
         WHERE LOWER(TRIM(sku)) = LOWER(TRIM($1))
           AND COALESCE(archived, FALSE) = FALSE
         LIMIT 1`,
        [finalSku]
      );
      const dupCount = dupCheck?.rowCount ?? 0;
      if (dupCount > 0) {
        return NextResponse.json(
          {
            success: false,
            message: "SKU sudah digunakan oleh barang lain",
          },
          { status: 400 }
        );
      }
    }

    const finalImage = await moveImageToItemUploadsFolder(image || null);

    const insertSql = hasSubcategory
      ? `
      INSERT INTO item (name, sku, description, image, item_category_id, item_subcategory_id, unit_id)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING id, name, sku, description, image, item_category_id, item_subcategory_id, unit_id, created_at, updated_at
    `
      : `
      INSERT INTO item (name, sku, description, image, item_category_id, unit_id)
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING id, name, sku, description, image, item_category_id, unit_id, created_at, updated_at
    `;

    const insertParams = hasSubcategory
      ? [
          finalName,
          finalSku,
          description || null,
          finalImage,
          item_category_id || null,
          item_subcategory_id || null,
          unit_id || null,
        ]
      : [
          finalName,
          finalSku,
          description || null,
          finalImage,
          item_category_id || null,
          unit_id || null,
        ];

    const result = await pool.query(insertSql, insertParams);

    const createdItem = result.rows[0];

    // Jika ada safety stock gudang, simpan ke item_warehouse_safety_stock
    if (safety_stock !== undefined && safety_stock !== null) {
      const newSafetyStock = Number(safety_stock) || 0;
      await pool.query(
        `
        INSERT INTO item_warehouse_safety_stock (item_id, warehouse_id, safety_stock, created_at, updated_at)
        VALUES ($1, $2, $3, NOW(), NOW())
        ON CONFLICT (item_id, warehouse_id)
        DO UPDATE SET safety_stock = EXCLUDED.safety_stock, updated_at = NOW()
      `,
        [createdItem.id, effectiveWarehouseId, newSafetyStock]
      );
    }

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
        [effectiveWarehouseId, createdItem.id, newBaseCost, newTransferPrice]
      );
    }

    // Jika ada qty awal (boleh 0), set sebagai stok awal di tabel warehouse_stock untuk gudang user ini
    const initialQty = qty !== undefined && qty !== null ? Number(qty) || 0 : 0;

    // Pastikan selalu ada baris di tabel warehouse_stock untuk item ini di gudang ini, meskipun qty = 0
    {
      const stockRes = await pool.query(
        `SELECT id, qty FROM warehouse_stock WHERE item_id = $1 AND warehouse_id = $2 LIMIT 1`,
        [createdItem.id, effectiveWarehouseId]
      );

      if (stockRes.rowCount === 0) {
        await pool.query(
          `INSERT INTO warehouse_stock (warehouse_id, item_id, qty, created_at, updated_at)
           VALUES ($1, $2, $3, NOW(), NOW())`,
          [effectiveWarehouseId, createdItem.id, initialQty]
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

