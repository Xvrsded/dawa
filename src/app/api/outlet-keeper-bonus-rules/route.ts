import { NextRequest, NextResponse } from "next/server";
import { query } from "@/lib/db";
import { readAuthFromRequestPerUserAsync } from "@/lib/auth";

// GET /api/outlet-keeper-bonus-rules
export async function GET(req: NextRequest) {
  try {
    const auth = await readAuthFromRequestPerUserAsync(req);
    if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const rows = await query(
      `SELECT id, bonus_period, start_omset, omset_step, start_bonus, bonus_step
       FROM outlet_keeper_bonus_rules
       WHERE archived = FALSE
       ORDER BY bonus_period`
    );

    // Transform data ke format yang diharapkan frontend
    const daily: any[] = [];
    const monthly: any[] = [];

    (rows as any[]).forEach((row: any) => {
      const startOmset = Number(row.start_omset) || 0;
      const omsetStep = Number(row.omset_step) || 0;
      const startBonus = Number(row.start_bonus) || 0;
      const bonusStep = Number(row.bonus_step) || 0;

      // Generate 10 baris perhitungan bonus berdasarkan step
      const bonusArray: any[] = [];
      for (let i = 0; i < 10; i++) {
        const omzet = startOmset + (omsetStep * i);
        const bonus = startBonus + (bonusStep * i);
        bonusArray.push({
          id: `${row.id}-${i}`,
          omzet,
          bonus,
          omset_step: omsetStep,
          bonus_step: bonusStep,
        });
      }

      if (String(row.bonus_period || "").toLowerCase() === "daily") {
        daily.push(...bonusArray);
      } else if (String(row.bonus_period || "").toLowerCase() === "monthly") {
        monthly.push(...bonusArray);
      }
    });

    return NextResponse.json({
      success: true,
      data: {
        daily,
        monthly,
      },
    });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || "Internal server error" }, { status: 500 });
  }
}

// PUT /api/outlet-keeper-bonus-rules
// Body: { id, start_omset, omset_step, start_bonus, bonus_step }
export async function PUT(req: NextRequest) {
  try {
    const auth = await readAuthFromRequestPerUserAsync(req);
    if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const { id, start_omset, omset_step, start_bonus, bonus_step } = body;

    if (!id) return NextResponse.json({ error: "id diperlukan" }, { status: 400 });

    const fields = { start_omset, omset_step, start_bonus, bonus_step };
    for (const [key, val] of Object.entries(fields)) {
      const n = Number(val);
      if (!Number.isFinite(n) || n < 0) {
        return NextResponse.json({ error: `${key} harus berupa angka >= 0` }, { status: 400 });
      }
    }

    const rows = await query(
      `UPDATE outlet_keeper_bonus_rules
       SET start_omset = $1, omset_step = $2, start_bonus = $3, bonus_step = $4, updated_at = NOW()
       WHERE id = $5 AND archived = FALSE
       RETURNING id, bonus_period, start_omset, omset_step, start_bonus, bonus_step`,
      [
        Number(start_omset),
        Number(omset_step),
        Number(start_bonus),
        Number(bonus_step),
        id,
      ]
    );

    if (!rows || (rows as any[]).length === 0) {
      return NextResponse.json({ error: "Data tidak ditemukan" }, { status: 404 });
    }

    return NextResponse.json({ success: true, data: (rows as any[])[0] });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || "Internal server error" }, { status: 500 });
  }
}
