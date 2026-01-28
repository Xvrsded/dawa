import { NextRequest, NextResponse } from "next/server";
import { getPool } from "@/lib/database";
import { readAuthFromRequestPerUserAsync } from "@/lib/auth";

const SETTING_KEY = "AUTO_VERIFIED_WAREHOUSE_SALE";

function normalizeBool(value: unknown): boolean | null {
  if (typeof value === "boolean") return value;
  if (typeof value === "string") {
    const v = value.trim().toLowerCase();
    if (v === "true") return true;
    if (v === "false") return false;
  }
  return null;
}

async function requireAdmin(req: NextRequest) {
  const { user, error } = await readAuthFromRequestPerUserAsync(req);
  if (error || !user) {
    return { ok: false as const, response: NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 }) };
  }

  const role = String(user.role || "").toLowerCase().trim();
  const allowed = role === "super admin" || role === "superadmin" || role === "admin" || role === "management";
  if (!allowed) {
    return { ok: false as const, response: NextResponse.json({ success: false, message: "Forbidden" }, { status: 403 }) };
  }

  return { ok: true as const, user };
}

export async function GET(req: NextRequest) {
  try {
    const auth = await requireAdmin(req);
    if (!auth.ok) return auth.response;

    const pool = getPool();
    const result = await pool.query(
      `SELECT id, "key", "value", "type", description, created_at, updated_at, archived
       FROM setting
       WHERE "key" = $1
       LIMIT 1`,
      [SETTING_KEY]
    );

    if (result.rowCount === 0) {
      return NextResponse.json({
        success: true,
        data: {
          id: null,
          key: SETTING_KEY,
          value: "false",
          type: "BOOLEAN",
          description: null,
          created_at: null,
          updated_at: null,
          archived: false,
          exists: false,
        },
      });
    }

    const row = result.rows[0];
    return NextResponse.json({
      success: true,
      data: {
        ...row,
        exists: true,
      },
    });
  } catch (error: any) {
    console.error("❌ GET /api/admin/warehouse-auto-verify error:", error);
    return NextResponse.json(
      { success: false, message: "Internal Server Error" },
      { status: 500 }
    );
  }
}

export async function PUT(req: NextRequest) {
  try {
    const auth = await requireAdmin(req);
    if (!auth.ok) return auth.response;

    const pool = getPool();
    const payload = await req.json().catch(() => ({}));

    const desired = normalizeBool(payload?.value);
    if (desired === null) {
      return NextResponse.json(
        { success: false, message: "value harus boolean (true/false)" },
        { status: 400 }
      );
    }

    const valueStr = desired ? "true" : "false";

    const saved = await pool.query(
      `INSERT INTO setting ("key", "value", "type", description, archived, updated_at)
       VALUES ($1, $2, 'BOOLEAN', $3, FALSE, NOW())
       ON CONFLICT ("key")
       DO UPDATE SET
         "value" = EXCLUDED."value",
         "type" = 'BOOLEAN',
         archived = FALSE,
         updated_at = NOW()
       RETURNING id, "key", "value", "type", description, created_at, updated_at, archived`,
      [SETTING_KEY, valueStr, "Auto verified warehouse sale"]
    );

    return NextResponse.json({ success: true, data: saved.rows[0] });
  } catch (error: any) {
    console.error("❌ PUT /api/admin/warehouse-auto-verify error:", error);
    return NextResponse.json(
      { success: false, message: "Internal Server Error" },
      { status: 500 }
    );
  }
}
