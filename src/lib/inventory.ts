import { randomUUID } from "node:crypto";
import { normalizeCategory, totalStock } from "./domain";
import { BusinessError } from "./errors";
import { writeAudit } from "./audit";
import { query, transaction } from "./db";
import { applyStockChange, delta, lockStockItem } from "./stock";

export type InventoryRow = {
  id: string;
  name: string;
  description: string;
  category: string | null;
  available: number;
  reserved: number;
  borrowed: number;
  damaged: number;
  archivedAt: Date | null;
};

type InventoryDbRow = {
  id: string;
  name: string;
  description: string;
  category: string | null;
  available_quantity: number;
  reserved_quantity: number;
  borrowed_quantity: number;
  damaged_quantity: number;
  archived_at: Date | null;
};

function mapInventory(row: InventoryDbRow): InventoryRow & { total: number } {
  const stock = {
    available: row.available_quantity,
    reserved: row.reserved_quantity,
    borrowed: row.borrowed_quantity,
    damaged: row.damaged_quantity,
  };
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    category: row.category,
    ...stock,
    archivedAt: row.archived_at,
    total: totalStock(stock),
  };
}

const inventorySelect = `
  SELECT i.id, i.name, i.description, c.name AS category,
         i.available_quantity, i.reserved_quantity, i.borrowed_quantity,
         i.damaged_quantity, i.archived_at
  FROM inventory_items i
  LEFT JOIN categories c ON c.id = i.category_id
`;

export async function listInventory(includeArchived = false): Promise<Array<InventoryRow & { total: number }>> {
  const result = await query<InventoryDbRow>(
    `${inventorySelect}
     ${includeArchived ? "" : "WHERE i.archived_at IS NULL"}
     ORDER BY i.name`,
  );
  return result.rows.map(mapInventory);
}

export async function listRequestableInventory(): Promise<Array<{ id: string; name: string; available: number }>> {
  const result = await query<{ id: string; name: string; available_quantity: number }>(
    `SELECT id, name, available_quantity
     FROM inventory_items
     WHERE archived_at IS NULL AND available_quantity > 0
     ORDER BY name`,
  );
  return result.rows.map((row) => ({
    id: row.id,
    name: row.name,
    available: row.available_quantity,
  }));
}

export type StockReconciliationRow = {
  id: string;
  name: string;
  available: number;
  reserved: number;
  borrowed: number;
  damaged: number;
  ledgerAvailable: number;
  ledgerReserved: number;
  ledgerBorrowed: number;
  ledgerDamaged: number;
};

export async function getStockReconciliation(): Promise<StockReconciliationRow[]> {
  const result = await query<StockReconciliationRow>(
    `WITH ledger AS (
       SELECT item_id,
              COALESCE(sum(available_delta), 0)::int AS available,
              COALESCE(sum(reserved_delta), 0)::int AS reserved,
              COALESCE(sum(borrowed_delta), 0)::int AS borrowed,
              COALESCE(sum(damaged_delta), 0)::int AS damaged
       FROM stock_movements
       GROUP BY item_id
     )
     SELECT i.id, i.name,
            i.available_quantity AS available,
            i.reserved_quantity AS reserved,
            i.borrowed_quantity AS borrowed,
            i.damaged_quantity AS damaged,
            COALESCE(l.available, 0) AS "ledgerAvailable",
            COALESCE(l.reserved, 0) AS "ledgerReserved",
            COALESCE(l.borrowed, 0) AS "ledgerBorrowed",
            COALESCE(l.damaged, 0) AS "ledgerDamaged"
     FROM inventory_items i
     LEFT JOIN ledger l ON l.item_id = i.id
     WHERE i.available_quantity <> COALESCE(l.available, 0)
        OR i.reserved_quantity <> COALESCE(l.reserved, 0)
        OR i.borrowed_quantity <> COALESCE(l.borrowed, 0)
        OR i.damaged_quantity <> COALESCE(l.damaged, 0)
     ORDER BY i.name`,
  );
  return result.rows;
}

async function ensureCategory(
  client: import("pg").PoolClient,
  category: string,
): Promise<string | null> {
  const normalized = normalizeCategory(category);
  if (!normalized) return null;
  const result = await client.query<{ id: string }>(
    `INSERT INTO categories (id, name, normalized_name)
     VALUES ($1, $2, $3)
     ON CONFLICT (normalized_name) DO UPDATE SET normalized_name = EXCLUDED.normalized_name
     RETURNING id`,
    [randomUUID(), normalized.name, normalized.normalizedName],
  );
  return result.rows[0].id;
}

export async function createInventoryItem(
  actorId: string,
  input: { name: string; description?: string; category?: string; initialQuantity: number },
): Promise<string> {
  const id = randomUUID();
  await transaction(async (client) => {
    const categoryId = input.category ? await ensureCategory(client, input.category) : null;
    await client.query(
      `INSERT INTO inventory_items (
         id, name, description, category_id, available_quantity
       ) VALUES ($1, $2, $3, $4, 0)`,
      [id, input.name.trim(), input.description?.trim() ?? "", categoryId],
    );

    if (input.initialQuantity > 0) {
      const item = await lockStockItem(client, id);
      await applyStockChange(
        client,
        item,
        delta(input.initialQuantity),
        "INITIAL_STOCK",
        actorId,
        "Stok awal",
      );
    }

    await writeAudit(client, {
      actorId,
      action: "inventory.created",
      entityType: "inventory_item",
      entityId: id,
      after: {
        name: input.name.trim(),
        description: input.description?.trim() ?? "",
        categoryId,
        available: input.initialQuantity,
      },
    });
  });
  return id;
}

export type StockAdjustmentInput = {
  itemId: string;
  action:
    | "RECEIVE"
    | "COUNT_ADD"
    | "COUNT_REMOVE"
    | "MARK_DAMAGED"
    | "REPAIR"
    | "WRITE_OFF_AVAILABLE"
    | "WRITE_OFF_DAMAGED";
  quantity: number;
  reason: string;
};

export async function adjustInventory(actorId: string, input: StockAdjustmentInput): Promise<void> {
  await transaction(async (client) => {
    const item = await lockStockItem(client, input.itemId);
    if (
      item.archivedAt &&
      !["COUNT_REMOVE", "MARK_DAMAGED", "REPAIR", "WRITE_OFF_AVAILABLE", "WRITE_OFF_DAMAGED"].includes(
        input.action,
      )
    ) {
      throw new BusinessError("Barang arsip hanya dapat dikurangi, diperbaiki, atau dihapus dari saldo stok.");
    }
    const before = {
      available: item.available,
      reserved: item.reserved,
      borrowed: item.borrowed,
      damaged: item.damaged,
    };
    let changes;
    let eventType:
      | "STOCK_RECEIPT"
      | "STOCK_CORRECTION"
      | "DAMAGE"
      | "REPAIR"
      | "WRITE_OFF";

    switch (input.action) {
      case "RECEIVE":
        changes = delta(input.quantity);
        eventType = "STOCK_RECEIPT";
        break;
      case "COUNT_ADD":
        changes = delta(input.quantity);
        eventType = "STOCK_CORRECTION";
        break;
      case "COUNT_REMOVE":
      case "WRITE_OFF_AVAILABLE":
        changes = delta(-input.quantity);
        eventType = input.action === "COUNT_REMOVE" ? "STOCK_CORRECTION" : "WRITE_OFF";
        break;
      case "MARK_DAMAGED":
        changes = delta(-input.quantity, 0, 0, input.quantity);
        eventType = "DAMAGE";
        break;
      case "REPAIR":
        changes = delta(input.quantity, 0, 0, -input.quantity);
        eventType = "REPAIR";
        break;
      case "WRITE_OFF_DAMAGED":
        changes = delta(0, 0, 0, -input.quantity);
        eventType = "WRITE_OFF";
        break;
    }

    const after = await applyStockChange(
      client,
      item,
      changes,
      eventType,
      actorId,
      input.reason,
    );
    await writeAudit(client, {
      actorId,
      action: `inventory.${input.action.toLowerCase()}`,
      entityType: "inventory_item",
      entityId: item.id,
      before,
      after,
    });
  });
}

export async function archiveInventoryItem(actorId: string, itemId: string): Promise<void> {
  await transaction(async (client) => {
    const item = await client.query<{ id: string; archived_at: Date | null }>(
      "SELECT id, archived_at FROM inventory_items WHERE id = $1 FOR UPDATE",
      [itemId],
    );
    const row = item.rows[0];
    if (!row) throw new BusinessError("Barang tidak ditemukan.");
    if (row.archived_at) throw new BusinessError("Barang sudah diarsipkan.");
    const archivedAt = new Date();
    await client.query("UPDATE inventory_items SET archived_at = $1, updated_at = now() WHERE id = $2", [
      archivedAt,
      itemId,
    ]);
    await writeAudit(client, {
      actorId,
      action: "inventory.archived",
      entityType: "inventory_item",
      entityId: itemId,
      before: { archivedAt: null },
      after: { archivedAt: archivedAt.toISOString() },
    });
  });
}
