import { NextResponse } from 'next/server';
import { query } from '@/lib/db';

interface MaintenanceJob {
  id: string;
  outlet_id: string | null;
  requested_at: string | null;
  title: string | null;
  description: string | null;
  priority: string | null;
  status: string | null;
  assigned_at: string | null;
  completed_at: string | null;
  resolution_note: string | null;
  created_at: string;
  updated_at: string;
  outlet_name?: string;
}

export async function GET() {
  try {
    console.log('Fetching maintenance jobs from database...');
    const result = await query(`
      SELECT 
        mj.id,
        mj.outlet_id,
        mj.requested_at,
        mj.title,
        mj.description,
        mj.priority,
        mj.status,
        mj.assigned_at,
        mj.completed_at,
        mj.resolution_note,
        mj.created_at,
        mj.updated_at,
        o.name as outlet_name

      FROM maintenance_job mj
      LEFT JOIN outlet o ON mj.outlet_id = o.id
      ORDER BY mj.created_at DESC
    `);
    console.log('Successfully fetched', result.length, 'maintenance jobs');
    return NextResponse.json(result);
  } catch (error) {
    console.error('Error fetching maintenance jobs:', error);
    return NextResponse.json({ error: 'Failed to fetch maintenance jobs' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const { outlet_id, requested_at, title, description, priority, status, assigned_at, completed_at, resolution_note } = await request.json();

    console.log('Creating maintenance job:', title);

    const result = await query(
      'INSERT INTO maintenance_job (outlet_id, requested_at, title, description, priority, status, assigned_at, completed_at, resolution_note, created_at, updated_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, NOW(), NOW()) RETURNING id, outlet_id, requested_at, title, description, priority, status, assigned_at, completed_at, resolution_note, created_at, updated_at',
      [outlet_id || null, requested_at || null, title || null, description || null, priority || null, status || null, assigned_at || null, completed_at || null, resolution_note || null]
    );

    console.log('Maintenance job created successfully:', result[0]);
    return NextResponse.json(result[0], { status: 201 });
  } catch (error) {
    console.error('Error creating maintenance job:', error);
    return NextResponse.json({ 
      error: `Failed to create maintenance job: ${error instanceof Error ? error.message : 'Unknown error'}` 
    }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const { id, outlet_id, requested_at, title, description, priority, status, assigned_at, completed_at, resolution_note } = await request.json();

    console.log('Updating maintenance job:', id);

    if (!id) {
      return NextResponse.json({ error: 'ID is required' }, { status: 400 });
    }

    const result = await query(
      'UPDATE maintenance_job SET outlet_id = $1, requested_at = $2, title = $3, description = $4, priority = $5, status = $6, assigned_at = $7, completed_at = $8, resolution_note = $9, updated_at = NOW() WHERE id = $10 RETURNING id, outlet_id, requested_at, title, description, priority, status, assigned_at, completed_at, resolution_note, created_at, updated_at',
      [outlet_id || null, requested_at || null, title || null, description || null, priority || null, status || null, assigned_at || null, completed_at || null, resolution_note || null, id]
    );

    if (result.length === 0) {
      return NextResponse.json({ error: 'Maintenance job not found' }, { status: 404 });
    }
    
    console.log('Maintenance job updated successfully:', result[0]);
    return NextResponse.json(result[0]);
  } catch (error) {
    console.error('Error updating maintenance job:', error);
    return NextResponse.json({ 
      error: `Failed to update maintenance job: ${error instanceof Error ? error.message : 'Unknown error'}` 
    }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const { id } = await request.json();
    console.log('Deleting maintenance job:', id);

    if (!id) {
      return NextResponse.json({ error: 'ID is required' }, { status: 400 });
    }

    const result = await query(
      'DELETE FROM maintenance_job WHERE id = $1 RETURNING id',
      [id]
    );
    
    if (result.length === 0) {
      return NextResponse.json({ error: 'Maintenance job not found' }, { status: 404 });
    }
    
    console.log('Maintenance job deleted successfully:', result[0]);
    return NextResponse.json({ message: 'Maintenance job deleted successfully', id: result[0].id });
  } catch (error) {
    console.error('Error deleting maintenance job:', error);
    return NextResponse.json({ 
      error: `Failed to delete maintenance job: ${error instanceof Error ? error.message : 'Unknown error'}` 
    }, { status: 500 });
  }
}