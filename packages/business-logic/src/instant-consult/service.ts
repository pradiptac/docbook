import type { Prisma, PrismaClient } from "@docbook/database";
import {
  createInstantConsultSchema,
  endInstantConsultSchema,
  instantConsultSettingsSchema,
  CONSULT_MESSAGE_MAX,
  type InstantConsultSettingsInput,
} from "@docbook/validation";
import { AuthorizationError } from "../authz/permissions";
import { checkoutPublicKey, getPaymentProvider, type PaymentProvider } from "../payments/provider";
import { notifyUser } from "../engagement/inbox";
import { RECORD_MAX_BYTES } from "../engagement/health-record";
import { recordStoreForKey, recordStoreForUpload } from "../storage/record-store";
import {
  PENDING_PAYMENT_TTL_MS,
  consultWriteState,
  followUpWindowEnd,
  getInstantConsultConfig,
  isDoctorInstantOnline,
  resolveInstantFee,
  splitInstantFee,
  type ConsultRole,
} from "./config";
import { formatIstDate } from "../utils/date-format";
import { safeUpload } from "../storage/upload-safety";

const MIN_MS = 60_000;
/** Length recorded on the visit for an instant consult (it never blocks the calendar). */
const INSTANT_VISIT_MIN = 15;

function fail(code: string, message: string, status: number): never {
  throw new AuthorizationError(code, message, status);
}

function parse<T>(schema: { safeParse(v: unknown): { success: true; data: T } | { success: false; error: { issues: Array<{ message: string; path: PropertyKey[] }> } } }, raw: unknown): T {
  const r = schema.safeParse(raw ?? {});
  if (!r.success) {
    const issue = r.error.issues[0];
    fail("VALIDATION_ERROR", issue?.message ?? "Check the form.", 400);
  }
  return r.data;
}

function isUniqueViolation(error: unknown, field?: string): boolean {
  if (!error || typeof error !== "object" || (error as { code?: string }).code !== "P2002") return false;
  if (!field) return true;
  const target = JSON.stringify((error as { meta?: unknown }).meta ?? "");
  return target.includes(field);
}

const doctorName = (d: { displayName: string | null; user: { name: string } }) => d.displayName?.trim() || d.user.name;

/* ---------------- Public price list ---------------- */

export type InstantConsultOption = {
  kind: "concern" | "speciality";
  slug: string;
  name: string;
  hindiName: string | null;
  icon: string | null;
  speciality: { slug: string; name: string };
  feePaise: number;
  doctorsOnline: number;
};

/** Concerns and specialities a patient can consult on now, each with its price. */
export async function listInstantConsultOptions(db: PrismaClient, now = new Date()) {
  const config = await getInstantConsultConfig(db);
  const [specialities, concerns, online] = await Promise.all([
    db.speciality.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: { id: true, slug: true, name: true, instantFeePaise: true },
    }),
    db.healthConcern.findMany({
      where: { isActive: true, kind: "PROBLEM", speciality: { isActive: true } },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: {
        slug: true,
        name: true,
        hindiName: true,
        icon: true,
        instantFeePaise: true,
        speciality: { select: { id: true, slug: true, name: true, instantFeePaise: true } },
      },
    }),
    db.doctorProfile.findMany({
      where: {
        verificationStatus: "APPROVED",
        isDemo: false,
        instantConsultEnabled: true,
        instantOnlineUntil: { gt: now },
      },
      select: {
        instantConsultEnabled: true,
        instantOnlineUntil: true,
        instantStartMin: true,
        instantEndMin: true,
        specialities: { select: { specialityId: true } },
      },
    }),
  ]);
  const onlineBySpeciality = new Map<string, number>();
  for (const d of online) {
    if (!isDoctorInstantOnline(d, now)) continue;
    for (const s of d.specialities) onlineBySpeciality.set(s.specialityId, (onlineBySpeciality.get(s.specialityId) ?? 0) + 1);
  }
  const fee = (concernFeePaise: number | null, specialityFeePaise: number | null) =>
    resolveInstantFee({ concernFeePaise, specialityFeePaise, defaultFeePaise: config.defaultFeePaise });

  const options: InstantConsultOption[] = [
    ...concerns.map((c) => ({
      kind: "concern" as const,
      slug: c.slug,
      name: c.name,
      hindiName: c.hindiName,
      icon: c.icon,
      speciality: { slug: c.speciality.slug, name: c.speciality.name },
      feePaise: fee(c.instantFeePaise, c.speciality.instantFeePaise),
      doctorsOnline: onlineBySpeciality.get(c.speciality.id) ?? 0,
    })),
    ...specialities.map((s) => ({
      kind: "speciality" as const,
      slug: s.slug,
      name: s.name,
      hindiName: null,
      icon: null,
      speciality: { slug: s.slug, name: s.name },
      feePaise: fee(null, s.instantFeePaise),
      doctorsOnline: onlineBySpeciality.get(s.id) ?? 0,
    })),
  ];
  return {
    enabled: config.enabled,
    acceptTimeoutMin: config.acceptTimeoutMin,
    doctorsOnline: online.filter((d) => isDoctorInstantOnline(d, now)).length,
    options,
  };
}

/* ---------------- Patient: create and pay ---------------- */

const OPEN_STATUSES = ["PENDING_PAYMENT", "QUEUED", "ACTIVE"] as const;

/** Releases this patient's unpaid consult once it is older than the payment window. */
async function releaseStaleUnpaid(db: PrismaClient, patientUserId: string, now: Date) {
  await db.instantConsult.updateMany({
    where: {
      patientUserId,
      status: "PENDING_PAYMENT",
      createdAt: { lt: new Date(now.getTime() - PENDING_PAYMENT_TTL_MS) },
    },
    data: { status: "CANCELLED", activeKey: null, cancelReason: "Payment not completed in time." },
  });
}

async function orderFor(
  db: PrismaClient,
  consult: { id: string },
  provider: PaymentProvider,
) {
  const payment = await db.payment.findFirst({
    where: { instantConsultId: consult.id, purpose: "INSTANT_CONSULT" },
    orderBy: { createdAt: "desc" },
  });
  if (!payment) return null;
  return {
    payment: { id: payment.id, status: payment.status, amountPaise: payment.amountPaise },
    order: {
      orderId: payment.providerOrderId ?? payment.id,
      publicKey: checkoutPublicKey(provider),
      amountPaise: payment.amountPaise,
      currency: payment.currency,
      provider: payment.provider,
    },
  };
}

/**
 * Starts an instant consult. The price comes from the admin price list; the
 * patient pays first through the usual checkout (a free price queues at once).
 * One open consult per patient: a unique key on the row enforces it.
 */
export async function createInstantConsult(
  db: PrismaClient,
  patientUserId: string,
  raw: unknown,
  providerIn?: PaymentProvider,
  now = new Date(),
) {
  const input = parse(createInstantConsultSchema, raw);
  // Resolved only when money moves, so a free consult works without a gateway.
  let provider = providerIn;
  const pay = () => (provider ??= getPaymentProvider());
  const config = await getInstantConsultConfig(db);
  if (!config.enabled) fail("INSTANT_CONSULT_OFF", "Instant consults are not available right now.", 409);

  const existing = await db.instantConsult.findUnique({ where: { idempotencyKey: input.idempotencyKey } });
  if (existing) {
    if (existing.patientUserId !== patientUserId) fail("IDEMPOTENCY_CONFLICT", "Idempotency key belongs to another user.", 409);
    const hasPayment = (await db.payment.count({ where: { instantConsultId: existing.id } })) > 0;
    return {
      consult: await getConsultSummary(db, existing.id),
      checkout: hasPayment ? await orderFor(db, existing, pay()) : null,
    };
  }

  let specialityId: string;
  let concernId: string | null = null;
  let feePaise: number;
  if (input.concernSlug) {
    const c = await db.healthConcern.findFirst({
      where: { slug: input.concernSlug, isActive: true },
      include: { speciality: true },
    });
    if (!c || !c.speciality.isActive) fail("CONCERN_NOT_FOUND", "That health concern isn't available.", 404);
    specialityId = c.specialityId;
    concernId = c.id;
    feePaise = resolveInstantFee({
      concernFeePaise: c.instantFeePaise,
      specialityFeePaise: c.speciality.instantFeePaise,
      defaultFeePaise: config.defaultFeePaise,
    });
  } else {
    const s = await db.speciality.findFirst({ where: { slug: input.specialitySlug!, isActive: true } });
    if (!s) fail("SPECIALITY_NOT_FOUND", "That speciality isn't available.", 404);
    specialityId = s.id;
    feePaise = resolveInstantFee({ specialityFeePaise: s.instantFeePaise, defaultFeePaise: config.defaultFeePaise });
  }

  let familyMemberId: string | null = null;
  if (input.familyMemberId) {
    const { assertFamilyMemberOwned } = await import("../patients/family");
    familyMemberId = (await assertFamilyMemberOwned(db, patientUserId, input.familyMemberId)).id;
  }

  await releaseStaleUnpaid(db, patientUserId, now);
  let split = splitInstantFee(feePaise, config.doctorSharePct);

  // Care plan: inside the allowance the patient pays nothing and the doctor is
  // paid the plan rate from the pool. Checked here for a clear error, then
  // counted under the plan's lock when the consult row is written.
  let coverage: Awaited<ReturnType<typeof import("../offers/care-plans").assertCarePlanCovers>> | null = null;
  if (input.useCarePlan && feePaise > 0) {
    const { assertCarePlanCovers } = await import("../offers/care-plans");
    const self = familyMemberId
      ? await db.patientFamilyMember.findFirst({ where: { patientProfile: { userId: patientUserId }, relationship: "SELF" }, select: { id: true } })
      : null;
    coverage = await assertCarePlanCovers(db, { userId: patientUserId, specialityId, familyMemberId, selfMemberId: self?.id ?? null }, now);
    split = { doctorSharePaise: coverage.payoutPaise, platformFeePaise: 0 };
  }

  // Coupon and referral credit (paid consults only).
  let offers: Awaited<ReturnType<typeof import("../offers/checkout").resolveOffers>> | null = null;
  if (!coverage && feePaise > 0 && (input.couponCode || input.useCredit)) {
    const { resolveOffers } = await import("../offers/checkout");
    offers = await resolveOffers(
      db,
      patientUserId,
      {
        listPaise: feePaise,
        target: { kind: "instant_consult", doctorProfileId: null, specialityIds: [specialityId] },
        couponCode: input.couponCode,
        useCredit: input.useCredit,
      },
      now,
    );
  }
  const payablePaise = offers ? offers.price.payablePaise : feePaise;
  const free = feePaise <= 0 || coverage != null;
  // Fail before the consult row exists if a paid consult can't be checked out.
  if (!free) pay();

  let consult;
  try {
    const data = {
      patientUserId,
      familyMemberId,
      specialityId,
      concernId,
      symptoms: input.symptoms,
      status: free ? ("QUEUED" as const) : ("PENDING_PAYMENT" as const),
      feePaise,
      doctorSharePaise: split.doctorSharePaise,
      platformFeePaise: split.platformFeePaise,
      activeKey: patientUserId,
      idempotencyKey: input.idempotencyKey,
      carePlanSubscriptionId: coverage?.subscriptionId ?? null,
      ...(free ? { queuedAt: now, expiresAt: new Date(now.getTime() + config.acceptTimeoutMin * MIN_MS) } : {}),
    };
    if (coverage) {
      const { reserveCarePlanUse } = await import("../offers/care-plans");
      const cov = coverage;
      consult = await db.$transaction(async (tx) => {
        const row = await tx.instantConsult.create({ data });
        await reserveCarePlanUse(tx, { subscriptionId: cov.subscriptionId, consultId: row.id, familyMemberId }, now);
        return row;
      });
    } else {
      consult = await db.instantConsult.create({ data });
    }
  } catch (error) {
    if (isUniqueViolation(error, "activeKey")) {
      const open = await db.instantConsult.findFirst({
        where: { patientUserId, status: { in: [...OPEN_STATUSES] } },
        select: { id: true },
      });
      throw Object.assign(
        new AuthorizationError("CONSULT_ALREADY_OPEN", "You already have an open consult. Finish or cancel it first.", 409),
        { consultId: open?.id ?? null },
      );
    }
    throw error;
  }

  await db.auditLog.create({
    data: {
      actorId: patientUserId,
      action: "instant_consult.created",
      entityType: "instant_consult",
      entityId: consult.id,
      metadata: { feePaise, specialityId, concernId, carePlan: Boolean(coverage), payablePaise },
    },
  });

  if (free) {
    await announceToDoctors(db, consult.id, now);
    return { consult: await getConsultSummary(db, consult.id), checkout: null };
  }

  const consultId = consult.id;
  let payment;
  let order;
  try {
    order = await pay().createOrder({
      amountPaise: payablePaise,
      currency: "INR",
      receipt: `ic_${consultId}`.slice(0, 40),
      notes: { instantConsultId: consultId, purpose: "INSTANT_CONSULT" },
    });
    const o = order;
    const create = async (tx: Prisma.TransactionClient) => {
      const p = await tx.payment.create({
        data: {
          provider: o.provider,
          providerOrderId: o.orderId,
          amountPaise: payablePaise,
          platformFeePaise: split.platformFeePaise,
          discountPaise: offers?.price.discountPaise ?? 0,
          creditPaise: offers?.price.creditPaise ?? 0,
          couponCode: offers?.coupon?.code ?? null,
          currency: o.currency,
          status: "PENDING",
          purpose: "INSTANT_CONSULT",
          idempotencyKey: `ic-${consultId}`,
          payerUserId: patientUserId,
          instantConsultId: consultId,
          metadata: {
            receipt: o.orderId,
            doctorSharePaise: split.doctorSharePaise,
            platformFeePaise: split.platformFeePaise,
            listPaise: feePaise,
            discountPaise: offers?.price.discountPaise ?? 0,
            creditPaise: offers?.price.creditPaise ?? 0,
            taxPaise: offers?.price.taxPaise ?? null,
          },
        },
      });
      if (offers) {
        const { commitOffers } = await import("../offers/checkout");
        await commitOffers(tx, { userId: patientUserId, paymentId: p.id, offers }, now);
      }
      return p;
    };
    payment = offers ? await db.$transaction(create) : await create(db as unknown as Prisma.TransactionClient);
  } catch (error) {
    // The coupon ran out (or the gateway failed) between the check and the
    // order: release the consult so the patient can start again.
    await db.instantConsult.updateMany({
      where: { id: consultId, status: "PENDING_PAYMENT" },
      data: { status: "CANCELLED", activeKey: null, cancelReason: "Checkout failed." },
    });
    throw error;
  }
  return {
    consult: await getConsultSummary(db, consult.id),
    checkout: {
      payment: { id: payment.id, status: payment.status, amountPaise: payment.amountPaise },
      order: {
        orderId: order.orderId,
        publicKey: order.publicKey,
        amountPaise: order.amountPaise,
        currency: order.currency,
        provider: order.provider,
      },
    },
  };
}

/**
 * Payment webhook step for INSTANT_CONSULT payments: the consult joins the
 * queue with its accept deadline. A capture that arrives after the patient
 * cancelled (or the unpaid consult was released) is refunded in full.
 */
export async function markInstantConsultPaid(
  db: PrismaClient,
  payment: {
    id: string;
    instantConsultId: string | null;
    amountPaise: number;
    payerUserId: string;
    discountPaise?: number;
    creditPaise?: number;
    couponCode?: string | null;
  },
  providerPaymentId: string,
  provider: PaymentProvider,
  now = new Date(),
) {
  await db.payment.update({
    where: { id: payment.id },
    data: { status: "PAID", providerPaymentId, paidAt: now },
  });
  const { issueInvoice } = await import("../payments/service");
  const { offerLineDescription, onOfferPaymentCaptured } = await import("../offers/checkout");
  await onOfferPaymentCaptured(db, payment.id, now);
  await issueInvoice(db, payment.id, {
    amountPaise: payment.amountPaise,
    currency: "INR",
    lineDescription: offerLineDescription("Instant online consultation", {
      discountPaise: payment.discountPaise ?? 0,
      creditPaise: payment.creditPaise ?? 0,
      couponCode: payment.couponCode ?? null,
    }),
  });
  if (!payment.instantConsultId) return;
  const config = await getInstantConsultConfig(db);
  const queued = await db.instantConsult.updateMany({
    where: { id: payment.instantConsultId, status: "PENDING_PAYMENT" },
    data: {
      status: "QUEUED",
      queuedAt: now,
      expiresAt: new Date(now.getTime() + config.acceptTimeoutMin * MIN_MS),
    },
  });
  if (queued.count === 1) {
    await announceToDoctors(db, payment.instantConsultId, now);
    return;
  }
  const consult = await db.instantConsult.findUnique({ where: { id: payment.instantConsultId } });
  if (consult && (consult.status === "CANCELLED" || consult.status === "EXPIRED")) {
    await refundConsult(db, consult.id, payment.payerUserId, "Payment arrived after the consult was closed.", provider);
  }
}

async function refundConsult(
  db: PrismaClient,
  consultId: string,
  actorUserId: string | null,
  reason: string,
  provider?: PaymentProvider,
) {
  const { refundHeldPayments } = await import("../appointments/changes");
  const { outcome } = await refundHeldPayments(
    db,
    { instantConsultId: consultId },
    100,
    actorUserId,
    reason,
    { instantConsultId: consultId },
    provider,
  );
  await db.auditLog.create({
    data: {
      actorId: actorUserId,
      action: "instant_consult.refunded",
      entityType: "instant_consult",
      entityId: consultId,
      metadata: { refundedPaise: outcome.refundedPaise, pending: outcome.pending, failed: outcome.failed, reason },
    },
  });
  return outcome;
}

/** Push + inbox to every online doctor who can take this consult. */
async function announceToDoctors(db: PrismaClient, consultId: string, now: Date) {
  const c = await db.instantConsult.findUnique({
    where: { id: consultId },
    select: { specialityId: true, feePaise: true, patientUserId: true, concern: { select: { name: true } }, speciality: { select: { name: true } } },
  });
  if (!c) return;
  const doctors = await db.doctorProfile.findMany({
    where: {
      verificationStatus: "APPROVED",
      instantConsultEnabled: true,
      instantOnlineUntil: { gt: now },
      specialities: { some: { specialityId: c.specialityId } },
      userId: { not: c.patientUserId },
      OR: [{ instantFeePaise: null }, { instantFeePaise: { lte: c.feePaise } }],
    },
    select: { userId: true, instantConsultEnabled: true, instantOnlineUntil: true, instantStartMin: true, instantEndMin: true },
    take: 50,
  });
  const topic = c.concern?.name ?? c.speciality.name;
  await Promise.all(
    doctors
      .filter((d) => isDoctorInstantOnline(d, now))
      .map((d) =>
        notifyUser(
          db,
          {
            userId: d.userId,
            kind: "consult",
            title: `New instant consult: ${topic}`,
            body: `₹${Math.round(c.feePaise / 100)} · accept it from your instant consult queue.`,
            href: "/doctor/instant",
          },
          { now },
        ),
      ),
  );
}

/** Patient cancels before a doctor accepts; a paid consult is refunded in full. */
export async function cancelInstantConsult(
  db: PrismaClient,
  patientUserId: string,
  consultId: string,
  provider?: PaymentProvider,
) {
  const c = await db.instantConsult.findUnique({ where: { id: consultId } });
  if (!c || c.patientUserId !== patientUserId) fail("NOT_FOUND", "Consult not found.", 404);
  const claimed = await db.instantConsult.updateMany({
    where: { id: c.id, status: { in: ["PENDING_PAYMENT", "QUEUED"] } },
    data: { status: "CANCELLED", activeKey: null, cancelReason: "Cancelled by the patient." },
  });
  if (claimed.count !== 1) fail("INVALID_STATE", "A doctor has already joined, so this consult can't be cancelled.", 409);
  if (c.carePlanSubscriptionId) {
    const { releaseCarePlanUse } = await import("../offers/care-plans");
    await releaseCarePlanUse(db, c.id);
  }
  if (c.status === "QUEUED") {
    await refundConsult(db, c.id, patientUserId, "Patient cancelled before a doctor joined.", provider);
  }
  return getConsultSummary(db, c.id);
}

/* ---------------- Timeout sweep ---------------- */

/**
 * Worker step (every minute, plus lazily on queue reads): paid consults no
 * doctor accepted in time are closed, refunded in full and the patient gets
 * an apology. Unpaid consults past the payment window are released.
 */
export async function expireInstantConsults(
  db: PrismaClient,
  now = new Date(),
  provider?: PaymentProvider,
): Promise<{ expired: number; released: number }> {
  const released = await db.instantConsult.updateMany({
    where: { status: "PENDING_PAYMENT", createdAt: { lt: new Date(now.getTime() - PENDING_PAYMENT_TTL_MS) } },
    data: { status: "CANCELLED", activeKey: null, cancelReason: "Payment not completed in time." },
  });
  const due = await db.instantConsult.findMany({
    where: { status: "QUEUED", expiresAt: { lt: now } },
    select: { id: true, patientUserId: true, carePlanSubscriptionId: true },
    take: 100,
  });
  let expired = 0;
  for (const c of due) {
    // Claim first, so a doctor accepting at this instant and the sweep can't both win.
    const claimed = await db.instantConsult.updateMany({
      where: { id: c.id, status: "QUEUED", expiresAt: { lt: now } },
      data: { status: "EXPIRED", activeKey: null, endedAt: now, cancelReason: "No doctor was available in time." },
    });
    if (claimed.count !== 1) continue;
    expired += 1;
    let planUse = false;
    if (c.carePlanSubscriptionId) {
      const { releaseCarePlanUse } = await import("../offers/care-plans");
      planUse = await releaseCarePlanUse(db, c.id, now);
    }
    const outcome = await refundConsult(db, c.id, null, "No doctor accepted in time.", provider);
    await notifyUser(
      db,
      {
        userId: c.patientUserId,
        kind: "consult",
        title: "Sorry, no doctor was free in time",
        body:
          outcome.refundedPaise > 0
            ? `We've started a full refund of ₹${Math.round(outcome.refundedPaise / 100)}. Please try again in a little while or book a visit.`
            : planUse
              ? "This consult wasn't counted against your care plan. Please try again in a little while."
              : "Please try again in a little while or book a visit.",
        href: `/patient/consults/${c.id}`,
      },
      { now },
    );
  }
  return { expired, released: released.count };
}

/* ---------------- Doctor: queue, accept ---------------- */

async function doctorForUser(db: PrismaClient, userId: string) {
  const d = await db.doctorProfile.findUnique({
    where: { userId },
    select: {
      id: true,
      userId: true,
      slug: true,
      displayName: true,
      verificationStatus: true,
      instantConsultEnabled: true,
      instantOnlineUntil: true,
      instantStartMin: true,
      instantEndMin: true,
      instantFeePaise: true,
      followUpFreeDays: true,
      offersTelemedicine: true,
      user: { select: { name: true } },
      specialities: { select: { specialityId: true, speciality: { select: { name: true } } } },
    },
  });
  if (!d) fail("DOCTOR_NOT_FOUND", "Doctor profile not found.", 404);
  return d;
}

function settingsDto(d: Awaited<ReturnType<typeof doctorForUser>>, now: Date) {
  return {
    enabled: d.instantConsultEnabled,
    online: isDoctorInstantOnline(d, now),
    onlineUntil: d.instantOnlineUntil && d.instantOnlineUntil > now ? d.instantOnlineUntil.toISOString() : null,
    startMin: d.instantStartMin,
    endMin: d.instantEndMin,
    minFeePaise: d.instantFeePaise,
    followUpFreeDays: d.followUpFreeDays,
    approved: d.verificationStatus === "APPROVED",
    specialities: d.specialities.map((s) => s.speciality.name),
  };
}

export type InstantConsultSettings = ReturnType<typeof settingsDto>;

export async function getInstantConsultSettings(db: PrismaClient, doctorUserId: string, now = new Date()) {
  return settingsDto(await doctorForUser(db, doctorUserId), now);
}

/** Opt in/out, go online for N hours, daily hours, minimum price, free follow-up days. */
export async function updateInstantConsultSettings(
  db: PrismaClient,
  doctorUserId: string,
  raw: unknown,
  now = new Date(),
) {
  const input: InstantConsultSettingsInput = parse(instantConsultSettingsSchema, raw);
  const d = await doctorForUser(db, doctorUserId);
  const data: Prisma.DoctorProfileUpdateInput = {};
  if (input.enabled !== undefined) {
    data.instantConsultEnabled = input.enabled;
    if (!input.enabled) data.instantOnlineUntil = null;
  }
  if (input.onlineHours !== undefined) {
    const enabled = input.enabled ?? d.instantConsultEnabled;
    if (input.onlineHours > 0) {
      if (!enabled) fail("INSTANT_CONSULT_OFF", "Turn on instant consults first.", 409);
      if (d.verificationStatus !== "APPROVED") fail("NOT_APPROVED", "Your profile must be approved before you go online.", 409);
      if (!d.specialities.length) fail("NO_SPECIALITY", "Add a speciality to your profile first.", 409);
    }
    data.instantOnlineUntil = input.onlineHours > 0 ? new Date(now.getTime() + input.onlineHours * 3_600_000) : null;
  }
  if (input.startMin !== undefined) data.instantStartMin = input.startMin;
  if (input.endMin !== undefined) data.instantEndMin = input.endMin;
  if (input.minFeePaise !== undefined) data.instantFeePaise = input.minFeePaise;
  if (input.followUpFreeDays !== undefined) data.followUpFreeDays = input.followUpFreeDays;
  await db.doctorProfile.update({ where: { id: d.id }, data });
  return getInstantConsultSettings(db, doctorUserId, now);
}

const queueSelect = {
  id: true,
  status: true,
  symptoms: true,
  feePaise: true,
  doctorSharePaise: true,
  queuedAt: true,
  expiresAt: true,
  acceptedAt: true,
  endedAt: true,
  followUpUntil: true,
  createdAt: true,
  speciality: { select: { name: true, slug: true } },
  concern: { select: { name: true, slug: true } },
  patient: { select: { name: true } },
  familyMember: { select: { fullName: true, relationship: true } },
  messages: { orderBy: { createdAt: "desc" as const }, take: 1, select: { body: true, kind: true, fromDoctor: true, createdAt: true } },
} satisfies Prisma.InstantConsultSelect;

type QueueRow = Prisma.InstantConsultGetPayload<{ select: typeof queueSelect }>;

function queueItem(r: QueueRow, opts: { unread?: number; revealName: boolean }) {
  return {
    id: r.id,
    status: r.status,
    topic: r.concern?.name ?? r.speciality.name,
    speciality: r.speciality.name,
    symptoms: r.symptoms,
    feePaise: r.feePaise,
    doctorSharePaise: r.doctorSharePaise,
    // Patients stay anonymous in the open queue: first name only.
    patientName: opts.revealName
      ? r.familyMember?.fullName ?? r.patient.name
      : (r.familyMember?.fullName ?? r.patient.name).split(/\s+/)[0] ?? "Patient",
    forFamily: Boolean(r.familyMember),
    queuedAt: r.queuedAt?.toISOString() ?? null,
    expiresAt: r.expiresAt?.toISOString() ?? null,
    acceptedAt: r.acceptedAt?.toISOString() ?? null,
    endedAt: r.endedAt?.toISOString() ?? null,
    followUpUntil: r.followUpUntil?.toISOString() ?? null,
    lastMessage: r.messages[0]
      ? {
          body: r.messages[0].kind === "file" ? "Attachment" : (r.messages[0].body ?? "").slice(0, 120),
          fromDoctor: r.messages[0].fromDoctor,
          at: r.messages[0].createdAt.toISOString(),
        }
      : null,
    unread: opts.unread ?? 0,
  };
}

export type InstantQueueItem = ReturnType<typeof queueItem>;

/** Doctor dashboard: settings, open requests they can take, their active and follow-up chats. */
export async function getDoctorInstantQueue(db: PrismaClient, doctorUserId: string, now = new Date()) {
  await expireInstantConsults(db, now).catch(() => undefined);
  const d = await doctorForUser(db, doctorUserId);
  const specialityIds = d.specialities.map((s) => s.specialityId);
  const [open, mine] = await Promise.all([
    d.instantConsultEnabled && specialityIds.length
      ? db.instantConsult.findMany({
          where: {
            status: "QUEUED",
            expiresAt: { gt: now },
            specialityId: { in: specialityIds },
            patientUserId: { not: d.userId },
            ...(d.instantFeePaise != null ? { feePaise: { gte: d.instantFeePaise } } : {}),
          },
          orderBy: { queuedAt: "asc" },
          take: 50,
          select: queueSelect,
        })
      : Promise.resolve([] as QueueRow[]),
    db.instantConsult.findMany({
      where: {
        doctorProfileId: d.id,
        OR: [{ status: "ACTIVE" }, { status: "COMPLETED", followUpUntil: { gt: now } }],
      },
      orderBy: { acceptedAt: "desc" },
      take: 50,
      select: queueSelect,
    }),
  ]);
  const unread = mine.length
    ? await db.consultMessage.groupBy({
        by: ["consultId"],
        where: { consultId: { in: mine.map((m) => m.id) }, fromDoctor: false, readAt: null, kind: { not: "system" } },
        _count: { _all: true },
      })
    : [];
  const unreadMap = new Map(unread.map((u) => [u.consultId, u._count._all]));
  return {
    settings: settingsDto(d, now),
    queue: open.map((r) => queueItem(r, { revealName: false })),
    active: mine.filter((r) => r.status === "ACTIVE").map((r) => queueItem(r, { revealName: true, unread: unreadMap.get(r.id) })),
    followUps: mine.filter((r) => r.status === "COMPLETED").map((r) => queueItem(r, { revealName: true, unread: unreadMap.get(r.id) })),
  };
}

/**
 * First matching online doctor wins. The claim is a single conditional update
 * (status QUEUED and not past the deadline), so two doctors accepting at once
 * can't both succeed. Accepting opens an INSTANT video-capable visit that the
 * prescription and health-record tools already understand.
 */
export async function acceptInstantConsult(
  db: PrismaClient,
  doctorUserId: string,
  consultId: string,
  now = new Date(),
) {
  const d = await doctorForUser(db, doctorUserId);
  if (d.verificationStatus !== "APPROVED") fail("NOT_APPROVED", "Your profile must be approved to take consults.", 403);
  if (!isDoctorInstantOnline(d, now)) fail("NOT_ONLINE", "Go online for instant consults first.", 409);
  const c = await db.instantConsult.findUnique({
    where: { id: consultId },
    select: {
      id: true,
      specialityId: true,
      patientUserId: true,
      familyMemberId: true,
      feePaise: true,
      platformFeePaise: true,
      doctorSharePaise: true,
      status: true,
      carePlanSubscriptionId: true,
    },
  });
  if (!c) fail("NOT_FOUND", "Consult not found.", 404);
  if (!d.specialities.some((s) => s.specialityId === c.specialityId)) {
    fail("NOT_YOUR_SPECIALITY", "This consult is for another speciality.", 403);
  }
  if (c.patientUserId === d.userId) fail("SELF_CONSULT", "You can't take your own consult.", 400);
  if (d.instantFeePaise != null && c.feePaise < d.instantFeePaise) fail("BELOW_MIN_FEE", "This consult is below your minimum price.", 409);

  const appointmentId = await db.$transaction(async (tx) => {
    const claimed = await tx.instantConsult.updateMany({
      where: { id: c.id, status: "QUEUED", expiresAt: { gt: now } },
      data: { status: "ACTIVE", doctorProfileId: d.id, acceptedAt: now },
    });
    if (claimed.count !== 1) {
      fail("ALREADY_TAKEN", "Another doctor has already taken this consult, or it has closed.", 409);
    }
    const appt = await tx.appointment.create({
      data: {
        doctorProfileId: d.id,
        patientUserId: c.patientUserId,
        familyMemberId: c.familyMemberId,
        startsAt: now,
        endsAt: new Date(now.getTime() + INSTANT_VISIT_MIN * MIN_MS),
        status: "IN_CONSULTATION",
        source: "INSTANT",
        modality: "TELEMEDICINE",
        paymentStatus: c.feePaise > 0 && !c.carePlanSubscriptionId ? "PAID" : "NOT_REQUIRED",
        feePaise: c.carePlanSubscriptionId ? 0 : c.feePaise,
        platformFeePaise: c.platformFeePaise,
        confirmedAt: now,
        idempotencyKey: `instant-${c.id}`,
        statusHistory: {
          create: { fromStatus: null, toStatus: "IN_CONSULTATION", actorId: doctorUserId, metadata: { via: "instant_consult" } },
        },
      },
      select: { id: true },
    });
    await tx.instantConsult.update({ where: { id: c.id }, data: { appointmentId: appt.id } });
    if (c.carePlanSubscriptionId) {
      // Covered by the patient's plan: the pool owes this doctor the plan rate.
      const { accrueCarePlanPayout } = await import("../offers/care-plans");
      await accrueCarePlanPayout(tx, {
        subscriptionId: c.carePlanSubscriptionId,
        consultId: c.id,
        doctorProfileId: d.id,
        amountPaise: c.doctorSharePaise,
      });
    }
    await tx.payment.updateMany({ where: { instantConsultId: c.id }, data: { appointmentId: appt.id } });
    await tx.consultMessage.create({
      data: { consultId: c.id, kind: "system", body: `${doctorName(d)} joined the consult.` },
    });
    await tx.auditLog.create({
      data: {
        actorId: doctorUserId,
        action: "instant_consult.accepted",
        entityType: "instant_consult",
        entityId: c.id,
        metadata: { appointmentId: appt.id },
      },
    });
    return appt.id;
  });

  await notifyUser(
    db,
    {
      userId: c.patientUserId,
      kind: "consult",
      title: `${doctorName(d)} accepted your consult`,
      body: "Your doctor is ready. Open the chat to start.",
      href: `/patient/consults/${c.id}`,
    },
    { now },
  );
  return { id: c.id, appointmentId };
}

/* ---------------- Room ---------------- */

async function loadForUser(db: PrismaClient, userId: string, consultId: string) {
  const c = await db.instantConsult.findUnique({
    where: { id: consultId },
    include: {
      speciality: { select: { name: true, slug: true } },
      concern: { select: { name: true, slug: true } },
      patient: { select: { name: true } },
      familyMember: { select: { fullName: true, relationship: true, dateOfBirth: true } },
      doctor: {
        select: {
          id: true,
          userId: true,
          slug: true,
          displayName: true,
          photoObjectKey: true,
          yearsExperience: true,
          followUpFreeDays: true,
          user: { select: { name: true } },
        },
      },
      appointment: {
        select: {
          id: true,
          status: true,
          videoRoomId: true,
          videoJoinUrl: true,
          prescription: { select: { id: true, notes: true, items: { orderBy: { sortOrder: "asc" } } } },
        },
      },
    },
  });
  if (!c) fail("NOT_FOUND", "Consult not found.", 404);
  let role: ConsultRole | null = null;
  if (c.patientUserId === userId) role = "patient";
  else if (c.doctor?.userId === userId) role = "doctor";
  else {
    const admin = await db.userRole.findFirst({ where: { userId, role: "SUPER_ADMIN" }, select: { id: true } });
    if (admin) role = "admin";
  }
  // Same answer for "missing" and "not yours", so ids can't be probed.
  if (!role) fail("NOT_FOUND", "Consult not found.", 404);
  return { c, role };
}

/** Only the patient, the assigned doctor or a Super Admin. Throws 404 otherwise. */
export async function assertConsultParticipant(db: PrismaClient, userId: string, consultId: string) {
  const { role } = await loadForUser(db, userId, consultId);
  return role;
}

function messageDto(consultId: string, m: {
  id: string;
  kind: string;
  fromDoctor: boolean;
  body: string | null;
  fileName: string | null;
  contentType: string | null;
  sizeBytes: number | null;
  readAt: Date | null;
  createdAt: Date;
}) {
  return {
    id: m.id,
    kind: m.kind as "text" | "file" | "system",
    fromDoctor: m.fromDoctor,
    body: m.body,
    file:
      m.kind === "file"
        ? {
            name: m.fileName ?? "file",
            contentType: m.contentType ?? "application/octet-stream",
            sizeBytes: m.sizeBytes ?? 0,
            url: `/api/v1/consults/${consultId}/attachments/${m.id}`,
          }
        : null,
    read: Boolean(m.readAt),
    at: m.createdAt.toISOString(),
  };
}

export type ConsultMessageDto = ReturnType<typeof messageDto>;

/** Full room state; reading it marks the other side's messages read. Poll it every few seconds. */
export async function getConsultRoom(db: PrismaClient, userId: string, consultId: string, now = new Date()) {
  if ((await db.instantConsult.count({ where: { id: consultId, status: "QUEUED", expiresAt: { lt: now } } })) > 0) {
    await expireInstantConsults(db, now).catch(() => undefined);
  }
  const { c, role } = await loadForUser(db, userId, consultId);
  const messages = await db.consultMessage.findMany({
    where: { consultId: c.id },
    orderBy: { createdAt: "asc" },
    take: 500,
  });
  if (role !== "admin") {
    await db.consultMessage.updateMany({
      where: { consultId: c.id, fromDoctor: role === "patient", readAt: null, kind: { not: "system" } },
      data: { readAt: now },
    });
  }
  const write = consultWriteState(c, role, now);
  const payment = await db.payment.findFirst({
    where: { instantConsultId: c.id },
    orderBy: { createdAt: "desc" },
    select: { id: true, status: true, refunds: { select: { amountPaise: true, status: true } } },
  });
  const patientName = c.familyMember?.fullName ?? c.patient.name;
  return {
    id: c.id,
    role,
    status: c.status,
    topic: c.concern?.name ?? c.speciality.name,
    speciality: c.speciality,
    concern: c.concern,
    symptoms: c.symptoms,
    feePaise: c.feePaise,
    patientName: role === "doctor" || role === "admin" || role === "patient" ? patientName : null,
    forFamily: c.familyMember ? { name: c.familyMember.fullName, relationship: c.familyMember.relationship } : null,
    doctor: c.doctor
      ? {
          slug: c.doctor.slug,
          name: doctorName(c.doctor),
          yearsExperience: c.doctor.yearsExperience,
          photoUrl: c.doctor.photoObjectKey ? `/api/v1/doctors/${c.doctor.slug}/photo` : null,
        }
      : null,
    queuedAt: c.queuedAt?.toISOString() ?? null,
    expiresAt: c.expiresAt?.toISOString() ?? null,
    acceptedAt: c.acceptedAt?.toISOString() ?? null,
    endedAt: c.endedAt?.toISOString() ?? null,
    followUpUntil: c.followUpUntil?.toISOString() ?? null,
    followUpOpen: Boolean(c.status === "COMPLETED" && c.followUpUntil && c.followUpUntil > now),
    summary: c.summary,
    cancelReason: c.cancelReason,
    appointmentId: c.appointment?.id ?? null,
    call: c.appointment?.videoRoomId && c.status === "ACTIVE" ? { active: true } : null,
    prescription: c.appointment?.prescription
      ? {
          id: c.appointment.prescription.id,
          notes: c.appointment.prescription.notes,
          items: c.appointment.prescription.items.map((i) => ({
            medicineName: i.medicineName,
            dosage: i.dosage,
            frequency: i.frequency,
            duration: i.duration,
            instructions: i.instructions,
          })),
        }
      : null,
    payment: payment
      ? {
          id: payment.id,
          status: payment.status,
          refundedPaise: payment.refunds.filter((r) => r.status !== "FAILED").reduce((s, r) => s + r.amountPaise, 0),
        }
      : null,
    canWrite: write.canWrite,
    writeReason: write.reason,
    canCancel: role === "patient" && (c.status === "PENDING_PAYMENT" || c.status === "QUEUED"),
    canEnd: role === "doctor" && c.status === "ACTIVE",
    messages: messages.map((m) => messageDto(c.id, m)),
  };
}

export type ConsultRoomDto = Awaited<ReturnType<typeof getConsultRoom>>;

async function notifyOtherSide(
  db: PrismaClient,
  c: { id: string; patientUserId: string; doctor: { userId: string; displayName: string | null; user: { name: string } } | null; patient: { name: string } },
  fromRole: ConsultRole,
  preview: string,
) {
  if (fromRole === "doctor") {
    await notifyUser(db, {
      userId: c.patientUserId,
      kind: "consult",
      title: `${c.doctor ? doctorName(c.doctor) : "Your doctor"} replied`,
      body: preview.slice(0, 140),
      href: `/patient/consults/${c.id}`,
    });
  } else if (c.doctor) {
    await notifyUser(db, {
      userId: c.doctor.userId,
      kind: "consult",
      title: `Message from ${c.patient.name}`,
      body: preview.slice(0, 140),
      href: `/doctor/instant/${c.id}`,
    });
  }
}

/** Text message from the patient or the assigned doctor, when the room is open for them. */
export async function postConsultMessage(
  db: PrismaClient,
  userId: string,
  consultId: string,
  bodyIn: unknown,
  now = new Date(),
) {
  const body = typeof bodyIn === "string" ? bodyIn.trim().slice(0, CONSULT_MESSAGE_MAX) : "";
  if (!body) fail("VALIDATION_ERROR", "Write a message first.", 400);
  const { c, role } = await loadForUser(db, userId, consultId);
  const write = consultWriteState(c, role, now);
  if (!write.canWrite) fail("FORBIDDEN", writeBlockedMessage(write.reason), 403);
  await db.consultMessage.create({
    data: { consultId: c.id, senderUserId: userId, fromDoctor: role === "doctor", kind: "text", body },
  });
  await notifyOtherSide(db, c, role, body);
  return getConsultRoom(db, userId, consultId, now);
}

function writeBlockedMessage(reason: string | null): string {
  switch (reason) {
    case "waiting_doctor":
      return "Accept the consult first.";
    case "not_paid":
      return "Complete the payment to start the chat.";
    case "follow_up_closed":
      return "The free follow-up window has closed. Please book a visit.";
    case "read_only":
      return "Admins can read this consult but not write in it.";
    default:
      return "This consult is closed.";
  }
}

/** Image or PDF in the chat. Same checks and storage as health-record uploads. */
export async function postConsultAttachment(
  db: PrismaClient,
  userId: string,
  consultId: string,
  file: { body: Buffer; fileName: string },
  now = new Date(),
) {
  const { c, role } = await loadForUser(db, userId, consultId);
  const write = consultWriteState(c, role, now);
  if (!write.canWrite) fail("FORBIDDEN", writeBlockedMessage(write.reason), 403);
  if (file.body.byteLength > RECORD_MAX_BYTES) fail("FILE_TOO_LARGE", "Files can be up to 10 MB.", 413);
  const { body: safeBody, contentType } = await safeUpload(file);
  const { store, folder } = await recordStoreForUpload(db, "other");
  const fileName = file.fileName.replace(/[^\w.\- ]+/g, "_").slice(-80) || "attachment";
  const stored = await store.put({
    folder: `${folder}/consults/${c.id}`,
    fileName,
    contentType,
    body: safeBody,
  });
  await db.consultMessage.create({
    data: {
      consultId: c.id,
      senderUserId: userId,
      fromDoctor: role === "doctor",
      kind: "file",
      objectKey: stored.objectKey,
      fileName,
      contentType,
      sizeBytes: stored.sizeBytes,
    },
  });
  await notifyOtherSide(db, c, role, `Sent a file: ${fileName}`);
  return getConsultRoom(db, userId, consultId, now);
}

/** Streams an attachment to a participant (or admin). */
export async function readConsultAttachment(db: PrismaClient, userId: string, consultId: string, messageId: string) {
  await loadForUser(db, userId, consultId);
  const m = await db.consultMessage.findFirst({ where: { id: messageId, consultId, kind: "file" } });
  if (!m?.objectKey) fail("NOT_FOUND", "File not found.", 404);
  const body = await (await recordStoreForKey(db, m.objectKey)).get(m.objectKey);
  return { body, contentType: m.contentType ?? "application/octet-stream", fileName: m.fileName ?? "file" };
}

/** Doctor upgrades the chat to an audio or video call (existing telemedicine room). */
export async function startConsultCall(
  db: PrismaClient,
  doctorUserId: string,
  consultId: string,
  mode: "audio" | "video" = "video",
) {
  const { c, role } = await loadForUser(db, doctorUserId, consultId);
  if (role !== "doctor") fail("FORBIDDEN", "Only the doctor can start a call.", 403);
  if (c.status !== "ACTIVE" || !c.appointment) fail("INVALID_STATE", "Calls are available while the consult is active.", 409);
  const { joinVideoConsult } = await import("../telemedicine/service");
  const { appointment, accessToken } = await joinVideoConsult(db, doctorUserId, c.appointment.id);
  if (!c.appointment.videoRoomId) {
    await db.consultMessage.create({
      data: {
        consultId: c.id,
        kind: "system",
        body: mode === "audio" ? "The doctor started an audio call. Tap Join call." : "The doctor started a video call. Tap Join call.",
      },
    });
    await notifyOtherSide(db, c, "doctor", mode === "audio" ? "Audio call started. Tap to join." : "Video call started. Tap to join.");
  }
  return {
    appointmentId: appointment.id,
    joinUrl: appointment.videoJoinUrl,
    roomId: appointment.videoRoomId,
    accessToken: accessToken ?? null,
  };
}

/**
 * Doctor ends the consult with a summary and an optional prescription. The
 * visit is completed (so it appears in the patient's health record with the
 * summary as its note) and the free follow-up window opens.
 */
export async function endInstantConsult(
  db: PrismaClient,
  doctorUserId: string,
  consultId: string,
  raw: unknown,
  now = new Date(),
) {
  const input = parse(endInstantConsultSchema, raw);
  const { c, role } = await loadForUser(db, doctorUserId, consultId);
  if (role !== "doctor" || !c.doctor) fail("FORBIDDEN", "Only the assigned doctor can end this consult.", 403);
  if (c.status !== "ACTIVE" || !c.appointment) fail("INVALID_STATE", "This consult is not active.", 409);
  const appointmentId = c.appointment.id;

  if (input.items.length && !c.appointment.prescription) {
    const { createPrescription } = await import("../prescriptions/service");
    await createPrescription(db, doctorUserId, {
      appointmentId,
      notes: input.advice ?? undefined,
      items: input.items,
    });
  }
  await db.visitNote.upsert({
    where: { appointmentId },
    create: {
      appointmentId,
      authorUserId: doctorUserId,
      chiefComplaint: [c.concern?.name ?? c.speciality.name, c.symptoms].filter(Boolean).join(": ").slice(0, 2000) || null,
      assessment: input.summary,
      plan: input.advice,
    },
    update: { assessment: input.summary, plan: input.advice },
  });

  const followUpUntil = followUpWindowEnd(now, c.doctor.followUpFreeDays);
  const closed = await db.instantConsult.updateMany({
    where: { id: c.id, status: "ACTIVE" },
    data: { status: "COMPLETED", activeKey: null, endedAt: now, followUpUntil, summary: input.summary },
  });
  if (closed.count !== 1) fail("ALREADY_CHANGED", "This consult was just updated. Refresh.", 409);

  const { transitionQueueAppointment } = await import("../appointments/queue");
  await transitionQueueAppointment(db, doctorUserId, appointmentId, "complete").catch(() => undefined);
  const { maybeRewardReferral } = await import("../offers/referrals");
  await maybeRewardReferral(db, c.patientUserId, now).catch(() => undefined);

  await db.consultMessage.create({
    data: {
      consultId: c.id,
      kind: "system",
      body: followUpUntil
        ? `Consult ended. Free follow-up messages are open until ${formatIstDate(followUpUntil)}.`
        : "Consult ended.",
    },
  });
  await notifyUser(
    db,
    {
      userId: c.patientUserId,
      kind: "consult",
      title: "Your consult summary is ready",
      body: input.items.length ? "Your prescription and summary are in your health record." : "Your summary is in your health record.",
      href: `/patient/consults/${c.id}`,
    },
    { now },
  );
  await db.auditLog.create({
    data: {
      actorId: doctorUserId,
      action: "instant_consult.completed",
      entityType: "instant_consult",
      entityId: c.id,
      metadata: { appointmentId, prescription: input.items.length > 0 },
    },
  });
  return getConsultRoom(db, doctorUserId, consultId, now);
}

/* ---------------- Patient lists ---------------- */

async function getConsultSummary(db: PrismaClient, consultId: string) {
  const c = await db.instantConsult.findUniqueOrThrow({
    where: { id: consultId },
    select: {
      id: true,
      status: true,
      feePaise: true,
      expiresAt: true,
      createdAt: true,
      carePlanSubscriptionId: true,
      speciality: { select: { name: true, slug: true } },
      concern: { select: { name: true, slug: true } },
    },
  });
  return {
    id: c.id,
    status: c.status,
    feePaise: c.feePaise,
    coveredByPlan: Boolean(c.carePlanSubscriptionId),
    topic: c.concern?.name ?? c.speciality.name,
    expiresAt: c.expiresAt?.toISOString() ?? null,
    createdAt: c.createdAt.toISOString(),
  };
}

/** Patient's consults, newest first, with the open one (if any) flagged. */
export async function listPatientConsults(db: PrismaClient, patientUserId: string, now = new Date(), opts: { take?: number } = {}) {
  const rows = await db.instantConsult.findMany({
    where: { patientUserId, NOT: { status: "PENDING_PAYMENT", createdAt: { lt: new Date(now.getTime() - PENDING_PAYMENT_TTL_MS) } } },
    orderBy: { createdAt: "desc" },
    take: opts.take ?? 50,
    select: {
      id: true,
      status: true,
      feePaise: true,
      createdAt: true,
      endedAt: true,
      followUpUntil: true,
      carePlanSubscriptionId: true,
      speciality: { select: { name: true } },
      concern: { select: { name: true } },
      doctor: { select: { displayName: true, user: { select: { name: true } } } },
      _count: { select: { messages: { where: { fromDoctor: true, readAt: null, kind: { not: "system" } } } } },
    },
  });
  return rows.map((r) => ({
    id: r.id,
    status: r.status,
    topic: r.concern?.name ?? r.speciality.name,
    feePaise: r.feePaise,
    coveredByPlan: Boolean(r.carePlanSubscriptionId),
    doctorName: r.doctor ? doctorName(r.doctor) : null,
    createdAt: r.createdAt.toISOString(),
    endedAt: r.endedAt?.toISOString() ?? null,
    followUpOpen: Boolean(r.status === "COMPLETED" && r.followUpUntil && r.followUpUntil > now),
    unread: r._count.messages,
  }));
}

/* ---------------- Free follow-up booking ---------------- */

/**
 * When the patient has a completed visit or consult with this doctor inside
 * the doctor's free follow-up window, returns when that window ends; booking
 * a follow-up in it costs nothing.
 */
export async function freeFollowUpUntil(
  db: PrismaClient,
  input: { doctorProfileId: string; patientUserId: string; familyMemberId?: string | null; followUpFreeDays: number },
  now = new Date(),
): Promise<Date | null> {
  if (input.followUpFreeDays <= 0) return null;
  const since = new Date(now.getTime() - input.followUpFreeDays * 86_400_000);
  const last = await db.appointment.findFirst({
    where: {
      doctorProfileId: input.doctorProfileId,
      patientUserId: input.patientUserId,
      familyMemberId: input.familyMemberId ?? null,
      status: "COMPLETED",
      completedAt: { gte: since },
      // A free follow-up is not itself the start of another free window.
      NOT: { feePaise: 0, source: "SLOT" },
    },
    orderBy: { completedAt: "desc" },
    select: { completedAt: true },
  });
  return last?.completedAt ? followUpWindowEnd(last.completedAt, input.followUpFreeDays) : null;
}

/* ---------------- Badges ---------------- */

/**
 * "Consults done" and typical response time for doctor cards, from real
 * completed visits and accepted instant consults only. Each figure is null
 * below the minimum count so a new doctor never shows a thin number.
 */
export async function getDoctorConsultBadges(
  db: PrismaClient,
  doctorProfileIds: string[],
  minCount = 5,
): Promise<Map<string, { consultsDone: number | null; responseMin: number | null }>> {
  const out = new Map<string, { consultsDone: number | null; responseMin: number | null }>();
  if (!doctorProfileIds.length) return out;
  const [done, accepted] = await Promise.all([
    db.appointment.groupBy({
      by: ["doctorProfileId"],
      where: { doctorProfileId: { in: doctorProfileIds }, status: "COMPLETED" },
      _count: { _all: true },
    }),
    db.instantConsult.findMany({
      where: {
        doctorProfileId: { in: doctorProfileIds },
        acceptedAt: { not: null },
        queuedAt: { not: null },
        status: { in: ["ACTIVE", "COMPLETED"] },
      },
      orderBy: { acceptedAt: "desc" },
      take: 50 * doctorProfileIds.length,
      select: { doctorProfileId: true, queuedAt: true, acceptedAt: true },
    }),
  ]);
  const { median } = await import("./config");
  const waits = new Map<string, number[]>();
  for (const a of accepted) {
    if (!a.doctorProfileId || !a.queuedAt || !a.acceptedAt) continue;
    const list = waits.get(a.doctorProfileId) ?? [];
    if (list.length < 50) list.push((a.acceptedAt.getTime() - a.queuedAt.getTime()) / MIN_MS);
    waits.set(a.doctorProfileId, list);
  }
  const doneMap = new Map(done.map((d) => [d.doctorProfileId, d._count._all]));
  for (const id of doctorProfileIds) {
    const n = doneMap.get(id) ?? 0;
    const w = waits.get(id) ?? [];
    out.set(id, {
      consultsDone: n >= minCount ? n : null,
      responseMin: w.length >= minCount ? Math.max(1, Math.ceil(median(w))) : null,
    });
  }
  return out;
}

/* ---------------- Admin ---------------- */

export async function listAdminConsults(
  db: PrismaClient,
  query: { status?: string; limit?: number; offset?: number } = {},
) {
  const status = query.status && ["PENDING_PAYMENT", "QUEUED", "ACTIVE", "COMPLETED", "EXPIRED", "CANCELLED"].includes(query.status)
    ? (query.status as Prisma.InstantConsultWhereInput["status"])
    : undefined;
  const where: Prisma.InstantConsultWhereInput = status ? { status } : {};
  const [rows, total, counts] = await Promise.all([
    db.instantConsult.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: Math.min(200, query.limit ?? 50),
      skip: query.offset ?? 0,
      select: {
        id: true,
        status: true,
        feePaise: true,
        doctorSharePaise: true,
        platformFeePaise: true,
        createdAt: true,
        queuedAt: true,
        acceptedAt: true,
        endedAt: true,
        cancelReason: true,
        speciality: { select: { name: true } },
        concern: { select: { name: true } },
        patient: { select: { name: true, email: true } },
        doctor: { select: { slug: true, displayName: true, user: { select: { name: true } } } },
        payments: { select: { status: true }, orderBy: { createdAt: "desc" }, take: 1 },
        _count: { select: { messages: true } },
      },
    }),
    db.instantConsult.count({ where }),
    db.instantConsult.groupBy({ by: ["status"], _count: { _all: true } }),
  ]);
  return {
    total,
    counts: Object.fromEntries(counts.map((c) => [c.status, c._count._all])) as Record<string, number>,
    items: rows.map((r) => ({
      id: r.id,
      status: r.status,
      topic: r.concern?.name ?? r.speciality.name,
      feePaise: r.feePaise,
      doctorSharePaise: r.doctorSharePaise,
      platformFeePaise: r.platformFeePaise,
      patient: r.patient.name,
      doctor: r.doctor ? { slug: r.doctor.slug, name: doctorName(r.doctor) } : null,
      paymentStatus: r.payments[0]?.status ?? null,
      messages: r._count.messages,
      waitMin: r.queuedAt && r.acceptedAt ? Math.round((r.acceptedAt.getTime() - r.queuedAt.getTime()) / MIN_MS) : null,
      createdAt: r.createdAt.toISOString(),
      endedAt: r.endedAt?.toISOString() ?? null,
      cancelReason: r.cancelReason,
    })),
  };
}

/** Admin price list: every active speciality and problem with its own price (null = inherited). */
export async function listInstantConsultPrices(db: PrismaClient) {
  const config = await getInstantConsultConfig(db);
  const specialities = await db.speciality.findMany({
    where: { isActive: true },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    select: {
      id: true,
      name: true,
      instantFeePaise: true,
      concerns: {
        where: { isActive: true, kind: "PROBLEM" },
        orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
        select: { id: true, name: true, instantFeePaise: true },
      },
    },
  });
  return { config, specialities };
}

export async function setInstantConsultPrice(
  db: PrismaClient,
  actorUserId: string,
  input: { kind: "speciality" | "concern"; id: string; feePaise: number | null },
) {
  if (input.kind === "speciality") {
    await db.speciality.update({ where: { id: input.id }, data: { instantFeePaise: input.feePaise } });
  } else {
    await db.healthConcern.update({ where: { id: input.id }, data: { instantFeePaise: input.feePaise } });
  }
  await db.auditLog.create({
    data: {
      actorId: actorUserId,
      action: "instant_consult.price_set",
      entityType: input.kind,
      entityId: input.id,
      metadata: { feePaise: input.feePaise },
    },
  });
  return listInstantConsultPrices(db);
}
