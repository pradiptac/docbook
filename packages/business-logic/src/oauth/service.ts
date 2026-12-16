import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import type { PrismaClient } from "@docbook/database";
import type { CreateOauthClientInput } from "@docbook/validation";
import { AuthorizationError } from "../authz/permissions";
import { requireOwnedClinic } from "../clinics/service";
import { getDoctorByUserId } from "../doctors/service";

const CLIENT_ID_PREFIX = "dbk_cid_";
const CLIENT_SECRET_PREFIX = "dbk_csec_";
const ACCESS_TOKEN_PREFIX = "dbk_at_";
const PREFIX_DISPLAY_LEN = 16;
const DEFAULT_TOKEN_TTL_SEC = 3600;

export type OauthOwner =
  | { kind: "clinic"; clinicId: string }
  | { kind: "doctor"; doctorProfileId: string };

export type OauthClientPublic = {
  id: string;
  name: string;
  clientId: string;
  clientSecretPrefix: string;
  scopes: string[];
  clinicId: string | null;
  doctorProfileId: string | null;
  expiresAt: Date | null;
  revokedAt: Date | null;
  createdAt: Date;
  createdByUserId: string;
};

export type AuthenticatedOauthToken = {
  tokenId: string;
  clientRecordId: string;
  createdByUserId: string;
  scopes: string[];
  clinicId: string | null;
  doctorProfileId: string | null;
};

function hashSecret(secret: string): string {
  return createHash("sha256").update(secret).digest("hex");
}

function safeEqualHex(a: string, b: string): boolean {
  const left = Buffer.from(a, "utf8");
  const right = Buffer.from(b, "utf8");
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

export function mintOauthClientCredentials(): {
  clientId: string;
  clientSecret: string;
  clientSecretPrefix: string;
  clientSecretHash: string;
} {
  const clientId = `${CLIENT_ID_PREFIX}${randomBytes(16).toString("hex")}`;
  const clientSecret = `${CLIENT_SECRET_PREFIX}${randomBytes(32).toString("hex")}`;
  return {
    clientId,
    clientSecret,
    clientSecretPrefix: clientSecret.slice(0, PREFIX_DISPLAY_LEN),
    clientSecretHash: hashSecret(clientSecret),
  };
}

export function mintOauthAccessToken(): {
  accessToken: string;
  tokenHash: string;
} {
  const accessToken = `${ACCESS_TOKEN_PREFIX}${randomBytes(32).toString("hex")}`;
  return { accessToken, tokenHash: hashSecret(accessToken) };
}

/** Bearer `dbk_at_…` access token (not API key). */
export function parseBearerOauthAccessToken(
  authorizationHeader: string | null,
): string | null {
  if (!authorizationHeader) return null;
  const match = /^Bearer\s+(\S+)$/i.exec(authorizationHeader.trim());
  if (!match) return null;
  const token = match[1]!;
  if (!token.startsWith(ACCESS_TOKEN_PREFIX)) return null;
  if (token.length < ACCESS_TOKEN_PREFIX.length + 32) return null;
  return token;
}

function toPublic(row: {
  id: string;
  name: string;
  clientId: string;
  clientSecretPrefix: string;
  scopes: string[];
  clinicId: string | null;
  doctorProfileId: string | null;
  expiresAt: Date | null;
  revokedAt: Date | null;
  createdAt: Date;
  createdByUserId: string;
}): OauthClientPublic {
  return {
    id: row.id,
    name: row.name,
    clientId: row.clientId,
    clientSecretPrefix: row.clientSecretPrefix,
    scopes: row.scopes,
    clinicId: row.clinicId,
    doctorProfileId: row.doctorProfileId,
    expiresAt: row.expiresAt,
    revokedAt: row.revokedAt,
    createdAt: row.createdAt,
    createdByUserId: row.createdByUserId,
  };
}

async function createClientForOwner(
  db: PrismaClient,
  owner: OauthOwner,
  input: CreateOauthClientInput,
  actorId: string,
): Promise<{ client: OauthClientPublic; clientSecret: string }> {
  const creds = mintOauthClientCredentials();
  const expiresAt =
    input.expiresInDays != null
      ? new Date(Date.now() + input.expiresInDays * 24 * 60 * 60 * 1000)
      : null;

  const created = await db.$transaction(async (tx) => {
    const row = await tx.oauthClient.create({
      data: {
        name: input.name,
        clientId: creds.clientId,
        clientSecretHash: creds.clientSecretHash,
        clientSecretPrefix: creds.clientSecretPrefix,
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
        action: "oauth_client.created",
        entityType: "oauth_client",
        entityId: row.id,
        metadata: {
          name: row.name,
          clientId: row.clientId,
          scopes: row.scopes,
          clinicId: row.clinicId,
          doctorProfileId: row.doctorProfileId,
        },
      },
    });
    return row;
  });

  return { client: toPublic(created), clientSecret: creds.clientSecret };
}

export async function createClinicOauthClient(
  db: PrismaClient,
  userId: string,
  input: CreateOauthClientInput,
) {
  const clinic = await requireOwnedClinic(db, userId);
  return createClientForOwner(
    db,
    { kind: "clinic", clinicId: clinic.id },
    input,
    userId,
  );
}

export async function createDoctorOauthClient(
  db: PrismaClient,
  userId: string,
  input: CreateOauthClientInput,
) {
  const doctor = await getDoctorByUserId(db, userId);
  if (!doctor) {
    throw new AuthorizationError(
      "DOCTOR_NOT_FOUND",
      "Start doctor onboarding first.",
      404,
    );
  }
  return createClientForOwner(
    db,
    { kind: "doctor", doctorProfileId: doctor.id },
    input,
    userId,
  );
}

export async function listClinicOauthClients(db: PrismaClient, userId: string) {
  const clinic = await requireOwnedClinic(db, userId);
  const rows = await db.oauthClient.findMany({
    where: { clinicId: clinic.id },
    orderBy: { createdAt: "desc" },
  });
  return rows.map(toPublic);
}

export async function listDoctorOauthClients(db: PrismaClient, userId: string) {
  const doctor = await getDoctorByUserId(db, userId);
  if (!doctor) {
    throw new AuthorizationError(
      "DOCTOR_NOT_FOUND",
      "Start doctor onboarding first.",
      404,
    );
  }
  const rows = await db.oauthClient.findMany({
    where: { doctorProfileId: doctor.id },
    orderBy: { createdAt: "desc" },
  });
  return rows.map(toPublic);
}

async function revokeClientRow(
  db: PrismaClient,
  clientRecordId: string,
  actorId: string,
  assertOwner: (row: {
    clinicId: string | null;
    doctorProfileId: string | null;
    revokedAt: Date | null;
  }) => Promise<void>,
) {
  const existing = await db.oauthClient.findUnique({
    where: { id: clientRecordId },
  });
  if (!existing) {
    throw new AuthorizationError(
      "OAUTH_CLIENT_NOT_FOUND",
      "OAuth client not found.",
      404,
    );
  }
  await assertOwner(existing);
  if (existing.revokedAt) return toPublic(existing);

  const updated = await db.$transaction(async (tx) => {
    const row = await tx.oauthClient.update({
      where: { id: clientRecordId },
      data: { revokedAt: new Date() },
    });
    await tx.oauthAccessToken.updateMany({
      where: { clientId: clientRecordId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    await tx.auditLog.create({
      data: {
        actorId,
        action: "oauth_client.revoked",
        entityType: "oauth_client",
        entityId: row.id,
        metadata: { clientId: row.clientId },
      },
    });
    return row;
  });
  return toPublic(updated);
}

export async function revokeClinicOauthClient(
  db: PrismaClient,
  userId: string,
  clientRecordId: string,
) {
  const clinic = await requireOwnedClinic(db, userId);
  return revokeClientRow(db, clientRecordId, userId, async (row) => {
    if (row.clinicId !== clinic.id) {
      throw new AuthorizationError(
        "OAUTH_CLIENT_NOT_FOUND",
        "OAuth client not found.",
        404,
      );
    }
  });
}

export async function revokeDoctorOauthClient(
  db: PrismaClient,
  userId: string,
  clientRecordId: string,
) {
  const doctor = await getDoctorByUserId(db, userId);
  if (!doctor) {
    throw new AuthorizationError(
      "DOCTOR_NOT_FOUND",
      "Start doctor onboarding first.",
      404,
    );
  }
  return revokeClientRow(db, clientRecordId, userId, async (row) => {
    if (row.doctorProfileId !== doctor.id) {
      throw new AuthorizationError(
        "OAUTH_CLIENT_NOT_FOUND",
        "OAuth client not found.",
        404,
      );
    }
  });
}

export async function issueClientCredentialsToken(
  db: PrismaClient,
  clientId: string,
  clientSecret: string,
  requestedScope?: string,
): Promise<{
  access_token: string;
  token_type: "Bearer";
  expires_in: number;
  scope: string;
}> {
  const client = await db.oauthClient.findUnique({ where: { clientId } });
  if (!client || client.revokedAt) {
    throw new AuthorizationError(
      "INVALID_CLIENT",
      "Invalid client credentials.",
      401,
    );
  }
  if (client.expiresAt && client.expiresAt.getTime() <= Date.now()) {
    throw new AuthorizationError(
      "INVALID_CLIENT",
      "OAuth client has expired.",
      401,
    );
  }
  if (!safeEqualHex(client.clientSecretHash, hashSecret(clientSecret))) {
    throw new AuthorizationError(
      "INVALID_CLIENT",
      "Invalid client credentials.",
      401,
    );
  }

  let scopes = client.scopes;
  if (requestedScope?.trim()) {
    const wanted = requestedScope.split(/\s+/).filter(Boolean);
    if (!client.scopes.includes("*")) {
      for (const s of wanted) {
        if (!client.scopes.includes(s)) {
          throw new AuthorizationError(
            "INVALID_SCOPE",
            `Scope not allowed: ${s}`,
            400,
          );
        }
      }
      scopes = wanted;
    } else {
      scopes = wanted.length ? wanted : ["*"];
    }
  }

  const ttlSec = Number(process.env.OAUTH_ACCESS_TOKEN_TTL_SEC ?? DEFAULT_TOKEN_TTL_SEC);
  const expiresIn =
    Number.isFinite(ttlSec) && ttlSec > 0 ? Math.floor(ttlSec) : DEFAULT_TOKEN_TTL_SEC;
  const { accessToken, tokenHash } = mintOauthAccessToken();
  const expiresAt = new Date(Date.now() + expiresIn * 1000);

  await db.oauthAccessToken.create({
    data: {
      tokenHash,
      clientId: client.id,
      scopes,
      expiresAt,
    },
  });

  return {
    access_token: accessToken,
    token_type: "Bearer",
    expires_in: expiresIn,
    scope: scopes.join(" "),
  };
}

export async function authenticateOauthAccessToken(
  db: PrismaClient,
  secret: string,
): Promise<AuthenticatedOauthToken | null> {
  if (!secret.startsWith(ACCESS_TOKEN_PREFIX)) return null;
  const tokenHash = hashSecret(secret);
  const row = await db.oauthAccessToken.findUnique({
    where: { tokenHash },
    include: {
      client: true,
    },
  });
  if (!row || row.revokedAt) return null;
  if (row.expiresAt.getTime() <= Date.now()) return null;
  if (row.client.revokedAt) return null;
  if (
    row.client.expiresAt &&
    row.client.expiresAt.getTime() <= Date.now()
  ) {
    return null;
  }
  if (!safeEqualHex(row.tokenHash, tokenHash)) return null;

  return {
    tokenId: row.id,
    clientRecordId: row.client.id,
    createdByUserId: row.client.createdByUserId,
    scopes: row.scopes.length ? row.scopes : row.client.scopes,
    clinicId: row.client.clinicId,
    doctorProfileId: row.client.doctorProfileId,
  };
}
