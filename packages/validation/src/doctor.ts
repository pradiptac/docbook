import { z } from "zod";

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
  /** Required Google Maps pin for chamber directions. */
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
      "Paste a Google Maps link for this chamber",
    ),
  contactPhone: z.string().trim().min(8).max(20).optional(),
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

export type DoctorProfessionalInput = z.infer<typeof doctorProfessionalSchema>;
export type DoctorPracticeInput = z.infer<typeof doctorPracticeSchema>;
export type DoctorConsultationInput = z.infer<typeof doctorConsultationSchema>;
export type DoctorAvailabilityInput = z.infer<typeof doctorAvailabilitySchema>;
