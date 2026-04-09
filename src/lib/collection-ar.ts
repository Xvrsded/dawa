import type { PoolClient } from "pg";

export async function resolveArProfileByUserId(
  client: PoolClient,
  userId: string
): Promise<{ id: string; full_name: string } | null> {
  const result = await client.query(
    `SELECT id, full_name
     FROM collection_ar_profile
     WHERE user_id = $1
       AND archived = FALSE
       AND is_active = TRUE
     LIMIT 1`,
    [userId]
  );

  if (result.rowCount === 0) return null;
  return {
    id: String(result.rows[0].id),
    full_name: String(result.rows[0].full_name || ""),
  };
}

export async function ensureArHasApprovedOutlet(
  client: PoolClient,
  arProfileId: string,
  outletId: string
) {
  const assignment = await client.query(
    `SELECT id
     FROM collection_ar_outlet_assignment
     WHERE ar_profile_id = $1
       AND outlet_id = $2
       AND status = 'approved'
       AND archived = FALSE
     LIMIT 1`,
    [arProfileId, outletId]
  );

  return assignment.rowCount > 0;
}

export async function recalculateOutstandingFromDate(
  client: PoolClient,
  outletId: string,
  fromDate: string
) {
  const rowsRes = await client.query(
    `SELECT id, trx_date, cash_should_settle, setoran_harian
     FROM collection_ticket
     WHERE outlet_id = $1
       AND archived = FALSE
       AND trx_date >= $2
     ORDER BY trx_date ASC, created_at ASC`,
    [outletId, fromDate]
  );

  if (rowsRes.rowCount === 0) return;

  const prevRes = await client.query(
    `SELECT outstanding_akumulasi
     FROM collection_ticket
     WHERE outlet_id = $1
       AND archived = FALSE
       AND trx_date < $2
     ORDER BY trx_date DESC, created_at DESC
     LIMIT 1`,
    [outletId, fromDate]
  );

  let runningOutstanding = Number(prevRes.rows?.[0]?.outstanding_akumulasi || 0);

  for (const row of rowsRes.rows) {
    const dailyOutstanding =
      Number(row.cash_should_settle || 0) - Number(row.setoran_harian || 0);
    runningOutstanding += dailyOutstanding;

    await client.query(
      `UPDATE collection_ticket
       SET outstanding_harian = $1,
           outstanding_akumulasi = $2,
           updated_at = NOW()
       WHERE id = $3`,
      [dailyOutstanding, runningOutstanding, row.id]
    );
  }
}
