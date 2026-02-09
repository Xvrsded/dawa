import { NextRequest, NextResponse } from 'next/server';
import pool from '@/lib/db';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const username = searchParams.get('username');
    const email = searchParams.get('email');
    const ownerName = searchParams.get('ownerName');
    const waNumber = searchParams.get('waNumber');
    const code = searchParams.get('code');

    if (!username && !email && !ownerName && !waNumber && !code) {
      return NextResponse.json(
        { error: 'Username, email, ownerName, waNumber, or code is required' },
        { status: 400 }
      );
    }

    const results = {
      userCheck: null as any,
      outletOwnerCheck: null as any,
      existingRelations: [] as any[]
    };

    // Special case: if code is provided, find investor directly
    if (code) {
      const investorQuery = `
        SELECT 
          u.id,
          u.username,
          u.full_name,
          u.email,
          u.phone,
          u.is_active,
          r.name as role_name,
          i.code as investor_code
        FROM "user" u
        LEFT JOIN role r ON u.role_id = r.id
        LEFT JOIN investor i ON i.user_id = u.id
        WHERE i.code = $1 
        AND u.archived = false
        AND i.archived = false
        AND r.name = 'investor'
      `;

      const investorResult = await pool.query(investorQuery, [code]);
      
      if (investorResult.rows.length > 0) {
        const user = investorResult.rows[0];
        results.userCheck = {
          exists: true,
          user: user
        };

        // Cek relasi yang sudah ada dengan outlet
        const relationQuery = `
          SELECT 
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
          user.full_name,
          user.phone
        ]);

        if (relationResult.rows.length > 0) {
          results.existingRelations = relationResult.rows;
        }

        // Tentukan action
        let action = 'relate_existing';
        let existingData = null;

        if (results.existingRelations.length > 0) {
          action = 'relate_existing';
          existingData = {
            user: user,
            relations: results.existingRelations
          };
        } else {
          action = 'create_relation';
          existingData = {
            user: user
          };
        }

        return NextResponse.json({
          success: true,
          action,
          status: 'Update', // Data sudah ada di DB
          data: results,
          existingData,
          message: {
            userCheck: `Investor ${user.username} ditemukan`,
            status: 'Update',
            outletOwnerCheck: results.existingRelations.length > 0 ? `Ditemukan ${results.existingRelations.length} relasi outlet` : 'Tidak ada relasi outlet',
            relations: results.existingRelations.length > 0 ? `Ditemukan ${results.existingRelations.length} relasi outlet` : 'Tidak ada relasi outlet'
          }
        });
      } else {
        return NextResponse.json({
          success: true,
          action: 'create_new',
          status: 'Create',
          data: results,
          existingData: null,
          message: {
            userCheck: 'Data investor tidak ditemukan',
            status: 'Create',
            outletOwnerCheck: 'Data investor tidak ditemukan',
            relations: 'Tidak ada relasi'
          }
        });
      }
    }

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
          r.name as role_name
        FROM "user" u
        LEFT JOIN role r ON u.role_id = r.id
        WHERE (${userConditions.join(' OR ')}) 
        AND u.archived = false
        AND r.name = 'investor'
      `;

      const userResult = await pool.query(userQuery, userParams);
      
      if (userResult.rows.length > 0) {
        const user = userResult.rows[0];
        results.userCheck = {
          exists: true,
          user: user
        };

        // Cek relasi yang sudah ada dengan outlet
        const relationQuery = `
          SELECT 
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
          user.full_name,
          user.phone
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
          oo.outlet_id,
          oo.owner_name,
          oo.wa_number,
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
    let status = 'Create'; // Default untuk data baru
    let existingData = null;

    if (results.userCheck?.exists) {
      // Data user sudah ada di DB = Update
      status = 'Update';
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
      // Data owner ada tapi user belum ada = Create user baru
      status = 'Create';
      action = 'create_user_from_owner';
      existingData = {
        owners: results.outletOwnerCheck.owners
      };
    }

    return NextResponse.json({
      success: true,
      action,
      status,
      data: results,
      existingData,
      message: {
        userCheck: results.userCheck?.exists ? `User ${results.userCheck.user.username} ditemukan` : 'User tidak ditemukan',
        status: status,
        outletOwnerCheck: results.outletOwnerCheck?.exists ? `Ditemukan ${results.outletOwnerCheck.owners.length} data owner` : 'Data owner tidak ditemukan',
        relations: results.existingRelations.length > 0 ? `Ditemukan ${results.existingRelations.length} relasi outlet` : 'Tidak ada relasi outlet'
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
