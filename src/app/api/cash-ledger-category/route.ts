import { NextResponse } from 'next/server';
import { query } from '@/lib/db';

interface CashLedgerCategory {
  id: string;
  name: string;
  type: string | null;
  created_at: string;
  updated_at: string;
}

export async function GET() {
  try {
    console.log('Fetching cash ledger categories from database...');
    const result = await query(
      'SELECT id, name, type, created_at, updated_at FROM cash_ledger_category ORDER BY created_at DESC'
    );
    console.log('Successfully fetched', result.length, 'cash ledger categories');
    return NextResponse.json(result);
  } catch (error) {
    console.error('Error fetching cash ledger categories:', error);
    return NextResponse.json({ error: 'Failed to fetch cash ledger categories' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const { name, type } = await request.json();
    console.log('Creating cash ledger category:', name);

    if (!name || !name.trim()) {
      return NextResponse.json({ error: 'Name is required' }, { status: 400 });
    }

    const result = await query(
      'INSERT INTO cash_ledger_category (name, type, created_at, updated_at) VALUES ($1, $2, NOW(), NOW()) RETURNING id, name, type, created_at, updated_at',
      [name.trim(), type || null]
    );
    
    console.log('Cash ledger category created successfully:', result[0]);
    return NextResponse.json(result[0], { status: 201 });
  } catch (error) {
    console.error('Error creating cash ledger category:', error);
    return NextResponse.json({ 
      error: `Failed to create cash ledger category: ${error instanceof Error ? error.message : 'Unknown error'}` 
    }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const { id, name, type } = await request.json();
    console.log('Updating cash ledger category:', id);

    if (!id || !name || !name.trim()) {
      return NextResponse.json({ error: 'ID and Name are required' }, { status: 400 });
    }

    const result = await query(
      'UPDATE cash_ledger_category SET name = $1, type = $2, updated_at = NOW() WHERE id = $3 RETURNING id, name, type, created_at, updated_at',
      [name.trim(), type || null, id]
    );
    
    if (result.length === 0) {
      return NextResponse.json({ error: 'Cash ledger category not found' }, { status: 404 });
    }
    
    console.log('Cash ledger category updated successfully:', result[0]);
    return NextResponse.json(result[0]);
  } catch (error) {
    console.error('Error updating cash ledger category:', error);
    return NextResponse.json({ 
      error: `Failed to update cash ledger category: ${error instanceof Error ? error.message : 'Unknown error'}` 
    }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const { id } = await request.json();
    console.log('Deleting cash ledger category:', id);

    if (!id) {
      return NextResponse.json({ error: 'ID is required' }, { status: 400 });
    }

    const result = await query(
      'DELETE FROM cash_ledger_category WHERE id = $1 RETURNING id',
      [id]
    );
    
    if (result.length === 0) {
      return NextResponse.json({ error: 'Cash ledger category not found' }, { status: 404 });
    }
    
    console.log('Cash ledger category deleted successfully:', result[0]);
    return NextResponse.json({ message: 'Cash ledger category deleted successfully', id: result[0].id });
  } catch (error) {
    console.error('Error deleting cash ledger category:', error);
    return NextResponse.json({ 
      error: `Failed to delete cash ledger category: ${error instanceof Error ? error.message : 'Unknown error'}` 
    }, { status: 500 });
  }
}