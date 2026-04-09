import { NextRequest, NextResponse } from "next/server";
import { getPool } from "../lib/database";
import { signJWT, verifyJWT } from "./jwt";
import crypto from "crypto";
import bcrypt from "bcrypt";

// Role name is read from DB (table role.name)
export type RoleName = string;

export interface AuthUser {
  id: string;
  username: string;
  full_name: string | null;
  email: string | null;
  phone: string | null;
  role: RoleName | null;
  outlet_id?: string | null;
  is_active?: boolean;
}

const DEFAULT_JWT_EXPIRES_SEC = 60 * 60 * 24; // 24h
const AUTH_COOKIE_NAME = "auth_token";

// Password hashing/verification using bcrypt with 12 salt rounds
export async function hashPasswordBcrypt(password: string): Promise<string> {
  const saltRounds = 12;
  return await bcrypt.hash(password, saltRounds);
}

export async function verifyPasswordBcrypt(
  password: string,
  stored: string
): Promise<boolean> {
  if (!stored) return false;
  // For legacy/plaintext (temporary), fallback to direct compare if hash does not look like bcrypt
  const isBcrypt =
    stored.startsWith("$2a$") ||
    stored.startsWith("$2b$") ||
    stored.startsWith("$2y$");
  if (!isBcrypt) return password === stored;
  return await bcrypt.compare(password, stored);
}

export async function findUserByUsername(
  username: string
): Promise<(AuthUser & { password: string }) | null> {
  const pool = getPool();
  const trimmed = username.trim();
  const sql = `
    SELECT u.id, u.username, u.full_name, u.email, u.phone, u.password, u.is_active, r.name AS role,
           (SELECT ok2.outlet_id FROM outlet_keeper ok2 
            WHERE ok2.user_id = u.id 
            ORDER BY ok2.created_at DESC NULLS LAST 
            LIMIT 1) AS outlet_id,
           u.updated_at,
           u.created_at
    FROM "user" u
    LEFT JOIN role r ON r.id = u.role_id
    WHERE LOWER(TRIM(u.username)) = LOWER($1)
    ORDER BY COALESCE(u.updated_at, u.created_at) DESC NULLS LAST
    LIMIT 1
  `;
  const result = await pool.query(sql, [trimmed]);
  if (result.rowCount === 0) return null;
  const row = result.rows[0];
  return {
    id: row.id,
    username: row.username,
    full_name: row.full_name ?? null,
    email: row.email ?? null,
    phone: row.phone ?? null,
    role: (row.role as RoleName) ?? null,
    outlet_id: row.outlet_id ?? null,
    password: row.password as string,
    is_active: row.is_active ?? true,
  };
}

// Find user by id (includes password for per-user secret derivation)
 export async function findUserById(
  id: string
 ): Promise<(AuthUser & { password: string }) | null> {
  const pool = getPool();
  const sql = `
    SELECT u.id, u.username, u.full_name, u.email, u.phone, u.password, u.is_active, r.name AS role,
           (SELECT ok2.outlet_id FROM outlet_keeper ok2 
            WHERE ok2.user_id = u.id 
            ORDER BY ok2.created_at DESC NULLS LAST 
            LIMIT 1) AS outlet_id,
           u.updated_at,
           u.created_at
    FROM "user" u
    LEFT JOIN role r ON r.id = u.role_id
    WHERE u.id = $1
    ORDER BY COALESCE(u.updated_at, u.created_at) DESC NULLS LAST
    LIMIT 1
  `;
  const result = await pool.query(sql, [id]);
  if (result.rowCount === 0) return null;
  const row = result.rows[0];
  return {
    id: row.id,
    username: row.username,
    full_name: row.full_name ?? null,
    email: row.email ?? null,
    phone: row.phone ?? null,
    role: (row.role as RoleName) ?? null,
    outlet_id: row.outlet_id ?? null,
    password: row.password as string,
    is_active: row.is_active ?? true,
  };
}

export function createAuthCookie(user: AuthUser, secret: string): string {
  const token = signJWT(
    {
      sub: user.id,
      username: user.username,
      role: user.role,
    },
    secret,
    { expiresInSeconds: DEFAULT_JWT_EXPIRES_SEC }
  );
  const isProd = process.env.NODE_ENV === "production";
  const cookie = `${AUTH_COOKIE_NAME}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${DEFAULT_JWT_EXPIRES_SEC}; ${
    isProd ? "Secure; " : ""
  }`;
  return cookie;
}

// Master secret for deriving per-user JWT secrets.
export function getJwtMasterSecret(): string {
  const secret =
    process.env.JWT_MASTER_SECRET ||
    process.env.JWT_SECRET ||
    process.env.NEXTAUTH_SECRET ||
    "";
  if (!secret) {
    if (process.env.NODE_ENV !== "production") {
      console.warn(
        "JWT master secret is not configured. Using a development-only fallback secret."
      );
      return "dev-only-insecure-jwt-master-secret-change-me";
    }
    throw new Error(
      "JWT master secret not configured (set JWT_MASTER_SECRET or JWT_SECRET)"
    );
  }
  return secret;
}

export function derivePerUserSecretFromHash(
  hash: string,
  master?: string
): string {
  const key = master ?? getJwtMasterSecret();
  return crypto.createHmac("sha256", key).update(hash).digest("hex");
}

function decodeJwtPayloadUnsafe(token: string): any | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const payload = parts[1];
    const pad = 4 - (payload.length % 4 || 4);
    const normalized =
      payload.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat(pad);
    const json = Buffer.from(normalized, "base64").toString("utf8");
    return JSON.parse(json);
  } catch {
    return null;
  }
}

export function readAuthFromRequest(
  req: NextRequest,
  secret: string
): { user?: AuthUser; error?: string } {
  const token = req.cookies.get(AUTH_COOKIE_NAME)?.value;
  if (!token) return { error: "No token" };
  // Try verify with provided secret (legacy/global)
  let res = verifyJWT(token, secret);
  let payload: any = res.payload as any;
  if (!res.valid || !res.payload) {
    // Fallback: per-user derived secret
    const decoded = decodeJwtPayloadUnsafe(token);
    if (!decoded?.sub) return { error: res.error || "Invalid token" };
    const userId = String(decoded.sub);
    // Synchronous function cannot fetch DB; but we can mark as invalid here.
    // To preserve compatibility, perform a soft-decode only for user fields when legacy verify passes.
    // For full per-user validation, use readAuthFromRequestPerUserAsync.
    return { error: res.error || "Invalid token" };
  }
  const user: AuthUser = {
    id: payload.sub,
    username: payload.username,
    full_name: null,
    email: null,
    phone: null,
    role: payload.role as RoleName | null,
  };
  return { user };
}

// Async variant for per-user secret verification (staged migration support)
export async function readAuthFromRequestPerUserAsync(
  req: NextRequest
): Promise<{ user?: AuthUser; error?: string }> {
  const token = req.cookies.get(AUTH_COOKIE_NAME)?.value;
  if (!token) return { error: "No token" };
  const payload = decodeJwtPayloadUnsafe(token);
  if (!payload?.sub) return { error: "Invalid token payload" };
  const dbUser = await findUserById(String(payload.sub));
  if (!dbUser) return { error: "User not found" };
  const master = getJwtMasterSecret();
  const perUserSecret = derivePerUserSecretFromHash(dbUser.password, master);
  const res = verifyJWT(token, perUserSecret);
  if (!res.valid || !res.payload)
    return { error: res.error || "Invalid token" };
  const p = res.payload as any;
  const user: AuthUser = {
    id: dbUser.id,
    username: dbUser.username,
    full_name: dbUser.full_name ?? null,
    email: dbUser.email ?? null,
    phone: dbUser.phone ?? null,
    role: dbUser.role as RoleName | null,
    outlet_id: dbUser.outlet_id ?? null,
  };
  return { user };
}

export function requireRoles(
  req: NextRequest,
  roles: RoleName[],
  secret: string
): NextResponse | null {
  const { user, error } = readAuthFromRequest(req, secret);
  if (error || !user)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (user.role && roles.includes(user.role)) return null;
  return NextResponse.json({ error: "Forbidden" }, { status: 403 });
}

export function getJwtSecret(): string {
  // Kept for backward compatibility; returns master secret.
  return getJwtMasterSecret();
}

export const AUTH_COOKIE = AUTH_COOKIE_NAME;

// Resolve outlet_id for a user
export async function getOutletIdForUser(
  userId: string
): Promise<string | null> {
  const pool = getPool();
  const res = await pool.query(
    "SELECT outlet_id FROM outlet_keeper WHERE user_id = $1 ORDER BY created_at DESC NULLS LAST LIMIT 1",
    [userId]
  );
  if (res.rowCount === 0) return null;
  return res.rows[0].outlet_id as string;
}

// Resolve outlet_keeper_id for a user
export async function getOutletKeeperIdForUser(
  userId: string
): Promise<string | null> {
  const pool = getPool();
  const res = await pool.query(
    "SELECT id FROM outlet_keeper WHERE user_id = $1 ORDER BY created_at DESC NULLS LAST LIMIT 1",
    [userId]
  );
  if (res.rowCount === 0) return null;
  return res.rows[0].id as string;
}
