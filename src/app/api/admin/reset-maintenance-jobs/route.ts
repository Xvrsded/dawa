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

function quoteIdent(ident: string): string {
  return `"${String(ident).replace(/"/g, '""')}"`;
}

function quoteQualifiedName(name: string): string {
  const parts = String(name).split(".");
  if (parts.length === 2) {
    return `${quoteIdent(parts[0])}.${quoteIdent(parts[1])}`;
  }
  return quoteIdent(name);
}

export async function GET(req: NextRequest) {
  try {
    const { user, error } = await readAuthFromRequestPerUserAsync(req);
    if (error || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const pool = getPool();
    const url = new URL(req.url);
    const limitParam = Number(url.searchParams.get("limit") || 50);
    const limit = Number.isFinite(limitParam)
      ? Math.max(1, Math.min(200, limitParam))
      : 50;

    const countRes = await pool.query(
      `SELECT COUNT(*)::bigint AS maintenance_job_count FROM maintenance_job`
    );

    const rowsRes = await pool.query(
      `
      SELECT
        mj.id,
        mj.outlet_id,
        o.name AS outlet_name,
        mj.requested_at,
        mj.title,
        mj.description,
        mj.priority,
        mj.status,
        mj.assigned_at,
        mj.completed_at,
        mj.resolution_note,
        mj.created_at,
        mj.updated_at
      FROM maintenance_job mj
      LEFT JOIN outlet o ON o.id = mj.outlet_id
      ORDER BY mj.created_at DESC NULLS LAST
      LIMIT $1;
      `,
      [limit]
    );

    return NextResponse.json({
      data: {
        maintenance_job_count: Number(
          countRes.rows?.[0]?.maintenance_job_count || 0
        ),
        rows: rowsRes.rows,
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Failed to fetch maintenance job count" },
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
    const selectedIds = Array.isArray(body?.selectedIds) ? body.selectedIds : [];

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
    
    if (selectedIds.length > 0) {
      // Delete specific selected IDs
      const validIds = selectedIds.filter((id: any) => typeof id === 'string' && id.trim() !== '');
      if (validIds.length === 0) {
        await client.query("ROLLBACK");
        return NextResponse.json({ error: "No valid IDs provided" }, { status: 400 });
      }
      
      // Delete dependent records first
      await client.query(
        `DELETE FROM maintenance_job_technician WHERE maintenance_job_id = ANY($1::uuid[])`,
        [validIds]
      );
      await client.query(
        `DELETE FROM maintenance_job_asset WHERE maintenance_job_id = ANY($1::uuid[])`,
        [validIds]
      );
      await client.query(
        `DELETE FROM maintenance_job_item WHERE maintenance_job_id = ANY($1::uuid[])`,
        [validIds]
      );
      
      // Delete main records
      const result = await client.query(
        `DELETE FROM maintenance_job WHERE id = ANY($1::uuid[])`,
        [validIds]
      );
      deletedCount = result.rowCount || 0;
    } else {
      // Delete all records (original behavior)
      const before = await client.query(
        `SELECT COUNT(*)::bigint AS cnt FROM maintenance_job`
      );

      // Delete dependent tables first to avoid FK violations
      const fkRes = await client.query(
        `
        SELECT conrelid::regclass::text AS table_name
        FROM pg_constraint
        WHERE confrelid = 'maintenance_job'::regclass
          AND contype = 'f';
        `
      );

      for (const row of fkRes.rows || []) {
        const tableName = String(row.table_name || "");
        if (!tableName) continue;
        await client.query(`DELETE FROM ${quoteQualifiedName(tableName)}`);
      }

      // Best-effort cleanup for common child tables (no-op if already emptied)
      await client.query(`DELETE FROM maintenance_job_technician`);
      await client.query(`DELETE FROM maintenance_job_item`);
      await client.query(`DELETE FROM maintenance_job`);
      
      deletedCount = Number(before.rows?.[0]?.cnt || 0);
    }

    await client.query("COMMIT");

    return NextResponse.json({
      success: true,
      deleted: {
        maintenance_job: deletedCount,
      },
    });
  } catch (err: any) {
    try {
      await client.query("ROLLBACK");
    } catch {}

    return NextResponse.json(
      { error: err?.message || "Failed to reset maintenance jobs" },
      { status: 500 }
    );
  } finally {
    client.release();
  }
}
