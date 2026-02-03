import { NextRequest, NextResponse } from "next/server";
import { query } from "@/lib/db";

// POST /api/outlet-attendance/delete
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { ids } = body;

    if (!ids || !Array.isArray(ids) || ids.length === 0) {
      return NextResponse.json(
        { ok: false, error: "IDs are required" },
        { status: 400 }
      );
    }

    // Start transaction
    await query("BEGIN");

    // Ensure deleted_items table exists (Generic Recycle Bin)
    await query(`
      CREATE TABLE IF NOT EXISTS deleted_items (
        id SERIAL PRIMARY KEY,
        name TEXT,
        data_type VARCHAR(50),
        original_id TEXT,
        data TEXT,
        created_at TIMESTAMP DEFAULT NOW(),
        updated_at TIMESTAMP DEFAULT NOW(),
        archived BOOLEAN DEFAULT FALSE
      )
    `);

    try {
      // Move to recycle bin first
      for (const id of ids) {
        // Get the attendance data before deleting
        const attendanceQuery = `
          SELECT 
            oa.id,
            oa.outlet_id,
            o.name AS outlet_name,
            oa.outlet_keeper_id,
            oa.user_id,
            COALESCE(ok.full_name, u.full_name, '') AS nama,
            oa.check_in_time,
            oa.check_out_time,
            oa.status,
            oa.note,
            oa.check_in_photo,
            oa.check_out_photo,
            oa.created_at,
            oa.updated_at
          FROM outlet_attendance oa
          LEFT JOIN outlet o ON o.id = oa.outlet_id
          LEFT JOIN outlet_keeper ok ON ok.id = oa.outlet_keeper_id
          LEFT JOIN "user" u ON u.id = oa.user_id
          WHERE oa.id = $1
        `;

        const attendanceResult = await query(attendanceQuery, [id]);

        if (attendanceResult.length > 0) {
          const attendance = attendanceResult[0];

          // Insert into recycle bin
          const recycleQuery = `
            INSERT INTO deleted_items (
              name, 
              data_type, 
              original_id, 
              data, 
              created_at, 
              updated_at,
              archived
            ) VALUES ($1, $2, $3, $4, NOW(), NOW(), false)
          `;

          await query(recycleQuery, [
            attendance.nama || `Absensi - ${attendance.outlet_name}`,
            'attendance',
            id,
            JSON.stringify(attendance)
          ]);
        }
      }

      // Delete the attendance records
      const placeholders = ids.map((_, index) => `$${index + 1}`).join(',');
      const deleteQuery = `
        DELETE FROM outlet_attendance 
        WHERE id IN (${placeholders})
      `;

      await query(deleteQuery, ids);

      await query("COMMIT");

      return NextResponse.json({
        ok: true,
        message: `Successfully deleted ${ids.length} attendance records`
      });

    } catch (error) {
      await query("ROLLBACK");
      throw error;
    }

  } catch (error: any) {
    console.error("/api/outlet-attendance/delete POST error", error);
    return NextResponse.json(
      { ok: false, error: error?.message || "Unknown error" },
      { status: 500 }
    );
  }
}
