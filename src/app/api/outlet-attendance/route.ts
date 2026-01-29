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
        COALESCE((oa.check_in_time AT TIME ZONE 'Asia/Jakarta')::date, (oa.created_at AT TIME ZONE 'Asia/Jakarta')::date) AS tanggal,
        to_char(oa.check_in_time AT TIME ZONE 'Asia/Jakarta', 'HH24:MI:SS') AS jam_masuk,
        to_char(oa.check_out_time AT TIME ZONE 'Asia/Jakarta', 'HH24:MI:SS') AS jam_pulang,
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
      // Format tanggal untuk filtering (YYYY-MM-DD)
      let tanggal = "";
      if (r.tanggal) {
        // r.tanggal sudah dalam format date dari SQL query
        const date = new Date(r.tanggal);
        tanggal = date.toISOString().split('T')[0]; // YYYY-MM-DD
      }

      // Format timestamp untuk display: DD/MM/YYYY, HH.MM.SS WIB
      let timestamp = "";
      if (r.tanggal && r.jam_masuk) {
        // Gabungkan tanggal dan jam untuk membuat datetime string
        const dateStr = r.tanggal; // Format: YYYY-MM-DD
        const timeStr = r.jam_masuk; // Format: HH:MM:SS
        const dateTimeStr = `${dateStr}T${timeStr}`;
        
        // Gunakan utility function untuk format yang konsisten
        timestamp = formatDateTimeLengkap(dateTimeStr);
      }

      return {
        id: r.id,
        outletId: r.outlet_id,
        outletName: r.outlet_name || "",
        outletKeeperId: r.outlet_keeper_id,
        userId: r.user_id,
        nama: r.nama || "",
        tanggal: tanggal, // YYYY-MM-DD untuk filtering
        timestamp: timestamp, // DD/MM/YYYY, HH.MM.SS WIB untuk display
        jamMasuk: r.jam_masuk || "",
        jamPulang: r.jam_pulang || "",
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
