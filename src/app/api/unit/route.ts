import { NextResponse } from 'next/server';
import { query } from '@/lib/db';

interface Unit {
  id: string;
  code: string;
  name: string;
  description: string | null;
  created_at: string;
  updated_at: string;
}

export async function GET() {
  try {
    console.log('Fetching units from database...');
    const result = await query(
      'SELECT id, code, name, description, created_at, updated_at FROM unit ORDER BY created_at DESC'
    );
    console.log('Successfully fetched', result.length, 'units');
    return NextResponse.json(result);
  } catch (error) {
    console.error('Error fetching units:', error);
    return NextResponse.json({ error: 'Failed to fetch units' }, { status: 500 });
  }
}