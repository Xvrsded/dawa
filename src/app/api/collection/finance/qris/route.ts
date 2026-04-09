import { NextRequest, NextResponse } from "next/server";
import { getPool } from "@/lib/database";
import { readAuthFromRequestPerUserAsync } from "@/lib/auth";
import { ensureCollectionSchema } from "@/lib/collection-schema";

const allowedStatus = new Set(["pending", "acc", "problem", "reject"]);

function normalizeDate(value: string | null) {
  if (!value) return null;
  const trimmed = value.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return null;
  return trimmed;
}

function normalizePositiveInt(
  value: string | null,
  fallback: number,
  max: number
) {
  const parsed = Number(value || fallback);
  if (!Number.isFinite(parsed) || parsed <= 0) return fallback;
  return Math.min(Math.floor(parsed), max);
}

function normalizeSortDir(value: string | null) {
  const dir = String(value || "desc").trim().toLowerCase();
  return dir === "asc" ? "ASC" : "DESC";
}

function normalizeQrisSortBy(value: string | null) {
  const sortBy = String(value || "trx_date").trim().toLowerCase();
  const map: Record<string, string> = {
    trx_date: "q.trx_date",
    outlet_name: "o.name",
    amount: "q.amount",
    finance_status: "q.finance_status",
    system_status: "q.system_status",
    trx_code: "q.trx_code",
  };
  return map[sortBy] || map.trx_date;
}

export async function GET(request: NextRequest) {
  const client = await getPool().connect();

  try {
    const { user, error } = await readAuthFromRequestPerUserAsync(request);
    if (error || !user) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }

    await ensureCollectionSchema(client);

    const { searchParams } = new URL(request.url);
    const outletId = (searchParams.get("outlet_id") || "").trim();
    const dateFrom = normalizeDate(searchParams.get("date_from"));
    const dateTo = normalizeDate(searchParams.get("date_to"));
    const status = (searchParams.get("finance_status") || "").trim().toLowerCase();
    const q = (searchParams.get("q") || "").trim();
    const sortBy = normalizeQrisSortBy(searchParams.get("sort_by"));
    const sortDir = normalizeSortDir(searchParams.get("sort_dir"));
    const page = normalizePositiveInt(searchParams.get("page"), 1, 100000);
    const limit = normalizePositiveInt(searchParams.get("limit"), 20, 100);

    const filters: string[] = ["q.archived = FALSE"];
    const params: any[] = [];

    if (outletId) {
      params.push(outletId);
      filters.push(`q.outlet_id = $${params.length}`);
    }

    if (dateFrom) {
      params.push(dateFrom);
      filters.push(`DATE(q.trx_date) >= $${params.length}`);
    }

    if (dateTo) {
      params.push(dateTo);
      filters.push(`DATE(q.trx_date) <= $${params.length}`);
    }

    if (status && allowedStatus.has(status)) {
      params.push(status);
      filters.push(`q.finance_status = $${params.length}`);
    }

    if (q) {
      params.push(`%${q}%`);
      const index = params.length;
      filters.push(`(
        COALESCE(q.trx_code, '') ILIKE $${index}
        OR COALESCE(q.finance_note, '') ILIKE $${index}
        OR COALESCE(q.system_status, '') ILIKE $${index}
        OR EXISTS (
          SELECT 1
          FROM outlet o2
          WHERE o2.id = q.outlet_id
            AND o2.name ILIKE $${index}
        )
      )`);
    }

    const where = filters.join(" AND ");

    const listParams = [...params, limit, (page - 1) * limit];

    const list = await client.query(
      `SELECT q.id,
              q.outlet_id,
              o.code AS outlet_code,
              o.name AS outlet_name,
              q.trx_code,
              q.trx_date,
              q.amount,
              q.system_status,
              q.finance_status,
              q.finance_note,
              q.updated_at
       FROM collection_qris_verification q
       JOIN outlet o ON o.id = q.outlet_id
       WHERE ${where}
      ORDER BY ${sortBy} ${sortDir}, q.created_at DESC
       LIMIT $${listParams.length - 1}
       OFFSET $${listParams.length}`,
      listParams
    );

    const counts = await client.query(
      `SELECT
          COUNT(*)::int AS total,
          COUNT(*) FILTER (WHERE q.finance_status = 'acc')::int AS acc,
          COUNT(*) FILTER (WHERE q.finance_status = 'problem')::int AS problem,
          COUNT(*) FILTER (WHERE q.finance_status = 'reject')::int AS reject,
          COUNT(*) FILTER (WHERE q.finance_status = 'pending')::int AS pending
       FROM collection_qris_verification q
       WHERE ${where}`,
      params
    );

    return NextResponse.json({
      success: true,
      data: {
        pagination: {
          page,
          limit,
          total: Number(counts.rows?.[0]?.total || 0),
          total_pages: Math.max(
            1,
            Math.ceil(Number(counts.rows?.[0]?.total || 0) / limit)
          ),
        },
        search: q,
        sort: {
          by: sortBy,
          dir: sortDir.toLowerCase(),
        },
        rows: list.rows,
        summary: {
          total: Number(counts.rows?.[0]?.total || 0),
          acc: Number(counts.rows?.[0]?.acc || 0),
          problem: Number(counts.rows?.[0]?.problem || 0),
          reject: Number(counts.rows?.[0]?.reject || 0),
          pending: Number(counts.rows?.[0]?.pending || 0),
        },
      },
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error?.message || "Gagal memuat data QRIS" },
      { status: 500 }
    );
  } finally {
    client.release();
  }
}

export async function PATCH(request: NextRequest) {
  const client = await getPool().connect();

  try {
    const { user, error } = await readAuthFromRequestPerUserAsync(request);
    if (error || !user) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }

    await ensureCollectionSchema(client);

    const body = await request.json();
    const id = String(body?.id || "").trim();
    const financeStatus = String(body?.finance_status || "").trim().toLowerCase();
    const note = body?.finance_note ? String(body.finance_note).trim() : null;

    if (!id) {
      return NextResponse.json(
        { success: false, message: "id wajib diisi" },
        { status: 400 }
      );
    }

    if (!allowedStatus.has(financeStatus) || financeStatus === "pending") {
      return NextResponse.json(
        { success: false, message: "finance_status harus salah satu: acc, problem, reject" },
        { status: 400 }
      );
    }

    const result = await client.query(
      `UPDATE collection_qris_verification
       SET finance_status = $1,
           finance_user_id = $2,
           finance_note = $3,
           updated_at = NOW()
       WHERE id = $4
         AND archived = FALSE
       RETURNING id, finance_status, finance_note`,
      [financeStatus, user.id, note, id]
    );

    if (result.rowCount === 0) {
      return NextResponse.json(
        { success: false, message: "Data QRIS tidak ditemukan" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "Status verifikasi QRIS berhasil diperbarui",
      data: result.rows[0],
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error?.message || "Gagal memperbarui status QRIS" },
      { status: 500 }
    );
  } finally {
    client.release();
  }
}
