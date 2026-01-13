import { NextResponse } from 'next/server';
import { query } from '@/lib/db';

interface MenuCategory {
  id: string;
  name: string;
  created_at: string;
  updated_at: string;
}

export async function GET() {
  try {
    console.log('Fetching menu categories from database...');
    const result = await query(
      'SELECT id, name, created_at, updated_at FROM menu_category ORDER BY created_at DESC'
    );
    console.log('Successfully fetched', result.length, 'categories');
    return NextResponse.json(result);
  } catch (error) {
    console.error('Error fetching menu categories:', error);
    return NextResponse.json({ error: 'Failed to fetch menu categories' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const { name } = await request.json();
    console.log('Creating category:', name);

    if (!name || !name.trim()) {
      return NextResponse.json({ error: 'Name is required' }, { status: 400 });
    }

    const result = await query(
      'INSERT INTO menu_category (name, created_at, updated_at) VALUES ($1, NOW(), NOW()) RETURNING id, name, created_at, updated_at',
      [name.trim()]
    );
    
    console.log('Category created successfully:', result[0]);
    return NextResponse.json(result[0], { status: 201 });
  } catch (error) {
    console.error('Error creating menu category:', error);
    return NextResponse.json({ 
      error: `Failed to create menu category: ${error instanceof Error ? error.message : 'Unknown error'}` 
    }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const { id, name } = await request.json();
    console.log('Updating category:', id, 'with name:', name);

    if (!id || !name || !name.trim()) {
      return NextResponse.json({ error: 'ID and Name are required' }, { status: 400 });
    }

    const result = await query(
      'UPDATE menu_category SET name = $1, updated_at = NOW() WHERE id = $2 RETURNING id, name, created_at, updated_at',
      [name.trim(), id]
    );
    
    if (result.length === 0) {
      return NextResponse.json({ error: 'Category not found' }, { status: 404 });
    }
    
    console.log('Category updated successfully:', result[0]);
    return NextResponse.json(result[0]);
  } catch (error) {
    console.error('Error updating menu category:', error);
    return NextResponse.json({ 
      error: `Failed to update menu category: ${error instanceof Error ? error.message : 'Unknown error'}` 
    }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const { id } = await request.json();
    console.log('Deleting category:', id);

    if (!id) {
      return NextResponse.json({ error: 'ID is required' }, { status: 400 });
    }

    const result = await query(
      'DELETE FROM menu_category WHERE id = $1 RETURNING id',
      [id]
    );
    
    if (result.length === 0) {
      return NextResponse.json({ error: 'Category not found' }, { status: 404 });
    }
    
    console.log('Category deleted successfully:', result[0]);
    return NextResponse.json({ message: 'Category deleted successfully', id: result[0].id });
  } catch (error) {
    console.error('Error deleting menu category:', error);
    return NextResponse.json({ 
      error: `Failed to delete menu category: ${error instanceof Error ? error.message : 'Unknown error'}` 
    }, { status: 500 });
  }
}
