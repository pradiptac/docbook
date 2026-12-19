import type { PrismaClient } from "@docbook/database";
import { getSystemSetting } from "../settings/service";
import { buildTaxInclusiveBreakdown, type GstMode } from "../invoices/tax";

const DAY_MS = 86_400_000;
const IST_MS = 330 * 60_000;

/** Built-in values used until an admin saves Settings → Plans and offers. */
export const OFFERS_DEFAULTS = {
  /** Care plans stay hidden until the owner decides to launch them. */
  carePlansEnabled: false,
  /** What the plan pool pays the doctor per covered consult (₹200). */
  carePlanPayoutPaise: 20_000,
  referralEnabled: true,
  /** Credit each side gets (₹100). */
  referralCreditPaise: 10_000,
  referralExpiryDays: 90,
  /** A coupon and referral credit on the same order. */
  combineCouponAndCredit: false,
} as const;

/** Razorpay's smallest charge: discounts never take an order below ₹1. */
export const MIN_PAYABLE_PAISE = 100;

export type OffersConfig = {
  carePlansEnabled: boolean;
  carePlanPayoutPaise: number;
  referralEnabled: boolean;
  referralCreditPaise: number;
  referralExpiryDays: number;
  combineCouponAndCredit: boolean;
};

function intSetting(raw: string | null, fallback: number, min: number, max: number): number {
  if (raw == null || raw.trim() === "") return fallback;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < min || n > max) return fallback;
  return n;
}

function boolSetting(raw: string | null, fallback: boolean): boolean {
  if (raw == null || raw.trim() === "") return fallback;
  return raw === "true";
}

export async function getOffersConfig(db: PrismaClient): Promise<OffersConfig> {
  const [plans, payout, refOn, refAmt, refDays, combine] = await Promise.all([
    getSystemSetting(db, "careplan.enabled"),
    getSystemSetting(db, "careplan.doctor_payout_paise"),
    getSystemSetting(db, "referral.enabled"),
    getSystemSetting(db, "referral.credit_paise"),
    getSystemSetting(db, "referral.expiry_days"),
    getSystemSetting(db, "offers.combine_coupon_credit"),
  ]);
  const d = OFFERS_DEFAULTS;
  return {
    carePlansEnabled: boolSetting(plans.value, d.carePlansEnabled),
    carePlanPayoutPaise: intSetting(payout.value, d.carePlanPayoutPaise, 0, 1_000_000),
    referralEnabled: boolSetting(refOn.value, d.referralEnabled),
    referralCreditPaise: intSetting(refAmt.value, d.referralCreditPaise, 0, 1_000_000),
    referralExpiryDays: intSetting(refDays.value, d.referralExpiryDays, 1, 3650),
    combineCouponAndCredit: boolSetting(combine.value, d.combineCouponAndCredit),
  };
}

/* ---------------- Dates ---------------- */

/** IST calendar day (YYYY-MM-DD) and month (YYYY-MM) of an instant. */
export function istKeys(now = new Date()): { dayKey: string; monthKey: string } {
  const ist = new Date(now.getTime() + IST_MS).toISOString();
  return { dayKey: ist.slice(0, 10), monthKey: ist.slice(0, 7) };
}

export type PeriodValue = "MONTHLY" | "QUARTERLY" | "YEARLY";

export const PERIOD_MONTHS: Record<PeriodValue, number> = { MONTHLY: 1, QUARTERLY: 3, YEARLY: 12 };

/** End of a billing period that starts at `start` (same day of month, clamped). */
export function addPeriod(start: Date, period: PeriodValue): Date {
  const months = PERIOD_MONTHS[period];
  const d = new Date(start.getTime());
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + months);
  const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(day, last));
  return d;
}

/** A renewal that arrives a little late still keeps the plan live. */
export const PLAN_GRACE_MS = DAY_MS;

export function addDays(d: Date, days: number): Date {
  return new Date(d.getTime() + days * DAY_MS);
}

/* ---------------- Price maths ---------------- */

export type CouponTerms = {
  kind: "PERCENT" | "FLAT";
  value: number;
  maxDiscountPaise: number | null;
};

/** What a coupon takes off a fee (whole paise, never more than the fee). */
export function couponDiscountPaise(terms: CouponTerms, feePaise: number): number {
  if (feePaise <= 0) return 0;
  let off = terms.kind === "PERCENT" ? Math.floor((feePaise * Math.min(100, Math.max(0, terms.value))) / 100) : terms.value;
  if (terms.maxDiscountPaise != null) off = Math.min(off, terms.maxDiscountPaise);
  return Math.max(0, Math.min(off, feePaise));
}

export type OfferPrice = {
  /** Fee before offers (the doctor's fee or the consult price). */
  listPaise: number;
  /** Platform fee added on top (appointments). Never discounted. */
  extraPaise: number;
  discountPaise: number;
  creditPaise: number;
  /** What the patient pays (tax-inclusive). */
  payablePaise: number;
  taxablePaise: number;
  taxPaise: number;
  gstMode: GstMode;
  gstRateBps: number;
};

/**
 * The checkout sum: coupon off the fee, then credit, never below ₹1 so the
 * gateway can still take the order. GST is worked out on what is paid, the
 * same tax-inclusive way the invoice does it.
 */
export function priceWithOffers(input: {
  listPaise: number;
  extraPaise?: number;
  coupon?: CouponTerms | null;
  creditBalancePaise?: number;
  gst?: { mode?: GstMode; rateBps?: number };
}): OfferPrice {
  const listPaise = Math.max(0, Math.floor(input.listPaise));
  const extraPaise = Math.max(0, Math.floor(input.extraPaise ?? 0));
  const gross = listPaise + extraPaise;
  const room = Math.max(0, gross - MIN_PAYABLE_PAISE);
  const discountPaise = input.coupon ? Math.min(couponDiscountPaise(input.coupon, listPaise), room) : 0;
  const creditPaise = Math.min(Math.max(0, Math.floor(input.creditBalancePaise ?? 0)), room - discountPaise);
  const payablePaise = gross - discountPaise - creditPaise;
  const tax = buildTaxInclusiveBreakdown({
    totalPaise: payablePaise,
    lineDescription: "Consultation",
    mode: input.gst?.mode,
    rateBps: input.gst?.rateBps,
  });
  return {
    listPaise,
    extraPaise,
    discountPaise,
    creditPaise,
    payablePaise,
    taxablePaise: tax.taxablePaise,
    taxPaise: tax.taxPaise,
    gstMode: tax.mode,
    gstRateBps: tax.rateBps,
  };
}
