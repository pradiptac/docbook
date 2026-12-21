import { z } from "zod";
import { mapsLocationSchema } from "./maps";
import { optionalPhoneSchema } from "./phone";

export const doctorGenderSchema = z.enum([
  "FEMALE",
  "MALE",
  "OTHER",
  "UNSPECIFIED",
]);

export const weeklySlotSchema = z.object({
  day: z.number().int().min(0).max(6),
  start: z.string().regex(/^\d{2}:\d{2}$/),
  end: z.string().regex(/^\d{2}:\d{2}$/),
});

export const doctorProfessionalSchema = z.object({
  displayName: z.string().trim().min(2).max(120),
  gender: doctorGenderSchema.optional(),
  bio: z.string().trim().max(2000).optional(),
  specialityIds: z.array(z.string().min(1)).min(1).max(5),
  departmentId: z.string().min(1).optional().nullable(),
  qualifications: z
    .array(
      z.object({
        qualificationId: z.string().min(1).optional().nullable(),
        degree: z.string().trim().min(1).max(120),
        institution: z.string().trim().min(1).max(200),
        year: z.number().int().min(1950).max(2100).optional(),
      }),
    )
    .min(1)
    .max(10),
  registrationCouncil: z.string().trim().min(2).max(120),
  registrationNumber: z.string().trim().min(2).max(80),
  registrationYear: z.number().int().min(1950).max(2100),
  yearsExperience: z.number().int().min(0).max(70),
  languages: z.array(z.string().trim().min(1).max(40)).min(1).max(12),
});

export const doctorPracticeSchema = z.object({
  name: z.string().trim().min(2).max(160),
  addressLine1: z.string().trim().min(3).max(200),
  addressLine2: z.string().trim().max(200).optional(),
  city: z.string().trim().min(2).max(100),
  state: z.string().trim().min(2).max(100),
  pinCode: z.string().trim().regex(/^\d{6}$/, "PIN must be 6 digits"),
  ...mapsLocationSchema.shape,
  contactPhone: optionalPhoneSchema,
});

export const doctorConsultationSchema = z.object({
  consultationFeePaise: z.number().int().min(0).max(500_000_00),
  followUpFeePaise: z.number().int().min(0).max(500_000_00),
  appointmentDurationMin: z.number().int().min(5).max(180),
  bookingNoticeHours: z.number().int().min(0).max(168),
  advanceBookingDays: z.number().int().min(1).max(365),
  offersTelemedicine: z.boolean().optional(),
});

export const doctorAvailabilitySchema = z.object({
  weeklyAvailability: z.array(weeklySlotSchema).min(1).max(40),
});

/** Doctor settings: weekly hours at their own chamber (any time after onboarding). */
export const doctorWeeklyHoursSchema = z.object({
  weeklyAvailability: z.array(weeklySlotSchema).min(1, "Open at least one day.").max(40),
});
export type DoctorWeeklyHoursInput = z.infer<typeof doctorWeeklyHoursSchema>;

export type DoctorProfessionalInput = z.infer<typeof doctorProfessionalSchema>;
export type DoctorPracticeInput = z.infer<typeof doctorPracticeSchema>;
export type DoctorConsultationInput = z.infer<typeof doctorConsultationSchema>;
export type DoctorAvailabilityInput = z.infer<typeof doctorAvailabilitySchema>;

/** Doctor settings: home visits. Fee in paise; PIN codes are 6 digits. */
export const homeVisitSettingsSchema = z.object({
  offersHomeVisits: z.boolean(),
  homeVisitFeePaise: z.number().int().min(0).max(10_000_000).nullable(),
  homeVisitPincodes: z.array(z.string().trim().regex(/^[1-9]\d{5}$/, "Use 6-digit PIN codes.")).max(200),
});
