import { NextRequest, NextResponse } from 'next/server';
import pool from '@/lib/db';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const username = searchParams.get('username');
    const excludeUserId = searchParams.get('excludeUserId');

    if (!username || !username.trim()) {
      return NextResponse.json({ success: false, error: 'username is required' }, { status: 400 });
    }

    const normalizedUsername = username.trim().toLowerCase();

    const params: any[] = [normalizedUsername];
    let query = `
      SELECT
        u.id,
        u.username,
        u.email,
        u.full_name,
        r.name as role_name
      FROM "user" u
      LEFT JOIN role r ON u.role_id = r.id
      WHERE u.archived = false
        AND LOWER(u.username) = $1
    `;

    if (excludeUserId && excludeUserId.trim()) {
      params.push(excludeUserId.trim());
      query += ` AND u.id <> $2`;
    }

    query += ` LIMIT 1`;

    const result = await pool.query(query, params);
    const exists = result.rows.length > 0;

    return NextResponse.json({
      success: true,
      exists,
      user: exists ? result.rows[0] : null,
    });
  } catch (error) {
    console.error('Error checking username unique:', error);
    return NextResponse.json(
      {
        success: false,
        error: 'Internal server error',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}
