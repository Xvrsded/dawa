import { NextRequest, NextResponse } from "next/server";
import { getPool } from "@/lib/database";
import {
  readAuthFromRequestPerUserAsync,
  getOutletIdForUser,
} from "@/lib/auth";

// ======================
// 🟢 GET: Ambil semua data payment method (aktif dan non-aktif)
// ======================
export async function GET(req: NextRequest) {
  try {
    const pool = getPool();

    // Get user info dari request
    const { user, error } = await readAuthFromRequestPerUserAsync(req);
    if (error || !user) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }

    // Query untuk mendapatkan semua payment method dengan category info (tanpa ID sensitif)
    const query = `
      SELECT 
        pm.code,
        pm.name,
        pmc.code as category_code,
        pmc.name as category_name,
        pm.provider,
        pm.is_active,
        pm.created_at,
        pm.updated_at
      FROM payment_method pm
      INNER JOIN payment_method_category pmc ON pm.category_id = pmc.id
      WHERE pm.archived = FALSE
        AND pmc.archived = FALSE
      ORDER BY 
        CASE 
          WHEN pmc.code = 'CASH' THEN 1
          WHEN pmc.code = 'QRIS' THEN 2
          WHEN pmc.code = 'EWALLET' THEN 3
          WHEN pmc.code = 'MARKETPLACE' THEN 4
          WHEN pmc.code = 'MIXED' THEN 5
          ELSE 6
        END,
        pmc.name ASC,
        pm.name ASC
    `;

    // Execute query
    const result = await pool.query(query);
    const paymentMethods = result.rows;

    return NextResponse.json({
      success: true,
      data: paymentMethods,
      user_id: user.id
    });

  } catch (error) {
    console.error("[PAYMENT-METHOD GET] Error:", error);
    return NextResponse.json(
      { 
        success: false, 
        message: "Terjadi kesalahan saat mengambil data payment method" 
      },
      { status: 500 }
    );
  }
}

// ======================
// 🟡 POST: Tambah payment method baru (admin only)
// ======================
export async function POST(req: NextRequest) {
  try {
    const pool = getPool();

    // Get user info dari request
    const { user, error } = await readAuthFromRequestPerUserAsync(req);
    if (error || !user) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }

    // Parse request body
    const body = await req.json();
    const { code, name, category_id, provider } = body;

    // Validation
    if (!code || !name || !category_id) {
      return NextResponse.json(
        { 
          success: false, 
          message: "Code, name, dan category_id harus diisi" 
        },
        { status: 400 }
      );
    }

    // Check if category exists and is active
    const categoryCheckQuery = `
      SELECT id, code FROM payment_method_category 
      WHERE id = $1 AND archived = FALSE AND is_active = TRUE
    `;
    const categoryCheckResult = await pool.query(categoryCheckQuery, [category_id]);
    
    if (categoryCheckResult.rows.length === 0) {
      return NextResponse.json(
        { 
          success: false, 
          message: "Category tidak valid atau tidak aktif" 
        },
        { status: 400 }
      );
    }

    // Check if code already exists
    const checkQuery = `
      SELECT id FROM payment_method 
      WHERE code = $1 AND archived = FALSE
    `;
    const checkResult = await pool.query(checkQuery, [code]);
    
    if (checkResult.rows.length > 0) {
      return NextResponse.json(
        { 
          success: false, 
          message: `Payment method dengan code "${code}" sudah ada` 
        },
        { status: 409 }
      );
    }

    // Insert new payment method
    const insertQuery = `
      INSERT INTO payment_method (code, name, category_id, provider, is_active, created_at, updated_at, archived)
      VALUES ($1, $2, $3, $4, TRUE, NOW(), NOW(), FALSE)
      RETURNING code, name, provider, is_active, created_at, updated_at
    `;

    const insertResult = await pool.query(insertQuery, [code, name, category_id, provider || null]);
    const newPaymentMethod = insertResult.rows[0];

    return NextResponse.json({
      success: true,
      message: "Payment method berhasil ditambahkan",
      data: newPaymentMethod,
      user_id: user.id
    }, { status: 201 });

  } catch (error) {
    console.error("[PAYMENT-METHOD POST] Error:", error);
    return NextResponse.json(
      { 
        success: false, 
        message: "Terjadi kesalahan saat menambah payment method" 
      },
      { status: 500 }
    );
  }
}

// ======================
// 🟠 PUT: Update payment method (admin only)
// ======================
export async function PUT(req: NextRequest) {
  try {
    const pool = getPool();

    // Get user info dari request
    const { user, error } = await readAuthFromRequestPerUserAsync(req);
    if (error || !user) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }

    // Parse request body
    const body = await req.json();
    const { id, code, name, category_id, provider, is_active } = body;

    // Validation
    if (!id || !code || !name || !category_id) {
      return NextResponse.json(
        { 
          success: false, 
          message: "ID, code, name, dan category_id harus diisi" 
        },
        { status: 400 }
      );
    }

    // Check if category exists and is active
    const categoryCheckQuery = `
      SELECT id, code FROM payment_method_category 
      WHERE id = $1 AND archived = FALSE AND is_active = TRUE
    `;
    const categoryCheckResult = await pool.query(categoryCheckQuery, [category_id]);
    
    if (categoryCheckResult.rows.length === 0) {
      return NextResponse.json(
        { 
          success: false, 
          message: "Category tidak valid atau tidak aktif" 
        },
        { status: 400 }
      );
    }

    // Check if payment method exists
    const checkQuery = `
      SELECT id FROM payment_method 
      WHERE id = $1 AND archived = FALSE
    `;
    const checkResult = await pool.query(checkQuery, [id]);
    
    if (checkResult.rows.length === 0) {
      return NextResponse.json(
        { 
          success: false, 
          message: "Payment method tidak ditemukan" 
        },
        { status: 404 }
      );
    }

    // Check if code already exists (excluding current record)
    const checkCodeQuery = `
      SELECT id FROM payment_method 
      WHERE code = $1 AND id != $2 AND archived = FALSE
    `;
    const checkCodeResult = await pool.query(checkCodeQuery, [code, id]);
    
    if (checkCodeResult.rows.length > 0) {
      return NextResponse.json(
        { 
          success: false, 
          message: `Payment method dengan code "${code}" sudah ada` 
        },
        { status: 409 }
      );
    }

    // Update payment method
    const updateQuery = `
      UPDATE payment_method 
      SET code = $1, name = $2, category_id = $3, provider = $4, is_active = $5, updated_at = NOW()
      WHERE id = $6 AND archived = FALSE
      RETURNING code, name, provider, is_active, created_at, updated_at
    `;

    const updateResult = await pool.query(updateQuery, [code, name, category_id, provider || null, is_active, id]);
    const updatedPaymentMethod = updateResult.rows[0];

    return NextResponse.json({
      success: true,
      message: "Payment method berhasil diupdate",
      data: updatedPaymentMethod,
      user_id: user.id
    });

  } catch (error) {
    console.error("[PAYMENT-METHOD PUT] Error:", error);
    return NextResponse.json(
      { 
        success: false, 
        message: "Terjadi kesalahan saat mengupdate payment method" 
      },
      { status: 500 }
    );
  }
}

// ======================
// 🔴 DELETE: Soft delete payment method (admin only)
// ======================
export async function DELETE(req: NextRequest) {
  try {
    const pool = getPool();

    // Get user info dari request
    const { user, error } = await readAuthFromRequestPerUserAsync(req);
    if (error || !user) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }

    // Get ID from URL
    const url = new URL(req.url);
    const id = url.searchParams.get("id");

    if (!id) {
      return NextResponse.json(
        { 
          success: false, 
          message: "ID payment method harus diisi" 
        },
        { status: 400 }
      );
    }

    // Check if payment method exists
    const checkQuery = `
      SELECT id FROM payment_method 
      WHERE id = $1 AND archived = FALSE
    `;
    const checkResult = await pool.query(checkQuery, [id]);
    
    if (checkResult.rows.length === 0) {
      return NextResponse.json(
        { 
          success: false, 
          message: "Payment method tidak ditemukan" 
        },
        { status: 404 }
      );
    }

    // Soft delete payment method
    const deleteQuery = `
      UPDATE payment_method 
      SET archived = TRUE, updated_at = NOW()
      WHERE id = $1
    `;

    await pool.query(deleteQuery, [id]);

    return NextResponse.json({
      success: true,
      message: "Payment method berhasil dihapus",
      user_id: user.id
    });

  } catch (error) {
    console.error("[PAYMENT-METHOD DELETE] Error:", error);
    return NextResponse.json(
      { 
        success: false, 
        message: "Terjadi kesalahan saat menghapus payment method" 
      },
      { status: 500 }
    );
  }
}