import { z } from "zod";

export const adminVerificationDecisionSchema = z.object({
  decision: z.enum(["approve", "reject", "suspend", "under_review"]),
  rejectionReason: z.string().trim().min(1).max(500).optional(),
});

export type AdminVerificationDecision = z.infer<
  typeof adminVerificationDecisionSchema
>;

export const adminUserRoleSchema = z.object({
  role: z.enum([
    "PATIENT",
    "DOCTOR",
    "CLINIC_OWNER",
    "CLINIC_STAFF",
    "SUPER_ADMIN",
    "TOURISM_COORDINATOR",
  ]),
});

export type AdminUserRoleInput = z.infer<typeof adminUserRoleSchema>;

const catalogSlugSchema = z
  .string()
  .trim()
  .min(2)
  .max(80)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);

export const adminCatalogCreateSchema = z.object({
  name: z.string().trim().min(2).max(120),
  slug: catalogSlugSchema.optional(),
  sortOrder: z.number().int().optional(),
  isActive: z.boolean().optional(),
});

export const adminCatalogUpdateSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  slug: catalogSlugSchema.optional(),
  sortOrder: z.number().int().optional(),
  isActive: z.boolean().optional(),
});

/** @deprecated Prefer adminCatalogCreateSchema */
export const adminSpecialityCreateSchema = adminCatalogCreateSchema;
/** @deprecated Prefer adminCatalogUpdateSchema */
export const adminSpecialityUpdateSchema = adminCatalogUpdateSchema;

export const adminPlanFeatureSchema = z.object({
  featureKey: z.string().trim().min(1).max(80),
  enabled: z.boolean(),
  limitValue: z.number().int().nonnegative().nullable(),
});

export const adminPlanCreateSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2)
    .max(64)
    .regex(/^[a-z][a-z0-9_]*$/),
  name: z.string().trim().min(2).max(80),
  audience: z.enum(["DOCTOR", "CLINIC"]),
  description: z.string().trim().max(500).optional(),
  pricePaise: z.number().int().nonnegative().nullable().optional(),
  billingInterval: z.string().trim().max(32).nullable().optional(),
  sortOrder: z.number().int().optional(),
  isPlaceholder: z.boolean().optional(),
  features: z.array(adminPlanFeatureSchema).default([]),
});

export const adminPlanUpdateSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  description: z.string().trim().max(500).nullable().optional(),
  pricePaise: z.number().int().nonnegative().nullable().optional(),
  billingInterval: z.string().trim().max(32).nullable().optional(),
  sortOrder: z.number().int().optional(),
  isActive: z.boolean().optional(),
  isPlaceholder: z.boolean().optional(),
  features: z.array(adminPlanFeatureSchema).optional(),
});

export const adminGrantPlanSchema = z.object({
  planCode: z.string().trim().min(1).max(64),
  ownerKind: z.enum(["doctor", "clinic"]),
  ownerId: z.string().trim().min(1),
});

export type AdminGrantPlanInput = z.infer<typeof adminGrantPlanSchema>;

export const adminSettingsCategorySchema = z.enum([
  "general",
  "email",
  "sms",
  "whatsapp",
  "payments",
  "security",
  "ai",
]);

export const adminSettingsFieldPatchSchema = z.object({
  key: z.string().trim().min(1).max(120),
  value: z.string().max(4000).nullable().optional(),
  /** Omit or empty string keeps existing secret; null clears when clearSecret. */
  secretValue: z.string().max(4000).nullable().optional(),
  clearSecret: z.boolean().optional(),
  isSecret: z.boolean().optional(),
});

export const adminSettingsPatchSchema = z.object({
  fields: z.array(adminSettingsFieldPatchSchema).min(1).max(40),
});

export type AdminSettingsPatch = z.infer<typeof adminSettingsPatchSchema>;

export const adminSettingsTestSchema = z.object({
  to: z.string().trim().email().optional(),
});

export type AdminSettingsTest = z.infer<typeof adminSettingsTestSchema>;

export const adminDemoFlagSchema = z.object({
  kind: z.enum(["doctors", "clinics"]),
  ids: z.array(z.string().min(1).max(64)).min(1).max(500),
  isDemo: z.boolean(),
});

/** Typed confirmation so a purge is never one stray click. */
export const adminDemoPurgeSchema = z.object({
  confirm: z.literal("PURGE"),
});
