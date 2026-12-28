import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { anonymizeClosedRequests } from "./anonymization";
import {
  adjustInventory,
  archiveInventoryItem,
  createInventoryItem,
  getStockReconciliation,
  listInventory,
} from "./inventory";
import {
  approveRequest,
  cancelReservation,
  createPublicRequest,
  editReservation,
  getMonthlyHandoverTrend,
  handOverRequest,
  recordReturn,
  writeOffLoan,
} from "./loans";
import { query, transaction } from "./db";

const databaseUrl = process.env.TEST_DATABASE_URL;
const integration = databaseUrl ? describe : describe.skip;
let originalDatabaseUrl: string | undefined;
let adminId = "";
let itemId = "";
const loanIds: string[] = [];

integration("PostgreSQL loan and stock transactions", () => {
  beforeAll(async () => {
    originalDatabaseUrl = process.env.DATABASE_URL;
    process.env.DATABASE_URL = databaseUrl;
    adminId = randomUUID();
    await query("INSERT INTO users (id, email, password_hash) VALUES ($1, $2, $3)", [
      adminId,
      `${adminId}@test.invalid`,
      "integration-test-hash",
    ]);
  });

  afterAll(async () => {
    if (itemId) {
      await transaction(async (client) => {
        await client.query("DELETE FROM stock_movements WHERE item_id = $1", [itemId]);
        if (loanIds.length) {
          await client.query("DELETE FROM loan_returns WHERE loan_request_id = ANY($1::uuid[])", [loanIds]);
          await client.query("DELETE FROM loan_losses WHERE loan_request_id = ANY($1::uuid[])", [loanIds]);
          await client.query("DELETE FROM loan_requests WHERE id = ANY($1::uuid[])", [loanIds]);
        }
        await client.query(
          "DELETE FROM audit_logs WHERE actor_id = $1 OR entity_id = $2 OR entity_id = ANY($3::text[])",
          [adminId, itemId, loanIds],
        );
        await client.query("DELETE FROM inventory_items WHERE id = $1", [itemId]);
        await client.query("DELETE FROM users WHERE id = $1", [adminId]);
      });
    } else if (adminId) {
      await query("DELETE FROM users WHERE id = $1", [adminId]);
    }
    if (originalDatabaseUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = originalDatabaseUrl;
  });

  it("serializes approvals, releases reservations once, and resolves returns and losses idempotently", async () => {
    itemId = await createInventoryItem(adminId, {
      name: `Integration item ${randomUUID()}`,
      initialQuantity: 5,
    });
    const operationIds = [randomUUID(), randomUUID()];
    const references = await Promise.all(
      operationIds.map((operationId, index) =>
        createPublicRequest({
          operationId,
          requesterName: "Integration requester",
          requesterContact: "test@example.invalid",
          itemId,
          quantity: 3,
          startDate: index === 0 ? "2030-01-01" : "2030-02-01",
          endDate: index === 0 ? "2030-01-02" : "2030-02-02",
        }),
      ),
    );
    await expect(
      createPublicRequest({
        operationId: operationIds[0],
        requesterName: "Integration requester",
        requesterContact: "test@example.invalid",
        itemId,
        quantity: 3,
        startDate: "2030-01-01",
        endDate: "2030-01-02",
      }),
    ).resolves.toBe(references[0]);
    await expect(
      createPublicRequest({
        operationId: operationIds[0],
        requesterName: "Different requester",
        requesterContact: "test@example.invalid",
        itemId,
        quantity: 3,
        startDate: "2030-01-01",
        endDate: "2030-01-02",
      }),
    ).rejects.toThrow("data berbeda");
    const requests = await query<{ id: string; operation_id: string }>(
      "SELECT id, operation_id FROM loan_requests WHERE operation_id = ANY($1::uuid[])",
      [operationIds],
    );
    loanIds.push(...requests.rows.map((row) => row.id));
    expect(references).toHaveLength(2);

    const approvals = await Promise.allSettled(
      loanIds.map((id) => approveRequest(adminId, id)),
    );
    const approvedIds = approvals.flatMap((result, index) =>
      result.status === "fulfilled" ? [loanIds[index]] : [],
    );
    expect(approvedIds).toHaveLength(1);
    expect(approvals.filter((result) => result.status === "rejected")).toHaveLength(1);

    const reservedId = approvedIds[0];
    const editInput = {
      loanId: reservedId,
      quantity: 2,
      startDate: "2030-01-01",
      endDate: "2030-01-02",
      reason: "Concurrent reservation edit integration test.",
    };
    await Promise.all([
      editReservation(adminId, editInput),
      editReservation(adminId, editInput),
    ]);
    expect((await listInventory()).find((item) => item.id === itemId)).toMatchObject({
      available: 3,
      reserved: 2,
    });

    const cancellations = await Promise.allSettled([
      cancelReservation(adminId, reservedId, "Pemohon mengubah rencana."),
      cancelReservation(adminId, reservedId, "Pembatalan berulang."),
    ]);
    expect(cancellations.filter((result) => result.status === "fulfilled")).toHaveLength(1);
    expect(cancellations.filter((result) => result.status === "rejected")).toHaveLength(1);
    const afterCancellation = (await listInventory()).find((item) => item.id === itemId);
    expect(afterCancellation).toMatchObject({ available: 5, reserved: 0, borrowed: 0, damaged: 0 });

    const remainingId = loanIds.find((id) => id !== reservedId)!;
    await approveRequest(adminId, remainingId);
    const handoversBefore = (await getMonthlyHandoverTrend()).reduce((sum, month) => sum + month.handovers, 0);
    await handOverRequest(adminId, remainingId);
    const handoversAfter = (await getMonthlyHandoverTrend()).reduce((sum, month) => sum + month.handovers, 0);
    expect(handoversAfter).toBe(handoversBefore + 1);
    const returnOperationId = randomUUID();
    const returnInput = {
      loanId: remainingId,
      operationId: returnOperationId,
      goodQuantity: 1,
      damagedQuantity: 1,
    };
    await Promise.all([
      recordReturn(adminId, returnInput),
      recordReturn(adminId, returnInput),
    ]);
    await expect(
      recordReturn(adminId, {
        loanId: remainingId,
        operationId: randomUUID(),
        goodQuantity: 2,
        damagedQuantity: 0,
      }),
    ).rejects.toThrow("Jumlah pengembalian harus lebih dari nol dan tidak boleh melebihi sisa pinjaman.");
    await expect(recordReturn(adminId, { ...returnInput, damagedQuantity: 0 })).rejects.toThrow(
      "Identitas operasi pengembalian",
    );

    const lossOperationId = randomUUID();
    const lossInput = {
      loanId: remainingId,
      operationId: lossOperationId,
      quantity: 1,
      reason: "Barang dipastikan hilang setelah pemeriksaan.",
    };
    await Promise.all([
      writeOffLoan(adminId, lossInput),
      writeOffLoan(adminId, lossInput),
    ]);
    await expect(writeOffLoan(adminId, { ...lossInput, quantity: 2 })).rejects.toThrow(
      "Identitas operasi kehilangan",
    );

    const finalItem = (await listInventory()).find((item) => item.id === itemId);
    expect(finalItem).toMatchObject({ available: 3, reserved: 0, borrowed: 0, damaged: 1, total: 4 });
    expect((await getStockReconciliation()).filter((row) => row.id === itemId)).toHaveLength(0);
    await expect(
      transaction((client) =>
        client.query(
          "UPDATE inventory_items SET available_quantity = available_quantity + 1 WHERE id = $1",
          [itemId],
        ),
      ),
    ).rejects.toThrow("do not reconcile");

    await query(
      "UPDATE loan_requests SET closed_at = now() - interval '13 months' WHERE id = $1",
      [remainingId],
    );
    await anonymizeClosedRequests();
    const anonymized = await query<{
      requester_name: string | null;
      requester_contact: string | null;
      purpose: string | null;
      anonymized_at: Date | null;
    }>(
      "SELECT requester_name, requester_contact, purpose, anonymized_at FROM loan_requests WHERE id = $1",
      [remainingId],
    );
    expect(anonymized.rows[0]).toMatchObject({
      requester_name: null,
      requester_contact: null,
      purpose: null,
    });
    expect(anonymized.rows[0].anonymized_at).toBeTruthy();
    const history = await query<{ returns: number; losses: number; movements: number }>(
      `SELECT
         (SELECT count(*)::int FROM loan_returns WHERE loan_request_id = $1) AS returns,
         (SELECT count(*)::int FROM loan_losses WHERE loan_request_id = $1) AS losses,
         (SELECT count(*)::int FROM stock_movements WHERE loan_request_id = $1) AS movements`,
      [remainingId],
    );
    expect(history.rows[0]).toMatchObject({ returns: 1, losses: 1, movements: 4 });
    await expect(
      transaction((client) =>
        client.query(
          `INSERT INTO loan_returns (
             id, operation_id, loan_request_id, good_quantity, damaged_quantity, actor_id
           ) VALUES ($1, $2, $3, 1, 0, $4)`,
          [randomUUID(), randomUUID(), remainingId, adminId],
        ),
      ),
    ).rejects.toThrow("Loan resolution totals do not match");
    const audit = await query<{ count: number }>(
      "SELECT count(*)::int AS count FROM audit_logs WHERE actor_id = $1 AND entity_id = ANY($2::text[])",
      [adminId, [itemId, ...loanIds]],
    );
    expect(audit.rows[0].count).toBeGreaterThan(0);

    await Promise.all([
      adjustInventory(adminId, {
        itemId,
        action: "COUNT_ADD",
        quantity: 1,
        reason: "Concurrent stock addition integration test A.",
      }),
      adjustInventory(adminId, {
        itemId,
        action: "COUNT_ADD",
        quantity: 1,
        reason: "Concurrent stock addition integration test B.",
      }),
    ]);
    const adjustedItem = (await listInventory()).find((item) => item.id === itemId);
    expect(adjustedItem).toMatchObject({ available: 5, reserved: 0, borrowed: 0, damaged: 1, total: 6 });
    expect((await getStockReconciliation()).filter((row) => row.id === itemId)).toHaveLength(0);

    await archiveInventoryItem(adminId, itemId);
    const archived = (await listInventory(true)).find((item) => item.id === itemId);
    expect(archived?.archivedAt).toBeTruthy();
    expect(archived).toMatchObject({ available: 5, reserved: 0, borrowed: 0, damaged: 1, total: 6 });
    await expect(
      createPublicRequest({
        operationId: randomUUID(),
        requesterName: "Integration requester",
        requesterContact: "test@example.invalid",
        itemId,
        quantity: 1,
        startDate: "2030-01-01",
        endDate: "2030-01-02",
      }),
    ).rejects.toThrow("diarsipkan");
  });
});
