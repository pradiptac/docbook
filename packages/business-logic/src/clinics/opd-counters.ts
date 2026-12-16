import type { PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { requireOwnedClinic } from "./service";

export async function listOpdCounters(db: PrismaClient, actorUserId: string) {
  const clinic = await requireOwnedClinic(db, actorUserId);
  const rows = await db.opdCounter.findMany({
    where: { clinicId: clinic.id },
    orderBy: [{ active: "desc" }, { code: "asc" }],
  });
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    code: row.code,
    branchId: row.branchId,
    active: row.active,
  }));
}

export async function createOpdCounter(
  db: PrismaClient,
  actorUserId: string,
  input: { name: string; code: string; branchId?: string },
) {
  const clinic = await requireOwnedClinic(db, actorUserId);
  const code = input.code.trim().toUpperCase();
  try {
    const row = await db.opdCounter.create({
      data: {
        clinicId: clinic.id,
        name: input.name.trim(),
        code,
        branchId: input.branchId,
      },
    });
    return {
      id: row.id,
      name: row.name,
      code: row.code,
      branchId: row.branchId,
      active: row.active,
    };
  } catch {
    throw new AuthorizationError(
      "COUNTER_EXISTS",
      "An OPD counter with this code already exists.",
      409,
    );
  }
}

export async function setOpdCounterActive(
  db: PrismaClient,
  actorUserId: string,
  counterId: string,
  active: boolean,
) {
  const clinic = await requireOwnedClinic(db, actorUserId);
  const existing = await db.opdCounter.findFirst({
    where: { id: counterId, clinicId: clinic.id },
  });
  if (!existing) {
    throw new AuthorizationError("NOT_FOUND", "OPD counter not found.", 404);
  }
  const row = await db.opdCounter.update({
    where: { id: counterId },
    data: { active },
  });
  return {
    id: row.id,
    name: row.name,
    code: row.code,
    active: row.active,
  };
}
