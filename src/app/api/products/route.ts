import { NextResponse } from "next/server";
import { getPool } from "@/lib/database"; // pastikan fungsi koneksi PG ini sudah kamu buat

export async function GET() {
  try {
    const pool = getPool();

    const result = await pool.query(`
      SELECT 
        m.id,
        m.name AS product_name,
        m.description,
        m.image,
        mc.id AS category_id,
        mc.name AS category_name,
        u.id AS unit_id,
        u.name AS unit_name,
        r.selling_price,
        r.modal_plus_head,
        r.id AS recipe_id,
        r.total_cost,
        r.head_cost,
        r.hpp_percent,
        m.created_at,
        m.updated_at
      FROM menu m
      INNER JOIN recipe r ON m.id = r.menu_id
      LEFT JOIN menu_category mc ON m.menu_category_id = mc.id AND COALESCE(mc.archived, FALSE) = FALSE
      LEFT JOIN unit u ON m.unit_id = u.id AND COALESCE(u.archived, FALSE) = FALSE
      WHERE COALESCE(m.archived, FALSE) = FALSE 
        AND COALESCE(r.archived, FALSE) = FALSE
        AND r.selling_price IS NOT NULL 
        AND r.modal_plus_head IS NOT NULL
        AND r.selling_price > 0 
        AND r.modal_plus_head > 0
      ORDER BY mc.name NULLS LAST, m.name
    `);

    return NextResponse.json({
      success: true,
      data: result.rows,
    });
  } catch (error: any) {
    console.error("Error fetching product data:", error);
    return NextResponse.json(
      { success: false, message: "Gagal mengambil data produk", error: error.message },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  try {
    const { id, archived } = await request.json();
    console.log('Soft deleting product:', id, 'archived:', archived);
    
    if (!id) {
      return NextResponse.json({ error: 'ID is required' }, { status: 400 });
    }

    const pool = getPool();
    const result = await pool.query(
      'UPDATE menu SET archived = $1, updated_at = NOW() WHERE id = $2 RETURNING id, name, archived, updated_at',
      [archived, id]
    );
    
    if (result.rows.length === 0) {
      return NextResponse.json({ error: 'Product not found' }, { status: 404 });
    }
    
    console.log('Product soft deleted successfully:', result.rows[0]);
    return NextResponse.json({ 
      message: 'Product archived successfully', 
      product: result.rows[0] 
    });
  } catch (error: any) {
    console.error('Error archiving product:', error);
    return NextResponse.json({ 
      error: `Failed to archive product: ${error instanceof Error ? error.message : 'Unknown error'}` 
    }, { status: 500 });
  }
}
