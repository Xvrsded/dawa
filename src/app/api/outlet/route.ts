import { NextRequest, NextResponse } from 'next/server';
import pool from '@/lib/db';
import bcrypt from 'bcrypt';

// Helper function to process investor data
async function processInvestorData(client: any, processedOwners: any[], outletId: string) {
  const investorRoleQuery = `SELECT id FROM role WHERE LOWER(name) = LOWER('investor')`;
  const roleResult = await client.query(investorRoleQuery);
  const investorRoleId = roleResult.rows[0]?.id;
  
  if (!investorRoleId) {
    throw new Error('Investor role not found');
  }

  for (const owner of processedOwners) {
    if (owner.mode === 'create') {
      // Handle create logic
      let userId = null;
      
      if (owner.action === 'create_new') {
        // Create new user
        const createUserQuery = `
          INSERT INTO "user" (role_id, username, full_name, email, phone, password, is_active, created_at, updated_at)
          VALUES ($1, $2, $3, $4, $5, $6, $7, NOW(), NOW())
          RETURNING id
        `;
        // Hash password using bcrypt
        const hashedPassword = await bcrypt.hash(owner.ownerData.password, 12);
        const userResult = await client.query(createUserQuery, [
          investorRoleId,
          owner.ownerData.username,
          owner.ownerData.name,
          owner.ownerData.email,
          owner.ownerData.waNumber,
          hashedPassword,
          true
        ]);
        userId = userResult.rows[0].id;
      } else if (owner.action === 'create_user_from_owner') {
        // Create user from existing outlet_owner
        const existingOwner = owner.existingData.owners[0];
        const createUserQuery = `
          INSERT INTO "user" (role_id, username, full_name, email, phone, password, is_active, created_at, updated_at)
          VALUES ($1, $2, $3, $4, $5, $6, $7, NOW(), NOW())
          RETURNING id
        `;
        // Use default password and hash it
        const defaultPassword = 'P@ssword!1';
        const hashedPassword = await bcrypt.hash(defaultPassword, 12);
        const userResult = await client.query(createUserQuery, [
          investorRoleId,
          existingOwner.owner_name.toLowerCase().replace(/\s+/g, '_'),
          existingOwner.owner_name,
          null,
          existingOwner.wa_number,
          hashedPassword,
          true
        ]);
        userId = userResult.rows[0].id;
      }
      
      // Create investor record
      if (userId) {
        const createInvestorQuery = `
          INSERT INTO investor (code, user_id, created_at, archived, updated_at)
          VALUES ($1, $2, NOW(), FALSE, NOW())
          ON CONFLICT (code) DO UPDATE
          SET archived = FALSE,
              updated_at = NOW()
          RETURNING id
        `;
        const investorResult = await client.query(createInvestorQuery, [
          owner.investorCode,
          userId
        ]);
        const investorId = investorResult.rows[0].id;
        
        // Create outlet_owner relation
        const createOutletOwnerQuery = `
          INSERT INTO outlet_owner (investor_id, outlet_id, owner_name, wa_number, created_at, archived, updated_at)
          VALUES ($1, $2, $3, $4, NOW(), FALSE, NOW())
        `;
        await client.query(createOutletOwnerQuery, [
          investorId,
          outletId,
          owner.ownerData.name,
          owner.ownerData.waNumber
        ]);
      }
    } else if (owner.mode === 'relate_only') {
      // Handle relate_only logic - just create outlet_owner relation without updating user
      const existingUser = owner.userData;
      
      // Validate existingUser
      if (!existingUser) {
        console.error('Error: existingUser is null for investor:', owner.investorCode);
        throw new Error(`User data is required for investor ${owner.investorCode}`);
      }
      
      // Find or create investor record for this user
      let investorId = null;
      const findInvestorQuery = `
        SELECT id FROM investor WHERE user_id = $1 AND archived = FALSE
      `;
      const investorResult = await client.query(findInvestorQuery, [existingUser.id]);
      
      if (investorResult.rows.length > 0) {
        investorId = investorResult.rows[0].id;
        const checkRelationQuery = `
          SELECT id FROM outlet_owner WHERE investor_id = $1 AND outlet_id = $2 AND archived = FALSE
        `;
        const relationResult = await client.query(checkRelationQuery, [investorId, outletId]);
        
        if (relationResult.rows.length === 0) {
          // Create new outlet_owner relation
          const createOutletOwnerQuery = `
            INSERT INTO outlet_owner (investor_id, outlet_id, owner_name, wa_number, created_at, archived, updated_at)
            VALUES ($1, $2, $3, $4, NOW(), FALSE, NOW())
          `;
          await client.query(createOutletOwnerQuery, [
            investorId,
            outletId,
            existingUser.full_name,
            existingUser.phone
          ]);
        }
      } else {
        // Create investor record if it doesn't exist
        if (!existingUser.id) {
          console.error('Error: existingUser.id is null for investor:', owner.investorCode);
          throw new Error(`User ID is required for investor ${owner.investorCode}`);
        }
        
        const createInvestorQuery = `
          INSERT INTO investor (user_id, code, created_at, updated_at, archived)
          VALUES ($1, $2, NOW(), NOW(), FALSE)
          ON CONFLICT (code) DO UPDATE
          SET archived = FALSE,
              updated_at = NOW()
          RETURNING id
        `;
        const investorResult = await client.query(createInvestorQuery, [
          existingUser.id,
          owner.investorCode
        ]);
        const investorId = investorResult.rows[0].id;
        
        // Create outlet_owner relation
        const createOutletOwnerQuery = `
          INSERT INTO outlet_owner (investor_id, outlet_id, owner_name, wa_number, created_at, archived, updated_at)
          VALUES ($1, $2, $3, $4, NOW(), FALSE, NOW())
        `;
        await client.query(createOutletOwnerQuery, [
          investorId,
          outletId,
          existingUser.full_name,
          existingUser.phone
        ]);
      }
    } else if (owner.mode === 'update') {
      // Handle update logic - just create/update outlet_owner relation
      const existingUser = owner.userData;
      
      // Validate existingUser
      if (!existingUser) {
        console.error('Error: existingUser is null for investor:', owner.investorCode);
        throw new Error(`User data is required for investor ${owner.investorCode}`);
      }
      
      // Check if there are actual changes to process
      if (owner.updatedData) {
        // Update user data if there are changes
        const { name, username, email, waNumber, password } = owner.updatedData;
        
        // Build update query dynamically based on what changed
        const updateFields = [];
        const updateValues = [];
        let paramIndex = 1;
        
        if (username && username !== existingUser.username) {
          updateFields.push(`username = $${paramIndex++}`);
          updateValues.push(username);
        }
        
        if (name && name !== existingUser.full_name) {
          updateFields.push(`full_name = $${paramIndex++}`);
          updateValues.push(name);
        }
        
        if (email && email !== existingUser.email) {
          updateFields.push(`email = $${paramIndex++}`);
          updateValues.push(email);
        }
        
        if (waNumber && waNumber !== existingUser.phone) {
          updateFields.push(`phone = $${paramIndex++}`);
          updateValues.push(waNumber);
        }
        
        if (password && password.trim() !== '') {
          updateFields.push(`password = $${paramIndex++}`);
          const hashedPassword = await bcrypt.hash(password, 12);
          updateValues.push(hashedPassword);
        }
        
        // Execute update if there are fields to update
        if (updateFields.length > 0) {
          updateFields.push(`updated_at = NOW()`);
          const updateUserQuery = `
            UPDATE "user" 
            SET ${updateFields.join(', ')}
            WHERE id = $${paramIndex}
          `;
          updateValues.push(existingUser.id);
          await client.query(updateUserQuery, updateValues);
        }
      }
      
      // Find investor record for this user
      const findInvestorQuery = `
        SELECT id FROM investor WHERE user_id = $1 AND archived = FALSE
      `;
      const investorResult = await client.query(findInvestorQuery, [existingUser.id]);
      
      if (investorResult.rows.length > 0) {
        const investorId = investorResult.rows[0].id;
        
        // Check if outlet_owner relation already exists
        const checkRelationQuery = `
          SELECT id FROM outlet_owner WHERE investor_id = $1 AND outlet_id = $2 AND archived = FALSE
        `;
        const relationResult = await client.query(checkRelationQuery, [investorId, outletId]);
        
        if (relationResult.rows.length === 0) {
          // Create new outlet_owner relation
          const createOutletOwnerQuery = `
            INSERT INTO outlet_owner (investor_id, outlet_id, owner_name, wa_number, created_at, archived, updated_at)
            VALUES ($1, $2, $3, $4, NOW(), FALSE, NOW())
          `;
          await client.query(createOutletOwnerQuery, [
            investorId,
            outletId,
            existingUser.full_name,
            existingUser.phone
          ]);
        }
      } else {
        // Create investor record if it doesn't exist
        if (!existingUser.id) {
          console.error('Error: existingUser.id is null for investor:', owner.investorCode);
          throw new Error(`User ID is required for investor ${owner.investorCode}`);
        }
        
        const createInvestorQuery = `
          INSERT INTO investor (user_id, code, created_at, updated_at, archived)
          VALUES ($1, $2, NOW(), NOW(), FALSE)
          ON CONFLICT (code) DO UPDATE
          SET archived = FALSE,
              updated_at = NOW()
          RETURNING id
        `;
        const investorResult = await client.query(createInvestorQuery, [
          existingUser.id,
          owner.investorCode
        ]);
        const investorId = investorResult.rows[0].id;
        
        // Create outlet_owner relation
        const createOutletOwnerQuery = `
          INSERT INTO outlet_owner (investor_id, outlet_id, owner_name, wa_number, created_at, archived, updated_at)
          VALUES ($1, $2, $3, $4, NOW(), FALSE, NOW())
        `;
        await client.query(createOutletOwnerQuery, [
          investorId,
          outletId,
          existingUser.full_name,
          existingUser.phone
        ]);
      }
    }
  }
}

// Helper function to safely parse and validate coordinates
function parseCoordinate(value: any, type: 'latitude' | 'longitude'): number | null {
  if (value === null || value === undefined || value === '') {
    return null;
  }

  // Convert to string first, then parse
  const strValue = String(value).trim();
  if (!strValue) return null;

  // Try to parse as float
  const parsed = parseFloat(strValue);

  // Check if it's a valid number
  if (isNaN(parsed) || !isFinite(parsed)) {
    return null;
  }

  // Validate range
  if (type === 'latitude') {
    // Latitude must be between -90 and 90
    if (parsed < -90 || parsed > 90) {
      console.warn(`Invalid latitude value: ${parsed}. Must be between -90 and 90.`);
      return null;
    }
  } else {
    // Longitude must be between -180 and 180
    if (parsed < -180 || parsed > 180) {
      console.warn(`Invalid longitude value: ${parsed}. Must be between -180 and 180.`);
      return null;
    }
  }

  // Round to 8 decimal places (sufficient precision for GPS coordinates)
  return Math.round(parsed * 100000000) / 100000000;
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '10');
    const offset = (page - 1) * limit;
    const search = searchParams.get('search');

    const includeArchived = searchParams.get('include_archived') === 'true';

    // Build query conditions
    let whereConditions: string[] = [];
    if (!includeArchived) {
      whereConditions.push('o.archived = FALSE');
    }

    let queryParams = [];
    let paramIndex = 1;

    if (search) {
      whereConditions.push(`(o.name ILIKE $${paramIndex} OR o.code ILIKE $${paramIndex})`);
      queryParams.push(`%${search}%`);
      paramIndex++;
    }

    const whereClause = whereConditions.length > 0 ? `WHERE ${whereConditions.join(' AND ')}` : '';

    // Query untuk mendapatkan data outlet
    const query = `
      SELECT 
        o.id,
        o.code,
        o.name,
        o.address,
        COALESCE(o.phone, MAX(ok.wa_number)) AS phone,
        o.mess_adress,
        o.latitude,
        o.longitude,
        o.gps_tolerance_meters,
        o.schedule_in,
        o.schedule_out,
        o.created_at,
        o.updated_at,
        t.full_name as technician_name,
        t.wa_number as technician_wa,
        COALESCE(string_agg(DISTINCT ok.full_name, ', ') FILTER (WHERE ok.full_name IS NOT NULL), '') AS keeper_names,
        COALESCE(string_agg(DISTINCT ok.wa_number, ', ') FILTER (WHERE ok.wa_number IS NOT NULL), '') AS keeper_was,
        COALESCE(string_agg(DISTINCT u.username, ', ') FILTER (WHERE u.username IS NOT NULL), '') AS keeper_usernames,
        COALESCE(string_agg(DISTINCT oo.owner_name, ', ') FILTER (WHERE oo.owner_name IS NOT NULL), '') AS owner_names,
        COALESCE(string_agg(DISTINCT oo.wa_number, ', ') FILTER (WHERE oo.wa_number IS NOT NULL), '') AS owner_was,
        COALESCE(string_agg(DISTINCT u_owner.username, ', ') FILTER (WHERE u_owner.username IS NOT NULL), '') AS owner_usernames,
        COALESCE(string_agg(DISTINCT u_owner.email, ', ') FILTER (WHERE u_owner.email IS NOT NULL), '') AS owner_emails,
        COALESCE(string_agg(DISTINCT i.code, ', ') FILTER (WHERE i.code IS NOT NULL), '') AS investor_codes,
        COALESCE(string_agg(DISTINCT i.id::text, ', ') FILTER (WHERE i.id IS NOT NULL), '') AS investor_ids,
        -- data akun penjaga utama (role 'penjaga outlet')
        MAX(u.id::text)       FILTER (WHERE LOWER(r.name) = LOWER('penjaga outlet')) AS keeper_account_user_id,
        MAX(u.username)       FILTER (WHERE LOWER(r.name) = LOWER('penjaga outlet')) AS keeper_account_username,
        MAX(u.full_name)      FILTER (WHERE LOWER(r.name) = LOWER('penjaga outlet')) AS keeper_account_full_name,
        MAX(u.email)          FILTER (WHERE LOWER(r.name) = LOWER('penjaga outlet')) AS keeper_account_email,
        MAX(u.phone)          FILTER (WHERE LOWER(r.name) = LOWER('penjaga outlet')) AS keeper_account_phone,
        bool_or(u.is_active)  FILTER (WHERE LOWER(r.name) = LOWER('penjaga outlet')) AS keeper_account_is_active
      FROM outlet o
      LEFT JOIN technician t ON o.technician_pic_id = t.id
      LEFT JOIN outlet_keeper ok ON ok.outlet_id = o.id AND ok.archived = FALSE
      LEFT JOIN "user" u ON ok.user_id = u.id
      LEFT JOIN role r ON u.role_id = r.id
      LEFT JOIN outlet_owner oo ON oo.outlet_id = o.id AND oo.archived = FALSE
      LEFT JOIN "user" u_owner ON u_owner.full_name = oo.owner_name AND u_owner.archived = FALSE
      LEFT JOIN role r_owner ON r_owner.id = u_owner.role_id AND LOWER(r_owner.name) = LOWER('investor')
      LEFT JOIN investor i ON i.user_id = u_owner.id AND i.archived = FALSE
      ${whereClause}
      GROUP BY o.id, o.code, o.name, o.address, o.mess_adress, o.latitude, o.longitude, o.gps_tolerance_meters, o.schedule_in, o.schedule_out, o.created_at, o.updated_at, t.full_name, t.wa_number
      ORDER BY o.created_at DESC
      LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
    `;

    queryParams.push(limit, offset);

    const result = await pool.query(query, queryParams);

    // Query untuk mendapatkan total count
    const countQuery = `
      SELECT COUNT(*) as total
      FROM outlet o
      LEFT JOIN technician t ON o.technician_pic_id = t.id
      ${whereClause}
    `;

    const countResult = await pool.query(countQuery, queryParams.slice(0, -2));
    const total = parseInt(countResult.rows[0]?.total || '0');

    return NextResponse.json({
      success: true,
      data: result.rows,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit)
      }
    });

  } catch (error) {
    console.error('Error fetching outlets:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to fetch outlets' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    const {
      code,
      name,
      address,
      phone,
      mess_adress,
      latitude,
      longitude,
      technician_pic_id,
      // bisa dikirim sebagai snake_case atau camelCase dari frontend
      schedule_in,
      schedule_out,
      scheduleIn,
      scheduleOut,
      // data tambahan dari UI untuk owner & keeper
      processedOwners,
      keeperDisplayName,
      keeperWa,
      keeperUsername,
      keeperFullName,
      keeperEmail,
      keeperPhone,
      keeperPassword,
    } = body as any;

    const finalScheduleIn = schedule_in ?? scheduleIn ?? null;
    const finalScheduleOut = schedule_out ?? scheduleOut ?? null;
    const finalTechnicianId = technician_pic_id || null;
    const finalCode = code || null;
    const finalMessAddress = mess_adress || null;

    // Parse and validate coordinates
    const finalLatitude = parseCoordinate(latitude, 'latitude');
    const finalLongitude = parseCoordinate(longitude, 'longitude');

    // Validate required fields
    if (!name) {
      return NextResponse.json(
        { success: false, error: 'Outlet name is required' },
        { status: 400 }
      );
    }

    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      // 1) Insert outlet utama
      const insertOutletQuery = `
        INSERT INTO outlet (
          code,
          name,
          address,
          phone,
          mess_adress,
          latitude,
          longitude,
          technician_pic_id,
          schedule_in,
          schedule_out,
          created_at,
          updated_at
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, NOW(), NOW())
        RETURNING id
      `;

      const result = await client.query(insertOutletQuery, [
        finalCode,
        name,
        address,
        phone,
        finalMessAddress,
        finalLatitude,
        finalLongitude,
        finalTechnicianId,
        finalScheduleIn,
        finalScheduleOut,
      ]);

      const outletId = result.rows[0]?.id as string;

      // 2) Process investor data using new helper function
      if (processedOwners && processedOwners.length > 0) {
        await processInvestorData(client, processedOwners, outletId);
      }

      // 3) Handle keeper account if provided
      if (keeperUsername && keeperPassword) {
        // Get keeper role
        const keeperRoleQuery = `SELECT id FROM role WHERE LOWER(name) = LOWER('penjaga outlet')`;
        const keeperRoleResult = await client.query(keeperRoleQuery);
        const keeperRoleId = keeperRoleResult.rows[0]?.id;
        
        if (keeperRoleId) {
          // Hash password
          const hashedPassword = await bcrypt.hash(keeperPassword, 12);
          
          // Create keeper user
          const createKeeperQuery = `
            INSERT INTO "user" (role_id, username, full_name, email, phone, password, is_active, created_at, updated_at)
            VALUES ($1, $2, $3, $4, $5, $6, $7, NOW(), NOW())
            RETURNING id
          `;
          const keeperResult = await client.query(createKeeperQuery, [
            keeperRoleId,
            keeperUsername,
            keeperFullName || keeperDisplayName,
            keeperEmail,
            keeperPhone || keeperWa,
            hashedPassword,
            true
          ]);
          
          const keeperUserId = keeperResult.rows[0].id;
          
          // Create outlet_keeper relation
          const createKeeperRelationQuery = `
            INSERT INTO outlet_keeper (outlet_id, user_id, full_name, wa_number, created_at, archived)
            VALUES ($1, $2, $3, $4, NOW(), FALSE)
          `;
          await client.query(createKeeperRelationQuery, [
            outletId,
            keeperUserId,
            keeperFullName || keeperDisplayName,
            keeperPhone || keeperWa
          ]);
        }
      }

      await client.query('COMMIT');

      return NextResponse.json({
        success: true,
        message: 'Outlet created successfully',
        data: { id: outletId }
      });

    } catch (err) {
      try {
        await client.query('ROLLBACK');
      } catch { }
      console.error('Error creating outlet (transaction):', err);
      const errAny = err as any;
      const devMessage =
        errAny?.message ||
        errAny?.detail ||
        errAny?.code ||
        'Unknown error';
      return NextResponse.json(
        {
          success: false,
          error: 'Failed to create outlet',
          ...(process.env.NODE_ENV !== 'production' ? { detail: devMessage } : {}),
        },
        { status: 500 }
      );
    } finally {
      client.release();
    }
  } catch (error) {
    console.error('Error creating outlet:', error);
    const errAny = error as any;
    const devMessage =
      errAny?.message ||
      errAny?.detail ||
      errAny?.code ||
      'Unknown error';
    return NextResponse.json(
      {
        success: false,
        error: 'Failed to create outlet',
        ...(process.env.NODE_ENV !== 'production' ? { detail: devMessage } : {}),
      },
      { status: 500 }
    );
  }
}

export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();

    const {
      id,
      code,
      name,
      address,
      phone,
      mess_adress,
      latitude,
      longitude,
      technician_pic_id,
      schedule_in,
      schedule_out,
      // data tambahan dari UI untuk owner & keeper
      processedOwners,
      keeperDisplayName,
      keeperWa,
      keeperUsername,
      keeperFullName,
      keeperEmail,
      keeperPhone,
      keeperPassword,
    } = body as any;

    if (!id) {
      return NextResponse.json(
        { success: false, error: 'Outlet ID is required' },
        { status: 400 }
      );
    }

    // Parse and validate coordinates
    const finalLatitude = parseCoordinate(latitude, 'latitude');
    const finalLongitude = parseCoordinate(longitude, 'longitude');

    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      // 1) Update outlet utama
      const updateOutletQuery = `
        UPDATE outlet 
        SET 
          code = $1,
          name = $2,
          address = $3,
          phone = $4,
          mess_adress = $5,
          latitude = $6,
          longitude = $7,
          technician_pic_id = $8,
          schedule_in = $9,
          schedule_out = $10,
          updated_at = NOW()
        WHERE id = $11
      `;

      await client.query(updateOutletQuery, [
        code,
        name,
        address,
        phone,
        mess_adress,
        finalLatitude,
        finalLongitude,
        technician_pic_id,
        schedule_in,
        schedule_out,
        id,
      ]);

      // 2) Process investor data using new helper function
      if (processedOwners && processedOwners.length > 0) {
        await processInvestorData(client, processedOwners, id);
      }

      // 3) Handle keeper account if provided
      if (keeperUsername && keeperPassword) {
        // Get keeper role
        const keeperRoleQuery = `SELECT id FROM role WHERE LOWER(name) = LOWER('penjaga outlet')`;
        const keeperRoleResult = await client.query(keeperRoleQuery);
        const keeperRoleId = keeperRoleResult.rows[0]?.id;
        
        if (keeperRoleId) {
          // Hash password
          const hashedPassword = await bcrypt.hash(keeperPassword, 12);
          
          // Check if keeper user exists
          const existingKeeperQuery = `
            SELECT u.id FROM "user" u
            JOIN outlet_keeper ok ON ok.user_id = u.id
            WHERE ok.outlet_id = $1 AND ok.archived = FALSE
            LIMIT 1
          `;
          const existingKeeperResult = await client.query(existingKeeperQuery, [id]);
          
          if (existingKeeperResult.rows.length > 0) {
            // Update existing keeper
            const updateKeeperQuery = `
              UPDATE "user" 
              SET username = $1, full_name = $2, email = $3, phone = $4, password = $5, updated_at = NOW()
              WHERE id = $6
            `;
            await client.query(updateKeeperQuery, [
              keeperUsername,
              keeperFullName || keeperDisplayName,
              keeperEmail,
              keeperPhone || keeperWa,
              hashedPassword,
              existingKeeperResult.rows[0].id
            ]);
          } else {
            // Create new keeper user
            const createKeeperQuery = `
              INSERT INTO "user" (role_id, username, full_name, email, phone, password, is_active, created_at, updated_at)
              VALUES ($1, $2, $3, $4, $5, $6, $7, NOW(), NOW())
              RETURNING id
            `;
            const keeperResult = await client.query(createKeeperQuery, [
              keeperRoleId,
              keeperUsername,
              keeperFullName || keeperDisplayName,
              keeperEmail,
              keeperPhone || keeperWa,
              hashedPassword,
              true
            ]);
            
            const keeperUserId = keeperResult.rows[0].id;
            
            // Create outlet_keeper relation
            const createKeeperRelationQuery = `
              INSERT INTO outlet_keeper (outlet_id, user_id, full_name, wa_number, created_at, archived)
              VALUES ($1, $2, $3, $4, NOW(), FALSE)
            `;
            await client.query(createKeeperRelationQuery, [
              id,
              keeperUserId,
              keeperFullName || keeperDisplayName,
              keeperPhone || keeperWa
            ]);
          }
        }
      }

      await client.query('COMMIT');

      return NextResponse.json({
        success: true,
        message: 'Outlet updated successfully',
        data: { id }
      });

    } catch (err) {
      try {
        await client.query('ROLLBACK');
      } catch { }
      console.error('Error updating outlet (transaction):', err);
      const errAny = err as any;
      const devMessage =
        errAny?.message ||
        errAny?.detail ||
        errAny?.code ||
        'Unknown error';
      return NextResponse.json(
        {
          success: false,
          error: 'Failed to update outlet',
          ...(process.env.NODE_ENV !== 'production' ? { detail: devMessage } : {}),
        },
        { status: 500 }
      );
    } finally {
      client.release();
    }
  } catch (error) {
    console.error('Error updating outlet:', error);
    const errAny = error as any;
    const devMessage =
      errAny?.message ||
      errAny?.detail ||
      errAny?.code ||
      'Unknown error';
    return NextResponse.json(
      {
        success: false,
        error: 'Failed to update outlet',
        ...(process.env.NODE_ENV !== 'production' ? { detail: devMessage } : {}),
      },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json(
        { success: false, error: 'Outlet ID is required' },
        { status: 400 }
      );
    }

    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      // Soft delete relasi outlet_owner
      await client.query(
        'UPDATE outlet_owner SET archived = TRUE, updated_at = NOW() WHERE outlet_id = $1',
        [id]
      );

      // Soft delete relasi outlet_keeper
      await client.query(
        'UPDATE outlet_keeper SET archived = TRUE, updated_at = NOW() WHERE outlet_id = $1',
        [id]
      );

      // Soft delete outlet utama
      const result = await client.query(
        'UPDATE outlet SET archived = TRUE, updated_at = NOW() WHERE id = $1',
        [id]
      );

      if (result.rowCount === 0) {
        await client.query('ROLLBACK');
        return NextResponse.json(
          { success: false, error: 'Outlet not found' },
          { status: 404 }
        );
      }

      await client.query('COMMIT');

      return NextResponse.json({
        success: true,
        message: 'Outlet deleted successfully',
      });
    } catch (err) {
      try {
        await client.query('ROLLBACK');
      } catch { }
      console.error('Error deleting outlet (transaction):', err);
      return NextResponse.json(
        { success: false, error: 'Failed to delete outlet' },
        { status: 500 }
      );
    } finally {
      client.release();
    }
  } catch (error) {
    console.error('Error deleting outlet:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to delete outlet' },
      { status: 500 }
    );
  }
}