import { NextRequest, NextResponse } from "next/server";
import { getPool } from "@/lib/database";
import { readAuthFromRequestPerUserAsync } from "@/lib/auth";
import { ensureCollectionSchema } from "@/lib/collection-schema";

type Stage = "all" | "verif3" | "history";

function normalizeStage(value: string | null): Stage {
  const stage = String(value || "all").trim().toLowerCase();
  if (stage === "verif3") return "verif3";
  if (stage === "history") return "history";
  return "all";
}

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

function normalizeTicketSortBy(value: string | null) {
  const sortBy = String(value || "trx_date").trim().toLowerCase();
  const map: Record<string, string> = {
    trx_date: "ct.trx_date",
    ticket_number: "ct.ticket_number",
    outlet_name: "o.name",
    omzet_total: "ct.omzet_total",
    outstanding_harian: "ct.outstanding_harian",
    setoran_harian: "ct.setoran_harian",
    verif3_status: "ct.verif3_status",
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
    const stage = normalizeStage(searchParams.get("stage"));
    const outletId = (searchParams.get("outlet_id") || "").trim();
    const arProfileId = (searchParams.get("ar_profile_id") || "").trim();
    const dateFrom = normalizeDate(searchParams.get("date_from"));
    const dateTo = normalizeDate(searchParams.get("date_to"));
    const q = (searchParams.get("q") || "").trim();
    const sortBy = normalizeTicketSortBy(searchParams.get("sort_by"));
    const sortDir = normalizeSortDir(searchParams.get("sort_dir"));
    const page = normalizePositiveInt(searchParams.get("page"), 1, 100000);
    const limit = normalizePositiveInt(searchParams.get("limit"), 20, 100);

    const ticketFilters: string[] = ["ct.archived = FALSE"];
    const ticketParams: any[] = [];

    if (outletId) {
      ticketParams.push(outletId);
      ticketFilters.push(`ct.outlet_id = $${ticketParams.length}`);
    }

    if (arProfileId) {
      ticketParams.push(arProfileId);
      ticketFilters.push(`ct.ar_profile_id = $${ticketParams.length}`);
    }

    if (dateFrom) {
      ticketParams.push(dateFrom);
      ticketFilters.push(`ct.trx_date >= $${ticketParams.length}`);
    }

    if (dateTo) {
      ticketParams.push(dateTo);
      ticketFilters.push(`ct.trx_date <= $${ticketParams.length}`);
    }

    if (q) {
      ticketParams.push(`%${q}%`);
      const index = ticketParams.length;
      ticketFilters.push(`(
        ct.ticket_number ILIKE $${index}
        OR EXISTS (
          SELECT 1
          FROM outlet o2
          WHERE o2.id = ct.outlet_id
            AND o2.name ILIKE $${index}
        )
        OR EXISTS (
          SELECT 1
          FROM collection_ar_profile ap2
          WHERE ap2.id = ct.ar_profile_id
            AND ap2.full_name ILIKE $${index}
        )
      )`);
    }

    const stageFilterMap: Record<Stage, string> = {
      all: "TRUE",
      verif3: "ct.verif2_status = 'verified' AND ct.verif3_status = 'pending'",
      history: "ct.verif3_status IN ('verified', 'rejected')",
    };

    const whereTicketBase = ticketFilters.join(" AND ");
    const whereTicketStage = `${whereTicketBase} AND ${stageFilterMap[stage]}`;

    const listParams = [...ticketParams, limit, (page - 1) * limit];

    const listResult = await client.query(
      `SELECT ct.id,
              ct.ticket_number,
              ct.trx_date,
              ct.outlet_id,
              o.code AS outlet_code,
              o.name AS outlet_name,
              ct.outlet_keeper_name,
              ct.ar_profile_id,
              ap.full_name AS ar_name,
              ct.omzet_total,
              ct.omzet_qris,
              ct.omzet_cash,
              ct.kas_keluar,
              ct.cash_should_settle,
              ct.setoran_harian,
              ct.outstanding_harian,
              ct.omzet_akumulasi,
              ct.setoran_akumulasi,
              ct.outstanding_akumulasi,
              ct.status_input,
              ct.pending_v2_days,
              ct.verif1_status,
              ct.verif2_status,
              ct.verif3_status,
              ct.outlet_proof_attachment,
              ct.ar_transfer_attachment,
              ct.finance_received_at,
              ct.verification_3_note,
              ct.updated_at
       FROM collection_ticket ct
       JOIN outlet o ON o.id = ct.outlet_id
       LEFT JOIN collection_ar_profile ap ON ap.id = ct.ar_profile_id
       WHERE ${whereTicketStage}
      ORDER BY ${sortBy} ${sortDir}, ct.created_at DESC
       LIMIT $${listParams.length - 1}
       OFFSET $${listParams.length}`,
      listParams
    );

    const countResult = await client.query(
      `SELECT COUNT(*)::int AS total
       FROM collection_ticket ct
       WHERE ${whereTicketStage}`,
      ticketParams
    );

    const summaryResult = await client.query(
      `SELECT
          COALESCE(SUM(ct.omzet_total), 0)::numeric AS omzet_total,
          COALESCE(SUM(ct.omzet_qris), 0)::numeric AS omzet_qris,
          COALESCE(SUM(ct.cash_should_settle), 0)::numeric AS tunai_netto_target,
          COALESCE(SUM(CASE WHEN ct.verif3_status = 'verified' THEN ct.setoran_harian ELSE 0 END), 0)::numeric AS uang_diterima,
          COUNT(*)::int AS total_tickets,
          COUNT(*) FILTER (WHERE ct.verif3_status = 'verified')::int AS tickets_cash_success
       FROM collection_ticket ct
       WHERE ${whereTicketBase}`,
      ticketParams
    );

    const qrisFilters: string[] = ["q.archived = FALSE"];
    const qrisParams: any[] = [];

    if (outletId) {
      qrisParams.push(outletId);
      qrisFilters.push(`q.outlet_id = $${qrisParams.length}`);
    }

    if (dateFrom) {
      qrisParams.push(dateFrom);
      qrisFilters.push(`DATE(q.trx_date) >= $${qrisParams.length}`);
    }

    if (dateTo) {
      qrisParams.push(dateTo);
      qrisFilters.push(`DATE(q.trx_date) <= $${qrisParams.length}`);
    }

    const qrisWhere = qrisFilters.join(" AND ");

    const qrisSummary = await client.query(
      `SELECT
          COUNT(*)::int AS total_qris,
          COUNT(*) FILTER (WHERE q.finance_status = 'acc')::int AS qris_success
       FROM collection_qris_verification q
       WHERE ${qrisWhere}`,
      qrisParams
    );

    const summary = summaryResult.rows[0] || {};
    const qris = qrisSummary.rows[0] || {};

    const totalTickets = Number(summary.total_tickets || 0);
    const cashSuccessCount = Number(summary.tickets_cash_success || 0);
    const totalQris = Number(qris.total_qris || 0);
    const qrisSuccessCount = Number(qris.qris_success || 0);
    const totalRows = Number(countResult.rows?.[0]?.total || 0);

    return NextResponse.json({
      success: true,
      data: {
        stage,
        pagination: {
          page,
          limit,
          total: totalRows,
          total_pages: Math.max(1, Math.ceil(totalRows / limit)),
        },
        search: q,
        sort: {
          by: sortBy,
          dir: sortDir.toLowerCase(),
        },
        summary: {
          omzet_total: Number(summary.omzet_total || 0),
          omzet_qris: Number(summary.omzet_qris || 0),
          tunai_netto_target: Number(summary.tunai_netto_target || 0),
          uang_diterima: Number(summary.uang_diterima || 0),
          cash_success_pct: totalTickets > 0 ? (cashSuccessCount / totalTickets) * 100 : 0,
          qris_success_pct: totalQris > 0 ? (qrisSuccessCount / totalQris) * 100 : 0,
          total_tickets: totalTickets,
          total_qris: totalQris,
        },
        tickets: listResult.rows,
      },
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error?.message || "Gagal memuat dashboard finance" },
      { status: 500 }
    );
  } finally {
    client.release();
  }
}
