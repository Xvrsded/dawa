import { NextResponse } from 'next/server';

export async function GET() {
  try {
    const data: unknown[] = [];
    return NextResponse.json(data);
  } catch (error) {
    return NextResponse.json({ error: 'Failed to fetch transfer request items' }, { status: 500 });
  }
}

