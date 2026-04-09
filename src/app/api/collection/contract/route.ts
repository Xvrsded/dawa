import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json({
    success: true,
    data: {
      status_input: ["visit", "by_call", "pending"],
      assignment_status: ["requested", "approved", "rejected", "revoked"],
      verification_status: ["pending", "verified", "rejected"],
      finance_qris_status: ["pending", "acc", "problem", "reject"],
      verification_flow: [
        "1. Outlet submit setoran cash",
        "2. AR verifikasi penerimaan uang (Verif 1)",
        "3. AR verifikasi setor ke finance + bukti TF (Verif 2)",
        "4. Management finance verifikasi penerimaan akhir (Verif 3)",
      ],
      formulas: {
        cash_should_settle: "omzet_cash - kas_keluar",
        outstanding_harian: "cash_should_settle - setoran_harian",
        outstanding_akumulasi: "SUM(outstanding_harian berjalan)",
      },
      ticket_format_example: "C-CB-027-26-03-26-000001",
    },
  });
}
