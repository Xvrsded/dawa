import { NextResponse } from 'next/server';
import { query } from '@/lib/db';

export async function GET() {
  try {
    const result = await query(`
      SELECT id, name, created_at, updated_at
      FROM item_category 
      WHERE COALESCE(archived, FALSE) = FALSE
      ORDER BY name ASC
    `);

    return NextResponse.json(result);
  } catch (error) {
    console.error('Error fetching item categories:', error);
    return NextResponse.json(
      { error: 'Failed to fetch item categories' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const { name } = await request.json();

    if (!name || name.trim() === '') {
      return NextResponse.json(
        { error: 'Category name is required' },
        { status: 400 }
      );
    }

    // Check if category already exists
    const existing = await query(
      'SELECT id FROM item_category WHERE name = $1 AND COALESCE(archived, FALSE) = FALSE',
      [name.trim()]
    );

    if (existing.length > 0) {
      return NextResponse.json(
        { error: 'Category with this name already exists' },
        { status: 409 }
      );
    }

    const result = await query(
      'INSERT INTO item_category (name, created_at, updated_at) VALUES ($1, NOW(), NOW()) RETURNING id, name, created_at, updated_at',
      [name.trim()]
    );

    return NextResponse.json(result[0], { status: 201 });
  } catch (error) {
    console.error('Error creating item category:', error);
    return NextResponse.json(
      { error: 'Failed to create item category' },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  try {
    const { id, name } = await request.json();

    if (!id) {
      return NextResponse.json(
        { error: 'Category ID is required' },
        { status: 400 }
      );
    }

    if (!name || name.trim() === '') {
      return NextResponse.json(
        { error: 'Category name is required' },
        { status: 400 }
      );
    }

    // Check if category exists
    const existing = await query(
      'SELECT id FROM item_category WHERE id = $1 AND COALESCE(archived, FALSE) = FALSE',
      [id]
    );

    if (existing.length === 0) {
      return NextResponse.json(
        { error: 'Category not found' },
        { status: 404 }
      );
    }

    // Check if name conflicts with another category
    const nameConflict = await query(
      'SELECT id FROM item_category WHERE name = $1 AND id != $2 AND COALESCE(archived, FALSE) = FALSE',
      [name.trim(), id]
    );

    if (nameConflict.length > 0) {
      return NextResponse.json(
        { error: 'Category with this name already exists' },
        { status: 409 }
      );
    }

    const result = await query(
      'UPDATE item_category SET name = $1, updated_at = NOW() WHERE id = $2 RETURNING id, name, created_at, updated_at',
      [name.trim(), id]
    );

    return NextResponse.json(result[0]);
  } catch (error) {
    console.error('Error updating item category:', error);
    return NextResponse.json(
      { error: 'Failed to update item category' },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const { id } = await request.json();

    if (!id) {
      return NextResponse.json(
        { error: 'Category ID is required' },
        { status: 400 }
      );
    }

    // Soft delete by setting archived = TRUE
    const result = await query(
      'UPDATE item_category SET archived = TRUE, updated_at = NOW() WHERE id = $1 RETURNING id, name',
      [id]
    );

    if (result.length === 0) {
      return NextResponse.json(
        { error: 'Category not found' },
        { status: 404 }
      );
    }

    return NextResponse.json({ 
      message: 'Category deleted successfully',
      category: result[0]
    });
  } catch (error) {
    console.error('Error deleting item category:', error);
    return NextResponse.json(
      { error: 'Failed to delete item category' },
      { status: 500 }
    );
  }
}

