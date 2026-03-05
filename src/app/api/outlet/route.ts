import { NextRequest, NextResponse } from 'next/server';
import pool from '@/lib/db';
import bcrypt from 'bcrypt';

async function upsertOutletCategoryMappings(
  client: any,
  outletId: string,
  categoryIds: any
) {
  const ids: string[] = Array.isArray(categoryIds)
    ? categoryIds.map((x) => String(x ?? '').trim()).filter(Boolean)
    : [];

  // Jika ids kosong (tidak ada data kategori dari import/form), skip update
  // agar kategori yang sudah ada tidak terhapus
  if (ids.length === 0) return;

  await client.query(
    'DELETE FROM outlet_category_mapping WHERE outlet_id = $1',
    [outletId]
  );

  for (const categoryId of ids) {
    await client.query(
      `INSERT INTO outlet_category_mapping (outlet_id, category_id)
       VALUES ($1, $2)`,
      [outletId, categoryId]
    );
  }
}

// Helper function to process investor data
async function processInvestorData(client: any, processedOwners: any[], outletId: string) {
  for (const owner of processedOwners) {
    const name =
      (typeof owner?.ownerData?.name === 'string' && owner.ownerData.name.trim()) ||
      (typeof owner?.updatedData?.name === 'string' && owner.updatedData.name.trim()) ||
      (typeof owner?.userData?.full_name === 'string' && owner.userData.full_name.trim()) ||
      (typeof owner?.userData?.name === 'string' && owner.userData.name.trim()) ||
      '';
    const wa =
      (typeof owner?.ownerData?.waNumber === 'string' && owner.ownerData.waNumber.trim()) ||
      (typeof owner?.updatedData?.waNumber === 'string' && owner.updatedData.waNumber.trim()) ||
      (typeof owner?.userData?.phone === 'string' && owner.userData.phone.trim()) ||
      (typeof owner?.userData?.waNumber === 'string' && owner.userData.waNumber.trim()) ||
      '';

    if (!name) continue;

    const createOutletOwnerQuery = `
      INSERT INTO outlet_owner (outlet_id, owner_name, wa_number, created_at, archived, updated_at)
      VALUES ($1, $2, $3, NOW(), FALSE, NOW())
    `;
    await client.query(createOutletOwnerQuery, [outletId, name, wa || null]);
  }
}

async function upsertOutletOwnersFromForm(
  client: any,
  outletId: string,
  ownerNames: any,
  ownerWas: any
) {
  const names: string[] = Array.isArray(ownerNames)
    ? ownerNames.map((x) => String(x ?? '').trim()).filter(Boolean)
    : [];
  const was: string[] = Array.isArray(ownerWas)
    ? ownerWas.map((x) => String(x ?? '').trim())
    : [];

  if (names.length === 0) return;

  for (let i = 0; i < names.length; i++) {
    const n = names[i];
    const wa = was[i] ? String(was[i]).trim() : '';
    await client.query(
      `INSERT INTO outlet_owner (outlet_id, owner_name, wa_number, created_at, archived, updated_at)
       VALUES ($1, $2, $3, NOW(), FALSE, NOW())`,
      [outletId, n, wa || null]
    );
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
        (
          SELECT MIN(t.created_at)
          FROM transaction t
          WHERE t.outlet_id = o.id
            AND t.status <> 'draft'
            AND (t.archived IS FALSE OR t.archived IS NULL)
        ) AS first_transaction_at,
        t.full_name as technician_name,
        t.wa_number as technician_wa,
        COALESCE(string_agg(DISTINCT ok.full_name, ', ') FILTER (WHERE ok.full_name IS NOT NULL), '') AS keeper_names,
        COALESCE(string_agg(DISTINCT ok.wa_number, ', ') FILTER (WHERE ok.wa_number IS NOT NULL), '') AS keeper_was,
        COALESCE(string_agg(DISTINCT u.username, ', ') FILTER (WHERE u.username IS NOT NULL), '') AS keeper_usernames,
        COALESCE(string_agg(DISTINCT oo.owner_name, ', ') FILTER (WHERE oo.owner_name IS NOT NULL), '') AS owner_names,
        COALESCE(string_agg(DISTINCT oo.wa_number, ', ') FILTER (WHERE oo.wa_number IS NOT NULL), '') AS owner_was,
        COALESCE(string_agg(DISTINCT u_owner.username, ', ') FILTER (WHERE u_owner.username IS NOT NULL), '') AS owner_usernames,
        COALESCE(string_agg(DISTINCT u_owner.email, ', ') FILTER (WHERE u_owner.email IS NOT NULL), '') AS owner_emails,
        '' AS investor_codes,
        '' AS investor_ids,
        -- data akun penjaga utama (role 'penjaga outlet')
        MAX(u.id::text)       FILTER (WHERE LOWER(r.name) = LOWER('penjaga outlet')) AS keeper_account_user_id,
        MAX(u.username)       FILTER (WHERE LOWER(r.name) = LOWER('penjaga outlet')) AS keeper_account_username,
        MAX(u.full_name)      FILTER (WHERE LOWER(r.name) = LOWER('penjaga outlet')) AS keeper_account_full_name,
        MAX(u.email)          FILTER (WHERE LOWER(r.name) = LOWER('penjaga outlet')) AS keeper_account_email,
        MAX(u.phone)          FILTER (WHERE LOWER(r.name) = LOWER('penjaga outlet')) AS keeper_account_phone,
        bool_or(u.is_active)  FILTER (WHERE LOWER(r.name) = LOWER('penjaga outlet')) AS keeper_account_is_active,
        COALESCE(
          array_agg(DISTINCT oc.id::text) FILTER (WHERE oc.id IS NOT NULL),
          '{}'::text[]
        ) AS category_ids,
        COALESCE(
          string_agg(DISTINCT oc.name, ', ') FILTER (WHERE oc.name IS NOT NULL),
          ''
        ) AS category_names
      FROM outlet o
      LEFT JOIN technician t ON o.technician_pic_id = t.id
      LEFT JOIN outlet_keeper ok ON ok.outlet_id = o.id AND ok.archived = FALSE
      LEFT JOIN "user" u ON ok.user_id = u.id
      LEFT JOIN role r ON u.role_id = r.id
      LEFT JOIN outlet_owner oo ON oo.outlet_id = o.id AND oo.archived = FALSE
      LEFT JOIN "user" u_owner ON u_owner.full_name = oo.owner_name AND u_owner.archived = FALSE
      LEFT JOIN role r_owner ON r_owner.id = u_owner.role_id AND LOWER(r_owner.name) = LOWER('investor')
      LEFT JOIN outlet_category_mapping ocm ON ocm.outlet_id = o.id
      LEFT JOIN outlet_category oc ON oc.id = ocm.category_id AND oc.archived = FALSE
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
      gps_tolerance_meters,
      gpsToleranceMeters,
      technician_pic_id,
      // bisa dikirim sebagai snake_case atau camelCase dari frontend
      schedule_in,
      schedule_out,
      scheduleIn,
      scheduleOut,
      // data tambahan dari UI untuk owner & keeper
      ownerNames,
      ownerWas,
      processedOwners,
      keeperDisplayName,
      keeperWa,
      keeperUsername,
      keeperFullName,
      keeperEmail,
      keeperPhone,
      keeperPassword,
      categoryIds,
    } = body as any;

    const finalScheduleIn = schedule_in ?? scheduleIn ?? null;
    const finalScheduleOut = schedule_out ?? scheduleOut ?? null;
    const finalTechnicianId = technician_pic_id || null;
    const finalCode = code || null;
    const finalMessAddress = mess_adress || null;

    const gpsToleranceRaw = gps_tolerance_meters ?? gpsToleranceMeters ?? null;
    const finalGpsToleranceMeters =
      gpsToleranceRaw === null || gpsToleranceRaw === undefined || gpsToleranceRaw === ""
        ? null
        : Number(gpsToleranceRaw);

    if (
      finalGpsToleranceMeters !== null &&
      (!Number.isFinite(finalGpsToleranceMeters) || finalGpsToleranceMeters <= 0)
    ) {
      return NextResponse.json(
        { success: false, error: "gps_tolerance_meters must be a positive number" },
        { status: 400 }
      );
    }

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
          gps_tolerance_meters,
          technician_pic_id,
          schedule_in,
          schedule_out,
          created_at,
          updated_at
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, NOW(), NOW())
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
        finalGpsToleranceMeters,
        finalTechnicianId,
        finalScheduleIn,
        finalScheduleOut,
      ]);

      const outletId = result.rows[0]?.id as string;

      await upsertOutletCategoryMappings(client, outletId, categoryIds);

      // 2) Simpan investor/pemilik hanya sebagai outlet_owner (tanpa membuat akun user investor)
      if (ownerNames && Array.isArray(ownerNames) && ownerNames.length > 0) {
        await upsertOutletOwnersFromForm(client, outletId, ownerNames, ownerWas);
      } else if (processedOwners && processedOwners.length > 0) {
        await processInvestorData(client, processedOwners, outletId);
      }

      // 3) Handle keeper: simpan display info + akun jika ada credentials
      const hasKeeperDisplayInfo = Boolean(keeperDisplayName || keeperFullName || keeperWa || keeperPhone);
      // Username cukup untuk buat akun — jika password kosong, gunakan password default
      const DEFAULT_KEEPER_PASSWORD = 'P@sswoD!';
      const hasKeeperAccount = Boolean(keeperUsername);
      const effectivePassword = keeperPassword || DEFAULT_KEEPER_PASSWORD;

      let keeperRoleId: string | null = null;
      if (hasKeeperAccount) {
        const keeperRoleQuery = `SELECT id FROM role WHERE LOWER(name) = LOWER('penjaga outlet')`;
        const keeperRoleResult = await client.query(keeperRoleQuery);
        keeperRoleId = keeperRoleResult.rows[0]?.id ?? null;
      }

      if (hasKeeperAccount && keeperRoleId) {
        // Hash password (gunakan default jika tidak ada)
        const hashedPassword = await bcrypt.hash(effectivePassword, 12);
        let keeperUserId;

        // Periksa apakah username sudah ada
        const existingUserRes = await client.query(
          `SELECT id FROM "user" WHERE username = $1 LIMIT 1`,
          [String(keeperUsername).trim()]
        );

        if (existingUserRes.rows.length > 0) {
          keeperUserId = existingUserRes.rows[0].id;
          await client.query(`
            UPDATE "user" SET
              full_name = COALESCE($1, full_name),
              password = $2,
              updated_at = NOW()
            WHERE id = $3
          `, [
            String(keeperFullName || keeperDisplayName || '').trim() || null,
            hashedPassword,
            keeperUserId
          ]);
        } else {
          const createKeeperQuery = `
            INSERT INTO "user" (role_id, username, full_name, email, phone, password, is_active, created_at, updated_at)
            VALUES ($1, $2, $3, $4, $5, $6, $7, NOW(), NOW())
            RETURNING id
          `;
          const keeperResult = await client.query(createKeeperQuery, [
            keeperRoleId,
            String(keeperUsername).trim(),
            String(keeperFullName || keeperDisplayName || '').trim() || null,
            keeperEmail ? String(keeperEmail).trim() : null,
            (keeperPhone || keeperWa) ? String(keeperPhone || keeperWa).trim() : null,
            hashedPassword,
            true
          ]);
          keeperUserId = keeperResult.rows[0].id;
        }

        // Insert outlet_keeper dengan user_id
        await client.query(
          `INSERT INTO outlet_keeper (outlet_id, user_id, full_name, wa_number, created_at, archived)
           VALUES ($1, $2, $3, $4, NOW(), FALSE)`,
          [
            outletId,
            keeperUserId,
            String(keeperFullName || keeperDisplayName || '').trim() || null,
            (keeperPhone || keeperWa) ? String(keeperPhone || keeperWa).trim() : null
          ]
        );
      } else if (hasKeeperDisplayInfo) {
        // Tidak ada akun, tapi ada display info (nama penjaga) — simpan ke outlet_keeper tanpa user_id
        await client.query(
          `INSERT INTO outlet_keeper (outlet_id, user_id, full_name, wa_number, created_at, archived)
           VALUES ($1, NULL, $2, $3, NOW(), FALSE)`,
          [
            outletId,
            String(keeperFullName || keeperDisplayName || '').trim() || null,
            (keeperPhone || keeperWa) ? String(keeperPhone || keeperWa).trim() : null
          ]
        );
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
      gps_tolerance_meters,
      gpsToleranceMeters,
      technician_pic_id,
      schedule_in,
      schedule_out,
      scheduleIn,
      scheduleOut,
      // data tambahan dari UI untuk owner & keeper
      ownerNames,
      ownerWas,
      processedOwners,
      keeperDisplayName,
      keeperWa,
      keeperUsername,
      keeperFullName,
      keeperEmail,
      keeperPhone,
      keeperPassword,
      categoryIds,
    } = body as any;

    const keeperEmailProvided =
      body && Object.prototype.hasOwnProperty.call(body, 'keeperEmail');

    if (!id) {
      return NextResponse.json(
        { success: false, error: 'Outlet ID is required' },
        { status: 400 }
      );
    }

    // Parse and validate coordinates
    const finalLatitude = parseCoordinate(latitude, 'latitude');
    const finalLongitude = parseCoordinate(longitude, 'longitude');

    const finalScheduleIn = schedule_in ?? scheduleIn ?? null;
    const finalScheduleOut = schedule_out ?? scheduleOut ?? null;

    const gpsToleranceRaw = gps_tolerance_meters ?? gpsToleranceMeters ?? null;
    const finalGpsToleranceMeters =
      gpsToleranceRaw === null || gpsToleranceRaw === undefined || gpsToleranceRaw === ""
        ? null
        : Number(gpsToleranceRaw);

    if (
      finalGpsToleranceMeters !== null &&
      (!Number.isFinite(finalGpsToleranceMeters) || finalGpsToleranceMeters <= 0)
    ) {
      return NextResponse.json(
        { success: false, error: "gps_tolerance_meters must be a positive number" },
        { status: 400 }
      );
    }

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
          gps_tolerance_meters = $8,
          technician_pic_id = $9,
          schedule_in = $10,
          schedule_out = $11,
          updated_at = NOW()
        WHERE id = $12
      `;

      await client.query(updateOutletQuery, [
        code,
        name,
        address,
        phone,
        mess_adress,
        finalLatitude,
        finalLongitude,
        finalGpsToleranceMeters,
        technician_pic_id,
        finalScheduleIn,
        finalScheduleOut,
        id,
      ]);

      await upsertOutletCategoryMappings(client, id, categoryIds);

      // 1b) Update keeper display info (outlet_keeper) even if keeper account credentials are not provided.
      // This ensures "Nama Penjaga Outlet" edits are persisted.
      if (keeperDisplayName !== undefined || keeperWa !== undefined) {
        // Konversi empty string ke null agar COALESCE tidak menimpa data lama
        const displayName = (keeperDisplayName && String(keeperDisplayName).trim()) ? String(keeperDisplayName).trim() : null;
        const displayWa = (keeperWa && String(keeperWa).trim()) ? String(keeperWa).trim() : null;
        const updateDispRes = await client.query(
          `UPDATE outlet_keeper
           SET full_name = COALESCE($2, full_name),
               wa_number = COALESCE($3, wa_number),
               updated_at = NOW()
           WHERE outlet_id = $1 AND archived = FALSE`,
          [id, displayName, displayWa]
        );
        // If no existing outlet_keeper row, INSERT one (display-only, no user account)
        if (updateDispRes.rowCount === 0 && (displayName || displayWa)) {
          await client.query(
            `INSERT INTO outlet_keeper (outlet_id, user_id, full_name, wa_number, created_at, updated_at, archived)
             VALUES ($1, NULL, $2, $3, NOW(), NOW(), FALSE)`,
            [id, displayName, displayWa]
          );
        }
      }

      // 2) Archive existing outlet_owner rows so edits/removals replace instead of duplicating
      if (ownerNames !== undefined || processedOwners !== undefined) {
        await client.query(
          'UPDATE outlet_owner SET archived = TRUE, updated_at = NOW() WHERE outlet_id = $1 AND archived = FALSE',
          [id]
        );
      }

      // 3) Simpan investor/pemilik hanya sebagai outlet_owner (tanpa membuat akun user investor)
      if (ownerNames && Array.isArray(ownerNames) && ownerNames.length > 0) {
        await upsertOutletOwnersFromForm(client, id, ownerNames, ownerWas);
      } else if (processedOwners && processedOwners.length > 0) {
        await processInvestorData(client, processedOwners, id);
      }

      // 4) Handle keeper account if provided
      // Update existing keeper account even if password is not provided (password optional on update).
      // If there is no existing keeper account, creating a new one still requires keeperPassword.
      if (
        keeperUsername ||
        keeperFullName !== undefined ||
        keeperDisplayName !== undefined ||
        keeperEmail !== undefined ||
        keeperPhone !== undefined ||
        keeperWa !== undefined ||
        keeperPassword
      ) {
        // Get keeper role
        const keeperRoleQuery = `SELECT id FROM role WHERE LOWER(name) = LOWER('penjaga outlet')`;
        const keeperRoleResult = await client.query(keeperRoleQuery);
        const keeperRoleId = keeperRoleResult.rows[0]?.id;

        if (keeperRoleId) {
          // Check if keeper user exists
          const existingKeeperQuery = `
            SELECT u.id FROM "user" u
            JOIN outlet_keeper ok ON ok.user_id = u.id
            WHERE ok.outlet_id = $1 AND ok.archived = FALSE
            LIMIT 1
          `;
          const existingKeeperResult = await client.query(existingKeeperQuery, [id]);

          if (existingKeeperResult.rows.length > 0) {
            const keeperUserId = existingKeeperResult.rows[0].id;
            const shouldUpdatePassword = Boolean(keeperPassword);
            const hashedPassword = shouldUpdatePassword
              ? await bcrypt.hash(keeperPassword, 12)
              : null;

            const keeperEmailTrimmed =
              keeperEmail === null || keeperEmail === undefined
                ? ''
                : String(keeperEmail).trim();
            const keeperEmailValue = keeperEmailProvided
              ? (keeperEmailTrimmed ? keeperEmailTrimmed : null)
              : null;

            // Update existing keeper
            const updateKeeperQuery = `
              UPDATE "user" 
              SET
                username = COALESCE($1, username),
                full_name = COALESCE($2, full_name),
                email = CASE WHEN $3::boolean THEN $4 ELSE email END,
                phone = COALESCE($5, phone),
                password = CASE WHEN $6::text IS NULL THEN password ELSE $6 END,
                updated_at = NOW()
              WHERE id = $7
            `;
            await client.query(updateKeeperQuery, [
              keeperUsername ? String(keeperUsername).trim() : null,
              (keeperFullName ?? keeperDisplayName) ? String(keeperFullName ?? keeperDisplayName).trim() : null,
              keeperEmailProvided,
              keeperEmailValue,
              (keeperPhone ?? keeperWa) ? String(keeperPhone ?? keeperWa).trim() : null,
              shouldUpdatePassword ? hashedPassword : null,
              keeperUserId
            ]);

            // Keep outlet_keeper row in sync (display fields)
            if (keeperDisplayName !== undefined || keeperWa !== undefined || keeperFullName !== undefined || keeperPhone !== undefined) {
              await client.query(
                `UPDATE outlet_keeper
                 SET full_name = COALESCE($2, full_name),
                     wa_number = COALESCE($3, wa_number),
                     updated_at = NOW()
                 WHERE outlet_id = $1 AND archived = FALSE`,
                [
                  id,
                  (keeperFullName ?? keeperDisplayName) ? String(keeperFullName ?? keeperDisplayName).trim() : null,
                  (keeperPhone ?? keeperWa) ? String(keeperPhone ?? keeperWa).trim() : null,
                ]
              );
            }
          } else {
            // Tidak ada keeper account yang terhubung ke outlet ini
            // Jika ada username+password, buat akun baru. Jika tidak, outlet_keeper display sudah dihandle di step 1b.
            if (!keeperUsername || !keeperPassword) {
              if (!keeperUsername) {
                // Tidak ada username sama sekali — display info sudah disimpan di step 1b
              } else {
                // Ada username tapi tidak ada password — gunakan password default
                const DEFAULT_KEEPER_PASSWORD = 'P@sswoD!';
                const effectivePassword = DEFAULT_KEEPER_PASSWORD;

                // Hash password (pakai default jika kosong)
                const hashedPassword = await bcrypt.hash(effectivePassword, 12);
                let keeperUserId;

                // Periksa apakah username sudah ada
                const existingUserRes = await client.query(
                  `SELECT id FROM "user" WHERE username = $1 LIMIT 1`,
                  [String(keeperUsername).trim()]
                );

                if (existingUserRes.rows.length > 0) {
                  keeperUserId = existingUserRes.rows[0].id;
                  // Update user yg sudah ada
                  await client.query(`
                UPDATE "user" SET
                  full_name = COALESCE($1, full_name),
                  password = $2,
                  updated_at = NOW()
                WHERE id = $3
              `, [
                    String(keeperFullName || keeperDisplayName || '').trim() || null,
                    hashedPassword,
                    keeperUserId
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
                    String(keeperUsername).trim(),
                    String(keeperFullName || keeperDisplayName || '').trim() || null,
                    keeperEmail ? String(keeperEmail).trim() : null,
                    (keeperPhone || keeperWa) ? String(keeperPhone || keeperWa).trim() : null,
                    hashedPassword,
                    true
                  ]);

                  keeperUserId = keeperResult.rows[0].id;
                }

                // Create outlet_keeper relation
                const createKeeperRelationQuery = `
              INSERT INTO outlet_keeper (outlet_id, user_id, full_name, wa_number, created_at, archived)
              VALUES ($1, $2, $3, $4, NOW(), FALSE)
            `;
                await client.query(createKeeperRelationQuery, [
                  id,
                  keeperUserId,
                  String(keeperFullName || keeperDisplayName || '').trim() || null,
                  (keeperPhone || keeperWa) ? String(keeperPhone || keeperWa).trim() : null
                ]);
              } // end: else (has username, create with default password)
            } // end: if (!keeperUsername || !keeperPassword) vs else
          } // end: else (no existing keeper)
        } // end: if keeperRoleId
      } // end: if (keeper fields provided)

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