import { NextRequest, NextResponse } from "next/server";
import pool from "@/lib/db";
import { ensureCollectionSchema } from "@/lib/collection-schema";

export async function GET(request: NextRequest) {
  try {
    await ensureCollectionSchema();

    const { searchParams } = new URL(request.url);
    const q = (searchParams.get("q") || "").trim();
    const includeArchived = searchParams.get("include_archived") === "true";

    const conditions: string[] = [];
    const params: any[] = [];

    if (!includeArchived) {
      conditions.push("p.archived = FALSE");
    }

    if (q) {
      params.push(`%${q}%`);
      conditions.push(`(p.full_name ILIKE $${params.length} OR p.nik ILIKE $${params.length} OR p.phone ILIKE $${params.length})`);
    }

    const whereClause = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

    const result = await pool.query(
      `SELECT p.id, p.user_id, p.full_name, p.nik, p.phone, p.whatsapp, p.address,
              p.ktp_attachment, p.kk_attachment, p.is_active, p.archived,
              p.created_at, p.updated_at
       FROM collection_ar_profile p
       ${whereClause}
       ORDER BY p.created_at DESC`,
      params
    );

    return NextResponse.json({ success: true, data: result.rows });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error?.message || "Gagal mengambil AR profile" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    await ensureCollectionSchema();
    const body = await request.json();

    const fullName = String(body?.full_name || "").trim();
    const nik = String(body?.nik || "").trim();
    const phone = String(body?.phone || "").trim();
    const whatsapp = String(body?.whatsapp || "").trim();

    if (!fullName || !nik || !phone || !whatsapp) {
      return NextResponse.json(
        { success: false, message: "full_name, nik, phone, whatsapp wajib diisi" },
        { status: 400 }
      );
    }

    const result = await pool.query(
      `INSERT INTO collection_ar_profile
      (user_id, full_name, nik, phone, whatsapp, address, ktp_attachment, kk_attachment, is_active, archived, created_at, updated_at)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, COALESCE($9, TRUE), FALSE, NOW(), NOW())
      RETURNING *`,
      [
        body?.user_id || null,
        fullName,
        nik,
        phone,
        whatsapp,
        body?.address || null,
        body?.ktp_attachment || null,
        body?.kk_attachment || null,
        body?.is_active,
      ]
    );

    return NextResponse.json({ success: true, data: result.rows[0] }, { status: 201 });
  } catch (error: any) {
    if (error?.code === "23505") {
      return NextResponse.json(
        { success: false, message: "NIK atau user_id sudah terdaftar" },
        { status: 409 }
      );
    }

    return NextResponse.json(
      { success: false, message: error?.message || "Gagal membuat AR profile" },
      { status: 500 }
    );
  }
}

export async function PUT(request: NextRequest) {
  try {
    await ensureCollectionSchema();
    const body = await request.json();
    const id = String(body?.id || "").trim();

    if (!id) {
      return NextResponse.json(
        { success: false, message: "id wajib diisi" },
        { status: 400 }
      );
    }

    const result = await pool.query(
      `UPDATE collection_ar_profile
       SET user_id = COALESCE($1, user_id),
           full_name = COALESCE($2, full_name),
           nik = COALESCE($3, nik),
           phone = COALESCE($4, phone),
           whatsapp = COALESCE($5, whatsapp),
           address = COALESCE($6, address),
           ktp_attachment = COALESCE($7, ktp_attachment),
           kk_attachment = COALESCE($8, kk_attachment),
           is_active = COALESCE($9, is_active),
           updated_at = NOW()
       WHERE id = $10
       RETURNING *`,
      [
        body?.user_id || null,
        body?.full_name || null,
        body?.nik || null,
        body?.phone || null,
        body?.whatsapp || null,
        body?.address || null,
        body?.ktp_attachment || null,
        body?.kk_attachment || null,
        body?.is_active,
        id,
      ]
    );

    if (result.rowCount === 0) {
      return NextResponse.json(
        { success: false, message: "AR profile tidak ditemukan" },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true, data: result.rows[0] });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error?.message || "Gagal mengubah AR profile" },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    await ensureCollectionSchema();
    const { searchParams } = new URL(request.url);
    const id = (searchParams.get("id") || "").trim();

    if (!id) {
      return NextResponse.json(
        { success: false, message: "id wajib diisi" },
        { status: 400 }
      );
    }

    const result = await pool.query(
      `UPDATE collection_ar_profile
       SET archived = TRUE, updated_at = NOW()
       WHERE id = $1
       RETURNING id`,
      [id]
    );

    if (result.rowCount === 0) {
      return NextResponse.json(
        { success: false, message: "AR profile tidak ditemukan" },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true, data: result.rows[0] });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error?.message || "Gagal menghapus AR profile" },
      { status: 500 }
    );
  }
}
