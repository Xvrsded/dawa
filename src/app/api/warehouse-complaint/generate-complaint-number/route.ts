import { NextResponse } from "next/server";
import { getPool } from "@/lib/database";
import {
  readAuthFromRequestPerUserAsync,
  getOutletIdForUser,
} from "@/lib/auth";

// Force dynamic and no caching
export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function POST(req: Request) {
  try {
    const pool = getPool();

    // Validate user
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
    const { warehouse_sale_id, warehouse_id } = body;

    if (!warehouse_sale_id) {
      return NextResponse.json(
        { success: false, message: "warehouse_sale_id is required" },
        { status: 400 }
      );
    }

    // Get warehouse sale data to extract needed information
    const saleQuery = `
      SELECT 
        ws.id,
        ws.verification_status,
        ws.sale_date,
        ws.outlet_id,
        ws.warehouse_id,
        w.name as warehouse_name,
        o.code as outlet_code
      FROM warehouse_sale ws
      LEFT JOIN warehouse w ON w.id = ws.warehouse_id
      LEFT JOIN outlet o ON o.id = ws.outlet_id
      WHERE ws.id = $1 AND COALESCE(ws.archived, FALSE) = FALSE
    `;

    const saleResult = await pool.query(saleQuery, [warehouse_sale_id]);

    if (saleResult.rows.length === 0) {
      return NextResponse.json(
        { success: false, message: "Warehouse sale not found" },
        { status: 404 }
      );
    }

    const saleData = saleResult.rows[0];

    // Determine status code
    let statusCode = "D"; // Default to Draft
    if (saleData.verification_status === "diverifikasi") {
      statusCode = "S"; // Success
    } else if (saleData.verification_status === "cancel") {
      statusCode = "C"; // Cancel
    }

    // Format date DDMMYY
    const saleDate = new Date(saleData.sale_date);
    const day = saleDate.getDate().toString().padStart(2, "0");
    const month = (saleDate.getMonth() + 1).toString().padStart(2, "0");
    const year = saleDate.getFullYear().toString().slice(-2);
    const dateStr = `${day}${month}${year}`;

    // Get warehouse code from warehouse table
    let warehouseCode = "WH"; // Default to WH
    const targetWarehouseId = warehouse_id || saleData.warehouse_id;
    
    if (targetWarehouseId) {
      const warehouseQuery = `
        SELECT code FROM warehouse 
        WHERE id = $1 AND COALESCE(archived, FALSE) = FALSE
      `;
      const warehouseResult = await pool.query(warehouseQuery, [targetWarehouseId]);
      
      if (warehouseResult.rows.length > 0) {
        const dbWarehouseCode = warehouseResult.rows[0].code;
        if (dbWarehouseCode && dbWarehouseCode.trim() !== "") {
          warehouseCode = dbWarehouseCode.trim();
        }
      }
    }

    // Get outlet code
    const outletCode = saleData.outlet_code || "00";

    // Count existing complaints for this date, warehouse, and outlet
    const countQuery = `
      SELECT COUNT(*) as count
      FROM warehouse_sale_complaint wc
      JOIN warehouse_sale ws ON ws.id = wc.warehouse_sale_id
      WHERE DATE(ws.sale_date) = DATE($1)
        AND ws.warehouse_id = (SELECT warehouse_id FROM warehouse_sale WHERE id = $2)
        AND ws.outlet_id = $3
        AND COALESCE(wc.archived, FALSE) = FALSE
    `;

    const countResult = await pool.query(countQuery, [
      saleData.sale_date,
      warehouse_sale_id,
      saleData.outlet_id
    ]);

    const existingCount = parseInt(countResult.rows[0].count) || 0;
    const sequenceNumber = (existingCount + 1).toString().padStart(5, "0");

    // Generate complaint number dengan format: A-BB-CC-DDMMYY-XXXXX
    // A = Status transaksi (S/C/D)
    // BB = Kode Warehouse dari tabel warehouse
    // CC = Kode outlet
    // DDMMYY = Tanggal Bulan Tahun
    // XXXXX = Nomor urut
    const complaintNumber = `${statusCode}-${warehouseCode}-${outletCode}-${dateStr}-${sequenceNumber}`;

    return NextResponse.json({
      success: true,
      data: {
        complaint_number: complaintNumber,
        components: {
          status_code: statusCode,
          warehouse_code: warehouseCode,
          outlet_code: outletCode,
          date: dateStr,
          sequence: sequenceNumber
        }
      }
    });

  } catch (error: any) {
    console.error("Error generating complaint number:", error);
    return NextResponse.json(
      {
        success: false,
        message: "Gagal generate nomor complaint",
        error: error.message,
      },
      { status: 500 }
    );
  }
}