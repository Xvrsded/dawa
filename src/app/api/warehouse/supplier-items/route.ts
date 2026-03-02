import { NextRequest, NextResponse } from "next/server";
import { getPool } from "@/lib/database";
import { readAuthFromRequestPerUserAsync } from "@/lib/auth";

// GET /api/warehouse/supplier-items?supplier_id=...
// Mengambil daftar item per supplier beserta unit_cost
export async function GET(req: NextRequest) {
  try {
    const { user, error } = await readAuthFromRequestPerUserAsync(req as any);
    if (error || !user) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(req.url);
    const supplierId = searchParams.get("supplier_id");
    const itemId = searchParams.get("item_id");
    const includeArchivedParam = searchParams.get("include_archived");
    const includeArchived =
      includeArchivedParam === "1" ||
      includeArchivedParam === "true" ||
      includeArchivedParam === "yes";

    const pool = getPool();

    // Mode 1: by supplier_id (existing behavior)
    if (supplierId) {
      const sql = `SELECT
           si.id,
           si.supplier_id,
           si.item_id,
           i.name AS item_name,
           ic.name AS category_name,
           u.name AS unit,
           si.unit_cost,
           si.archived,
           si.created_at
         FROM supplier_item si
         JOIN item i ON i.id = si.item_id
         LEFT JOIN unit u ON u.id = i.unit_id
         LEFT JOIN item_category ic ON ic.id = i.item_category_id AND COALESCE(ic.archived, FALSE) = FALSE
        WHERE si.supplier_id = $1 AND COALESCE(i.archived, FALSE) = FALSE
          ${includeArchived ? "" : "AND COALESCE(si.archived, FALSE) = FALSE"}
        ORDER BY i.name ASC`;

      const result = await pool.query(sql, [supplierId]);

      return NextResponse.json({ success: true, data: result.rows });
    }

    // Mode 2: by item_id -> daftar supplier yang memasok item tersebut
    if (itemId) {
      const result = await pool.query(
        `SELECT
           si.id,
           si.supplier_id,
           s.name AS supplier_name,
           si.item_id,
           si.unit_cost,
           si.created_at
         FROM supplier_item si
         JOIN supplier s ON s.id = si.supplier_id
        WHERE si.item_id = $1
          AND COALESCE(si.archived, FALSE) = FALSE
          AND COALESCE(s.archived, FALSE) = FALSE
        ORDER BY s.name ASC`,
        [itemId]
      );

      return NextResponse.json({ success: true, data: result.rows });
    }

    return NextResponse.json(
      { success: false, message: "supplier_id atau item_id wajib diisi" },
      { status: 400 }
    );
  } catch (err: any) {
    console.error("Error fetching supplier items:", err);
    return NextResponse.json(
      {
        success: false,
        message: "Gagal mengambil data item supplier",
        error: err?.message || String(err),
      },
      { status: 500 }
    );
  }
}

// PATCH /api/warehouse/supplier-items
// Body: { id, archived }
// Mengubah status aktif/nonaktif (archived) dari relasi supplier-item
export async function PATCH(req: NextRequest) {
  try {
    const { user, error } = await readAuthFromRequestPerUserAsync(req as any);
    if (error || !user) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const { id, archived, unit_cost } = body || {};

    if (!id || typeof id !== "string") {
      return NextResponse.json(
        { success: false, message: "ID supplier_item wajib diisi" },
        { status: 400 }
      );
    }

    const archivedProvided = typeof archived === "boolean";
    const unitCostProvided = unit_cost !== undefined;

    if (!archivedProvided && !unitCostProvided) {
      return NextResponse.json(
        {
          success: false,
          message: "Minimal salah satu field harus dikirim: archived atau unit_cost",
        },
        { status: 400 }
      );
    }

    const archivedValue: boolean | null = archivedProvided ? Boolean(archived) : null;
    const unitCostValue: number | null =
      unitCostProvided && unit_cost !== null && unit_cost !== ""
        ? (isNaN(Number(unit_cost)) ? null : Number(unit_cost))
        : null;

    const pool = getPool();
    const result = await pool.query(
      `UPDATE supplier_item
          SET archived = COALESCE($2, archived),
              unit_cost = COALESCE($3, unit_cost),
              updated_at = NOW()
        WHERE id = $1
      RETURNING id, supplier_id, item_id, unit_cost, archived, created_at, updated_at`,
      [id, archivedValue, unitCostValue]
    );

    if (result.rowCount === 0) {
      return NextResponse.json(
        { success: false, message: "Item supplier tidak ditemukan" },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true, data: result.rows[0] });
  } catch (err: any) {
    console.error("Error updating supplier item:", err);
    return NextResponse.json(
      {
        success: false,
        message: "Gagal mengubah data item supplier",
        error: err?.message || String(err),
      },
      { status: 500 }
    );
  }
}

// POST /api/warehouse/supplier-items
// Body: { supplier_id, item_id, unit_cost }
// Membuat atau meng-update mapping supplier-item (upsert by UNIQUE(supplier_id, item_id))
export async function POST(req: NextRequest) {
  try {
    const { user, error } = await readAuthFromRequestPerUserAsync(req as any);
    if (error || !user) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const { supplier_id, item_id } = body || {};

    if (!supplier_id || typeof supplier_id !== "string") {
      return NextResponse.json(
        { success: false, message: "supplier_id wajib diisi" },
        { status: 400 }
      );
    }
    if (!item_id || typeof item_id !== "string") {
      return NextResponse.json(
        { success: false, message: "item_id wajib diisi" },
        { status: 400 }
      );
    }

    const pool = getPool();

    // Ambil harga beli dari master gudang (warehouse_item.base_cost) sebagai unit_cost.
    // Gunakan gudang utama (primary warehouse) berdasarkan warehouse_admin untuk user ini.
    const wiResult = await pool.query(
      `SELECT wi.base_cost
         FROM warehouse_item wi
         JOIN warehouse_admin wa ON wa.warehouse_id = wi.warehouse_id
        WHERE wa.user_id = $1
          AND COALESCE(wa.archived, FALSE) = FALSE
          AND wi.item_id = $2
        ORDER BY wi.created_at ASC
        LIMIT 1`,
      [user.id, item_id]
    );

    const rawBaseCost = wiResult.rows[0]?.base_cost;
    const numericUnitCost =
      rawBaseCost === null || rawBaseCost === undefined || rawBaseCost === ""
        ? null
        : Number(rawBaseCost);

    if (numericUnitCost !== null && (isNaN(numericUnitCost) || numericUnitCost < 0)) {
      return NextResponse.json(
        { success: false, message: "Harga beli tidak boleh negatif" },
        { status: 400 }
      );
    }
    const result = await pool.query(
      `INSERT INTO supplier_item (supplier_id, item_id, unit_cost, created_at, archived)
       VALUES ($1, $2, $3, NOW(), FALSE)
       ON CONFLICT (supplier_id, item_id)
       DO UPDATE SET
         unit_cost = EXCLUDED.unit_cost,
         archived = FALSE
       RETURNING id, supplier_id, item_id, unit_cost, created_at`,
      [supplier_id, item_id, numericUnitCost]
    );

    return NextResponse.json({ success: true, data: result.rows[0] });
  } catch (err: any) {
    console.error("Error saving supplier item:", err);
    return NextResponse.json(
      {
        success: false,
        message: "Gagal menyimpan data item supplier",
        error: err?.message || String(err),
      },
      { status: 500 }
    );
  }
}

// DELETE /api/warehouse/supplier-items
// Body: { id }  -> soft delete (archived = TRUE)
export async function DELETE(req: NextRequest) {
  try {
    const { user, error } = await readAuthFromRequestPerUserAsync(req as any);
    if (error || !user) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const { id } = body || {};

    if (!id || typeof id !== "string") {
      return NextResponse.json(
        { success: false, message: "ID supplier_item wajib diisi" },
        { status: 400 }
      );
    }

    const pool = getPool();
    const result = await pool.query(
      `UPDATE supplier_item
          SET archived = TRUE
        WHERE id = $1
      RETURNING id`,
      [id]
    );

    if (result.rowCount === 0) {
      return NextResponse.json(
        { success: false, message: "Item supplier tidak ditemukan" },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (err: any) {
    console.error("Error deleting supplier item:", err);
    return NextResponse.json(
      {
        success: false,
        message: "Gagal menghapus data item supplier",
        error: err?.message || String(err),
      },
      { status: 500 }
    );
  }
}
