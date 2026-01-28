import { NextResponse } from "next/server";
import { getPool } from "@/lib/database";
import {
  readAuthFromRequestPerUserAsync,
  getOutletIdForUser,
} from "@/lib/auth";

// GET /api/inventory-complaint-system
// Mengembalikan daftar item complaint yang harus diisi ke SO (report_status = 'menunggu_laporan')
export async function GET(req: Request) {
  try {
    const pool = getPool();
    // @ts-ignore
    const nextReq = req as any;
    const { user, error } = await readAuthFromRequestPerUserAsync(nextReq);
    if (error || !user) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }

    const outletId = await getOutletIdForUser(user.id);
    if (!outletId) {
      return NextResponse.json(
        { success: false, message: "Outlet pengguna tidak ditemukan" },
        { status: 400 }
      );
    }

    const result = await pool.query(
      `
      SELECT
        c.id AS complaint_item_id,
        c.item_id,
        c.qty_problem,
        c.created_at,
        c.updated_at
      FROM warehouse_sale_complaint_item c
      JOIN warehouse_sale_complaint wsc ON c.complaint_id = wsc.id
      JOIN warehouse_sale ws ON wsc.warehouse_sale_id = ws.id
      WHERE ws.outlet_id = $1
        AND COALESCE(wsc.archived, false) = false
        AND COALESCE(c.archived, false) = false
        AND c.report_status = 'menunggu_laporan'
        AND c.report_status <> 'rejected';
      `,
      [outletId]
    );

    return NextResponse.json({ success: true, data: result.rows });
  } catch (e: any) {
    console.error("GET /api/inventory-complaint-system error:", e);
    return NextResponse.json(
      { success: false, message: e.message || "Internal error" },
      { status: 500 }
    );
  }
}

// POST /api/inventory-complaint-system
// Mengupdate report_status untuk daftar complaint_item_id tertentu (misal menjadi 'dilaporkan')
export async function POST(req: Request) {
  try {
    const pool = getPool();
    // @ts-ignore
    const nextReq = req as any;
    const { user, error } = await readAuthFromRequestPerUserAsync(nextReq);
    if (error || !user) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }

    const outletId = await getOutletIdForUser(user.id);
    if (!outletId) {
      return NextResponse.json(
        { success: false, message: "Outlet pengguna tidak ditemukan" },
        { status: 400 }
      );
    }

    const body = await req.json().catch(() => ({} as any));
    const ids = Array.isArray(body.complaint_item_ids)
      ? body.complaint_item_ids
      : [];
    const targetStatus =
      typeof body.report_status === "string" && body.report_status.trim()
        ? String(body.report_status).trim()
        : "dilaporkan";

    const cleanedIds = ids
      .map((id: any) => (id ? String(id).trim() : ""))
      .filter((id: string) => id.length > 0);

    if (cleanedIds.length === 0) {
      return NextResponse.json(
        {
          success: false,
          message: "complaint_item_ids harus berupa array minimal satu ID",
        },
        { status: 400 }
      );
    }

    // Update hanya complaint milik outlet yang sedang login
    const updateSql = `
      UPDATE warehouse_sale_complaint_item c
      SET report_status = $2, updated_at = NOW()
      FROM warehouse_sale_complaint wsc
      JOIN warehouse_sale ws ON wsc.warehouse_sale_id = ws.id
      WHERE c.complaint_id = wsc.id
        AND ws.outlet_id = $3
        AND c.id = ANY($1::uuid[])
        AND c.report_status <> 'rejected';
    `;

    const result = await pool.query(updateSql, [cleanedIds, targetStatus, outletId]);

    return NextResponse.json({
      success: true,
      message: "Status complaint berhasil diperbarui",
      updated_count: result.rowCount || 0,
    });
  } catch (e: any) {
    console.error("POST /api/inventory-complaint-system error:", e);
    return NextResponse.json(
      { success: false, message: e.message || "Internal error" },
      { status: 500 }
    );
  }
}
