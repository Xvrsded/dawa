import { NextRequest, NextResponse } from "next/server";
import {
  findUserByUsername,
  verifyPasswordBcrypt,
  createAuthCookie,
  getJwtMasterSecret,
  getOutletIdForUser,
  derivePerUserSecretFromHash,
} from "../../../../lib/auth";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const { username, password } = body || {};

    const usernameInput = typeof username === "string" ? username.trim() : "";
    const passwordInput = typeof password === "string" ? password : "";

    if (!usernameInput || !passwordInput) {
      return NextResponse.json(
        { error: "username and password are required" },
        { status: 400 }
      );
    }

    const dbUser = await findUserByUsername(usernameInput);
    if (!dbUser) {
      return NextResponse.json(
        { error: "Invalid credentials" },
        { status: 401 }
      );
    }

    const ok = await verifyPasswordBcrypt(passwordInput, dbUser.password);
    if (!ok) {
      return NextResponse.json(
        { error: "Invalid credentials" },
        { status: 401 }
      );
    }

    // Check is_active setelah password benar
    if (dbUser.is_active === false) {
      return NextResponse.json(
        { error: "Akun Anda tidak aktif. Silakan hubungi administrator." },
        { status: 403 }
      );
    }

    const { password: _omit, ...user } = dbUser;
    // Enrich with outlet_id
    const outletId = await getOutletIdForUser(user.id);
    (user as any).outlet_id = outletId ?? null;
    // Derive per-user secret from user's bcrypt hash and a master secret
    const master = getJwtMasterSecret();
    const perUserSecret = derivePerUserSecretFromHash(dbUser.password, master);
    const cookie = createAuthCookie(user, perUserSecret);

    return new NextResponse(JSON.stringify({ user }), {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        "Set-Cookie": cookie,
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Login failed" },
      { status: 500 }
    );
  }
}
