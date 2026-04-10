import { NextRequest, NextResponse } from "next/server";
import { getPool } from "@/lib/database";
import { ensureCollectionSchema, formatCollectionTicketNumber } from "@/lib/collection-schema";
import { getOutletIdForUser, readAuthFromRequestPerUserAsync } from "@/lib/auth";

export async function POST(request: NextRequest) {
  const client = await getPool().connect();

  try {
    const { user, error } = await readAuthFromRequestPerUserAsync(request);
    if (error || !user) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }

    const outletId = await getOutletIdForUser(user.id);
    if (!outletId) {
      return NextResponse.json(
        { success: false, message: "Outlet pengguna tidak ditemukan" },
        { status: 400 }
      );
    }

    const body = await request.json();
    const setoranAmount = Number(body?.setoran_amount || 0);
    const receiverName = String(body?.receiver_name || "").trim();
    const note = String(body?.note || "").trim();
    const keeperName = String(body?.keeper_name || "").trim();
    const proofAttachment = body?.proof_attachment ? String(body.proof_attachment) : null;
    const cashLedgerId = body?.cash_ledger_id ? String(body.cash_ledger_id) : null;
    const collectionMethod = String(body?.collection_method || "visit").trim().toLowerCase();
    const submittedAtInput = body?.submitted_at ? new Date(body.submitted_at) : new Date();

    const normalizedMethod = ["visit", "call", "direct_transfer"].includes(collectionMethod)
      ? collectionMethod
      : "visit";

    if (!setoranAmount || setoranAmount <= 0) {
      return NextResponse.json(
        { success: false, message: "setoran_amount harus lebih dari 0" },
        { status: 400 }
      );
    }

    if (Number.isNaN(submittedAtInput.getTime())) {
      return NextResponse.json(
        { success: false, message: "submitted_at tidak valid" },
        { status: 400 }
      );
    }

    await client.query("BEGIN");
    await ensureCollectionSchema(client);

    const trxDate = new Date(
      submittedAtInput.getFullYear(),
      submittedAtInput.getMonth(),
      submittedAtInput.getDate()
    );
    const trxDateText = trxDate.toISOString().slice(0, 10);

    const outletRes = await client.query(
      `SELECT code, name
       FROM outlet
       WHERE id = $1
       LIMIT 1`,
      [outletId]
    );

    if (outletRes.rowCount === 0) {
      await client.query("ROLLBACK");
      return NextResponse.json(
        { success: false, message: "Outlet tidak ditemukan" },
        { status: 404 }
      );
    }

    const aggregateRes = await client.query(
      `SELECT
          COALESCE(SUM(CASE WHEN clc.type = 'in' THEN cl.amount ELSE 0 END), 0)::numeric AS omzet_cash,
          COALESCE(SUM(CASE WHEN clc.type = 'out' THEN cl.amount ELSE 0 END), 0)::numeric AS kas_keluar,
          COALESCE(SUM(CASE WHEN clc.type = 'out' AND COALESCE(cl.source_type, '') ILIKE 'Setoran Tunai Ke Pusat' THEN cl.amount ELSE 0 END), 0)::numeric AS setoran_harian
       FROM cash_ledger cl
       LEFT JOIN cash_ledger_category clc ON cl.cash_ledger_category_id = clc.id
       WHERE cl.outlet_id = $1
         AND cl.archived = FALSE
         AND DATE(cl.created_at) = $2`,
      [outletId, trxDateText]
    );

    const omzetCash = Number(aggregateRes.rows?.[0]?.omzet_cash || 0);
    const kasKeluar = Number(aggregateRes.rows?.[0]?.kas_keluar || 0);
    const setoranHarian = Number(aggregateRes.rows?.[0]?.setoran_harian || 0);

    const cashShouldSettle = omzetCash - kasKeluar;
    const outstandingHarian = cashShouldSettle - setoranAmount;

    const dayCountRes = await client.query(
      `SELECT COUNT(*)::int AS total
       FROM collection_deposit
       WHERE outlet_id = $1
         AND DATE(deposit_datetime) = $2`,
      [outletId, trxDateText]
    );
    const sequence = Number(dayCountRes.rows?.[0]?.total || 0) + 1;

    const ticketNumber = formatCollectionTicketNumber(
      String(outletRes.rows[0].code || "0"),
      trxDate,
      sequence
    );

    const assignmentRes = await client.query(
      `SELECT ar_profile_id
       FROM collection_ar_outlet_assignment
       WHERE outlet_id = $1
         AND status = 'approved'
         AND archived = FALSE
       ORDER BY approved_at DESC NULLS LAST, updated_at DESC
       LIMIT 1`,
      [outletId]
    );

    const collectorId = assignmentRes.rowCount > 0 ? assignmentRes.rows[0].ar_profile_id : null;
    const combinedNote = `${receiverName ? `Penerima: ${receiverName}. ` : ""}${note}`.trim();
    const finalNote = cashLedgerId
      ? `${combinedNote}${combinedNote ? "\n" : ""}cash_ledger_id: ${cashLedgerId}`
      : combinedNote;

    const insertRes = await client.query(
      `INSERT INTO collection_deposit (
        ticket_number,
        outlet_id,
        collector_id,
        deposit_datetime,
        revenue_snapshot,
        expense_snapshot,
        expected_amount_snapshot,
        amount,
        note,
        collection_method,
        status,
        created_at,
        updated_at
      ) VALUES (
        $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'pending_v1', NOW(), NOW()
      )
      RETURNING id`,
      [
        ticketNumber,
        outletId,
        collectorId,
        submittedAtInput,
        omzetCash,
        kasKeluar,
        cashShouldSettle,
        setoranAmount,
        finalNote || null,
        normalizedMethod,
      ]
    );

    const depositId = String(insertRes.rows[0].id);

    if (proofAttachment) {
      await client.query(
        `INSERT INTO collection_deposit_proof (
          collection_deposit_id,
          file_url,
          file_name,
          proof_type,
          created_at
        ) VALUES ($1, $2, $3, 'v1_outlet', NOW())`,
        [depositId, proofAttachment, proofAttachment.split("/").pop() || null]
      );
    }

    await client.query("COMMIT");

    return NextResponse.json({
      success: true,
      data: {
        collection_deposit_id: depositId,
        collection_ticket_id: depositId,
        ticket_number: ticketNumber,
        trx_date: trxDateText,
        cash_should_settle: cashShouldSettle,
        setoran_harian: setoranAmount,
        outstanding_harian: outstandingHarian,
        outstanding_akumulasi: outstandingHarian,
      },
    });
  } catch (error: any) {
    try {
      await client.query("ROLLBACK");
    } catch {
      // ignore
    }

    return NextResponse.json(
      { success: false, message: error?.message || "Gagal submit setoran collection" },
      { status: 500 }
    );
  } finally {
    client.release();
  }
}
