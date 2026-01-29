import { NextResponse } from "next/server";
import { getPool } from "@/lib/database";
import { readAuthFromRequestPerUserAsync } from "@/lib/auth";

export const dynamic = "force-dynamic";
export const revalidate = 0;

// POST /api/warehouse/delete-transaction
// Hapus satu transaksi gudang ke outlet (warehouse_sale + warehouse_sale_item) berdasarkan id.
export async function POST(req: Request) {
  const pool = getPool();
  const client = await pool.connect();

  try {
    // @ts-ignore
    const nextReq = req as any;
    const { user, error } = await readAuthFromRequestPerUserAsync(nextReq);
    if (error || !user) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const id = body?.id as string | undefined;

    if (!id) {
      return NextResponse.json(
        { success: false, message: "Parameter id wajib diisi" },
        { status: 400 }
      );
    }

    await client.query("BEGIN");

    // Hapus detail dulu
    await client.query(
      "DELETE FROM warehouse_sale_item WHERE warehouse_sale_id = $1",
      [id]
    );

    // Hapus header transaksi
    await client.query("DELETE FROM warehouse_sale WHERE id = $1", [id]);

    await client.query("COMMIT");

    return NextResponse.json({
      success: true,
      message: "Transaksi warehouse ke outlet berhasil dihapus",
    });
  } catch (e: any) {
    await client.query("ROLLBACK");
    console.error("Error delete transaksi WH (admin):", e);
    return NextResponse.json(
      {
        success: false,
        message: "Gagal menghapus transaksi WH",
        error: e?.message || String(e),
      },
      { status: 500 }
    );
  } finally {
    client.release();
  }
}
