import { NextRequest, NextResponse } from "next/server";
import { getPool } from "@/lib/database";
import { readAuthFromRequestPerUserAsync } from "@/lib/auth";
import { mkdir, writeFile } from "fs/promises";
import path from "path";

export const runtime = "nodejs";

 function normalizeRoleName(name: string | null | undefined): string {
   return String(name || "")
     .toLowerCase()
     .replace(/\s+/g, " ")
     .trim();
 }

 function canDecideTopup(roleName: string | null | undefined): boolean {
   const r = normalizeRoleName(roleName);
   return r === "super admin" || r === "superadmin" || r === "management";
 }

function sanitizeFilename(name: string): string {
  return name
    .replace(/[^a-zA-Z0-9._-]/g, "_")
    .replace(/_+/g, "_")
    .slice(0, 120);
}

export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const client = await getPool().connect();
  try {
    const { user, error } = await readAuthFromRequestPerUserAsync(req);
    if (error || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

     if (!canDecideTopup(user.role)) {
       return NextResponse.json({ error: "Forbidden" }, { status: 403 });
     }

    const { id: topupId } = await ctx.params;
    if (!topupId) {
      return NextResponse.json({ error: "Missing topup id" }, { status: 400 });
    }

    const form = await req.formData();
    const decisionRaw = String(form.get("decision") || "").toLowerCase();
    const decision = decisionRaw === "approved" || decisionRaw === "rejected" ? decisionRaw : null;
    if (!decision) {
      return NextResponse.json(
        { error: "decision must be approved or rejected" },
        { status: 400 }
      );
    }

    const file = form.get("proof");
    if (decision === "approved" && !(file instanceof File)) {
      return NextResponse.json(
        { error: "Bukti top up wajib diupload" },
        { status: 400 }
      );
    }

    // Find (or create) management_admin id for logged-in user
    let managementAdminId: string | null = null;
    const mgmtRes = await client.query(
      `SELECT id FROM management_admin WHERE user_id = $1 ORDER BY created_at DESC NULLS LAST LIMIT 1`,
      [user.id]
    );
    if ((mgmtRes.rowCount ?? 0) > 0) {
      managementAdminId = String(mgmtRes.rows[0].id);
    } else {
      const fullName = String(user.full_name || "").trim() || null;
      const waNumber = String(user.phone || "").trim() || null;
      const ins = await client.query(
        `INSERT INTO management_admin (user_id, full_name, wa_number, created_at, updated_at)
         VALUES ($1, $2, $3, NOW(), NOW())
         RETURNING id`,
        [user.id, fullName, waNumber]
      );
      if ((ins.rowCount ?? 0) > 0) {
        managementAdminId = String(ins.rows[0].id);
      }
    }

    if (!managementAdminId) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    let approvalProof: string | null = null;
    if (decision === "approved") {
      const proofFile = file as File;
      // Save file to public/images/topup_proof
      const uploadDir = path.join(process.cwd(), "public", "uploads", "topup_proof");
      await mkdir(uploadDir, { recursive: true });

      const originalName = sanitizeFilename(proofFile.name || "proof");
      const ext = path.extname(originalName) || ".png";
      const base = path.basename(originalName, ext);
      const filename = `${sanitizeFilename(topupId)}-${Date.now()}-${base}${ext}`;
      const destPath = path.join(uploadDir, filename);

      const arrayBuffer = await proofFile.arrayBuffer();
      await writeFile(destPath, Buffer.from(arrayBuffer));

      approvalProof = `/uploads/topup_proof/${filename}`;
    }

    // Ensure we never create duplicate credit mutations for the same topup
    // (best-effort: in some environments we might not have permission)
    try {
      await client.query(
        `CREATE UNIQUE INDEX IF NOT EXISTS maintenance_operational_balance_mutations_unique_credit_per_topup
         ON maintenance_operational_balance_mutations (topup_id)
         WHERE mutation_type = 'credit'`
      );
    } catch {}

    await client.query("BEGIN");

    // Lock topup row
    const topupRes = await client.query(
      `SELECT id, requested_by, amount, description, status
       FROM maintenance_operational_topups
       WHERE id = $1
       FOR UPDATE`,
      [topupId]
    );
    if (topupRes.rowCount === 0) {
      await client.query("ROLLBACK");
      return NextResponse.json({ error: "Top up not found" }, { status: 404 });
    }

    const topup = topupRes.rows[0];
    if (String(topup.status) !== "requested") {
      await client.query("ROLLBACK");
      return NextResponse.json(
        { error: "Top up sudah diproses" },
        { status: 409 }
      );
    }

    // Update topups
    await client.query(
      `UPDATE maintenance_operational_topups
       SET status = $1::varchar,
           approved_by = $2,
           approval_proof = CASE WHEN $1::varchar = 'approved' THEN $3 ELSE NULL END,
           approved_at = CASE WHEN $1::varchar = 'approved' THEN NOW() ELSE NULL END,
           updated_at = NOW()
       WHERE id = $4`,
      [decision, managementAdminId, approvalProof, topupId]
    );

    if (decision === "approved") {
      const technicianId = topup.requested_by ? String(topup.requested_by) : null;
      const amount = Number(topup.amount || 0);

      if (!technicianId) {
        await client.query("ROLLBACK");
        return NextResponse.json(
          { error: "Top up tidak memiliki technician" },
          { status: 400 }
        );
      }

      // Insert mutation (idempotent): rely on unique index to prevent duplicates
      await client.query(
        `INSERT INTO maintenance_operational_balance_mutations
          (id, technician_id, topup_id, amount, mutation_type, description, created_at)
         VALUES (uuid_generate_v4(), $1, $2, $3, 'credit', $4, NOW())
         ON CONFLICT DO NOTHING`,
        [
          technicianId,
          topupId,
          amount,
          String(topup.description || "Top up balance")
        ]
      );

      // Upsert balance
      const balRes = await client.query(
        `SELECT id, balance
         FROM maintenance_operational_balances
         WHERE technician_id = $1
         ORDER BY updated_at DESC NULLS LAST
         LIMIT 1
         FOR UPDATE`,
        [technicianId]
      );

      if (balRes.rowCount === 0) {
        await client.query(
          `INSERT INTO maintenance_operational_balances
            (id, technician_id, balance, updated_at)
           VALUES (uuid_generate_v4(), $1, $2, NOW())`,
          [technicianId, amount]
        );
      } else {
        const balId = String(balRes.rows[0].id);
        await client.query(
          `UPDATE maintenance_operational_balances
           SET balance = balance + $1,
               updated_at = NOW()
           WHERE id = $2`,
          [amount, balId]
        );
      }
    }

    await client.query("COMMIT");

    return NextResponse.json({ success: true, approval_proof: approvalProof });
  } catch (err: any) {
    try {
      await client.query("ROLLBACK");
    } catch {}

    return NextResponse.json(
      { error: err?.message || "Failed to process top up" },
      { status: 500 }
    );
  } finally {
    client.release();
  }
}
