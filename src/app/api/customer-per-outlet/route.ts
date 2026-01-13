import { NextRequest, NextResponse } from "next/server";
import { getPool } from "@/lib/database";
import {
  readAuthFromRequestPerUserAsync,
  getOutletIdForUser,
} from "@/lib/auth";

// ======================
// 🟢 GET: Ambil data semua customer yang sudah bertransaksi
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

    // Resolve outlet ID untuk user yang login
    let resolvedOutletId: string | null = await getOutletIdForUser(user.id);
    
    if (!resolvedOutletId) {
      return NextResponse.json(
        { 
          success: false, 
          message: "User tidak terkait dengan outlet manapun" 
        },
        { status: 403 }
      );
    }

    const url = new URL(req.url);
    const page = parseInt(url.searchParams.get("page") || "1");
    const limit = parseInt(url.searchParams.get("limit") || "10");
    const search = url.searchParams.get("search") || "";
    const offset = (page - 1) * limit;

    // Query untuk mendapatkan semua customer yang sudah bertransaksi (tanpa filter outlet)
    // Filter dari relasi transaction.customer_id dimana transaction.status = 'success'
    const query = `
      SELECT DISTINCT 
        c.id,
        c.full_name,
        c.wa_number,
        c.created_at,
        c.archived,
        c.updated_at,
        -- Hitung total transaksi customer di semua outlet
        COUNT(t.id) as total_transactions,
        -- Hitung total nominal transaksi
        COALESCE(SUM(t.total_cost), 0) as total_spent,
        -- Tanggal transaksi terakhir
        MAX(t.created_at) as last_transaction_date
      FROM customer c
      INNER JOIN transaction t ON c.id = t.customer_id
      WHERE t.status = 'success'
        AND c.archived = FALSE
        AND (
          LOWER(c.full_name) ILIKE LOWER($2) OR
          c.wa_number ILIKE $2
        )
      GROUP BY c.id, c.full_name, c.wa_number, c.created_at, c.archived, c.updated_at
      ORDER BY 
        c.full_name ASC,
        last_transaction_date DESC
      LIMIT $1 OFFSET $3
    `;

    // Query untuk menghitung total records
    const countQuery = `
      SELECT COUNT(DISTINCT c.id) as total
      FROM customer c
      INNER JOIN transaction t ON c.id = t.customer_id
      WHERE t.status = 'success'
        AND c.archived = FALSE
        AND (
          LOWER(c.full_name) ILIKE LOWER($1) OR
          c.wa_number ILIKE $1
        )
    `;

    // Parameters
    const searchPattern = `%${search}%`;
    
    // Execute queries
    const result = await pool.query(query, [
      limit,
      searchPattern,
      offset
    ]);
    
    const countResult = await pool.query(countQuery, [
      searchPattern
    ]);

    const customers = result.rows;
    const totalRecords = parseInt(countResult.rows[0]?.total || "0");
    const totalPages = Math.ceil(totalRecords / limit);

    return NextResponse.json({
      success: true,
      data: customers,
      pagination: {
        page,
        limit,
        totalRecords,
        totalPages,
        hasNextPage: page < totalPages,
        hasPrevPage: page > 1
      },
      outlet_id: resolvedOutletId,
      user_id: user.id
    });

  } catch (error) {
    console.error("[CUSTOMER-PER-OUTLET GET] Error:", error);
    return NextResponse.json(
      { 
        success: false, 
        message: "Terjadi kesalahan saat mengambil data customer" 
      },
      { status: 500 }
    );
  }
}