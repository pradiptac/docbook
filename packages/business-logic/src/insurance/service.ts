import type { PrismaClient } from "@docbook/database";
import {
  acceptedInsurersSchema,
  insuranceProviderCreateSchema,
  insuranceProviderPatchSchema,
  patientInsuranceCreateSchema,
  patientInsurancePatchSchema,
} from "@docbook/validation";
import { AuthorizationError } from "../authz/permissions";
import { encryptField, last4 } from "../security/field-crypto";
import {
  DEFAULT_INSURERS,
  findAcceptedPolicy,
  mergeAcceptedInsurerIds,
  normalizePolicyNumber,
  sanitizeInsurerIds,
  slugifyInsurer,
  validatePolicyInput,
  type InsurerKindName,
} from "./policy";

export type InsurerRow = {
  id: string;
  name: string;
  slug: string;
  kind: InsurerKindName;
  isActive: boolean;
  sortOrder: number;
};

const insurerSelect = {
  id: true,
  name: true,
  slug: true,
  kind: true,
  isActive: true,
  sortOrder: true,
} as const;

function toInsurer(row: { id: string; name: string; slug: string; kind: string; isActive: boolean; sortOrder: number }): InsurerRow {
  const kind = (["insurer", "tpa", "government"].includes(row.kind) ? row.kind : "insurer") as InsurerKindName;
  return { ...row, kind };
}

function badRequest(message: string, code = "VALIDATION_ERROR"): AuthorizationError {
  return new AuthorizationError(code, message, 400);
}

/** Seeds the default Indian list once, when the table is empty. Idempotent. */
export async function ensureDefaultInsurers(db: PrismaClient): Promise<number> {
  const count = await db.insuranceProvider.count();
  if (count > 0) return 0;
  const res = await db.insuranceProvider.createMany({
    data: DEFAULT_INSURERS.map((r, i) => ({
      name: r.name,
      slug: slugifyInsurer(r.name),
      kind: r.kind,
      sortOrder: (i + 1) * 10,
    })),
    skipDuplicates: true,
  });
  return res.count;
}

export async function listInsuranceProviders(
  db: PrismaClient,
  opts?: { activeOnly?: boolean; seed?: boolean },
): Promise<InsurerRow[]> {
  if (opts?.seed) await ensureDefaultInsurers(db);
  const rows = await db.insuranceProvider.findMany({
    where: opts?.activeOnly ? { isActive: true } : undefined,
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    select: insurerSelect,
  });
  return rows.map(toInsurer);
}

export async function getInsurersByIds(db: PrismaClient, ids: readonly string[]): Promise<InsurerRow[]> {
  if (!ids.length) return [];
  const rows = await db.insuranceProvider.findMany({
    where: { id: { in: [...ids] }, isActive: true },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    select: insurerSelect,
  });
  return rows.map(toInsurer);
}

function isUniqueError(error: unknown): boolean {
  return Boolean(error && typeof error === "object" && "code" in error && (error as { code: string }).code === "P2002");
}

export async function createInsuranceProvider(db: PrismaClient, raw: unknown, actorId: string): Promise<InsurerRow> {
  const parsed = insuranceProviderCreateSchema.safeParse(raw);
  if (!parsed.success) throw badRequest(parsed.error.issues[0]?.message ?? "Invalid insurer.");
  const input = parsed.data;
  try {
    const row = await db.insuranceProvider.create({
      data: {
        name: input.name,
        slug: slugifyInsurer(input.name),
        kind: input.kind,
        isActive: input.isActive ?? true,
        sortOrder: input.sortOrder ?? 0,
      },
      select: insurerSelect,
    });
    await db.auditLog.create({
      data: { actorId, action: "admin.insurer_created", entityType: "insurance_provider", entityId: row.id, metadata: { name: row.name } },
    });
    return toInsurer(row);
  } catch (error) {
    if (isUniqueError(error)) throw new AuthorizationError("CATALOG_EXISTS", "An insurer with that name already exists.", 409);
    throw error;
  }
}

export async function updateInsuranceProvider(
  db: PrismaClient,
  id: string,
  raw: unknown,
  actorId: string,
): Promise<InsurerRow> {
  const parsed = insuranceProviderPatchSchema.safeParse(raw);
  if (!parsed.success) throw badRequest(parsed.error.issues[0]?.message ?? "Invalid insurer.");
  const input = parsed.data;
  const existing = await db.insuranceProvider.findUnique({ where: { id }, select: { id: true } });
  if (!existing) throw new AuthorizationError("NOT_FOUND", "Insurer not found.", 404);
  try {
    const row = await db.insuranceProvider.update({
      where: { id },
      data: {
        ...(input.name ? { name: input.name, slug: slugifyInsurer(input.name) } : {}),
        ...(input.kind ? { kind: input.kind } : {}),
        ...(input.isActive != null ? { isActive: input.isActive } : {}),
        ...(input.sortOrder != null ? { sortOrder: input.sortOrder } : {}),
      },
      select: insurerSelect,
    });
    await db.auditLog.create({
      data: { actorId, action: "admin.insurer_updated", entityType: "insurance_provider", entityId: id, metadata: input },
    });
    return toInsurer(row);
  } catch (error) {
    if (isUniqueError(error)) throw new AuthorizationError("CATALOG_EXISTS", "An insurer with that name already exists.", 409);
    throw error;
  }
}

/** Deletes an unused insurer; one with saved patient policies is deactivated instead. */
export async function deleteInsuranceProvider(
  db: PrismaClient,
  id: string,
  actorId: string,
): Promise<{ deleted: boolean; deactivated: boolean }> {
  const row = await db.insuranceProvider.findUnique({
    where: { id },
    select: { id: true, name: true, _count: { select: { policies: true } } },
  });
  if (!row) throw new AuthorizationError("NOT_FOUND", "Insurer not found.", 404);
  if (row._count.policies > 0) {
    await db.insuranceProvider.update({ where: { id }, data: { isActive: false } });
    await db.auditLog.create({
      data: { actorId, action: "admin.insurer_deactivated", entityType: "insurance_provider", entityId: id, metadata: { name: row.name } },
    });
    return { deleted: false, deactivated: true };
  }
  await db.$transaction([
    db.insuranceProvider.delete({ where: { id } }),
    db.auditLog.create({
      data: { actorId, action: "admin.insurer_deleted", entityType: "insurance_provider", entityId: id, metadata: { name: row.name } },
    }),
  ]);
  return { deleted: true, deactivated: false };
}

// ── Doctor / clinic accepted lists ──────────────────────────────────────────

async function cleanInsurerIds(db: PrismaClient, raw: unknown): Promise<string[]> {
  const parsed = acceptedInsurersSchema.safeParse(raw);
  if (!parsed.success) throw badRequest("Choose insurers from the list.");
  const known = await db.insuranceProvider.findMany({
    where: { id: { in: parsed.data.insurerIds } },
    select: { id: true },
  });
  return sanitizeInsurerIds(parsed.data.insurerIds, known.map((k) => k.id));
}

export async function getDoctorAcceptedInsurerIds(db: PrismaClient, userId: string): Promise<string[]> {
  const doctor = await db.doctorProfile.findUnique({ where: { userId }, select: { acceptedInsurerIds: true } });
  if (!doctor) throw new AuthorizationError("NOT_FOUND", "Doctor profile not found.", 404);
  return doctor.acceptedInsurerIds;
}

/** Owner-only: the doctor is resolved from the signed-in user. */
export async function setDoctorAcceptedInsurers(db: PrismaClient, userId: string, raw: unknown): Promise<string[]> {
  const doctor = await db.doctorProfile.findUnique({ where: { userId }, select: { id: true } });
  if (!doctor) throw new AuthorizationError("NOT_FOUND", "Doctor profile not found.", 404);
  const ids = await cleanInsurerIds(db, raw);
  await db.doctorProfile.update({ where: { id: doctor.id }, data: { acceptedInsurerIds: ids } });
  return ids;
}

export async function getClinicAcceptedInsurerIds(db: PrismaClient, clinicId: string): Promise<string[]> {
  const clinic = await db.clinic.findUnique({ where: { id: clinicId }, select: { acceptedInsurerIds: true } });
  if (!clinic) throw new AuthorizationError("NOT_FOUND", "Clinic not found.", 404);
  return clinic.acceptedInsurerIds;
}

/** Caller must have checked that the user manages this clinic. */
export async function setClinicAcceptedInsurers(db: PrismaClient, clinicId: string, raw: unknown): Promise<string[]> {
  const ids = await cleanInsurerIds(db, raw);
  await db.clinic.update({ where: { id: clinicId }, data: { acceptedInsurerIds: ids } });
  return ids;
}

/** Ids accepted by the doctor directly or through an active clinic association. */
export async function getDoctorAcceptedInsurerIdsAll(db: PrismaClient, doctorProfileId: string): Promise<string[]> {
  const doctor = await db.doctorProfile.findUnique({
    where: { id: doctorProfileId },
    select: {
      acceptedInsurerIds: true,
      associations: { where: { status: "ACTIVE" }, select: { clinic: { select: { acceptedInsurerIds: true } } } },
    },
  });
  if (!doctor) return [];
  return mergeAcceptedInsurerIds(
    doctor.acceptedInsurerIds,
    doctor.associations.map((a) => a.clinic.acceptedInsurerIds),
  );
}

/** Active insurers for a public doctor profile (doctor and their clinics). */
export async function listDoctorAcceptedInsurers(db: PrismaClient, doctorProfileId: string): Promise<InsurerRow[]> {
  return getInsurersByIds(db, await getDoctorAcceptedInsurerIdsAll(db, doctorProfileId));
}

export async function listClinicAcceptedInsurers(db: PrismaClient, clinicId: string): Promise<InsurerRow[]> {
  const clinic = await db.clinic.findUnique({ where: { id: clinicId }, select: { acceptedInsurerIds: true } });
  return getInsurersByIds(db, clinic?.acceptedInsurerIds ?? []);
}

// ── Patient policies ────────────────────────────────────────────────────────

export type PatientInsuranceDto = {
  id: string;
  providerId: string;
  providerName: string;
  providerKind: InsurerKindName;
  familyMemberId: string | null;
  familyMemberName: string | null;
  policyLast4: string | null;
  holderName: string | null;
  validUntil: string | null;
};

async function familyMemberIdsFor(db: PrismaClient, userId: string): Promise<Map<string, string>> {
  const rows = await db.patientFamilyMember.findMany({
    where: { patientProfile: { userId } },
    select: { id: true, fullName: true },
  });
  return new Map(rows.map((r) => [r.id, r.fullName]));
}

/** Never returns the full policy number. */
export async function listMyInsurance(db: PrismaClient, userId: string): Promise<PatientInsuranceDto[]> {
  const [rows, family] = await Promise.all([
    db.patientInsurance.findMany({
      where: { userId },
      orderBy: [{ createdAt: "asc" }],
      select: {
        id: true,
        providerId: true,
        familyMemberId: true,
        policyLast4: true,
        holderName: true,
        validUntil: true,
        provider: { select: { name: true, kind: true } },
      },
    }),
    familyMemberIdsFor(db, userId),
  ]);
  return rows.map((r) => ({
    id: r.id,
    providerId: r.providerId,
    providerName: r.provider.name,
    providerKind: toInsurer({ id: "", name: "", slug: "", kind: r.provider.kind, isActive: true, sortOrder: 0 }).kind,
    familyMemberId: r.familyMemberId,
    familyMemberName: r.familyMemberId ? (family.get(r.familyMemberId) ?? null) : null,
    policyLast4: r.policyLast4,
    holderName: r.holderName,
    validUntil: r.validUntil ? r.validUntil.toISOString().slice(0, 10) : null,
  }));
}

async function assertProviderActive(db: PrismaClient, providerId: string) {
  const p = await db.insuranceProvider.findUnique({ where: { id: providerId }, select: { isActive: true } });
  if (!p || !p.isActive) throw badRequest("Choose an insurer from the list.");
}

async function assertOwnFamilyMember(db: PrismaClient, userId: string, familyMemberId: string) {
  const fm = await db.patientFamilyMember.findFirst({
    where: { id: familyMemberId, patientProfile: { userId } },
    select: { id: true },
  });
  if (!fm) throw badRequest("Choose a family member from your list.");
}

const MAX_POLICIES = 20;

export async function createMyInsurance(db: PrismaClient, userId: string, raw: unknown): Promise<PatientInsuranceDto> {
  const parsed = patientInsuranceCreateSchema.safeParse(raw);
  if (!parsed.success) throw badRequest(parsed.error.issues[0]?.message ?? "Check the policy details.");
  const input = parsed.data;
  const check = validatePolicyInput(input, { requireNumber: true });
  if (!check.ok) throw badRequest(check.message);
  await assertProviderActive(db, input.providerId);
  if (input.familyMemberId) await assertOwnFamilyMember(db, userId, input.familyMemberId);
  const count = await db.patientInsurance.count({ where: { userId } });
  if (count >= MAX_POLICIES) throw badRequest("You can save up to 20 policies.");
  const number = normalizePolicyNumber(input.policyNumber);
  const row = await db.patientInsurance.create({
    data: {
      userId,
      providerId: input.providerId,
      familyMemberId: input.familyMemberId ?? null,
      policyNumberEnc: encryptField(number),
      policyLast4: last4(number.replace(/[^A-Z0-9]/g, "")),
      holderName: input.holderName,
      validUntil: input.validUntil ? new Date(`${input.validUntil}T00:00:00Z`) : null,
    },
    select: { id: true },
  });
  const all = await listMyInsurance(db, userId);
  return all.find((p) => p.id === row.id)!;
}

export async function updateMyInsurance(
  db: PrismaClient,
  userId: string,
  id: string,
  raw: unknown,
): Promise<PatientInsuranceDto> {
  const existing = await db.patientInsurance.findFirst({ where: { id, userId }, select: { id: true } });
  if (!existing) throw new AuthorizationError("NOT_FOUND", "Policy not found.", 404);
  const parsed = patientInsurancePatchSchema.safeParse(raw);
  if (!parsed.success) throw badRequest(parsed.error.issues[0]?.message ?? "Check the policy details.");
  const input = parsed.data;
  const check = validatePolicyInput(input, { requireNumber: false });
  if (!check.ok) throw badRequest(check.message);
  if (input.providerId) await assertProviderActive(db, input.providerId);
  if (input.familyMemberId) await assertOwnFamilyMember(db, userId, input.familyMemberId);
  const number = input.policyNumber ? normalizePolicyNumber(input.policyNumber) : null;
  await db.patientInsurance.update({
    where: { id },
    data: {
      ...(input.providerId ? { providerId: input.providerId } : {}),
      ...(input.familyMemberId !== undefined ? { familyMemberId: input.familyMemberId ?? null } : {}),
      ...(number
        ? { policyNumberEnc: encryptField(number), policyLast4: last4(number.replace(/[^A-Z0-9]/g, "")) }
        : {}),
      ...(input.holderName ? { holderName: input.holderName } : {}),
      ...(input.validUntil !== undefined
        ? { validUntil: input.validUntil ? new Date(`${input.validUntil}T00:00:00Z`) : null }
        : {}),
    },
  });
  const all = await listMyInsurance(db, userId);
  return all.find((p) => p.id === id)!;
}

export async function deleteMyInsurance(db: PrismaClient, userId: string, id: string): Promise<void> {
  const res = await db.patientInsurance.deleteMany({ where: { id, userId } });
  if (res.count === 0) throw new AuthorizationError("NOT_FOUND", "Policy not found.", 404);
}

/**
 * The signed-in patient's first current policy (self first) whose insurer
 * this doctor accepts, directly or through a clinic. Null when none.
 */
export async function findPolicyAcceptedByDoctor(
  db: PrismaClient,
  userId: string,
  doctorProfileId: string,
  now = new Date(),
): Promise<{ insurerName: string } | null> {
  const policies = await db.patientInsurance.findMany({
    where: { userId },
    orderBy: [{ createdAt: "asc" }],
    select: { providerId: true, validUntil: true, familyMemberId: true, provider: { select: { name: true, isActive: true } } },
  });
  if (!policies.length) return null;
  const accepted = await getDoctorAcceptedInsurerIdsAll(db, doctorProfileId);
  const ordered = [...policies.filter((p) => !p.familyMemberId), ...policies.filter((p) => p.familyMemberId)].filter(
    (p) => p.provider.isActive,
  );
  const hit = findAcceptedPolicy(ordered, accepted, now);
  return hit ? { insurerName: hit.provider.name } : null;
}

/** Distinct active insurers on the patient's policies (for the search hint). */
export async function listMyInsurers(db: PrismaClient, userId: string): Promise<Array<{ id: string; name: string }>> {
  const rows = await db.patientInsurance.findMany({
    where: { userId, provider: { isActive: true } },
    select: { provider: { select: { id: true, name: true } } },
    orderBy: { createdAt: "asc" },
  });
  const seen = new Map<string, string>();
  for (const r of rows) if (!seen.has(r.provider.id)) seen.set(r.provider.id, r.provider.name);
  return [...seen].map(([id, name]) => ({ id, name }));
}
