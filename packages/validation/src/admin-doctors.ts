import { z } from "zod";
import {
  doctorProfessionalSchema,
  doctorConsultationSchema,
  weeklySlotSchema,
} from "./doctor";
import { optionalPhoneSchema } from "./phone";

export const adminDoctorCreateSchema = z.object({
  user: z.union([
    z.object({ userId: z.string().min(1) }),
    z.object({
      email: z.string().email(),
      name: z.string().trim().min(2).max(120),
      phone: optionalPhoneSchema,
    }),
  ]),
  professional: doctorProfessionalSchema.partial({
    specialityIds: true,
    qualifications: true,
  }),
  approveImmediately: z.boolean().default(false),
});

export const adminDoctorUpdateSchema = doctorProfessionalSchema
  .partial()
  .merge(doctorConsultationSchema.partial())
  .extend({
    slug: z
      .string()
      .trim()
      .regex(/^[a-z0-9-]{2,120}$/)
      .optional(),
    landingTemplateId: z.string().min(1).nullable().optional(),
    bufferMin: z.number().int().min(0).max(120).optional(),
  });

export const adminAttachClinicSchema = z.object({
  clinicId: z.string().min(1),
  clinicBranchId: z.string().min(1),
  type: z
    .enum(["VISITING", "PERMANENT", "CONSULTANT", "OTHER"])
    .default("VISITING"),
  departmentId: z.string().min(1).nullable().optional(),
  roomLabel: z.string().trim().max(60).nullable().optional(),
  feeOverridePaise: z.number().int().min(0).max(500_000_00).nullable().optional(),
  activateImmediately: z.boolean().default(true),
});

export const adminAssociationUpdateSchema = adminAttachClinicSchema
  .omit({ clinicId: true, clinicBranchId: true, activateImmediately: true })
  .extend({ status: z.enum(["ACTIVE", "SUSPENDED"]).optional() })
  .partial();

export const adminWeeklyAvailabilitySchema = z.object({
  weeklyAvailability: z.array(weeklySlotSchema).max(40),
  slotDurationMin: z.number().int().min(5).max(180).optional(),
  bufferMin: z.number().int().min(0).max(120).optional(),
  bookingNoticeHours: z.number().int().min(0).max(168).optional(),
  advanceBookingDays: z.number().int().min(1).max(365).optional(),
});

export type AdminDoctorCreate = z.infer<typeof adminDoctorCreateSchema>;
export type AdminDoctorUpdate = z.infer<typeof adminDoctorUpdateSchema>;
export type AdminAttachClinic = z.infer<typeof adminAttachClinicSchema>;
