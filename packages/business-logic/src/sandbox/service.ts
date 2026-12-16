import { randomBytes } from "node:crypto";
import type { Prisma, PrismaClient } from "@docbook/database";
import type { CreateSandboxTenantInput } from "@docbook/validation";
import { AuthorizationError } from "../authz/permissions";
import { mintApiKeySecret } from "../api-keys/service";
import { mintWebhookSigningSecret } from "../webhooks/crypto";
import { slugifyClinicName } from "../clinics/slug";

export type SandboxTenantSummary = {
  clinicId: string;
  clinicName: string;
  clinicSlug: string;
  ownerEmail: string;
  ownerUserId: string;
  expiresAt: string | null;
  apiKeySecret: string | null;
  webhookSecret: string | null;
  webhookEndpointId: string | null;
  branchSlug: string;
};

function randomSuffix(): string {
  return randomBytes(3).toString("hex");
}

export async function createSandboxTenant(
  db: PrismaClient,
  actorId: string,
  input: CreateSandboxTenantInput,
): Promise<SandboxTenantSummary> {
  const suffix = randomSuffix();
  const name = `${input.name} ${suffix}`.trim();
  const baseSlug = slugifyClinicName(input.name) || "sandbox";
  const slug = `${baseSlug}-${suffix}`.slice(0, 60);
  const ownerEmail =
    input.ownerEmail?.toLowerCase() ??
    `sandbox+${suffix}@docbook.local`;
  const expiresAt = new Date(Date.now() + input.ttlHours * 60 * 60 * 1000);
  const ownerId = `sandbox_${suffix}_${randomBytes(8).toString("hex")}`;
  const { secret: apiKeySecret, keyPrefix, keyHash } = mintApiKeySecret();
  const webhookUrl =
    input.webhookUrl ??
    `${(process.env.NEXT_PUBLIC_APP_URL ?? process.env.BETTER_AUTH_URL ?? "http://localhost:3000").replace(/\/$/, "")}/api/v1/sandbox/webhook-catcher?tenant=${slug}`;
  const {
    secret: webhookSecret,
    secretPrefix,
    secretEncrypted,
  } = mintWebhookSigningSecret();

  const result = await db.$transaction(async (tx) => {
    const existingUser = await tx.user.findUnique({
      where: { email: ownerEmail },
    });
    if (existingUser) {
      throw new AuthorizationError(
        "SANDBOX_EMAIL_TAKEN",
        "Owner email already exists; pick another.",
        409,
      );
    }

    const user = await tx.user.create({
      data: {
        id: ownerId,
        name: `${input.name} Owner`,
        email: ownerEmail,
        emailVerified: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    });

    await tx.userRole.create({
      data: { userId: user.id, role: "CLINIC_OWNER" },
    });

    await tx.patientProfile.create({
      data: { userId: user.id },
    });

    const clinic = await tx.clinic.create({
      data: {
        name,
        slug,
        legalName: name,
        contactEmail: ownerEmail,
        isSandbox: true,
        sandboxExpiresAt: expiresAt,
        onboardingStep: "SUBMITTED",
        verificationStatus: "APPROVED",
        submittedAt: new Date(),
        reviewedAt: new Date(),
      },
    });

    await tx.clinicMembership.create({
      data: {
        clinicId: clinic.id,
        userId: user.id,
        role: "OWNER",
      },
    });

    const branch = await tx.clinicBranch.create({
      data: {
        clinicId: clinic.id,
        name: "Main",
        slug: "main",
        addressLine1: "Sandbox Lane",
        city: "Bengaluru",
        state: "KA",
        pinCode: "560001",
      },
    });

    const apiKey = await tx.apiKey.create({
      data: {
        name: "Sandbox HIS key",
        keyPrefix,
        keyHash,
        scopes: ["*"],
        clinicId: clinic.id,
        createdByUserId: user.id,
        expiresAt,
      },
    });

    const webhook = await tx.webhookEndpoint.create({
      data: {
        name: "Sandbox catcher",
        url: webhookUrl,
        secretEncrypted,
        secretPrefix,
        events: ["*"],
        enabled: true,
        clinicId: clinic.id,
        createdByUserId: user.id,
      },
    });

    await tx.auditLog.create({
      data: {
        actorId,
        action: "sandbox.tenant_created",
        entityType: "clinic",
        entityId: clinic.id,
        metadata: {
          slug: clinic.slug,
          ownerEmail,
          expiresAt: expiresAt.toISOString(),
          apiKeyId: apiKey.id,
          webhookEndpointId: webhook.id,
          branchId: branch.id,
        },
      },
    });

    return {
      clinic,
      user,
      branch,
      webhook,
    };
  });

  return {
    clinicId: result.clinic.id,
    clinicName: result.clinic.name,
    clinicSlug: result.clinic.slug,
    ownerEmail: result.user.email,
    ownerUserId: result.user.id,
    expiresAt: expiresAt.toISOString(),
    apiKeySecret,
    webhookSecret,
    webhookEndpointId: result.webhook.id,
    branchSlug: result.branch.slug,
  };
}

export async function listSandboxTenants(db: PrismaClient) {
  const rows = await db.clinic.findMany({
    where: { isSandbox: true },
    orderBy: { createdAt: "desc" },
    take: 100,
    include: {
      memberships: {
        where: { role: "OWNER" },
        include: { user: { select: { id: true, email: true, name: true } } },
        take: 1,
      },
      webhookEndpoints: {
        select: { id: true, name: true, url: true, enabled: true },
        take: 5,
      },
      apiKeys: {
        select: {
          id: true,
          keyPrefix: true,
          revokedAt: true,
          expiresAt: true,
        },
        take: 5,
      },
    },
  });

  return rows.map((c) => ({
    clinicId: c.id,
    name: c.name,
    slug: c.slug,
    expiresAt: c.sandboxExpiresAt?.toISOString() ?? null,
    createdAt: c.createdAt.toISOString(),
    owner: c.memberships[0]?.user ?? null,
    webhooks: c.webhookEndpoints,
    apiKeys: c.apiKeys,
  }));
}

export async function wipeSandboxTenant(
  db: PrismaClient,
  actorId: string,
  clinicId: string,
) {
  const clinic = await db.clinic.findUnique({
    where: { id: clinicId },
    include: {
      memberships: { select: { userId: true } },
    },
  });
  if (!clinic || !clinic.isSandbox) {
    throw new AuthorizationError(
      "SANDBOX_NOT_FOUND",
      "Sandbox clinic not found.",
      404,
    );
  }

  const ownerIds = [...new Set(clinic.memberships.map((m) => m.userId))];

  await db.$transaction(async (tx) => {
    await tx.clinic.delete({ where: { id: clinicId } });
    for (const userId of ownerIds) {
      const stillMember = await tx.clinicMembership.findFirst({
        where: { userId },
      });
      const doctor = await tx.doctorProfile.findUnique({ where: { userId } });
      if (!stillMember && !doctor) {
        await tx.user.delete({ where: { id: userId } }).catch(() => {
          /* may already be gone via cascade */
        });
      }
    }
    await tx.auditLog.create({
      data: {
        actorId,
        action: "sandbox.tenant_wiped",
        entityType: "clinic",
        entityId: clinicId,
        metadata: { slug: clinic.slug },
      },
    });
  });

  return { wiped: true, clinicId };
}

export async function recordSandboxCatcherEvent(
  db: PrismaClient,
  input: {
    tenantKey: string | null;
    method: string;
    headers: Record<string, string>;
    body: unknown;
    rawBody: string | null;
  },
) {
  const row = await db.sandboxCatcherEvent.create({
    data: {
      tenantKey: input.tenantKey,
      method: input.method,
      headers: input.headers as Prisma.InputJsonValue,
      body:
        input.body === undefined
          ? undefined
          : (input.body as Prisma.InputJsonValue),
      rawBody: input.rawBody?.slice(0, 100_000) ?? null,
    },
  });

  // Keep table bounded
  const cutoff = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  await db.sandboxCatcherEvent
    .deleteMany({ where: { createdAt: { lt: cutoff } } })
    .catch(() => undefined);

  return {
    id: row.id,
    receivedAt: row.createdAt.toISOString(),
    tenantKey: row.tenantKey,
  };
}

export async function listSandboxCatcherEvents(
  db: PrismaClient,
  filters: { tenantKey?: string; limit?: number } = {},
) {
  const rows = await db.sandboxCatcherEvent.findMany({
    where: filters.tenantKey ? { tenantKey: filters.tenantKey } : undefined,
    orderBy: { createdAt: "desc" },
    take: Math.min(filters.limit ?? 50, 200),
  });
  return rows.map((r) => ({
    id: r.id,
    tenantKey: r.tenantKey,
    method: r.method,
    headers: r.headers,
    body: r.body,
    rawBody: r.rawBody,
    createdAt: r.createdAt.toISOString(),
  }));
}
