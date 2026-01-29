import { NextRequest, NextResponse } from "next/server";
import { getPool } from "@/lib/database";
import { readAuthFromRequestPerUserAsync } from "@/lib/auth";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  try {
    const { user, error } = await readAuthFromRequestPerUserAsync(req);
    if (error || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const pool = getPool();

    const url = new URL(req.url);
    const includeArchived =
      String(url.searchParams.get("include_archived") || "").toLowerCase() ===
      "true";

    const sql = `
      SELECT
        id,
        bank_name,
        account_number,
        account_name,
        created_at,
        updated_at,
        archived
      FROM maintenance_operational_bank_accounts
      WHERE ($1::boolean = true) OR COALESCE(archived, false) = false
      ORDER BY created_at DESC NULLS LAST;
    `;

    const res = await pool.query(sql, [includeArchived]);
    return NextResponse.json({ data: res.rows });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Failed to fetch bank accounts" },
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

    // Only allow management admin (same pattern used in topup decision)
    const mgmtRes = await client.query(
      `SELECT id FROM management_admin WHERE user_id = $1 ORDER BY created_at DESC NULLS LAST LIMIT 1`,
      [user.id]
    );
    if (mgmtRes.rowCount === 0) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await req.json().catch(() => ({}));
    const bank_name = typeof body?.bank_name === "string" ? body.bank_name.trim() : "";
    const account_number =
      typeof body?.account_number === "string" ? body.account_number.trim() : "";
    const account_name =
      typeof body?.account_name === "string" ? body.account_name.trim() : "";

    if (!bank_name || !account_number || !account_name) {
      return NextResponse.json(
        { error: "bank_name, account_number, account_name are required" },
        { status: 400 }
      );
    }

    if (!/^[0-9]+$/.test(account_number)) {
      return NextResponse.json(
        { error: "account_number hanya boleh angka" },
        { status: 400 }
      );
    }

    const sql = `
      INSERT INTO maintenance_operational_bank_accounts
        (id, bank_name, account_number, account_name, created_at, updated_at, archived)
      VALUES (uuid_generate_v4(), $1, $2, $3, NOW(), NOW(), false)
      RETURNING
        id,
        bank_name,
        account_number,
        account_name,
        created_at,
        updated_at,
        archived;
    `;

    const res = await client.query(sql, [bank_name, account_number, account_name]);
    return NextResponse.json(res.rows[0]);
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Failed to create bank account" },
      { status: 500 }
    );
  } finally {
    client.release();
  }
}

export async function PUT(req: NextRequest) {
  const client = await getPool().connect();
  try {
    const { user, error } = await readAuthFromRequestPerUserAsync(req);
    if (error || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const mgmtRes = await client.query(
      `SELECT id FROM management_admin WHERE user_id = $1 ORDER BY created_at DESC NULLS LAST LIMIT 1`,
      [user.id]
    );
    if (mgmtRes.rowCount === 0) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await req.json().catch(() => ({}));
    const id = typeof body?.id === "string" ? body.id : "";
    const bank_name = typeof body?.bank_name === "string" ? body.bank_name.trim() : "";
    const account_number =
      typeof body?.account_number === "string" ? body.account_number.trim() : "";
    const account_name =
      typeof body?.account_name === "string" ? body.account_name.trim() : "";

    if (!id) {
      return NextResponse.json({ error: "id is required" }, { status: 400 });
    }

    if (!bank_name || !account_number || !account_name) {
      return NextResponse.json(
        { error: "bank_name, account_number, account_name are required" },
        { status: 400 }
      );
    }

    if (!/^[0-9]+$/.test(account_number)) {
      return NextResponse.json(
        { error: "account_number hanya boleh angka" },
        { status: 400 }
      );
    }

    const sql = `
      UPDATE maintenance_operational_bank_accounts
      SET bank_name = $1,
          account_number = $2,
          account_name = $3,
          updated_at = NOW()
      WHERE id = $4
      RETURNING
        id,
        bank_name,
        account_number,
        account_name,
        created_at,
        updated_at,
        archived;
    `;

    const res = await client.query(sql, [bank_name, account_number, account_name, id]);
    if (res.rowCount === 0) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    return NextResponse.json(res.rows[0]);
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Failed to update bank account" },
      { status: 500 }
    );
  } finally {
    client.release();
  }
}

export async function DELETE(req: NextRequest) {
  const client = await getPool().connect();
  try {
    const { user, error } = await readAuthFromRequestPerUserAsync(req);
    if (error || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const mgmtRes = await client.query(
      `SELECT id FROM management_admin WHERE user_id = $1 ORDER BY created_at DESC NULLS LAST LIMIT 1`,
      [user.id]
    );
    if (mgmtRes.rowCount === 0) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await req.json().catch(() => ({}));
    const id = typeof body?.id === "string" ? body.id : "";
    if (!id) {
      return NextResponse.json({ error: "id is required" }, { status: 400 });
    }

    const res = await client.query(
      `DELETE FROM maintenance_operational_bank_accounts WHERE id = $1`,
      [id]
    );

    if (res.rowCount === 0) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Failed to delete bank account" },
      { status: 500 }
    );
  } finally {
    client.release();
  }
}
