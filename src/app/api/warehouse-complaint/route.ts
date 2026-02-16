import { NextResponse } from "next/server";
import { getPool } from "@/lib/database";
import {
  readAuthFromRequestPerUserAsync,
  getOutletIdForUser,
  getOutletKeeperIdForUser,
} from "@/lib/auth";
import { v4 as uuidv4 } from "uuid";

// Tambahan: Memaksa API untuk selalu bersifat dinamis dan tidak melakukan caching
export const dynamic = "force-dynamic";
export const revalidate = 0;

// GET /api/warehouse-complaint?warehouse_sale_id=...
// Mengambil daftar complaint item untuk satu transaksi gudang (warehouse_sale)
export async function GET(req: Request) {
  try {
    const pool = getPool();
    // @ts-ignore
    const nextReq = req as any;
    const { user, error } = await readAuthFromRequestPerUserAsync(nextReq);
    if (error || !user) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }

    const url = new URL(req.url);
    const warehouseSaleId = url.searchParams.get("warehouse_sale_id");
    if (!warehouseSaleId) {
      return NextResponse.json(
        { success: false, message: "warehouse_sale_id wajib diisi" },
        { status: 400 }
      );
    }

    const outletId = await getOutletIdForUser(user.id);
    if (!outletId) {
      return NextResponse.json(
        { success: false, message: "Outlet pengguna tidak ditemukan" },
        { status: 400 }
      );
    }

    const result = await pool.query(
      `
      SELECT
        c.id AS complaint_item_id,
        c.item_id,
        c.issue_type,
        c.qty_problem,
        c.description,
        c.attachment_url,
        c.report_status,
        c.created_at,
        wsc.id AS complaint_id,
        wsc.status AS complaint_status,
        wsc.sale_date,
        wsc.complaint_number
      FROM warehouse_sale_complaint_item c
      JOIN warehouse_sale_complaint wsc ON c.complaint_id = wsc.id
      JOIN warehouse_sale ws ON wsc.warehouse_sale_id = ws.id
      JOIN warehouse_buyer wb ON wb.id = ws.buyer_id
      WHERE ws.id = $1
        AND wb.outlet_id = $2
        AND COALESCE(wsc.archived, false) = false
        AND COALESCE(c.archived, false) = false
      ORDER BY c.created_at ASC;
      `,
      [warehouseSaleId, outletId]
    );

    return NextResponse.json({ success: true, data: result.rows });
  } catch (e: any) {
    console.error("GET /api/warehouse-complaint error:", e);
    return NextResponse.json(
      { success: false, message: e.message || "Internal error" },
      { status: 500 }
    );
  }
}

// POST /api/warehouse-complaint
// 1) Buat complaint baru + item-itemnya
//    body: {
//      action?: "create",
//      warehouse_sale_id: string,
//      items: Array<{
//        item_id: string,
//        issue_type: "missing" | "damaged" | "wrong_item" | "quantity_mismatch",
//        qty_problem: number,
//        description: string,
//        attachment_url: string
//      }>
//    }
// 2) Resolve complaint dan ubah status item menjadi 'menunggu_laporan'
//    body: { action: "resolve", complaint_id: string }
// 3) Reject complaint dan ubah status item menjadi 'reject', updated_at = NOW()
//    body: { action: "reject", complaint_id: string }

export async function POST(req: Request) {
  try {
    const pool = getPool();
    // @ts-ignore
    const nextReq = req as any;
    const { user, error } = await readAuthFromRequestPerUserAsync(nextReq);
    if (error || !user) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }

    const body = await req.json();
    const action = (body?.action || "create") as string;

    const outletId = await getOutletIdForUser(user.id);
    if (!outletId) {
      return NextResponse.json(
        { success: false, message: "Outlet pengguna tidak ditemukan" },
        { status: 400 }
      );
    }

    const outletKeeperId = await getOutletKeeperIdForUser(user.id);
    if (!outletKeeperId) {
      return NextResponse.json(
        {
          success: false,
          message: "Outlet keeper tidak ditemukan untuk user ini",
        },
        { status: 400 }
      );
    }

    const client = await pool.connect();
    try {
      await client.query("BEGIN");

      if (action === "resolve") {
        const complaintId = body?.complaint_id as string | undefined;

        if (!complaintId) {
          await client.query("ROLLBACK");
          return NextResponse.json(
            { success: false, message: "Missing complaint_id" },
            { status: 400 }
          );
        }

        const updateComplaintRes = await client.query(
          `UPDATE warehouse_sale_complaint c
             SET status = 'resolved', updated_at = NOW()
           FROM warehouse_buyer wb
           WHERE c.id = $1
             AND c.buyer_id = wb.id
             AND wb.outlet_id = $2`,
          [complaintId, outletId]
        );

        if (updateComplaintRes.rowCount === 0) {
          await client.query("ROLLBACK");
          return NextResponse.json(
            { success: false, message: "Complaint tidak ditemukan" },
            { status: 404 }
          );
        }

        await client.query(
          `UPDATE warehouse_sale_complaint_item
             SET report_status = 'menunggu_laporan', updated_at = NOW()
           WHERE complaint_id = $1 AND report_status = 'pending'`,
          [complaintId]
        );

        // Kembalikan status transaksi ke 'diverifikasi' dan ubah prefix No Transaksi menjadi 'S'
        await client.query(
          `UPDATE warehouse_sale ws
             SET verification_status = 'diverifikasi',
                 order_number = CASE
                   WHEN order_number IS NULL OR order_number = '' THEN order_number
                   ELSE 'S' || SUBSTRING(order_number FROM 2)
                 END,
                 updated_at = NOW()
            FROM warehouse_sale_complaint c
            JOIN warehouse_buyer wb ON wb.id = ws.buyer_id
           WHERE c.id = $1
             AND c.warehouse_sale_id = ws.id
             AND wb.outlet_id = $2`,
          [complaintId, outletId]
        );

        await client.query("COMMIT");
        return NextResponse.json({ success: true, id: complaintId });
      }

      if (action === "reject") {
        const complaintId = body?.complaint_id as string | undefined;
        if (!complaintId) {
          await client.query("ROLLBACK");
          return NextResponse.json(
            { success: false, message: "Missing complaint_id" },
            { status: 400 }
          );
        }

        const updateComplaintRes = await client.query(
          `UPDATE warehouse_sale_complaint c
             SET status = 'rejected', updated_at = NOW()
           FROM warehouse_buyer wb
           WHERE c.id = $1
             AND c.buyer_id = wb.id
             AND wb.outlet_id = $2`,
          [complaintId, outletId]
        );

        if (updateComplaintRes.rowCount === 0) {
          await client.query("ROLLBACK");
          return NextResponse.json(
            { success: false, message: "Complaint tidak ditemukan" },
            { status: 404 }
          );
        }

        await client.query(
          `UPDATE warehouse_sale_complaint_item
             SET report_status = 'rejected', updated_at = NOW()
           WHERE complaint_id = $1 AND report_status = 'pending'`,
          [complaintId]
        );

        await client.query("COMMIT");
        return NextResponse.json({ success: true, id: complaintId });
      }

      const warehouse_sale_id = body?.warehouse_sale_id as string | undefined;
      const items = Array.isArray(body?.items) ? body.items : [];

      if (!warehouse_sale_id) {
        await client.query("ROLLBACK");
        return NextResponse.json(
          { success: false, message: "Missing warehouse_sale_id" },
          { status: 400 }
        );
      }

      if (!items.length) {
        await client.query("ROLLBACK");
        return NextResponse.json(
          { success: false, message: "Minimal 1 item complaint diperlukan" },
          { status: 400 }
        );
      }

      const allowedIssueTypes = new Set([
        "missing",
        "damaged",
        "wrong_item",
        "quantity_mismatch",
      ]);

      // Validasi complaint_number dari request body
      const { complaint_number } = body;

      if (!complaint_number) {
        await client.query("ROLLBACK");
        return NextResponse.json(
          { success: false, message: "complaint_number is required" },
          { status: 400 }
        );
      }

      // Ambil sale_date dan buyer_id dari warehouse_sale untuk disimpan di complaint
      const saleRes = await client.query(
        `SELECT ws.sale_date, ws.buyer_id
           FROM warehouse_sale ws
           JOIN warehouse_buyer wb ON wb.id = ws.buyer_id
          WHERE ws.id = $1
            AND wb.outlet_id = $2`,
        [warehouse_sale_id, outletId]
      );

      if (saleRes.rowCount === 0) {
        await client.query("ROLLBACK");
        return NextResponse.json(
          { success: false, message: "Transaksi tidak ditemukan" },
          { status: 404 }
        );
      }

      const saleDate = saleRes.rows[0].sale_date as Date;
      const buyerId = saleRes.rows[0].buyer_id as string;

      // Insert header complaint dengan status 'open'
      const complaintId = uuidv4();
      await client.query(
        `INSERT INTO warehouse_sale_complaint (
           id, warehouse_sale_id, buyer_id, sale_date, outlet_keeper_id, status, complaint_number, created_at, updated_at, archived
         ) VALUES ($1,$2,$3,$4,$5,'open',$6,NOW(),NOW(),false)`,
        [complaintId, warehouse_sale_id, buyerId, saleDate, outletKeeperId, complaint_number]
      );

      for (const it of items) {
        const itemId = it?.item_id as string | undefined;
        const issueType = (it?.issue_type || "").toString();
        const qtyProblemRaw = it?.qty_problem;
        const desc = (it?.description || "").toString();
        const attachmentUrl = (it?.attachment_url || "").toString();

        if (!itemId) {
          await client.query("ROLLBACK");
          return NextResponse.json(
            { success: false, message: "Semua item wajib memiliki item_id" },
            { status: 400 }
          );
        }

        if (!allowedIssueTypes.has(issueType)) {
          await client.query("ROLLBACK");
          return NextResponse.json(
            {
              success: false,
              message: "Issue type tidak valid untuk salah satu item",
            },
            { status: 400 }
          );
        }

        const qtyProblem = Number(qtyProblemRaw);
        if (!Number.isFinite(qtyProblem) || qtyProblem <= 0) {
          await client.query("ROLLBACK");
          return NextResponse.json(
            {
              success: false,
              message: "qty_problem harus angka > 0 untuk semua item",
            },
            { status: 400 }
          );
        }

        if (!desc.trim()) {
          await client.query("ROLLBACK");
          return NextResponse.json(
            {
              success: false,
              message: "Description wajib diisi untuk semua item",
            },
            { status: 400 }
          );
        }

        if (!attachmentUrl.trim()) {
          await client.query("ROLLBACK");
          return NextResponse.json(
            {
              success: false,
              message: "Attachment URL wajib diisi untuk semua item",
            },
            { status: 400 }
          );
        }

        const complaintItemId = uuidv4();
        await client.query(
          `INSERT INTO warehouse_sale_complaint_item (
             id, complaint_id, item_id, issue_type, qty_problem, report_status, description, attachment_url, created_at, updated_at, archived
           ) VALUES ($1,$2,$3,$4,$5,'pending',$6,$7,NOW(),NOW(),false)`,
          [
            complaintItemId,
            complaintId,
            itemId,
            issueType,
            qtyProblem,
            desc,
            attachmentUrl,
          ]
        );
      }

      // Update sale status -> complain dan ubah prefix No Transaksi menjadi 'C'
      const { rowCount } = await client.query(
        `UPDATE warehouse_sale ws
           SET verification_status = 'complain',
               order_number = CASE
                 WHEN order_number IS NULL OR order_number = '' THEN order_number
                 ELSE 'C' || SUBSTRING(order_number FROM 2)
               END,
               updated_at = NOW()
          FROM warehouse_buyer wb
         WHERE ws.id = $1
           AND ws.buyer_id = wb.id
           AND wb.outlet_id = $2`,
        [warehouse_sale_id, outletId]
      );

      if (rowCount === 0) {
        await client.query("ROLLBACK");
        return NextResponse.json(
          { success: false, message: "Transaksi tidak ditemukan" },
          { status: 404 }
        );
      }

      await client.query("COMMIT");
      return NextResponse.json({ success: true });

    } catch (e) {
      await client.query("ROLLBACK");
      throw e;
    } finally {
      client.release();
    }
  } catch (e: any) {
    console.error("❌ Create/resolve warehouse complaint error:", e);
    if (e.detail) console.error("DB Error Detail:", e.detail);
    if (e.table) console.error("DB Error Table:", e.table);

    return NextResponse.json(
      {
        success: false,
        message: e.message || "Internal error",
        error_detail: String(e), // Tampilkan detail error ke frontend untuk debugging
        db_detail: e.detail || null
      },
      { status: 500 }
    );
  }
}