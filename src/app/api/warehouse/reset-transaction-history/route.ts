import { NextResponse } from "next/server";
import { getPool } from "@/lib/database";
import { readAuthFromRequestPerUserAsync } from "@/lib/auth";

export const dynamic = "force-dynamic";
export const revalidate = 0;

// POST /api/warehouse/reset-transaction-history
// Hapus seluruh histori transaksi gudang ke outlet dari tabel warehouse_sale
// beserta item dan goods_issue terkait. Dipakai dari halaman admin Reset History WH.
export async function POST(req: Request) {
  const client = await getPool().connect();

  try {
    // Minimal auth: pastikan user login
    // @ts-ignore
    const nextReq = req as any;
    const { user, error } = await readAuthFromRequestPerUserAsync(nextReq);
    if (error || !user) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }

    await client.query("BEGIN");

    // Ambil semua id warehouse_sale
    const saleIdsRes = await client.query<{ id: string }>(
      "SELECT id FROM warehouse_sale"
    );
    const saleIds = saleIdsRes.rows.map((r) => r.id);

    // Hanya hapus detail & header transaksi gudang -> outlet.
    // Jangan hapus stock_audit, goods_issue, maupun goods_issue_item.
    if (saleIds.length > 0) {
      await client.query(
        "DELETE FROM warehouse_sale_item WHERE warehouse_sale_id = ANY($1::uuid[])",
        [saleIds]
      );

      await client.query(
        "DELETE FROM warehouse_sale WHERE id = ANY($1::uuid[])",
        [saleIds]
      );
    }

    await client.query("COMMIT");

    return NextResponse.json({
      success: true,
      message: "Histori transaksi warehouse ke outlet berhasil dihapus",
    });
  } catch (e: any) {
    await client.query("ROLLBACK");
    console.error("Error reset histori transaksi WH:", e);
    return NextResponse.json(
      {
        success: false,
        message: "Gagal reset histori transaksi WH",
        error: e?.message || String(e),
      },
      { status: 500 }
    );
  } finally {
    client.release();
  }
}
