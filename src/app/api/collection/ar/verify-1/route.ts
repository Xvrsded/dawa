import { NextRequest, NextResponse } from "next/server";
import { getPool } from "@/lib/database";
import { readAuthFromRequestPerUserAsync } from "@/lib/auth";
import { ensureCollectionSchema } from "@/lib/collection-schema";
import {
  ensureArHasApprovedOutlet,
  recalculateOutstandingFromDate,
  resolveArProfileByUserId,
} from "@/lib/collection-ar";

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

    await ensureCollectionSchema(client);
    const arProfile = await resolveArProfileByUserId(client, user.id);
    if (!arProfile) {
      return NextResponse.json(
        { success: false, message: "Profil AR tidak ditemukan untuk user ini" },
        { status: 404 }
      );
    }

    const body = await request.json();
    const ticketId = String(body?.collection_ticket_id || "").trim();
    const amountReceived = Number(body?.amount_received || 0);
    const note = body?.note ? String(body.note).trim() : null;
    const proofAttachment = body?.proof_attachment
      ? String(body.proof_attachment)
      : null;

    if (!ticketId) {
      return NextResponse.json(
        { success: false, message: "collection_ticket_id wajib diisi" },
        { status: 400 }
      );
    }

    if (!amountReceived || amountReceived <= 0) {
      return NextResponse.json(
        { success: false, message: "amount_received harus lebih dari 0" },
        { status: 400 }
      );
    }

    await client.query("BEGIN");

    const ticketRes = await client.query(
      `SELECT id, outlet_id, trx_date, ticket_number, cash_should_settle, verif1_status
       FROM collection_ticket
       WHERE id = $1
         AND archived = FALSE
       LIMIT 1`,
      [ticketId]
    );

    if (ticketRes.rowCount === 0) {
      await client.query("ROLLBACK");
      return NextResponse.json(
        { success: false, message: "Ticket tidak ditemukan" },
        { status: 404 }
      );
    }

    const ticket = ticketRes.rows[0];
    const allowedOutlet = await ensureArHasApprovedOutlet(
      client,
      arProfile.id,
      String(ticket.outlet_id)
    );

    if (!allowedOutlet) {
      await client.query("ROLLBACK");
      return NextResponse.json(
        { success: false, message: "Outlet ticket ini bukan assignment AR Anda" },
        { status: 403 }
      );
    }

    if (String(ticket.verif1_status) === "verified") {
      await client.query("ROLLBACK");
      return NextResponse.json(
        { success: false, message: "Ticket sudah diverifikasi pada langkah 1" },
        { status: 409 }
      );
    }

    const dailyOutstanding = Number(ticket.cash_should_settle || 0) - amountReceived;

    await client.query(
      `UPDATE collection_ticket
       SET ar_profile_id = $1,
           setoran_harian = $2,
           outstanding_harian = $3,
           verif1_status = 'verified',
           ar_received_at = NOW(),
           updated_at = NOW()
       WHERE id = $4`,
      [arProfile.id, amountReceived, dailyOutstanding, ticketId]
    );

    await recalculateOutstandingFromDate(
      client,
      String(ticket.outlet_id),
      String(ticket.trx_date)
    );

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
      ) VALUES ($1, 1, $2, 'collector_ar', 'verify', $3, $4, $5, NOW())`,
      [ticketId, user.id, amountReceived, note, proofAttachment]
    );

    await client.query("COMMIT");

    return NextResponse.json({
      success: true,
      message: "Verifikasi 1 berhasil",
      data: {
        collection_ticket_id: ticketId,
        ticket_number: ticket.ticket_number,
        amount_received: amountReceived,
        outstanding_harian: dailyOutstanding,
      },
    });
  } catch (error: any) {
    try {
      await client.query("ROLLBACK");
    } catch {
      // ignore
    }

    return NextResponse.json(
      { success: false, message: error?.message || "Gagal verifikasi 1" },
      { status: 500 }
    );
  } finally {
    client.release();
  }
}
