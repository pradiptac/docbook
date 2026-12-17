import { z } from "zod";
import { API_KEY_SCOPES } from "./api-key";

export const createOauthClientSchema = z.object({
  name: z.string().trim().min(2).max(80),
  scopes: z
    .array(z.enum(API_KEY_SCOPES))
    .min(1)
    .max(16)
    .optional()
    .default(["appointments:read"]),
  expiresInDays: z.number().int().min(1).max(3650).optional(),
});

export type CreateOauthClientInput = z.infer<typeof createOauthClientSchema>;

export const oauthTokenRequestSchema = z.object({
  grant_type: z.literal("client_credentials"),
  client_id: z.string().trim().min(8).max(128),
  client_secret: z.string().trim().min(16).max(256),
  scope: z.string().trim().max(500).optional(),
});

export type OauthTokenRequest = z.infer<typeof oauthTokenRequestSchema>;

export const createSandboxTenantSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2)
    .max(80)
    .optional()
    .default("Sandbox Clinic"),
  ownerEmail: z.string().trim().email().optional(),
  ttlHours: z.number().int().min(1).max(720).optional().default(72),
  webhookUrl: z.string().url().optional(),
});

export type CreateSandboxTenantInput = z.infer<typeof createSandboxTenantSchema>;

export const requestEinvoiceSchema = z.object({
  buyerGstin: z
    .string()
    .trim()
    .regex(/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][A-Z0-9]Z[A-Z0-9]$/i, "Invalid GSTIN")
    .optional(),
  force: z.boolean().optional().default(false),
});

export type RequestEinvoiceInput = z.infer<typeof requestEinvoiceSchema>;
