import { z } from "zod";
import { phoneNumberSchema } from "./phone";

/* ---------------- Patient care plans ---------------- */

export const CARE_PLAN_PERIODS = ["MONTHLY", "QUARTERLY", "YEARLY"] as const;
export type CarePlanPeriodValue = (typeof CARE_PLAN_PERIODS)[number];

const idList = z.array(z.string().trim().min(1).max(64)).max(200).default([]);

/** Super Admin: create or edit a patient care plan. */
export const carePlanSchema = z
  .object({
    code: z
      .string()
      .trim()
      .toLowerCase()
      .regex(/^[a-z0-9][a-z0-9-]{1,39}$/, "Use 2-40 lower-case letters, digits or dashes."),
    name: z.string().trim().min(2, "Give the plan a name.").max(80),
    description: z
      .string()
      .trim()
      .max(400)
      .optional()
      .nullable()
      .transform((v) => (v ? v : null)),
    pricePaise: z.number().int().min(100, "The price must be at least ₹1.").max(10_000_000),
    period: z.enum(CARE_PLAN_PERIODS),
    membersCovered: z.number().int().min(1).max(10),
    consultsPerMonth: z.number().int().min(1).max(200),
    consultsPerDay: z.number().int().min(1).max(20),
    specialityIds: idList,
    isActive: z.boolean().default(true),
    sortOrder: z.number().int().min(0).max(1000).default(0),
  })
  .refine((v) => v.consultsPerDay <= v.consultsPerMonth, {
    message: "Consults per day can't be more than per month.",
    path: ["consultsPerDay"],
  });

export type CarePlanInput = z.infer<typeof carePlanSchema>;

export const carePlanCheckoutSchema = z.object({
  planCode: z.string().trim().min(1).max(40),
  idempotencyKey: z.string().trim().min(8).max(120),
});

export type CarePlanCheckoutInput = z.infer<typeof carePlanCheckoutSchema>;

/** Patient picks which family members the plan covers (besides themself). */
export const carePlanMembersSchema = z.object({
  memberIds: z.array(z.string().trim().min(1).max(64)).max(10),
});

/* ---------------- Coupons ---------------- */

export const COUPON_KINDS = ["PERCENT", "FLAT"] as const;
export const COUPON_SCOPES = ["ALL", "SPECIALITIES", "DOCTORS", "INSTANT_CONSULT", "APPOINTMENTS", "LAB_TESTS"] as const;

/** A coupon code as typed: trimmed and upper-cased. */
export const couponCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9][A-Z0-9_-]{2,23}$/, "Codes are 3-24 letters, digits, dashes or underscores.");

const optionalInt = (min: number, max: number) => z.number().int().min(min).max(max).optional().nullable().transform((v) => v ?? null);
const optionalDate = z
  .string()
  .trim()
  .optional()
  .nullable()
  .transform((v, ctx) => {
    if (!v) return null;
    const d = new Date(v);
    if (Number.isNaN(d.getTime())) {
      ctx.addIssue({ code: "custom", message: "Enter a valid date." });
      return z.NEVER;
    }
    return d;
  });

/** Super Admin: create or edit a coupon. */
export const couponSchema = z
  .object({
    code: couponCodeSchema,
    description: z
      .string()
      .trim()
      .max(200)
      .optional()
      .nullable()
      .transform((v) => (v ? v : null)),
    kind: z.enum(COUPON_KINDS),
    value: z.number().int().min(1),
    maxDiscountPaise: optionalInt(100, 10_000_000),
    totalLimit: optionalInt(1, 1_000_000),
    perUserLimit: optionalInt(1, 1000),
    startsAt: optionalDate,
    endsAt: optionalDate,
    firstVisitOnly: z.boolean().default(false),
    scope: z.enum(COUPON_SCOPES).default("ALL"),
    specialityIds: idList,
    doctorProfileIds: idList,
    isActive: z.boolean().default(true),
  })
  .superRefine((v, ctx) => {
    if (v.kind === "PERCENT" && v.value > 100) ctx.addIssue({ code: "custom", path: ["value"], message: "A percentage can be at most 100." });
    if (v.kind === "FLAT" && v.value < 100) ctx.addIssue({ code: "custom", path: ["value"], message: "A flat discount must be at least ₹1." });
    if (v.startsAt && v.endsAt && v.endsAt <= v.startsAt) ctx.addIssue({ code: "custom", path: ["endsAt"], message: "The end must be after the start." });
    if (v.scope === "SPECIALITIES" && v.specialityIds.length === 0) ctx.addIssue({ code: "custom", path: ["specialityIds"], message: "Pick at least one speciality." });
    if (v.scope === "DOCTORS" && v.doctorProfileIds.length === 0) ctx.addIssue({ code: "custom", path: ["doctorProfileIds"], message: "Pick at least one doctor." });
  });

export type CouponInput = z.infer<typeof couponSchema>;

/** Optional offers sent with a checkout. */
export const checkoutOffersSchema = z.object({
  couponCode: couponCodeSchema.optional().nullable().or(z.literal("").transform(() => null)),
  useCredit: z.boolean().optional(),
});

/** Price preview at checkout: what a coupon and credit would take off. */
export const offerQuoteSchema = z
  .object({
    kind: z.enum(["appointment", "instant_consult", "lab_order"]),
    /** A held visit (exact fee) … */
    appointmentId: z.string().trim().min(1).max(64).optional().nullable(),
    /** … or the doctor and slot fee before the hold exists. */
    doctorSlug: z.string().trim().min(1).max(160).optional().nullable(),
    feePaise: z.number().int().min(0).max(10_000_000).optional().nullable(),
    concernSlug: z.string().trim().min(1).max(120).optional().nullable(),
    specialitySlug: z.string().trim().min(1).max(120).optional().nullable(),
    /** Lab order: the cart and how the sample is taken. */
    testIds: z.array(z.string().trim().min(1).max(64)).max(30).optional().nullable(),
    mode: z.enum(["HOME", "LAB_VISIT"]).optional().nullable(),
  })
  .extend(checkoutOffersSchema.shape)
  .refine(
    (v) =>
      v.kind === "appointment"
        ? Boolean(v.appointmentId || v.doctorSlug)
        : v.kind === "lab_order"
          ? Boolean(v.testIds?.length && v.mode)
          : Boolean(v.concernSlug || v.specialitySlug),
    { message: "Say what the price is for." },
  );

export type OfferQuoteInput = z.infer<typeof offerQuoteSchema>;

/* ---------------- Referrals and the app link ---------------- */

export const referralCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9]{4,16}$/, "Check the invite code.");

export const referralClaimSchema = z.object({ code: referralCodeSchema });

export const appLinkSmsSchema = z.object({ phone: phoneNumberSchema });
