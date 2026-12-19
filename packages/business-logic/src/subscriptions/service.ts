import type {
  PlanAudience,
  Prisma,
  PrismaClient,
  SubscriptionStatus,
} from "@docbook/database";
import { EntitlementError } from "./errors";
import type { FeatureKey, SubscriptionOwner } from "./feature-keys";

const planInclude = {
  features: true,
} satisfies Prisma.SubscriptionPlanInclude;

const subscriptionInclude = {
  plan: { include: planInclude },
} satisfies Prisma.SubscriptionInclude;

export type PlanWithFeatures = Prisma.SubscriptionPlanGetPayload<{
  include: typeof planInclude;
}>;

export type SubscriptionWithPlan = Prisma.SubscriptionGetPayload<{
  include: typeof subscriptionInclude;
}>;

export type EntitlementEntry = {
  featureKey: string;
  enabled: boolean;
  limit: number | null;
  usage: number | null;
};

/** The current billing month in India time (IST, UTC+5:30), as UTC instants. */
function monthWindow(now = new Date()): { start: Date; end: Date } {
  const IST_MS = 330 * 60_000;
  const ist = new Date(now.getTime() + IST_MS);
  const start = new Date(
    Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), 1) - IST_MS,
  );
  const end = new Date(
    Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth() + 1, 1) - IST_MS,
  );
  return { start, end };
}

function upgradeUrlFor(owner: SubscriptionOwner): string {
  return owner.kind === "doctor"
    ? "/doctor/subscription"
    : "/clinic/subscription";
}

export async function getDefaultFreePlan(
  db: PrismaClient,
  audience: PlanAudience,
): Promise<PlanWithFeatures | null> {
  return db.subscriptionPlan.findFirst({
    where: { audience, isDefaultFree: true, isActive: true },
    include: planInclude,
  });
}

export async function listPlans(
  db: PrismaClient,
  audience?: PlanAudience,
): Promise<PlanWithFeatures[]> {
  return db.subscriptionPlan.findMany({
    where: {
      isActive: true,
      ...(audience ? { audience } : {}),
    },
    include: planInclude,
    orderBy: [{ audience: "asc" }, { sortOrder: "asc" }],
  });
}

export async function getCurrentSubscription(
  db: PrismaClient,
  owner: SubscriptionOwner,
): Promise<SubscriptionWithPlan | null> {
  return db.subscription.findFirst({
    where:
      owner.kind === "doctor"
        ? {
            doctorProfileId: owner.doctorProfileId,
            status: { in: ["ACTIVE", "TRIALING"] },
          }
        : {
            clinicId: owner.clinicId,
            status: { in: ["ACTIVE", "TRIALING"] },
          },
    include: subscriptionInclude,
    orderBy: { startsAt: "desc" },
  });
}

export async function getEffectivePlan(
  db: PrismaClient,
  owner: SubscriptionOwner,
): Promise<PlanWithFeatures | null> {
  const sub = await getCurrentSubscription(db, owner);
  if (sub) return sub.plan;
  const audience: PlanAudience =
    owner.kind === "doctor" ? "DOCTOR" : "CLINIC";
  return getDefaultFreePlan(db, audience);
}

function featureMap(plan: PlanWithFeatures) {
  return new Map(plan.features.map((f) => [f.featureKey, f]));
}

export async function hasFeature(
  db: PrismaClient,
  owner: SubscriptionOwner,
  featureKey: FeatureKey,
): Promise<boolean> {
  const plan = await getEffectivePlan(db, owner);
  if (!plan) return false;
  const feature = featureMap(plan).get(featureKey);
  return Boolean(feature?.enabled);
}

export async function getLimit(
  db: PrismaClient,
  owner: SubscriptionOwner,
  featureKey: FeatureKey,
): Promise<number | null> {
  const plan = await getEffectivePlan(db, owner);
  if (!plan) return 0;
  const feature = featureMap(plan).get(featureKey);
  if (!feature || !feature.enabled) return 0;
  return feature.limitValue;
}

export async function getUsage(
  db: PrismaClient,
  owner: SubscriptionOwner,
  featureKey: FeatureKey,
  at = new Date(),
): Promise<number> {
  const { start } = monthWindow(at);
  const counter = await db.usageCounter.findFirst({
    where:
      owner.kind === "doctor"
        ? {
            doctorProfileId: owner.doctorProfileId,
            featureKey,
            periodStart: start,
          }
        : {
            clinicId: owner.clinicId,
            featureKey,
            periodStart: start,
          },
  });
  return counter?.count ?? 0;
}

export async function getEntitlements(
  db: PrismaClient,
  owner: SubscriptionOwner,
): Promise<{
  plan: PlanWithFeatures | null;
  subscription: SubscriptionWithPlan | null;
  entitlements: EntitlementEntry[];
}> {
  const subscription = await getCurrentSubscription(db, owner);
  const plan = subscription?.plan ?? (await getEffectivePlan(db, owner));
  if (!plan) {
    return { plan: null, subscription, entitlements: [] };
  }

  const entitlements: EntitlementEntry[] = [];
  for (const feature of plan.features) {
    const isMetered = feature.featureKey.includes("monthly");
    entitlements.push({
      featureKey: feature.featureKey,
      enabled: feature.enabled,
      limit: feature.enabled ? feature.limitValue : 0,
      usage: isMetered
        ? await getUsage(db, owner, feature.featureKey as FeatureKey)
        : null,
    });
  }

  return { plan, subscription, entitlements };
}

/** Inventory-style check: currentCount must be < limit (or unlimited). */
export async function assertWithinLimit(
  db: PrismaClient,
  owner: SubscriptionOwner,
  featureKey: FeatureKey,
  currentCount: number,
): Promise<void> {
  const limit = await getLimit(db, owner, featureKey);
  if (limit === null) return; // unlimited
  if (currentCount <= limit) return;
  throw new EntitlementError({
    feature: featureKey,
    current: currentCount,
    limit,
    upgradeUrl: upgradeUrlFor(owner),
  });
}

/** Whether one more unit of metered usage can be consumed. */
export async function canConsume(
  db: PrismaClient,
  owner: SubscriptionOwner,
  featureKey: FeatureKey,
  delta = 1,
): Promise<boolean> {
  const limit = await getLimit(db, owner, featureKey);
  if (limit === null) return true;
  if (limit === 0) return false;
  const usage = await getUsage(db, owner, featureKey);
  return usage + delta <= limit;
}

/**
 * Atomically reserve metered usage. Concurrent callers race safely via
 * insert-on-conflict + conditional UPDATE … RETURNING.
 */
export async function recordUsage(
  db: PrismaClient,
  owner: SubscriptionOwner,
  featureKey: FeatureKey,
  delta = 1,
  metadata?: Prisma.InputJsonValue,
): Promise<{ count: number; limit: number | null }> {
  if (delta <= 0) {
    throw new Error("recordUsage delta must be positive");
  }

  const limit = await getLimit(db, owner, featureKey);
  if (limit === 0) {
    throw new EntitlementError({
      feature: featureKey,
      current: 0,
      limit: 0,
      upgradeUrl: upgradeUrlFor(owner),
    });
  }

  const { start, end } = monthWindow();

  const lockKey =
    owner.kind === "doctor"
      ? `doctor:${owner.doctorProfileId}:${featureKey}:${start.toISOString()}`
      : `clinic:${owner.clinicId}:${featureKey}:${start.toISOString()}`;

  return db.$transaction(async (tx) => {
    // Serialize concurrent meters for the same owner/feature/period.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${lockKey}))`;

    let counter = await tx.usageCounter.findFirst({
      where:
        owner.kind === "doctor"
          ? {
              doctorProfileId: owner.doctorProfileId,
              featureKey,
              periodStart: start,
            }
          : {
              clinicId: owner.clinicId,
              featureKey,
              periodStart: start,
            },
    });

    if (!counter) {
      counter = await tx.usageCounter.create({
        data:
          owner.kind === "doctor"
            ? {
                doctorProfileId: owner.doctorProfileId,
                featureKey,
                periodStart: start,
                periodEnd: end,
                count: 0,
              }
            : {
                clinicId: owner.clinicId,
                featureKey,
                periodStart: start,
                periodEnd: end,
                count: 0,
              },
      });
    }

    if (limit !== null && counter.count + delta > limit) {
      throw new EntitlementError({
        feature: featureKey,
        current: counter.count,
        limit,
        upgradeUrl: upgradeUrlFor(owner),
      });
    }

    const updated = await tx.usageCounter.update({
      where: { id: counter.id },
      data: { count: { increment: delta } },
    });

    await tx.usageEvent.create({
      data:
        owner.kind === "doctor"
          ? {
              doctorProfileId: owner.doctorProfileId,
              featureKey,
              delta,
              metadata,
            }
          : {
              clinicId: owner.clinicId,
              featureKey,
              delta,
              metadata,
            },
    });

    return { count: updated.count, limit };
  });
}

/** Assign Free plan on doctor/clinic approval (idempotent). */
export async function ensureFreeSubscription(
  db: PrismaClient,
  owner: SubscriptionOwner,
  actorId?: string,
): Promise<SubscriptionWithPlan> {
  const existing = await getCurrentSubscription(db, owner);
  if (existing) return existing;

  const audience: PlanAudience =
    owner.kind === "doctor" ? "DOCTOR" : "CLINIC";
  const plan = await getDefaultFreePlan(db, audience);
  if (!plan) {
    throw new Error(
      `No default free plan seeded for audience ${audience}. Run pnpm db:seed.`,
    );
  }

  try {
    return await db.$transaction(async (tx) => {
      const created = await tx.subscription.create({
        data: {
          planId: plan.id,
          status: "ACTIVE",
          ...(owner.kind === "doctor"
            ? { doctorProfileId: owner.doctorProfileId }
            : { clinicId: owner.clinicId }),
          events: {
            create: {
              type: "free_plan_assigned",
              actorId,
              metadata: { planCode: plan.code },
            },
          },
        },
        include: subscriptionInclude,
      });
      await tx.auditLog.create({
        data: {
          actorId,
          action: "subscription.free_assigned",
          entityType: "subscription",
          entityId: created.id,
          metadata: {
            planCode: plan.code,
            ownerKind: owner.kind,
          },
        },
      });
      return created;
    });
  } catch (error) {
    if (
      error &&
      typeof error === "object" &&
      "code" in error &&
      (error as { code: string }).code === "P2002"
    ) {
      const again = await getCurrentSubscription(db, owner);
      if (again) return again;
    }
    throw error;
  }
}

export type GrantPlanOptions = {
  actorId?: string;
  seatQuantity?: number;
  providerSubscriptionId?: string | null;
  nextBillingAt?: Date | string | null;
};

/** Dev/admin helper: switch owner to a plan by code (no payment). */
export async function grantPlanByCode(
  db: PrismaClient,
  owner: SubscriptionOwner,
  planCode: string,
  actorIdOrOpts?: string | GrantPlanOptions,
): Promise<SubscriptionWithPlan> {
  const opts: GrantPlanOptions =
    typeof actorIdOrOpts === "string" || actorIdOrOpts === undefined
      ? { actorId: actorIdOrOpts }
      : actorIdOrOpts;
  const plan = await db.subscriptionPlan.findUnique({
    where: { code: planCode },
    include: planInclude,
  });
  if (!plan || !plan.isActive) {
    throw new Error(`Plan not found or inactive: ${planCode}`);
  }
  const audience: PlanAudience =
    owner.kind === "doctor" ? "DOCTOR" : "CLINIC";
  if (plan.audience !== audience) {
    throw new Error(`Plan ${planCode} is not for ${audience}`);
  }

  const seatQuantity = Math.max(1, opts.seatQuantity ?? 1);
  const nextBillingAt = opts.nextBillingAt
    ? new Date(opts.nextBillingAt)
    : null;

  return db.$transaction(async (tx) => {
    await tx.subscription.updateMany({
      where:
        owner.kind === "doctor"
          ? {
              doctorProfileId: owner.doctorProfileId,
              status: { in: ["ACTIVE", "TRIALING"] },
            }
          : {
              clinicId: owner.clinicId,
              status: { in: ["ACTIVE", "TRIALING"] },
            },
      data: {
        status: "CANCELLED" satisfies SubscriptionStatus,
        cancelledAt: new Date(),
        endsAt: new Date(),
      },
    });

    const created = await tx.subscription.create({
      data: {
        planId: plan.id,
        status: "ACTIVE",
        seatQuantity,
        providerSubscriptionId: opts.providerSubscriptionId ?? null,
        nextBillingAt,
        ...(owner.kind === "doctor"
          ? { doctorProfileId: owner.doctorProfileId }
          : { clinicId: owner.clinicId }),
        events: {
          create: {
            type: "plan_granted",
            actorId: opts.actorId,
            metadata: {
              planCode,
              seatQuantity,
              providerSubscriptionId: opts.providerSubscriptionId ?? null,
            },
          },
        },
      },
      include: subscriptionInclude,
    });

    await tx.auditLog.create({
      data: {
        actorId: opts.actorId,
        action: "subscription.plan_granted",
        entityType: "subscription",
        entityId: created.id,
        metadata: {
          planCode,
          seatQuantity,
          ownerKind: owner.kind,
          ownerId:
            owner.kind === "doctor" ? owner.doctorProfileId : owner.clinicId,
        },
      },
    });

    return created;
  });
}

export function toPlanDto(plan: PlanWithFeatures) {
  return {
    id: plan.id,
    code: plan.code,
    name: plan.name,
    audience: plan.audience,
    description: plan.description,
    isDefaultFree: plan.isDefaultFree,
    isPlaceholder: plan.isPlaceholder,
    pricePaise: plan.pricePaise,
    currency: plan.currency,
    billingInterval: plan.billingInterval,
    features: plan.features.map((f) => ({
      featureKey: f.featureKey,
      enabled: f.enabled,
      limitValue: f.limitValue,
    })),
  };
}

export function toSubscriptionDto(sub: SubscriptionWithPlan) {
  return {
    id: sub.id,
    status: sub.status,
    startsAt: sub.startsAt,
    endsAt: sub.endsAt,
    plan: toPlanDto(sub.plan),
  };
}
