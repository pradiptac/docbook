import { z } from "zod";

/** Coarse partner scopes. "*" grants full access for the bound org. */
export const API_KEY_SCOPES = [
  "*",
  "appointments:read",
  "appointments:write",
  "queue:write",
  "payments:read",
  "webhooks:manage",
] as const;

export type ApiKeyScope = (typeof API_KEY_SCOPES)[number];

export const createApiKeySchema = z.object({
  name: z.string().trim().min(2).max(80),
  scopes: z
    .array(z.enum(API_KEY_SCOPES))
    .min(1)
    .max(16)
    .optional()
    .default(["appointments:read"]),
  expiresInDays: z.number().int().min(1).max(3650).optional(),
});

export type CreateApiKeyInput = z.infer<typeof createApiKeySchema>;

export const adminCreateApiKeySchema = createApiKeySchema.extend({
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

export type AdminCreateApiKeyInput = z.infer<typeof adminCreateApiKeySchema>;
