import { NextRequest, NextResponse } from "next/server";
import { getPool } from "@/lib/database";
import { readAuthFromRequestPerUserAsync } from "@/lib/auth";

export async function POST(req: NextRequest) {
  try {
    const pool = getPool();

    let payload: any = {};
    try {
      payload = await req.json();
    } catch {
      payload = {};
    }

    const action = typeof payload?.action === "string" ? payload.action : "";
    const isVerify = action === "verify";

    // VERIFY: no auth (used by login monitoring modal)
    if (isVerify) {
      const pin = typeof payload?.pin === "string" ? payload.pin.trim() : "";
      if (!pin) {
        return NextResponse.json(
          { success: false, message: "PIN wajib diisi" },
          { status: 400 }
        );
      }

      if (!/^\d{6}$/.test(pin)) {
        return NextResponse.json(
          { success: false, message: "PIN harus 6 digit angka" },
          { status: 400 }
        );
      }

      const res = await pool.query(
        `SELECT "value" FROM setting WHERE "key" = 'MANAGEMENT_KEY' LIMIT 1`
      );
      if (res.rowCount === 0) {
        return NextResponse.json(
          { success: false, message: "Setting MANAGEMENT_KEY tidak ditemukan" },
          { status: 404 }
        );
      }

      const expected = String(res.rows[0].value ?? "").trim();
      const ok = pin === expected;
      if (!ok) {
        return NextResponse.json(
          { success: false, message: "PIN yang Anda masukkan salah." },
          { status: 401 }
        );
      }

      return NextResponse.json({ success: true });
    }

    // UPDATE: requires auth + role
    const { user, error } = await readAuthFromRequestPerUserAsync(req);
    if (error || !user) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }

    const role = String(user.role || "").toLowerCase();
    const allowed = role === "management" || role === "super admin";
    if (!allowed) {
      return NextResponse.json(
        { success: false, message: "Forbidden" },
        { status: 403 }
      );
    }

    const newPin = typeof payload?.new_pin === "string" ? payload.new_pin.trim() : "";
    if (!newPin) {
      return NextResponse.json(
        { success: false, message: "PIN baru wajib diisi" },
        { status: 400 }
      );
    }

    if (!/^\d{6}$/.test(newPin)) {
      return NextResponse.json(
        { success: false, message: "PIN harus 6 digit angka" },
        { status: 400 }
      );
    }

    const updated = await pool.query(
      `UPDATE setting
       SET "value" = $1,
           updated_at = NOW()
       WHERE "key" = 'MANAGEMENT_KEY'
       RETURNING id, "key", "value", "type", description, created_at, updated_at`,
      [newPin]
    );

    if (updated.rowCount === 0) {
      return NextResponse.json(
        { success: false, message: "Setting MANAGEMENT_KEY tidak ditemukan" },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true, data: updated.rows[0] });
  } catch (error: any) {
    console.error("❌ POST /api/management-key error:", error);
    return NextResponse.json(
      { success: false, message: "Internal Server Error" },
      { status: 500 }
    );
  }
}
