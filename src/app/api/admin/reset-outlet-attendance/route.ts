import { NextRequest, NextResponse } from "next/server";
import { getPool } from "@/lib/database";
import {
  findUserById,
  readAuthFromRequestPerUserAsync,
  verifyPasswordBcrypt,
} from "@/lib/auth";

export const runtime = "nodejs";

function normalizeRoleName(name: string | null | undefined): string {
  return String(name || "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

export async function GET(req: NextRequest) {
  try {
    const { user, error } = await readAuthFromRequestPerUserAsync(req);
    if (error || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const role = normalizeRoleName(user.role);
    if (!(role === "super admin" || role === "superadmin")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const pool = getPool();
    const url = new URL(req.url);
    const limitParam = Number(url.searchParams.get("limit") || 50);
    const limit = Number.isFinite(limitParam)
      ? Math.max(1, Math.min(200, limitParam))
      : 50;

    const countRes = await pool.query(
      `SELECT COUNT(*)::bigint AS outlet_attendance_count FROM outlet_attendance`
    );

    const rowsRes = await pool.query(
      `
      SELECT
        oa.id,
        oa.outlet_id,
        o.name AS outlet_name,
        oa.outlet_keeper_id,
        ok.full_name AS outlet_keeper_name,
        oa.user_id,
        u.username AS username,
        oa.check_in_time,
        oa.check_out_time,
        oa.status,
        oa.note,
        oa.created_at
      FROM outlet_attendance oa
      LEFT JOIN outlet o ON o.id = oa.outlet_id
      LEFT JOIN outlet_keeper ok ON ok.id = oa.outlet_keeper_id
      LEFT JOIN "user" u ON u.id = oa.user_id
      ORDER BY oa.created_at DESC NULLS LAST
      LIMIT $1;
      `,
      [limit]
    );

    return NextResponse.json({
      data: {
        outlet_attendance_count: Number(
          countRes.rows?.[0]?.outlet_attendance_count || 0
        ),
        rows: rowsRes.rows,
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Failed to fetch attendance count" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const client = await getPool().connect();
  try {
    const { user, error } = await readAuthFromRequestPerUserAsync(req);
    if (error || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const role = normalizeRoleName(user.role);
    if (!(role === "super admin" || role === "superadmin")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await req.json().catch(() => ({}));
    const password = typeof body?.password === "string" ? body.password : "";
    const ids = Array.isArray(body?.ids) ? body.ids : [];

    if (!password) {
      return NextResponse.json(
        { error: "password is required" },
        { status: 400 }
      );
    }

    const dbUser = await findUserById(user.id);
    if (!dbUser) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const ok = await verifyPasswordBcrypt(password, dbUser.password);
    if (!ok) {
      return NextResponse.json({ error: "Password salah" }, { status: 401 });
    }

    await client.query("BEGIN");

    let deletedCount = 0;
    
    if (ids.length > 0) {
      // Delete specific records
      const placeholders = ids.map((_, index) => `$${index + 1}`).join(', ');
      const deleteRes = await client.query(
        `DELETE FROM outlet_attendance WHERE id IN (${placeholders}) RETURNING id`,
        ids
      );
      deletedCount = deleteRes.rowCount;
    } else {
      // Delete all records
      const beforeCount = await client.query(
        `SELECT COUNT(*)::bigint AS cnt FROM outlet_attendance`
      );
      await client.query(`DELETE FROM outlet_attendance`);
      deletedCount = Number(beforeCount.rows?.[0]?.cnt || 0);
    }

    await client.query("COMMIT");

    return NextResponse.json({
      success: true,
      deleted: {
        outlet_attendance: deletedCount,
      },
    });
  } catch (err: any) {
    try {
      await client.query("ROLLBACK");
    } catch {}

    return NextResponse.json(
      { error: err?.message || "Failed to reset attendance" },
      { status: 500 }
    );
  } finally {
    client.release();
  }
}
