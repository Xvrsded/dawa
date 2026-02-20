import { NextRequest, NextResponse } from "next/server";
import { getPool } from "../../../../lib/database";
import {
  readAuthFromRequestPerUserAsync,
  getOutletIdForUser,
} from "../../../../lib/auth";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET(request: NextRequest) {
  try {
    const { user, error } = await readAuthFromRequestPerUserAsync(request);
    if (error || !user) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        {
          status: 401,
          headers: {
            "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate",
            Pragma: "no-cache",
            Expires: "0",
          },
        }
      );
    }

    const outletId = await getOutletIdForUser(user.id);
    if (!outletId) {
      return NextResponse.json(
        { success: false, error: "Outlet not found for user" },
        {
          status: 404,
          headers: {
            "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate",
            Pragma: "no-cache",
            Expires: "0",
          },
        }
      );
    }

    const pool = getPool();
    const res = await pool.query(
      `SELECT id, code, name, address, phone, latitude, longitude, gps_tolerance_meters, schedule_in, schedule_out
       FROM outlet WHERE id = $1 LIMIT 1`,
      [outletId]
    );
    if (res.rowCount === 0) {
      return NextResponse.json(
        { success: false, error: "Outlet not found" },
        {
          status: 404,
          headers: {
            "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate",
            Pragma: "no-cache",
            Expires: "0",
          },
        }
      );
    }

    const row = res.rows[0];
    return NextResponse.json(
      {
        success: true,
        data: {
          id: row.id,
          code: row.code,
          name: row.name,
          address: row.address,
          phone: row.phone,
          latitude: row.latitude !== null ? Number(row.latitude) : null,
          longitude: row.longitude !== null ? Number(row.longitude) : null,
          gps_tolerance_meters: row.gps_tolerance_meters ?? 50,
          schedule_in: row.schedule_in,
          schedule_out: row.schedule_out,
        },
      },
      {
        headers: {
          "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate",
          Pragma: "no-cache",
          Expires: "0",
        },
      }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: String(err?.message || err) },
      {
        status: 500,
        headers: {
          "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate",
          Pragma: "no-cache",
          Expires: "0",
        },
      }
    );
  }
}
