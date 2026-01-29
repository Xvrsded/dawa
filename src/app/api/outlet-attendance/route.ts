import { NextRequest, NextResponse } from "next/server";
import { query } from "@/lib/db";
import { formatDateTimeLengkap } from "@/utils/datetime";

// GET /api/outlet-attendance?start=YYYY-MM-DD&end=YYYY-MM-DD&q=nama&outlet_id=uuid
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const start = searchParams.get("start");
    const end = searchParams.get("end");
    const q = searchParams.get("q");
    const outletId = searchParams.get("outlet_id");

    const params: any[] = [];
    const where: string[] = [];

    if (start) {
      params.push(start);
      where.push(`(oa.check_in_time::date >= $${params.length} OR oa.created_at::date >= $${params.length})`);
    }
    if (end) {
      params.push(end);
      where.push(`(oa.check_in_time::date <= $${params.length} OR oa.created_at::date <= $${params.length})`);
    }
    if (outletId) {
      params.push(outletId);
      where.push(`oa.outlet_id = $${params.length}`);
    }
    if (q) {
      params.push(`%${q.toLowerCase()}%`);
      where.push(`(LOWER(ok.full_name) LIKE $${params.length} OR LOWER(u.full_name) LIKE $${params.length})`);
    }

    const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";

    const sql = `
      SELECT 
        oa.id,
        oa.outlet_id,
        o.name AS outlet_name,
        oa.outlet_keeper_id,
        oa.user_id,
        COALESCE(ok.full_name, u.full_name, '') AS nama,
        -- Return Raw UTC Timestamps! Frontend handles conversion.
        COALESCE(oa.check_in_time, oa.created_at) AS check_in_raw,
        oa.check_out_time AS check_out_raw,
        oa.status,
        oa.note,
        oa.check_in_photo,
        oa.check_out_photo
      FROM outlet_attendance oa
      LEFT JOIN outlet o ON o.id = oa.outlet_id
      LEFT JOIN outlet_keeper ok ON ok.id = oa.outlet_keeper_id
      LEFT JOIN "user" u ON u.id = oa.user_id
      ${whereSql}
      ORDER BY COALESCE(oa.check_in_time, oa.created_at) DESC, ok.full_name NULLS LAST
      LIMIT 500
    `;

    const rows = await query(sql, params);

    const data = rows.map((r: any) => {
      // Use Raw UTC from DB
      const checkInUtc = r.check_in_raw ? new Date(r.check_in_raw) : null;
      const checkOutUtc = r.check_out_raw ? new Date(r.check_out_raw) : null;

      // Format tanggal untuk filtering (YYYY-MM-DD) -> Use CheckIn Date in Jakarta
      let tanggal = "";
      let timestamp = "";
      let jamMasuk = "";
      let jamPulang = "";

      if (checkInUtc) {
        // Adjust to Jakarta for "Tanggal" field (filtering)
        const ONE_HOUR = 60 * 60 * 1000;
        // Use 14 hours compensation (correction for DB shifting -7h + conversion to WIB +7h = +14h)
        const OFFSET_COMPENSATION = 14;

        const jakartaDate = new Date(checkInUtc.getTime() + OFFSET_COMPENSATION * ONE_HOUR);
        tanggal = jakartaDate.toISOString().split('T')[0];

        const formatTimeManual = (dUtc: Date) => {
          const dJak = new Date(dUtc.getTime() + OFFSET_COMPENSATION * ONE_HOUR);
          const h = dJak.getUTCHours().toString().padStart(2, '0');
          const m = dJak.getUTCMinutes().toString().padStart(2, '0');
          const s = dJak.getUTCSeconds().toString().padStart(2, '0');
          return `${h}:${m}:${s}`;
        };

        jamMasuk = formatTimeManual(checkInUtc);

        const dJak = new Date(checkInUtc.getTime() + OFFSET_COMPENSATION * ONE_HOUR);
        const day = dJak.getUTCDate().toString().padStart(2, '0');
        const month = (dJak.getUTCMonth() + 1).toString().padStart(2, '0');
        const year = dJak.getUTCFullYear();
        // DD/MM/YYYY, HH.MM.SS WIB
        timestamp = `${day}/${month}/${year}, ${jamMasuk.replace(/:/g, '.')} WIB`;
      }

      if (checkOutUtc) {
        // format checkout time
        const ONE_HOUR = 60 * 60 * 1000;
        const OFFSET_COMPENSATION = 14;
        const formatTimeManual = (dUtc: Date) => {
          const dJak = new Date(dUtc.getTime() + OFFSET_COMPENSATION * ONE_HOUR);
          const h = dJak.getUTCHours().toString().padStart(2, '0');
          const m = dJak.getUTCMinutes().toString().padStart(2, '0');
          const s = dJak.getUTCSeconds().toString().padStart(2, '0');
          return `${h}:${m}:${s}`;
        };
        jamPulang = formatTimeManual(checkOutUtc);
      }

      return {
        id: r.id,
        outletId: r.outlet_id,
        outletName: r.outlet_name || "",
        outletKeeperId: r.outlet_keeper_id,
        userId: r.user_id,
        nama: r.nama || "",
        tanggal: tanggal,
        timestamp: timestamp,
        jamMasuk: jamMasuk,
        jamPulang: jamPulang,
        status: r.status || "",
        note: r.note || null,
        checkInPhoto: r.check_in_photo || null,
        checkOutPhoto: r.check_out_photo || null,
      };
    });

    return NextResponse.json({ ok: true, data });
  } catch (error: any) {
    console.error("/api/outlet-attendance GET error", error);
    return NextResponse.json({ ok: false, error: error?.message || "Unknown error" }, { status: 500 });
  }
}
