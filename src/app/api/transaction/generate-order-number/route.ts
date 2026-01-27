import { NextRequest, NextResponse } from "next/server";
import { getPool } from "@/lib/database";
import {
  readAuthFromRequestPerUserAsync,
  getOutletIdForUser,
} from "@/lib/auth";

// Fungsi untuk generate order_number dengan format AA-BB-CC-DD-EE-XXXX
// AA = Kode outlet, BB = Tanggal, CC = Bulan, DD = Tahun, EE = Payment Method, XXXX = Nomor urut (4 digit)
// Prefix: S = Success, C = Cancelled, D = Draft
// Payment Method: CS = Cash, QS = QRIS, GF = GoFood, DN = Dana, GPY = GoPay
async function generateOrderNumber(outletId: string, status: string, paymentMethodCode?: string): Promise<string> {
  const pool = getPool();
  
  // 1. Ambil kode outlet
  const outletRes = await pool.query(
    'SELECT code FROM outlet WHERE id = $1 LIMIT 1',
    [outletId]
  );
  
  if (outletRes.rowCount === 0) {
    throw new Error('Outlet not found');
  }
  
  const outletCode = outletRes.rows[0].code;
  
  // 2. Ambil tanggal hari ini
  const today = new Date();
  const date = String(today.getDate()).padStart(2, '0');
  const month = String(today.getMonth() + 1).padStart(2, '0');
  const year = String(today.getFullYear()).slice(-2); // 2 digit tahun
  
  // 3. Mapping payment method code
  let paymentMethod = 'CS'; // default ke Cash
  if (paymentMethodCode) {
    switch (paymentMethodCode.toUpperCase()) {
      case 'CASH':
        paymentMethod = 'CS';
        break;
      case 'QRIS':
        paymentMethod = 'QS';
        break;
      case 'GOFOOD':
        paymentMethod = 'GF';
        break;
      case 'DANA':
        paymentMethod = 'DN';
        break;
      case 'GOPAY':
        paymentMethod = 'GPY';
        break;
      default:
        paymentMethod = 'CS'; // default ke Cash
    }
  }
  
  // 4. Hitung jumlah transaksi hari ini untuk outlet ini (tanpa filter payment method)
  const startOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const endOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
  
  const transactionCountRes = await pool.query(
    `SELECT COUNT(*) as count 
     FROM transaction 
     WHERE outlet_id = $1 
     AND status = $2
     AND created_at >= $3 
     AND created_at < $4`,
    [outletId, status, startOfDay, endOfDay]
  );
  
  const transactionCount = parseInt(transactionCountRes.rows[0].count) + 1; // +1 untuk transaksi ini
  
  // 5. Format nomor urut dengan 4 digit
  const sequenceNumber = String(transactionCount).padStart(4, '0');
  
  // 6. Tentukan prefix berdasarkan status
  let prefix = '';
  switch (status) {
    case 'success':
      prefix = 'S';
      break;
    case 'cancelled':
      prefix = 'C';
      break;
    case 'draft':
      prefix = 'D';
      break;
    default:
      prefix = 'S'; // default ke success
  }
  
  // 7. Gabungkan semua bagian: AA-BB-CC-DD-EE-XXXX
  const orderNumber = `${prefix}-${outletCode}-${date}-${month}-${year}-${paymentMethod}-${sequenceNumber}`;
  
  return orderNumber;
}

// ======================
// 🟢 POST: Generate order number
// ======================
export async function POST(request: NextRequest) {
  try {
    const { user, error } = await readAuthFromRequestPerUserAsync(request);
    if (error || !user) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 }
      );
    }

    // Coba ambil outletId, status, dan paymentMethod dari request body, fallback ke user outlet
    let outletId;
    let status = 'success'; // default status
    let paymentMethodCode; // optional payment method
    try {
      const body = await request.json();
      outletId = body.outletId || await getOutletIdForUser(user.id);
      status = body.status || 'success';
      paymentMethodCode = body.paymentMethodCode; // ambil payment method dari request
    } catch {
      outletId = await getOutletIdForUser(user.id);
      status = 'success';
      paymentMethodCode = undefined;
    }

    if (!outletId) {
      return NextResponse.json(
        { success: false, error: "Outlet not found for user" },
        { status: 404 }
      );
    }

    // Validate status
    const validStatuses = ['success', 'cancelled', 'draft'];
    if (!validStatuses.includes(status)) {
      status = 'success'; // fallback ke success
    }

    const orderNumber = await generateOrderNumber(outletId, status, paymentMethodCode);
    
    return NextResponse.json({
      success: true,
      orderNumber: orderNumber
    });
  } catch (error: any) {
    console.error("Error generating order number:", error);
    return NextResponse.json(
      {
        success: false,
        error: error?.message || "Failed to generate order number",
      },
      { status: 500 }
    );
  }
}
