import { beforeEach, describe, expect, it } from "vitest";
import { bustSettingCache } from "../settings/service";
import { refundHeldPayments } from "../appointments/changes";
import { createSandboxProvider } from "../payments/provider";
import { acceptInstantConsult, createInstantConsult } from "../instant-consult/service";
import { couponDiscountPaise, istKeys, priceWithOffers } from "./config";
import { reserveCoupon } from "./coupons";
import { creditBalance, earnCredit, expireCredits, restoreCreditSpend, spendCredit } from "./credits";
import { onOfferPaymentRefunded } from "./checkout";
import { claimReferral, maybeRewardReferral } from "./referrals";
import { reserveCarePlanUse } from "./care-plans";
import { makeTestDb, type Row, type Table } from "./test-db";

const NOW = new Date("2026-12-31T06:00:00Z"); // 11:30 IST
const DAY = 86_400_000;

/** Relations the flows read through `include` / `select`. */
function hydrate(name: string, row: Row, t: Record<string, Table>): Row {
  switch (name) {
    case "payment":
      return {
        ...row,
        refunds: t.refund!.rows.filter((r) => r.paymentId === row.id),
        appointment: t.appointment!.rows.find((a) => a.id === row.appointmentId) ?? null,
        instantConsult: t.instantConsult!.rows.find((c) => c.id === row.instantConsultId) ?? null,
      };
    case "carePlanSubscription":
      return { ...row, plan: t.carePlan!.rows.find((p) => p.id === row.carePlanId) };
    case "instantConsult":
      return {
        ...row,
        speciality: t.speciality!.rows.find((s) => s.id === row.specialityId) ?? { name: "General Medicine", slug: "general-medicine" },
        concern: null,
      };
    case "referral":
      return { ...row, invitee: t.user!.rows.find((u) => u.id === row.inviteeUserId) };
    default:
      return row;
  }
}

function setup(seed: Record<string, Row[]> = {}) {
  return makeTestDb(
    {
      systemSetting: [],
      refund: [],
      appointment: [],
      instantConsult: [],
      speciality: [{ id: "spec_gp", slug: "general-medicine", name: "General Medicine", isActive: true, instantFeePaise: 29_900 }],
      carePlan: [],
      user: [],
      ...seed,
    },
    { hydrate },
  );
}

beforeEach(() => bustSettingCache());

/* ---------------- Coupon maths and GST ---------------- */

describe("coupon maths", () => {
  it("takes a capped percentage or a flat amount off the fee", () => {
    expect(couponDiscountPaise({ kind: "PERCENT", value: 20, maxDiscountPaise: null }, 50_000)).toBe(10_000);
    expect(couponDiscountPaise({ kind: "PERCENT", value: 20, maxDiscountPaise: 7_500 }, 50_000)).toBe(7_500);
    expect(couponDiscountPaise({ kind: "PERCENT", value: 15, maxDiscountPaise: null }, 33_333)).toBe(4_999);
    expect(couponDiscountPaise({ kind: "FLAT", value: 15_000, maxDiscountPaise: null }, 10_000)).toBe(10_000);
  });

  it("recalculates GST on what is paid, platform fee untouched, never below ₹1", () => {
    const p = priceWithOffers({
      listPaise: 50_000,
      extraPaise: 2_500,
      coupon: { kind: "PERCENT", value: 10, maxDiscountPaise: null },
      gst: { mode: "cgst_sgst", rateBps: 1800 },
    });
    expect(p).toMatchObject({ discountPaise: 5_000, creditPaise: 0, payablePaise: 47_500 });
    // 47,500 inclusive of 18%: 40,254 taxable + 7,246 tax.
    expect(p.taxablePaise).toBe(40_254);
    expect(p.taxPaise).toBe(7_246);
    expect(p.taxablePaise + p.taxPaise).toBe(p.payablePaise);

    const all = priceWithOffers({ listPaise: 20_000, coupon: { kind: "FLAT", value: 50_000, maxDiscountPaise: null }, creditBalancePaise: 5_000, gst: { mode: "none" } });
    expect(all).toMatchObject({ discountPaise: 19_900, creditPaise: 0, payablePaise: 100, taxPaise: 0 });

    const credit = priceWithOffers({ listPaise: 30_000, creditBalancePaise: 10_000, gst: { mode: "igst", rateBps: 1800 } });
    expect(credit).toMatchObject({ discountPaise: 0, creditPaise: 10_000, payablePaise: 20_000 });
  });
});

/* ---------------- Coupon limits under concurrency ---------------- */

const coupon = (over: Row = {}): Row => ({
  id: "cp1",
  code: "CARE20",
  kind: "PERCENT",
  value: 20,
  maxDiscountPaise: null,
  totalLimit: 3,
  perUserLimit: 1,
  startsAt: null,
  endsAt: null,
  firstVisitOnly: false,
  scope: "ALL",
  specialityIds: [],
  doctorProfileIds: [],
  isActive: true,
  usedCount: 0,
  ...over,
});

describe("coupon limits", () => {
  it("never hands out more uses than the total limit when patients race", async () => {
    const { db, t } = setup({ coupon: [coupon()], couponRedemption: [], payment: [] });
    const target = { kind: "appointment" as const, specialityIds: [], doctorProfileId: null };
    const results = await Promise.allSettled(
      Array.from({ length: 8 }, (_, i) =>
        db.$transaction((tx) => reserveCoupon(tx, { couponId: "cp1", userId: `u${i}`, paymentId: `pay${i}`, discountPaise: 1000, target }, NOW)),
      ),
    );
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(3);
    const lost = results.filter((r) => r.status === "rejected") as PromiseRejectedResult[];
    expect(lost.every((r) => r.reason.code === "COUPON_LIMIT_REACHED")).toBe(true);
    expect(t.coupon!.rows[0]!.usedCount).toBe(3);
    expect(t.couponRedemption!.rows).toHaveLength(3);
  });

  it("holds the per-patient limit when one patient double-submits", async () => {
    const { db, t } = setup({ coupon: [coupon({ totalLimit: null })], couponRedemption: [], payment: [] });
    const target = { kind: "appointment" as const, specialityIds: [], doctorProfileId: null };
    const results = await Promise.allSettled(
      [1, 2, 3].map((i) => db.$transaction((tx) => reserveCoupon(tx, { couponId: "cp1", userId: "same", paymentId: `p${i}`, discountPaise: 500, target }, NOW))),
    );
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(t.coupon!.rows[0]!.usedCount).toBe(1);
  });
});

/* ---------------- Refunds respect the discount ---------------- */

describe("refund of a discounted visit", () => {
  it("returns what was paid and releases the coupon use", async () => {
    const { db, t } = setup({
      coupon: [coupon({ usedCount: 1 })],
      appointment: [{ id: "a1", status: "CANCELLED" }],
      payment: [
        {
          id: "pay1",
          appointmentId: "a1",
          purpose: "APPOINTMENT",
          status: "PAID",
          amountPaise: 40_000, // ₹500 fee, ₹100 coupon off
          discountPaise: 10_000,
          creditPaise: 0,
          providerPaymentId: "pay_sbx_1",
          payerUserId: "pat",
        },
      ],
      couponRedemption: [{ id: "r1", couponId: "cp1", userId: "pat", paymentId: "pay1", discountPaise: 10_000, status: "CONFIRMED" }],
    });
    const { outcome } = await refundHeldPayments(db, { appointmentId: "a1" }, 100, "pat", "Patient cancelled", {}, createSandboxProvider());
    expect(outcome.refundedPaise).toBe(40_000);
    expect(t.refund!.rows[0]).toMatchObject({ amountPaise: 40_000, status: "PROCESSED" });
    expect(t.couponRedemption!.rows[0]).toMatchObject({ status: "RELEASED" });
    expect(t.coupon!.rows[0]!.usedCount).toBe(0);
  });

  it("keeps the coupon use when the visit already happened", async () => {
    const { db, t } = setup({
      coupon: [coupon({ usedCount: 1 })],
      appointment: [{ id: "a1", status: "COMPLETED" }],
      payment: [{ id: "pay1", appointmentId: "a1", status: "REFUNDED", amountPaise: 40_000 }],
      refund: [{ id: "rf1", paymentId: "pay1", amountPaise: 40_000, status: "PROCESSED" }],
      couponRedemption: [{ id: "r1", couponId: "cp1", userId: "pat", paymentId: "pay1", discountPaise: 10_000, status: "CONFIRMED" }],
    });
    await onOfferPaymentRefunded(db, "pay1", NOW);
    expect(t.couponRedemption!.rows[0]!.status).toBe("CONFIRMED");
  });
});

/* ---------------- Care plan allowance ---------------- */

const plan = (over: Row = {}): Row => ({
  id: "plan1",
  code: "family",
  name: "Family care",
  pricePaise: 49_900,
  period: "MONTHLY",
  membersCovered: 3,
  consultsPerMonth: 4,
  consultsPerDay: 2,
  specialityIds: [],
  isActive: true,
  ...over,
});
const liveSub = (over: Row = {}): Row => ({
  id: "sub1",
  carePlanId: "plan1",
  userId: "pat",
  status: "ACTIVE",
  activeKey: "pat",
  coveredMemberIds: [],
  currentPeriodStart: new Date(NOW.getTime() - 5 * DAY),
  currentPeriodEnd: new Date(NOW.getTime() + 25 * DAY),
  ...over,
});

describe("care plan allowance", () => {
  it("counts at most the daily allowance when requests race", async () => {
    const { db, t } = setup({ carePlan: [plan()], carePlanSubscription: [liveSub()], carePlanUsage: [] });
    const results = await Promise.allSettled(
      [1, 2, 3, 4, 5].map((i) => db.$transaction((tx) => reserveCarePlanUse(tx, { subscriptionId: "sub1", consultId: `c${i}`, familyMemberId: null }, NOW))),
    );
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(2);
    expect((results.find((r) => r.status === "rejected") as PromiseRejectedResult).reason.code).toBe("CARE_PLAN_DAY_LIMIT");
    expect(t.carePlanUsage!.rows.filter((u) => u.counted !== false)).toHaveLength(2);
  });

  it("stops at the monthly allowance and frees a released use", async () => {
    const { dayKey, monthKey } = istKeys(NOW);
    const earlier = (id: string): Row => ({ id, subscriptionId: "sub1", instantConsultId: id, dayKey: "2026-12-02", monthKey, counted: true });
    const { db, t } = setup({
      carePlan: [plan({ consultsPerDay: 5 })],
      carePlanSubscription: [liveSub()],
      carePlanUsage: [earlier("u1"), earlier("u2"), earlier("u3"), { ...earlier("u4"), dayKey }],
    });
    await expect(db.$transaction((tx) => reserveCarePlanUse(tx, { subscriptionId: "sub1", consultId: "c9", familyMemberId: null }, NOW))).rejects.toMatchObject({
      code: "CARE_PLAN_MONTH_LIMIT",
    });
    t.carePlanUsage!.rows[0]!.counted = false;
    await expect(db.$transaction((tx) => reserveCarePlanUse(tx, { subscriptionId: "sub1", consultId: "c9", familyMemberId: null }, NOW))).resolves.toMatchObject({
      usedThisMonth: 4,
    });
  });
});

describe("plan-covered instant consult", () => {
  it("skips payment, counts the use and owes the doctor the plan rate on accept", async () => {
    const { db, t } = setup({
      systemSetting: [
        { key: "careplan.enabled", value: "true" },
        { key: "careplan.doctor_payout_paise", value: "25000" },
      ],
      carePlan: [plan()],
      carePlanSubscription: [liveSub()],
      carePlanUsage: [],
      carePlanPayout: [],
      payment: [],
      doctorProfile: [
        {
          id: "docA",
          userId: "userA",
          slug: "doc-a",
          displayName: "Dr A",
          verificationStatus: "APPROVED",
          instantConsultEnabled: true,
          instantOnlineUntil: new Date(NOW.getTime() + 3600_000),
          instantStartMin: null,
          instantEndMin: null,
          instantFeePaise: null,
          followUpFreeDays: 7,
          offersTelemedicine: true,
          user: { name: "Dr A" },
          specialities: [{ specialityId: "spec_gp", speciality: { name: "General Medicine" } }],
        },
      ],
    });
    const res = await createInstantConsult(
      db,
      "pat",
      { specialitySlug: "general-medicine", idempotencyKey: "plan-consult-1", useCarePlan: true },
      createSandboxProvider(),
      NOW,
    );
    expect(res.checkout).toBeNull();
    expect(res.consult).toMatchObject({ status: "QUEUED", coveredByPlan: true });
    expect(t.payment!.rows).toHaveLength(0);
    expect(t.carePlanUsage!.rows).toHaveLength(1);
    expect(t.instantConsult!.rows[0]).toMatchObject({ carePlanSubscriptionId: "sub1", doctorSharePaise: 25_000, platformFeePaise: 0 });

    await acceptInstantConsult(db, "userA", res.consult.id, NOW);
    expect(t.carePlanPayout!.rows).toHaveLength(1);
    expect(t.carePlanPayout!.rows[0]).toMatchObject({ doctorProfileId: "docA", amountPaise: 25_000, subscriptionId: "sub1" });
    expect(t.appointment!.rows[0]).toMatchObject({ paymentStatus: "NOT_REQUIRED", feePaise: 0 });
  });

  it("refuses with a clear error once today's allowance is used", async () => {
    const { dayKey, monthKey } = istKeys(NOW);
    const { db } = setup({
      systemSetting: [{ key: "careplan.enabled", value: "true" }],
      carePlan: [plan({ consultsPerDay: 1 })],
      carePlanSubscription: [liveSub()],
      carePlanUsage: [{ id: "u1", subscriptionId: "sub1", instantConsultId: "old", dayKey, monthKey, counted: true }],
      payment: [],
    });
    await expect(
      createInstantConsult(db, "pat", { specialitySlug: "general-medicine", idempotencyKey: "plan-consult-2", useCarePlan: true }, createSandboxProvider(), NOW),
    ).rejects.toMatchObject({ code: "CARE_PLAN_DAY_LIMIT", status: 409 });
  });

  it("is off unless the owner turns care plans on", async () => {
    const { db } = setup({ carePlan: [plan()], carePlanSubscription: [liveSub()], carePlanUsage: [], payment: [] });
    await expect(
      createInstantConsult(db, "pat", { specialitySlug: "general-medicine", idempotencyKey: "plan-consult-3", useCarePlan: true }, createSandboxProvider(), NOW),
    ).rejects.toMatchObject({ code: "CARE_PLANS_OFF" });
  });
});

/* ---------------- Referral credit ---------------- */

function referralDb(extra: Record<string, Row[]> = {}) {
  return setup({
    user: [
      { id: "inviter", phone: "+919800000001", createdAt: new Date(NOW.getTime() - 100 * DAY), name: "Asha" },
      { id: "friend", phone: "+919800000002", createdAt: new Date(NOW.getTime() - DAY), name: "Ravi Kumar" },
      { id: "twin", phone: "09800000001", createdAt: new Date(NOW.getTime() - DAY), name: "Twin" },
    ],
    referralCode: [{ id: "rc1", userId: "inviter", code: "ASHA2345" }],
    referral: [],
    payment: [],
    creditLedgerEntry: [],
    ...extra,
  });
}

describe("referral credit", () => {
  it("blocks self-referral and flags the inviter's own phone", async () => {
    const { db, t } = referralDb();
    await expect(claimReferral(db, "inviter", "ASHA2345", NOW)).rejects.toMatchObject({ code: "SELF_REFERRAL" });
    await expect(claimReferral(db, "twin", "asha2345", NOW)).resolves.toMatchObject({ status: "BLOCKED" });
    expect(t.referral!.rows[0]).toMatchObject({ blockedReason: "same_phone" });
    expect(await maybeRewardReferral(db, "twin", NOW)).toBe(false);
  });

  it("pays both sides once, after the friend's first completed paid visit", async () => {
    const { db, t } = referralDb();
    await claimReferral(db, "friend", "ASHA2345", NOW);
    // No completed paid visit yet.
    expect(await maybeRewardReferral(db, "friend", NOW)).toBe(false);
    t.appointment!.rows.push({ id: "a1", status: "COMPLETED" });
    t.payment!.rows.push({ id: "pf1", payerUserId: "friend", purpose: "APPOINTMENT", status: "PAID", amountPaise: 50_000, appointmentId: "a1", paidAt: NOW });
    const [first, second] = await Promise.all([maybeRewardReferral(db, "friend", NOW), maybeRewardReferral(db, "friend", NOW)]);
    expect([first, second].filter(Boolean)).toHaveLength(1);
    const earns = t.creditLedgerEntry!.rows.filter((r) => r.kind === "EARN");
    expect(earns.map((e) => e.userId).sort()).toEqual(["friend", "inviter"]);
    expect(earns.every((e) => e.amountPaise === 10_000)).toBe(true);
    expect(t.referral!.rows[0]).toMatchObject({ status: "REWARDED", qualifyingPaymentId: "pf1", inviteePhone: "9800000002" });
    expect(await maybeRewardReferral(db, "friend", NOW)).toBe(false);
    expect(t.creditLedgerEntry!.rows.filter((r) => r.kind === "EARN")).toHaveLength(2);
  });

  it("takes the credit back when the qualifying visit is refunded in full", async () => {
    const { db, t } = referralDb({ appointment: [{ id: "a1", status: "COMPLETED" }] });
    await claimReferral(db, "friend", "ASHA2345", NOW);
    t.payment!.rows.push({ id: "pf1", payerUserId: "friend", purpose: "APPOINTMENT", status: "PAID", amountPaise: 50_000, appointmentId: "a1", paidAt: NOW });
    await maybeRewardReferral(db, "friend", NOW);
    t.payment!.rows[0]!.status = "REFUNDED";
    t.refund!.rows.push({ id: "rf1", paymentId: "pf1", amountPaise: 50_000, status: "PROCESSED" });
    await onOfferPaymentRefunded(db, "pf1", NOW);
    expect(t.referral!.rows[0]!.status).toBe("REVERSED");
    expect(await creditBalance(db, "friend", NOW)).toBe(0);
    expect(await creditBalance(db, "inviter", NOW)).toBe(0);
    expect(t.creditLedgerEntry!.rows.filter((r) => r.kind === "REVERSE")).toHaveLength(2);
  });
});

describe("credit ledger", () => {
  it("expires unspent credit with an audit row", async () => {
    const { db, t } = setup({ creditLedgerEntry: [] });
    await earnCredit(db, { userId: "pat", amountPaise: 10_000, expiresAt: new Date(NOW.getTime() - 1000), note: "old" });
    await earnCredit(db, { userId: "pat", amountPaise: 5_000, expiresAt: new Date(NOW.getTime() + 10 * DAY), note: "new" });
    expect(await creditBalance(db, "pat", NOW)).toBe(5_000);
    expect(await expireCredits(db, NOW)).toEqual({ lots: 1, paise: 10_000 });
    expect(t.creditLedgerEntry!.rows.find((r) => r.kind === "EXPIRE")).toMatchObject({ amountPaise: -10_000 });
    // Ledger sum equals the live balance.
    expect(t.creditLedgerEntry!.rows.reduce((s, r) => s + (r.amountPaise as number), 0)).toBe(5_000);
  });

  it("puts spent credit back once when the payment is refunded", async () => {
    const { db, t } = setup({
      creditLedgerEntry: [],
      appointment: [{ id: "a1", status: "CANCELLED" }],
      payment: [{ id: "pay1", appointmentId: "a1", status: "REFUNDED", amountPaise: 20_000 }],
      refund: [{ id: "rf1", paymentId: "pay1", amountPaise: 20_000, status: "PROCESSED" }],
    });
    await earnCredit(db, { userId: "pat", amountPaise: 10_000, expiresAt: new Date(NOW.getTime() + 30 * DAY), note: "earned" });
    const spent = await db.$transaction((tx) => spendCredit(tx, { userId: "pat", paymentId: "pay1", maxPaise: 8_000, note: "checkout" }, NOW));
    expect(spent).toBe(8_000);
    expect(await creditBalance(db, "pat", NOW)).toBe(2_000);
    await onOfferPaymentRefunded(db, "pay1", NOW);
    expect(await restoreCreditSpend(db, "pay1", "again", NOW)).toBe(0);
    expect(await creditBalance(db, "pat", NOW)).toBe(10_000);
    expect(t.creditLedgerEntry!.rows.filter((r) => r.kind === "REVERSE")).toHaveLength(1);
  });
});
