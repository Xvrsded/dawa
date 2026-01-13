import { NextResponse } from 'next/server';
import { query } from '@/lib/db';

interface Technician {
  id: string;
  full_name: string;
  wa_number: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export async function GET() {
  try {
    console.log('Fetching technicians from database...');
    const result = await query(
      'SELECT id, full_name, wa_number, is_active, created_at, updated_at FROM technician ORDER BY created_at DESC'
    );
    console.log('Successfully fetched', result.length, 'technicians');
    return NextResponse.json(result);
  } catch (error) {
    console.error('Error fetching technicians:', error);
    return NextResponse.json({ error: 'Failed to fetch technicians' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const { full_name, wa_number, is_active } = await request.json();
    console.log('Creating technician:', full_name);

    if (!full_name || !full_name.trim()) {
      return NextResponse.json({ error: 'Full name is required' }, { status: 400 });
    }

    const result = await query(
      'INSERT INTO technician (full_name, wa_number, is_active, created_at, updated_at) VALUES ($1, $2, $3, NOW(), NOW()) RETURNING id, full_name, wa_number, is_active, created_at, updated_at',
      [full_name.trim(), wa_number || null, is_active !== undefined ? is_active : true]
    );
    
    console.log('Technician created successfully:', result[0]);
    return NextResponse.json(result[0], { status: 201 });
  } catch (error) {
    console.error('Error creating technician:', error);
    return NextResponse.json({ 
      error: `Failed to create technician: ${error instanceof Error ? error.message : 'Unknown error'}` 
    }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const { id, full_name, wa_number, is_active } = await request.json();
    console.log('Updating technician:', id);

    if (!id || !full_name || !full_name.trim()) {
      return NextResponse.json({ error: 'ID and Full name are required' }, { status: 400 });
    }

    const result = await query(
      'UPDATE technician SET full_name = $1, wa_number = $2, is_active = $3, updated_at = NOW() WHERE id = $4 RETURNING id, full_name, wa_number, is_active, created_at, updated_at',
      [full_name.trim(), wa_number || null, is_active !== undefined ? is_active : true, id]
    );
    
    if (result.length === 0) {
      return NextResponse.json({ error: 'Technician not found' }, { status: 404 });
    }
    
    console.log('Technician updated successfully:', result[0]);
    return NextResponse.json(result[0]);
  } catch (error) {
    console.error('Error updating technician:', error);
    return NextResponse.json({ 
      error: `Failed to update technician: ${error instanceof Error ? error.message : 'Unknown error'}` 
    }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const { id } = await request.json();
    console.log('Deleting technician:', id);

    if (!id) {
      return NextResponse.json({ error: 'ID is required' }, { status: 400 });
    }

    const result = await query(
      'DELETE FROM technician WHERE id = $1 RETURNING id',
      [id]
    );
    
    if (result.length === 0) {
      return NextResponse.json({ error: 'Technician not found' }, { status: 404 });
    }
    
    console.log('Technician deleted successfully:', result[0]);
    return NextResponse.json({ message: 'Technician deleted successfully', id: result[0].id });
  } catch (error) {
    console.error('Error deleting technician:', error);
    return NextResponse.json({ 
      error: `Failed to delete technician: ${error instanceof Error ? error.message : 'Unknown error'}` 
    }, { status: 500 });
  }
}