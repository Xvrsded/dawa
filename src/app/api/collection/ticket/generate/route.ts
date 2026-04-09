import { NextRequest, NextResponse } from "next/server";
import pool from "@/lib/db";
import { ensureCollectionSchema, formatCollectionTicketNumber } from "@/lib/collection-schema";

export async function POST(request: NextRequest) {
  const client = await pool.connect();
  try {
    const body = await request.json();
    const outletId = String(body?.outlet_id || "").trim();
    const trxDateInput = body?.trx_date ? new Date(body.trx_date) : new Date();

    if (!outletId) {
      return NextResponse.json(
        { success: false, message: "outlet_id wajib diisi" },
        { status: 400 }
      );
    }

    if (Number.isNaN(trxDateInput.getTime())) {
      return NextResponse.json(
        { success: false, message: "trx_date tidak valid" },
        { status: 400 }
      );
    }

    await client.query("BEGIN");
    await ensureCollectionSchema(client);

    const outletRes = await client.query(
      `SELECT code FROM outlet WHERE id = $1 LIMIT 1`,
      [outletId]
    );

    if (outletRes.rowCount === 0) {
      await client.query("ROLLBACK");
      return NextResponse.json(
        { success: false, message: "Outlet tidak ditemukan" },
        { status: 404 }
      );
    }

    const trxDate = new Date(
      trxDateInput.getFullYear(),
      trxDateInput.getMonth(),
      trxDateInput.getDate()
    );

    const countRes = await client.query(
      `SELECT COUNT(*)::int AS total
       FROM collection_ticket
       WHERE outlet_id = $1
         AND trx_date = $2`,
      [outletId, trxDate.toISOString().slice(0, 10)]
    );

    const sequence = Number(countRes.rows?.[0]?.total || 0) + 1;
    const ticketNumber = formatCollectionTicketNumber(
      String(outletRes.rows[0].code || "0"),
      trxDate,
      sequence
    );

    await client.query("COMMIT");

    return NextResponse.json({
      success: true,
      data: {
        ticket_number: ticketNumber,
        sequence,
        trx_date: trxDate.toISOString().slice(0, 10),
      },
    });
  } catch (error: any) {
    try {
      await client.query("ROLLBACK");
    } catch {
      // ignore
    }

    return NextResponse.json(
      { success: false, message: error?.message || "Gagal generate ticket" },
      { status: 500 }
    );
  } finally {
    client.release();
  }
}
