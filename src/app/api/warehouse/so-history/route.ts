import { NextRequest, NextResponse } from "next/server";
import { getPool } from "@/lib/database";
import { readAuthFromRequestPerUserAsync } from "@/lib/auth";

export async function GET(req: NextRequest) {
    try {
        const { user, error } = await readAuthFromRequestPerUserAsync(req as any);
        if (error || !user) {
            return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
        }

        const url = new URL(req.url);
        const outletId = url.searchParams.get("outlet_id");
        const opnameType = url.searchParams.get("opname_type") || "bahan_baku";

        if (!outletId) {
            return NextResponse.json({ success: false, message: "Outlet ID required" }, { status: 400 });
        }

        const opnameTypeCodes: string[] = (() => {
            if (opnameType === "bahan_baku") {
                return ["bahan_baku_harian", "besar_rutin", "besar_khusus"];
            }
            return [opnameType];
        })();

        const pool = getPool();
        const res = await pool.query(
            `
      SELECT 
        so.id,
        so.created_at,
        so.status,
        sos.opname_date
      FROM stock_opname so
      JOIN master_stock_opname_category cat ON cat.id = so.so_category
      LEFT JOIN stock_opname_session sos ON so.stock_opname_session_id = sos.id
      WHERE so.outlet_id = $1
        AND so.status = 'success'
        AND cat.code = ANY($2)
      ORDER BY COALESCE(sos.opname_date, so.created_at) DESC
      LIMIT 20
      `,
            [outletId, opnameTypeCodes]
        );

        return NextResponse.json({
            success: true,
            data: res.rows
        });

    } catch (err: any) {
        console.error("Error fetching SO history:", err);
        return NextResponse.json({ success: false, message: err.message }, { status: 500 });
    }
}
