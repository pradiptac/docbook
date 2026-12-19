import type { PrismaClient } from "@docbook/database";
import { offerQuoteSchema } from "@docbook/validation";
import { AuthorizationError } from "../authz/permissions";
import { getInstantConsultConfig, resolveInstantFee } from "../instant-consult/config";
import { splitAppointmentAmount } from "../payments/platform-fee";
import { getOffersConfig, priceWithOffers, type OfferPrice } from "./config";
import { assertCouponUsable, confirmCouponForPayment, findCouponByCode, releaseCouponForPayment, reserveCoupon, type CouponTarget } from "./coupons";
import { creditBalance, restoreCreditSpend, spendCredit } from "./credits";
import { creditLockKey, lockKey, type Tx } from "./lock";

function fail(code: string, message: string, status = 400): never {
  throw new AuthorizationError(code, message, status);
}

export type OfferRequest = {
  couponCode?: string | null;
  useCredit?: boolean;
};

export type ResolvedOffers = {
  price: OfferPrice;
  coupon: { id: string; code: string; description: string | null } | null;
  /** Credit was asked for but a coupon is applied and they can't be combined. */
  creditBlockedByCoupon: boolean;
  creditBalancePaise: number;
  target: CouponTarget;
};

/**
 * Work out the price of an order with the patient's coupon and credit.
 * Throws a clear error for a coupon that can't be used.
 */
export async function resolveOffers(
  db: PrismaClient,
  userId: string,
  input: { listPaise: number; extraPaise?: number; target: CouponTarget } & OfferRequest,
  now = new Date(),
): Promise<ResolvedOffers> {
  const config = await getOffersConfig(db);
  const code = input.couponCode?.trim().toUpperCase() || null;
  const coupon = code ? await assertCouponUsable(db, await findCouponByCode(db, code), userId, input.target, now) : null;
  const balance = await creditBalance(db, userId, now);
  const creditBlockedByCoupon = Boolean(input.useCredit && coupon && !config.combineCouponAndCredit);
  const useCredit = Boolean(input.useCredit) && !creditBlockedByCoupon;
  const price = priceWithOffers({
    listPaise: input.listPaise,
    extraPaise: input.extraPaise,
    coupon: coupon ? { kind: coupon.kind, value: coupon.value, maxDiscountPaise: coupon.maxDiscountPaise } : null,
    creditBalancePaise: useCredit ? balance : 0,
  });
  return {
    price,
    coupon: coupon ? { id: coupon.id, code: coupon.code, description: coupon.description } : null,
    creditBlockedByCoupon,
    creditBalancePaise: balance,
    target: input.target,
  };
}

/**
 * Inside the checkout transaction, after the payment row exists: reserve the
 * coupon use and spend the credit, under locks so limits and balances hold
 * when requests race. Throws (rolling the payment back) if either moved.
 */
export async function commitOffers(
  tx: Tx,
  input: { userId: string; paymentId: string; offers: ResolvedOffers },
  now = new Date(),
) {
  const { offers } = input;
  if (offers.coupon) {
    await reserveCoupon(
      tx,
      {
        couponId: offers.coupon.id,
        userId: input.userId,
        paymentId: input.paymentId,
        discountPaise: offers.price.discountPaise,
        target: offers.target,
      },
      now,
    );
  }
  if (offers.price.creditPaise > 0) {
    await lockKey(tx, creditLockKey(input.userId));
    const spent = await spendCredit(
      tx,
      { userId: input.userId, paymentId: input.paymentId, maxPaise: offers.price.creditPaise, note: "Used at checkout." },
      now,
    );
    if (spent !== offers.price.creditPaise) {
      fail("CREDIT_CHANGED", "Your credit balance just changed. Please try again.", 409);
    }
  }
}

/** Invoice line text that shows the offers on a discounted order. */
export function offerLineDescription(base: string, p: { discountPaise: number; creditPaise: number; couponCode: string | null }) {
  const parts: string[] = [];
  const rs = (n: number) => `₹${(n / 100).toFixed(2)}`;
  if (p.discountPaise > 0) parts.push(`coupon ${p.couponCode ?? ""} -${rs(p.discountPaise)}`.replace("  ", " "));
  if (p.creditPaise > 0) parts.push(`credit -${rs(p.creditPaise)}`);
  return parts.length ? `${base} (${parts.join(", ")})` : base;
}

/* ---------------- Payment lifecycle hooks ---------------- */

/** Called when a payment is captured. */
export async function onOfferPaymentCaptured(db: PrismaClient, paymentId: string, now = new Date()) {
  await confirmCouponForPayment(db, paymentId, now);
}

/**
 * Called after a refund is recorded. A full refund puts spent credit back;
 * the coupon use is given back when the visit hadn't happened yet; a
 * referral rewarded on this payment is reversed.
 */
export async function onOfferPaymentRefunded(db: PrismaClient, paymentId: string, now = new Date()) {
  const p = await db.payment.findUnique({
    where: { id: paymentId },
    select: {
      id: true,
      amountPaise: true,
      status: true,
      refunds: { where: { status: { not: "FAILED" } }, select: { amountPaise: true } },
      appointment: { select: { status: true, completedAt: true } },
      instantConsult: { select: { status: true } },
      labBooking: { select: { status: true } },
    },
  });
  if (!p) return;
  const refunded = p.refunds.reduce((s, r) => s + r.amountPaise, 0);
  if (refunded < p.amountPaise) return;
  await restoreCreditSpend(db, p.id, "Payment refunded in full.", now);
  const visitHappened =
    p.appointment?.status === "COMPLETED" ||
    p.instantConsult?.status === "COMPLETED" ||
    ["SAMPLE_COLLECTED", "PROCESSING", "REPORT_READY", "COMPLETED"].includes(p.labBooking?.status ?? "");
  if (!visitHappened) await releaseCouponForPayment(db, p.id, "Refunded before the visit.", now);
  const { reverseReferralForPayment } = await import("./referrals");
  await reverseReferralForPayment(db, p.id, now);
}

/**
 * Sweep: offers held by orders that will never be paid (payment failed, the
 * held slot expired, the consult was released or cancelled, or the order is
 * simply abandoned) go back to the patient and the coupon pool.
 */
export async function releaseStaleOffers(db: PrismaClient, now = new Date()): Promise<{ coupons: number; credits: number }> {
  const abandonedBefore = new Date(now.getTime() - 2 * 3600_000);
  const unpaid = {
    status: { in: ["CREATED", "PENDING", "FAILED", "CANCELLED"] as ("CREATED" | "PENDING" | "FAILED" | "CANCELLED")[] },
    OR: [
      { status: { in: ["FAILED", "CANCELLED"] as ("FAILED" | "CANCELLED")[] } },
      { appointment: { status: { in: ["EXPIRED", "CANCELLED"] as ("EXPIRED" | "CANCELLED")[] } } },
      { instantConsult: { status: { in: ["EXPIRED", "CANCELLED"] as ("EXPIRED" | "CANCELLED")[] } } },
      { labBooking: { status: "CANCELLED" as const } },
      { createdAt: { lt: abandonedBefore } },
    ],
  };
  const [reservations, spends] = await Promise.all([
    db.couponRedemption.findMany({ where: { status: "RESERVED", payment: unpaid }, select: { paymentId: true }, take: 200 }),
    db.creditLedgerEntry.findMany({ where: { kind: "SPEND", reversedAt: null, paymentId: { not: null } }, select: { paymentId: true }, take: 500 }),
  ]);
  let coupons = 0;
  for (const r of reservations) {
    if (await releaseCouponForPayment(db, r.paymentId, "Payment not completed.", now)) coupons += 1;
  }
  let credits = 0;
  const spendIds = spends.map((s) => s.paymentId!).filter(Boolean);
  if (spendIds.length) {
    const stale = await db.payment.findMany({ where: { id: { in: spendIds }, ...unpaid }, select: { id: true } });
    for (const p of stale) {
      if ((await restoreCreditSpend(db, p.id, "Payment not completed.", now)) > 0) credits += 1;
    }
  }
  return { coupons, credits };
}

/* ---------------- Quote (checkout preview) ---------------- */

export type OfferQuote = {
  ok: boolean;
  error: { code: string; message: string } | null;
  listPaise: number;
  extraPaise: number;
  discountPaise: number;
  creditPaise: number;
  payablePaise: number;
  taxPaise: number;
  creditBalancePaise: number;
  creditBlockedByCoupon: boolean;
  combineAllowed: boolean;
  coupon: { code: string; description: string | null } | null;
};

/**
 * Preview what a coupon and credit do to a price before paying. Never
 * reserves anything; the real check happens again on order creation.
 */
export async function quoteOffers(db: PrismaClient, userId: string, raw: unknown, now = new Date()): Promise<OfferQuote> {
  const parsed = offerQuoteSchema.safeParse(raw ?? {});
  if (!parsed.success) fail("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Check the request.");
  const input = parsed.data;
  let listPaise: number;
  let extraPaise = 0;
  let target: CouponTarget;
  if (input.kind === "lab_order") {
    const { labQuoteTarget } = await import("../labs/bookings");
    const q = await labQuoteTarget(db, input.testIds ?? [], input.mode ?? "LAB_VISIT");
    listPaise = q.listPaise;
    extraPaise = q.extraPaise;
    target = q.target;
  } else if (input.kind === "appointment") {
    let doctorProfileId: string;
    let fee: number;
    if (input.appointmentId) {
      const a = await db.appointment.findUnique({ where: { id: input.appointmentId }, select: { patientUserId: true, doctorProfileId: true, feePaise: true } });
      if (!a || a.patientUserId !== userId) fail("APPOINTMENT_NOT_FOUND", "Appointment not found.", 404);
      doctorProfileId = a.doctorProfileId;
      fee = a.feePaise ?? 0;
    } else {
      const d = await db.doctorProfile.findUnique({ where: { slug: input.doctorSlug! }, select: { id: true, consultationFeePaise: true } });
      if (!d) fail("DOCTOR_NOT_FOUND", "Doctor not found.", 404);
      doctorProfileId = d.id;
      fee = input.feePaise ?? d.consultationFeePaise ?? 0;
    }
    const specs = await db.doctorSpeciality.findMany({ where: { doctorProfileId }, select: { specialityId: true } });
    const split = splitAppointmentAmount(fee);
    listPaise = split.doctorPaise;
    extraPaise = split.platformFeePaise;
    target = { kind: "appointment", doctorProfileId, specialityIds: specs.map((s) => s.specialityId) };
  } else {
    const config = await getInstantConsultConfig(db);
    if (input.concernSlug) {
      const c = await db.healthConcern.findFirst({ where: { slug: input.concernSlug, isActive: true }, include: { speciality: true } });
      if (!c) fail("CONCERN_NOT_FOUND", "That health concern isn't available.", 404);
      listPaise = resolveInstantFee({ concernFeePaise: c.instantFeePaise, specialityFeePaise: c.speciality.instantFeePaise, defaultFeePaise: config.defaultFeePaise });
      target = { kind: "instant_consult", doctorProfileId: null, specialityIds: [c.specialityId] };
    } else {
      const s = await db.speciality.findFirst({ where: { slug: input.specialitySlug!, isActive: true } });
      if (!s) fail("SPECIALITY_NOT_FOUND", "That speciality isn't available.", 404);
      listPaise = resolveInstantFee({ specialityFeePaise: s.instantFeePaise, defaultFeePaise: config.defaultFeePaise });
      target = { kind: "instant_consult", doctorProfileId: null, specialityIds: [s.id] };
    }
  }
  const config = await getOffersConfig(db);
  const base = {
    listPaise,
    extraPaise,
    combineAllowed: config.combineCouponAndCredit,
  };
  try {
    const r = await resolveOffers(db, userId, { listPaise, extraPaise, target, couponCode: input.couponCode, useCredit: input.useCredit }, now);
    return {
      ...base,
      ok: true,
      error: null,
      discountPaise: r.price.discountPaise,
      creditPaise: r.price.creditPaise,
      payablePaise: r.price.payablePaise,
      taxPaise: r.price.taxPaise,
      creditBalancePaise: r.creditBalancePaise,
      creditBlockedByCoupon: r.creditBlockedByCoupon,
      coupon: r.coupon ? { code: r.coupon.code, description: r.coupon.description } : null,
    };
  } catch (error) {
    if (!(error instanceof AuthorizationError)) throw error;
    // The coupon failed: show the plain price (and credit) with the reason.
    const r = await resolveOffers(db, userId, { listPaise, extraPaise, target, useCredit: input.useCredit }, now);
    return {
      ...base,
      ok: false,
      error: { code: error.code, message: error.message },
      discountPaise: 0,
      creditPaise: r.price.creditPaise,
      payablePaise: r.price.payablePaise,
      taxPaise: r.price.taxPaise,
      creditBalancePaise: r.creditBalancePaise,
      creditBlockedByCoupon: false,
      coupon: null,
    };
  }
}

