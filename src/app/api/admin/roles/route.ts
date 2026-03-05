import { NextResponse } from "next/server";
import { getPool } from "@/lib/database";
import { v4 as uuidv4 } from "uuid";

// =========================
// GET - Ambil semua role / role by ID
// =========================
export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const roleId = searchParams.get("id");

    const pool = getPool();

    if (roleId) {
      // Mengambil detail role beserta jumlah user terdaftar saat ini
      const result = await pool.query(
        `SELECT r.*, 
                (SELECT COUNT(*) FROM "user" WHERE role_id = r.id) as user_count 
         FROM role r 
         WHERE r.id = $1 LIMIT 1`,
        [roleId]
      );

      if (result.rowCount === 0)
        return NextResponse.json(
          { success: false, message: "Role tidak ditemukan" },
          { status: 404 }
        );

      return NextResponse.json({ success: true, data: result.rows[0] });
    }

    // Mengambil semua role, jumlah user terdaftar (user_count), dan limit (max_users)
    const result = await pool.query(`
      SELECT r.*, 
             COUNT(u.id) as user_count
      FROM role r
      LEFT JOIN "user" u ON r.id = u.role_id
      GROUP BY r.id
      ORDER BY r.level DESC, r.created_at DESC
    `);

    return NextResponse.json({ success: true, total: result.rowCount, data: result.rows });
  } catch (error: any) {
    console.error("GET Role Error:", error);
    return NextResponse.json(
      { success: false, message: "Gagal mengambil data role", error: error.message },
      { status: 500 }
    );
  }
}

// =========================
// POST - Tambah role baru
// =========================
export async function POST(req: Request) {
  try {
    const { name, level, max_users } = await req.json();
    const pool = getPool();

    if (!name || level === undefined)
      return NextResponse.json(
        { success: false, message: "name dan level wajib diisi" },
        { status: 400 }
      );

    const newId = uuidv4();

    // Menambahkan role baru dengan kolom max_users
    await pool.query(
      `
      INSERT INTO role (id, name, level, max_users, created_at)
      VALUES ($1, $2, $3, $4, NOW())
    `,
      [newId, name, level, max_users || 0]
    );

    return NextResponse.json({
      success: true,
      message: "Role berhasil ditambahkan",
      data: { id: newId, name, level, max_users: max_users || 0 },
    });
  } catch (error: any) {
    console.error("POST Role Error:", error);
    return NextResponse.json(
      { success: false, message: "Gagal menambah role", error: error.message },
      { status: 500 }
    );
  }
}

// =========================
// PUT - Update role
// =========================
export async function PUT(req: Request) {
  try {
    const { id, name, level, max_users } = await req.json();
    const pool = getPool();

    if (!id)
      return NextResponse.json(
        { success: false, message: "id wajib diisi untuk update" },
        { status: 400 }
      );

    // Check exist
    const check = await pool.query(`SELECT 1 FROM role WHERE id = $1`, [id]);
    if (check.rowCount === 0)
      return NextResponse.json(
        { success: false, message: "Role tidak ditemukan" },
        { status: 404 }
      );

    // Update data role termasuk limit user (max_users)
    await pool.query(
      `
      UPDATE role
      SET name = COALESCE($2, name),
          level = COALESCE($3, level),
          max_users = COALESCE($4, max_users),
          updated_at = NOW()
      WHERE id = $1
    `,
      [id, name, level, max_users]
    );

    return NextResponse.json({
      success: true,
      message: "Role berhasil diupdate",
    });
  } catch (error: any) {
    console.error("PUT Role Error:", error);
    return NextResponse.json(
      { success: false, message: "Gagal mengupdate role", error: error.message },
      { status: 500 }
    );
  }
}

// =========================
// DELETE - Hapus role / Bersihkan User per Role
// =========================
export async function DELETE(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const roleId = searchParams.get("id");
    const action = searchParams.get("action");

    const pool = getPool();

    // Baca body request hanya sekali di awal
    let body: any = {};
    try {
      const text = await req.text();
      if (text) {
        body = JSON.parse(text);
      }
    } catch (e) {
      // Body kosong atau tidak valid, gunakan object kosong
    }

    // ---------------------------------------------------------
    // LOGIKA 1: BERSIHKAN SEMUA USER (Kecuali Super Admin)
    // ---------------------------------------------------------
    if (action === "clear_all_users") {
      const { password } = body;

      if (!password) {
        return NextResponse.json(
          { success: false, message: "Password verifikasi wajib diisi" },
          { status: 400 }
        );
      }

      // Verifikasi password Super Admin
      let bcrypt;
      try {
        bcrypt = await import('bcrypt');
      } catch (err) {
        console.error('Failed to import bcrypt:', err);
        return NextResponse.json(
          { success: false, message: "Error sistem: bcrypt tidak tersedia" },
          { status: 500 }
        );
      }

      // Cari user Super Admin
      const superAdminRole = await pool.query(
        `SELECT id FROM role WHERE LOWER(name) = 'super admin' LIMIT 1`
      );

      if (superAdminRole.rowCount === 0) {
        return NextResponse.json(
          { success: false, message: "Role Super Admin tidak ditemukan" },
          { status: 404 }
        );
      }

      // Ambil semua user Super Admin dan cek password
      const superAdmins = await pool.query(
        `SELECT password FROM "user" WHERE role_id = $1`,
        [superAdminRole.rows[0].id]
      );

      if (superAdmins.rowCount === 0) {
        return NextResponse.json(
          { success: false, message: "Tidak ada Super Admin yang terdaftar" },
          { status: 404 }
        );
      }

      // Verifikasi password dengan salah satu Super Admin
      let passwordValid = false;
      for (const admin of superAdmins.rows) {
        try {
          const isValid = await bcrypt.compare(password, admin.password);
          if (isValid) {
            passwordValid = true;
            break;
          }
        } catch (err) {
          console.error('Bcrypt compare error:', err);
        }
      }

      if (!passwordValid) {
        return NextResponse.json(
          { success: false, message: "Password Super Admin salah!" },
          { status: 401 }
        );
      }

      // Jika password valid, hapus semua user kecuali Super Admin
      // Hapus data secara cascade (dari child ke parent)
      // Urutan: child terdalam -> parent

      // 1. Hapus stock_opname_item (child dari stock_opname)
      await pool.query(`
        DELETE FROM stock_opname_item 
        WHERE stock_opname_id IN (
          SELECT so.id FROM stock_opname so
          INNER JOIN outlet_keeper ok ON so.outlet_keeper_id = ok.id
          INNER JOIN "user" u ON ok.user_id = u.id
          WHERE u.role_id NOT IN (SELECT id FROM role WHERE LOWER(name) = 'super admin')
        )
      `);

      // 2. Hapus warehouse_sale_complaint (child dari outlet_keeper)
      await pool.query(`
        DELETE FROM warehouse_sale_complaint 
        WHERE outlet_keeper_id IN (
          SELECT ok.id FROM outlet_keeper ok
          INNER JOIN "user" u ON ok.user_id = u.id
          WHERE u.role_id NOT IN (SELECT id FROM role WHERE LOWER(name) = 'super admin')
        )
      `);

      // 3. Hapus stock_opname (child dari outlet_keeper)
      await pool.query(`
        DELETE FROM stock_opname 
        WHERE outlet_keeper_id IN (
          SELECT ok.id FROM outlet_keeper ok
          INNER JOIN "user" u ON ok.user_id = u.id
          WHERE u.role_id NOT IN (SELECT id FROM role WHERE LOWER(name) = 'super admin')
        )
      `);

      // 4. Hapus outlet_keeper (child dari user)
      await pool.query(`
        DELETE FROM outlet_keeper 
        WHERE user_id IN (
          SELECT id FROM "user" 
          WHERE role_id NOT IN (SELECT id FROM role WHERE LOWER(name) = 'super admin')
        )
      `);

      // 5. Hapus warehouse_admin (child dari user)
      await pool.query(`
        DELETE FROM warehouse_admin 
        WHERE user_id IN (
          SELECT id FROM "user" 
          WHERE role_id NOT IN (SELECT id FROM role WHERE LOWER(name) = 'super admin')
        )
      `);

      // 6. Hapus management_admin (child dari user)
      await pool.query(`
        DELETE FROM management_admin 
        WHERE user_id IN (
          SELECT id FROM "user" 
          WHERE role_id NOT IN (SELECT id FROM role WHERE LOWER(name) = 'super admin')
        )
      `);

      // 7. Baru hapus user
      await pool.query(`
        DELETE FROM "user" 
        WHERE role_id NOT IN (SELECT id FROM role WHERE LOWER(name) = 'super admin')
      `);

      return NextResponse.json({
        success: true,
        message: "Semua data user (kecuali Super Admin) berhasil dibersihkan",
      });
    }

    // ---------------------------------------------------------
    // LOGIKA 2: AKSI YANG MEMBUTUHKAN ID (Hapus Role / Bersihkan User per Role)
    // ---------------------------------------------------------
    if (!roleId) {
      return NextResponse.json(
        { success: false, message: "id wajib diisi" },
        { status: 400 }
      );
    }

    // Cek apakah role ada
    const check = await pool.query(`SELECT name FROM role WHERE id = $1`, [roleId]);
    if (check.rowCount === 0) {
      return NextResponse.json(
        { success: false, message: "Role tidak ditemukan" },
        { status: 404 }
      );
    }

    const roleName = check.rows[0].name.toLowerCase();

    // A. BERSIHKAN USER PER ROLE
    if (action === "clear_users") {
      // Proteksi tambahan: Jangan izinkan bersihkan user Super Admin lewat aksi ini
      if (roleName === 'super admin') {
        return NextResponse.json(
          { success: false, message: "Data Super Admin tidak boleh dibersihkan!" },
          { status: 403 }
        );
      }

      // Verifikasi password Super Admin
      const { password } = body;

      if (!password) {
        return NextResponse.json(
          { success: false, message: "Password verifikasi wajib diisi" },
          { status: 400 }
        );
      }

      // Verifikasi password dengan user yang sedang login (Super Admin)
      let bcrypt;
      try {
        bcrypt = await import('bcrypt');
      } catch (err) {
        console.error('Failed to import bcrypt:', err);
        return NextResponse.json(
          { success: false, message: "Error sistem: bcrypt tidak tersedia" },
          { status: 500 }
        );
      }

      // Cari user Super Admin
      const superAdminRole = await pool.query(
        `SELECT id FROM role WHERE LOWER(name) = 'super admin' LIMIT 1`
      );

      if (superAdminRole.rowCount === 0) {
        return NextResponse.json(
          { success: false, message: "Role Super Admin tidak ditemukan" },
          { status: 404 }
        );
      }

      // Ambil semua user Super Admin dan cek password
      const superAdmins = await pool.query(
        `SELECT password FROM "user" WHERE role_id = $1`,
        [superAdminRole.rows[0].id]
      );

      if (superAdmins.rowCount === 0) {
        return NextResponse.json(
          { success: false, message: "Tidak ada Super Admin yang terdaftar" },
          { status: 404 }
        );
      }

      // Verifikasi password dengan salah satu Super Admin
      let passwordValid = false;
      for (const admin of superAdmins.rows) {
        try {
          const isValid = await bcrypt.compare(password, admin.password);
          if (isValid) {
            passwordValid = true;
            break;
          }
        } catch (err) {
          console.error('Bcrypt compare error:', err);
        }
      }

      if (!passwordValid) {
        return NextResponse.json(
          { success: false, message: "Password Super Admin salah!" },
          { status: 401 }
        );
      }

      // Jika password valid, lanjutkan hapus user
      // Hapus data secara cascade (dari child ke parent)
      // Urutan: child terdalam -> parent

      // 1. Hapus stock_opname_item (child dari stock_opname)
      await pool.query(`
        DELETE FROM stock_opname_item 
        WHERE stock_opname_id IN (
          SELECT so.id FROM stock_opname so
          INNER JOIN outlet_keeper ok ON so.outlet_keeper_id = ok.id
          INNER JOIN "user" u ON ok.user_id = u.id
          WHERE u.role_id = $1
        )
      `, [roleId]);

      // 2. Hapus warehouse_sale_complaint (child dari outlet_keeper)
      await pool.query(`
        DELETE FROM warehouse_sale_complaint 
        WHERE outlet_keeper_id IN (
          SELECT ok.id FROM outlet_keeper ok
          INNER JOIN "user" u ON ok.user_id = u.id
          WHERE u.role_id = $1
        )
      `, [roleId]);

      // 3. Hapus stock_opname (child dari outlet_keeper)
      await pool.query(`
        DELETE FROM stock_opname 
        WHERE outlet_keeper_id IN (
          SELECT ok.id FROM outlet_keeper ok
          INNER JOIN "user" u ON ok.user_id = u.id
          WHERE u.role_id = $1
        )
      `, [roleId]);

      // 4. Hapus outlet_keeper (child dari user)
      await pool.query(`
        DELETE FROM outlet_keeper 
        WHERE user_id IN (SELECT id FROM "user" WHERE role_id = $1)
      `, [roleId]);

      // 5. Hapus warehouse_admin (child dari user)
      await pool.query(`
        DELETE FROM warehouse_admin 
        WHERE user_id IN (SELECT id FROM "user" WHERE role_id = $1)
      `, [roleId]);

      // 6. Hapus management_admin (child dari user)
      await pool.query(`
        DELETE FROM management_admin 
        WHERE user_id IN (SELECT id FROM "user" WHERE role_id = $1)
      `, [roleId]);

      // 7. Baru hapus user
      await pool.query(`DELETE FROM "user" WHERE role_id = $1`, [roleId]);

      return NextResponse.json({
        success: true,
        message: `Semua user dengan role ${check.rows[0].name} berhasil dibersihkan`,
      });
    }

    // B. DEFAULT: HAPUS ROLE (Cek Foreign Key biasanya diperlukan di sini)
    if (roleName === 'super admin') {
      return NextResponse.json(
        { success: false, message: "Role Super Admin tidak dapat dihapus!" },
        { status: 403 }
      );
    }

    const { password } = body;
    if (!password) {
      return NextResponse.json({ success: false, message: "Password verifikasi wajib diisi" }, { status: 400 });
    }

    let bcrypt;
    try {
      bcrypt = await import("bcrypt");
    } catch(e) {
      return NextResponse.json({ success: false, message: "Error bcrypt" }, { status: 500 });
    }

    const superAdminRole = await pool.query(
      `SELECT id FROM role WHERE LOWER(name) = 'super admin' LIMIT 1`
    );
    if ((superAdminRole.rowCount ?? 0) > 0) {
      const superAdmins = await pool.query(
        `SELECT password FROM "user" WHERE role_id = $1`, [superAdminRole.rows[0].id]
      );
      let passwordValid = false;
      for (const admin of superAdmins.rows) {
        try {
          if (await bcrypt.compare(password, admin.password)) {
            passwordValid = true;
            break;
          }
        } catch(e){}
      }
      if (!passwordValid) {
        return NextResponse.json({ success: false, message: "Password Super Admin salah!" }, { status: 401 });
      }
    }

    await pool.query(`DELETE FROM role WHERE id = $1`, [roleId]);

    return NextResponse.json({
      success: true,
      message: "Role berhasil dihapus",
    });

  } catch (error: any) {
    console.error("DELETE Role Error:", error);
    return NextResponse.json(
      { success: false, message: "Gagal memproses permintaan", error: error.message },
      { status: 500 }
    );
  }
}