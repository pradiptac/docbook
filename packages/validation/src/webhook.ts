import { z } from "zod";

function isPublicHttpsUrl(raw: string): boolean {
  if (!raw.startsWith("https://")) return false;
  try {
    // Avoid DOM lib dependency in this package — parse host manually.
    const withoutProtocol = raw.slice("https://".length);
    const authority = withoutProtocol.split(/[/?#]/, 1)[0] ?? "";
    const hostPort = authority.includes("@")
      ? (authority.split("@").pop() ?? "")
      : authority;
    let host = hostPort;
    if (hostPort.startsWith("[")) {
      const end = hostPort.indexOf("]");
      host = end > 0 ? hostPort.slice(1, end) : "";
    } else {
      host = hostPort.split(":")[0] ?? "";
    }
    host = host.toLowerCase();
    if (!host) return false;
    if (
      host === "localhost" ||
      host === "127.0.0.1" ||
      host === "::1" ||
      host.endsWith(".local") ||
      host.endsWith(".internal")
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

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
    .refine((u) => isPublicHttpsUrl(u), {
      message: "Webhook URL must be a public https host (no localhost).",
    }),
  events: z
    .array(z.enum(WEBHOOK_EVENTS))
    .min(1)
    .max(32)
    .optional()
    .default(["appointment.confirmed"]),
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
    .refine((u) => isPublicHttpsUrl(u), {
      message: "Webhook URL must be a public https host (no localhost).",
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
