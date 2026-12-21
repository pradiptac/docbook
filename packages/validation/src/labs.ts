import { z } from "zod";
import { checkoutOffersSchema } from "./offers";

/* ---------------- Lab catalogue (lab portal) ---------------- */

export const LAB_ITEM_KINDS = ["TEST", "PACKAGE"] as const;
export const LAB_SAMPLE_TYPES = ["blood", "urine", "stool", "swab", "saliva", "imaging", "other"] as const;
export const LAB_COLLECTION_MODES = ["HOME", "LAB_VISIT"] as const;
/** Health checkup packages: who a package is for. */
export const CHECKUP_AUDIENCES = ["everyone", "women", "men", "seniors", "children", "diabetes", "heart"] as const;
export type CheckupAudience = (typeof CHECKUP_AUDIENCES)[number];
export type LabCollectionModeValue = (typeof LAB_COLLECTION_MODES)[number];

/** Statuses a lab can move an order to (cancel and report upload have their own routes). */
export const LAB_STAFF_STATUSES = ["SAMPLE_COLLECTED", "PROCESSING", "COMPLETED"] as const;

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .nullable()
    .transform((v) => (v ? v : null));

const pincodeSchema = z.string().trim().regex(/^[1-9]\d{5}$/, "Enter a 6-digit pincode.");

/** Lab staff: add or edit a test or package. */
export const labTestSchema = z.object({
  kind: z.enum(LAB_ITEM_KINDS).default("TEST"),
  name: z.string().trim().min(2, "Give the test a name.").max(120),
  description: optionalText(600),
  includes: z.array(z.string().trim().min(1).max(120)).max(60).default([]),
  pricePaise: z.number().int().min(100, "The price must be at least ₹1.").max(10_000_000),
  preparation: optionalText(400),
  turnaroundHours: z.number().int().min(1).max(24 * 30),
  sampleType: z.enum(LAB_SAMPLE_TYPES).default("blood"),
  homeCollection: z.boolean().default(true),
  concernIds: z.array(z.string().trim().min(1).max(64)).max(20).default([]),
  /** Packages only: who it is for, and whether a doctor reviews the results. */
  audience: z.enum(CHECKUP_AUDIENCES).nullable().optional().default(null),
  reviewIncluded: z.boolean().default(false),
  isActive: z.boolean().default(true),
  sortOrder: z.number().int().min(0).max(1000).default(0),
});

export type LabTestInput = z.infer<typeof labTestSchema>;

/** Lab staff: home collection area, fee and notice. */
export const labSettingsSchema = z.object({
  collectionPincodes: z.array(pincodeSchema).max(500).default([]),
  collectionFeePaise: z.number().int().min(0).max(500_000),
  noticeHours: z.number().int().min(0).max(72),
});

export type LabSettingsInput = z.infer<typeof labSettingsSchema>;

/** Lab staff: the weekly collection / visit windows (replaces the list). */
export const labWindowsSchema = z.object({
  windows: z
    .array(
      z
        .object({
          mode: z.enum(LAB_COLLECTION_MODES),
          weekday: z.number().int().min(0).max(6),
          startMin: z.number().int().min(0).max(1439),
          endMin: z.number().int().min(1).max(1440),
          capacity: z.number().int().min(1).max(200),
          isActive: z.boolean().default(true),
        })
        .refine((w) => w.endMin > w.startMin, { message: "A window must end after it starts.", path: ["endMin"] }),
    )
    .max(200),
});

export type LabWindowsInput = z.infer<typeof labWindowsSchema>;

export const labStatusSchema = z.object({
  status: z.enum(LAB_STAFF_STATUSES),
  note: optionalText(300),
});

export const labCancelSchema = z.object({
  reason: optionalText(300),
});

/* ---------------- Patient: browse, cart, order ---------------- */

export const labCatalogQuerySchema = z.object({
  q: z.string().trim().max(80).optional(),
  concern: z.string().trim().max(120).optional(),
  city: z.string().trim().max(80).optional(),
  lab: z.string().trim().max(120).optional(),
  kind: z.enum(LAB_ITEM_KINDS).optional(),
  limit: z.coerce.number().int().min(1).max(60).default(24),
  offset: z.coerce.number().int().min(0).max(5000).default(0),
});

export type LabCatalogQuery = z.infer<typeof labCatalogQuerySchema>;

export const labSlotsQuerySchema = z.object({
  clinicSlug: z.string().trim().min(1).max(120),
  mode: z.enum(LAB_COLLECTION_MODES),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD."),
});

export const labPincodeQuerySchema = z.object({
  clinicSlug: z.string().trim().min(1).max(120),
  pincode: pincodeSchema,
});

const testIdsSchema = z.array(z.string().trim().min(1).max(64)).min(1, "Add at least one test.").max(30);

/** Price preview and order body share the cart part. */
const labCartSchema = z.object({
  testIds: testIdsSchema,
  mode: z.enum(LAB_COLLECTION_MODES),
});

export const createLabBookingSchema = labCartSchema
  .extend({
    idempotencyKey: z.string().trim().min(8).max(120),
    /** Slot start (ISO) from the slots list. */
    slotStart: z.string().datetime({ offset: true }),
    familyMemberId: z.string().trim().min(1).max(64).optional().nullable(),
    addressLine: optionalText(300),
    pincode: pincodeSchema.optional().nullable(),
    contactPhone: optionalText(20),
    notes: optionalText(300),
    /** One-tap booking from a doctor's suggestion. */
    suggestionToken: z.string().trim().min(8).max(80).optional().nullable(),
  })
  .extend(checkoutOffersSchema.shape)
  .superRefine((v, ctx) => {
    if (v.mode === "HOME") {
      if (!v.pincode) ctx.addIssue({ code: "custom", message: "Enter the pincode for home collection.", path: ["pincode"] });
      if (!v.addressLine || v.addressLine.length < 8) {
        ctx.addIssue({ code: "custom", message: "Enter the address for home collection.", path: ["addressLine"] });
      }
    }
  });

export type CreateLabBookingInput = z.infer<typeof createLabBookingSchema>;

/* ---------------- Doctor suggestion ---------------- */

export const labSuggestionSchema = z.object({
  appointmentId: z.string().trim().min(1).max(64),
  testIds: testIdsSchema,
  note: optionalText(300),
});

export type LabSuggestionInput = z.infer<typeof labSuggestionSchema>;

/* ---------------- Admin ---------------- */

export const adminLabFlagSchema = z.object({
  isLab: z.boolean(),
});

/* ---------------- Booking widget ---------------- */

/** A host name, optionally "*." for every subdomain. No scheme, path or port. */
export const embedDomainSchema = z
  .string()
  .trim()
  .toLowerCase()
  .transform((v) => v.replace(/^https?:\/\//, "").replace(/\/.*$/, ""))
  .pipe(
    z
      .string()
      .max(253)
      .regex(
        /^(\*\.)?([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/,
        "Enter a site like example.com or *.example.com.",
      ),
  );

export const embedSettingsSchema = z.object({
  domains: z.array(embedDomainSchema).max(20),
});

/* ---------------- Sponsored listings ---------------- */

export const reachPackageSchema = z.object({
  name: z.string().trim().min(2).max(80),
  views: z.number().int().min(100).max(1_000_000),
  pricePaise: z.number().int().min(100).max(100_000_000),
  city: optionalText(80),
  specialityId: z.string().trim().max(64).optional().nullable().transform((v) => (v ? v : null)),
  validityDays: z.number().int().min(7).max(365).default(90),
  isActive: z.boolean().default(true),
  sortOrder: z.number().int().min(0).max(1000).default(0),
});

export type ReachPackageInput = z.infer<typeof reachPackageSchema>;

export const reachCheckoutSchema = z.object({
  packageId: z.string().trim().min(1).max(64),
  idempotencyKey: z.string().trim().min(8).max(120),
});

/** Batched listing events from the search page (beacon). */
export const reachEventsSchema = z.object({
  events: z
    .array(
      z.object({
        /** Doctor profile id. */
        d: z.string().trim().min(1).max(64),
        /** Campaign id for sponsored cards. */
        c: z.string().trim().max(64).optional().nullable(),
        p: z.enum(["featured", "sponsored"]),
        t: z.enum(["i", "c"]),
      }),
    )
    .min(1)
    .max(50),
});

export type ReachEventsInput = z.infer<typeof reachEventsSchema>;

/* ---------------- Wellness reminders ---------------- */

const minuteOfDay = z.number().int().min(0).max(1439);

export const wellnessReminderSchema = z
  .object({
    waterOn: z.boolean(),
    waterEveryMin: z.number().int().min(30).max(480),
    moveOn: z.boolean(),
    moveEveryMin: z.number().int().min(30).max(480),
    dayStartMin: minuteOfDay,
    dayEndMin: minuteOfDay,
    checkupOn: z.boolean(),
    checkupEveryMonths: z.number().int().min(1).max(36),
    quietStartMin: minuteOfDay.optional().nullable().transform((v) => v ?? null),
    quietEndMin: minuteOfDay.optional().nullable().transform((v) => v ?? null),
  })
  .refine((v) => v.dayEndMin > v.dayStartMin, { message: "The day must end after it starts.", path: ["dayEndMin"] })
  .refine((v) => (v.quietStartMin == null) === (v.quietEndMin == null), {
    message: "Set both ends of quiet hours, or neither.",
    path: ["quietEndMin"],
  });

export type WellnessReminderInput = z.infer<typeof wellnessReminderSchema>;
