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

    const pool = getPool();
    const result = await pool.query(
      `SELECT id, name, phone, email, address, created_at, updated_at
         FROM supplier
        WHERE COALESCE(archived, FALSE) = FALSE
        ORDER BY name ASC`
    );

    return NextResponse.json({ success: true, data: result.rows });
  } catch (err: any) {
    console.error("Error fetching suppliers:", err);
    return NextResponse.json(
      {
        success: false,
        message: "Gagal mengambil data supplier",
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
    const { name, phone, email, address } = body || {};

    if (!name || typeof name !== "string") {
      return NextResponse.json(
        { success: false, message: "Nama supplier wajib diisi" },
        { status: 400 }
      );
    }

    const pool = getPool();
    const result = await pool.query(
      `INSERT INTO supplier (name, phone, email, address, created_at, updated_at, archived)
       VALUES ($1, $2, $3, $4, NOW(), NOW(), FALSE)
       RETURNING id, name, phone, email, address, created_at, updated_at`,
      [name.trim(), phone || null, email || null, address || null]
    );

    return NextResponse.json({ success: true, data: result.rows[0] });
  } catch (err: any) {
    console.error("Error creating supplier:", err);
    return NextResponse.json(
      {
        success: false,
        message: "Gagal menyimpan data supplier",
        error: err?.message || String(err),
      },
      { status: 500 }
    );
  }
}

export async function PUT(req: NextRequest) {
  try {
    const { user, error } = await readAuthFromRequestPerUserAsync(req as any);
    if (error || !user) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const { id, name, phone, email, address } = body || {};

    if (!id || typeof id !== "string") {
      return NextResponse.json(
        { success: false, message: "ID supplier wajib diisi" },
        { status: 400 }
      );
    }

    if (!name || typeof name !== "string") {
      return NextResponse.json(
        { success: false, message: "Nama supplier wajib diisi" },
        { status: 400 }
      );
    }

    const pool = getPool();
    const result = await pool.query(
      `UPDATE supplier
          SET name = $1,
              phone = $2,
              email = $3,
              address = $4,
              updated_at = NOW()
        WHERE id = $5
          AND COALESCE(archived, FALSE) = FALSE
      RETURNING id, name, phone, email, address, created_at, updated_at`,
      [name.trim(), phone || null, email || null, address || null, id]
    );

    if (result.rowCount === 0) {
      return NextResponse.json(
        { success: false, message: "Supplier tidak ditemukan" },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true, data: result.rows[0] });
  } catch (err: any) {
    console.error("Error updating supplier:", err);
    return NextResponse.json(
      {
        success: false,
        message: "Gagal mengubah data supplier",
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

    const body = await req.json().catch(() => ({}));
    const { id } = body || {};

    if (!id || typeof id !== "string") {
      return NextResponse.json(
        { success: false, message: "ID supplier wajib diisi" },
        { status: 400 }
      );
    }

    const pool = getPool();
    const result = await pool.query(
      `UPDATE supplier
          SET archived = TRUE,
              updated_at = NOW()
        WHERE id = $1
      RETURNING id`,
      [id]
    );

    if (result.rowCount === 0) {
      return NextResponse.json(
        { success: false, message: "Supplier tidak ditemukan" },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (err: any) {
    console.error("Error deleting supplier:", err);
    return NextResponse.json(
      {
        success: false,
        message: "Gagal menghapus data supplier",
        error: err?.message || String(err),
      },
      { status: 500 }
    );
  }
}

