import { NextRequest, NextResponse } from "next/server";
import { getPool } from "@/lib/database";
import { readAuthFromRequestPerUserAsync } from "@/lib/auth";
import { v4 as uuidv4 } from "uuid";

// GET /api/warehouse/complaint
// Returns list of complaints from outlets to warehouse
export async function GET(req: NextRequest) {
  try {
    const pool = getPool();

    // Auth user dan batasi komplain ke gudang aktif user (warehouse_admin)
    // @ts-ignore
    const nextReq = req as any;
    const { user, error } = await readAuthFromRequestPerUserAsync(nextReq);
    if (error || !user) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }

    const whRes = await pool.query(
      `SELECT w.id
         FROM warehouse_admin wa
         JOIN warehouse w ON w.id = wa.warehouse_id
        WHERE wa.user_id = $1
          AND COALESCE(wa.archived, FALSE) = FALSE
        ORDER BY w.created_at ASC
        LIMIT 1`,
      [user.id]
    );
    const warehouseId: string | undefined = whRes.rows[0]?.id;
    if (!warehouseId) {
      return NextResponse.json(
        { success: false, message: "Warehouse tidak ditemukan untuk user" },
        { status: 400 }
      );
    }

    const result = await pool.query(
      `SELECT
         c.id AS complaint_id,
         c.complaint_number,
         c.warehouse_sale_id,
         c.buyer_id,
         c.sale_date,
         c.outlet_keeper_id,
         c.status,
         c.created_at,
         c.updated_at,
         ws.verification_status,
         w.name AS warehouse_name,

         b.buyer_type,
         b.name AS buyer_name,
         b.phone AS buyer_phone,
         o.id AS outlet_id,
         o.name AS outlet_name,
         o.code AS outlet_code,
         COALESCE(ok.full_name, u_keeper.full_name, '') AS outlet_keeper_name,

         ci.id AS complaint_item_id,
         ci.item_id,
         i.name AS item_name,
         ci.issue_type,
         ci.qty_problem,
         ci.report_status,
         ci.description AS item_description,
         ci.attachment_url AS item_attachment_url,
         ci.created_at AS item_created_at,
         ci.updated_at AS item_updated_at
       FROM warehouse_sale_complaint c
       LEFT JOIN warehouse_sale ws ON ws.id = c.warehouse_sale_id
       LEFT JOIN warehouse w ON w.id = ws.warehouse_id
       LEFT JOIN warehouse_buyer b ON b.id = c.buyer_id
       LEFT JOIN outlet o ON o.id = b.outlet_id
       LEFT JOIN outlet_keeper ok ON ok.id = c.outlet_keeper_id
       LEFT JOIN "user" u_keeper ON u_keeper.id = ok.user_id
       LEFT JOIN warehouse_sale_complaint_item ci ON ci.complaint_id = c.id AND COALESCE(ci.archived, FALSE) = FALSE
       LEFT JOIN item i ON i.id = ci.item_id
       WHERE COALESCE(c.archived, FALSE) = FALSE
         AND ws.warehouse_id = $1
       ORDER BY c.created_at DESC, ci.created_at ASC`,
      [warehouseId]
    );

    // Bentuk data terstruktur: 1 complaint berisi banyak items
    const map: Record<string, any> = {};

    for (const row of result.rows) {
      const id = row.complaint_id as string;
      if (!map[id]) {
        map[id] = {
          id,
          complaint_number: row.complaint_number,
          warehouse_sale_id: row.warehouse_sale_id,
          outlet_id: row.outlet_id,
          buyer_id: row.buyer_id,
          buyer_type: row.buyer_type,
          buyer_name: row.buyer_name,
          buyer_phone: row.buyer_phone,
          sale_date: row.sale_date,
          outlet_keeper_id: row.outlet_keeper_id,
          outlet_keeper_name: row.outlet_keeper_name,
          status: row.status,
          created_at: row.created_at,
          updated_at: row.updated_at,
          outlet_name: row.outlet_name,
          outlet_code: row.outlet_code,
          warehouse_name: row.warehouse_name,
          verification_status: row.verification_status,
          items: [] as any[],
        };
      }

      if (row.complaint_item_id) {
        map[id].items.push({
          id: row.complaint_item_id,
          complaint_id: id,
          item_id: row.item_id,
          item_name: row.item_name,
          issue_type: row.issue_type,
          qty_problem: row.qty_problem,
          report_status: row.report_status,
          description: row.item_description,
          attachment_url: row.item_attachment_url,
          created_at: row.item_created_at,
          updated_at: row.item_updated_at,
        });
      }
    }

    return NextResponse.json({
      success: true,
      data: Object.values(map),
    });
  } catch (e: any) {
    console.error("Fetch warehouse complaints error:", e);
    return NextResponse.json(
      {
        success: false,
        message: e?.message || "Internal error",
      },
      { status: 500 }
    );
  }
}

// PUT /api/warehouse/complaint
// Update status komplain (misalnya dari "open" ke "resolve")
export async function PUT(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => null)) as
      | { id?: string; status?: string }
      | null;

    if (!body || !body.id || !body.status) {
      return NextResponse.json(
        {
          success: false,
          message: "Missing id or status",
        },
        { status: 400 }
      );
    }

    const pool = getPool();

    // Jalankan dalam transaksi supaya konsisten antara header komplain dan itemnya
    const client = await pool.connect();
    try {
      await client.query("BEGIN");

      const result = await client.query(
        `UPDATE warehouse_sale_complaint
           SET status = $1,
               updated_at = NOW()
         WHERE id = $2 AND COALESCE(archived, FALSE) = FALSE
         RETURNING id, warehouse_sale_id, buyer_id, sale_date, outlet_keeper_id, status, created_at, updated_at`,
        [body.status, body.id]
      );

      if (result.rowCount === 0) {
        await client.query("ROLLBACK");
        return NextResponse.json(
          {
            success: false,
            message: "Complaint not found",
          },
          { status: 404 }
        );
      }

      // Jika status komplain menjadi resolve, update status item per jenis masalah
      // dan juga sinkronkan status transaksi + No Transaksi di warehouse_sale
      if (body.status === "resolve") {
        await client.query(
          `UPDATE warehouse_sale_complaint_item
             SET report_status = CASE
               WHEN issue_type = 'damaged' THEN 'menunggu_laporan'
               ELSE 'dilaporkan'
             END,
                 updated_at = NOW()
           WHERE complaint_id = $1 AND COALESCE(archived, FALSE) = FALSE`,
          [body.id]
        );

        // Set transaksi kembali menjadi diverifikasi dan ubah prefix No Transaksi menjadi 'S'
        await client.query(
          `UPDATE warehouse_sale ws
              SET verification_status = 'diverifikasi',
                  order_number = CASE
                    WHEN order_number IS NULL OR order_number = '' THEN order_number
                    ELSE 'S' || SUBSTRING(order_number FROM 2)
                  END,
                  updated_at = NOW()
             FROM warehouse_sale_complaint c
            WHERE c.id = $1
              AND c.warehouse_sale_id = ws.id`,
          [body.id]
        );

        // 🔄 UPDATE STOK OUTLET (Net Qty = Kirim - Complain)
        // Ambil detail transaksi (sale ID & Outlet ID dari buyer)
        const saleInfo = await client.query(
          `SELECT c.warehouse_sale_id, wb.outlet_id
             FROM warehouse_sale_complaint c
             JOIN warehouse_sale ws ON c.warehouse_sale_id = ws.id
             JOIN warehouse_buyer wb ON ws.buyer_id = wb.id
            WHERE c.id = $1`,
          [body.id]
        );

        if (saleInfo.rowCount > 0 && saleInfo.rows[0].outlet_id) {
          const wsId = saleInfo.rows[0].warehouse_sale_id;
          const targetOutletId = saleInfo.rows[0].outlet_id;

          // Hitung item yg diterima bersih
          const itemsRes = await client.query(
            `WITH complaint_data AS (
               SELECT 
                 ci.item_id, 
                 SUM(ci.qty_problem) as total_complained_qty
               FROM warehouse_sale_complaint c
               JOIN warehouse_sale_complaint_item ci ON c.id = ci.complaint_id
               WHERE c.warehouse_sale_id = $1
                 AND COALESCE(c.archived, FALSE) = FALSE
                 AND c.status != 'rejected'
                 AND COALESCE(ci.archived, FALSE) = FALSE
               GROUP BY ci.item_id
             )
             SELECT 
               wsi.item_id, 
               wsi.qty,
               COALESCE(cd.total_complained_qty, 0) as complained_qty
             FROM warehouse_sale_item wsi
             LEFT JOIN complaint_data cd ON wsi.item_id = cd.item_id
             WHERE wsi.warehouse_sale_id = $1`,
            [wsId]
          );

          // Update atau Insert ke outlet_stock
          for (const item of itemsRes.rows) {
            const netQty = Number(item.qty || 0) - Number(item.complained_qty || 0);

            if (netQty > 0 && item.item_id) {
              const stockCheck = await client.query(
                `SELECT id FROM outlet_stock 
                 WHERE outlet_id = $1 AND item_id = $2`,
                [targetOutletId, item.item_id]
              );

              if (stockCheck.rows.length > 0) {
                await client.query(
                  `UPDATE outlet_stock 
                   SET qty = qty + $1, updated_at = NOW() 
                   WHERE id = $2`,
                  [netQty, stockCheck.rows[0].id]
                );
              } else {
                await client.query(
                  `INSERT INTO outlet_stock (id, outlet_id, item_id, qty, created_at, updated_at) 
                   VALUES ($1, $2, $3, $4, NOW(), NOW())`,
                  [uuidv4(), targetOutletId, item.item_id, netQty]
                );
              }
            }
          }
        }
      }

      await client.query("COMMIT");

      return NextResponse.json({
        success: true,
        data: result.rows[0],
      });
    } catch (err: any) {
      await client.query("ROLLBACK");
      console.error("Update warehouse complaint error:", err);
      return NextResponse.json(
        {
          success: false,
          message: err?.message || "Internal error",
        },
        { status: 500 }
      );
    } finally {
      client.release();
    }
  } catch (e: any) {
    console.error("Update warehouse complaint error:", e);
    return NextResponse.json(
      {
        success: false,
        message: e?.message || "Internal error",
      },
      { status: 500 }
    );
  }
}

