import { z } from "zod";
import { preferredLocaleSchema } from "./patient";

/* Medical tourism request bodies. business-logic checks the same limits again
 * with messages for people; these keep out wrong types and unknown shapes. */

const text = (max: number) => z.string().trim().max(max).nullish();
const day = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a valid date.")
  .nullish();

export const TOURISM_HELPER_ROLES = ["CAREGIVER", "COMPANION"] as const;
const helperRole = z.enum(TOURISM_HELPER_ROLES);

/** Open a request, or replace its details. */
export const tourismCaseSchema = z
  .object({
    treatmentInterest: z
      .string()
      .trim()
      .min(1, "Tell us the treatment you need.")
      .max(160),
    destinationCity: text(80),
    /** "Not sure yet". */
    cityUndecided: z.boolean().optional(),
    travelFrom: day,
    travelTo: day,
    partySize: z.number().int().min(1).max(20).nullish(),
    preferredLanguage: preferredLocaleSchema.nullish(),
    homeCountry: z
      .string()
      .regex(/^[A-Za-z]{2}$/, "Choose your home country.")
      .nullish(),
    contactPhone: text(40),
    contactEmail: text(254),
    accessibilityNeeds: text(500),
    summary: text(2000),
  })
  .refine((v) => Boolean(v.contactPhone || v.contactEmail), {
    message: "Add a phone number or an email address, so we can reach you.",
    path: ["contactPhone"],
  })
  .transform((v) => ({ ...v, destinationCity: v.destinationCity || null }));

export const tourismStatusSchema = z.object({
  to: z.enum([
    "SUBMITTED",
    "TRIAGE",
    "PROVIDER_MATCHING",
    "OPTIONS_READY",
    "CONFIRMED",
    "IN_PROGRESS",
    "CLOSED",
    "PAUSED",
    "CANCELLED",
  ]),
  closureReason: text(500),
  /** The refund the person was shown before cancelling; null: no fee was paid. */
  cancelRefundPaise: z.number().int().min(0).nullish(),
});

export const tourismInviteSchema = z.object({
  phone: z.string().trim().min(1).max(40),
  role: helperRole,
  seesDocuments: z.boolean().optional(),
});
export const tourismInviteWithdrawSchema = tourismInviteSchema.pick({
  phone: true,
});
export const tourismInviteAnswerSchema = z.object({
  answer: z.enum(["accept", "decline"]),
});
export const tourismInviteLinkSchema = z.object({ role: helperRole });
export const tourismInviteTokenSchema = z.object({
  token: z.string().min(1).max(200),
});
export const tourismMemberAccessSchema = z.object({
  seesDocuments: z.boolean(),
});

/** Share records. `textVersion` is the consent text on the screen; it must be the current one. */
export const tourismConsentSchema = z.object({
  recipient: z.object({
    kind: z.enum(["doctor", "clinic"]),
    id: z.string().min(1).max(100),
  }),
  purpose: z.enum(["treatment_options", "treatment_planning", "follow_up"]),
  recordIds: z.array(z.string().min(1).max(100)).min(1).max(50),
  /** Last day of sharing, up to 180 days ahead. */
  until: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose an end date."),
  textVersion: z.string().min(1).max(40),
  textLanguage: preferredLocaleSchema,
  confirmed: z.literal(true, "Tick the box to agree."),
});
export const tourismRecipientQuerySchema = z.object({
  kind: z.enum(["doctor", "clinic"]),
  q: z.string().trim().max(60).default(""),
});

export const tourismAssignSchema = z.object({
  coordinatorUserId: z.string().min(1).max(100).nullable(),
});
export const tourismDeskSchema = z.object({
  nextAction: text(300),
  nextActionDue: z.union([day, z.literal("")]),
  urgent: z.boolean().optional(),
});
export const tourismNoteSchema = z.object({
  body: z.string().trim().min(1, "Write the note first.").max(2000),
});
export const tourismQueueQuerySchema = z.object({
  view: z
    .enum(["unassigned", "mine", "urgent", "overdue", "open", "closed"])
    .optional(),
  search: z.string().trim().max(20).optional(),
  cursor: z.string().max(100).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
});

/* ---------------- Requests to providers ---------------- */

const providerKind = z.enum(["DOCTOR", "CLINIC", "LAB"]);
const id = z.string().min(1).max(100);

export const tourismProviderQuerySchema = z.object({
  kind: providerKind,
  q: z.string().trim().max(60).default(""),
});
export const tourismRequestSchema = z.object({
  kind: providerKind,
  providerId: id,
  treatment: z
    .string()
    .trim()
    .min(1, "Write what the request is about.")
    .max(160),
  message: text(1000),
  includeDates: z.boolean().optional(),
  includeLanguage: z.boolean().optional(),
  recordsWanted: z.boolean().optional(),
  idempotencyKey: id,
});
/** The patient sends a request, or not. `textVersion` is the consent text on the screen. */
export const tourismApprovalSchema = z.discriminatedUnion("send", [
  z.object({
    send: z.literal(true),
    textVersion: z.string().min(1).max(40),
    textLanguage: preferredLocaleSchema,
    confirmed: z.literal(true, "Tick the box to agree."),
  }),
  z.object({ send: z.literal(false) }),
]);
export const tourismAnswerSchema = z.object({
  questionId: id,
  answer: z.string().trim().min(1, "Write your answer first.").max(1000),
});
export const tourismDecisionSchema = z.object({
  answer: z.enum(["choose", "decline", "undo"]),
  /** The estimate on the screen. */
  optionId: id,
});
export const tourismLinkBookingSchema = z.object({ bookingId: id });

const isoDay = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a valid date.");
export const tourismOptionSchema = z.object({
  service: z.string().trim().min(1, "Write the treatment or service.").max(160),
  /** Whole paise. */
  minPaise: z.number().int().positive(),
  maxPaise: z.number().int().positive(),
  included: text(1000),
  notIncluded: text(1000),
  earliestDate: isoDay,
  stayDays: z.number().int().min(0).max(365).nullish(),
  validUntil: isoDay,
  note: text(1000),
  /** The estimate this one takes the place of, or null for the first. */
  replaces: id.nullable(),
});
export const tourismProviderAreaSchema = z.object({
  area: z.enum(["doctor", "clinic"]),
});
export const tourismOptionWithdrawSchema = z.object({ optionId: id });
export const tourismQuestionSchema = z.object({
  question: z.string().trim().min(1, "Write the question first.").max(500),
});

/* ---------------- Travel partners ---------------- */

export const tourismPartnerTypeSchema = z.enum([
  "TRAVEL_AGENT",
  "HOTEL",
  "TRANSPORT",
  "LOCAL_HELPER",
  "INTERPRETER",
]);
export const tourismPartnerSchema = z.object({
  type: tourismPartnerTypeSchema,
  businessName: z
    .string()
    .trim()
    .min(1, "Enter the name of your business.")
    .max(120),
  contactName: z.string().trim().min(1, "Enter who we can ask for.").max(80),
  phone: z.string().trim().min(1, "Enter a phone number.").max(40),
  email: text(254),
  cities: z
    .array(z.string().min(1).max(80))
    .min(1, "Choose at least one city.")
    .max(20),
  languages: z
    .array(preferredLocaleSchema)
    .min(1, "Choose at least one language.")
    .max(20),
  about: text(600),
  registration: text(120),
});
export const tourismPartnerReviewQuerySchema = z.object({
  status: z
    .enum(["SUBMITTED", "APPROVED", "SUSPENDED", "REFUSED"])
    .default("SUBMITTED"),
});
export const tourismPartnerDecisionSchema = z.object({
  answer: z.enum(["approve", "refuse", "suspend", "reinstate"]),
  /** How often it was sent in, as on the reviewer's screen. */
  submissions: z.number().int().min(0),
  reason: text(500),
});

export const tourismPartnerSearchSchema = z.object({
  type: tourismPartnerTypeSchema,
  city: z.string().trim().max(80).optional(),
  language: z.string().trim().max(10).optional(),
});
export const tourismPartnerRequestSchema = z.object({
  partnerId: id,
  city: z.string().trim().min(1, "Choose a city.").max(80),
  dateFrom: isoDay,
  dateTo: isoDay,
  travellers: z.number().int().min(1).max(20),
  language: preferredLocaleSchema.nullish(),
  message: text(1000),
  idempotencyKey: id,
});
export const tourismPartnerApprovalSchema = z.discriminatedUnion("send", [
  z.object({
    send: z.literal(true),
    /** The accessibility needs on the screen, if the patient ticked them. */
    needs: z.string().max(500).nullable(),
    textVersion: z.string().min(1).max(40),
    textLanguage: preferredLocaleSchema,
    confirmed: z.literal(true, "Tick the box to agree."),
  }),
  z.object({ send: z.literal(false) }),
]);
export const tourismQuoteDecisionSchema = z.object({
  answer: z.enum(["choose", "decline"]),
  /** The quote on the screen. */
  quoteId: id,
});
export const tourismPhoneSchema = z.object({
  /** The number on the screen. */
  phone: z.string().min(1).max(40),
  textVersion: z.string().min(1).max(40),
  textLanguage: preferredLocaleSchema,
  confirmed: z.literal(true, "Tick the box to agree."),
});
export const tourismQuoteSchema = z.object({
  /** Whole paise. */
  totalPaise: z.number().int().positive(),
  dateFrom: isoDay,
  dateTo: isoDay,
  validUntil: isoDay,
  included: z.string().trim().min(1, "Write what is included.").max(1000),
  notIncluded: text(1000),
  cancellation: z
    .string()
    .trim()
    .min(1, "Write your cancellation terms.")
    .max(1000),
  /** The quote this one takes the place of, or null for the first. */
  replaces: id.nullable(),
});
export const tourismQuoteWithdrawSchema = z.object({ quoteId: id });
const progress = z.enum(["CONFIRMED", "IN_PROGRESS", "DONE", "CANNOT"]);
export const tourismProgressSchema = z.object({
  /** The step on the screen, or null before the first. */
  from: progress.nullable(),
  to: progress,
  bookingReference: text(60),
  reason: text(500),
});

/* ---------------- Trip plan ---------------- */

const planTime = z.object({
  local: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, "Enter the date and time."),
  zone: z.string().min(1, "Choose the time zone.").max(60),
  /** When the clocks show this time twice that day: which one. */
  twice: z.enum(["first", "second"]).nullish(),
});
export const tourismPlanItemSchema = z.object({
  type: z.enum([
    "TRAVEL",
    "STAY",
    "TRANSPORT",
    "APPOINTMENT",
    "HELPER",
    "OTHER",
  ]),
  status: z.enum(["PLANNED", "CONFIRMED", "DONE", "CANCELLED"]),
  title: z.string().trim().min(1, "Enter a title.").max(120),
  place: text(160),
  note: text(500),
  start: planTime,
  end: planTime.nullish(),
  partnerRequestId: id.nullish(),
});
export const tourismPlanAddSchema = tourismPlanItemSchema.extend({
  idempotencyKey: id,
});
export const tourismPlanUpdateSchema = tourismPlanItemSchema.extend({
  version: z.number().int().positive(),
});
export const tourismPlanRemoveSchema = z.object({
  version: z.number().int().positive(),
});

/** Agree to the coordination fee. `key` and `textVersion` name the terms on the screen. */
export const tourismFeeStartSchema = z.object({
  key: z.string().min(1).max(100),
  textVersion: z.string().min(1).max(40),
  textLanguage: preferredLocaleSchema,
  confirmed: z.literal(true, "Tick the box to agree."),
});
export const tourismFeeRefundSchema = z.object({
  /** Send it again, or it was seen at the gateway. */
  action: z.enum(["retry", "done"]),
});
