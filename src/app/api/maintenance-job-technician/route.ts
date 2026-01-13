import { NextResponse } from 'next/server';
import { query } from '@/lib/db';

interface MaintenanceJobTechnician {
  maintenance_job_id: string;
  technicians: {
    technician_id: string;
    technician_name: string;
  }[];
}

export async function GET() {
  try {
    console.log('Fetching maintenance job technicians from database...');

    const result = await query(
      `
      SELECT
        mjt.maintenance_job_id,
        COALESCE(
          JSON_AGG(
            JSON_BUILD_OBJECT(
              'technician_id', t.id,
              'technician_name', t.full_name
            )
          ) FILTER (WHERE t.id IS NOT NULL),
          '[]'::json
        ) AS technicians
      FROM maintenance_job_technician mjt
      LEFT JOIN technician t ON mjt.technician_id = t.id
      WHERE mjt.archived = FALSE
      GROUP BY mjt.maintenance_job_id
      `
    ) as MaintenanceJobTechnician[];

    console.log('Successfully fetched', result.length, 'maintenance job technician groups');
    return NextResponse.json(result);
  } catch (error) {
    console.error('Error fetching maintenance job technicians:', error);
    return NextResponse.json(
      { error: 'Failed to fetch maintenance job technicians' },
      { status: 500 }
    );
  }
}
