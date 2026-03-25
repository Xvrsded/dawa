import { NextRequest, NextResponse } from "next/server";
import { query } from "@/lib/db";
import { getPool } from "@/lib/database";
import { readAuthFromRequestPerUserAsync } from "@/lib/auth";

// GET /api/outlet-keeper-salary?q=nama&outlet_id=uuid&start=YYYY-MM-DD&end=YYYY-MM-DD
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const q = searchParams.get("q");
    const outletId = searchParams.get("outlet_id");
    const start = searchParams.get("start");
    const end = searchParams.get("end");

    const params: unknown[] = [];
    const where: string[] = ["COALESCE(oks.archived, FALSE) = FALSE"];

    if (outletId) {
      params.push(outletId);
      where.push(`oks.outlet_id = $${params.length}`);
    }
    if (q) {
      params.push(`%${q.toLowerCase()}%`);
      where.push(`LOWER(ok.full_name) LIKE $${params.length}`);
    }
    if (start) {
      params.push(start);
      where.push(`oks.created_at::date >= $${params.length}`);
    }
    if (end) {
      params.push(end);
      where.push(`oks.created_at::date <= $${params.length}`);
    }

    const whereSql = `WHERE ${where.join(" AND ")}`;

    const sql = `
      SELECT
        oks.id,
        oks.outlet_keeper_id,
        COALESCE(ok.full_name, '') AS nama_karyawan,
          COALESCE(ok.wa_number, '') AS wa_number,
          oks.outlet_id,
        COALESCE(o.name, '') AS outlet_name,
          COALESCE(o.code, '') AS outlet_code,
        oks.base_salary,
        oks.salary_type,
        oks.created_at
      FROM outlet_keeper_salary oks
      LEFT JOIN outlet_keeper ok ON ok.id = oks.outlet_keeper_id
      LEFT JOIN outlet o ON o.id = oks.outlet_id
      ${whereSql}
      ORDER BY ok.full_name ASC NULLS LAST, oks.created_at DESC
    `;

    const rows = await query(sql, params);

    const data = rows.map((r: any) => ({
      id: r.id,
      outlet_keeper_id: r.outlet_keeper_id,
      nama_karyawan: r.nama_karyawan,
      outlet_id: r.outlet_id,
      outlet_name: r.outlet_name,
        outlet_code: r.outlet_code || "",
        wa_number: r.wa_number || "",
      base_salary: Number(r.base_salary || 0),
      salary_type: r.salary_type || "monthly",
    }));

    return NextResponse.json({ success: true, data });
  } catch (error) {
    console.error("outlet-keeper-salary GET error:", error);
    return NextResponse.json(
      { success: false, error: "Gagal memuat data gaji karyawan" },
      { status: 500 }
    );
  }
}

// POST /api/outlet-keeper-salary
// Body: { outletKeeperIds: string[], base_salary: number, salary_type: 'daily'|'weekly'|'monthly' }
export async function POST(req: NextRequest) {
  const client = await getPool().connect();
  try {
    const { user, error } = await readAuthFromRequestPerUserAsync(req);
    if (error || !user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const outletKeeperIds = Array.isArray(body?.outletKeeperIds)
      ? body.outletKeeperIds.map((x: any) => String(x || "").trim()).filter(Boolean)
      : [];
    const baseSalary = Number(body?.base_salary);
    const salaryType = String(body?.salary_type || "").trim().toLowerCase();

    if (outletKeeperIds.length === 0) {
      return NextResponse.json(
        { success: false, error: "Pilih minimal 1 karyawan" },
        { status: 400 }
      );
    }

    if (!Number.isFinite(baseSalary) || baseSalary < 0) {
      return NextResponse.json(
        { success: false, error: "Gaji pokok harus angka >= 0" },
        { status: 400 }
      );
    }

    if (!["daily", "weekly", "monthly"].includes(salaryType)) {
      return NextResponse.json(
        { success: false, error: "Periode gaji tidak valid" },
        { status: 400 }
      );
    }

    await client.query("BEGIN");

    await client.query(
      `
        INSERT INTO outlet_keeper_salary (
          outlet_id,
          outlet_keeper_id,
          base_salary,
          salary_type,
          created_at,
          updated_at
        )
        SELECT
          ok.outlet_id,
          ok.id,
          $1,
          $2,
          NOW(),
          NOW()
        FROM outlet_keeper ok
        WHERE ok.id = ANY($3::uuid[])
          AND COALESCE(ok.archived, FALSE) = FALSE
          AND NOT EXISTS (
            SELECT 1
            FROM outlet_keeper_salary oks
            WHERE oks.outlet_keeper_id = ok.id
              AND COALESCE(oks.archived, FALSE) = FALSE
          )
      `,
      [baseSalary, salaryType, outletKeeperIds]
    );

    const updated = await client.query(
      `
        UPDATE outlet_keeper_salary oks
        SET base_salary = $1,
            salary_type = $2,
            updated_at = NOW()
        WHERE COALESCE(oks.archived, FALSE) = FALSE
          AND oks.outlet_keeper_id = ANY($3::uuid[])
        RETURNING oks.id, oks.outlet_keeper_id
      `,
      [baseSalary, salaryType, outletKeeperIds]
    );

    await client.query("COMMIT");

    return NextResponse.json({
      success: true,
      updatedCount: updated.rowCount,
      updatedOutletKeeperIds: updated.rows.map((r: any) => r.outlet_keeper_id),
    });
  } catch (err: any) {
    try {
      await client.query("ROLLBACK");
    } catch {}
    return NextResponse.json(
      { success: false, error: err?.message || "Gagal menyimpan gaji karyawan" },
      { status: 500 }
    );
  } finally {
    client.release();
  }
}
