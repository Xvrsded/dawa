import { NextRequest, NextResponse } from 'next/server';
import pool from '@/lib/db';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const username = searchParams.get('username');
    const email = searchParams.get('email');
    const ownerName = searchParams.get('ownerName');
    const waNumber = searchParams.get('waNumber');

    if (!username && !email && !ownerName && !waNumber) {
      return NextResponse.json(
        { error: 'Username, email, ownerName, or waNumber is required' },
        { status: 400 }
      );
    }

    const results = {
      userCheck: null as any,
      outletOwnerCheck: null as any,
      existingRelations: [] as any[]
    };

    // 1. Cek di tabel user (role = 'investor')
    if (username || email) {
      const userConditions = [];
      const userParams = [];
      let paramIndex = 1;

      if (username) {
        userConditions.push(`u.username = $${paramIndex}`);
        userParams.push(username);
        paramIndex++;
      }

      if (email) {
        userConditions.push(`u.email = $${paramIndex}`);
        userParams.push(email);
        paramIndex++;
      }

      const userQuery = `
        SELECT 
          u.id,
          u.username,
          u.full_name,
          u.email,
          u.phone,
          u.is_active,
          u.created_at,
          r.name as role_name
        FROM "user" u
        LEFT JOIN role r ON u.role_id = r.id
        WHERE (${userConditions.join(' OR ')}) 
        AND u.archived = false
        AND r.name = 'investor'
      `;

      const userResult = await pool.query(userQuery, userParams);
      
      if (userResult.rows.length > 0) {
        results.userCheck = {
          exists: true,
          user: userResult.rows[0]
        };

        // Cek relasi yang sudah ada dengan outlet
        const relationQuery = `
          SELECT 
            oo.id,
            oo.outlet_id,
            oo.owner_name,
            oo.wa_number,
            o.name as outlet_name,
            o.code as outlet_code
          FROM outlet_owner oo
          LEFT JOIN outlet o ON oo.outlet_id = o.id
          WHERE oo.archived = false
          AND (
            oo.owner_name = $1 OR
            oo.wa_number = $2
          )
        `;

        const relationResult = await pool.query(relationQuery, [
          userResult.rows[0].full_name,
          userResult.rows[0].phone
        ]);

        if (relationResult.rows.length > 0) {
          results.existingRelations = relationResult.rows;
        }
      } else {
        results.userCheck = {
          exists: false,
          user: null
        };
      }
    }

    // 2. Cek di tabel outlet_owner
    if (ownerName || waNumber) {
      const ownerConditions = [];
      const ownerParams = [];
      let paramIndex = 1;

      if (ownerName) {
        ownerConditions.push(`owner_name = $${paramIndex}`);
        ownerParams.push(ownerName);
        paramIndex++;
      }

      if (waNumber) {
        ownerConditions.push(`wa_number = $${paramIndex}`);
        ownerParams.push(waNumber);
        paramIndex++;
      }

      const ownerQuery = `
        SELECT 
          oo.id,
          oo.outlet_id,
          oo.owner_name,
          oo.wa_number,
          oo.created_at,
          o.name as outlet_name,
          o.code as outlet_code
        FROM outlet_owner oo
        LEFT JOIN outlet o ON oo.outlet_id = o.id
        WHERE (${ownerConditions.join(' OR ')}) 
        AND oo.archived = false
      `;

      const ownerResult = await pool.query(ownerQuery, ownerParams);
      
      if (ownerResult.rows.length > 0) {
        results.outletOwnerCheck = {
          exists: true,
          owners: ownerResult.rows
        };
      } else {
        results.outletOwnerCheck = {
          exists: false,
          owners: []
        };
      }
    }

    // 3. Tentukan action yang harus dilakukan
    let action = 'create_new';
    let existingData = null;

    if (results.userCheck?.exists) {
      if (results.existingRelations.length > 0) {
        action = 'relate_existing';
        existingData = {
          user: results.userCheck.user,
          relations: results.existingRelations
        };
      } else {
        action = 'create_relation';
        existingData = {
          user: results.userCheck.user
        };
      }
    } else if (results.outletOwnerCheck?.exists) {
      action = 'create_user_from_owner';
      existingData = {
        owners: results.outletOwnerCheck.owners
      };
    }

    return NextResponse.json({
      success: true,
      action,
      data: results,
      existingData,
      message: {
        userCheck: results.userCheck?.exists ? `User ${results.userCheck.user.username} already exists` : 'User not found',
        outletOwnerCheck: results.outletOwnerCheck?.exists ? `Found ${results.outletOwnerCheck.owners.length} existing owner records` : 'Owner records not found',
        relations: results.existingRelations.length > 0 ? `Found ${results.existingRelations.length} existing relations` : 'No existing relations'
      }
    });

  } catch (error) {
    console.error('Error checking existing user/owner:', error);
    return NextResponse.json(
      { 
        success: false,
        error: 'Internal server error',
        details: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    );
  }
}
