import { z } from "zod";

export const availabilityQuerySchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "date must be YYYY-MM-DD"),
  locationId: z.string().min(1).optional(),
  associationId: z.string().min(1).optional(),
});

export const createHoldSchema = z
  .object({
    doctorSlug: z.string().trim().min(1).max(80),
    startsAt: z.string().datetime({ offset: true }),
    idempotencyKey: z.string().trim().min(8).max(120),
    practiceLocationId: z.string().min(1).optional(),
    associationId: z.string().min(1).optional(),
    familyMemberId: z.string().min(1).optional(),
  })
  .superRefine((v, ctx) => {
    const hasLoc = Boolean(v.practiceLocationId);
    const hasAssoc = Boolean(v.associationId);
    if (hasLoc === hasAssoc) {
      ctx.addIssue({
        code: "custom",
        message: "Provide exactly one of practiceLocationId or associationId.",
      });
    }
  });

export const cancelAppointmentSchema = z.object({
  reason: z.string().trim().max(500).optional(),
});

export const rescheduleAppointmentSchema = z
  .object({
    startsAt: z.string().datetime({ offset: true }),
    idempotencyKey: z.string().trim().min(8).max(120),
    practiceLocationId: z.string().min(1).optional(),
    associationId: z.string().min(1).optional(),
    reason: z.string().trim().max(500).optional(),
  })
  .superRefine((v, ctx) => {
    const hasLoc = Boolean(v.practiceLocationId);
    const hasAssoc = Boolean(v.associationId);
    if (hasLoc === hasAssoc) {
      ctx.addIssue({
        code: "custom",
        message: "Provide exactly one of practiceLocationId or associationId.",
      });
    }
  });

export type AvailabilityQuery = z.infer<typeof availabilityQuerySchema>;
export type CreateHoldInput = z.infer<typeof createHoldSchema>;
export type CancelAppointmentInput = z.infer<typeof cancelAppointmentSchema>;
export type RescheduleAppointmentInput = z.infer<
  typeof rescheduleAppointmentSchema
>;
