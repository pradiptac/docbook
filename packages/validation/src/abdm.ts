import { z } from "zod";

/** Strip spaces/dashes; require exactly 14 digits. */
export function normalizeAbhaNumber(raw: string): string {
  return raw.replace(/[\s-]/g, "");
}

/** Display form NN-NNNN-NNNN-NNNN for encryption / ABDM M1. */
export function formatAbhaNumber(digits14: string): string {
  const d = normalizeAbhaNumber(digits14);
  if (d.length !== 14) return digits14;
  return `${d.slice(0, 2)}-${d.slice(2, 6)}-${d.slice(6, 10)}-${d.slice(10, 14)}`;
}

export const abhaNumberSchema = z
  .string()
  .trim()
  .min(1)
  .transform(normalizeAbhaNumber)
  .refine((v) => /^\d{14}$/.test(v), {
    message: "ABHA number must be 14 digits (NN-NNNN-NNNN-NNNN).",
  });

export const abhaAddressSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(
    /^[a-z0-9][a-z0-9_.]+[a-z0-9]@(abdm|sbx)$/,
    "ABHA address must look like name@abdm or name@sbx",
  );

export const linkAbhaSchema = z
  .object({
    abhaNumber: abhaNumberSchema.optional(),
    abhaAddress: abhaAddressSchema.optional(),
  })
  .superRefine((v, ctx) => {
    if (!v.abhaNumber && !v.abhaAddress) {
      ctx.addIssue({
        code: "custom",
        message: "Provide abhaNumber and/or abhaAddress.",
      });
    }
  });

export type LinkAbhaInput = z.infer<typeof linkAbhaSchema>;

export const linkCareContextSchema = z.object({
  appointmentId: z.string().min(1),
});

export const createConsentSchema = z.object({
  purpose: z.string().trim().min(3).max(200),
  scope: z
    .array(z.string().trim().min(1).max(64))
    .min(1)
    .max(12)
    .default(["Prescription", "OPConsultation"]),
  requesterName: z.string().trim().max(120).optional(),
  requesterType: z.string().trim().max(64).optional(),
  expiresAt: z.string().datetime({ offset: true }).optional(),
});

export type LinkCareContextInput = z.infer<typeof linkCareContextSchema>;
export type CreateConsentInput = z.infer<typeof createConsentSchema>;
