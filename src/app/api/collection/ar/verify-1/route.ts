import { NextRequest, NextResponse } from "next/server";
import { getPool } from "@/lib/database";
import { readAuthFromRequestPerUserAsync } from "@/lib/auth";
import { ensureCollectionSchema } from "@/lib/collection-schema";
import {
  ensureArHasApprovedOutlet,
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
    const ticketId = String(body?.collection_deposit_id || body?.collection_ticket_id || "").trim();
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
      `SELECT id, outlet_id, ticket_number, expected_amount_snapshot, amount, is_v1_verified
       FROM collection_deposit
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

    if (Boolean(ticket.is_v1_verified)) {
      await client.query("ROLLBACK");
      return NextResponse.json(
        { success: false, message: "Ticket sudah diverifikasi pada langkah 1" },
        { status: 409 }
      );
    }

    const normalizedAmount = amountReceived > 0 ? amountReceived : Number(ticket.amount || 0);
    const dailyOutstanding = Number(ticket.expected_amount_snapshot || 0) - normalizedAmount;

    await client.query(
      `UPDATE collection_deposit
       SET collector_id = $1,
           amount = $2,
           is_v1_verified = TRUE,
           v1_verified_at = NOW(),
           status = 'pending_v2',
           note = CASE
             WHEN $3::text IS NULL OR $3::text = '' THEN note
             WHEN note IS NULL OR note = '' THEN $3::text
             ELSE note || E'\n' || $3::text
           END,
           updated_at = NOW()
       WHERE id = $4`,
      [arProfile.id, normalizedAmount, note, ticketId]
    );

    if (proofAttachment) {
      await client.query(
        `INSERT INTO collection_deposit_proof (
          collection_deposit_id,
          file_url,
          file_name,
          proof_type,
          created_at
        ) VALUES ($1, $2, $3, 'v1_outlet', NOW())`,
        [ticketId, proofAttachment, proofAttachment.split("/").pop() || null]
      );
    }

    await client.query("COMMIT");

    return NextResponse.json({
      success: true,
      message: "Verifikasi 1 berhasil",
      data: {
        collection_ticket_id: ticketId,
        collection_deposit_id: ticketId,
        ticket_number: ticket.ticket_number,
        amount_received: normalizedAmount,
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
