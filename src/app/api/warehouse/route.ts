import { NextResponse } from 'next/server';
import { query } from '@/lib/db';

interface Warehouse {
  id: string;
  name: string;
  address: string | null;
  created_at: string;
  updated_at: string;
}

export async function GET() {
  try {
    console.log('Fetching warehouses from database...');
    const result = await query(
      'SELECT id, name, address, created_at, updated_at FROM warehouse ORDER BY created_at DESC'
    );
    console.log('Successfully fetched', result.length, 'warehouses');
    return NextResponse.json(result);
  } catch (error) {
    console.error('Error fetching warehouses:', error);
    return NextResponse.json({ error: 'Failed to fetch warehouses' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const { name, address } = await request.json();
    console.log('Creating warehouse:', name);

    if (!name || !name.trim()) {
      return NextResponse.json({ error: 'Name is required' }, { status: 400 });
    }

    const result = await query(
      'INSERT INTO warehouse (name, address, created_at, updated_at) VALUES ($1, $2, NOW(), NOW()) RETURNING id, name, address, created_at, updated_at',
      [name.trim(), address || null]
    );
    
    console.log('Warehouse created successfully:', result[0]);
    return NextResponse.json(result[0], { status: 201 });
  } catch (error) {
    console.error('Error creating warehouse:', error);
    return NextResponse.json({ 
      error: `Failed to create warehouse: ${error instanceof Error ? error.message : 'Unknown error'}` 
    }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const { id, name, address } = await request.json();
    console.log('Updating warehouse:', id);

    if (!id || !name || !name.trim()) {
      return NextResponse.json({ error: 'ID and Name are required' }, { status: 400 });
    }

    const result = await query(
      'UPDATE warehouse SET name = $1, address = $2, updated_at = NOW() WHERE id = $3 RETURNING id, name, address, created_at, updated_at',
      [name.trim(), address || null, id]
    );
    
    if (result.length === 0) {
      return NextResponse.json({ error: 'Warehouse not found' }, { status: 404 });
    }
    
    console.log('Warehouse updated successfully:', result[0]);
    return NextResponse.json(result[0]);
  } catch (error) {
    console.error('Error updating warehouse:', error);
    return NextResponse.json({ 
      error: `Failed to update warehouse: ${error instanceof Error ? error.message : 'Unknown error'}` 
    }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const { id } = await request.json();
    console.log('Deleting warehouse:', id);

    if (!id) {
      return NextResponse.json({ error: 'ID is required' }, { status: 400 });
    }

    const result = await query(
      'DELETE FROM warehouse WHERE id = $1 RETURNING id',
      [id]
    );
    
    if (result.length === 0) {
      return NextResponse.json({ error: 'Warehouse not found' }, { status: 404 });
    }
    
    console.log('Warehouse deleted successfully:', result[0]);
    return NextResponse.json({ message: 'Warehouse deleted successfully', id: result[0].id });
  } catch (error) {
    console.error('Error deleting warehouse:', error);
    return NextResponse.json({ 
      error: `Failed to delete warehouse: ${error instanceof Error ? error.message : 'Unknown error'}` 
    }, { status: 500 });
  }
}
