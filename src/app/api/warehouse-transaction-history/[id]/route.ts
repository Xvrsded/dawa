import { NextResponse } from "next/server";
import { getPool } from "@/lib/database";
import { readAuthFromRequestPerUserAsync } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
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

    const { id } = await params;

    // Check if exists
    const checkRes = await pool.query(
      "SELECT id FROM warehouse_sale WHERE id = $1",
      [id]
    );

    if (checkRes.rowCount === 0) {
      return NextResponse.json(
        { success: false, message: "Transaksi tidak ditemukan" },
        { status: 404 }
      );
    }

    // Soft Delete
    // Set archived = TRUE to move to Recycle Bin
    await pool.query(
      "UPDATE warehouse_sale SET archived = TRUE, updated_at = NOW() WHERE id = $1",
      [id]
    );

    return NextResponse.json({
      success: true,
      message: "Transaksi berhasil dihapus (soft delete)",
    });
  } catch (error: any) {
    console.error("Error deleting warehouse sale:", error);
    return NextResponse.json(
      {
        success: false,
        message: "Gagal menghapus transaksi",
        error: error.message,
      },
      { status: 500 }
    );
  }
}
