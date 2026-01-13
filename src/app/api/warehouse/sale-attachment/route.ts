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
    const warehouseSaleId = searchParams.get("warehouse_sale_id");
    const warehouseSaleItemId = searchParams.get("warehouse_sale_item_id");

    if (!warehouseSaleId && !warehouseSaleItemId) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Harus menyertakan salah satu dari 'warehouse_sale_id' atau 'warehouse_sale_item_id'",
        },
        { status: 400 }
      );
    }

    const pool = getPool();

    const whereClauses: string[] = [
      "COALESCE(archived, FALSE) = FALSE",
    ];
    const values: any[] = [];

    if (warehouseSaleId) {
      values.push(warehouseSaleId);
      whereClauses.push(`warehouse_sale_id = $${values.length}`);
    }

    if (warehouseSaleItemId) {
      values.push(warehouseSaleItemId);
      whereClauses.push(`warehouse_sale_item_id = $${values.length}`);
    }

    const whereSql = whereClauses.length
      ? "WHERE " + whereClauses.join(" AND ")
      : "";

    const query = `
      SELECT
        id,
        warehouse_sale_id,
        warehouse_sale_item_id,
        file_url,
        file_name,
        note,
        created_at,
        updated_at
      FROM warehouse_sale_attachment
      ${whereSql}
      ORDER BY created_at ASC
    `;

    const result = await pool.query(query, values);

    return NextResponse.json({ success: true, data: result.rows });
  } catch (err: any) {
    console.error("[sale-attachment][GET] Error:", err);
    return NextResponse.json(
      {
        success: false,
        message: "Gagal mengambil data attachment",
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

    const body = await req.json().catch(() => ({}));
    const {
      warehouse_sale_id,
      warehouse_sale_item_id,
      file_url,
      file_name,
      note,
    } = body || {};

    if (!file_url || typeof file_url !== "string") {
      return NextResponse.json(
        {
          success: false,
          message: "Field 'file_url' wajib diisi dan harus berupa string",
        },
        { status: 400 }
      );
    }

    if (!warehouse_sale_id && !warehouse_sale_item_id) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Minimal salah satu dari 'warehouse_sale_id' atau 'warehouse_sale_item_id' harus diisi",
        },
        { status: 400 }
      );
    }

    const pool = getPool();

    const result = await pool.query(
      `INSERT INTO warehouse_sale_attachment (
         warehouse_sale_id,
         warehouse_sale_item_id,
         file_url,
         file_name,
         note
       )
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, warehouse_sale_id, warehouse_sale_item_id, file_url, file_name, note, created_at, updated_at`,
      [
        warehouse_sale_id || null,
        warehouse_sale_item_id || null,
        file_url,
        file_name || null,
        note || null,
      ]
    );

    return NextResponse.json(
      { success: true, data: result.rows[0] },
      { status: 201 }
    );
  } catch (err: any) {
    console.error("[sale-attachment][POST] Error:", err);
    return NextResponse.json(
      {
        success: false,
        message: "Gagal menyimpan attachment",
        error: err?.message || String(err),
      },
      { status: 500 }
    );
  }
}
