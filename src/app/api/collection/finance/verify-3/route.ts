import { NextRequest, NextResponse } from "next/server";
import { getPool } from "@/lib/database";
import { readAuthFromRequestPerUserAsync } from "@/lib/auth";
import { ensureCollectionSchema } from "@/lib/collection-schema";

type VerifyAction = "verify" | "reject";

function normalizeAction(value: unknown): VerifyAction {
  const action = String(value || "verify").trim().toLowerCase();
  if (action === "reject") return "reject";
  return "verify";
}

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

    const body = await request.json();
    const ticketId = String(body?.collection_ticket_id || "").trim();
    const action = normalizeAction(body?.action);
    const note = body?.note ? String(body.note).trim() : null;
    const amountRaw = Number(body?.amount_received || 0);

    if (!ticketId) {
      return NextResponse.json(
        { success: false, message: "collection_ticket_id wajib diisi" },
        { status: 400 }
      );
    }

    await client.query("BEGIN");

    const ticketRes = await client.query(
      `SELECT id, ticket_number, verif2_status, verif3_status, setoran_harian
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
    if (String(ticket.verif2_status) !== "verified") {
      await client.query("ROLLBACK");
      return NextResponse.json(
        { success: false, message: "Verifikasi 2 harus selesai terlebih dahulu" },
        { status: 409 }
      );
    }

    if (String(ticket.verif3_status) === "verified") {
      await client.query("ROLLBACK");
      return NextResponse.json(
        { success: false, message: "Ticket sudah diverifikasi finance" },
        { status: 409 }
      );
    }

    const defaultAmount = Number(ticket.setoran_harian || 0);
    const amountReceived = amountRaw > 0 ? amountRaw : defaultAmount;

    if (action === "verify" && amountReceived <= 0) {
      await client.query("ROLLBACK");
      return NextResponse.json(
        { success: false, message: "amount_received harus lebih dari 0" },
        { status: 400 }
      );
    }

    if (action === "verify") {
      await client.query(
        `UPDATE collection_ticket
         SET verif3_status = 'verified',
             finance_received_at = NOW(),
             verification_3_note = $1,
             updated_at = NOW()
         WHERE id = $2`,
        [note, ticketId]
      );
    } else {
      await client.query(
        `UPDATE collection_ticket
         SET verif3_status = 'rejected',
             verification_3_note = $1,
             updated_at = NOW()
         WHERE id = $2`,
        [note, ticketId]
      );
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
        created_at
      ) VALUES ($1, 3, $2, 'management_finance', $3, $4, $5, NOW())`,
      [ticketId, user.id, action, action === "verify" ? amountReceived : null, note]
    );

    await client.query("COMMIT");

    return NextResponse.json({
      success: true,
      message: action === "verify" ? "Verifikasi 3 berhasil" : "Ticket ditandai reject oleh finance",
      data: {
        collection_ticket_id: ticketId,
        ticket_number: ticket.ticket_number,
        verif3_status: action === "verify" ? "verified" : "rejected",
        amount_received: action === "verify" ? amountReceived : null,
      },
    });
  } catch (error: any) {
    try {
      await client.query("ROLLBACK");
    } catch {
      // ignore
    }

    return NextResponse.json(
      { success: false, message: error?.message || "Gagal memproses verifikasi 3" },
      { status: 500 }
    );
  } finally {
    client.release();
  }
}
