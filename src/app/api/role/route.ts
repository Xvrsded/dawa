import { NextResponse } from 'next/server';
import { query } from '@/lib/db';

interface Role {
  id: string;
  name: string;
  created_at: string;
  updated_at: string;
}

export async function GET() {
  try {
    console.log('Fetching roles from database...');
    const result = await query(
      'SELECT id, name, created_at, updated_at FROM role ORDER BY created_at DESC'
    );
    console.log('Successfully fetched', result.length, 'roles');
    return NextResponse.json(result);
  } catch (error) {
    console.error('Error fetching roles:', error);
    return NextResponse.json({ error: 'Failed to fetch roles' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const { name } = await request.json();
    console.log('Creating role:', name);

    if (!name || !name.trim()) {
      return NextResponse.json({ error: 'Name is required' }, { status: 400 });
    }

    const result = await query(
      'INSERT INTO role (name, created_at, updated_at) VALUES ($1, NOW(), NOW()) RETURNING id, name, created_at, updated_at',
      [name.trim()]
    );
    
    console.log('Role created successfully:', result[0]);
    return NextResponse.json(result[0], { status: 201 });
  } catch (error) {
    console.error('Error creating role:', error);
    return NextResponse.json({ 
      error: `Failed to create role: ${error instanceof Error ? error.message : 'Unknown error'}` 
    }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const { id, name } = await request.json();
    console.log('Updating role:', id);

    if (!id || !name || !name.trim()) {
      return NextResponse.json({ error: 'ID and Name are required' }, { status: 400 });
    }

    const result = await query(
      'UPDATE role SET name = $1, updated_at = NOW() WHERE id = $2 RETURNING id, name, created_at, updated_at',
      [name.trim(), id]
    );
    
    if (result.length === 0) {
      return NextResponse.json({ error: 'Role not found' }, { status: 404 });
    }
    
    console.log('Role updated successfully:', result[0]);
    return NextResponse.json(result[0]);
  } catch (error) {
    console.error('Error updating role:', error);
    return NextResponse.json({ 
      error: `Failed to update role: ${error instanceof Error ? error.message : 'Unknown error'}` 
    }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const { id } = await request.json();
    console.log('Deleting role:', id);

    if (!id) {
      return NextResponse.json({ error: 'ID is required' }, { status: 400 });
    }

    const result = await query(
      'DELETE FROM role WHERE id = $1 RETURNING id',
      [id]
    );
    
    if (result.length === 0) {
      return NextResponse.json({ error: 'Role not found' }, { status: 404 });
    }
    
    console.log('Role deleted successfully:', result[0]);
    return NextResponse.json({ message: 'Role deleted successfully', id: result[0].id });
  } catch (error) {
    console.error('Error deleting role:', error);
    return NextResponse.json({ 
      error: `Failed to delete role: ${error instanceof Error ? error.message : 'Unknown error'}` 
    }, { status: 500 });
  }
}