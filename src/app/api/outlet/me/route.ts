import { NextRequest, NextResponse } from "next/server";
import { getPool } from "@/lib/database";
import {
  readAuthFromRequestPerUserAsync,
  getOutletIdForUser,
} from "@/lib/auth";

export async function GET(req: NextRequest) {
  try {
    const { user, error } = await readAuthFromRequestPerUserAsync(req);
    if (error || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const outletId = user.outlet_id || (await getOutletIdForUser(user.id));
    if (!outletId) {
      return NextResponse.json({ data: null });
    }
    const pool = getPool();
    const res = await pool.query(
      `SELECT id, name, phone, schedule_in, schedule_out FROM outlet WHERE id = $1 LIMIT 1`,
      [outletId]
    );
    if (res.rowCount === 0) {
      return NextResponse.json({ data: null });
    }
    const row = res.rows[0];
    return NextResponse.json({
      data: {
        id: row.id,
        name: row.name,
        phone: row.phone,
        schedule_in: row.schedule_in,
        schedule_out: row.schedule_out,
      },
    });
  } catch (e: any) {
    return NextResponse.json(
      { error: e?.message || "Server error" },
      { status: 500 }
    );
  }
}
