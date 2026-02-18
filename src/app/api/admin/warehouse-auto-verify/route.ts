import { NextRequest, NextResponse } from 'next/server';
import pool from '@/lib/db';
import { readAuthFromRequestPerUserAsync } from '@/lib/auth';

const SETTING_KEY = 'AUTO_VERIFIED_WAREHOUSE_SALE';

// GET - Ambil setting auto-verify
export async function GET(request: NextRequest) {
  try {
    // @ts-ignore
    const { user, error } = await readAuthFromRequestPerUserAsync(request);
    if (error || !user) {
      return NextResponse.json(
        { success: false, message: 'Unauthorized' },
        { status: 401 }
      );
    }

    const query = `
      SELECT 
        id,
        key,
        value,
        type,
        description,
        created_at,
        updated_at
      FROM setting
      WHERE key = $1 AND archived = FALSE
      LIMIT 1
    `;

    const result = await pool.query(query, [SETTING_KEY]);

    if (result.rows.length === 0) {
      // Setting belum ada, return default false
      return NextResponse.json({
        success: true,
        data: {
          key: SETTING_KEY,
          value: 'false',
          enabled: false,
          exists: false
        }
      });
    }

    const setting = result.rows[0];
    const enabled = setting.value?.toLowerCase() === 'true';

    return NextResponse.json({
      success: true,
      data: {
        ...setting,
        enabled
      }
    });

  } catch (error) {
    console.error('Error fetching auto-verify setting:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to fetch setting' },
      { status: 500 }
    );
  }
}

// PUT - Update setting auto-verify
export async function PUT(request: NextRequest) {
  try {
    // @ts-ignore
    const { user, error } = await readAuthFromRequestPerUserAsync(request);
    if (error || !user) {
      return NextResponse.json(
        { success: false, message: 'Unauthorized' },
        { status: 401 }
      );
    }

    const body = await request.json();
    const { enabled } = body;

    if (typeof enabled !== 'boolean') {
      return NextResponse.json(
        { success: false, error: 'enabled must be a boolean' },
        { status: 400 }
      );
    }

    const value = enabled ? 'true' : 'false';

    // Check if setting exists
    const checkQuery = `
      SELECT id FROM setting
      WHERE key = $1 AND archived = FALSE
      LIMIT 1
    `;
    const checkResult = await pool.query(checkQuery, [SETTING_KEY]);

    let result;
    if (checkResult.rows.length === 0) {
      // Insert new setting
      const insertQuery = `
        INSERT INTO setting (key, value, type, description, created_at, updated_at, archived)
        VALUES ($1, $2, $3, $4, NOW(), NOW(), FALSE)
        RETURNING id, key, value, type, description, created_at, updated_at
      `;
      result = await pool.query(insertQuery, [
        SETTING_KEY,
        value,
        'BOOLEAN',
        'Auto-verify warehouse sale transactions. If true, new transactions will be automatically verified. If false, transactions require manual verification.'
      ]);
    } else {
      // Update existing setting
      const updateQuery = `
        UPDATE setting
        SET value = $1, updated_at = NOW()
        WHERE key = $2 AND archived = FALSE
        RETURNING id, key, value, type, description, created_at, updated_at
      `;
      result = await pool.query(updateQuery, [value, SETTING_KEY]);
    }

    const setting = result.rows[0];

    return NextResponse.json({
      success: true,
      message: `Auto-verify ${enabled ? 'enabled' : 'disabled'} successfully`,
      data: {
        ...setting,
        enabled
      }
    });

  } catch (error) {
    console.error('Error updating auto-verify setting:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to update setting' },
      { status: 500 }
    );
  }
}
