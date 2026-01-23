import { NextRequest, NextResponse } from "next/server";
import { getPool } from "@/lib/database";
import { readAuthFromRequestPerUserAsync, hashPasswordBcrypt } from "@/lib/auth";

export async function PUT(req: NextRequest) {
  try {
    const { user, error: authError } = await readAuthFromRequestPerUserAsync(req);
    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { newPassword } = await req.json().catch(() => ({}));

    if (!newPassword || newPassword.length < 4) {
      return NextResponse.json(
        { error: "Password baru minimal 4 karakter" },
        { status: 400 }
      );
    }

    const hashed = await hashPasswordBcrypt(newPassword);
    const pool = getPool();

    // Update password and return full user data for cookie re-issuance
    const result = await pool.query(
      `UPDATE "user" 
       SET password = $1, updated_at = NOW() 
       WHERE id = $2 
       RETURNING id, username, full_name, email, phone, password`,
      [hashed, user.id]
    );

    if (result.rowCount === 0) {
      return NextResponse.json({ error: "User tidak ditemukan" }, { status: 404 });
    }

    const updatedUser = result.rows[0];

    // Re-issue cookie so user stays logged in
    const { password: _omit, ...userData } = updatedUser;
    
    // Resolve role name if needed (useAuth usually expects it)
    const roleRes = await pool.query('SELECT name FROM role WHERE id = (SELECT role_id FROM "user" WHERE id = $1)', [userData.id]);
    userData.role = roleRes.rows[0]?.name || null;

    const {
      createAuthCookie,
      getJwtMasterSecret,
      derivePerUserSecretFromHash,
    } = await import("@/lib/auth");

    const master = getJwtMasterSecret();
    const perUserSecret = derivePerUserSecretFromHash(updatedUser.password, master);
    const cookie = createAuthCookie(userData, perUserSecret);

    return new NextResponse(
      JSON.stringify({ success: true, message: "Password berhasil diubah" }),
      {
        status: 200,
        headers: {
          "Content-Type": "application/json",
          "Set-Cookie": cookie,
        },
      }
    );
  } catch (err: any) {
    console.error("Password change API error:", err);
    return NextResponse.json(
      { error: err?.message || "Gagal mengubah password" },
      { status: 500 }
    );
  }
}
