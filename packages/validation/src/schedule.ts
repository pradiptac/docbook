import { z } from "zod";
import { weeklySlotSchema } from "./doctor";

export const upsertScheduleExceptionSchema = z.object({
  id: z.string().min(1).optional(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be YYYY-MM-DD"),
  isClosed: z.boolean().optional(),
  startMinute: z.number().int().min(0).max(24 * 60).nullable().optional(),
  endMinute: z.number().int().min(0).max(24 * 60).nullable().optional(),
  reason: z.string().trim().max(500).nullable().optional(),
  practiceLocationId: z.string().min(1).nullable().optional(),
  associationId: z.string().min(1).nullable().optional(),
});

export const upsertClinicDoctorScheduleSchema = z.object({
  id: z.string().min(1).optional(),
  weeklyAvailability: z.array(weeklySlotSchema).min(1).max(40),
  timezone: z.string().trim().min(1).max(64).optional(),
  slotDurationMin: z.number().int().min(5).max(180).optional(),
  bookingNoticeHours: z.number().int().min(0).max(168).optional(),
  advanceBookingDays: z.number().int().min(1).max(365).optional(),
  isActive: z.boolean().optional(),
});

export type UpsertScheduleExceptionInput = z.infer<
  typeof upsertScheduleExceptionSchema
>;
export type UpsertClinicDoctorScheduleInput = z.infer<
  typeof upsertClinicDoctorScheduleSchema
>;
