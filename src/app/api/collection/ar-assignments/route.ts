import { NextRequest, NextResponse } from "next/server";
import pool from "@/lib/db";
import { ensureCollectionSchema } from "@/lib/collection-schema";

export async function GET(request: NextRequest) {
  try {
    await ensureCollectionSchema();
    const { searchParams } = new URL(request.url);

    const status = (searchParams.get("status") || "").trim();
    const outletId = (searchParams.get("outlet_id") || "").trim();
    const arProfileId = (searchParams.get("ar_profile_id") || "").trim();

    const conditions: string[] = ["a.archived = FALSE"];
    const params: any[] = [];

    if (status) {
      params.push(status);
      conditions.push(`a.status = $${params.length}`);
    }
    if (outletId) {
      params.push(outletId);
      conditions.push(`a.outlet_id = $${params.length}`);
    }
    if (arProfileId) {
      params.push(arProfileId);
      conditions.push(`a.ar_profile_id = $${params.length}`);
    }

    const result = await pool.query(
      `SELECT a.*, o.code AS outlet_code, o.name AS outlet_name,
              p.full_name AS ar_name, p.nik AS ar_nik
       FROM collection_ar_outlet_assignment a
       JOIN outlet o ON o.id = a.outlet_id
       JOIN collection_ar_profile p ON p.id = a.ar_profile_id
       WHERE ${conditions.join(" AND ")}
       ORDER BY a.requested_at DESC`,
      params
    );

    return NextResponse.json({ success: true, data: result.rows });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error?.message || "Gagal mengambil assignment" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    await ensureCollectionSchema();
    const body = await request.json();

    const outletId = String(body?.outlet_id || "").trim();
    const arProfileId = String(body?.ar_profile_id || "").trim();

    if (!outletId || !arProfileId) {
      return NextResponse.json(
        { success: false, message: "outlet_id dan ar_profile_id wajib diisi" },
        { status: 400 }
      );
    }

    const result = await pool.query(
      `INSERT INTO collection_ar_outlet_assignment
      (outlet_id, ar_profile_id, requested_by_user_id, status, note, requested_at, created_at, updated_at)
      VALUES ($1, $2, $3, 'requested', $4, NOW(), NOW(), NOW())
      RETURNING *`,
      [
        outletId,
        arProfileId,
        body?.requested_by_user_id || null,
        body?.note || null,
      ]
    );

    return NextResponse.json({ success: true, data: result.rows[0] }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error?.message || "Gagal mengajukan assignment" },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  const client = await pool.connect();
  try {
    await ensureCollectionSchema(client);
    const body = await request.json();

    const id = String(body?.id || "").trim();
    const status = String(body?.status || "").trim();

    if (!id || !status) {
      return NextResponse.json(
        { success: false, message: "id dan status wajib diisi" },
        { status: 400 }
      );
    }

    const allowed = ["approved", "rejected", "revoked"];
    if (!allowed.includes(status)) {
      return NextResponse.json(
        { success: false, message: "status harus approved/rejected/revoked" },
        { status: 400 }
      );
    }

    await client.query("BEGIN");

    const result = await client.query(
      `UPDATE collection_ar_outlet_assignment
       SET status = $1,
           note = COALESCE($2, note),
           approved_by_user_id = CASE WHEN $1 = 'approved' THEN $3 ELSE approved_by_user_id END,
           approved_at = CASE WHEN $1 = 'approved' THEN NOW() ELSE approved_at END,
           updated_at = NOW()
       WHERE id = $4
       RETURNING *`,
      [
        status,
        body?.note || null,
        body?.approved_by_user_id || null,
        id,
      ]
    );

    if (result.rowCount === 0) {
      await client.query("ROLLBACK");
      return NextResponse.json(
        { success: false, message: "Assignment tidak ditemukan" },
        { status: 404 }
      );
    }

    await client.query("COMMIT");
    return NextResponse.json({ success: true, data: result.rows[0] });
  } catch (error: any) {
    try {
      await client.query("ROLLBACK");
    } catch {
      // ignore
    }

    if (error?.code === "23505") {
      return NextResponse.json(
        {
          success: false,
          message: "Outlet sudah memiliki PIC AR aktif. Revoke assignment lama terlebih dahulu.",
        },
        { status: 409 }
      );
    }

    return NextResponse.json(
      { success: false, message: error?.message || "Gagal memperbarui assignment" },
      { status: 500 }
    );
  } finally {
    client.release();
  }
}
