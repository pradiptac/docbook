import type { PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { requireOwnedClinic } from "./service";
import { assertClinicPermission } from "./permissions";

export type MoveReason = "used" | "received" | "count" | "expired";

async function logMovement(
  db: PrismaClient,
  m: { itemId: string; clinicId: string; delta: number; reason: MoveReason; quantityAfter: number; actorUserId: string },
) {
  await db.inventoryMovement.create({ data: m });
}

export async function listInventoryItems(db: PrismaClient, actorUserId: string) {
  const clinic = await requireOwnedClinic(db, actorUserId).catch(async () => {
    const membership = await db.clinicMembership.findFirst({
      where: { userId: actorUserId },
      include: { clinic: true },
    });
    if (!membership) {
      throw new AuthorizationError("FORBIDDEN", "No clinic membership.", 403);
    }
    await assertClinicPermission(
      db,
      actorUserId,
      membership.clinicId,
      "inventory:manage",
    );
    return membership.clinic;
  });

  const items = await db.inventoryItem.findMany({
    where: { clinicId: clinic.id },
    orderBy: { name: "asc" },
  });
  return items.map((item) => ({
    id: item.id,
    sku: item.sku,
    name: item.name,
    unit: item.unit,
    quantityOnHand: item.quantityOnHand,
    reorderLevel: item.reorderLevel,
    lowStock: item.quantityOnHand <= item.reorderLevel,
    expiryDate: item.expiryDate?.toISOString().slice(0, 10) ?? null,
    expiringSoon: Boolean(item.expiryDate && item.expiryDate.getTime() - Date.now() < 30 * 86_400_000),
    expired: Boolean(item.expiryDate && item.expiryDate.getTime() < Date.now()),
  }));
}

export async function upsertInventoryItem(
  db: PrismaClient,
  actorUserId: string,
  input: {
    sku: string;
    name: string;
    unit?: string;
    quantityOnHand?: number;
    reorderLevel?: number;
    expiryDate?: string | null;
  },
) {
  const clinic = await requireOwnedClinic(db, actorUserId);
  const expiry =
    input.expiryDate === undefined ? undefined : input.expiryDate ? new Date(`${input.expiryDate}T00:00:00Z`) : null;
  const sku = input.sku.trim().toUpperCase();
  const before = await db.inventoryItem.findUnique({
    where: { clinicId_sku: { clinicId: clinic.id, sku } },
    select: { quantityOnHand: true },
  });
  const item = await db.inventoryItem.upsert({
    where: { clinicId_sku: { clinicId: clinic.id, sku } },
    create: {
      clinicId: clinic.id,
      sku,
      name: input.name.trim(),
      unit: input.unit?.trim() || "unit",
      quantityOnHand: input.quantityOnHand ?? 0,
      reorderLevel: input.reorderLevel ?? 0,
      expiryDate: expiry ?? null,
    },
    update: {
      name: input.name.trim(),
      ...(input.unit !== undefined ? { unit: input.unit.trim() || "unit" } : {}),
      ...(input.quantityOnHand !== undefined
        ? { quantityOnHand: input.quantityOnHand }
        : {}),
      ...(input.reorderLevel !== undefined
        ? { reorderLevel: input.reorderLevel }
        : {}),
      ...(expiry !== undefined ? { expiryDate: expiry, alertedAt: null } : {}),
    },
  });
  const change = item.quantityOnHand - (before?.quantityOnHand ?? 0);
  if (change !== 0) {
    await logMovement(db, {
      itemId: item.id,
      clinicId: clinic.id,
      delta: change,
      reason: before ? "count" : "received",
      quantityAfter: item.quantityOnHand,
      actorUserId,
    });
  }
  return {
    id: item.id,
    sku: item.sku,
    name: item.name,
    unit: item.unit,
    quantityOnHand: item.quantityOnHand,
    reorderLevel: item.reorderLevel,
  };
}

export async function adjustInventoryQuantity(
  db: PrismaClient,
  actorUserId: string,
  itemId: string,
  delta: number,
  reason?: MoveReason,
) {
  const clinic = await requireOwnedClinic(db, actorUserId);
  const existing = await db.inventoryItem.findFirst({
    where: { id: itemId, clinicId: clinic.id },
  });
  if (!existing) {
    throw new AuthorizationError("NOT_FOUND", "Inventory item not found.", 404);
  }
  const next = Math.max(0, existing.quantityOnHand + delta);
  const why: MoveReason = reason ?? (delta < 0 ? "used" : "received");
  const item = await db.inventoryItem.update({
    where: { id: itemId },
    data: {
      quantityOnHand: next,
      ...(next > existing.reorderLevel ? { alertedAt: null } : {}),
      ...(why === "received" ? { orderedAt: null, orderedQty: null } : {}),
    },
  });
  if (next !== existing.quantityOnHand) {
    await logMovement(db, {
      itemId,
      clinicId: clinic.id,
      delta: next - existing.quantityOnHand,
      reason: why,
      quantityAfter: next,
      actorUserId,
    });
  }
  return {
    id: item.id,
    sku: item.sku,
    quantityOnHand: item.quantityOnHand,
  };
}

const DAY = 86_400_000;

export type ReorderRow = {
  id: string;
  sku: string;
  name: string;
  unit: string;
  quantityOnHand: number;
  reorderLevel: number;
  /** Average used per day over the last 30 days (null with no usage yet). */
  usedPerDay: number | null;
  daysLeft: number | null;
  suggestQty: number;
  why: string;
  orderedAt: string | null;
  orderedQty: number | null;
};

/** Pure: what to reorder and how much, from stock, reorder level and recent use. */
export function reorderFor(
  item: { quantityOnHand: number; reorderLevel: number },
  used30: number,
  trackedDays: number,
): { usedPerDay: number | null; daysLeft: number | null; suggestQty: number; why: string } | null {
  const days = Math.max(7, Math.min(30, trackedDays));
  const rate = used30 > 0 ? used30 / days : 0;
  const daysLeft = rate > 0 ? Math.floor(item.quantityOnHand / rate) : null;
  const low = item.quantityOnHand <= item.reorderLevel;
  const soon = daysLeft != null && daysLeft <= 14;
  if (!low && !soon) return null;
  // Enough for 30 days of use on top of the reorder level.
  const target = Math.ceil(rate * 30) + item.reorderLevel;
  const suggestQty = Math.max(1, target - item.quantityOnHand, item.reorderLevel * 2 - item.quantityOnHand);
  const why =
    item.quantityOnHand === 0
      ? "Out of stock"
      : soon && daysLeft != null
        ? `Runs out in about ${daysLeft} day${daysLeft === 1 ? "" : "s"}`
        : "At or below reorder level";
  return { usedPerDay: rate ? Math.round(rate * 10) / 10 : null, daysLeft, suggestQty, why };
}

/** Items to reorder now, soonest to run out first. */
export async function reorderPlan(db: PrismaClient, actorUserId: string, now = new Date()): Promise<ReorderRow[]> {
  const clinic = await requireOwnedClinic(db, actorUserId);
  const since = new Date(now.getTime() - 30 * DAY);
  const [items, used, first] = await Promise.all([
    db.inventoryItem.findMany({ where: { clinicId: clinic.id }, orderBy: { name: "asc" } }),
    db.inventoryMovement.groupBy({
      by: ["itemId"],
      where: { clinicId: clinic.id, reason: "used", createdAt: { gte: since } },
      _sum: { delta: true },
    }),
    db.inventoryMovement.groupBy({ by: ["itemId"], where: { clinicId: clinic.id }, _min: { createdAt: true } }),
  ]);
  const usedBy = new Map(used.map((u) => [u.itemId, -(u._sum.delta ?? 0)]));
  const firstBy = new Map(first.map((f) => [f.itemId, f._min.createdAt]));
  const rows: ReorderRow[] = [];
  for (const i of items) {
    const start = firstBy.get(i.id) ?? i.createdAt;
    const plan = reorderFor(i, usedBy.get(i.id) ?? 0, Math.ceil((now.getTime() - start.getTime()) / DAY));
    if (!plan) continue;
    rows.push({
      id: i.id,
      sku: i.sku,
      name: i.name,
      unit: i.unit,
      quantityOnHand: i.quantityOnHand,
      reorderLevel: i.reorderLevel,
      ...plan,
      orderedAt: i.orderedAt?.toISOString() ?? null,
      orderedQty: i.orderedQty,
    });
  }
  return rows.sort((a, b) => (a.daysLeft ?? (a.quantityOnHand === 0 ? -1 : 9999)) - (b.daysLeft ?? (b.quantityOnHand === 0 ? -1 : 9999)));
}

/** Note that a reorder was placed (shown until stock is received). */
export async function markInventoryOrdered(db: PrismaClient, actorUserId: string, itemId: string, qty: number, now = new Date()) {
  const clinic = await requireOwnedClinic(db, actorUserId);
  if (!Number.isInteger(qty) || qty < 1 || qty > 1_000_000) {
    throw new AuthorizationError("VALIDATION_ERROR", "Enter how many you ordered.", 400);
  }
  const r = await db.inventoryItem.updateMany({ where: { id: itemId, clinicId: clinic.id }, data: { orderedAt: now, orderedQty: qty } });
  if (!r.count) throw new AuthorizationError("NOT_FOUND", "Inventory item not found.", 404);
  return { id: itemId, orderedAt: now.toISOString(), orderedQty: qty };
}
