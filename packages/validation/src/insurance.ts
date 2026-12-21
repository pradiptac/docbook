import { z } from "zod";

export const INSURER_KINDS = ["insurer", "tpa", "government"] as const;
export type InsurerKind = (typeof INSURER_KINDS)[number];

export const insuranceProviderCreateSchema = z.object({
  name: z.string().trim().min(2).max(120),
  kind: z.enum(INSURER_KINDS).default("insurer"),
  isActive: z.boolean().optional(),
  sortOrder: z.coerce.number().int().min(0).max(10_000).optional(),
});

export const insuranceProviderPatchSchema = z
  .object({
    name: z.string().trim().min(2).max(120).optional(),
    kind: z.enum(INSURER_KINDS).optional(),
    isActive: z.boolean().optional(),
    sortOrder: z.coerce.number().int().min(0).max(10_000).optional(),
  })
  .refine((v) => Object.keys(v).length > 0, { message: "Nothing to update." });

/** Policy numbers: letters, digits, spaces, "/" and "-" (4 to 40 characters). */
export const POLICY_NUMBER_RE = /^[A-Za-z0-9][A-Za-z0-9 /-]{2,38}[A-Za-z0-9]$/;

const isoDate = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD.");

export const patientInsuranceCreateSchema = z.object({
  providerId: z.string().trim().min(1).max(40),
  familyMemberId: z.string().trim().min(1).max(40).nullish(),
  policyNumber: z.string().trim().regex(POLICY_NUMBER_RE, "Enter a valid policy number."),
  holderName: z.string().trim().min(2).max(120),
  validUntil: isoDate.nullish(),
});

export const patientInsurancePatchSchema = z.object({
  providerId: z.string().trim().min(1).max(40).optional(),
  familyMemberId: z.string().trim().min(1).max(40).nullish(),
  /** Leave out to keep the saved number. */
  policyNumber: z.string().trim().regex(POLICY_NUMBER_RE, "Enter a valid policy number.").optional(),
  holderName: z.string().trim().min(2).max(120).optional(),
  validUntil: isoDate.nullish(),
});

export const acceptedInsurersSchema = z.object({
  insurerIds: z.array(z.string().trim().min(1).max(40)).max(200),
});

export type InsuranceProviderCreate = z.infer<typeof insuranceProviderCreateSchema>;
export type InsuranceProviderPatch = z.infer<typeof insuranceProviderPatchSchema>;
export type PatientInsuranceCreate = z.infer<typeof patientInsuranceCreateSchema>;
export type PatientInsurancePatch = z.infer<typeof patientInsurancePatchSchema>;
