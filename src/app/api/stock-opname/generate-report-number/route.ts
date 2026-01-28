import { NextRequest, NextResponse } from "next/server";
import { getPool } from "@/lib/database";
import {
  readAuthFromRequestPerUserAsync,
  getOutletIdForUser,
} from "@/lib/auth";

// Fungsi untuk generate SO report number dengan format: {JENIS-SO}-{OUTLET-CODE}-{STATUS}-{DATE}-{SEQUENCE}
// Format: SO-BB-DLY-CB-S-26-01-28-001
async function generateSOReportNumber(
  soType: string, 
  outletId: string, 
  status: string, 
  date: Date
): Promise<string> {
  const pool = getPool();
  
  // 1. Mapping SO type ke kode
  const soTypeMap: Record<string, string> = {
    'bahan_baku_harian': 'SO-BB-DLY',
    'bahan_baku_mingguan': 'SO-BB-WKY', 
    'bahan_baku_bulanan': 'SO-BB-MTY',
    'peralatan_mingguan': 'SO-PL-WKY',
    'peralatan_harian': 'SO-PL-DLY',
    'peralatan_bulanan': 'SO-PL-MTY',
    'besar_rutin': 'SO-BR-MTY',
    'besar_khusus': 'SO-KS-DLY'
  };
  
  const soTypeCode = soTypeMap[soType] || 'SO-XX-XXX';
  
  // 2. Ambil kode outlet
  const outletRes = await pool.query(
    'SELECT code FROM outlet WHERE id = $1 LIMIT 1',
    [outletId]
  );
  
  if (outletRes.rowCount === 0) {
    throw new Error('Outlet not found');
  }
  
  const outletCode = outletRes.rows[0].code;
  
  // 3. Mapping status
  const statusMap: Record<string, string> = {
    'success': 'S',
    'draft': 'D', 
    'failed': 'F'
  };
  
  const statusCode = statusMap[status] || 'S';
  
  // 4. Format tanggal: YY-MM-DD
  const year = String(date.getFullYear()).slice(-2); // 2 digit tahun
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  
  // 5. Hitung jumlah SO pada tanggal yang sama dengan filter yang sama
  const startOfDay = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const endOfDay = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1);
  
  const soCountRes = await pool.query(
    `SELECT COUNT(*) as count 
     FROM stock_opname 
     WHERE outlet_id = $1 
     AND status = $2
     AND created_at >= $3 
     AND created_at < $4`,
    [outletId, status, startOfDay, endOfDay]
  );
  
  const soCount = parseInt(soCountRes.rows[0].count) + 1; // +1 untuk SO ini
  const sequenceNumber = String(soCount).padStart(3, '0'); // 3 digit dengan leading zeros
  
  // 6. Gabungkan semua bagian: {JENIS-SO}-{OUTLET-CODE}-{STATUS}-{DATE}-{SEQUENCE}
  const reportNumber = `${soTypeCode}-${outletCode}-${statusCode}-${year}-${month}-${day}-${sequenceNumber}`;
  
  return reportNumber;
}

// ======================
// 🟢 POST: Generate SO report number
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

    // Ambil parameter dari request body
    let soType, outletId, status, reportDate;
    
    try {
      const body = await request.json();
      soType = body.soType;
      outletId = body.outletId || await getOutletIdForUser(user.id);
      status = body.status || 'draft';
      reportDate = body.reportDate ? new Date(body.reportDate) : new Date();
    } catch {
      return NextResponse.json(
        { success: false, error: "Invalid request body" },
        { status: 400 }
      );
    }

    if (!soType) {
      return NextResponse.json(
        { success: false, error: "SO type is required" },
        { status: 400 }
      );
    }

    if (!outletId) {
      return NextResponse.json(
        { success: false, error: "Outlet not found for user" },
        { status: 404 }
      );
    }

    // Validate status
    const validStatuses = ['success', 'draft', 'failed'];
    if (!validStatuses.includes(status)) {
      status = 'draft'; // fallback ke draft
    }

    const reportNumber = await generateSOReportNumber(soType, outletId, status, reportDate);
    
    return NextResponse.json({
      success: true,
      reportNumber: reportNumber
    });
  } catch (error: any) {
    console.error("Error generating SO report number:", error);
    return NextResponse.json(
      {
        success: false,
        error: error?.message || "Failed to generate SO report number",
      },
      { status: 500 }
    );
  }
}