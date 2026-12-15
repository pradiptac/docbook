import { z } from "zod";

const pinCodeSchema = z.string().trim().regex(/^\d{6}$/, "PIN must be 6 digits");

const optionalUrl = z
  .string()
  .trim()
  .max(300)
  .optional()
  .transform((v) => (v && v.length > 0 ? v : undefined))
  .pipe(z.string().url().max(300).optional());

const optionalGstin = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v && v.length > 0 ? v.toUpperCase() : undefined))
  .pipe(
    z
      .string()
      .regex(/^[0-9A-Z]{15}$/, "GSTIN must be 15 characters")
      .optional(),
  );

export const clinicOrganizationSchema = z.object({
  name: z.string().trim().min(2).max(160),
  legalName: z.string().trim().min(2).max(200).optional(),
  description: z.string().trim().max(2000).optional(),
  gstin: optionalGstin,
  registrationNumber: z.string().trim().min(2).max(80).optional(),
  contactEmail: z.string().trim().email().max(200).optional(),
  contactPhone: z.string().trim().min(8).max(20).optional(),
  websiteUrl: optionalUrl,
  /** Departments offered by the clinic (shared admin catalogue). Required in UI. */
  departmentIds: z.array(z.string().min(1)).min(1).max(40).optional(),
});

export const clinicBranchInputSchema = z.object({
  name: z.string().trim().min(2).max(160),
  addressLine1: z.string().trim().min(3).max(200),
  addressLine2: z.string().trim().max(200).optional(),
  city: z.string().trim().min(2).max(100),
  state: z.string().trim().min(2).max(100),
  pinCode: pinCodeSchema,
  /** Required Google Maps pin for clinic directions. */
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  googleMapsUrl: z
    .string()
    .trim()
    .url()
    .max(500)
    .refine(
      (url) =>
        /google\.[^/]+\/maps/i.test(url) ||
        /maps\.app\.goo\.gl/i.test(url) ||
        /goo\.gl\/maps/i.test(url) ||
        /maps\.google\./i.test(url),
      "Paste a Google Maps link for this branch",
    ),
  contactPhone: z.string().trim().min(8).max(20).optional(),
  isPrimary: z.boolean().optional(),
  isActive: z.boolean().optional(),
});

export const clinicBranchesSchema = z.object({
  branches: z.array(clinicBranchInputSchema).min(1).max(20),
});

export type ClinicOrganizationInput = z.infer<typeof clinicOrganizationSchema>;
export type ClinicBranchInput = z.infer<typeof clinicBranchInputSchema>;
export type ClinicBranchesInput = z.infer<typeof clinicBranchesSchema>;
