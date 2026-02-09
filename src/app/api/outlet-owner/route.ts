import { NextResponse } from 'next/server';
import pool from '@/lib/db';

export async function GET() {
  try {
    // Query untuk mendapatkan semua user dengan role 'investor' yang sudah terhubung dengan outlet
    const query = `
      SELECT DISTINCT
        u.id,
        u.username,
        u.full_name,
        u.email,
        u.phone,
        u.created_at,
        i.code as investor_code
      FROM "user" u
      LEFT JOIN role r ON r.id = u.role_id
      LEFT JOIN investor i ON i.user_id = u.id AND i.archived = FALSE
      WHERE LOWER(r.name) = LOWER('investor') 
        AND u.archived = FALSE
        AND u.is_active = TRUE
      ORDER BY u.full_name ASC
    `;
    
    const result = await pool.query(query);
    
    return NextResponse.json({
      success: true,
      data: result.rows.map((row: any) => ({
        id: row.id,
        nama: row.full_name,
        username: row.username,
        email: row.email,
        noWa: row.phone,
        code: row.investor_code,
        createdAt: row.created_at
      }))
    });
  } catch (error) {
    console.error('Error fetching outlet owners:', error);
    console.error('Error details:', error instanceof Error ? error.message : String(error));
    return NextResponse.json({ 
      success: false, 
      error: 'Failed to fetch outlet owners',
      details: error instanceof Error ? error.message : String(error)
    }, { status: 500 });
  }
}

