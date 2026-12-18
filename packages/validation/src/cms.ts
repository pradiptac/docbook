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

export const upsertDltDraftSchema = z.object({
  key: z.string().trim().min(2).max(80),
  subject: z.string().trim().min(1).max(200).optional(),
  bodyText: z.string().trim().min(1).max(1000),
  dltHeader: z
    .string()
    .trim()
    .min(3)
    .max(6)
    .regex(/^[A-Za-z0-9]+$/, "DLT header must be 3–6 alphanumeric chars"),
});

export const submitDltTemplateSchema = z.object({
  key: z.string().trim().min(2).max(80),
  resubmit: z.boolean().optional().default(false),
});

export const rejectDltTemplateSchema = z.object({
  key: z.string().trim().min(2).max(80),
  reason: z.string().trim().min(3).max(500),
});

export type UpsertNotificationTemplateInput = z.infer<
  typeof upsertNotificationTemplateSchema
>;
export type UpsertSeoPageInput = z.infer<typeof upsertSeoPageSchema>;
export type CreateSupportTicketInput = z.infer<typeof createSupportTicketSchema>;
export type UpdateSupportTicketInput = z.infer<typeof updateSupportTicketSchema>;
export type UpsertDltDraftInput = z.infer<typeof upsertDltDraftSchema>;
export type SubmitDltTemplateInput = z.infer<typeof submitDltTemplateSchema>;
export type RejectDltTemplateInput = z.infer<typeof rejectDltTemplateSchema>;

export const updateLandingTemplateSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  description: z.string().trim().max(500).nullable().optional(),
  isEnabled: z.boolean().optional(),
  sortOrder: z.number().int().min(0).max(999).optional(),
  config: z
    .object({
      heroStyle: z
        .enum(["classic", "split", "editorial", "compact"])
        .optional(),
      density: z.enum(["comfortable", "compact"]).optional(),
      sections: z
        .array(
          z.object({
            id: z.string().min(1).max(40),
            enabled: z.boolean(),
          }),
        )
        .max(20)
        .optional(),
    })
    .optional(),
});

export const assignLandingTemplateSchema = z.object({
  landingTemplateId: z.string().min(1).nullable(),
  overrides: z.record(z.string(), z.unknown()).optional(),
});

const optionalOgImageUrl = z.preprocess(
  (v) => (v === "" || v === undefined ? null : v),
  z.string().trim().url().max(500).nullable().optional(),
);

export const saveFrontpageDraftSchema = z.object({
  draftData: z.record(z.string(), z.unknown()),
  bodyHtml: z.string().max(500_000).nullable().optional(),
  landingTemplateId: z.string().min(1).nullable().optional(),
  seoTitle: z.string().trim().max(120).nullable().optional(),
  seoDescription: z.string().trim().max(320).nullable().optional(),
  ogImageUrl: optionalOgImageUrl,
});

export const cmsPageCategorySchema = z.enum(["home", "general", "landing"]);

export const createCmsPageSchema = z.object({
  slug: z
    .string()
    .trim()
    .min(2)
    .max(80)
    .regex(
      /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
      "Slug must be lowercase letters, numbers, and hyphens",
    ),
  title: z.string().trim().min(1).max(160),
  category: z.enum(["home", "general"]).default("general"),
  bodyHtml: z.string().max(500_000).nullable().optional(),
  landingTemplateId: z.string().min(1).nullable().optional(),
  seoTitle: z.string().trim().max(120).nullable().optional(),
  seoDescription: z.string().trim().max(320).nullable().optional(),
  ogImageUrl: optionalOgImageUrl,
});

export const saveCmsPageDraftSchema = z.object({
  title: z.string().trim().min(1).max(160).optional(),
  draftData: z.record(z.string(), z.unknown()).optional(),
  bodyHtml: z.string().max(500_000).nullable().optional(),
  landingTemplateId: z.string().min(1).nullable().optional(),
  seoTitle: z.string().trim().max(120).nullable().optional(),
  seoDescription: z.string().trim().max(320).nullable().optional(),
  ogImageUrl: optionalOgImageUrl,
});

export type UpdateLandingTemplateInput = z.infer<
  typeof updateLandingTemplateSchema
>;
export type AssignLandingTemplateInput = z.infer<
  typeof assignLandingTemplateSchema
>;
export type SaveFrontpageDraftInput = z.infer<typeof saveFrontpageDraftSchema>;
export type CreateCmsPageInput = z.infer<typeof createCmsPageSchema>;
export type SaveCmsPageDraftInput = z.infer<typeof saveCmsPageDraftSchema>;
