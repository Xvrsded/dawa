import { NextRequest, NextResponse } from 'next/server';
import pool from '@/lib/db';
import bcrypt from 'bcrypt';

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
      ownerNames,
      ownerWas,
      ownerUsernames,
      ownerEmails,
      ownerPasswords,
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

      // 2) Insert outlet_owner jika ada data owner
      const ownerNamesArr: string[] = Array.isArray(ownerNames)
        ? ownerNames
        : [];
      const ownerWasArr: string[] = Array.isArray(ownerWas)
        ? ownerWas
        : [];

      if (ownerNamesArr.length > 0 || ownerWasArr.length > 0) {
        const maxLen = Math.max(ownerNamesArr.length, ownerWasArr.length);
        for (let i = 0; i < maxLen; i++) {
          const nameRaw = ownerNamesArr[i] ?? '';
          const waRaw = ownerWasArr[i] ?? '';
          const ownerName = String(nameRaw || '').trim();
          const ownerWa = String(waRaw || '').trim();
          if (!ownerName && !ownerWa) continue;

          await client.query(
            `INSERT INTO outlet_owner (id, outlet_id, owner_name, wa_number, created_at, updated_at, archived)
             VALUES (uuid_generate_v4(), $1, $2, $3, NOW(), NOW(), FALSE)`,
            [outletId, ownerName || null, ownerWa || null]
          );
        }
      }

      // 3) Buat akun user owner jika ada data username dan password
      const ownerUsernamesArr: string[] = Array.isArray(ownerUsernames)
        ? ownerUsernames
        : [];
      const ownerEmailsArr: string[] = Array.isArray(ownerEmails)
        ? ownerEmails
        : [];
      const ownerPasswordsArr: string[] = Array.isArray(ownerPasswords)
        ? ownerPasswords
        : [];

      if (ownerUsernamesArr.length > 0) {
        // Ambil role_id untuk role "investor" (wajib ada)
        const investorRoleRes = await client.query(
          `SELECT id FROM role WHERE LOWER(name) = LOWER('investor') LIMIT 1`
        );
        if (!investorRoleRes.rows[0]?.id) {
          throw new Error('Role "investor" tidak ditemukan di tabel role');
        }
        const investorRoleId = investorRoleRes.rows[0].id as string;

        for (let i = 0; i < Math.max(ownerUsernamesArr.length, ownerNamesArr.length); i++) {
          const username = ownerUsernamesArr[i]?.trim();
          const email = ownerEmailsArr[i]?.trim() || null;
          const password = ownerPasswordsArr[i]?.trim() || null;
          const ownerName = ownerNamesArr[i]?.trim() || null;
          const ownerWa = ownerWasArr[i]?.trim() || null;

          if (username && password && ownerName) {
            // Cek apakah user sudah ada based on username
            const existingOwnerUserRes = await client.query(
              `SELECT id FROM "user" WHERE username = $1`,
              [username]
            );

            if ((existingOwnerUserRes.rowCount || 0) === 0) {
              // User belum ada, buat baru
              const hashedPass = await bcrypt.hash(password, 10);

              await client.query(
                `INSERT INTO "user" (id, username, full_name, email, phone, password, role_id, is_active, created_at, updated_at)
                   VALUES (uuid_generate_v4(), $1, $2, $3, $4, $5, $6, TRUE, NOW(), NOW())`,
                [
                  username,
                  ownerName,
                  email,
                  ownerWa,
                  hashedPass,
                  investorRoleId,
                ]
              );
            }
          }
        }
      }

      // 4) (Opsional) Buat akun user penjaga jika data akun diisi
      let keeperUserId: string | null = null;
      const keeperUsernameFinal = keeperUsername ? String(keeperUsername).trim() : null;
      const keeperFullNameFinal = keeperFullName ? String(keeperFullName).trim() : null;
      const keeperEmailFinal = keeperEmail ? String(keeperEmail).trim() : null;
      const keeperPhoneFinal = keeperPhone ? String(keeperPhone).trim() : null;
      const keeperPasswordFinal = keeperPassword ? String(keeperPassword).trim() : null;

      if (keeperUsernameFinal) {
        // Ambil role_id untuk role "penjaga outlet" (wajib ada)
        const roleRes = await client.query(
          `SELECT id FROM role WHERE LOWER(name) = LOWER('penjaga outlet') LIMIT 1`
        );
        if (!roleRes.rows[0]?.id) {
          throw new Error('Role "penjaga outlet" tidak ditemukan di tabel role');
        }
        const keeperRoleId = roleRes.rows[0].id as string;

        // Cek apakah user sudah ada based on username
        const existingUserRes = await client.query(
          `SELECT id FROM "user" WHERE username = $1`,
          [keeperUsernameFinal]
        );

        if ((existingUserRes.rowCount || 0) > 0) {
          // User sudah ada, gunakan ID-nya (Link to existing user)
          keeperUserId = existingUserRes.rows[0].id;
        } else {
          // User belum ada, buat baru
          // Hash password sebelum disimpan ke tabel "user"
          const hashedPass = keeperPasswordFinal
            ? await bcrypt.hash(keeperPasswordFinal, 10)
            : await bcrypt.hash('', 10);

          const userRes = await client.query(
            `INSERT INTO "user" (id, username, full_name, email, phone, password, role_id, is_active, created_at, updated_at)
               VALUES (uuid_generate_v4(), $1, $2, $3, $4, $5, $6, TRUE, NOW(), NOW())
               RETURNING id`,
            [
              keeperUsernameFinal,
              keeperFullNameFinal,
              keeperEmailFinal,
              keeperPhoneFinal,
              hashedPass,
              keeperRoleId,
            ]
          );
          keeperUserId = userRes.rows[0]?.id ?? null;
        }
      }

      // 4) Insert outlet_keeper dan tautkan ke user penjaga jika ada
      const keeperNameFinal = keeperDisplayName
        ? String(keeperDisplayName).trim()
        : keeperFullNameFinal
          ? keeperFullNameFinal
          : null;
      const keeperWaFinal = keeperWa ? String(keeperWa).trim() : null;

      if (keeperNameFinal || keeperWaFinal || keeperUserId) {
        await client.query(
          `INSERT INTO outlet_keeper (id, outlet_id, user_id, full_name, wa_number, created_at, updated_at, archived)
           VALUES (uuid_generate_v4(), $1, $2, $3, $4, NOW(), NOW(), FALSE)`,
          [outletId, keeperUserId, keeperNameFinal, keeperWaFinal]
        );
      }

      await client.query('COMMIT');

      return NextResponse.json({
        success: true,
        data: { id: outletId },
        message: 'Outlet created successfully',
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
      // tambahan dari UI untuk multi-tabel
      ownerNames,
      ownerWas,
      ownerUsernames,
      ownerEmails,
      ownerPasswords,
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

      // 2) Sinkron outlet_owner: hapus owner lama lalu insert ulang dari form (jika ada data)
      const ownerNamesArr: string[] = Array.isArray(ownerNames)
        ? ownerNames
        : [];
      const ownerWasArr: string[] = Array.isArray(ownerWas)
        ? ownerWas
        : [];

      if (ownerNamesArr.length > 0 || ownerWasArr.length > 0) {
        await client.query(
          `DELETE FROM outlet_owner WHERE outlet_id = $1 AND archived = FALSE`,
          [id]
        );

        const maxLen = Math.max(ownerNamesArr.length, ownerWasArr.length);
        for (let i = 0; i < maxLen; i++) {
          const nameRaw = ownerNamesArr[i] ?? '';
          const waRaw = ownerWasArr[i] ?? '';
          const ownerName = String(nameRaw || '').trim();
          const ownerWa = String(waRaw || '').trim();
          if (!ownerName && !ownerWa) continue;

          await client.query(
            `INSERT INTO outlet_owner (id, outlet_id, owner_name, wa_number, created_at, updated_at, archived)
             VALUES (uuid_generate_v4(), $1, $2, $3, NOW(), NOW(), FALSE)`,
            [id, ownerName || null, ownerWa || null]
          );
        }
      }

      // 3) Buat/update akun user owner jika ada data username dan password
      const ownerUsernamesArr: string[] = Array.isArray(ownerUsernames)
        ? ownerUsernames
        : [];
      const ownerEmailsArr: string[] = Array.isArray(ownerEmails)
        ? ownerEmails
        : [];
      const ownerPasswordsArr: string[] = Array.isArray(ownerPasswords)
        ? ownerPasswords
        : [];

      if (ownerUsernamesArr.length > 0) {
        // Ambil role_id untuk role "investor" (wajib ada)
        const investorRoleRes = await client.query(
          `SELECT id FROM role WHERE LOWER(name) = LOWER('investor') LIMIT 1`
        );
        if (!investorRoleRes.rows[0]?.id) {
          throw new Error('Role "investor" tidak ditemukan di tabel role');
        }
        const investorRoleId = investorRoleRes.rows[0].id as string;

        for (let i = 0; i < Math.max(ownerUsernamesArr.length, ownerNamesArr.length); i++) {
          const username = ownerUsernamesArr[i]?.trim();
          const email = ownerEmailsArr[i]?.trim() || null;
          const password = ownerPasswordsArr[i]?.trim() || null;
          const ownerName = ownerNamesArr[i]?.trim() || null;
          const ownerWa = ownerWasArr[i]?.trim() || null;

          if (username && password && ownerName) {
            // Cek apakah user sudah ada based on username
            const existingOwnerUserRes = await client.query(
              `SELECT id FROM "user" WHERE username = $1`,
              [username]
            );

            if ((existingOwnerUserRes.rowCount || 0) === 0) {
              // User belum ada, buat baru
              const hashedPass = await bcrypt.hash(password, 10);

              await client.query(
                `INSERT INTO "user" (id, username, full_name, email, phone, password, role_id, is_active, created_at, updated_at)
                   VALUES (uuid_generate_v4(), $1, $2, $3, $4, $5, $6, TRUE, NOW(), NOW())`,
                [
                  username,
                  ownerName,
                  email,
                  ownerWa,
                  hashedPass,
                  investorRoleId,
                ]
              );
            }
          }
        }
      }

      // 4) Sinkron outlet_keeper + user penjaga (boleh mengubah password jika dikirim)
      const keeperRes = await client.query(
        `SELECT id, user_id
           FROM outlet_keeper
          WHERE outlet_id = $1 AND archived = FALSE
          ORDER BY created_at ASC
          LIMIT 1`,
        [id]
      );

      const keeperRowCount = keeperRes.rowCount ?? 0;
      if (keeperRowCount > 0) {

        const keeperRow = keeperRes.rows[0];
        const userId: string | null = keeperRow.user_id || null;

        if (userId) {
          let hashedPass: string | null = null;
          const keeperPasswordFinal = keeperPassword ? String(keeperPassword).trim() : '';
          if (keeperPasswordFinal) {
            hashedPass = await bcrypt.hash(keeperPasswordFinal, 10);
          }

          await client.query(
            `UPDATE "user"
                SET username = COALESCE($1, username),
                    full_name = COALESCE($2, full_name),
                    email    = COALESCE($3, email),
                    phone    = COALESCE($4, phone),
                    password = COALESCE($5, password),
                    updated_at = NOW()
              WHERE id = $6`,
            [
              keeperUsername ? String(keeperUsername).trim() : null,
              keeperFullName ? String(keeperFullName).trim() : null,
              keeperEmail ? String(keeperEmail).trim() : null,
              keeperPhone ? String(keeperPhone).trim() : null,
              hashedPass,
              userId,
            ]
          );
        }

        await client.query(
          `UPDATE outlet_keeper
              SET full_name = COALESCE($1, full_name),
                  wa_number = COALESCE($2, wa_number),
                  updated_at = NOW()
            WHERE id = $3`,
          [
            keeperDisplayName
              ? String(keeperDisplayName).trim()
              : keeperFullName
                ? String(keeperFullName).trim()
                : null,
            keeperWa ? String(keeperWa).trim() : null,
            keeperRow.id,
          ]
        );
      }

      await client.query('COMMIT');

      return NextResponse.json({
        success: true,
        message: 'Outlet updated successfully',
      });
    } catch (err) {
      try {
        await client.query('ROLLBACK');
      } catch { }
      console.error('Error updating outlet (transaction):', err);
      return NextResponse.json(
        { success: false, error: 'Failed to update outlet' },
        { status: 500 }
      );
    } finally {
      client.release();
    }
  } catch (error) {
    console.error('Error updating outlet:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to update outlet' },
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