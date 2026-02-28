import { NextRequest, NextResponse } from "next/server";
import { getPool } from "@/lib/database";
import { v4 as uuidv4 } from "uuid";
import path from "path";
import { promises as fs } from "fs";
import sharp from "sharp";
import {
  readAuthFromRequestPerUserAsync,
  getOutletIdForUser,
  getOutletKeeperIdForUser,
} from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

function parseDataUrl(dataUrl: string) {
  const match = dataUrl.match(/^data:(.*?);base64,(.*)$/);
  if (!match) return null;
  const mime = match[1];
  const b64 = match[2];
  const buf = Buffer.from(b64, "base64");
  return { mime, buffer: buf };
}

/**
 * ============================
 *  POST → SIMPAN ABSENSI
 * ============================
 * Body JSON:
 * {
 *   outlet_id,
 *   outlet_keeper_id,
 *   user_id,
 *   latitude,
 *   longitude,
 *   status,  // present | late | outside_area | absent
 *   note,
 *   type     // "checkin" | "checkout"
 * }
 */
export async function POST(req: NextRequest) {
  const client = await getPool().connect();

  try {
    // Get authenticated user
    const { user, error } = await readAuthFromRequestPerUserAsync(req);
    if (error || !user) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }

    // Get outlet_id and outlet_keeper_id from authenticated user
    const outletId = await getOutletIdForUser(user.id);
    const outletKeeperId = await getOutletKeeperIdForUser(user.id);

    if (!outletId || !outletKeeperId) {
      return NextResponse.json(
        {
          success: false,
          message: "Outlet atau outlet keeper tidak ditemukan",
        },
        { status: 404 }
      );
    }

    const {
      latitude,
      longitude,
      status,
      note,
      type, // checkin / checkout
      photoDataUrl,
      timestamp, // client timestamp
    } = await req.json();

    if (!type) {
      return NextResponse.json(
        { success: false, message: "type wajib diisi" },
        { status: 400 }
      );
    }

    if (type === "checkout") {
      const checkoutNote = typeof note === "string" ? note.trim() : "";
      if (!checkoutNote || checkoutNote === "-") {
        return NextResponse.json(
          { success: false, message: "Catatan wajib diisi sebelum melakukan check-out." },
          { status: 400 }
        );
      }
    }

    // Use server time to avoid timezone skew from client.
    const now = new Date();
    const nowWib = now.toLocaleString("sv-SE", { timeZone: "Asia/Jakarta" });

    // Ambil jadwal outlet (schedule_in & schedule_out) sekaligus nama outlet untuk penamaan foto
    let outletName: string | null = null;
    let scheduleInToday: Date;
    let scheduleOutToday: Date;
    try {
      const outletRes = await client.query(
        "SELECT name, schedule_in, schedule_out FROM outlet WHERE id = $1 LIMIT 1",
        [outletId]
      );
      if (outletRes.rowCount === 0) {
        return NextResponse.json(
          {
            success: false,
            message: "Outlet tidak ditemukan",
          },
          { status: 404 }
        );
      }

      const row = outletRes.rows[0] as {
        name: string | null;
        schedule_in: string | null;
        schedule_out: string | null;
      };


      outletName = row.name || null;

      if (!row.schedule_in || !row.schedule_out) {
        return NextResponse.json(
          {
            success: false,
            message:
              "Jadwal masuk/pulang outlet belum disetel. Hubungi admin untuk mengatur jadwal.",
          },
          { status: 400 }
        );
      }

      // Helper: parse time string HH:MM:SS in Jakarta/WIB context
      const parseJakartaTime = (baseUtcFn: () => Date, timeStr: string) => {
        // Base UTC time
        const base = baseUtcFn();
        // Convert to Jakarta time to get "current day in Jakarta"
        const jakartaDateStr = base.toLocaleString("en-US", { timeZone: "Asia/Jakarta" });
        const jakartaDate = new Date(jakartaDateStr);

        const [h, m, s] = timeStr.split(":");
        jakartaDate.setHours(Number(h) || 0, Number(m) || 0, Number(s) || 0, 0);

        // Return as Date object (which wraps the timestamp)
        // Note: We need to be careful. 'jakartaDate' is a Date object representing the time IN LOCAL SYSTEM equivalent to Jakarta string.
        // If we want to compare with 'now' (UTC), we should convert 'jakartaDate' back to proper timestamp.
        // Actually, let's keep it simple: Compare timestamps.

        // But wait, if schedule is 08:00 (WIB), that is 01:00 UTC.
        // We construct a Date that represents 08:00 WIB.
        // 'jakartaDate' constructed above from 'toLocaleString' results in a Date object whose LOCAL time components match Jakarta.
        // BUT the timestamp is shifted by local machine timezone.
        // We need 08:00 WIB -> Timestamp.
        // 08:00 WIB = 01:00 UTC.

        // Easier way:
        // 1. Get current Jakarta YYYY-MM-DD
        const jakStr = base.toLocaleString("en-CA", { timeZone: "Asia/Jakarta" }).split(",")[0]; // YYYY-MM-DD
        // 2. Append time
        const timeIso = `${jakStr}T${timeStr.trim()}+07:00`;
        return new Date(timeIso);
      };

      // Tentukan apakah jadwal melewati tengah malam (mis. 16:00 s/d 01:00)
      const [inH, inM] = row.schedule_in.split(":").map((x) => Number(x) || 0);
      const [outH, outM] = row.schedule_out.split(":").map((x) => Number(x) || 0);
      const inMinutes = inH * 60 + inM;
      const outMinutes = outH * 60 + outM;
      const isCrossMidnight = outMinutes <= inMinutes;

      // Get current Jakarta time components for logic comparison
      const nowJakartaStr = now.toLocaleString("en-US", { timeZone: "Asia/Jakarta" });
      const nowJakarta = new Date(nowJakartaStr);
      const nowMinutes = nowJakarta.getHours() * 60 + nowJakarta.getMinutes();

      // Untuk semua jadwal:
      // - Jika sekarang (WIB) masih sebelum jam schedule_in, 
      //   maka kita masih berada di shift kemarin.

      let baseDateRef = new Date(now);
      if (nowMinutes < inMinutes) {
        // Shift kemarin
        baseDateRef.setTime(baseDateRef.getTime() - 24 * 60 * 60 * 1000);
      }

      scheduleInToday = parseJakartaTime(() => baseDateRef, row.schedule_in);
      scheduleOutToday = parseJakartaTime(() => baseDateRef, row.schedule_out);

      // Jika jadwal melewati tengah malam, schedule_out berada di hari berikutnya
      if (isCrossMidnight) {
        // Add 1 day
        scheduleOutToday.setTime(scheduleOutToday.getTime() + 24 * 60 * 60 * 1000);
      }

    } catch (e) {
      console.error("Gagal mengambil jadwal outlet untuk absensi:", e);
      return NextResponse.json(
        {
          success: false,
          message: "Gagal mengambil jadwal outlet untuk absensi",
        },
        { status: 500 }
      );
    }

    // Window hari absensi:
    // - Check-in boleh dari schedule_in sampai sebelum schedule_in berikutnya
    // - Check-out boleh dari schedule_out sampai sebelum schedule_in berikutnya
    const windowStart = scheduleInToday!;
    const nextScheduleIn = new Date(scheduleInToday!);
    nextScheduleIn.setDate(nextScheduleIn.getDate() + 1);

    const windowStartWib = windowStart.toLocaleString("sv-SE", {
      timeZone: "Asia/Jakarta",
    });
    const nextScheduleInWib = nextScheduleIn.toLocaleString("sv-SE", {
      timeZone: "Asia/Jakarta",
    });

    // Batas terakhir untuk membuat check-in baru adalah 1 jam sebelum jadwal masuk berikutnya (S2)
    const lastCheckinTime = new Date(nextScheduleIn.getTime() - 60 * 60 * 1000);

    // Validasi jam absensi berdasarkan tipe dan window baru
    if (type === "checkin") {
      // Terlalu awal sebelum schedule_in (S1)
      if (now < scheduleInToday!) {
        return NextResponse.json(
          {
            success: false,
            message:
              "Belum waktunya check-in. Check-in baru bisa dilakukan mulai jam " +
              (scheduleInToday!.toTimeString().slice(0, 5) || "jadwal masuk"),
          },
          { status: 403 }
        );
      }

      // Terlalu dekat dengan jadwal masuk berikutnya: check-in baru ditutup 1 jam sebelum S2
      if (now >= lastCheckinTime) {
        return NextResponse.json(
          {
            success: false,
            message:
              "Waktu check-in untuk hari ini sudah berakhir. Check-in hanya dapat dilakukan sampai 1 jam sebelum jadwal masuk berikutnya.",
          },
          { status: 403 }
        );
      }
    } else if (type === "checkout") {
      // Checkout hanya boleh mulai 1 jam sebelum jadwal pulang.
      const earliestCheckoutTime = new Date(scheduleOutToday!.getTime() - 60 * 60 * 1000);
      if (now < earliestCheckoutTime) {
        return NextResponse.json(
          {
            success: false,
            message: "Belum waktunya check-out. Check-out baru bisa dilakukan mulai 1 jam sebelum jadwal pulang.",
          },
          { status: 403 }
        );
      }
    }

    let savedPhotoUrl: string | null = null;
    let savedPhotoName: string | null = null;
    if (typeof photoDataUrl === "string" && photoDataUrl.startsWith("data:image")) {
      const parsed = parseDataUrl(photoDataUrl);
      if (parsed) {
        const date = now;
        const dd = String(date.getDate()).padStart(2, "0");
        const mm = String(date.getMonth() + 1).padStart(2, "0");
        const yyyy = date.getFullYear();
        const hh = String(date.getHours()).padStart(2, "0");
        const min = String(date.getMinutes()).padStart(2, "0");
        const safeOutlet = (outletName || "Outlet")
          .replace(/[^a-zA-Z0-9-_ ]/g, "")
          .replace(/\s+/g, "-");
        const typeSuffix = type === "checkout" ? "checkout" : "checkin";
        const ext = "webp";
        // Format nama file: {OutletName}_{checkin|checkout}_{tanggal-bulan-tahun}.webp
        savedPhotoName = `${safeOutlet}_${typeSuffix}_${dd}-${mm}-${yyyy}.${ext}`;

        const monthKey = `${yyyy}-${mm}`; // contoh: 2025-12
        const dayKey = `${yyyy}-${mm}-${dd}`; // contoh: 2025-12-18

        let workBuffer: Buffer = parsed.buffer as Buffer;
        try {
          let quality = 82;
          const maxBytes = 1_000_000;
          const baseImage = sharp(workBuffer).rotate().resize({ width: 1280, withoutEnlargement: true });
          workBuffer = await baseImage.webp({ quality }).toBuffer();
          while (workBuffer.length > maxBytes && quality > 50) {
            quality -= 10;
            workBuffer = await sharp(parsed.buffer as Buffer)
              .rotate()
              .resize({ width: 1280, withoutEnlargement: true })
              .webp({ quality })
              .toBuffer();
          }
        } catch {
          workBuffer = parsed.buffer as Buffer;
        }

        const publicDir = path.join(
          process.cwd(),
          "public",
          "uploads",
          "absence",
          monthKey,
          dayKey
        );
        await fs.mkdir(publicDir, { recursive: true });
        const fullPath = path.join(publicDir, savedPhotoName);
        await fs.writeFile(fullPath, workBuffer);
        savedPhotoUrl = `/uploads/absence/${monthKey}/${dayKey}/${savedPhotoName}`;
      }
    }

    await client.query("BEGIN");

    let attendanceId = null;

    // ======================
    // 🟢 CHECK-IN
    // ======================
    if (type === "checkin") {
      // Pastikan tidak ada sesi absensi yang MASIH BERJALAN (belum checkout)
      // untuk window absensi saat ini. Jika sesi open itu berasal dari window sebelumnya
      // (mis. user lupa checkout), maka tetap izinkan check-in sesi baru.
      const existingOpenInWindow = await client.query(
        `
          SELECT id FROM outlet_attendance
          WHERE outlet_id = $1
          AND outlet_keeper_id = $2
          AND user_id = $3
          AND check_out_time IS NULL
          AND check_in_time >= $4
          AND check_in_time < $5
          LIMIT 1
        `,
        [
          outletId,
          outletKeeperId,
          user.id,
          windowStartWib,
          nextScheduleInWib,
        ]
      );

      const hasOpenSessionInWindow =
        !!existingOpenInWindow && (existingOpenInWindow.rowCount ?? 0) > 0;

      if (hasOpenSessionInWindow) {
        return NextResponse.json(
          {
            success: false,
            message:
              "Anda masih memiliki sesi absensi yang belum selesai (belum check-out). Selesaikan terlebih dahulu sebelum membuat absensi baru.",
          },
          { status: 409 }
        );
      }

      // Validasi Tambahan: Cek apakah SUDAH PERNAH Check-in hari ini?
      // Rules: "Tidak boleh absen masuk di hari / tanggal yang sama"
      // Kita cek range windowStart s/d nextScheduleIn (Window Absensi Hari Ini)
      const existingToday = await client.query(
        `
          SELECT id FROM outlet_attendance
          WHERE outlet_id = $1
          AND user_id = $2
          AND check_in_time >= $3
          AND check_in_time < $4
          LIMIT 1
        `,
        [
          outletId,
          user.id,
          windowStartWib,
          nextScheduleInWib,
        ]
      );

      if ((existingToday.rowCount ?? 0) > 0) {
        return NextResponse.json(
          {
            success: false,
            message:
              "Anda sudah melakukan check-in hari ini. Tidak diperbolehkan absen masuk dua kali dalam satu hari.",
          },
          { status: 409 }
        );
      }

      attendanceId = uuidv4();

      await client.query(
        `
          INSERT INTO outlet_attendance (
            id,
            outlet_id,
            outlet_keeper_id,
            user_id,
            check_in_time,
            check_in_photo,
            check_in_latitude,
            check_in_longitude,
            status,
            note,
            created_at,
            updated_at
          )
          VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
        `,
        [
          attendanceId,
          outletId,
          outletKeeperId,
          user.id,
          nowWib,
          savedPhotoUrl,
          latitude || null,
          longitude || null,
          status || "hadir",
          note || null,
          nowWib,
          nowWib,
        ]
      );
    }

    // ======================
    // 🔴 CHECK-OUT
    // ======================
    else if (type === "checkout") {
      // Jika ada lebih dari satu sesi open (mis. user lupa checkout sesi sebelumnya),
      // prioritaskan checkout untuk sesi yang berada dalam window absensi saat ini.
      let find = await client.query(
        `
          SELECT id FROM outlet_attendance
          WHERE outlet_id = $1 AND outlet_keeper_id = $2
          AND user_id = $3
          AND check_out_time IS NULL
          AND check_in_time >= $4
          AND check_in_time < $5
          ORDER BY check_in_time DESC
          LIMIT 1
        `,
        [outletId, outletKeeperId, user.id, windowStartWib, nextScheduleInWib]
      );

      // Fallback: kalau tidak ada open session dalam window, ambil open session terbaru apa pun.
      if ((find.rowCount ?? 0) === 0) {
        find = await client.query(
          `
            SELECT id FROM outlet_attendance
            WHERE outlet_id = $1 AND outlet_keeper_id = $2
            AND user_id = $3
            AND check_out_time IS NULL
            ORDER BY check_in_time DESC
            LIMIT 1
          `,
          [outletId, outletKeeperId, user.id]
        );
      }

      if (find.rowCount === 0) {
        return NextResponse.json(
          {
            success: false,
            message: "Data check-in tidak ditemukan, tidak dapat checkout",
          },
          { status: 404 }
        );
      }

      attendanceId = find.rows[0].id;

      await client.query(
        `
          UPDATE outlet_attendance 
          SET check_out_time = $1,
              check_out_photo = COALESCE($2, check_out_photo),
              check_out_latitude = COALESCE($3, check_out_latitude),
              check_out_longitude = COALESCE($4, check_out_longitude),
              updated_at = $5,
              note = COALESCE($6, note)
          WHERE id = $7
        `,
        [
          nowWib,
          savedPhotoUrl,
          latitude || null,
          longitude || null,
          nowWib,
          note || null,
          attendanceId
        ]
      );
    }

    await client.query("COMMIT");

    return NextResponse.json({
      success: true,
      message: `Absensi ${type} berhasil disimpan`,
      attendance_id: attendanceId,
      photo_name: savedPhotoName,
    });
  } catch (error: any) {
    await client.query("ROLLBACK");
    console.error("Error saving attendance:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Gagal menyimpan data absensi",
        error: error.message,
      },
      { status: 500 }
    );
  } finally {
    client.release();
  }
}

/**
 * ============================
 *  GET → AMBIL ABSENSI BERDASARKAN OUTLET USER YANG LOGIN
 * ============================
 */
export async function GET(req: NextRequest) {
  try {
    const { user, error } = await readAuthFromRequestPerUserAsync(req);
    if (error || !user) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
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
        { success: false, message: "Outlet tidak ditemukan untuk user" },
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

    const result = await getPool().query(
      `
      SELECT 
        a.id,
        a.outlet_id,
        o.name AS outlet_name,
        a.outlet_keeper_id,
        ok.full_name AS outlet_keeper_name,
        a.user_id,
        u.full_name AS user_name,
        a.check_in_time,
        a.check_out_time,
        a.check_in_latitude AS latitude,
        a.check_in_longitude AS longitude,
        a.check_in_photo,
        a.check_out_photo,
        a.check_out_latitude,
        a.check_out_longitude,
        a.status,
        a.note,
        a.created_at,
        a.updated_at
      FROM outlet_attendance a
      LEFT JOIN outlet o ON o.id = a.outlet_id
      LEFT JOIN outlet_keeper ok ON ok.id = a.outlet_keeper_id
      LEFT JOIN "user" u ON u.id = a.user_id
      WHERE a.outlet_id = $1
        AND a.user_id = $2
        AND a.created_at >= (CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Jakarta') - INTERVAL '14 weeks'
      ORDER BY a.created_at DESC;
    `,
      [outletId, user.id]
    );

    return NextResponse.json(
      {
        success: true,
        total: result.rowCount,
        data: result.rows,
      },
      {
        headers: {
          "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate",
          Pragma: "no-cache",
          Expires: "0",
        },
      }
    );
  } catch (error: any) {
    console.error("Error fetching attendance:", error);
    return NextResponse.json(
      {
        success: false,
        message: "Gagal mengambil data absensi",
        error: error.message,
      },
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

// Maintenance endpoint: hapus referensi foto absensi yang usianya > 2 bulan
// dan coba hapus file fisiknya di public/uploads/absence.
export async function DELETE(req: NextRequest) {
  try {
    const cronSecret = process.env.CRON_SECRET;
    if (cronSecret) {
      const header = req.headers.get("x-cron-secret");
      if (header !== cronSecret) {
        return NextResponse.json(
          { success: false, message: "Unauthorized" },
          { status: 401 }
        );
      }
    }

    const client = await getPool().connect();
    try {
      const { rows } = await client.query(
        `SELECT id, check_in_photo, check_out_photo
         FROM outlet_attendance
         WHERE created_at < NOW() - INTERVAL '2 months'
           AND (check_in_photo IS NOT NULL OR check_out_photo IS NOT NULL)`
      );

      const ids: string[] = [];
      const paths: string[] = [];

      for (const row of rows as any[]) {
        ids.push(row.id);
        if (row.check_in_photo && typeof row.check_in_photo === "string") {
          paths.push(row.check_in_photo);
        }
        if (row.check_out_photo && typeof row.check_out_photo === "string") {
          paths.push(row.check_out_photo);
        }
      }

      // Hapus file fisik jika path mengarah ke /uploads/absence
      for (const p of paths) {
        if (typeof p !== "string") continue;
        if (!p.startsWith("/uploads/absence/")) continue;
        const rel = p.replace(/^\//, "");
        const fullPath = path.join(process.cwd(), "public", rel);
        try {
          await fs.unlink(fullPath);
        } catch (err: any) {
          if (err?.code !== "ENOENT") {
            console.warn("Failed to delete old absence image:", fullPath, err);
          }
        }
      }

      if (ids.length > 0) {
        await client.query(
          `UPDATE outlet_attendance
           SET check_in_photo = NULL,
               check_out_photo = NULL,
               updated_at = NOW()
           WHERE id = ANY($1::uuid[])`,
          [ids]
        );
      }

      return NextResponse.json({
        success: true,
        cleaned_rows: ids.length,
      });
    } finally {
      // Pastikan koneksi dilepas
      // @ts-ignore - client bisa saja sudah dilepas oleh pool
      client.release && client.release();
    }
  } catch (error: any) {
    console.error("Error cleaning old attendance photos:", error);
    return NextResponse.json(
      {
        success: false,
        message: "Gagal membersihkan foto absensi lama",
        error: error.message,
      },
      { status: 500 }
    );
  }
}
