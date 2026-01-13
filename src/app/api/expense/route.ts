import { NextResponse } from 'next/server';
import { query } from '@/lib/db';

interface Expense {
  id: string;
  description: string | null;
  amount: number | null;
  incurred_at: string | null;
  created_at: string;
  updated_at: string;
}

export async function GET() {
  try {
    console.log('Fetching expenses from database...');
    const result = await query(
      'SELECT id, description, amount, incurred_at, created_at, updated_at FROM expense ORDER BY created_at DESC'
    );
    console.log('Successfully fetched', result.length, 'expenses');
    return NextResponse.json(result);
  } catch (error) {
    console.error('Error fetching expenses:', error);
    return NextResponse.json({ error: 'Failed to fetch expenses' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const { description, amount, incurred_at } = await request.json();
    console.log('Creating expense:', description);

    if (!amount || amount <= 0) {
      return NextResponse.json({ error: 'Amount is required and must be greater than 0' }, { status: 400 });
    }

    const result = await query(
      'INSERT INTO expense (description, amount, incurred_at, created_at, updated_at) VALUES ($1, $2, $3, NOW(), NOW()) RETURNING id, description, amount, incurred_at, created_at, updated_at',
      [description || null, amount, incurred_at || null]
    );
    
    console.log('Expense created successfully:', result[0]);
    return NextResponse.json(result[0], { status: 201 });
  } catch (error) {
    console.error('Error creating expense:', error);
    return NextResponse.json({ 
      error: `Failed to create expense: ${error instanceof Error ? error.message : 'Unknown error'}` 
    }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const { id, description, amount, incurred_at } = await request.json();
    console.log('Updating expense:', id);

    if (!id) {
      return NextResponse.json({ error: 'ID is required' }, { status: 400 });
    }

    if (!amount || amount <= 0) {
      return NextResponse.json({ error: 'Amount is required and must be greater than 0' }, { status: 400 });
    }

    const result = await query(
      'UPDATE expense SET description = $1, amount = $2, incurred_at = $3, updated_at = NOW() WHERE id = $4 RETURNING id, description, amount, incurred_at, created_at, updated_at',
      [description || null, amount, incurred_at || null, id]
    );
    
    if (result.length === 0) {
      return NextResponse.json({ error: 'Expense not found' }, { status: 404 });
    }
    
    console.log('Expense updated successfully:', result[0]);
    return NextResponse.json(result[0]);
  } catch (error) {
    console.error('Error updating expense:', error);
    return NextResponse.json({ 
      error: `Failed to update expense: ${error instanceof Error ? error.message : 'Unknown error'}` 
    }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const { id } = await request.json();
    console.log('Deleting expense:', id);

    if (!id) {
      return NextResponse.json({ error: 'ID is required' }, { status: 400 });
    }

    const result = await query(
      'DELETE FROM expense WHERE id = $1 RETURNING id',
      [id]
    );
    
    if (result.length === 0) {
      return NextResponse.json({ error: 'Expense not found' }, { status: 404 });
    }
    
    console.log('Expense deleted successfully:', result[0]);
    return NextResponse.json({ message: 'Expense deleted successfully', id: result[0].id });
  } catch (error) {
    console.error('Error deleting expense:', error);
    return NextResponse.json({ 
      error: `Failed to delete expense: ${error instanceof Error ? error.message : 'Unknown error'}` 
    }, { status: 500 });
  }
}