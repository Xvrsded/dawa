import { NextRequest, NextResponse } from "next/server";
import {
  readAuthFromRequestPerUserAsync,
  getOutletIdForUser,
} from "@/lib/auth";
import { getPool } from "@/lib/database";

export async function GET(req: NextRequest) {
  try {
    const { user, error } = await readAuthFromRequestPerUserAsync(req);
    if (error || !user)
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    // Optionally enrich with latest full profile and outlet
    const outlet_id = await getOutletIdForUser(user.id);
    const pool = getPool();
    const res = await pool.query(
      'SELECT full_name, email, phone FROM "user" WHERE id = $1 LIMIT 1',
      [user.id]
    );
    const full = res.rowCount ? res.rows[0] : {};
    return NextResponse.json(
      {
        user: {
          ...user,
          full_name: full.full_name ?? null,
          email: full.email ?? null,
          phone: full.phone ?? null,
          outlet_id: outlet_id ?? null,
        },
      },
      { status: 200 }
    );
  } catch (err: any) {
    console.error("GET /api/auth/me error:", err);
    return NextResponse.json(
      { error: err?.message || "Failed" },
      { status: 500 }
    );
  }
}
