import { NextRequest, NextResponse } from "next/server";
import { getPool } from "@/lib/database";
import { readAuthFromRequestPerUserAsync } from "@/lib/auth";

// API untuk purchase_order_item
// GET: ?purchase_order_id=... -> daftar item dalam satu PO
// POST: { purchase_order_id, items: [{ item_id, qty_ordered, unit_cost }] }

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
    const poId = searchParams.get("purchase_order_id");

    if (!poId) {
      return NextResponse.json(
        { success: false, message: "purchase_order_id wajib diisi" },
        { status: 400 }
      );
    }

    const pool = getPool();

    const result = await pool.query(
      `SELECT
         poi.id,
         poi.purchase_order_id,
         poi.item_id,
         i.name AS item_name,
         poi.qty_ordered,
         poi.qty_received,
         poi.unit_cost
       FROM purchase_order_item poi
       JOIN item i ON i.id = poi.item_id
       WHERE poi.purchase_order_id = $1
         AND COALESCE(poi.archived, FALSE) = FALSE
       ORDER BY i.name ASC`,
      [poId]
    );

    return NextResponse.json({ success: true, data: result.rows });
  } catch (err: any) {
    console.error("Error fetching purchase order items:", err);
    return NextResponse.json(
      {
        success: false,
        message: "Gagal mengambil data purchase order item",
        error: err?.message || String(err),
      },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const { user, error } = await readAuthFromRequestPerUserAsync(req as any);
    if (error || !user) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }

    const body = await req.json();
    const { purchase_order_id, items } = body ?? {};

    if (!purchase_order_id) {
      return NextResponse.json(
        { success: false, message: "purchase_order_id wajib diisi" },
        { status: 400 }
      );
    }

    if (!Array.isArray(items) || items.length === 0) {
      return NextResponse.json(
        { success: false, message: "items tidak boleh kosong" },
        { status: 400 }
      );
    }

    const pool = getPool();
    const client = await pool.connect();
    try {
      await client.query("BEGIN");

      const upserted: any[] = [];

      for (const it of items) {
        const { item_id, qty_ordered, unit_cost } = it ?? {};
        if (!item_id) continue;

        const qtyNum = Number(qty_ordered);
        if (!qty_ordered || isNaN(qtyNum) || qtyNum <= 0) {
          continue;
        }

        const unitCostNum =
          unit_cost != null && !isNaN(Number(unit_cost)) ? Number(unit_cost) : 0;

        const updateRes = await client.query(
          `UPDATE purchase_order_item
              SET qty_ordered = $3,
                  unit_cost = $4,
                  updated_at = NOW()
            WHERE purchase_order_id = $1
              AND item_id = $2
              AND COALESCE(archived, FALSE) = FALSE
            RETURNING id, purchase_order_id, item_id, qty_ordered, qty_received, unit_cost`,
          [purchase_order_id, item_id, qtyNum, unitCostNum]
        );

        if (updateRes.rows.length > 0) {
          upserted.push(updateRes.rows[0]);
          continue;
        }

        const insertRes = await client.query(
          `INSERT INTO purchase_order_item (
             purchase_order_id,
             item_id,
             qty_ordered,
             qty_received,
             unit_cost,
             created_at,
             updated_at
           ) VALUES ($1,$2,$3,0,$4,NOW(),NOW())
           RETURNING id, purchase_order_id, item_id, qty_ordered, qty_received, unit_cost`,
          [purchase_order_id, item_id, qtyNum, unitCostNum]
        );
        upserted.push(insertRes.rows[0]);
      }

      await client.query("COMMIT");
      return NextResponse.json({ success: true, data: upserted });
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }
  } catch (err: any) {
    console.error("Error updating purchase order items:", err);
    return NextResponse.json(
      {
        success: false,
        message: "Gagal mengubah purchase order item",
        error: err?.message || String(err),
      },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const { user, error } = await readAuthFromRequestPerUserAsync(req as any);
    if (error || !user) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }

    const body = await req.json();
    const { purchase_order_id, items } = body ?? {};

    if (!purchase_order_id) {
      return NextResponse.json(
        { success: false, message: "purchase_order_id wajib diisi" },
        { status: 400 }
      );
    }

    if (!Array.isArray(items) || items.length === 0) {
      return NextResponse.json(
        { success: false, message: "items tidak boleh kosong" },
        { status: 400 }
      );
    }

    const pool = getPool();

    const client = await pool.connect();
    try {
      await client.query("BEGIN");

      const insertedItems: any[] = [];

      for (const it of items) {
        const { item_id, qty_ordered, unit_cost } = it ?? {};
        if (!item_id || !qty_ordered || Number(qty_ordered) <= 0) {
          continue;
        }

        const res = await client.query(
          `INSERT INTO purchase_order_item (
             purchase_order_id,
             item_id,
             qty_ordered,
             qty_received,
             unit_cost,
             created_at,
             updated_at
           ) VALUES ($1,$2,$3,0,$4,NOW(),NOW())
           RETURNING id, purchase_order_id, item_id, qty_ordered, qty_received, unit_cost`,
          [
            purchase_order_id,
            item_id,
            Number(qty_ordered),
            unit_cost != null ? Number(unit_cost) : 0,
          ]
        );

        insertedItems.push(res.rows[0]);
      }

      await client.query("COMMIT");

      return NextResponse.json({ success: true, data: insertedItems }, { status: 201 });
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }
  } catch (err: any) {
    console.error("Error creating purchase order items:", err);
    return NextResponse.json(
      {
        success: false,
        message: "Gagal membuat purchase order item",
        error: err?.message || String(err),
      },
      { status: 500 }
    );
  }
}
