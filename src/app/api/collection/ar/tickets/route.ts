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
        {
          success: true,
          message: "Profil AR belum terdaftar untuk user ini",
          data: {
            ar_profile: null,
            stage: "verif1",
            tickets: [],
            profile_missing: true,
          },
        },
        { status: 200 }
      );
    }

    const { searchParams } = new URL(request.url);
    const stage = (searchParams.get("stage") || "verif1").trim();

    const whereByStage: Record<string, string> = {
      verif1: "cd.is_v1_verified = FALSE",
      verif2: "cd.is_v1_verified = TRUE AND cd.is_v2_verified = FALSE",
      history:
        "cd.is_v1_verified = TRUE OR cd.is_v2_verified = TRUE OR cd.is_v3_verified = TRUE OR cd.status = 'rejected'",
    };

    const stageWhere = whereByStage[stage] || whereByStage.verif1;

    const result = await client.query(
      `SELECT cd.id,
              cd.ticket_number,
              DATE(cd.deposit_datetime) AS trx_date,
              cd.outlet_id,
              o.code AS outlet_code,
              o.name AS outlet_name,
              cd.revenue_snapshot AS omzet_cash,
              cd.expense_snapshot AS kas_keluar,
              cd.expected_amount_snapshot AS cash_should_settle,
              cd.amount AS setoran_harian,
              (cd.expected_amount_snapshot - cd.amount) AS outstanding_harian,
              (cd.expected_amount_snapshot - cd.amount) AS outstanding_akumulasi,
              CASE WHEN cd.is_v1_verified THEN 'verified' ELSE 'pending' END AS verif1_status,
              CASE WHEN cd.is_v2_verified THEN 'verified' ELSE 'pending' END AS verif2_status,
              cd.v1_verified_at AS ar_received_at,
              cd.v2_verified_at AS ar_transferred_at,
              cd.updated_at,
              CASE
                WHEN cd.is_v1_verified = TRUE
                 AND cd.is_v2_verified = FALSE
                 AND cd.v1_verified_at IS NOT NULL
                THEN GREATEST(0, DATE_PART('day', NOW() - cd.v1_verified_at)::int)
                ELSE 0
              END AS pending_v2_days,
              (
                SELECT dp.file_url
                FROM collection_deposit_proof dp
                WHERE dp.collection_deposit_id = cd.id
                  AND dp.proof_type = 'v1_outlet'
                ORDER BY dp.created_at DESC
                LIMIT 1
              ) AS outlet_proof_attachment,
              (
                SELECT dp.file_url
                FROM collection_deposit_proof dp
                WHERE dp.collection_deposit_id = cd.id
                  AND dp.proof_type = 'v2_transfer'
                ORDER BY dp.created_at DESC
                LIMIT 1
              ) AS ar_transfer_attachment
       FROM collection_deposit cd
       JOIN outlet o ON o.id = cd.outlet_id
       JOIN collection_ar_outlet_assignment a
         ON a.outlet_id = cd.outlet_id
        AND a.ar_profile_id = $1
        AND a.status = 'approved'
        AND a.archived = FALSE
       WHERE cd.archived = FALSE
         AND ${stageWhere}
       ORDER BY cd.deposit_datetime DESC, cd.created_at DESC`,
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
