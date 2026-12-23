import { randomUUID } from "node:crypto";
import { transaction } from "./db";

export async function anonymizeClosedRequests(limit = 500): Promise<number> {
  return transaction(async (client) => {
    const targets = await client.query<{ id: string }>(
      `SELECT id
       FROM loan_requests
       WHERE closed_at <= now() - interval '12 months'
         AND anonymized_at IS NULL
       ORDER BY closed_at
       FOR UPDATE SKIP LOCKED
       LIMIT $1`,
      [limit],
    );
    if (targets.rowCount === 0) return 0;

    const ids = targets.rows.map((row) => row.id);
    await client.query(
      `UPDATE loan_requests
       SET requester_name = NULL, requester_contact = NULL, purpose = NULL,
           anonymized_at = now(), updated_at = now()
       WHERE id = ANY($1::uuid[])`,
      [ids],
    );
    for (const id of ids) {
      await client.query(
        `INSERT INTO audit_logs (id, actor_id, action, entity_type, entity_id, after)
         VALUES ($1, NULL, 'request.anonymized', 'loan_request', $2,
                 jsonb_build_object('requesterData', 'removed'))`,
        [randomUUID(), id],
      );
    }
    return ids.length;
  });
}
