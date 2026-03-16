export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { getPool } from "@/lib/database";
import { readAuthFromRequestPerUserAsync } from "@/lib/auth";

type BonusPeriod = "daily" | "monthly";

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

function buildTiersFromRule(rule: any, maxTiers: number) {
  const startOmset = Number(rule?.start_omset ?? 0);
  const omsetStep = Number(rule?.omset_step ?? 0);

  if (!Number.isFinite(startOmset) || startOmset < 0) return [];
  if (!Number.isFinite(omsetStep) || omsetStep <= 0) {
    return [
      {
        omzet: Math.max(0, startOmset),
        bonus: computeStepBonus(Math.max(0, startOmset), rule),
      },
    ];
  }

  const tiers: { omzet: number; bonus: number }[] = [];
  for (let i = 0; i < maxTiers; i++) {
    const omzet = startOmset + i * omsetStep;
    tiers.push({
      omzet,
      bonus: computeStepBonus(omzet, rule),
    });
  }
  return tiers;
}

export async function GET(req: NextRequest) {
  try {
    const { user, error } = await readAuthFromRequestPerUserAsync(req);
    if (error || !user) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }

    const url = new URL(req.url);
    const periodParam = (url.searchParams.get("period") || "").toLowerCase();
    const period =
      periodParam === "daily" || periodParam === "monthly"
        ? (periodParam as BonusPeriod)
        : null;

    const pool = getPool();

    const maxTiers = 20;

    const fetchRule = async (p: BonusPeriod) => {
      const res = await pool.query(
        `SELECT bonus_period, start_omset, omset_step, start_bonus, bonus_step
           FROM outlet_keeper_bonus_rules
          WHERE bonus_period = $1
            AND archived = FALSE
          ORDER BY created_at DESC NULLS LAST, updated_at DESC NULLS LAST
          LIMIT 1`,
        [p]
      );
      return res.rows?.[0] || null;
    };

    const dailyRule = period && period !== "daily" ? null : await fetchRule("daily");
    const monthlyRule = period && period !== "monthly" ? null : await fetchRule("monthly");

    const daily = dailyRule ? buildTiersFromRule(dailyRule, maxTiers) : [];
    const monthly = monthlyRule ? buildTiersFromRule(monthlyRule, maxTiers) : [];

    return NextResponse.json({
      success: true,
      data: {
        daily,
        monthly,
      },
    });
  } catch (error: any) {
    console.error("Error fetching outlet keeper bonus rules:", error);
    return NextResponse.json(
      {
        success: false,
        message: "Gagal mengambil aturan bonus",
        error: error?.message,
      },
      { status: 500 }
    );
  }
}
