import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import type { PrismaClient } from "@docbook/database";
import type { CreateApiKeyInput } from "@docbook/validation";
import { AuthorizationError } from "../authz/permissions";
import { requireOwnedClinic } from "../clinics/service";
import { getDoctorByUserId } from "../doctors/service";

const KEY_PREFIX_LIVE = "dbk_live_";
const PREFIX_DISPLAY_LEN = 16;

export type ApiKeyOwner =
  | { kind: "clinic"; clinicId: string }
  | { kind: "doctor"; doctorProfileId: string };

export type ApiKeyPublic = {
  id: string;
  name: string;
  keyPrefix: string;
  scopes: string[];
  clinicId: string | null;
  doctorProfileId: string | null;
  lastUsedAt: Date | null;
  expiresAt: Date | null;
  revokedAt: Date | null;
  createdAt: Date;
  createdByUserId: string;
};

export type AuthenticatedApiKey = {
  apiKeyId: string;
  createdByUserId: string;
  scopes: string[];
  clinicId: string | null;
  doctorProfileId: string | null;
};

function hashSecret(secret: string): string {
  return createHash("sha256").update(secret).digest("hex");
}

export function hashApiKeySecret(secret: string): string {
  return hashSecret(secret);
}

export function mintApiKeySecret(): { secret: string; keyPrefix: string; keyHash: string } {
  const secret = `${KEY_PREFIX_LIVE}${randomBytes(32).toString("hex")}`;
  return {
    secret,
    keyPrefix: secret.slice(0, PREFIX_DISPLAY_LEN),
    keyHash: hashSecret(secret),
  };
}

/** Extract `dbk_live_…` from Authorization Bearer header value. */
export function parseBearerApiKey(authorizationHeader: string | null): string | null {
  if (!authorizationHeader) return null;
  const match = /^Bearer\s+(\S+)$/i.exec(authorizationHeader.trim());
  if (!match) return null;
  const token = match[1]!;
  if (!token.startsWith(KEY_PREFIX_LIVE)) return null;
  if (token.length < KEY_PREFIX_LIVE.length + 32) return null;
  return token;
}

export function apiKeyHasScope(scopes: string[], required: string): boolean {
  if (scopes.includes("*")) return true;
  return scopes.includes(required);
}

function toPublic(row: {
  id: string;
  name: string;
  keyPrefix: string;
  scopes: string[];
  clinicId: string | null;
  doctorProfileId: string | null;
  lastUsedAt: Date | null;
  expiresAt: Date | null;
  revokedAt: Date | null;
  createdAt: Date;
  createdByUserId: string;
}): ApiKeyPublic {
  return {
    id: row.id,
    name: row.name,
    keyPrefix: row.keyPrefix,
    scopes: row.scopes,
    clinicId: row.clinicId,
    doctorProfileId: row.doctorProfileId,
    lastUsedAt: row.lastUsedAt,
    expiresAt: row.expiresAt,
    revokedAt: row.revokedAt,
    createdAt: row.createdAt,
    createdByUserId: row.createdByUserId,
  };
}

async function createApiKeyForOwner(
  db: PrismaClient,
  owner: ApiKeyOwner,
  input: CreateApiKeyInput,
  actorId: string,
): Promise<{ apiKey: ApiKeyPublic; secret: string }> {
  const { secret, keyPrefix, keyHash } = mintApiKeySecret();
  const expiresAt =
    input.expiresInDays != null
      ? new Date(Date.now() + input.expiresInDays * 24 * 60 * 60 * 1000)
      : null;

  const created = await db.$transaction(async (tx) => {
    const row = await tx.apiKey.create({
      data: {
        name: input.name,
        keyPrefix,
        keyHash,
        scopes: input.scopes,
        clinicId: owner.kind === "clinic" ? owner.clinicId : null,
        doctorProfileId: owner.kind === "doctor" ? owner.doctorProfileId : null,
        createdByUserId: actorId,
        expiresAt,
      },
    });
    await tx.auditLog.create({
      data: {
        actorId,
        action: "api_key.created",
        entityType: "api_key",
        entityId: row.id,
        metadata: {
          name: row.name,
          keyPrefix: row.keyPrefix,
          scopes: row.scopes,
          clinicId: row.clinicId,
          doctorProfileId: row.doctorProfileId,
        },
      },
    });
    return row;
  });

  return { apiKey: toPublic(created), secret };
}

export async function createClinicApiKey(
  db: PrismaClient,
  userId: string,
  input: CreateApiKeyInput,
) {
  const clinic = await requireOwnedClinic(db, userId);
  return createApiKeyForOwner(db, { kind: "clinic", clinicId: clinic.id }, input, userId);
}

export async function createDoctorApiKey(
  db: PrismaClient,
  userId: string,
  input: CreateApiKeyInput,
) {
  const doctor = await getDoctorByUserId(db, userId);
  if (!doctor) {
    throw new AuthorizationError(
      "DOCTOR_NOT_FOUND",
      "Start doctor onboarding first.",
      404,
    );
  }
  return createApiKeyForOwner(
    db,
    { kind: "doctor", doctorProfileId: doctor.id },
    input,
    userId,
  );
}

export async function createAdminApiKey(
  db: PrismaClient,
  actorId: string,
  input: CreateApiKeyInput & {
    clinicId?: string;
    doctorProfileId?: string;
  },
) {
  if (input.clinicId && !input.doctorProfileId) {
    const clinic = await db.clinic.findUnique({ where: { id: input.clinicId } });
    if (!clinic) {
      throw new AuthorizationError("CLINIC_NOT_FOUND", "Clinic not found.", 404);
    }
    return createApiKeyForOwner(
      db,
      { kind: "clinic", clinicId: clinic.id },
      input,
      actorId,
    );
  }
  if (input.doctorProfileId && !input.clinicId) {
    const doctor = await db.doctorProfile.findUnique({
      where: { id: input.doctorProfileId },
    });
    if (!doctor) {
      throw new AuthorizationError("DOCTOR_NOT_FOUND", "Doctor not found.", 404);
    }
    return createApiKeyForOwner(
      db,
      { kind: "doctor", doctorProfileId: doctor.id },
      input,
      actorId,
    );
  }
  throw new AuthorizationError(
    "VALIDATION_ERROR",
    "Provide exactly one of clinicId or doctorProfileId.",
    400,
  );
}

export async function listClinicApiKeys(db: PrismaClient, userId: string) {
  const clinic = await requireOwnedClinic(db, userId);
  const rows = await db.apiKey.findMany({
    where: { clinicId: clinic.id },
    orderBy: { createdAt: "desc" },
  });
  return rows.map(toPublic);
}

export async function listDoctorApiKeys(db: PrismaClient, userId: string) {
  const doctor = await getDoctorByUserId(db, userId);
  if (!doctor) {
    throw new AuthorizationError(
      "DOCTOR_NOT_FOUND",
      "Start doctor onboarding first.",
      404,
    );
  }
  const rows = await db.apiKey.findMany({
    where: { doctorProfileId: doctor.id },
    orderBy: { createdAt: "desc" },
  });
  return rows.map(toPublic);
}

export async function listAdminApiKeys(
  db: PrismaClient,
  filters: { clinicId?: string; doctorProfileId?: string } = {},
) {
  const rows = await db.apiKey.findMany({
    where: {
      clinicId: filters.clinicId,
      doctorProfileId: filters.doctorProfileId,
    },
    orderBy: { createdAt: "desc" },
    take: 200,
  });
  return rows.map(toPublic);
}

async function revokeApiKeyRow(
  db: PrismaClient,
  apiKeyId: string,
  actorId: string,
  assertOwner: (row: {
    clinicId: string | null;
    doctorProfileId: string | null;
    revokedAt: Date | null;
  }) => Promise<void>,
) {
  const existing = await db.apiKey.findUnique({ where: { id: apiKeyId } });
  if (!existing) {
    throw new AuthorizationError("API_KEY_NOT_FOUND", "API key not found.", 404);
  }
  await assertOwner(existing);
  if (existing.revokedAt) {
    return toPublic(existing);
  }

  const updated = await db.$transaction(async (tx) => {
    const row = await tx.apiKey.update({
      where: { id: apiKeyId },
      data: { revokedAt: new Date() },
    });
    await tx.auditLog.create({
      data: {
        actorId,
        action: "api_key.revoked",
        entityType: "api_key",
        entityId: row.id,
        metadata: {
          keyPrefix: row.keyPrefix,
          clinicId: row.clinicId,
          doctorProfileId: row.doctorProfileId,
        },
      },
    });
    return row;
  });
  return toPublic(updated);
}

export async function revokeClinicApiKey(
  db: PrismaClient,
  userId: string,
  apiKeyId: string,
) {
  const clinic = await requireOwnedClinic(db, userId);
  return revokeApiKeyRow(db, apiKeyId, userId, async (row) => {
    if (row.clinicId !== clinic.id) {
      throw new AuthorizationError("API_KEY_NOT_FOUND", "API key not found.", 404);
    }
  });
}

export async function revokeDoctorApiKey(
  db: PrismaClient,
  userId: string,
  apiKeyId: string,
) {
  const doctor = await getDoctorByUserId(db, userId);
  if (!doctor) {
    throw new AuthorizationError(
      "DOCTOR_NOT_FOUND",
      "Start doctor onboarding first.",
      404,
    );
  }
  return revokeApiKeyRow(db, apiKeyId, userId, async (row) => {
    if (row.doctorProfileId !== doctor.id) {
      throw new AuthorizationError("API_KEY_NOT_FOUND", "API key not found.", 404);
    }
  });
}

export async function revokeAdminApiKey(
  db: PrismaClient,
  actorId: string,
  apiKeyId: string,
) {
  return revokeApiKeyRow(db, apiKeyId, actorId, async () => {
    /* SUPER_ADMIN may revoke any key */
  });
}

/**
 * Resolve a live partner API key. Returns null if secret is wrong / revoked / expired.
 * Updates lastUsedAt in the background on success.
 */
export async function authenticateApiKey(
  db: PrismaClient,
  secret: string,
): Promise<AuthenticatedApiKey | null> {
  if (!secret.startsWith(KEY_PREFIX_LIVE)) return null;
  const keyHash = hashSecret(secret);
  const row = await db.apiKey.findUnique({ where: { keyHash } });
  if (!row || row.revokedAt) return null;
  if (row.expiresAt && row.expiresAt.getTime() <= Date.now()) return null;

  // Defend against mismatched hash storage (should never happen with unique keyHash)
  const stored = Buffer.from(row.keyHash, "utf8");
  const computed = Buffer.from(keyHash, "utf8");
  if (
    stored.length !== computed.length ||
    !timingSafeEqual(stored, computed)
  ) {
    return null;
  }

  void db.apiKey
    .update({
      where: { id: row.id },
      data: { lastUsedAt: new Date() },
    })
    .catch(() => {
      /* non-fatal */
    });

  return {
    apiKeyId: row.id,
    createdByUserId: row.createdByUserId,
    scopes: row.scopes,
    clinicId: row.clinicId,
    doctorProfileId: row.doctorProfileId,
  };
}
