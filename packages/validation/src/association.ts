import { z } from "zod";

export const associationTypeSchema = z.enum([
  "VISITING",
  "PERMANENT",
  "CONSULTANT",
  "OTHER",
]);

export const clinicInviteDoctorSchema = z.object({
  doctorSlug: z.string().trim().min(1).max(80),
  clinicBranchId: z.string().trim().min(1),
  type: associationTypeSchema.default("VISITING"),
  message: z.string().trim().max(500).optional(),
  /** Invite TTL in days (1–30). Default 7. */
  expiresInDays: z.number().int().min(1).max(30).optional(),
});

export const doctorRequestAssociationSchema = z.object({
  clinicSlug: z.string().trim().min(1).max(80),
  branchSlug: z.string().trim().min(1).max(80),
  type: associationTypeSchema.default("VISITING"),
  message: z.string().trim().max(500).optional(),
});

export const associationPermissionsSchema = z.object({
  canManageOwnSchedule: z.boolean().optional(),
  canViewBranchAppointments: z.boolean().optional(),
  canReceiveBookings: z.boolean().optional(),
});

export type ClinicInviteDoctorInput = z.infer<typeof clinicInviteDoctorSchema>;
export type DoctorRequestAssociationInput = z.infer<
  typeof doctorRequestAssociationSchema
>;
export type AssociationPermissionsInput = z.infer<
  typeof associationPermissionsSchema
>;
