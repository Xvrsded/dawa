import { NextRequest, NextResponse } from 'next/server';
import pool from '@/lib/db';

export async function GET() {
  try {
    const result = await pool.query(
      `SELECT id, name, created_at, updated_at
       FROM outlet_category
       WHERE archived = FALSE
       ORDER BY name ASC`
    );

    return NextResponse.json({ success: true, data: result.rows });
  } catch (error) {
    console.error('Error fetching outlet categories:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to fetch outlet categories' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null as any);
    const name = typeof body?.name === 'string' ? body.name.trim() : '';

    if (!name) {
      return NextResponse.json(
        { success: false, error: 'Category name is required' },
        { status: 400 }
      );
    }

    const result = await pool.query(
      `INSERT INTO outlet_category (name, created_at, updated_at, archived)
       VALUES ($1, NOW(), NOW(), FALSE)
       RETURNING id, name, created_at, updated_at`,
      [name]
    );

    return NextResponse.json({ success: true, data: result.rows[0] });
  } catch (error) {
    console.error('Error creating outlet category:', error);
    const errAny = error as any;
    const devMessage = errAny?.message || errAny?.detail || errAny?.code || 'Unknown error';
    return NextResponse.json(
      {
        success: false,
        error: 'Failed to create outlet category',
        ...(process.env.NODE_ENV !== 'production' ? { detail: devMessage } : {}),
      },
      { status: 500 }
    );
  }
}

export async function PUT(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null as any);
    const id = typeof body?.id === 'string' ? body.id.trim() : '';
    const name = typeof body?.name === 'string' ? body.name.trim() : '';

    if (!id) {
      return NextResponse.json(
        { success: false, error: 'Category id is required' },
        { status: 400 }
      );
    }

    if (!name) {
      return NextResponse.json(
        { success: false, error: 'Category name is required' },
        { status: 400 }
      );
    }

    const result = await pool.query(
      `UPDATE outlet_category
       SET name = $2, updated_at = NOW()
       WHERE id = $1 AND archived = FALSE
       RETURNING id, name, created_at, updated_at`,
      [id, name]
    );

    if (result.rows.length === 0) {
      return NextResponse.json(
        { success: false, error: 'Outlet category not found' },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true, data: result.rows[0] });
  } catch (error) {
    console.error('Error updating outlet category:', error);
    const errAny = error as any;
    const devMessage = errAny?.message || errAny?.detail || errAny?.code || 'Unknown error';
    return NextResponse.json(
      {
        success: false,
        error: 'Failed to update outlet category',
        ...(process.env.NODE_ENV !== 'production' ? { detail: devMessage } : {}),
      },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null as any);
    const id = typeof body?.id === 'string' ? body.id.trim() : '';

    if (!id) {
      return NextResponse.json(
        { success: false, error: 'Category id is required' },
        { status: 400 }
      );
    }

    const result = await pool.query(
      `UPDATE outlet_category
       SET archived = TRUE, updated_at = NOW()
       WHERE id = $1 AND archived = FALSE
       RETURNING id`,
      [id]
    );

    if (result.rows.length === 0) {
      return NextResponse.json(
        { success: false, error: 'Outlet category not found' },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true, data: { id } });
  } catch (error) {
    console.error('Error archiving outlet category:', error);
    const errAny = error as any;
    const devMessage = errAny?.message || errAny?.detail || errAny?.code || 'Unknown error';
    return NextResponse.json(
      {
        success: false,
        error: 'Failed to delete outlet category',
        ...(process.env.NODE_ENV !== 'production' ? { detail: devMessage } : {}),
      },
      { status: 500 }
    );
  }
}
