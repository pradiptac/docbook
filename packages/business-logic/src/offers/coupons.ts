import type { Coupon, PrismaClient } from "@docbook/database";
import { couponSchema } from "@docbook/validation";
import { AuthorizationError } from "../authz/permissions";
import { couponLockKey, isUniqueViolation, lockKey, type Tx } from "./lock";

type Db = PrismaClient | Tx;

function fail(code: string, message: string, status = 400): never {
  throw new AuthorizationError(code, message, status);
}

export type CheckoutKind = "appointment" | "instant_consult" | "lab_order";

/** What a coupon is being applied to. */
export type CouponTarget = {
  kind: CheckoutKind;
  specialityIds: string[];
  doctorProfileId: string | null;
};

/** Payment states that count as a paid visit (for "first visit only"). */
const PAID_STATES = ["PAID", "PARTIALLY_REFUNDED"] as const;

export async function hasPaidVisit(db: Db, userId: string): Promise<boolean> {
  const n = await db.payment.count({
    where: { payerUserId: userId, purpose: { in: ["APPOINTMENT", "INSTANT_CONSULT"] }, status: { in: [...PAID_STATES] } },
  });
  return n > 0;
}

/**
 * Can this patient use this coupon on this order? Throws a clear error when
 * not. The total limit is checked again under a lock when it is reserved.
 */
export async function assertCouponUsable(
  db: Db,
  coupon: Coupon | null,
  userId: string,
  target: CouponTarget,
  now = new Date(),
): Promise<Coupon> {
  if (!coupon || !coupon.isActive) fail("COUPON_NOT_FOUND", "That code isn't valid.", 404);
  // A care points reward works only for the patient who earned it.
  if (coupon.ownerUserId && coupon.ownerUserId !== userId) fail("COUPON_NOT_FOUND", "That code isn't valid.", 404);
  if (coupon.startsAt && coupon.startsAt > now) fail("COUPON_NOT_STARTED", "That code isn't active yet.");
  if (coupon.endsAt && coupon.endsAt <= now) fail("COUPON_EXPIRED", "That code has expired.");
  switch (coupon.scope) {
    case "INSTANT_CONSULT":
      if (target.kind !== "instant_consult") fail("COUPON_NOT_APPLICABLE", "This code works on instant consults only.");
      break;
    case "APPOINTMENTS":
      if (target.kind !== "appointment") fail("COUPON_NOT_APPLICABLE", "This code works on booked appointments only.");
      break;
    case "LAB_TESTS":
      if (target.kind !== "lab_order") fail("COUPON_NOT_APPLICABLE", "This code works on lab tests only.");
      break;
    case "SPECIALITIES":
      if (!target.specialityIds.some((s) => coupon.specialityIds.includes(s))) {
        fail("COUPON_NOT_APPLICABLE", "This code doesn't cover this speciality.");
      }
      break;
    case "DOCTORS":
      if (!target.doctorProfileId || !coupon.doctorProfileIds.includes(target.doctorProfileId)) {
        fail("COUPON_NOT_APPLICABLE", "This code doesn't cover this doctor.");
      }
      break;
    default:
      break;
  }
  if (coupon.totalLimit != null && coupon.usedCount >= coupon.totalLimit) fail("COUPON_LIMIT_REACHED", "This code has been fully used.", 409);
  if (coupon.perUserLimit != null) {
    const mine = await db.couponRedemption.count({ where: { couponId: coupon.id, userId, status: { not: "RELEASED" } } });
    if (mine >= coupon.perUserLimit) fail("COUPON_USER_LIMIT", "You've already used this code.", 409);
  }
  if (coupon.firstVisitOnly && (await hasPaidVisit(db, userId))) {
    fail("COUPON_FIRST_VISIT_ONLY", "This code is for your first visit only.");
  }
  return coupon;
}

export async function findCouponByCode(db: Db, code: string) {
  return db.coupon.findUnique({ where: { code: code.trim().toUpperCase() } });
}

/**
 * Reserve one use of a coupon for a payment. Runs inside the checkout
 * transaction: the coupon's lock makes the total and per-patient limits hold
 * when many patients apply the same code at once.
 */
export async function reserveCoupon(
  tx: Tx,
  input: { couponId: string; userId: string; paymentId: string; discountPaise: number; target: CouponTarget },
  now = new Date(),
) {
  await lockKey(tx, couponLockKey(input.couponId));
  const coupon = await tx.coupon.findUnique({ where: { id: input.couponId } });
  await assertCouponUsable(tx, coupon, input.userId, input.target, now);
  await tx.couponRedemption.create({
    data: {
      couponId: input.couponId,
      userId: input.userId,
      paymentId: input.paymentId,
      discountPaise: input.discountPaise,
      status: "RESERVED",
    },
  });
  await tx.coupon.update({ where: { id: input.couponId }, data: { usedCount: { increment: 1 } } });
}

/** The payment was captured: the reservation becomes a confirmed use. */
export async function confirmCouponForPayment(db: Db, paymentId: string, now = new Date()) {
  await db.couponRedemption.updateMany({
    where: { paymentId, status: "RESERVED" },
    data: { status: "CONFIRMED", confirmedAt: now },
  });
}

/** Give a payment's coupon use back (failed, expired, or refunded before the visit). */
export async function releaseCouponForPayment(db: PrismaClient, paymentId: string, reason: string, now = new Date()): Promise<boolean> {
  const r = await db.couponRedemption.findUnique({ where: { paymentId }, select: { id: true, couponId: true, status: true } });
  if (!r || r.status === "RELEASED") return false;
  return db.$transaction(async (tx) => {
    await lockKey(tx, couponLockKey(r.couponId));
    const claimed = await tx.couponRedemption.updateMany({
      where: { id: r.id, status: { in: ["RESERVED", "CONFIRMED"] } },
      data: { status: "RELEASED", releasedAt: now, releaseReason: reason.slice(0, 200) },
    });
    if (claimed.count !== 1) return false;
    await tx.coupon.update({ where: { id: r.couponId }, data: { usedCount: { decrement: 1 } } });
    return true;
  });
}

/* ---------------- Admin ---------------- */

function parseCoupon(raw: unknown) {
  const r = couponSchema.safeParse(raw ?? {});
  if (!r.success) fail("VALIDATION_ERROR", r.error.issues[0]?.message ?? "Check the coupon.");
  return r.data;
}

export function toCouponDto(c: Coupon & { stats?: CouponStats }) {
  return {
    id: c.id,
    code: c.code,
    description: c.description,
    kind: c.kind,
    value: c.value,
    maxDiscountPaise: c.maxDiscountPaise,
    totalLimit: c.totalLimit,
    perUserLimit: c.perUserLimit,
    startsAt: c.startsAt?.toISOString() ?? null,
    endsAt: c.endsAt?.toISOString() ?? null,
    firstVisitOnly: c.firstVisitOnly,
    scope: c.scope,
    specialityIds: c.specialityIds,
    doctorProfileIds: c.doctorProfileIds,
    isActive: c.isActive,
    usedCount: c.usedCount,
    createdAt: c.createdAt.toISOString(),
    stats: c.stats ?? null,
  };
}

export type CouponDto = ReturnType<typeof toCouponDto>;

export type CouponStats = { reserved: number; confirmed: number; released: number; discountPaise: number; patients: number };

export async function listCouponsAdmin(db: PrismaClient) {
  const [coupons, grouped, people] = await Promise.all([
    db.coupon.findMany({ where: { ownerUserId: null }, orderBy: [{ isActive: "desc" }, { createdAt: "desc" }], take: 500 }),
    db.couponRedemption.groupBy({ by: ["couponId", "status"], _count: { _all: true }, _sum: { discountPaise: true } }),
    db.couponRedemption.groupBy({ by: ["couponId", "userId"], where: { status: "CONFIRMED" } }),
  ]);
  const stats = new Map<string, CouponStats>();
  const get = (id: string) => {
    let s = stats.get(id);
    if (!s) stats.set(id, (s = { reserved: 0, confirmed: 0, released: 0, discountPaise: 0, patients: 0 }));
    return s;
  };
  for (const g of grouped) {
    const s = get(g.couponId);
    const n = g._count._all;
    if (g.status === "RESERVED") s.reserved += n;
    else if (g.status === "CONFIRMED") {
      s.confirmed += n;
      s.discountPaise += g._sum.discountPaise ?? 0;
    } else s.released += n;
  }
  for (const p of people) get(p.couponId).patients += 1;
  return coupons.map((c) => toCouponDto({ ...c, stats: get(c.id) }));
}

export async function createCoupon(db: PrismaClient, actorId: string, raw: unknown) {
  const input = parseCoupon(raw);
  try {
    const c = await db.coupon.create({ data: { ...input, createdById: actorId } });
    await db.auditLog.create({ data: { actorId, action: "coupon.created", entityType: "coupon", entityId: c.id, metadata: { code: c.code } } });
    return toCouponDto(c);
  } catch (error) {
    if (isUniqueViolation(error)) fail("COUPON_CODE_TAKEN", "Another coupon already uses that code.", 409);
    throw error;
  }
}

export async function updateCoupon(db: PrismaClient, actorId: string, id: string, raw: unknown) {
  const input = parseCoupon(raw);
  const existing = await db.coupon.findUnique({ where: { id } });
  if (!existing) fail("NOT_FOUND", "Coupon not found.", 404);
  if (input.totalLimit != null && input.totalLimit < existing.usedCount) {
    fail("VALIDATION_ERROR", `It has already been used ${existing.usedCount} times; set the limit to at least that.`);
  }
  try {
    const c = await db.coupon.update({ where: { id }, data: input });
    await db.auditLog.create({ data: { actorId, action: "coupon.updated", entityType: "coupon", entityId: id, metadata: { code: c.code, isActive: c.isActive } } });
    return toCouponDto(c);
  } catch (error) {
    if (isUniqueViolation(error)) fail("COUPON_CODE_TAKEN", "Another coupon already uses that code.", 409);
    throw error;
  }
}

/** Turn a coupon on or off without touching its terms. */
export async function setCouponActive(db: PrismaClient, actorId: string, id: string, isActive: boolean) {
  const c = await db.coupon.update({ where: { id }, data: { isActive } }).catch(() => null);
  if (!c) fail("NOT_FOUND", "Coupon not found.", 404);
  await db.auditLog.create({ data: { actorId, action: isActive ? "coupon.enabled" : "coupon.disabled", entityType: "coupon", entityId: id } });
  return toCouponDto(c);
}

/** Recent uses of one coupon, for the admin detail view. */
export async function listCouponRedemptions(db: PrismaClient, couponId: string) {
  const rows = await db.couponRedemption.findMany({
    where: { couponId },
    orderBy: { createdAt: "desc" },
    take: 1000,
    include: { user: { select: { name: true } }, payment: { select: { purpose: true, amountPaise: true, status: true } } },
  });
  return rows.map((r) => ({
    id: r.id,
    patient: r.user.name,
    status: r.status,
    discountPaise: r.discountPaise,
    paidPaise: r.payment.amountPaise,
    paymentStatus: r.payment.status,
    purpose: r.payment.purpose,
    releaseReason: r.releaseReason,
    createdAt: r.createdAt.toISOString(),
  }));
}
