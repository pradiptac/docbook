import type { PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { requireOwnedClinic } from "./service";
import { assertClinicPermission } from "./permissions";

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
) {
  const clinic = await requireOwnedClinic(db, actorUserId);
  const existing = await db.inventoryItem.findFirst({
    where: { id: itemId, clinicId: clinic.id },
  });
  if (!existing) {
    throw new AuthorizationError("NOT_FOUND", "Inventory item not found.", 404);
  }
  const next = Math.max(0, existing.quantityOnHand + delta);
  const item = await db.inventoryItem.update({
    where: { id: itemId },
    data: { quantityOnHand: next, ...(next > existing.reorderLevel ? { alertedAt: null } : {}) },
  });
  return {
    id: item.id,
    sku: item.sku,
    quantityOnHand: item.quantityOnHand,
  };
}
