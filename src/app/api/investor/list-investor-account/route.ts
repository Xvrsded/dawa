import { NextRequest, NextResponse } from 'next/server';
import pool from '@/lib/db';

export async function GET(request: NextRequest) {
  try {
    void request;
    const client = await pool.connect();
    
    try {
      // Query untuk mendapatkan semua investor dengan data user mereka
      const query = `
        SELECT 
          u.username,
          u.id as user_id,
          u.full_name,
          u.email,
          u.phone,
          u.is_active,
          u.created_at as investor_created_at
        FROM "user" u
        INNER JOIN role r ON r.id = u.role_id
        WHERE u.archived = FALSE
          AND u.is_active = TRUE
          AND LOWER(r.name) = LOWER('investor')
        ORDER BY u.created_at DESC
      `;
      
      const result = await client.query(query);
      
      return NextResponse.json({
        success: true,
        data: result.rows
      });
      
    } finally {
      client.release();
    }
    
  } catch (error) {
    console.error('Error fetching investor accounts:', error);
    return NextResponse.json(
      { 
        success: false, 
        error: 'Failed to fetch investor accounts',
        detail: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    );
  }
}
