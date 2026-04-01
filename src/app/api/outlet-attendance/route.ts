import { NextRequest, NextResponse } from "next/server";
import { query } from "@/lib/db";

// GET /api/outlet-attendance?start=YYYY-MM-DD&end=YYYY-MM-DD&q=nama&outlet_id=uuid
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const start = searchParams.get("start");
    const end = searchParams.get("end");
    const q = searchParams.get("q");
    const outletId = searchParams.get("outlet_id");
    const outletKeeperId = searchParams.get("outlet_keeper_id");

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
    if (outletKeeperId) {
      params.push(outletKeeperId);
      where.push(`oa.outlet_keeper_id = $${params.length}`);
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
        -- Return as TEXT exactly as stored in DB (no timezone conversion in Node).
        to_char(COALESCE(oa.check_in_time, oa.created_at), 'YYYY-MM-DD HH24:MI:SS') AS check_in_raw,
        CASE
          WHEN oa.check_out_time IS NULL THEN NULL
          ELSE to_char(oa.check_out_time, 'YYYY-MM-DD HH24:MI:SS')
        END AS check_out_raw,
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
      LIMIT 50000
    `;

    const rows = await query(sql, params);

    const data = rows.map((r: any) => {
      let tanggal = "";
      let timestamp = "";
      let jamMasuk = "";
      let jamPulang = "";

      if (typeof r.check_in_raw === "string" && r.check_in_raw) {
        const [datePart, timePart] = r.check_in_raw.split(" ");
        tanggal = datePart || "";
        jamMasuk = (timePart || "").slice(0, 8);

        if (datePart && datePart.includes("-")) {
          const [yyyy, mm, dd] = datePart.split("-");
          if (yyyy && mm && dd && jamMasuk) {
            timestamp = `${dd}/${mm}/${yyyy}, ${jamMasuk.replace(/:/g, ".")} WIB`;
          }
        }
      }

      if (typeof r.check_out_raw === "string" && r.check_out_raw) {
        const timePart = r.check_out_raw.split(" ")[1];
        jamPulang = (timePart || "").slice(0, 8);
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
