// ===============================
//  FULL CRUD USER DALAM 1 FILE
// ===============================

import { NextRequest, NextResponse } from "next/server";
import { getPool } from "@/lib/database";
import bcrypt from "bcrypt";
import { readAuthFromRequestPerUserAsync } from "@/lib/auth";

// ===============================
// GET ALL USERS
// ===============================
export async function getAllUsers() {
  const pool = getPool();
  const result = await pool.query(`
    SELECT 
      u.id,
      u.username,
      u.full_name,
      u.email,
      u.phone,
      u.role_id,
      r.name AS role_name,
      u.is_active,
      u.created_at,
      u.updated_at 
    FROM "user" u
    LEFT JOIN role r ON r.id = u.role_id
    ORDER BY u.created_at DESC
  `);
  return result.rows;
}

// ===============================
// CREATE USER
// ===============================
export async function createUser(data: any) {
  const pool = getPool();
  const { username, full_name, email, phone, password, role_id, warehouse_id, warehouse_admin_full_name, warehouse_admin_wa_number, management_admin_full_name, management_admin_wa_number, technician_full_name, technician_wa_number, is_active } = data;

  if (!username || !password) {
    throw new Error("Username dan password wajib diisi.");
  }

  const hashedPass = await bcrypt.hash(password, 10);

  const roleName = await getRoleNameById(role_id);
  const isWarehouseRole = normalizeRoleName(roleName) === "warehouse";
  const isManagementRole = normalizeRoleName(roleName) === "management";
  const roleNorm = normalizeRoleName(roleName);
  const isTechnicianRole = roleNorm === "teknisi" || roleNorm === "technician";
  if (isWarehouseRole && !warehouse_id) {
    throw new Error("warehouse_id wajib diisi untuk role WAREHOUSE.");
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const inserted = await client.query(
      `
      INSERT INTO "user"
      (username, full_name, email, phone, password, role_id, is_active, created_at)
      VALUES ($1,$2,$3,$4,$5,$6,COALESCE($7, TRUE),NOW())
      RETURNING id
    `,
      [username, full_name, email, phone, hashedPass, role_id, is_active]
    );

    const userId = inserted.rows?.[0]?.id;
    if (!userId) {
      throw new Error("Gagal membuat user.");
    }

    if (isWarehouseRole) {
      await client.query(
        `
        INSERT INTO warehouse_admin
        (user_id, warehouse_id, full_name, wa_number, created_at, updated_at, archived)
        VALUES ($1,$2,$3,$4,NOW(),NOW(),FALSE)
      `,
        [userId, warehouse_id, warehouse_admin_full_name || full_name || null, warehouse_admin_wa_number || phone || null]
      );
    }

    if (isManagementRole) {
      await client.query(
        `
        INSERT INTO management_admin
        (user_id, full_name, wa_number, created_at, updated_at, archived)
        VALUES ($1,$2,$3,NOW(),NOW(),FALSE)
      `,
        [userId, management_admin_full_name || full_name || null, management_admin_wa_number || phone || null]
      );
    }

    if (isTechnicianRole) {
      const techFullName = technician_full_name || full_name;
      if (!techFullName) {
        throw new Error("full_name teknisi wajib diisi untuk role TEKNISI.");
      }
      await client.query(
        `
        INSERT INTO technician
        (user_id, full_name, wa_number, is_active, created_at, updated_at, archived)
        VALUES ($1,$2,$3,COALESCE($4, TRUE),NOW(),NOW(),FALSE)
      `,
        [userId, techFullName, technician_wa_number || phone || null, is_active]
      );
    }

    await client.query("COMMIT");
    return { message: "User berhasil ditambahkan" };
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  } finally {
    client.release();
  }
}

// ===============================
// GET USER BY ID
// ===============================
export async function getUserById(id: string) {
  const pool = getPool();
  const result = await pool.query(
    `
    SELECT 
      u.id,
      u.username,
      u.full_name,
      u.email,
      u.phone,
      u.role_id,
      r.name AS role_name,
      wa.warehouse_id,
      wa.full_name AS warehouse_admin_full_name,
      wa.wa_number AS warehouse_admin_wa_number,
      ma.full_name AS management_admin_full_name,
      ma.wa_number AS management_admin_wa_number,
      t.full_name AS technician_full_name,
      t.wa_number AS technician_wa_number,
      t.is_active AS technician_is_active,
      u.is_active,
      u.created_at,
      u.updated_at 
    FROM "user" u
    LEFT JOIN role r ON r.id = u.role_id
    LEFT JOIN LATERAL (
      SELECT warehouse_id, full_name, wa_number
      FROM warehouse_admin
      WHERE user_id = u.id AND COALESCE(archived, FALSE) = FALSE
      ORDER BY updated_at DESC NULLS LAST
      LIMIT 1
    ) wa ON TRUE
    LEFT JOIN LATERAL (
      SELECT full_name, wa_number
      FROM management_admin
      WHERE user_id = u.id AND COALESCE(archived, FALSE) = FALSE
      ORDER BY updated_at DESC NULLS LAST
      LIMIT 1
    ) ma ON TRUE
    LEFT JOIN LATERAL (
      SELECT full_name, wa_number, is_active
      FROM technician
      WHERE user_id = u.id AND COALESCE(archived, FALSE) = FALSE
      ORDER BY updated_at DESC NULLS LAST
      LIMIT 1
    ) t ON TRUE
    WHERE u.id = $1
    LIMIT 1
  `,
    [id]
  );

  if (result.rowCount === 0) return null;

  return result.rows[0];
}

// ===============================
// UPDATE USER
// ===============================
export async function updateUser(id: string, data: any) {
  const pool = getPool();

  const { username, full_name, email, phone, password, role_id, warehouse_id, warehouse_admin_full_name, warehouse_admin_wa_number, management_admin_full_name, management_admin_wa_number, technician_full_name, technician_wa_number, is_active } = data;

  let hashedPass = null;

  if (password && password !== "") {
    hashedPass = await bcrypt.hash(password, 10);
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    await client.query(
      `
      UPDATE "user"
      SET
        username = COALESCE($1, username),
        full_name = COALESCE($2, full_name),
        email = COALESCE($3, email),
        phone = COALESCE($4, phone),
        password = COALESCE($5, password),
        role_id = COALESCE($6, role_id),
        is_active = COALESCE($7, is_active),
        updated_at  = NOW()
      WHERE id = $8
    `,
      [username, full_name, email, phone, hashedPass, role_id, is_active, id]
    );

    const targetRoleName = await getRoleNameById(role_id);
    const roleNorm = normalizeRoleName(targetRoleName);
    const isWarehouseRole = roleNorm === "warehouse";
    const isManagementRole = roleNorm === "management";
    const isTechnicianRole = roleNorm === "teknisi" || roleNorm === "technician";

    // warehouse_admin sync
    if (isWarehouseRole) {
      if (!warehouse_id) {
        throw new Error("warehouse_id wajib diisi untuk role WAREHOUSE.");
      }

      const adminFullName = warehouse_admin_full_name || full_name || null;
      const adminWaNumber = warehouse_admin_wa_number || phone || null;

      const existing = await client.query(
        `SELECT id FROM warehouse_admin WHERE user_id = $1 AND COALESCE(archived, FALSE) = FALSE ORDER BY updated_at DESC NULLS LAST LIMIT 1`,
        [id]
      );

      if ((existing.rowCount || 0) > 0) {
        const waId = existing.rows[0].id;
        await client.query(
          `
          UPDATE warehouse_admin
          SET
            warehouse_id = $1,
            full_name = $2,
            wa_number = $3,
            archived = FALSE,
            updated_at = NOW()
          WHERE id = $4
        `,
          [warehouse_id, adminFullName, adminWaNumber, waId]
        );
      } else {
        await client.query(
          `
          INSERT INTO warehouse_admin
          (user_id, warehouse_id, full_name, wa_number, created_at, updated_at, archived)
          VALUES ($1,$2,$3,$4,NOW(),NOW(),FALSE)
        `,
          [id, warehouse_id, adminFullName, adminWaNumber]
        );
      }
    } else {
      await client.query(
        `UPDATE warehouse_admin SET archived = TRUE, updated_at = NOW() WHERE user_id = $1 AND COALESCE(archived, FALSE) = FALSE`,
        [id]
      );
    }

    // management_admin sync
    if (isManagementRole) {
      const adminFullName = management_admin_full_name || full_name || null;
      const adminWaNumber = management_admin_wa_number || phone || null;

      const existing = await client.query(
        `SELECT id FROM management_admin WHERE user_id = $1 AND COALESCE(archived, FALSE) = FALSE ORDER BY updated_at DESC NULLS LAST LIMIT 1`,
        [id]
      );

      if ((existing.rowCount || 0) > 0) {
        const maId = existing.rows[0].id;
        await client.query(
          `
          UPDATE management_admin
          SET
            full_name = $1,
            wa_number = $2,
            archived = FALSE,
            updated_at = NOW()
          WHERE id = $3
        `,
          [adminFullName, adminWaNumber, maId]
        );
      } else {
        await client.query(
          `
          INSERT INTO management_admin
          (user_id, full_name, wa_number, created_at, updated_at, archived)
          VALUES ($1,$2,$3,NOW(),NOW(),FALSE)
        `,
          [id, adminFullName, adminWaNumber]
        );
      }
    } else {
      await client.query(
        `UPDATE management_admin SET archived = TRUE, updated_at = NOW() WHERE user_id = $1 AND COALESCE(archived, FALSE) = FALSE`,
        [id]
      );
    }

    // technician sync
    if (isTechnicianRole) {
      const techFullName = technician_full_name || full_name;
      if (!techFullName) {
        throw new Error("full_name teknisi wajib diisi untuk role TEKNISI.");
      }
      const techWa = technician_wa_number || phone || null;

      const existing = await client.query(
        `SELECT id FROM technician WHERE user_id = $1 AND COALESCE(archived, FALSE) = FALSE ORDER BY updated_at DESC NULLS LAST LIMIT 1`,
        [id]
      );

      if ((existing.rowCount || 0) > 0) {
        const techId = existing.rows[0].id;
        await client.query(
          `
          UPDATE technician
          SET
            full_name = $1,
            wa_number = $2,
            is_active = COALESCE($3, is_active),
            archived = FALSE,
            updated_at = NOW()
          WHERE id = $4
        `,
          [techFullName, techWa, is_active, techId]
        );
      } else {
        await client.query(
          `
          INSERT INTO technician
          (user_id, full_name, wa_number, is_active, created_at, updated_at, archived)
          VALUES ($1,$2,$3,COALESCE($4, TRUE),NOW(),NOW(),FALSE)
        `,
          [id, techFullName, techWa, is_active]
        );
      }
    } else {
      await client.query(
        `UPDATE technician SET archived = TRUE, updated_at = NOW() WHERE user_id = $1 AND COALESCE(archived, FALSE) = FALSE`,
        [id]
      );
    }

    await client.query("COMMIT");
    return { message: "User berhasil diperbarui" };
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  } finally {
    client.release();
  }
}

// ===============================
// DELETE USER
// ===============================
export async function deleteUser(id: string) {
  const pool = getPool();
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    // Hapus data turunan outlet_keeper (jika user ini adalah penjaga outlet)
    await client.query(
      `
      DELETE FROM stock_opname_item
      WHERE stock_opname_id IN (
        SELECT so.id
        FROM stock_opname so
        WHERE so.outlet_keeper_id IN (
          SELECT ok.id FROM outlet_keeper ok WHERE ok.user_id = $1
        )
      )
    `,
      [id]
    );
    await client.query(
      `
      DELETE FROM warehouse_sale_complaint
      WHERE outlet_keeper_id IN (
        SELECT ok.id FROM outlet_keeper ok WHERE ok.user_id = $1
      )
    `,
      [id]
    );
    await client.query(
      `
      DELETE FROM stock_opname
      WHERE outlet_keeper_id IN (
        SELECT ok.id FROM outlet_keeper ok WHERE ok.user_id = $1
      )
    `,
      [id]
    );

    // Hapus record role-specific sesuai user
    await client.query(`DELETE FROM technician WHERE user_id = $1`, [id]);
    await client.query(`DELETE FROM management_admin WHERE user_id = $1`, [id]);
    await client.query(`DELETE FROM warehouse_admin WHERE user_id = $1`, [id]);
    await client.query(`DELETE FROM outlet_keeper WHERE user_id = $1`, [id]);

    // Tetap lepaskan relasi log/histori lain agar tidak menghambat penghapusan user
    await client.query(`UPDATE stock_opname_warehouse SET user_id = NULL WHERE user_id = $1`, [id]);
    await client.query(`UPDATE outlet_attendance SET user_id = NULL WHERE user_id = $1`, [id]);

    const delRes = await client.query(`DELETE FROM "user" WHERE id = $1`, [id]);
    if ((delRes.rowCount || 0) === 0) {
      throw new Error("User tidak ditemukan");
    }

    await client.query("COMMIT");
    return { message: "User berhasil dihapus" };
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  } finally {
    client.release();
  }
}

function normalizeRoleName(name: string | null | undefined): string {
  return String(name || "")
    .toLowerCase()
    .trim();
}

async function getRoleNameById(roleId: string | null | undefined): Promise<string | null> {
  if (!roleId) return null;
  const pool = getPool();
  const res = await pool.query(`SELECT name FROM role WHERE id = $1 LIMIT 1`, [roleId]);
  if (res.rowCount === 0) return null;
  return res.rows[0].name as string;
}

function isHighLevelRole(roleName: string | null | undefined): boolean {
  const n = normalizeRoleName(roleName);
  return n === "management" || n === "super admin" || n === "superadmin";
}

// ===============================
// HTTP HANDLERS
// ===============================

// GET /api/admin/user?search=&role_id=&page=1&pageSize=10
export async function GET(req: NextRequest) {
  try {
    const pool = getPool();
    const { searchParams } = new URL(req.url);
    const id = (searchParams.get("id") || "").trim();
    if (id) {
      const data = await getUserById(id);
      if (!data) {
        return NextResponse.json({ success: false, message: "User tidak ditemukan" }, { status: 404 });
      }
      return NextResponse.json({ success: true, data });
    }
    const search = (searchParams.get("search") || "").trim();
    const roleId = (searchParams.get("role_id") || "").trim();
    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10));
    const pageSize = Math.min(100, Math.max(1, parseInt(searchParams.get("pageSize") || "10", 10)));

    const offset = (page - 1) * pageSize;

    const where: string[] = [];
    const values: any[] = [];

    if (search) {
      values.push(`%${search.toLowerCase()}%`);
      where.push(`(LOWER(u.username) LIKE $${values.length} OR LOWER(u.email) LIKE $${values.length} OR LOWER(u.phone) LIKE $${values.length})`);
    }

    // Support multiple role IDs (comma-separated) for Management filter
    if (roleId) {
      const roleIds = roleId.split(',').map(id => id.trim()).filter(id => id);

      if (roleIds.length === 1) {
        // Single role ID
        values.push(roleIds[0]);
        where.push(`u.role_id = $${values.length}`);
      } else if (roleIds.length > 1) {
        // Multiple role IDs - use IN clause
        const placeholders = roleIds.map((_, idx) => {
          values.push(roleIds[idx]);
          return `$${values.length}`;
        }).join(', ');
        where.push(`u.role_id IN (${placeholders})`);
      }
    }

    const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";

    const countRes = await pool.query(
      `SELECT COUNT(1) AS cnt FROM "user" u ${whereSql}`,
      values
    );
    const total = Number(countRes.rows?.[0]?.cnt || 0);

    values.push(pageSize);
    values.push(offset);

    const dataRes = await pool.query(
      `SELECT 
        u.id,
        u.username,
        u.full_name,
        u.email,
        u.phone,
        u.role_id,
        r.name AS role_name,
        u.is_active,
        u.created_at,
        u.updated_at 
      FROM "user" u
      LEFT JOIN role r ON r.id = u.role_id
      ${whereSql}
      ORDER BY u.created_at DESC
      LIMIT $${values.length - 1} OFFSET $${values.length}
      `,
      values
    );

    return NextResponse.json({ success: true, total, page, pageSize, data: dataRes.rows });
  } catch (error: any) {
    console.error("GET /api/admin/user error", error);
    return NextResponse.json({ success: false, message: "Gagal mengambil data user" }, { status: 500 });
  }
}

// POST /api/admin/user
export async function POST(req: NextRequest) {
  try {
    const { user, error } = await readAuthFromRequestPerUserAsync(req);
    if (error || !user)
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );

    const body = await req.json();
    const { username, full_name, email, phone, password, role_id, warehouse_id, warehouse_admin_full_name, warehouse_admin_wa_number, management_admin_full_name, management_admin_wa_number, technician_full_name, technician_wa_number, is_active } = body || {};

    if (!username || !password) {
      return NextResponse.json({ success: false, message: "Username dan password wajib diisi" }, { status: 400 });
    }

    const actorRole = normalizeRoleName(user.role);
    if (actorRole === "management") {
      const targetRoleName = await getRoleNameById(role_id);
      if (isHighLevelRole(targetRoleName)) {
        return NextResponse.json(
          { success: false, message: "Management tidak diizinkan membuat user dengan role ini" },
          { status: 403 }
        );
      }
    }

    await createUser({ username, full_name, email, phone, password, role_id, warehouse_id, warehouse_admin_full_name, warehouse_admin_wa_number, management_admin_full_name, management_admin_wa_number, technician_full_name, technician_wa_number, is_active });
    return NextResponse.json({ success: true, message: "User berhasil ditambahkan" });
  } catch (error: any) {
    console.error("POST /api/admin/user error", error);
    return NextResponse.json(
      { success: false, message: "Gagal menambah user" },
      { status: 500 }
    );
  }
}

// PUT /api/admin/user?id=UUID
export async function PUT(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) return NextResponse.json({ success: false, message: "id wajib diisi" }, { status: 400 });

    const body = await req.json();
    const { adminPassword, ...updateData } = body || {};

    const { user, error } = await readAuthFromRequestPerUserAsync(req);
    if (error || !user)
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );

    // If adminPassword is provided (like in Tenant toggle status), verify it
    if (adminPassword !== undefined) {
      if (!adminPassword) {
        return NextResponse.json({ success: false, message: "Password verifikasi wajib diisi" }, { status: 400 });
      }
      const pool = getPool();
      const superAdminRole = await pool.query(`SELECT id FROM role WHERE LOWER(name) = 'super admin' LIMIT 1`);
      if ((superAdminRole.rowCount ?? 0) > 0) {
        const superAdmins = await pool.query(
          `SELECT password FROM "user" WHERE role_id = $1`, [superAdminRole.rows[0].id]
        );
        let passwordValid = false;
        for (const admin of superAdmins.rows) {
          try {
            const isValid = await bcrypt.compare(adminPassword, admin.password);
            if (isValid) { passwordValid = true; break; }
          } catch (err) {}
        }
        if (!passwordValid) {
          return NextResponse.json({ success: false, message: "Password Super Admin salah!" }, { status: 401 });
        }
      }
    }

    const actorRole = normalizeRoleName(user.role);
    if (actorRole === "management") {
      const existing = await getUserById(id);
      if (!existing)
        return NextResponse.json(
          { success: false, message: "User tidak ditemukan" },
          { status: 404 }
        );

      let targetRoleName: string | null = existing.role_name as string | null;
      if (body && body.role_id) {
        const newRoleName = await getRoleNameById(body.role_id);
        if (newRoleName) targetRoleName = newRoleName;
      }

      if (isHighLevelRole(targetRoleName)) {
        return NextResponse.json(
          { success: false, message: "Management tidak diizinkan mengubah user dengan role ini" },
          { status: 403 }
        );
      }
    }

    await updateUser(id, updateData || {});
    return NextResponse.json({ success: true, message: "User berhasil diperbarui" });
  } catch (error: any) {
    console.error("PUT /api/admin/user error", error);
    return NextResponse.json(
      { success: false, message: "Gagal memperbarui user" },
      { status: 500 }
    );
  }
}

// DELETE /api/admin/user?id=UUID
export async function DELETE(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) return NextResponse.json({ success: false, message: "id wajib diisi" }, { status: 400 });

    const body = await req.json().catch(() => ({}));
    const { password } = body;

    const { user, error } = await readAuthFromRequestPerUserAsync(req);
    if (error || !user)
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    
    // VERIFIKASI PASSWORD
    if (!password) {
      return NextResponse.json(
        { success: false, message: "Password verifikasi wajib diisi!" },
        { status: 400 }
      );
    }
    const pool = getPool();
    const superAdminRole = await pool.query(
      `SELECT id FROM role WHERE LOWER(name) = 'super admin' LIMIT 1`
    );
    if ((superAdminRole.rowCount ?? 0) === 0) {
      return NextResponse.json({ success: false, message: "Role Super Admin tidak ditemukan" }, { status: 404 });
    }
    const superAdmins = await pool.query(
      `SELECT password FROM "user" WHERE role_id = $1`, [superAdminRole.rows[0].id]
    );
    let passwordValid = false;
    for (const admin of superAdmins.rows) {
      try {
        const isValid = await bcrypt.compare(password, admin.password);
        if (isValid) { passwordValid = true; break; }
      } catch (err) {}
    }
    if (!passwordValid) {
      return NextResponse.json(
        { success: false, message: "Password Super Admin salah!" },
        { status: 401 }
      );
    }

    const actorRole = normalizeRoleName(user.role);
    if (actorRole === "management") {
      const existing = await getUserById(id);
      if (!existing)
        return NextResponse.json(
          { success: false, message: "User tidak ditemukan" },
          { status: 404 }
        );

      if (isHighLevelRole(existing.role_name)) {
        return NextResponse.json(
          { success: false, message: "Management tidak diizinkan menghapus user dengan role ini" },
          { status: 403 }
        );
      }
    }

    await deleteUser(id);
    return NextResponse.json({ success: true, message: "User berhasil dihapus" });
  } catch (error: any) {
  console.error("DELETE /api/admin/user error", error);
  if (error?.code === "23503") {
    return NextResponse.json(
      { success: false, message: "User masih terhubung dengan data lain, lepaskan relasinya terlebih dahulu" },
      { status: 409 }
    );
  }
  if (String(error?.message || "").toLowerCase().includes("tidak ditemukan")) {
    return NextResponse.json(
      { success: false, message: error?.message || "User tidak ditemukan" },
      { status: 404 }
    );
  }
  return NextResponse.json(
    { success: false, message: "Gagal menghapus user" },
    { status: 500 }
  );
}
}
