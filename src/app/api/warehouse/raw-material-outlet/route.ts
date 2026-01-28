import { NextRequest, NextResponse } from "next/server";
import { getPool } from "@/lib/database";
import { readAuthFromRequestPerUserAsync } from "@/lib/auth";

export async function GET(req: NextRequest) {
  try {
    const { user, error } = await readAuthFromRequestPerUserAsync(req);
    if (error || !user) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }

    const url = new URL(req.url);
    const outletId = url.searchParams.get("outlet_id");
    if (!outletId) {
      return NextResponse.json(
        { success: false, message: "Parameter outlet_id wajib diisi" },
        { status: 400 }
      );
    }

    const pool = getPool();

    const whRes = await pool.query(
      `SELECT w.id
         FROM warehouse_admin wa
         JOIN warehouse w ON w.id = wa.warehouse_id
        WHERE wa.user_id = $1
          AND COALESCE(wa.archived, FALSE) = FALSE
        ORDER BY w.created_at ASC
        LIMIT 1`,
      [user.id]
    );

    const warehouseId: string | undefined = whRes.rows[0]?.id;
    if (!warehouseId) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Warehouse tidak ditemukan untuk user ini. Pastikan user terdaftar sebagai warehouse_admin.",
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
        COALESCE(ios.safety_stock, 0) AS safety_stock,
        COALESCE(ios.safety_stock, 0) AS safety_stock_outlet,
        u.id AS unit_id,
        u.name AS unit_name,
        ic.id AS category_id,
        ic.name AS category_name,
        i.created_at,
        i.updated_at
      FROM item i
      JOIN warehouse_item wi
        ON wi.item_id = i.id AND wi.warehouse_id = $1
      LEFT JOIN item_category ic ON i.item_category_id = ic.id
      LEFT JOIN unit u ON i.unit_id = u.id
      LEFT JOIN item_outlet_safety_stock ios
        ON ios.item_id = i.id AND ios.outlet_id = $2
      WHERE COALESCE(i.archived, FALSE) = FALSE
        AND (
          ic.name ILIKE 'bahan baku'
          OR ic.name ILIKE 'peralatan'
        )
      ORDER BY ic.name NULLS LAST, i.name
    `,
      [warehouseId, outletId]
    );

    return NextResponse.json({
      success: true,
      data: result.rows,
    });
  } catch (err: any) {
    console.error("[raw-material-outlet] GET error:", err);
    return NextResponse.json(
      {
        success: false,
        message: "Gagal mengambil data bahan baku outlet",
        error: err?.message || String(err),
      },
      { status: 500 }
    );
  }
}

export async function PUT(req: NextRequest) {
  try {
    const { user, error } = await readAuthFromRequestPerUserAsync(req);
    if (error || !user) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const {
      item_id,
      outlet_id,
      safety_stock,
      safety_stock_outlet,
    }: {
      item_id?: string;
      outlet_id?: string;
      safety_stock?: number | string;
      safety_stock_outlet?: number | string;
    } = body || {};

    const finalItemId = item_id || (body as any)?.id;
    const finalOutletId = outlet_id;

    if (!finalItemId) {
      return NextResponse.json(
        { success: false, message: "ID item wajib diisi" },
        { status: 400 }
      );
    }

    if (!finalOutletId) {
      return NextResponse.json(
        { success: false, message: "Outlet wajib diisi" },
        { status: 400 }
      );
    }

    const pool = getPool();

    const rawLimit =
      safety_stock !== undefined && safety_stock !== null
        ? safety_stock
        : safety_stock_outlet;

    const newLimit =
      rawLimit !== undefined && rawLimit !== null ? Number(rawLimit) || 0 : 0;

    const result = await pool.query(
      `
      INSERT INTO item_outlet_safety_stock (item_id, outlet_id, safety_stock, created_at, updated_at)
      VALUES ($1, $2, $3, NOW(), NOW())
      ON CONFLICT (item_id, outlet_id)
      DO UPDATE SET safety_stock = EXCLUDED.safety_stock, updated_at = NOW()
      RETURNING id, item_id, outlet_id, safety_stock, created_at, updated_at
    `,
      [finalItemId, finalOutletId, newLimit]
    );

    return NextResponse.json({ success: true, data: result.rows[0] });
  } catch (err: any) {
    console.error("[raw-material-outlet] PUT error:", err);
    return NextResponse.json(
      {
        success: false,
        message: "Gagal mengubah limit stok bahan baku outlet",
        error: err?.message || String(err),
      },
      { status: 500 }
    );
  }
}

