import { NextRequest, NextResponse } from 'next/server';
import pool from '@/lib/db';

export async function GET(request: NextRequest) {
  try {
    const client = await pool.connect();
    
    try {
      // Query untuk mendapatkan semua investor dengan data user mereka
      const query = `
        SELECT 
          i.id,
          i.code,
          i.user_id,
          u.username,
          u.full_name,
          u.email,
          u.phone,
          u.is_active,
          i.created_at as investor_created_at
        FROM investor i
        INNER JOIN "user" u ON i.user_id = u.id
        WHERE i.archived = FALSE 
        AND u.archived = FALSE
        AND u.is_active = TRUE
        ORDER BY i.created_at DESC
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
