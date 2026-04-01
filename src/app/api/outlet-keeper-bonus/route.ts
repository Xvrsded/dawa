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
  const maxOmset = rule?.max_omset ? Number(rule.max_omset) : null;
  const maxBonus = rule?.max_bonus ? Number(rule.max_bonus) : null;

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

  // Calculate bonus based on steps
  const steps = Math.floor((r - startOmset) / omsetStep);
  let bonus = startBonus + steps * bonusStep;

  // Apply max omset limit if specified (not unlimited)
  if (maxOmset !== null && Number.isFinite(maxOmset) && r > maxOmset) {
    // Calculate bonus only up to max omset
    const maxSteps = Math.floor((maxOmset - startOmset) / omsetStep);
    bonus = startBonus + maxSteps * bonusStep;
  }

  // Apply max bonus limit if specified (not unlimited)
  if (maxBonus !== null && Number.isFinite(maxBonus) && bonus > maxBonus) {
    bonus = maxBonus;
  }

  return Number.isFinite(bonus) ? Math.max(0, bonus) : 0;
}

function toYmd(d: Date) {
  return d.toISOString().slice(0, 10);
}

// Helper function to get bonus rule with priority system
async function getBonusRuleWithPriority(client: any, outletKeeperId: string, bonusPeriod: string) {
  // Get outlet_id for this outlet_keeper
  const outletKeeperRes = await client.query(
    `SELECT outlet_id FROM outlet_keeper WHERE id = $1 LIMIT 1`,
    [outletKeeperId]
  );

  if (outletKeeperRes.rows.length === 0) {
    console.warn(`[BONUS] outlet_keeper not found: ${outletKeeperId}`);
    return null;
  }

  const outletId = outletKeeperRes.rows[0].outlet_id;

  // Try employee-specific rules first
  let ruleRes = await client.query(
    `SELECT start_omset, omset_step, start_bonus, bonus_step, max_omset, max_bonus
       FROM outlet_keeper_bonus_rules
      WHERE bonus_period = $1
        AND outlet_keeper_id = $2
        AND archived = FALSE
      ORDER BY created_at DESC NULLS LAST, updated_at DESC NULLS LAST
      LIMIT 1`,
    [bonusPeriod, outletKeeperId]
  );

  let ruleType = 'employee-specific';
  
  // If no employee-specific rule, try outlet-specific rules
  if (ruleRes.rows.length === 0) {
    ruleRes = await client.query(
      `SELECT start_omset, omset_step, start_bonus, bonus_step, max_omset, max_bonus
         FROM outlet_keeper_bonus_rules
        WHERE bonus_period = $1
          AND outlet_id = $2
          AND outlet_keeper_id IS NULL
          AND archived = FALSE
        ORDER BY created_at DESC NULLS LAST, updated_at DESC NULLS LAST
        LIMIT 1`,
      [bonusPeriod, outletId]
    );
    ruleType = 'outlet-specific';
  }

  // If no outlet-specific rule, try general rules
  if (ruleRes.rows.length === 0) {
    ruleRes = await client.query(
      `SELECT start_omset, omset_step, start_bonus, bonus_step, max_omset, max_bonus
         FROM outlet_keeper_bonus_rules
        WHERE bonus_period = $1
          AND outlet_id IS NULL
          AND outlet_keeper_id IS NULL
          AND archived = FALSE
        ORDER BY created_at DESC NULLS LAST, updated_at DESC NULLS LAST
        LIMIT 1`,
      [bonusPeriod]
    );
    ruleType = 'general';
  }

  const rule = ruleRes.rows?.[0] || null;
  
  if (rule) {
    console.info(`[BONUS] Applied ${ruleType} rule for ${bonusPeriod}:`, {
      outletKeeperId,
      outletId,
      rule: {
        start_omset: rule.start_omset,
        omset_step: rule.omset_step,
        start_bonus: rule.start_bonus,
        bonus_step: rule.bonus_step,
        max_omset: rule.max_omset,
        max_bonus: rule.max_bonus,
        unlimited: rule.max_omset === null && rule.max_bonus === null
      }
    });
  }

  return rule;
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

    // Ambil bonus harian hari ini (menggunakan timezone Asia/Jakarta)
    // Urutkan berdasarkan updated_at DESC untuk mengambil data terbaru
    const dailyRes = await pool.query(
      `SELECT revenue, bonus 
       FROM outlet_keeper_bonus
       WHERE outlet_keeper_id = $1
         AND bonus_date = (NOW() AT TIME ZONE 'Asia/Jakarta')::date
         AND bonus_type = 'daily'
         AND archived = FALSE
       ORDER BY updated_at DESC, created_at DESC
       LIMIT 1`,
      [outletKeeperId]
    );

    // Ambil bonus bulanan bulan ini (menggunakan timezone Asia/Jakarta)
    // Urutkan berdasarkan bonus_date DESC, updated_at DESC untuk mengambil data terbaru
    const monthlyRes = await pool.query(
      `SELECT revenue, bonus 
       FROM outlet_keeper_bonus
       WHERE outlet_keeper_id = $1
         AND bonus_date >= date_trunc('month', (NOW() AT TIME ZONE 'Asia/Jakarta')::date)::date
         AND bonus_date < (date_trunc('month', (NOW() AT TIME ZONE 'Asia/Jakarta')::date) + INTERVAL '1 month')::date
         AND bonus_type = 'monthly'
         AND archived = FALSE
       ORDER BY bonus_date DESC, updated_at DESC, created_at DESC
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
    console.error('❌ Error fetching bonus:', e);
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
    // Use Asia/Jakarta timezone for bonus date
    const jakartaDate = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Jakarta" }));
    const bonusDate = String(body?.bonus_date || jakartaDate.toISOString().slice(0, 10));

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

    const ruleRow = await getBonusRuleWithPriority(client, outletKeeperId, bonusType);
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

// PUT: Update bonus harian berdasarkan transaksi hari ini
export async function PUT(req: NextRequest) {
  const client = await getPool().connect();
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

    const bonusDate = toYmd(new Date());
    const bonusType = "daily";

    await client.query("BEGIN");

    // Hitung revenue harian dari transaksi hari ini
    const dailyRevenueRes = await client.query(
      `SELECT COALESCE(SUM(total_amount), 0) AS revenue
       FROM "transaction"
       WHERE outlet_id = (SELECT outlet_id FROM outlet_keeper WHERE id = $1 LIMIT 1)
         AND DATE(created_at) = CURRENT_DATE
         AND status = 'success'
         AND archived = FALSE`,
      [outletKeeperId]
    );

    const revenue = Number(dailyRevenueRes.rows?.[0]?.revenue ?? 0);

    // Ambil rule bonus harian dengan priority system
    const ruleRow = await getBonusRuleWithPriority(client, outletKeeperId, bonusType);
    const bonus = computeStepBonus(revenue, ruleRow);

    // Cek apakah sudah ada data bonus harian hari ini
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

    if (existingRes.rows.length > 0) {
      // Update existing
      await client.query(
        `UPDATE outlet_keeper_bonus
         SET revenue = $1,
             bonus = $2,
             updated_at = NOW()
         WHERE id = $3`,
        [revenue, bonus, existingRes.rows[0].id]
      );
    } else {
      // Insert new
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
        [outletKeeperId, revenue, bonus, bonusDate, bonusType]
      );
    }

    await client.query("COMMIT");

    return NextResponse.json({
      success: true,
      data: {
        outlet_keeper_id: outletKeeperId,
        revenue,
        bonus,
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
        message: "Gagal menyimpan bonus harian",
        error: e?.message,
      },
      { status: 500 }
    );
  } finally {
    client.release();
  }
}
