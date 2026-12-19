import { z } from "zod";
import { prescriptionItemSchema } from "./prescription";
import { checkoutOffersSchema } from "./offers";

/** Longest text message in an instant consult chat. */
export const CONSULT_MESSAGE_MAX = 2000;

/** Patient starts an instant consult: a concern or a speciality, never both empty. */
export const createInstantConsultSchema = z
  .object({
    concernSlug: z.string().trim().min(1).max(120).optional().nullable(),
    specialitySlug: z.string().trim().min(1).max(120).optional().nullable(),
    familyMemberId: z.string().trim().min(1).max(64).optional().nullable(),
    symptoms: z
      .string()
      .trim()
      .max(500)
      .optional()
      .nullable()
      .transform((v) => (v ? v : null)),
    idempotencyKey: z.string().trim().min(8).max(120),
    /** Use the patient's care plan allowance instead of paying. */
    useCarePlan: z.boolean().optional(),
  })
  .extend(checkoutOffersSchema.shape)
  .refine((v) => Boolean(v.concernSlug || v.specialitySlug), {
    message: "Pick a health concern or a speciality.",
    path: ["specialitySlug"],
  });

export type CreateInstantConsultInput = z.infer<typeof createInstantConsultSchema>;

export const consultMessageSchema = z.object({
  body: z.string().trim().min(1, "Write a message first.").max(CONSULT_MESSAGE_MAX),
});

export type ConsultMessageInput = z.infer<typeof consultMessageSchema>;

/** Doctor closes the consult: a short summary and, optionally, a prescription. */
export const endInstantConsultSchema = z.object({
  summary: z.string().trim().min(3, "Write a short summary for the patient.").max(2000),
  advice: z
    .string()
    .trim()
    .max(2000)
    .optional()
    .nullable()
    .transform((v) => (v ? v : null)),
  items: z.array(prescriptionItemSchema).max(30).optional().default([]),
});

export type EndInstantConsultInput = z.infer<typeof endInstantConsultSchema>;

const istMinute = z.number().int().min(0).max(1439);

/** Doctor's instant consult preferences (all optional: send only what changes). */
export const instantConsultSettingsSchema = z
  .object({
    enabled: z.boolean().optional(),
    /** Go online for this many hours (0 = go offline). */
    onlineHours: z.number().int().min(0).max(12).optional(),
    startMin: istMinute.nullable().optional(),
    endMin: istMinute.nullable().optional(),
    minFeePaise: z.number().int().min(0).max(500_000_00).nullable().optional(),
    followUpFreeDays: z.number().int().min(0).max(30).optional(),
  })
  .refine((v) => v.startMin == null || v.endMin == null || v.startMin !== v.endMin, {
    message: "Start and end hours can't be the same.",
    path: ["endMin"],
  });

export type InstantConsultSettingsInput = z.infer<typeof instantConsultSettingsSchema>;

/** Admin price list: one row per speciality or health concern. */
export const instantConsultPriceSchema = z.object({
  kind: z.enum(["speciality", "concern"]),
  id: z.string().trim().min(1).max(64),
  /** Null clears the price (falls back to the speciality or platform default). */
  feePaise: z.number().int().min(0).max(500_000_00).nullable(),
});

export type InstantConsultPriceInput = z.infer<typeof instantConsultPriceSchema>;

export const INSTANT_CONSULT_STATUSES = [
  "PENDING_PAYMENT",
  "QUEUED",
  "ACTIVE",
  "COMPLETED",
  "EXPIRED",
  "CANCELLED",
] as const;

export const adminConsultListQuerySchema = z.object({
  status: z.enum(INSTANT_CONSULT_STATUSES).optional(),
  limit: z.coerce.number().int().min(1).max(200).default(50),
  offset: z.coerce.number().int().min(0).default(0),
});
