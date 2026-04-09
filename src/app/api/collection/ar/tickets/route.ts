import { NextRequest, NextResponse } from "next/server";
import { getPool } from "@/lib/database";
import { readAuthFromRequestPerUserAsync } from "@/lib/auth";
import { ensureCollectionSchema } from "@/lib/collection-schema";
import { resolveArProfileByUserId } from "@/lib/collection-ar";

export async function GET(request: NextRequest) {
  const client = await getPool().connect();
  try {
    const { user, error } = await readAuthFromRequestPerUserAsync(request);
    if (error || !user) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }

    await ensureCollectionSchema(client);

    const arProfile = await resolveArProfileByUserId(client, user.id);
    if (!arProfile) {
      return NextResponse.json(
        { success: false, message: "Profil AR tidak ditemukan untuk user ini" },
        { status: 404 }
      );
    }

    const { searchParams } = new URL(request.url);
    const stage = (searchParams.get("stage") || "verif1").trim();

    const whereByStage: Record<string, string> = {
      verif1: "ct.verif1_status = 'pending'",
      verif2: "ct.verif1_status = 'verified' AND ct.verif2_status = 'pending'",
      history: "ct.verif1_status IN ('verified','rejected') OR ct.verif2_status IN ('verified','rejected')",
    };

    const stageWhere = whereByStage[stage] || whereByStage.verif1;

    const result = await client.query(
      `SELECT ct.id,
              ct.ticket_number,
              ct.trx_date,
              ct.outlet_id,
              o.code AS outlet_code,
              o.name AS outlet_name,
              ct.outlet_keeper_name,
              ct.omzet_cash,
              ct.kas_keluar,
              ct.cash_should_settle,
              ct.setoran_harian,
              ct.outstanding_harian,
              ct.outstanding_akumulasi,
              CASE
                WHEN ct.verif1_status = 'verified'

                  const { searchParams } = new URL(request.url);
                  const stage = (searchParams.get("stage") || "verif1").trim();

                 AND ct.verif2_status = 'pending'
                 AND ct.ar_received_at IS NOT NULL
                THEN GREATEST(0, DATE_PART('day', NOW() - ct.ar_received_at)::int)
                      {
                        success: true,
                        message: "Profil AR belum terdaftar untuk user ini",
                        data: {
                          ar_profile: null,
                          stage,
                          tickets: [],
                          profile_missing: true,
                        },
                      },
                      { status: 200 }
              ct.verif1_status,
              ct.verif2_status,
              ct.ar_received_at,
              ct.ar_transferred_at,
              ct.updated_at
       FROM collection_ticket ct
       JOIN outlet o ON o.id = ct.outlet_id
       JOIN collection_ar_outlet_assignment a
         ON a.outlet_id = ct.outlet_id
        AND a.ar_profile_id = $1
        AND a.status = 'approved'
        AND a.archived = FALSE
       WHERE ct.archived = FALSE
         AND ${stageWhere}
       ORDER BY ct.trx_date DESC, ct.created_at DESC`,
      [arProfile.id]
    );

    return NextResponse.json({
      success: true,
      data: {
        ar_profile: arProfile,
        stage,
        tickets: result.rows,
      },
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error?.message || "Gagal mengambil antrean AR" },
      { status: 500 }
    );
  } finally {
    client.release();
  }
}
