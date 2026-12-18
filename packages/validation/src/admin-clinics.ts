import { z } from "zod";
import {
  clinicOrganizationSchema,
  clinicBranchInputSchema,
} from "./clinic";
import { weeklySlotSchema } from "./doctor";

export const adminClinicCreateSchema = z.object({
  facilityType: z
    .enum(["CLINIC", "HOSPITAL", "DIAGNOSTIC_CENTRE", "POLYCLINIC", "OTHER"])
    .default("CLINIC"),
  organization: clinicOrganizationSchema,
  slug: z
    .string()
    .trim()
    .regex(/^[a-z0-9-]{2,120}$/)
    .optional(),
  branches: z
    .array(
      clinicBranchInputSchema.extend({
        operatingHours: z.array(weeklySlotSchema).max(40).optional(),
      }),
    )
    .min(1)
    .max(20),
  owner: z.union([
    z.object({ userId: z.string().min(1) }),
    z.object({ inviteEmail: z.string().email() }),
  ]),
  doctorAssignments: z
    .array(
      z.object({
        doctorProfileId: z.string(),
        branchIndex: z.number().int().min(0),
        type: z
          .enum(["VISITING", "PERMANENT", "CONSULTANT", "OTHER"])
          .default("VISITING"),
      }),
    )
    .max(100)
    .default([]),
  verificationStatus: z
    .enum(["DRAFT", "PENDING", "APPROVED"])
    .default("APPROVED"),
  landingTemplateId: z.string().nullable().optional(),
});

export const adminClinicUpdateSchema = adminClinicCreateSchema
  .pick({
    facilityType: true,
    organization: true,
    slug: true,
    landingTemplateId: true,
  })
  .partial();

export type AdminClinicCreate = z.infer<typeof adminClinicCreateSchema>;
export type AdminClinicUpdate = z.infer<typeof adminClinicUpdateSchema>;
