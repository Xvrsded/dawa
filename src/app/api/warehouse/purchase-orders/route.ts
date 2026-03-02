import { NextRequest, NextResponse } from "next/server";
import { getPool } from "@/lib/database";
import { readAuthFromRequestPerUserAsync } from "@/lib/auth";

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
    const warehouseId = searchParams.get("warehouse_id");
    const statusParam = searchParams.get("status");

    const pool = getPool();

    let whereClauses = "WHERE COALESCE(po.archived, FALSE) = FALSE";
    const poQueryParams: any[] = [];

    if (statusParam) {
      const statuses = statusParam.split(",").map((s) => s.trim()).filter(Boolean);
      if (statuses.length > 0) {
        poQueryParams.push(statuses);
        whereClauses += ` AND po.status = ANY($${poQueryParams.length}::text[])`;
      }
    }

    if (warehouseId) {
      poQueryParams.push(warehouseId);
      whereClauses += ` AND po.warehouse_id = $${poQueryParams.length}`;
    }

    const poResult = await pool.query(
      `SELECT
         po.id,
         po.po_number,
         po.warehouse_id,
         po.supplier_id,
         s.name AS supplier_name,
         po.order_date,
         po.created_at,
         po.status,
         po.source_type,
         po.note,
         gr.latest_received_at
       FROM purchase_order po
       LEFT JOIN supplier s ON s.id = po.supplier_id AND COALESCE(s.archived, FALSE) = FALSE
       LEFT JOIN LATERAL (
         SELECT MAX(received_at) AS latest_received_at
         FROM goods_receipt gr
         WHERE gr.purchase_order_id = po.id
           AND COALESCE(gr.archived, FALSE) = FALSE
       ) gr ON TRUE
       ${whereClauses}
       ORDER BY po.order_date DESC, po.created_at DESC`,
      poQueryParams
    );

    const poRows = poResult.rows;
    if (poRows.length === 0) {
      return NextResponse.json({ success: true, data: [] });
    }

    const poIds = poRows.map((row) => row.id);

    const itemsResult = await pool.query(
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
       WHERE poi.purchase_order_id = ANY($1::uuid[])`,
      [poIds]
    );

    const itemRows = itemsResult.rows;

    const grouped = poRows.map((po) => ({
      ...po,
      items: itemRows.filter((it) => it.purchase_order_id === po.id),
    }));

    return NextResponse.json({ success: true, data: grouped });
  } catch (err: any) {
    console.error("Error fetching purchase orders:", err);
    return NextResponse.json(
      {
        success: false,
        message: "Gagal mengambil data purchase order",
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
    const { id, status, note, source_type } = body ?? {};

    if (!id) {
      return NextResponse.json(
        { success: false, message: "id purchase_order wajib diisi" },
        { status: 400 }
      );
    }

    const pool = getPool();

    const fields: string[] = [];
    const values: any[] = [];

    if (status) {
      fields.push(`status = $${fields.length + 1}`);
      values.push(status.toString());
    }

    if (note !== undefined) {
      fields.push(`note = $${fields.length + 1}`);
      values.push(note === null ? null : String(note));
    }

    if (source_type) {
      const normalizedSourceType =
        source_type.toString() === "forecast" ? "forecast" : "manual";
      fields.push(`source_type = $${fields.length + 1}`);
      values.push(normalizedSourceType);
    }

    if (fields.length === 0) {
      return NextResponse.json(
        { success: false, message: "Tidak ada field yang diupdate" },
        { status: 400 }
      );
    }

    // id parameter
    values.push(id);
    const idIndex = values.length;

    const sql = `UPDATE purchase_order
                 SET ${fields.join(", ")}, updated_at = NOW()
                 WHERE id = $${idIndex}
                   AND COALESCE(archived, FALSE) = FALSE
                 RETURNING id, po_number, warehouse_id, supplier_id, order_date, status, source_type, note`;

    const result = await pool.query(sql, values);

    if (result.rows.length === 0) {
      return NextResponse.json(
        { success: false, message: "Purchase order tidak ditemukan" },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true, data: result.rows[0] });
  } catch (err: any) {
    console.error("Error updating purchase order:", err);
    return NextResponse.json(
      {
        success: false,
        message: "Gagal mengubah purchase order",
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
    const {
      warehouse_id,
      supplier_id,
      order_date,
      status,
      source_type,
      note,
    } = body ?? {};

    if (!supplier_id) {
      return NextResponse.json(
        { success: false, message: "supplier_id wajib diisi" },
        { status: 400 }
      );
    }

    const pool = getPool();

    // Tentukan warehouse_id efektif:
    // 1) Jika dikirim eksplisit dari body, pakai itu.
    // 2) Jika tidak, coba ambil dari mapping warehouse_admin untuk user yang login.
    // 3) Jika tetap tidak ada, fallback ke gudang pertama di tabel warehouse.
    let effectiveWarehouseId: string | null = (warehouse_id as string) || null;

    if (!effectiveWarehouseId) {
      try {
        const userId = user.id as string | undefined;
        if (userId) {
          const waRows = await pool.query(
            `SELECT w.id
             FROM warehouse_admin wa
             JOIN warehouse w ON w.id = wa.warehouse_id
             WHERE wa.user_id = $1
             ORDER BY COALESCE(wa.is_primary, FALSE) DESC, wa.created_at ASC
             LIMIT 1`,
            [userId]
          );

          if (Array.isArray(waRows.rows) && waRows.rows.length > 0 && waRows.rows[0]?.id) {
            effectiveWarehouseId = String(waRows.rows[0].id);
          }
        }

        if (!effectiveWarehouseId) {
          const whRes = await pool.query(
            `SELECT id FROM warehouse ORDER BY created_at ASC LIMIT 1`
          );
          if (Array.isArray(whRes.rows) && whRes.rows.length > 0 && whRes.rows[0]?.id) {
            effectiveWarehouseId = String(whRes.rows[0].id);
          }
        }
      } catch (e) {
        console.error("[purchase-orders][POST] Failed to auto-detect warehouse_id:", e);
      }
    }

    if (!effectiveWarehouseId) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Tidak dapat menentukan warehouse_id untuk purchase order. Lengkapi pengaturan gudang admin atau kirim warehouse_id eksplisit.",
        },
        { status: 400 }
      );
    }

    // Format PO number: PO/WHXX/DDMMYY/0001
    // - WHXX: ambil dari warehouse.code jika ada; fallback ke WH01/WH02 berdasarkan urutan created_at
    // - DDMMYY: berdasarkan order_date (bukan created_at)
    // - XXXX: nomor urut 4 digit, reset per warehouse per tanggal
    const effectiveOrderDate = (order_date || new Date().toISOString().slice(0, 10))
      .toString()
      .slice(0, 10);
    const orderDateObj = new Date(effectiveOrderDate);
    const orderDay = String(orderDateObj.getDate()).padStart(2, "0");
    const orderMonth = String(orderDateObj.getMonth() + 1).padStart(2, "0");
    const orderYearShort = String(orderDateObj.getFullYear()).slice(-2);
    const datePart = `${orderDay}${orderMonth}${orderYearShort}`;

    let warehouseCode = "WH01";
    try {
      const whCodeRes = await pool.query(
        `SELECT code FROM warehouse WHERE id = $1 AND COALESCE(archived, FALSE) = FALSE LIMIT 1`,
        [effectiveWarehouseId]
      );
      const dbCode = String(whCodeRes.rows?.[0]?.code || "").trim();
      if (dbCode) {
        warehouseCode = dbCode;
      } else {
        const whIndexRes = await pool.query(
          `SELECT idx FROM (
             SELECT id, ROW_NUMBER() OVER (ORDER BY created_at, id) AS idx
             FROM warehouse
           ) w
           WHERE w.id = $1`,
          [effectiveWarehouseId]
        );
        const idx = Number(whIndexRes.rows?.[0]?.idx || 1) || 1;
        warehouseCode = `WH${String(idx).padStart(2, "0")}`;
      }
    } catch (e) {
      console.error("[purchase-orders][POST] Failed to resolve warehouse code:", e);
    }

    // Find last sequence for this warehouse + date
    const seqRes = await pool.query(
      `SELECT MAX(NULLIF(split_part(po_number, '/', 4), '')::int) AS last_seq
         FROM purchase_order
        WHERE COALESCE(archived, FALSE) = FALSE
          AND warehouse_id = $1
          AND order_date::date = $2::date
          AND po_number LIKE $3`,
      [effectiveWarehouseId, effectiveOrderDate, `PO/${warehouseCode}/${datePart}/%`]
    );
    const lastSeq = Number(seqRes.rows?.[0]?.last_seq || 0) || 0;
    const nextSeq = lastSeq + 1;
    const sequenceStr = String(nextSeq).padStart(4, "0");

    const poNumber = `PO/${warehouseCode}/${datePart}/${sequenceStr}`;

    const normalizedStatus = (status || "draft").toString();
    const normalizedSourceType =
      (source_type || "manual").toString() === "forecast" ? "forecast" : "manual";

    const result = await pool.query(
      `INSERT INTO purchase_order (
         po_number,
         warehouse_id,
         supplier_id,
         order_date,
         status,
         source_type,
         note,
         created_by,
         created_at,
         updated_at
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,NOW(),NOW())
       RETURNING id, po_number, warehouse_id, supplier_id, order_date, status, source_type, note`,
      [
        poNumber,
        effectiveWarehouseId,
        supplier_id,
        effectiveOrderDate,
        normalizedStatus,
        normalizedSourceType,
        note || null,
        user.id,
      ]
    );

    const row = result.rows[0];

    return NextResponse.json({ success: true, data: row }, { status: 201 });
  } catch (err: any) {
    console.error("Error creating purchase order:", err);
    return NextResponse.json(
      {
        success: false,
        message: "Gagal membuat purchase order",
        error: err?.message || String(err),
      },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { user, error } = await readAuthFromRequestPerUserAsync(req as any);
    if (error || !user) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json(
        { success: false, message: "id purchase order wajib diisi" },
        { status: 400 }
      );
    }

    const pool = getPool();
    const result = await pool.query(
      `UPDATE purchase_order
       SET archived = TRUE, updated_at = NOW()
       WHERE id = $1 AND COALESCE(archived, FALSE) = FALSE
       RETURNING id`,
      [id]
    );

    if (result.rows.length === 0) {
      return NextResponse.json(
        { success: false, message: "Purchase order tidak ditemukan atau sudah dihapus" },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true, message: "Purchase order berhasil dihapus dan masuk ke recycle bin" });
  } catch (err: any) {
    console.error("Error deleting purchase order:", err);
    return NextResponse.json(
      {
        success: false,
        message: "Gagal menghapus purchase order",
        error: err?.message || String(err),
      },
      { status: 500 }
    );
  }
}
