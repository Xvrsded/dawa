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

// GET /api/warehouse/safety-stock
// Mengembalikan daftar item gudang + stok aman (safety_stock) untuk warehouse utama user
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

    const warehouseId = await getPrimaryWarehouseIdForUser(user.id);

    if (!warehouseId) {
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
        COALESCE(iws.safety_stock, 0) AS safety_stock,
        u.name AS unit_name,
        ic.name AS category_name,
        wi.id AS warehouse_item_id,
        wi.warehouse_id,
        wi.base_cost,
        wi.transfer_price,
        COALESCE(wi.transfer_price, wi.base_cost) AS cost_per_qty,
        COALESCE(stock_sum.qty, 0) AS qty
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
    `,
      [warehouseId]
    );

    return NextResponse.json({ success: true, data: result.rows });
  } catch (err: any) {
    console.error("[safety-stock][GET] Error:", err);
    return NextResponse.json(
      {
        success: false,
        message: "Gagal mengambil data safety stock gudang",
        error: err?.message || String(err),
      },
      { status: 500 }
    );
  }
}

// PUT /api/warehouse/safety-stock
// Body: { item_id: string; safety_stock: number }
// Mengupdate stok aman (safety_stock) untuk 1 item di tabel item
export async function PUT(req: NextRequest) {
  try {
    const { user, error } = await readAuthFromRequestPerUserAsync(req);
    if (error || !user) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }

    const warehouseId = await getPrimaryWarehouseIdForUser(user.id);

    if (!warehouseId) {
      return NextResponse.json(
        {
          success: false,
          message:
            "User belum dikonfigurasi di warehouse_admin, sehingga tidak ada gudang yang bisa diakses.",
        },
        { status: 400 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const { item_id, safety_stock } = body || {};

    if (!item_id) {
      return NextResponse.json(
        { success: false, message: "Field 'item_id' wajib diisi" },
        { status: 400 }
      );
    }

    if (
      safety_stock === undefined ||
      safety_stock === null ||
      Number.isNaN(Number(safety_stock))
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Field 'safety_stock' wajib diisi dan harus berupa angka",
        },
        { status: 400 }
      );
    }

    const pool = getPool();
    const newSafetyStock = Number(safety_stock) || 0;

    const result = await pool.query(
      `
      INSERT INTO item_warehouse_safety_stock (item_id, warehouse_id, safety_stock, created_at, updated_at)
      VALUES ($1, $2, $3, NOW(), NOW())
      ON CONFLICT (item_id, warehouse_id)
      DO UPDATE SET safety_stock = EXCLUDED.safety_stock, updated_at = NOW()
      RETURNING id, item_id, warehouse_id, safety_stock, created_at, updated_at
      `,
      [item_id, warehouseId, newSafetyStock]
    );

    if (result.rowCount === 0) {
      return NextResponse.json(
        { success: false, message: "Gagal menyimpan safety stock" },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true, data: result.rows[0] });
  } catch (err: any) {
    console.error("[safety-stock][PUT] Error:", err);
    return NextResponse.json(
      {
        success: false,
        message: "Gagal mengubah safety stock",
        error: err?.message || String(err),
      },
      { status: 500 }
    );
  }
}

