import { randomUUID } from "node:crypto";
import type { PoolClient } from "pg";
import { assertStockBuckets, type StockBuckets } from "./domain";
import { BusinessError } from "./errors";

export type StockDelta = {
  available: number;
  reserved: number;
  borrowed: number;
  damaged: number;
};

export type StockItem = StockBuckets & { id: string; archivedAt: Date | null };
export type StockEvent =
  | "INITIAL_STOCK"
  | "APPROVAL"
  | "CANCELLATION"
  | "HANDOVER"
  | "RETURN"
  | "LOSS_WRITE_OFF"
  | "STOCK_RECEIPT"
  | "STOCK_CORRECTION"
  | "DAMAGE"
  | "REPAIR"
  | "RESERVATION_EDIT"
  | "WRITE_OFF";

type MovementLink = {
  loanRequestId?: string;
  returnId?: string;
  lossId?: string;
  operationId?: string;
};

export async function lockStockItem(client: PoolClient, itemId: string): Promise<StockItem> {
  const result = await client.query<{
    id: string;
    available_quantity: number;
    reserved_quantity: number;
    borrowed_quantity: number;
    damaged_quantity: number;
    archived_at: Date | null;
  }>(
    `SELECT id, available_quantity, reserved_quantity, borrowed_quantity, damaged_quantity, archived_at
     FROM inventory_items WHERE id = $1 FOR UPDATE`,
    [itemId],
  );
  const row = result.rows[0];
  if (!row) throw new BusinessError("Barang tidak ditemukan.");
  return {
    id: row.id,
    available: row.available_quantity,
    reserved: row.reserved_quantity,
    borrowed: row.borrowed_quantity,
    damaged: row.damaged_quantity,
    archivedAt: row.archived_at,
  };
}

export async function applyStockChange(
  client: PoolClient,
  item: StockItem,
  delta: StockDelta,
  eventType: StockEvent,
  actorId: string,
  reason: string | null,
  link: MovementLink = {},
): Promise<StockBuckets> {
  const next: StockBuckets = {
    available: item.available + delta.available,
    reserved: item.reserved + delta.reserved,
    borrowed: item.borrowed + delta.borrowed,
    damaged: item.damaged + delta.damaged,
  };
  assertStockBuckets(next);

  await client.query(
    `UPDATE inventory_items
     SET available_quantity = $1,
         reserved_quantity = $2,
         borrowed_quantity = $3,
         damaged_quantity = $4,
         updated_at = now()
     WHERE id = $5`,
    [next.available, next.reserved, next.borrowed, next.damaged, item.id],
  );

  const operationId = link.operationId ?? randomUUID();
  const movementId = randomUUID();
  await client.query(
    `INSERT INTO stock_movements (
       id, operation_id, item_id, loan_request_id, event_type,
       available_delta, reserved_delta, borrowed_delta, damaged_delta,
       reason, actor_id, return_id, loss_id
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)`,
    [
      movementId,
      operationId,
      item.id,
      link.loanRequestId ?? null,
      eventType,
      delta.available,
      delta.reserved,
      delta.borrowed,
      delta.damaged,
      reason,
      actorId,
      link.returnId ?? null,
      link.lossId ?? null,
    ],
  );
  return next;
}

export function delta(
  available = 0,
  reserved = 0,
  borrowed = 0,
  damaged = 0,
): StockDelta {
  return { available, reserved, borrowed, damaged };
}
