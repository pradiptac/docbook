import type { CarePlan, CarePlanSubscription, Prisma, PrismaClient } from "@docbook/database";
import { carePlanCheckoutSchema, carePlanMembersSchema, carePlanSchema } from "@docbook/validation";
import { AuthorizationError } from "../authz/permissions";
import { getPaymentProvider, type PaymentProvider } from "../payments/provider";
import { addPeriod, getOffersConfig, istKeys, PLAN_GRACE_MS, type PeriodValue } from "./config";
import { carePlanLockKey, isUniqueViolation, lockKey, type Tx } from "./lock";

type Db = PrismaClient | Tx;

function fail(code: string, message: string, status = 400): never {
  throw new AuthorizationError(code, message, status);
}

const PERIOD_LABEL: Record<PeriodValue, string> = { MONTHLY: "monthly", QUARTERLY: "quarterly", YEARLY: "yearly" };

export function toCarePlanDto(p: CarePlan, specialities?: Map<string, string>) {
  return {
    id: p.id,
    code: p.code,
    name: p.name,
    description: p.description,
    pricePaise: p.pricePaise,
    period: p.period,
    membersCovered: p.membersCovered,
    consultsPerMonth: p.consultsPerMonth,
    consultsPerDay: p.consultsPerDay,
    specialityIds: p.specialityIds,
    specialities: specialities ? p.specialityIds.map((id) => specialities.get(id)).filter((n): n is string => Boolean(n)) : [],
    isActive: p.isActive,
    sortOrder: p.sortOrder,
  };
}

export type CarePlanDto = ReturnType<typeof toCarePlanDto>;

async function specialityNames(db: Db): Promise<Map<string, string>> {
  const rows = await db.speciality.findMany({ select: { id: true, name: true } });
  return new Map(rows.map((r) => [r.id, r.name]));
}

/* ---------------- Live subscription ---------------- */

/** Live = paid up (allowing a day's grace for a late renewal). */
export function isPlanLive(s: Pick<CarePlanSubscription, "status" | "currentPeriodEnd">, now = new Date()): boolean {
  return (
    (s.status === "ACTIVE" || s.status === "CANCELLED") &&
    s.currentPeriodEnd != null &&
    s.currentPeriodEnd.getTime() + PLAN_GRACE_MS > now.getTime()
  );
}

/** The patient's live plan (closing out one whose period has ended). */
export async function getLiveCarePlan(db: Db, userId: string, now = new Date()) {
  const sub = await db.carePlanSubscription.findUnique({ where: { activeKey: userId }, include: { plan: true } });
  if (!sub) return null;
  if (isPlanLive(sub, now)) return sub;
  await db.carePlanSubscription.updateMany({
    where: { id: sub.id, activeKey: userId },
    data: { status: "EXPIRED", activeKey: null },
  });
  return null;
}

async function countUses(db: Db, subscriptionId: string, now: Date) {
  const { dayKey, monthKey } = istKeys(now);
  const [month, day] = await Promise.all([
    db.carePlanUsage.count({ where: { subscriptionId, monthKey, counted: true } }),
    db.carePlanUsage.count({ where: { subscriptionId, dayKey, counted: true } }),
  ]);
  return { month, day, dayKey, monthKey };
}

/* ---------------- Coverage for an instant consult ---------------- */

export type CarePlanCoverage = {
  subscriptionId: string;
  planName: string;
  payoutPaise: number;
};

/**
 * Can the patient's plan cover a consult for this speciality and person?
 * Throws a clear reason when not. The allowance itself is checked again,
 * under the plan's lock, by `reserveCarePlanUse`.
 */
export async function assertCarePlanCovers(
  db: Db,
  input: { userId: string; specialityId: string; familyMemberId: string | null; selfMemberId?: string | null },
  now = new Date(),
): Promise<CarePlanCoverage> {
  const config = await getOffersConfig(db as PrismaClient);
  if (!config.carePlansEnabled) fail("CARE_PLANS_OFF", "Care plans aren't available right now.", 409);
  const sub = await getLiveCarePlan(db, input.userId, now);
  if (!sub) fail("NO_CARE_PLAN", "You don't have an active care plan.", 409);
  if (sub.plan.specialityIds.length && !sub.plan.specialityIds.includes(input.specialityId)) {
    fail("CARE_PLAN_NOT_COVERED", "Your care plan doesn't cover this speciality.", 409);
  }
  const member = input.familyMemberId && input.familyMemberId !== input.selfMemberId ? input.familyMemberId : null;
  if (member && !sub.coveredMemberIds.includes(member)) {
    fail("CARE_PLAN_MEMBER_NOT_COVERED", "This family member isn't on your care plan. Add them from My care plan.", 409);
  }
  const uses = await countUses(db, sub.id, now);
  if (uses.day >= sub.plan.consultsPerDay) fail("CARE_PLAN_DAY_LIMIT", `You've used today's ${sub.plan.consultsPerDay} plan consults. Try again tomorrow or pay for this one.`, 409);
  if (uses.month >= sub.plan.consultsPerMonth) fail("CARE_PLAN_MONTH_LIMIT", `You've used all ${sub.plan.consultsPerMonth} plan consults this month. Pay for this one or wait for next month.`, 409);
  return { subscriptionId: sub.id, planName: sub.plan.name, payoutPaise: config.carePlanPayoutPaise };
}

/**
 * Count one covered consult against the allowance. Runs inside the consult's
 * transaction with the plan's lock held, so two requests at once can't both
 * take the last consult of the day or month.
 */
export async function reserveCarePlanUse(
  tx: Tx,
  input: { subscriptionId: string; consultId: string; familyMemberId: string | null },
  now = new Date(),
) {
  await lockKey(tx, carePlanLockKey(input.subscriptionId));
  const sub = await tx.carePlanSubscription.findUnique({ where: { id: input.subscriptionId }, include: { plan: true } });
  if (!sub || !isPlanLive(sub, now)) fail("NO_CARE_PLAN", "You don't have an active care plan.", 409);
  const uses = await countUses(tx, sub.id, now);
  if (uses.day >= sub.plan.consultsPerDay) fail("CARE_PLAN_DAY_LIMIT", `You've used today's ${sub.plan.consultsPerDay} plan consults. Try again tomorrow or pay for this one.`, 409);
  if (uses.month >= sub.plan.consultsPerMonth) fail("CARE_PLAN_MONTH_LIMIT", `You've used all ${sub.plan.consultsPerMonth} plan consults this month. Pay for this one or wait for next month.`, 409);
  await tx.carePlanUsage.create({
    data: {
      subscriptionId: sub.id,
      instantConsultId: input.consultId,
      familyMemberId: input.familyMemberId,
      dayKey: uses.dayKey,
      monthKey: uses.monthKey,
      counted: true,
    },
  });
  return { usedThisMonth: uses.month + 1, usedToday: uses.day + 1 };
}

/** The covered consult was cancelled or nobody accepted it: the use goes back. */
export async function releaseCarePlanUse(db: Db, consultId: string, now = new Date()) {
  const r = await db.carePlanUsage.updateMany({ where: { instantConsultId: consultId, counted: true }, data: { counted: false, releasedAt: now } });
  return r.count === 1;
}

/** A doctor accepted a covered consult: the plan pool owes them the per-consult rate. */
export async function accrueCarePlanPayout(
  tx: Db,
  input: { subscriptionId: string; consultId: string; doctorProfileId: string; amountPaise: number },
) {
  try {
    return await tx.carePlanPayout.create({
      data: {
        subscriptionId: input.subscriptionId,
        instantConsultId: input.consultId,
        doctorProfileId: input.doctorProfileId,
        amountPaise: input.amountPaise,
      },
    });
  } catch (error) {
    if (isUniqueViolation(error)) return null;
    throw error;
  }
}

/* ---------------- Patient ---------------- */

/** Plans on sale (empty while the feature is off). */
export async function listCarePlansForPatients(db: PrismaClient) {
  const config = await getOffersConfig(db);
  if (!config.carePlansEnabled) return { enabled: false, plans: [] as CarePlanDto[] };
  const [plans, names] = await Promise.all([
    db.carePlan.findMany({ where: { isActive: true }, orderBy: [{ sortOrder: "asc" }, { pricePaise: "asc" }] }),
    specialityNames(db),
  ]);
  return { enabled: true, plans: plans.map((p) => toCarePlanDto(p, names)) };
}

/** My care plan: the live plan, this month's and today's use, and who is covered. */
export async function getMyCarePlan(db: PrismaClient, userId: string, now = new Date()) {
  const config = await getOffersConfig(db);
  if (!config.carePlansEnabled) return { enabled: false as const, subscription: null, plans: [], family: [] };
  const [sub, { plans }, profile] = await Promise.all([
    getLiveCarePlan(db, userId, now),
    listCarePlansForPatients(db),
    db.patientProfile.findUnique({
      where: { userId },
      select: { familyMembers: { select: { id: true, fullName: true, relationship: true }, orderBy: { createdAt: "asc" } } },
    }),
  ]);
  const family = (profile?.familyMembers ?? []).map((f) => ({ id: f.id, name: f.fullName, relationship: f.relationship }));
  if (!sub) return { enabled: true as const, subscription: null, plans, family };
  const names = await specialityNames(db);
  const uses = await countUses(db, sub.id, now);
  // Consults the plan paid for (cancelled or expired ones were handed back).
  const recent = await db.carePlanUsage.findMany({
    where: { subscriptionId: sub.id, counted: true },
    orderBy: { createdAt: "desc" },
    take: 10,
    include: { consult: { select: { id: true, status: true, createdAt: true, concern: { select: { name: true } }, speciality: { select: { name: true } } } } },
  });
  return {
    enabled: true as const,
    plans,
    family,
    subscription: {
      id: sub.id,
      status: sub.status,
      plan: toCarePlanDto(sub.plan, names),
      currentPeriodStart: sub.currentPeriodStart?.toISOString() ?? null,
      currentPeriodEnd: sub.currentPeriodEnd?.toISOString() ?? null,
      renews: sub.status === "ACTIVE",
      coveredMemberIds: sub.coveredMemberIds,
      usage: {
        month: uses.month,
        day: uses.day,
        monthLeft: Math.max(0, sub.plan.consultsPerMonth - uses.month),
        dayLeft: Math.max(0, sub.plan.consultsPerDay - uses.day),
      },
      recent: recent.map((u) => ({
        consultId: u.consult.id,
        topic: u.consult.concern?.name ?? u.consult.speciality.name,
        status: u.consult.status,
        counted: u.counted,
        createdAt: u.createdAt.toISOString(),
      })),
    },
  };
}

export type MyCarePlan = Awaited<ReturnType<typeof getMyCarePlan>>;

/**
 * Buy a care plan the way doctor plans are bought: a recurring gateway
 * subscription (sandbox in dev). The first capture activates it.
 */
export async function createCarePlanCheckout(
  db: PrismaClient,
  userId: string,
  raw: unknown,
  provider: PaymentProvider = getPaymentProvider(),
  now = new Date(),
) {
  const r = carePlanCheckoutSchema.safeParse(raw ?? {});
  if (!r.success) fail("VALIDATION_ERROR", r.error.issues[0]?.message ?? "Check the request.");
  const input = r.data;
  const config = await getOffersConfig(db);
  if (!config.carePlansEnabled) fail("CARE_PLANS_OFF", "Care plans aren't available right now.", 409);

  const existing = await db.payment.findUnique({ where: { idempotencyKey: input.idempotencyKey } });
  if (existing) {
    if (existing.payerUserId !== userId) fail("IDEMPOTENCY_CONFLICT", "Idempotency key belongs to another user.", 409);
    return checkoutDto(existing, provider);
  }
  const plan = await db.carePlan.findUnique({ where: { code: input.planCode } });
  if (!plan || !plan.isActive) fail("PLAN_NOT_FOUND", "Plan not found.", 404);
  if (await getLiveCarePlan(db, userId, now)) fail("ALREADY_SUBSCRIBED", "You already have a care plan. It must end before you buy another.", 409);

  const interval = plan.period === "YEARLY" ? "yearly" : plan.period === "QUARTERLY" ? "quarterly" : "monthly";
  const notes = { purpose: "CARE_PLAN", planCode: plan.code, userId };
  let orderId: string;
  let providerSubscriptionId: string | null = null;
  let amountPaise = plan.pricePaise;
  let providerName = provider.name;
  if (provider.createRecurringSubscription) {
    const rec = await provider.createRecurringSubscription({ planName: plan.name, amountPaise: plan.pricePaise, currency: "INR", interval, notes });
    orderId = rec.orderId ?? rec.subscriptionId;
    providerSubscriptionId = rec.subscriptionId;
    amountPaise = rec.amountPaise;
    providerName = rec.provider;
  } else {
    const order = await provider.createOrder({ amountPaise: plan.pricePaise, currency: "INR", receipt: `cp_${plan.code}`.slice(0, 40), notes });
    orderId = order.orderId;
    providerName = order.provider;
  }

  const payment = await db.$transaction(async (tx) => {
    const sub = await tx.carePlanSubscription.create({
      data: { carePlanId: plan.id, userId, status: "PENDING", providerSubscriptionId },
    });
    const p = await tx.payment.create({
      data: {
        provider: providerName,
        providerOrderId: orderId,
        providerSubscriptionId,
        amountPaise,
        currency: "INR",
        status: "PENDING",
        purpose: "CARE_PLAN",
        idempotencyKey: input.idempotencyKey,
        payerUserId: userId,
        carePlanSubscriptionId: sub.id,
        metadata: { planCode: plan.code, period: plan.period, recurring: Boolean(providerSubscriptionId) },
      },
    });
    await tx.auditLog.create({
      data: { actorId: userId, action: "care_plan.checkout", entityType: "care_plan_subscription", entityId: sub.id, metadata: { planCode: plan.code, paymentId: p.id } },
    });
    return p;
  });
  return checkoutDto(payment, provider);
}

function checkoutDto(
  p: { id: string; status: string; amountPaise: number; providerOrderId: string | null; providerSubscriptionId: string | null; currency: string; provider: string },
  provider: PaymentProvider,
) {
  return {
    payment: { id: p.id, status: p.status, amountPaise: p.amountPaise },
    order: {
      orderId: p.providerOrderId ?? p.id,
      providerSubscriptionId: p.providerSubscriptionId,
      publicKey: provider.name === "razorpay" ? process.env.RAZORPAY_KEY_ID || "razorpay" : "sandbox_key",
      amountPaise: p.amountPaise,
      currency: p.currency,
      provider: p.provider,
    },
  };
}

/**
 * Webhook step for CARE_PLAN payments: the first capture starts the plan.
 * A second live plan (two checkouts paid at once) is refunded.
 */
export async function activateCarePlanFromPayment(
  db: PrismaClient,
  payment: { id: string; amountPaise: number; payerUserId: string; carePlanSubscriptionId: string | null },
  providerPaymentId: string,
  provider: PaymentProvider,
  now = new Date(),
) {
  if (!payment.carePlanSubscriptionId) throw new Error("Care plan payment without a subscription");
  const sub = await db.carePlanSubscription.findUnique({ where: { id: payment.carePlanSubscriptionId }, include: { plan: true } });
  if (!sub) throw new Error("Care plan subscription missing");
  await db.payment.update({ where: { id: payment.id }, data: { status: "PAID", providerPaymentId, paidAt: now } });
  let activated = false;
  if (sub.status === "PENDING") {
    // An older live plan whose period ended is closed first.
    await getLiveCarePlan(db, payment.payerUserId, now);
    try {
      const r = await db.carePlanSubscription.updateMany({
        where: { id: sub.id, status: "PENDING" },
        data: {
          status: "ACTIVE",
          activeKey: payment.payerUserId,
          currentPeriodStart: now,
          currentPeriodEnd: addPeriod(now, sub.plan.period),
        },
      });
      activated = r.count === 1;
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
    }
  }
  if (!activated && sub.status === "PENDING") {
    // Another plan is already live: give this money back.
    const { refundHeldPayments } = await import("../appointments/changes");
    await refundHeldPayments(db, { carePlanSubscriptionId: sub.id }, 100, null, "A care plan was already active.", { carePlanSubscriptionId: sub.id }, provider);
    await db.carePlanSubscription.update({ where: { id: sub.id }, data: { status: "EXPIRED" } });
    return;
  }
  const { issueInvoice } = await import("../payments/service");
  await issueInvoice(db, payment.id, {
    amountPaise: payment.amountPaise,
    currency: "INR",
    lineDescription: `${sub.plan.name} care plan (${PERIOD_LABEL[sub.plan.period]})`,
    planSnapshot: { code: sub.plan.code, name: sub.plan.name, pricePaise: sub.plan.pricePaise, period: sub.plan.period, consultsPerMonth: sub.plan.consultsPerMonth } as Prisma.InputJsonValue,
  });
  await db.auditLog.create({
    data: { actorId: payment.payerUserId, action: "care_plan.activated", entityType: "care_plan_subscription", entityId: sub.id, metadata: { paymentId: payment.id } },
  });
}

/**
 * Renewal: the gateway charged the next period (Razorpay `subscription.charged`).
 * Records the payment with its invoice and moves the period on. Returns false
 * when the subscription id isn't a care plan.
 */
export async function renewCarePlanFromCharge(
  db: PrismaClient,
  input: { provider: string; providerSubscriptionId: string; providerPaymentId: string; amountPaise: number },
  now = new Date(),
): Promise<boolean> {
  const sub = await db.carePlanSubscription.findFirst({ where: { providerSubscriptionId: input.providerSubscriptionId }, include: { plan: true } });
  if (!sub) return false;
  if (await db.payment.findFirst({ where: { providerPaymentId: input.providerPaymentId } })) return true;
  if (sub.status === "PENDING") {
    // First charge of a live Razorpay subscription: activate through its pending payment.
    const pending = await db.payment.findFirst({ where: { carePlanSubscriptionId: sub.id, status: { in: ["CREATED", "PENDING", "FAILED"] } } });
    if (pending) {
      await activateCarePlanFromPayment(db, pending, input.providerPaymentId, getPaymentProvider(), now);
      return true;
    }
  }
  const from = sub.currentPeriodEnd && sub.currentPeriodEnd > now ? sub.currentPeriodEnd : now;
  const payment = await db.payment.create({
    data: {
      provider: input.provider,
      providerOrderId: null,
      providerPaymentId: input.providerPaymentId,
      providerSubscriptionId: input.providerSubscriptionId,
      amountPaise: input.amountPaise || sub.plan.pricePaise,
      currency: "INR",
      status: "PAID",
      purpose: "CARE_PLAN",
      idempotencyKey: `cp-renew-${input.providerPaymentId}`,
      payerUserId: sub.userId,
      carePlanSubscriptionId: sub.id,
      paidAt: now,
      metadata: { renewal: true },
    },
  });
  await db.carePlanSubscription.update({
    where: { id: sub.id },
    data: {
      status: sub.status === "EXPIRED" ? "ACTIVE" : sub.status,
      currentPeriodStart: from,
      currentPeriodEnd: addPeriod(from, sub.plan.period),
      activeKey: sub.status === "EXPIRED" ? sub.userId : sub.activeKey,
    },
  }).catch(() => undefined);
  const { issueInvoice } = await import("../payments/service");
  await issueInvoice(db, payment.id, {
    amountPaise: payment.amountPaise,
    currency: "INR",
    lineDescription: `${sub.plan.name} care plan renewal (${PERIOD_LABEL[sub.plan.period]})`,
  });
  return true;
}

/** Stop renewing; the plan stays usable until the paid period ends. */
export async function cancelMyCarePlan(db: PrismaClient, userId: string, provider?: PaymentProvider, now = new Date()) {
  const sub = await getLiveCarePlan(db, userId, now);
  if (!sub) fail("NO_CARE_PLAN", "You don't have an active care plan.", 404);
  if (sub.status === "CANCELLED") return getMyCarePlan(db, userId, now);
  const p = provider ?? getPaymentProvider();
  if (sub.providerSubscriptionId && p.cancelRecurringSubscription) {
    await p.cancelRecurringSubscription({ subscriptionId: sub.providerSubscriptionId, atCycleEnd: true });
  }
  await db.carePlanSubscription.update({ where: { id: sub.id }, data: { status: "CANCELLED", cancelledAt: now } });
  await db.auditLog.create({ data: { actorId: userId, action: "care_plan.cancelled", entityType: "care_plan_subscription", entityId: sub.id } });
  return getMyCarePlan(db, userId, now);
}

/** Choose which family members the plan covers (the subscriber always is). */
export async function setCarePlanMembers(db: PrismaClient, userId: string, raw: unknown, now = new Date()) {
  const r = carePlanMembersSchema.safeParse(raw ?? {});
  if (!r.success) fail("VALIDATION_ERROR", r.error.issues[0]?.message ?? "Check the list.");
  const sub = await getLiveCarePlan(db, userId, now);
  if (!sub) fail("NO_CARE_PLAN", "You don't have an active care plan.", 404);
  const profile = await db.patientProfile.findUnique({
    where: { userId },
    select: { familyMembers: { select: { id: true, relationship: true } } },
  });
  const others = new Set((profile?.familyMembers ?? []).filter((f) => f.relationship !== "SELF").map((f) => f.id));
  const ids = [...new Set(r.data.memberIds)].filter((id) => others.has(id));
  if (ids.length !== new Set(r.data.memberIds).size) fail("VALIDATION_ERROR", "Pick people from your family list.");
  if (ids.length > sub.plan.membersCovered - 1) {
    fail("CARE_PLAN_MEMBERS_FULL", sub.plan.membersCovered <= 1 ? "This plan covers only you." : `This plan covers you and ${sub.plan.membersCovered - 1} more.`);
  }
  await db.carePlanSubscription.update({ where: { id: sub.id }, data: { coveredMemberIds: ids } });
  return getMyCarePlan(db, userId, now);
}

/* ---------------- Admin ---------------- */

function parsePlan(raw: unknown) {
  const r = carePlanSchema.safeParse(raw ?? {});
  if (!r.success) fail("VALIDATION_ERROR", r.error.issues[0]?.message ?? "Check the plan.");
  return r.data;
}

export async function listCarePlansAdmin(db: PrismaClient, now = new Date()) {
  const [plans, names, live, payouts, config] = await Promise.all([
    db.carePlan.findMany({ orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] }),
    specialityNames(db),
    db.carePlanSubscription.groupBy({ by: ["carePlanId"], where: { activeKey: { not: null } }, _count: { _all: true } }),
    db.carePlanPayout.aggregate({ where: { status: "ACCRUED" }, _sum: { amountPaise: true }, _count: { _all: true } }),
    getOffersConfig(db),
  ]);
  const liveBy = new Map(live.map((g) => [g.carePlanId, g._count._all]));
  const { monthKey } = istKeys(now);
  const usedThisMonth = await db.carePlanUsage.count({ where: { monthKey, counted: true } });
  return {
    enabled: config.carePlansEnabled,
    payoutPaise: config.carePlanPayoutPaise,
    plans: plans.map((p) => ({ ...toCarePlanDto(p, names), subscribers: liveBy.get(p.id) ?? 0 })),
    totals: {
      subscribers: live.reduce((s, g) => s + g._count._all, 0),
      consultsThisMonth: usedThisMonth,
      payoutsOwedPaise: payouts._sum.amountPaise ?? 0,
      payoutsOwedCount: payouts._count._all,
    },
  };
}

export async function upsertCarePlan(db: PrismaClient, actorId: string, id: string | null, raw: unknown) {
  const input = parsePlan(raw);
  const valid = await db.speciality.count({ where: { id: { in: input.specialityIds } } });
  if (valid !== input.specialityIds.length) fail("VALIDATION_ERROR", "Pick specialities from the list.");
  try {
    const plan = id ? await db.carePlan.update({ where: { id }, data: input }) : await db.carePlan.create({ data: input });
    await db.auditLog.create({ data: { actorId, action: id ? "care_plan.updated" : "care_plan.created", entityType: "care_plan", entityId: plan.id, metadata: { code: plan.code } } });
    return toCarePlanDto(plan, await specialityNames(db));
  } catch (error) {
    if (isUniqueViolation(error)) fail("PLAN_CODE_TAKEN", "Another plan already uses that code.", 409);
    if ((error as { code?: string }).code === "P2025") fail("NOT_FOUND", "Plan not found.", 404);
    throw error;
  }
}

/** Subscribers (newest first), optionally for one plan. */
export async function listCarePlanSubscribers(db: PrismaClient, planId?: string | null, now = new Date()) {
  const rows = await db.carePlanSubscription.findMany({
    where: { ...(planId ? { carePlanId: planId } : {}), status: { not: "PENDING" } },
    orderBy: { createdAt: "desc" },
    take: 200,
    include: { plan: { select: { name: true, consultsPerMonth: true } }, user: { select: { name: true, email: true } } },
  });
  const { monthKey } = istKeys(now);
  const used = await db.carePlanUsage.groupBy({
    by: ["subscriptionId"],
    where: { subscriptionId: { in: rows.map((r) => r.id) }, monthKey, counted: true },
    _count: { _all: true },
  });
  const usedBy = new Map(used.map((u) => [u.subscriptionId, u._count._all]));
  return rows.map((r) => ({
    id: r.id,
    patient: r.user.name,
    email: r.user.email,
    plan: r.plan.name,
    status: isPlanLive(r, now) ? r.status : "EXPIRED",
    usedThisMonth: usedBy.get(r.id) ?? 0,
    consultsPerMonth: r.plan.consultsPerMonth,
    members: r.coveredMemberIds.length + 1,
    currentPeriodEnd: r.currentPeriodEnd?.toISOString() ?? null,
    createdAt: r.createdAt.toISOString(),
  }));
}
