import { z } from "zod";

export const WEBHOOK_EVENTS = [
  "*",
  "appointment.confirmed",
  "appointment.cancelled",
  "appointment.rescheduled",
  "appointment.queue_updated",
  "payment.captured",
  "prescription.issued",
  "review.created",
  "webhook.test",
] as const;

export type WebhookEventName = (typeof WEBHOOK_EVENTS)[number];

export const createWebhookEndpointSchema = z.object({
  name: z.string().trim().min(2).max(80),
  url: z
    .string()
    .trim()
    .url()
    .max(500)
    .refine((u) => u.startsWith("https://") || u.startsWith("http://localhost"), {
      message: "URL must be https:// (or http://localhost for local testing).",
    }),
  events: z
    .array(z.enum(WEBHOOK_EVENTS))
    .min(1)
    .max(32)
    .optional()
    .default(["*"]),
});

export type CreateWebhookEndpointInput = z.infer<
  typeof createWebhookEndpointSchema
>;

export const updateWebhookEndpointSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  url: z
    .string()
    .trim()
    .url()
    .max(500)
    .refine((u) => u.startsWith("https://") || u.startsWith("http://localhost"), {
      message: "URL must be https:// (or http://localhost for local testing).",
    })
    .optional(),
  events: z.array(z.enum(WEBHOOK_EVENTS)).min(1).max(32).optional(),
  enabled: z.boolean().optional(),
});

export type UpdateWebhookEndpointInput = z.infer<
  typeof updateWebhookEndpointSchema
>;

export const adminCreateWebhookEndpointSchema =
  createWebhookEndpointSchema.extend({
    clinicId: z.string().cuid().optional(),
    doctorProfileId: z.string().cuid().optional(),
  }).superRefine((val, ctx) => {
    const hasClinic = Boolean(val.clinicId);
    const hasDoctor = Boolean(val.doctorProfileId);
    if (hasClinic === hasDoctor) {
      ctx.addIssue({
        code: "custom",
        message: "Provide exactly one of clinicId or doctorProfileId.",
        path: ["clinicId"],
      });
    }
  });
