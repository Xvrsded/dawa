import { NextResponse } from "next/server";
import { getPool } from "@/lib/database";

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const outletId = url.searchParams.get("outlet_id");
    const opnameType = url.searchParams.get("opname_type");

    if (!outletId || !opnameType) {
      return NextResponse.json(
        {
          success: false,
          message: "outlet_id dan opname_type wajib diisi",
        },
        { status: 400 }
      );
    }

    const pool = getPool();

    const result = await pool.query(
      `
      WITH latest_so AS (
        SELECT DISTINCT ON (cat.code)
          so.id AS stock_opname_id,
          cat.code AS opname_type,
          so.created_at,
          sos.opname_date
        FROM stock_opname so
        JOIN master_stock_opname_category cat ON cat.id = so.so_category
        LEFT JOIN stock_opname_session sos ON so.stock_opname_session_id = sos.id
        WHERE so.outlet_id = $1
          AND so.status = 'success'
          AND COALESCE(so.archived, FALSE) = FALSE
          AND cat.code = $2
        ORDER BY cat.code, sos.opname_date DESC, so.created_at DESC
      )
      SELECT 
        ls.stock_opname_id,
        ls.opname_type,
        ls.opname_date,
        so.note,
        so.special_category_id,
        sc.name AS special_category_name,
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
        soi.remaining_stock,
        COALESCE(ios.safety_stock, 0) AS safety_stock_outlet,
        soi.description AS item_description,
        soi.created_at AS item_created_at,
        soi.updated_at AS item_updated_at
      FROM latest_so ls
      JOIN stock_opname so ON so.id = ls.stock_opname_id
      LEFT JOIN outlet o ON so.outlet_id = o.id
      LEFT JOIN stock_opname_item soi ON soi.stock_opname_id = so.id
      LEFT JOIN item i ON soi.item_id = i.id
      LEFT JOIN item_category ic ON i.item_category_id = ic.id
      LEFT JOIN unit u ON soi.unit_id = u.id
      LEFT JOIN stock_opname_special_category sc ON so.special_category_id = sc.id
      LEFT JOIN item_outlet_safety_stock ios
        ON ios.item_id = soi.item_id AND ios.outlet_id = so.outlet_id
      ORDER BY soi.created_at ASC;
      `,
      [outletId, opnameType]
    );

    if (result.rows.length === 0) {
      return NextResponse.json({ success: true, data: null });
    }

    const rows = result.rows;
    const header = rows[0];

    const data = {
      stock_opname_id: header.stock_opname_id,
      opname_type: header.opname_type,
      opname_date: header.opname_date,
      note: header.note,
      special_category_id: header.special_category_id,
      special_category_name: header.special_category_name,
      outlet_id: header.outlet_id,
      outlet_name: header.outlet_name,
      items: rows
        .filter((r) => r.item_id)
        .map((r) => ({
          id: r.item_detail_id,
          item_id: r.item_id,
          item_name: r.item_name,
          item_category: r.item_category,
          unit_id: r.unit_id,
          unit_name: r.unit_name,
          qty: r.qty,
          damaged: r.damaged,
          remaining_stock: r.remaining_stock,
          safety_stock_outlet: r.safety_stock_outlet,
          description: r.item_description,
          created_at: r.item_created_at,
          updated_at: r.item_updated_at,
        })),
    };

    return NextResponse.json({ success: true, data });
  } catch (error: any) {
    console.error("Error in GET /api/warehouse/monitor-so-outlet:", error);
    return NextResponse.json(
      {
        success: false,
        message: "Gagal mengambil data monitoring SO outlet",
        error: error?.message ?? String(error),
      },
      { status: 500 }
    );
  }
}

export async function DELETE(req: Request) {
  try {
    const url = new URL(req.url);
    const stockOpnameId = url.searchParams.get("id");
    
    if (!stockOpnameId) {
      return NextResponse.json(
        { success: false, message: "ID stock opname wajib diisi" },
        { status: 400 }
      );
    }

    const pool = getPool();
    await pool.query(
      `UPDATE stock_opname SET archived = TRUE, updated_at = NOW() WHERE id = $1`,
      [stockOpnameId]
    );

    return NextResponse.json({ success: true, message: "Berhasil memindahkan laporan SO ke Recycle Bin" });
  } catch (error: any) {
    console.error("Error in DELETE /api/warehouse/monitor-so-outlet:", error);
    return NextResponse.json(
      { success: false, message: "Gagal menghapus", error: error?.message },
      { status: 500 }
    );
  }
}
