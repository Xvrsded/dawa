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
    const submittedAtInput = body?.submitted_at ? new Date(body.submitted_at) : new Date();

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
    const outstandingHarian = cashShouldSettle - setoranHarian;

    const previousRes = await client.query(
      `SELECT omzet_akumulasi, setoran_akumulasi, outstanding_akumulasi
       FROM collection_ticket
       WHERE outlet_id = $1
         AND archived = FALSE
         AND trx_date < $2
       ORDER BY trx_date DESC, created_at DESC
       LIMIT 1`,
      [outletId, trxDateText]
    );

    const prevOmzet = Number(previousRes.rows?.[0]?.omzet_akumulasi || 0);
    const prevSetoran = Number(previousRes.rows?.[0]?.setoran_akumulasi || 0);
    const prevOutstanding = Number(previousRes.rows?.[0]?.outstanding_akumulasi || 0);

    const omzetAkumulasi = prevOmzet + omzetCash;
    const setoranAkumulasi = prevSetoran + setoranHarian;
    const outstandingAkumulasi = prevOutstanding + outstandingHarian;

    const existingRes = await client.query(
      `SELECT id, ticket_number
       FROM collection_ticket
       WHERE outlet_id = $1
         AND trx_date = $2
         AND archived = FALSE
       ORDER BY created_at DESC
       LIMIT 1`,
      [outletId, trxDateText]
    );

    let ticketId: string;
    let ticketNumber: string;

    if (existingRes.rowCount > 0) {
      ticketId = String(existingRes.rows[0].id);
      ticketNumber = String(existingRes.rows[0].ticket_number);

      await client.query(
        `UPDATE collection_ticket
         SET outlet_keeper_name = $1,
             omzet_total = $2,
             omzet_qris = $3,
             omzet_cash = $4,
             kas_keluar = $5,
             cash_should_settle = $6,
             setoran_harian = $7,
             outstanding_harian = $8,
             omzet_akumulasi = $9,
             setoran_akumulasi = $10,
             outstanding_akumulasi = $11,
             outlet_submitted_at = $12,
             outlet_proof_attachment = COALESCE($13, outlet_proof_attachment),
             updated_at = NOW()
         WHERE id = $14`,
        [
          keeperName || user.full_name || user.username || null,
          omzetCash,
          0,
          omzetCash,
          kasKeluar,
          cashShouldSettle,
          setoranHarian,
          outstandingHarian,
          omzetAkumulasi,
          setoranAkumulasi,
          outstandingAkumulasi,
          submittedAtInput,
          proofAttachment,
          ticketId,
        ]
      );
    } else {
      const dayCountRes = await client.query(
        `SELECT COUNT(*)::int AS total
         FROM collection_ticket
         WHERE outlet_id = $1
           AND trx_date = $2`,
        [outletId, trxDateText]
      );
      const sequence = Number(dayCountRes.rows?.[0]?.total || 0) + 1;

      ticketNumber = formatCollectionTicketNumber(
        String(outletRes.rows[0].code || "0"),
        trxDate,
        sequence
      );

      const insertRes = await client.query(
        `INSERT INTO collection_ticket (
          ticket_number,
          outlet_id,
          outlet_keeper_name,
          trx_date,
          omzet_total,
          omzet_qris,
          omzet_cash,
          kas_keluar,
          cash_should_settle,
          setoran_harian,
          outstanding_harian,
          omzet_akumulasi,
          setoran_akumulasi,
          outstanding_akumulasi,
          status_input,
          verif1_status,
          verif2_status,
          verif3_status,
          pending_v2_days,
          outlet_submitted_at,
          outlet_proof_attachment,
          created_at,
          updated_at
        )
        VALUES (
          $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,
          'pending','pending','pending','pending',0,$15,$16,NOW(),NOW()
        )
        RETURNING id`,
        [
          ticketNumber,
          outletId,
          keeperName || user.full_name || user.username || null,
          trxDateText,
          omzetCash,
          0,
          omzetCash,
          kasKeluar,
          cashShouldSettle,
          setoranHarian,
          outstandingHarian,
          omzetAkumulasi,
          setoranAkumulasi,
          outstandingAkumulasi,
          submittedAtInput,
          proofAttachment,
        ]
      );

      ticketId = String(insertRes.rows[0].id);
    }

    await client.query(
      `INSERT INTO collection_verification_log (
        collection_ticket_id,
        verify_step,
        actor_user_id,
        actor_role,
        action,
        amount_received,
        note,
        proof_attachment,
        created_at
      ) VALUES ($1, 1, $2, 'outlet_submit', 'verify', $3, $4, $5, NOW())`,
      [
        ticketId,
        user.id,
        setoranAmount,
        `${receiverName ? `Penerima: ${receiverName}. ` : ""}${note}`.trim() || null,
        proofAttachment,
      ]
    );

    if (cashLedgerId) {
      await client.query(
        `UPDATE collection_ticket
         SET verification_3_note = COALESCE(verification_3_note, '')
                                || CASE WHEN verification_3_note IS NULL OR verification_3_note = '' THEN '' ELSE E'\n' END
                                || $1,
             updated_at = NOW()
         WHERE id = $2`,
        [`cash_ledger_id: ${cashLedgerId}`, ticketId]
      );
    }

    await client.query("COMMIT");

    return NextResponse.json({
      success: true,
      data: {
        collection_ticket_id: ticketId,
        ticket_number: ticketNumber,
        trx_date: trxDateText,
        cash_should_settle: cashShouldSettle,
        setoran_harian: setoranHarian,
        outstanding_harian: outstandingHarian,
        outstanding_akumulasi: outstandingAkumulasi,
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
