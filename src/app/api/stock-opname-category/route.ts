import { NextResponse } from "next/server";
import { getPool } from "@/lib/database";
import {
  readAuthFromRequestPerUserAsync,
  getOutletIdForUser,
} from "@/lib/auth";

// Force dynamic to prevent caching
export const dynamic = "force-dynamic";
export const revalidate = 0;

// ======================
// 🟢 GET: Ambil data master stock opname category
// ======================
export async function GET(req: Request) {
  try {
    const pool = getPool();

    // ==============================
    // VALIDASI USER
    // ==============================
    // @ts-ignore
    const nextReq = req as any;
    const { user, error } = await readAuthFromRequestPerUserAsync(nextReq);

    if (error || !user) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }

    // ==============================
    // AMBIL DATA KATEGORI STOCK OPNAME
    // ==============================
    const query = `
      SELECT 
        msoc.id,
        msoc.code,
        msoc.name,
        msoc.description,
        msoc.default_frequency,
        msoc.is_active,
        msoc.created_at,
        msoc.updated_at,
        msoc.archived,
        msoc.category_master_stock_opname_id,
        cmsoc.name as category_name,
        cmsoc.code as category_code,
        (
          SELECT COUNT(*) > 0
          FROM stock_opname_date sod 
          WHERE sod.so_category = msoc.id 
            AND sod.is_active = TRUE
            AND (sod.archived IS FALSE OR sod.archived IS NULL)
            AND sod.schedule_type = (
              SELECT active_schedule_type 
              FROM stock_opname_schedule_setting soss
              WHERE soss.so_category = msoc.id 
                AND COALESCE(soss.archived, FALSE) = FALSE
              LIMIT 1
            )
        ) as has_active_schedule
      FROM master_stock_opname_category msoc
      LEFT JOIN category_master_stock_opname cmsoc ON msoc.category_master_stock_opname_id = cmsoc.id
      WHERE COALESCE(msoc.archived, FALSE) = FALSE
      ORDER BY 
        msoc.is_active DESC,
        cmsoc.name ASC,
        msoc.name ASC,
        msoc.created_at DESC
    `;

    const result = await pool.query(query);

    // ==============================
    // FORMAT RESPONSE
    // ==============================
    const categories = result.rows.map((row: any) => ({
      id: row.id,
      code: row.code,
      name: row.name,
      description: row.description,
      default_frequency: row.default_frequency,
      is_active: row.is_active,
      created_at: row.created_at,
      updated_at: row.updated_at,
      category_master_stock_opname_id: row.category_master_stock_opname_id,
      category_name: row.category_name,
      category_code: row.category_code,
      has_active_schedule: row.has_active_schedule,
    }));

    return NextResponse.json({
      success: true,
      message: "Data kategori stock opname berhasil diambil",
      total: categories.length,
      data: categories,
    });

  } catch (error: any) {
    console.error("Error fetching stock opname categories:", error);
    return NextResponse.json(
      {
        success: false,
        message: "Gagal mengambil data kategori stock opname",
        error: error.message,
      },
      { status: 500 }
    );
  }
}

// ======================
// 🟢 POST: Tambah kategori stock opname baru
// ======================
export async function POST(req: Request) {
  try {
    const pool = getPool();

    // ==============================
    // VALIDASI USER
    // ==============================
    // @ts-ignore
    const nextReq = req as any;
    const { user, error } = await readAuthFromRequestPerUserAsync(nextReq);

    if (error || !user) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }

    // ==============================
    // PARSE REQUEST BODY
    // ==============================
    const body = await req.json();
    const { code, name, description, default_frequency, is_active = true } = body;

    // ==============================
    // VALIDASI INPUT
    // ==============================
    if (!code || !name || !default_frequency) {
      return NextResponse.json(
        {
          success: false,
          message: "Code, name, dan default_frequency wajib diisi",
        },
        { status: 400 }
      );
    }

    // Validasi default_frequency
    const validFrequencies = ['daily', 'weekly', 'monthly', 'custom'];
    if (!validFrequencies.includes(default_frequency)) {
      return NextResponse.json(
        {
          success: false,
          message: "Default frequency tidak valid. Pilihan: daily, weekly, monthly, custom",
        },
        { status: 400 }
      );
    }

    // ==============================
    // INSERT DATA
    // ==============================
    const insertQuery = `
      INSERT INTO master_stock_opname_category (
        code,
        name,
        description,
        default_frequency,
        is_active,
        created_at,
        updated_at
      ) VALUES ($1, $2, $3, $4, $5, NOW(), NOW())
      RETURNING *
    `;

    const insertResult = await pool.query(insertQuery, [
      code.trim(),
      name.trim(),
      description?.trim() || null,
      default_frequency,
      is_active,
    ]);

    const newCategory = insertResult.rows[0];

    return NextResponse.json({
      success: true,
      message: "Kategori stock opname berhasil ditambahkan",
      data: {
        id: newCategory.id,
        code: newCategory.code,
        name: newCategory.name,
        description: newCategory.description,
        default_frequency: newCategory.default_frequency,
        is_active: newCategory.is_active,
        created_at: newCategory.created_at,
        updated_at: newCategory.updated_at,
        archived: newCategory.archived,
      },
    });

  } catch (error: any) {
    console.error("Error creating stock opname category:", error);

    // Handle duplicate key error
    if (error.code === '23505') {
      return NextResponse.json(
        {
          success: false,
          message: "Kategori dengan code, name, dan frequency yang sama sudah ada",
        },
        { status: 409 }
      );
    }

    return NextResponse.json(
      {
        success: false,
        message: "Gagal menambahkan kategori stock opname",
        error: error.message,
      },
      { status: 500 }
    );
  }
}

// ======================
// 🟡 PUT: Update kategori stock opname
// ======================
export async function PUT(req: Request) {
  try {
    const pool = getPool();

    // ==============================
    // VALIDASI USER
    // ==============================
    // @ts-ignore
    const nextReq = req as any;
    const { user, error } = await readAuthFromRequestPerUserAsync(nextReq);

    if (error || !user) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }

    // ==============================
    // PARSE REQUEST BODY
    // ==============================
    const body = await req.json();
    const { id, code, name, description, default_frequency, is_active } = body;

    // ==============================
    // VALIDASI INPUT
    // ==============================
    if (!id) {
      return NextResponse.json(
        {
          success: false,
          message: "ID kategori wajib diisi",
        },
        { status: 400 }
      );
    }

    if (!code || !name || !default_frequency) {
      return NextResponse.json(
        {
          success: false,
          message: "Code, name, dan default_frequency wajib diisi",
        },
        { status: 400 }
      );
    }

    // Validasi default_frequency
    const validFrequencies = ['daily', 'weekly', 'monthly', 'custom'];
    if (!validFrequencies.includes(default_frequency)) {
      return NextResponse.json(
        {
          success: false,
          message: "Default frequency tidak valid. Pilihan: daily, weekly, monthly, custom",
        },
        { status: 400 }
      );
    }

    // ==============================
    // UPDATE DATA
    // ==============================
    const updateQuery = `
      UPDATE master_stock_opname_category 
      SET 
        code = $1,
        name = $2,
        description = $3,
        default_frequency = $4,
        is_active = $5,
        updated_at = NOW()
      WHERE id = $6
        AND COALESCE(archived, FALSE) = FALSE
      RETURNING *
    `;

    const updateResult = await pool.query(updateQuery, [
      code.trim(),
      name.trim(),
      description?.trim() || null,
      default_frequency,
      is_active,
      id,
    ]);

    if (updateResult.rows.length === 0) {
      return NextResponse.json(
        {
          success: false,
          message: "Kategori tidak ditemukan atau sudah diarsipkan",
        },
        { status: 404 }
      );
    }

    const updatedCategory = updateResult.rows[0];

    return NextResponse.json({
      success: true,
      message: "Kategori stock opname berhasil diperbarui",
      data: {
        id: updatedCategory.id,
        code: updatedCategory.code,
        name: updatedCategory.name,
        description: updatedCategory.description,
        default_frequency: updatedCategory.default_frequency,
        is_active: updatedCategory.is_active,
        created_at: updatedCategory.created_at,
        updated_at: updatedCategory.updated_at,
        archived: updatedCategory.archived,
      },
    });

  } catch (error: any) {
    console.error("Error updating stock opname category:", error);

    // Handle duplicate key error
    if (error.code === '23505') {
      return NextResponse.json(
        {
          success: false,
          message: "Kategori dengan code, name, dan frequency yang sama sudah ada",
        },
        { status: 409 }
      );
    }

    return NextResponse.json(
      {
        success: false,
        message: "Gagal memperbarui kategori stock opname",
        error: error.message,
      },
      { status: 500 }
    );
  }
}

// ======================
// 🔴 DELETE: Archive kategori stock opname
// ======================
export async function DELETE(req: Request) {
  try {
    const pool = getPool();

    // ==============================
    // VALIDASI USER
    // ==============================
    // @ts-ignore
    const nextReq = req as any;
    const { user, error } = await readAuthFromRequestPerUserAsync(nextReq);

    if (error || !user) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }

    // ==============================
    // GET ID FROM URL
    // ==============================
    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json(
        {
          success: false,
          message: "ID kategori wajib diisi",
        },
        { status: 400 }
      );
    }

    // ==============================
    // ARCHIVE DATA (SOFT DELETE)
    // ==============================
    const archiveQuery = `
      UPDATE master_stock_opname_category 
      SET 
        archived = TRUE,
        updated_at = NOW()
      WHERE id = $1
        AND COALESCE(archived, FALSE) = FALSE
      RETURNING *
    `;

    const archiveResult = await pool.query(archiveQuery, [id]);

    if (archiveResult.rows.length === 0) {
      return NextResponse.json(
        {
          success: false,
          message: "Kategori tidak ditemukan atau sudah diarsipkan",
        },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "Kategori stock opname berhasil diarsipkan",
      data: {
        id: archiveResult.rows[0].id,
        code: archiveResult.rows[0].code,
        name: archiveResult.rows[0].name,
      },
    });

  } catch (error: any) {
    console.error("Error archiving stock opname category:", error);
    return NextResponse.json(
      {
        success: false,
        message: "Gagal mengarsipkan kategori stock opname",
        error: error.message,
      },
      { status: 500 }
    );
  }
}