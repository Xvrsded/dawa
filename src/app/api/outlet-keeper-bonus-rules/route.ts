import { NextRequest, NextResponse } from "next/server";
import { query } from "@/lib/db";
import { readAuthFromRequestPerUserAsync } from "@/lib/auth";

// GET /api/outlet-keeper-bonus-rules
export async function GET(req: NextRequest) {
  try {
    const auth = await readAuthFromRequestPerUserAsync(req);
    if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const rows = await query(
      `SELECT id, outlet_id, outlet_keeper_id, bonus_period, start_omset, omset_step, 
              start_bonus, bonus_step, max_omset, max_bonus
       FROM outlet_keeper_bonus_rules
       WHERE archived = FALSE
       ORDER BY bonus_period, outlet_id NULLS FIRST, outlet_keeper_id NULLS FIRST`
    );

    // Transform data ke format yang diharapkan frontend (array langsung)
    const result: any[] = [];

    (rows as any[]).forEach((row: any) => {
      const startOmset = Number(row.start_omset) || 0;
      const omsetStep = Number(row.omset_step) || 0;
      const startBonus = Number(row.start_bonus) || 0;
      const bonusStep = Number(row.bonus_step) || 0;
      const maxOmset = row.max_omset ? Number(row.max_omset) : null;
      const maxBonus = row.max_bonus ? Number(row.max_bonus) : null;

      // Tambahkan rule langsung ke array result
      result.push({
        id: row.id,
        outlet_id: row.outlet_id,
        outlet_keeper_id: row.outlet_keeper_id,
        bonus_period: row.bonus_period,
        start_omset: startOmset,
        omset_step: omsetStep,
        start_bonus: startBonus,
        bonus_step: bonusStep,
        max_omset: maxOmset,
        max_bonus: maxBonus,
      });
    });

    return NextResponse.json({
      success: true,
      data: result, // Return array langsung, bukan object dengan daily/monthly
    });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || "Internal server error" }, { status: 500 });
  }
}

// PUT /api/outlet-keeper-bonus-rules
// Body: { id, outlet_id?, outlet_keeper_id?, start_omset, omset_step, start_bonus, bonus_step, max_omset?, max_bonus? }
export async function PUT(req: NextRequest) {
  try {
    const auth = await readAuthFromRequestPerUserAsync(req);
    if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const { id, outlet_id, outlet_keeper_id, start_omset, omset_step, start_bonus, bonus_step, max_omset, max_bonus } = body;

    if (!id) return NextResponse.json({ error: "id diperlukan" }, { status: 400 });

    const fields = { start_omset, omset_step, start_bonus, bonus_step };
    for (const [key, val] of Object.entries(fields)) {
      const n = Number(val);
      if (!Number.isFinite(n) || n < 0) {
        return NextResponse.json({ error: `${key} harus berupa angka >= 0` }, { status: 400 });
      }
    }

    // Validasi max_omset dan max_bonus jika ada
    if (max_omset !== null && max_omset !== undefined) {
      const n = Number(max_omset);
      if (!Number.isFinite(n) || n < 0) {
        return NextResponse.json({ error: "max_omset harus berupa angka >= 0" }, { status: 400 });
      }
    }

    if (max_bonus !== null && max_bonus !== undefined) {
      const n = Number(max_bonus);
      if (!Number.isFinite(n) || n < 0) {
        return NextResponse.json({ error: "max_bonus harus berupa angka >= 0" }, { status: 400 });
      }
    }

    const rows = await query(
      `UPDATE outlet_keeper_bonus_rules
       SET outlet_id = $1, outlet_keeper_id = $2, start_omset = $3, omset_step = $4, 
           start_bonus = $5, bonus_step = $6, max_omset = $7, max_bonus = $8, updated_at = NOW()
       WHERE id = $9 AND archived = FALSE
       RETURNING id, outlet_id, outlet_keeper_id, bonus_period, start_omset, omset_step, 
                 start_bonus, bonus_step, max_omset, max_bonus`,
      [
        outlet_id || null,
        outlet_keeper_id || null,
        Number(start_omset),
        Number(omset_step),
        Number(start_bonus),
        Number(bonus_step),
        max_omset ? Number(max_omset) : null,
        max_bonus ? Number(max_bonus) : null,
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

// POST /api/outlet-keeper-bonus-rules
// Body: { outlet_id?, outlet_keeper_id?, bonus_period, start_omset, omset_step, start_bonus, bonus_step, max_omset?, max_bonus? }
export async function POST(req: NextRequest) {
  try {
    const auth = await readAuthFromRequestPerUserAsync(req);
    if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const { outlet_id, outlet_keeper_id, bonus_period, start_omset, omset_step, start_bonus, bonus_step, max_omset, max_bonus } = body;

    if (!bonus_period || !["daily", "monthly"].includes(bonus_period)) {
      return NextResponse.json({ error: "bonus_period harus 'daily' atau 'monthly'" }, { status: 400 });
    }

    const fields = { start_omset, omset_step, start_bonus, bonus_step };
    for (const [key, val] of Object.entries(fields)) {
      const n = Number(val);
      if (!Number.isFinite(n) || n < 0) {
        return NextResponse.json({ error: `${key} harus berupa angka >= 0` }, { status: 400 });
      }
    }

    // Validasi max_omset dan max_bonus jika ada
    if (max_omset !== null && max_omset !== undefined) {
      const n = Number(max_omset);
      if (!Number.isFinite(n) || n < 0) {
        return NextResponse.json({ error: "max_omset harus berupa angka >= 0" }, { status: 400 });
      }
    }

    if (max_bonus !== null && max_bonus !== undefined) {
      const n = Number(max_bonus);
      if (!Number.isFinite(n) || n < 0) {
        return NextResponse.json({ error: "max_bonus harus berupa angka >= 0" }, { status: 400 });
      }
    }

    const rows = await query(
      `INSERT INTO outlet_keeper_bonus_rules 
       (outlet_id, outlet_keeper_id, bonus_period, start_omset, omset_step, start_bonus, bonus_step, max_omset, max_bonus)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING id, outlet_id, outlet_keeper_id, bonus_period, start_omset, omset_step, 
                 start_bonus, bonus_step, max_omset, max_bonus`,
      [
        outlet_id || null,
        outlet_keeper_id || null,
        bonus_period,
        Number(start_omset),
        Number(omset_step),
        Number(start_bonus),
        Number(bonus_step),
        max_omset ? Number(max_omset) : null,
        max_bonus ? Number(max_bonus) : null,
      ]
    );

    return NextResponse.json({ success: true, data: (rows as any[])[0] });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || "Internal server error" }, { status: 500 });
  }
}

// DELETE /api/outlet-keeper-bonus-rules
// Body: { id }
export async function DELETE(req: NextRequest) {
  try {
    const auth = await readAuthFromRequestPerUserAsync(req);
    if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const { id } = body;

    if (!id) return NextResponse.json({ error: "id diperlukan" }, { status: 400 });

    const rows = await query(
      `UPDATE outlet_keeper_bonus_rules
       SET archived = TRUE, updated_at = NOW()
       WHERE id = $1 AND archived = FALSE
       RETURNING id`,
      [id]
    );

    if (!rows || (rows as any[]).length === 0) {
      return NextResponse.json({ error: "Data tidak ditemukan" }, { status: 404 });
    }

    return NextResponse.json({ success: true });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || "Internal server error" }, { status: 500 });
  }
}
