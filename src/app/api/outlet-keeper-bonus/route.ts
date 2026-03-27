export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { getPool } from "@/lib/database";
import {
  readAuthFromRequestPerUserAsync,
  getOutletKeeperIdForUser,
} from "@/lib/auth";

type BonusType = "monthly";

type UpsertMonthlyBonusBody = {
  bonus_date?: string;
};

function computeStepBonus(revenue: number, rule: any) {
  const r = Number(revenue || 0);
  if (!Number.isFinite(r) || r <= 0) return 0;

  const startOmset = Number(rule?.start_omset ?? 0);
  const omsetStep = Number(rule?.omset_step ?? 0);
  const startBonus = Number(rule?.start_bonus ?? 0);
  const bonusStep = Number(rule?.bonus_step ?? 0);

  if (
    !Number.isFinite(startOmset) ||
    !Number.isFinite(omsetStep) ||
    !Number.isFinite(startBonus) ||
    !Number.isFinite(bonusStep)
  ) {
    return 0;
  }

  if (r < startOmset) return 0;
  if (omsetStep <= 0) return Math.max(0, startBonus);

  const steps = Math.floor((r - startOmset) / omsetStep);
  const bonus = startBonus + steps * bonusStep;
  return Number.isFinite(bonus) ? Math.max(0, bonus) : 0;
}

function toYmd(d: Date) {
  return d.toISOString().slice(0, 10);
}

// GET: Ambil bonus harian dan bulanan untuk hari/bulan ini
export async function GET(req: NextRequest) {
  try {
    const { user, error } = await readAuthFromRequestPerUserAsync(req);
    if (error || !user) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }

    const outletKeeperId = await getOutletKeeperIdForUser(user.id);
    if (!outletKeeperId) {
      return NextResponse.json(
        { success: false, message: "Outlet keeper tidak ditemukan" },
        { status: 400 }
      );
    }

    const pool = getPool();
    const today = toYmd(new Date());

    // Ambil bonus harian hari ini
    const dailyRes = await pool.query(
      `SELECT revenue, bonus FROM outlet_keeper_bonus
       WHERE outlet_keeper_id = $1
         AND bonus_date = $2
         AND bonus_type = 'daily'
         AND archived = FALSE
       LIMIT 1`,
      [outletKeeperId, today]
    );

    // Ambil bonus bulanan bulan ini
    const monthlyRes = await pool.query(
      `SELECT revenue, bonus FROM outlet_keeper_bonus
       WHERE outlet_keeper_id = $1
         AND bonus_date >= date_trunc('month', CURRENT_DATE)::date
         AND bonus_date < (date_trunc('month', CURRENT_DATE) + INTERVAL '1 month')::date
         AND bonus_type = 'monthly'
         AND archived = FALSE
       LIMIT 1`,
      [outletKeeperId]
    );

    const dailyBonus = dailyRes.rows?.[0] || { revenue: 0, bonus: 0 };
    const monthlyBonus = monthlyRes.rows?.[0] || { revenue: 0, bonus: 0 };

    return NextResponse.json({
      success: true,
      data: {
        daily: {
          revenue: Number(dailyBonus.revenue || 0),
          bonus: Number(dailyBonus.bonus || 0),
        },
        monthly: {
          revenue: Number(monthlyBonus.revenue || 0),
          bonus: Number(monthlyBonus.bonus || 0),
        },
      },
    });
  } catch (e: any) {
    return NextResponse.json(
      {
        success: false,
        message: "Gagal mengambil data bonus",
        error: e?.message,
      },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const client = await getPool().connect();
  try {
    const { user, error } = await readAuthFromRequestPerUserAsync(req);
    if (error || !user) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }

    const body = (await req.json().catch(() => ({}))) as UpsertMonthlyBonusBody;
    const bonusType: BonusType = "monthly";
    const bonusDate = String(body?.bonus_date || toYmd(new Date()));

    const outletKeeperId = await getOutletKeeperIdForUser(user.id);
    if (!outletKeeperId) {
      return NextResponse.json(
        { success: false, message: "Outlet keeper tidak ditemukan" },
        { status: 400 }
      );
    }

    await client.query("BEGIN");

    // Revenue bulanan dihitung dari akumulasi revenue harian (bonus_type='daily')
    // untuk bulan berjalan (berdasarkan tanggal sekarang di DB).
    const monthlyRevenueRes = await client.query(
      `SELECT COALESCE(SUM(revenue), 0) AS revenue
         FROM outlet_keeper_bonus
        WHERE outlet_keeper_id = $1
          AND bonus_type = 'daily'
          AND archived = FALSE
          AND bonus_date >= date_trunc('month', CURRENT_DATE)::date
          AND bonus_date < (date_trunc('month', CURRENT_DATE) + INTERVAL '1 month')::date`,
      [outletKeeperId]
    );

    const revenue = Number(monthlyRevenueRes.rows?.[0]?.revenue ?? 0);

    const existingRes = await client.query(
      `SELECT id
         FROM outlet_keeper_bonus
        WHERE outlet_keeper_id = $1
          AND bonus_date = $2
          AND bonus_type = $3
          AND archived = FALSE
        LIMIT 1
        FOR UPDATE`,
      [outletKeeperId, bonusDate, bonusType]
    );

    const ruleRes = await client.query(
      `SELECT start_omset, omset_step, start_bonus, bonus_step
         FROM outlet_keeper_bonus_rules
        WHERE bonus_period = $1
          AND archived = FALSE
        ORDER BY created_at DESC NULLS LAST, updated_at DESC NULLS LAST
        LIMIT 1`,
      [bonusType]
    );

    const ruleRow = ruleRes.rows?.[0] || null;
    const nextBonus = computeStepBonus(revenue, ruleRow);

    if (existingRes.rows.length > 0) {
      await client.query(
        `UPDATE outlet_keeper_bonus
            SET revenue = $1,
                bonus = $2,
                updated_at = NOW()
          WHERE id = $3`,
        [revenue, nextBonus, existingRes.rows[0].id]
      );
    } else {
      await client.query(
        `INSERT INTO outlet_keeper_bonus (
            outlet_keeper_id,
            revenue,
            bonus,
            bonus_date,
            bonus_type,
            created_at,
            updated_at,
            archived
          ) VALUES ($1,$2,$3,$4,$5,NOW(),NOW(),FALSE)`,
        [outletKeeperId, revenue, nextBonus, bonusDate, bonusType]
      );
    }

    await client.query("COMMIT");

    return NextResponse.json({
      success: true,
      data: {
        outlet_keeper_id: outletKeeperId,
        revenue,
        bonus: nextBonus,
        bonus_date: bonusDate,
        bonus_type: bonusType,
      },
    });
  } catch (e: any) {
    try {
      await client.query("ROLLBACK");
    } catch {
      // ignore
    }
    return NextResponse.json(
      {
        success: false,
        message: "Gagal menyimpan bonus bulanan",
        error: e?.message,
      },
      { status: 500 }
    );
  } finally {
    client.release();
  }
}
