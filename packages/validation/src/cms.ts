import { z } from "zod";

export const upsertNotificationTemplateSchema = z.object({
  key: z.string().trim().min(2).max(80),
  channel: z.enum(["EMAIL", "PUSH", "SMS"]).default("EMAIL"),
  subject: z.string().trim().min(1).max(200),
  bodyText: z.string().trim().min(1).max(20_000),
  bodyHtml: z.string().trim().max(50_000).optional().nullable(),
});

export const upsertSeoPageSchema = z.object({
  path: z
    .string()
    .trim()
    .min(1)
    .max(200)
    .regex(/^\/[a-zA-Z0-9\-/_]*$/, "Path must start with /"),
  title: z.string().trim().min(1).max(120),
  description: z.string().trim().min(1).max(320),
  noIndex: z.boolean().optional().default(false),
});

export const createSupportTicketSchema = z.object({
  email: z.string().trim().email().max(255),
  subject: z.string().trim().min(3).max(160),
  body: z.string().trim().min(10).max(5000),
});

export const updateSupportTicketSchema = z.object({
  status: z.enum(["OPEN", "IN_PROGRESS", "RESOLVED", "CLOSED"]).optional(),
  adminNote: z.string().trim().max(2000).optional().nullable(),
});

export type UpsertNotificationTemplateInput = z.infer<
  typeof upsertNotificationTemplateSchema
>;
export type UpsertSeoPageInput = z.infer<typeof upsertSeoPageSchema>;
export type CreateSupportTicketInput = z.infer<typeof createSupportTicketSchema>;
export type UpdateSupportTicketInput = z.infer<typeof updateSupportTicketSchema>;
