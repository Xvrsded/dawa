import { NextRequest, NextResponse } from "next/server";
import { getPool } from "@/lib/database";
import {
  findUserById,
  readAuthFromRequestPerUserAsync,
  verifyPasswordBcrypt,
} from "@/lib/auth";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const client = await getPool().connect();
  try {
    const { user, error } = await readAuthFromRequestPerUserAsync(req);
    if (error || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const password = typeof body?.password === "string" ? body.password : "";
    const outletIds = Array.isArray(body?.outletIds)
      ? body.outletIds.map((x: any) => String(x || "").trim()).filter(Boolean)
      : [];

    const gpsToleranceMetersRaw = body?.gps_tolerance_meters ?? body?.gpsToleranceMeters;
    const gpsToleranceMeters = Number(gpsToleranceMetersRaw);

    if (!password) {
      return NextResponse.json({ error: "password is required" }, { status: 400 });
    }

    if (outletIds.length === 0) {
      return NextResponse.json(
        { error: "outletIds is required" },
        { status: 400 }
      );
    }

    if (!Number.isFinite(gpsToleranceMeters) || gpsToleranceMeters <= 0) {
      return NextResponse.json(
        { error: "gps_tolerance_meters must be a positive number" },
        { status: 400 }
      );
    }

    const dbUser = await findUserById(user.id);
    if (!dbUser) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const ok = await verifyPasswordBcrypt(password, dbUser.password);
    if (!ok) {
      return NextResponse.json({ error: "Password salah" }, { status: 401 });
    }

    await client.query("BEGIN");

    const res = await client.query(
      `UPDATE outlet
       SET gps_tolerance_meters = $1,
           updated_at = NOW()
       WHERE id = ANY($2::uuid[])
       RETURNING id`,
      [gpsToleranceMeters, outletIds]
    );

    await client.query("COMMIT");

    return NextResponse.json({
      success: true,
      updatedCount: res.rowCount,
      updatedOutletIds: res.rows.map((r: any) => r.id),
    });
  } catch (err: any) {
    try {
      await client.query("ROLLBACK");
    } catch {}
    return NextResponse.json(
      { error: err?.message || "Failed to update gps tolerance" },
      { status: 500 }
    );
  } finally {
    client.release();
  }
}
