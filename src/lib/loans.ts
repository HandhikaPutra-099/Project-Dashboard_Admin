import { randomBytes, randomUUID } from "node:crypto";
import { outstandingLoan, assertReturnQuantity } from "./domain";
import { writeAudit } from "./audit";
import { query, transaction } from "./db";
import { applyStockChange, delta, lockStockItem } from "./stock";
import { BusinessError } from "./errors";

export type RequestInput = {
  operationId: string;
  requesterName: string;
  requesterContact: string;
  itemId: string;
  quantity: number;
  startDate: string;
  endDate: string;
  purpose?: string;
};

export type RequestRow = {
  id: string;
  reference_number: string;
  requester_name: string | null;
  requester_contact: string | null;
  purpose: string | null;
  quantity: number;
  start_date: string;
  end_date: string;
  status: string;
  rejection_reason: string | null;
  cancellation_reason: string | null;
  created_at: Date;
  item_name: string;
  archived_at: Date | null;
};

export type LoanRow = {
  id: string;
  reference_number: string;
  requester_name: string | null;
  requester_contact: string | null;
  quantity: number;
  returned_good_quantity: number;
  returned_damaged_quantity: number;
  lost_quantity: number;
  start_date: string;
  end_date: string;
  status: string;
  handed_over_at: Date | null;
  item_name: string;
  is_overdue: boolean;
};

type LockedLoan = {
  id: string;
  item_id: string;
  quantity: number;
  status: string;
  returned_good_quantity: number;
  returned_damaged_quantity: number;
  lost_quantity: number;
  requester_name: string | null;
  requester_contact: string | null;
  start_date: string;
  end_date: string;
};

async function lockLoan(client: import("pg").PoolClient, loanId: string): Promise<LockedLoan> {
  const result = await client.query<LockedLoan>(
    `SELECT id, item_id, quantity, status, returned_good_quantity,
            returned_damaged_quantity, lost_quantity, requester_name,
            requester_contact, start_date::text, end_date::text
     FROM loan_requests WHERE id = $1 FOR UPDATE`,
    [loanId],
  );
  const loan = result.rows[0];
  if (!loan) throw new BusinessError("Pengajuan tidak ditemukan.");
  return loan;
}

function outstanding(loan: LockedLoan): number {
  return outstandingLoan(
    loan.quantity,
    loan.returned_good_quantity,
    loan.returned_damaged_quantity,
    loan.lost_quantity,
  );
}

async function findPublicSubmission(
  client: import("pg").PoolClient,
  operationId: string,
  input: RequestInput,
): Promise<string | null> {
  const result = await client.query<{
    reference_number: string;
    requester_name: string | null;
    requester_contact: string | null;
    item_id: string;
    quantity: number;
    start_date: string;
    end_date: string;
    purpose: string | null;
  }>(
    `SELECT reference_number, requester_name, requester_contact, item_id,
            quantity, start_date::text, end_date::text, purpose
     FROM loan_requests WHERE operation_id = $1`,
    [operationId],
  );
  const existing = result.rows[0];
  if (!existing) return null;
  if (
    existing.requester_name !== input.requesterName.trim() ||
    existing.requester_contact !== input.requesterContact.trim() ||
    existing.item_id !== input.itemId ||
    existing.quantity !== input.quantity ||
    existing.start_date !== input.startDate ||
    existing.end_date !== input.endDate ||
    existing.purpose !== (input.purpose?.trim() || null)
  ) {
    throw new BusinessError("Identitas operasi pengajuan sudah digunakan dengan data berbeda.");
  }
  return existing.reference_number;
}

export async function createPublicRequest(input: RequestInput): Promise<string> {
  return transaction(async (client) => {
    const previous = await findPublicSubmission(client, input.operationId, input);
    if (previous) return previous;

    const item = await lockStockItem(client, input.itemId);
    if (item.archivedAt) throw new BusinessError("Barang yang diarsipkan tidak dapat diajukan.");
    if (item.available < input.quantity) {
      throw new BusinessError("Jumlah tersedia sudah berubah. Periksa stok dan kirim ulang pengajuan.");
    }

    const id = randomUUID();
    const referenceNumber = randomBytes(8).toString("hex").toUpperCase();
    const result = await client.query<{ reference_number: string }>(
      `INSERT INTO loan_requests (
         id, operation_id, reference_number, requester_name, requester_contact,
         purpose, item_id, quantity, start_date, end_date
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::date, $10::date)
       ON CONFLICT (operation_id) DO NOTHING
       RETURNING reference_number`,
      [
        id,
        input.operationId,
        referenceNumber,
        input.requesterName.trim(),
        input.requesterContact.trim(),
        input.purpose?.trim() || null,
        input.itemId,
        input.quantity,
        input.startDate,
        input.endDate,
      ],
    );

    if (!result.rows[0]) {
      const duplicate = await findPublicSubmission(client, input.operationId, input);
      if (!duplicate) throw new BusinessError("Pengajuan tidak dapat disimpan.");
      return duplicate;
    }

    await writeAudit(client, {
      actorId: null,
      action: "request.submitted",
      entityType: "loan_request",
      entityId: id,
      after: { itemId: input.itemId, quantity: input.quantity, status: "PENDING" },
    });
    return referenceNumber;
  });
}

export async function listRequests(): Promise<RequestRow[]> {
  const result = await query<RequestRow>(
    `SELECT r.id, r.reference_number, r.requester_name, r.requester_contact,
            r.purpose, r.quantity, r.start_date::text, r.end_date::text,
            r.status, r.rejection_reason, r.cancellation_reason, r.created_at,
            i.name AS item_name, i.archived_at
     FROM loan_requests r
     JOIN inventory_items i ON i.id = r.item_id
     ORDER BY CASE r.status WHEN 'PENDING' THEN 0 WHEN 'RESERVED' THEN 1 ELSE 2 END,
              r.created_at DESC
     LIMIT 250`,
  );
  return result.rows;
}

export async function listLoans(): Promise<LoanRow[]> {
  const result = await query<LoanRow>(
    `SELECT r.id, r.reference_number, r.requester_name, r.requester_contact,
            r.quantity, r.returned_good_quantity, r.returned_damaged_quantity,
            r.lost_quantity, r.start_date::text, r.end_date::text, r.status,
            r.handed_over_at, i.name AS item_name,
            (r.end_date < (now() AT TIME ZONE 'Asia/Jakarta')::date) AS is_overdue
     FROM loan_requests r
     JOIN inventory_items i ON i.id = r.item_id
     WHERE r.status IN ('BORROWED', 'PARTIALLY_RETURNED')
     ORDER BY r.end_date, r.created_at`,
  );
  return result.rows;
}

export async function approveRequest(actorId: string, loanId: string): Promise<void> {
  await transaction(async (client) => {
    const loan = await lockLoan(client, loanId);
    if (loan.status !== "PENDING") throw new BusinessError("Hanya pengajuan menunggu yang dapat disetujui.");
    const item = await lockStockItem(client, loan.item_id);
    if (item.archivedAt) throw new BusinessError("Barang yang diarsipkan tidak dapat dipesan.");
    if (item.available < loan.quantity) throw new BusinessError("Stok tersedia tidak mencukupi.");

    const before = { status: loan.status, available: item.available, reserved: item.reserved };
    await applyStockChange(
      client,
      item,
      delta(-loan.quantity, loan.quantity),
      "APPROVAL",
      actorId,
      null,
      { loanRequestId: loan.id },
    );
    await client.query(
      `UPDATE loan_requests
       SET status = 'RESERVED', approved_at = now(), approved_by_id = $1, updated_at = now()
       WHERE id = $2`,
      [actorId, loan.id],
    );
    await writeAudit(client, {
      actorId,
      action: "request.approved",
      entityType: "loan_request",
      entityId: loan.id,
      before,
      after: { status: "RESERVED", quantity: loan.quantity },
    });
  });
}

export async function rejectRequest(actorId: string, loanId: string, reason: string): Promise<void> {
  await transaction(async (client) => {
    const loan = await lockLoan(client, loanId);
    if (loan.status !== "PENDING") throw new BusinessError("Hanya pengajuan menunggu yang dapat ditolak.");
    await client.query(
      `UPDATE loan_requests
       SET status = 'REJECTED', rejection_reason = $1, rejected_at = now(),
           rejected_by_id = $2, closed_at = now(), updated_at = now()
       WHERE id = $3`,
      [reason, actorId, loan.id],
    );
    await writeAudit(client, {
      actorId,
      action: "request.rejected",
      entityType: "loan_request",
      entityId: loan.id,
      before: { status: loan.status },
      after: { status: "REJECTED", reason },
    });
  });
}

export async function editReservation(
  actorId: string,
  input: { loanId: string; quantity: number; startDate: string; endDate: string; reason: string },
): Promise<void> {
  await transaction(async (client) => {
    const loan = await lockLoan(client, input.loanId);
    if (loan.status !== "RESERVED") throw new BusinessError("Hanya reservasi yang dapat diubah.");
    const item = await lockStockItem(client, loan.item_id);

    const change = input.quantity - loan.quantity;
    if (change > 0 && item.available < change) throw new BusinessError("Stok tersedia tidak mencukupi untuk perubahan ini.");

    if (change !== 0) {
      await applyStockChange(
        client,
        item,
        delta(-change, change),
        "RESERVATION_EDIT",
        actorId,
        input.reason,
        { loanRequestId: loan.id },
      );
    }

    await client.query(
      `UPDATE loan_requests
       SET quantity = $1, start_date = $2::date, end_date = $3::date, updated_at = now()
       WHERE id = $4`,
      [input.quantity, input.startDate, input.endDate, loan.id],
    );
    await writeAudit(client, {
      actorId,
      action: "reservation.edited",
      entityType: "loan_request",
      entityId: loan.id,
      before: { quantity: loan.quantity, startDate: loan.start_date, endDate: loan.end_date },
      after: {
        quantity: input.quantity,
        startDate: input.startDate,
        endDate: input.endDate,
        reason: input.reason,
      },
    });
  });
}

export async function cancelReservation(actorId: string, loanId: string, reason: string): Promise<void> {
  await transaction(async (client) => {
    const loan = await lockLoan(client, loanId);
    if (loan.status !== "RESERVED") throw new BusinessError("Hanya reservasi yang belum diserahkan dapat dibatalkan.");
    const item = await lockStockItem(client, loan.item_id);
    if (item.reserved < loan.quantity) throw new BusinessError("Saldo stok reservasi tidak konsisten.");

    await applyStockChange(
      client,
      item,
      delta(loan.quantity, -loan.quantity),
      "CANCELLATION",
      actorId,
      reason,
      { loanRequestId: loan.id },
    );
    await client.query(
      `UPDATE loan_requests
       SET status = 'CANCELLED', cancellation_reason = $1, cancelled_at = now(),
           cancelled_by_id = $2, closed_at = now(), updated_at = now()
       WHERE id = $3`,
      [reason, actorId, loan.id],
    );
    await writeAudit(client, {
      actorId,
      action: "reservation.cancelled",
      entityType: "loan_request",
      entityId: loan.id,
      before: { status: loan.status, reserved: item.reserved },
      after: { status: "CANCELLED", available: item.available + loan.quantity, reason },
    });
  });
}

export async function handOverRequest(actorId: string, loanId: string): Promise<void> {
  await transaction(async (client) => {
    const loan = await lockLoan(client, loanId);
    if (loan.status !== "RESERVED") throw new BusinessError("Hanya reservasi yang dapat diserahkan.");
    const item = await lockStockItem(client, loan.item_id);
    if (item.reserved < loan.quantity) throw new BusinessError("Saldo stok reservasi tidak konsisten.");

    await applyStockChange(
      client,
      item,
      delta(0, -loan.quantity, loan.quantity),
      "HANDOVER",
      actorId,
      null,
      { loanRequestId: loan.id },
    );
    await client.query(
      `UPDATE loan_requests
       SET status = 'BORROWED', handed_over_at = now(), handed_over_by_id = $1, updated_at = now()
       WHERE id = $2`,
      [actorId, loan.id],
    );
    await writeAudit(client, {
      actorId,
      action: "loan.handed_over",
      entityType: "loan_request",
      entityId: loan.id,
      before: { status: loan.status, reserved: item.reserved },
      after: { status: "BORROWED", borrowed: item.borrowed + loan.quantity },
    });
  });
}

export async function recordReturn(
  actorId: string,
  input: {
    loanId: string;
    operationId: string;
    goodQuantity: number;
    damagedQuantity: number;
    reason?: string;
  },
): Promise<void> {
  const returned = input.goodQuantity + input.damagedQuantity;
  await transaction(async (client) => {
    const loan = await lockLoan(client, input.loanId);
    const previous = await client.query<{
      loan_request_id: string;
      good_quantity: number;
      damaged_quantity: number;
      reason: string | null;
    }>(
      `SELECT loan_request_id, good_quantity, damaged_quantity, reason
       FROM loan_returns WHERE operation_id = $1`,
      [input.operationId],
    );
    if (previous.rows[0]) {
      if (
        previous.rows[0].loan_request_id === loan.id &&
        previous.rows[0].good_quantity === input.goodQuantity &&
        previous.rows[0].damaged_quantity === input.damagedQuantity &&
        previous.rows[0].reason === (input.reason?.trim() || null)
      ) return;
      throw new BusinessError("Identitas operasi pengembalian sudah digunakan.");
    }
    if (loan.status !== "BORROWED" && loan.status !== "PARTIALLY_RETURNED") {
      throw new BusinessError("Peminjaman ini tidak dapat menerima pengembalian.");
    }
    assertReturnQuantity(input.goodQuantity, input.damagedQuantity, outstanding(loan));
    const item = await lockStockItem(client, loan.item_id);
    if (item.borrowed < returned) throw new BusinessError("Saldo stok dipinjam tidak konsisten.");

    const returnId = randomUUID();
    await client.query(
      `INSERT INTO loan_returns (
         id, operation_id, loan_request_id, good_quantity, damaged_quantity, reason, actor_id
       ) VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [
        returnId,
        input.operationId,
        loan.id,
        input.goodQuantity,
        input.damagedQuantity,
        input.reason?.trim() || null,
        actorId,
      ],
    );
    await applyStockChange(
      client,
      item,
      delta(input.goodQuantity, 0, -returned, input.damagedQuantity),
      "RETURN",
      actorId,
      input.reason?.trim() || null,
      { loanRequestId: loan.id, returnId, operationId: input.operationId },
    );

    const goodTotal = loan.returned_good_quantity + input.goodQuantity;
    const damagedTotal = loan.returned_damaged_quantity + input.damagedQuantity;
    const remaining = outstandingLoan(
      loan.quantity,
      goodTotal,
      damagedTotal,
      loan.lost_quantity,
    );
    const status =
      remaining > 0
        ? "PARTIALLY_RETURNED"
        : loan.lost_quantity > 0
          ? "LOST"
          : "RETURNED";
    await client.query(
      `UPDATE loan_requests
       SET returned_good_quantity = $1, returned_damaged_quantity = $2,
           status = $3::loan_status, closed_at = CASE WHEN $4 = 0 THEN now() ELSE NULL END,
           updated_at = now()
       WHERE id = $5`,
      [goodTotal, damagedTotal, status, remaining, loan.id],
    );
    await writeAudit(client, {
      actorId,
      action: "loan.returned",
      entityType: "loan_request",
      entityId: loan.id,
      before: { outstanding: outstanding(loan), status: loan.status },
      after: {
        goodQuantity: input.goodQuantity,
        damagedQuantity: input.damagedQuantity,
        outstanding: remaining,
        status,
      },
    });
  });
}

export async function writeOffLoan(
  actorId: string,
  input: { loanId: string; operationId: string; quantity: number; reason: string },
): Promise<void> {
  await transaction(async (client) => {
    const loan = await lockLoan(client, input.loanId);
    const previous = await client.query<{ loan_request_id: string; quantity: number; reason: string }>(
      "SELECT loan_request_id, quantity, reason FROM loan_losses WHERE operation_id = $1",
      [input.operationId],
    );
    if (previous.rows[0]) {
      if (
        previous.rows[0].loan_request_id === loan.id &&
        previous.rows[0].quantity === input.quantity &&
        previous.rows[0].reason === input.reason
      ) return;
      throw new BusinessError("Identitas operasi kehilangan sudah digunakan.");
    }
    if (loan.status !== "BORROWED" && loan.status !== "PARTIALLY_RETURNED") {
      throw new BusinessError("Peminjaman ini tidak dapat diproses sebagai kehilangan.");
    }
    const remaining = outstanding(loan);
    if (!Number.isSafeInteger(input.quantity) || input.quantity < 1 || input.quantity > remaining) {
      throw new BusinessError("Jumlah penghapusan melebihi sisa pinjaman.");
    }
    const item = await lockStockItem(client, loan.item_id);
    if (item.borrowed < input.quantity) throw new BusinessError("Saldo stok dipinjam tidak konsisten.");

    const lossId = randomUUID();
    await client.query(
      `INSERT INTO loan_losses (id, operation_id, loan_request_id, quantity, reason, actor_id)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [lossId, input.operationId, loan.id, input.quantity, input.reason, actorId],
    );
    await applyStockChange(
      client,
      item,
      delta(0, 0, -input.quantity),
      "LOSS_WRITE_OFF",
      actorId,
      input.reason,
      { loanRequestId: loan.id, lossId, operationId: input.operationId },
    );

    const lostTotal = loan.lost_quantity + input.quantity;
    const newOutstanding = remaining - input.quantity;
    const returnedTotal = loan.returned_good_quantity + loan.returned_damaged_quantity;
    const status =
      newOutstanding === 0
        ? "LOST"
        : returnedTotal + lostTotal > 0
          ? "PARTIALLY_RETURNED"
          : "BORROWED";
    await client.query(
      `UPDATE loan_requests
       SET lost_quantity = $1, status = $2::loan_status,
           closed_at = CASE WHEN $3 = 0 THEN now() ELSE NULL END,
           updated_at = now()
       WHERE id = $4`,
      [lostTotal, status, newOutstanding, loan.id],
    );
    await writeAudit(client, {
      actorId,
      action: "loan.loss_written_off",
      entityType: "loan_request",
      entityId: loan.id,
      before: { outstanding: remaining, status: loan.status },
      after: { lostQuantity: input.quantity, outstanding: newOutstanding, status },
    });
  });
}

export async function getDashboardSummary(): Promise<{
  pending: number;
  reserved: number;
  borrowed: number;
  overdue: number;
  items: number;
}> {
  const result = await query<{
    pending: number;
    reserved: number;
    borrowed: number;
    overdue: number;
    items: number;
  }>(
    `SELECT
       (SELECT count(*)::int FROM loan_requests WHERE status = 'PENDING') AS pending,
       (SELECT count(*)::int FROM loan_requests WHERE status = 'RESERVED') AS reserved,
       (SELECT count(*)::int FROM loan_requests WHERE status IN ('BORROWED', 'PARTIALLY_RETURNED')) AS borrowed,
       (SELECT count(*)::int
        FROM loan_requests
        WHERE status IN ('BORROWED', 'PARTIALLY_RETURNED')
          AND end_date < (now() AT TIME ZONE 'Asia/Jakarta')::date) AS overdue,
       (SELECT count(*)::int FROM inventory_items WHERE archived_at IS NULL) AS items`,
  );
  return result.rows[0];
}

export async function getMonthlyHandoverTrend(): Promise<Array<{ month: string; handovers: number }>> {
  const result = await query<{ month: string; handovers: number }>(
    `WITH months AS (
       SELECT generate_series(
         date_trunc('month', now() AT TIME ZONE 'Asia/Jakarta') - interval '11 months',
         date_trunc('month', now() AT TIME ZONE 'Asia/Jakarta'),
         interval '1 month'
       ) AS month
     ),
     handover_counts AS (
       SELECT date_trunc('month', handed_over_at AT TIME ZONE 'Asia/Jakarta') AS month,
              count(*)::int AS handovers
       FROM loan_requests
       WHERE handed_over_at >= (
         (date_trunc('month', now() AT TIME ZONE 'Asia/Jakarta') - interval '11 months')
         AT TIME ZONE 'Asia/Jakarta'
       )
       GROUP BY 1
     )
     SELECT to_char(months.month, 'YYYY-MM') AS month,
            COALESCE(handover_counts.handovers, 0)::int AS handovers
     FROM months
     LEFT JOIN handover_counts USING (month)
     ORDER BY months.month`,
  );
  return result.rows;
}

export async function listAuditLogs(): Promise<Array<Record<string, unknown>>> {
  const result = await query(
    `SELECT a.id, a.action, a.entity_type, a.entity_id, a.before, a.after, a.created_at,
            u.email AS actor_email
     FROM audit_logs a
     LEFT JOIN users u ON u.id = a.actor_id
     ORDER BY a.created_at DESC
     LIMIT 200`,
  );
  return result.rows;
}
