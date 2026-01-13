import { NextRequest, NextResponse } from "next/server";
import { getPool } from "@/lib/database";
import {
  readAuthFromRequestPerUserAsync,
  getOutletIdForUser,
} from "@/lib/auth";

interface SummaryItemPayload {
  item_id: string;
  qty: number | string | null;
}

interface SummaryRequestBody {
  year: number; // tahun periode yang DITUTUP
  month: number; // 1-12, bulan periode yang DITUTUP
  items: SummaryItemPayload[];
  note?: string | null;
}

function getNextPeriod(year: number, month: number): { year: number; month: number } {
  if (month === 12) {
    return { year: year + 1, month: 1 };
  }
  if (month <= 0) {
    // Fallback defensif
    return { year, month: 1 };
  }
  return { year, month: month + 1 };
}

export async function POST(req: NextRequest) {
  const pool = getPool();
  const client = await pool.connect();

  try {
    // Auth user & outlet
    // @ts-ignore
    const nextReq = req as any;
    const { user, error } = await readAuthFromRequestPerUserAsync(nextReq);
    if (error || !user) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }

    const outletId = await getOutletIdForUser(user.id);
    if (!outletId) {
      return NextResponse.json(
        {
          success: false,
          message: "Outlet pengguna tidak ditemukan",
        },
        { status: 400 }
      );
    }

    const body = (await req.json()) as SummaryRequestBody;
    const year = Number(body?.year);
    const month = Number(body?.month);
    const items = Array.isArray(body?.items) ? body.items : [];
    const note = (body as any)?.note ?? null;

    if (!Number.isFinite(year) || !year) {
      return NextResponse.json(
        { success: false, message: "Parameter year tidak valid" },
        { status: 400 }
      );
    }
    if (!Number.isFinite(month) || month < 1 || month > 12) {
      return NextResponse.json(
        { success: false, message: "Parameter month harus 1-12" },
        { status: 400 }
      );
    }
    if (items.length === 0) {
      return NextResponse.json(
        { success: false, message: "Tidak ada item untuk disimpan" },
        { status: 400 }
      );
    }

    await client.query("BEGIN");

    const { year: nextYear, month: nextMonth } = getNextPeriod(year, month);

    for (const raw of items) {
      const itemId = (raw as any)?.item_id;
      if (!itemId) continue;

      const qtyNum = Number((raw as any)?.qty ?? 0);
      const closingQty = Number.isFinite(qtyNum) ? qtyNum : 0;

      // 1) Cari 1 data TERBARU untuk outlet + item + year + month
      const existingRes = await client.query(
        `SELECT id, closing_stock
           FROM stock_monthly_summary
          WHERE outlet_id = $1
            AND item_id = $2
            AND year = $3
            AND month = $4
          ORDER BY created_at DESC
          LIMIT 1`,
        [outletId, itemId, year, month]
      );
      const existingCount = existingRes?.rowCount ?? 0;

      if (existingCount > 0) {
        const existingRow = existingRes.rows[0];
        const currentClosing =
          existingRow?.closing_stock == null
            ? 0
            : Number(existingRow.closing_stock);

        // Update hanya jika closing_stock sekarang masih kosong / 0
        if (!Number.isFinite(currentClosing) || currentClosing === 0) {
          await client.query(
            `UPDATE stock_monthly_summary
               SET closing_stock = $1,
                   updated_at = NOW()
             WHERE id = $2`,
            [closingQty, existingRow.id]
          );
        }
      }

      // 2) UPSERT pembuka periode berikutnya (nextYear, nextMonth)
      await client.query(
        `INSERT INTO stock_monthly_summary (
           outlet_id,
           item_id,
           year,
           month,
           opening_stock,
           note,
           created_at,
           updated_at
         ) VALUES ($1,$2,$3,$4,$5,$6,NOW(),NOW())
         ON CONFLICT (outlet_id, item_id, year, month)
         DO UPDATE SET
           opening_stock = EXCLUDED.opening_stock,
           note = COALESCE(EXCLUDED.note, stock_monthly_summary.note),
           updated_at = NOW()`,
        [outletId, itemId, nextYear, nextMonth, closingQty, note]
      );
    }

    await client.query("COMMIT");

    return NextResponse.json({ success: true });
  } catch (err: any) {
    try {
      await client.query("ROLLBACK");
    } catch (rollbackErr) {
      console.error(
        "Error during ROLLBACK stock_monthly_summary:",
        rollbackErr
      );
    }

    console.error("Error processing stock_monthly_summary:", err);
    return NextResponse.json(
      {
        success: false,
        message: "Gagal memproses ringkasan stok bulanan",
        error: err?.message ?? String(err),
      },
      { status: 500 }
    );
  } finally {
    client.release();
  }
}

