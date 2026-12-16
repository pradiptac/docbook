import { z } from "zod";

export const bookingAssistantSchema = z.object({
  message: z.string().trim().min(1).max(1000),
  city: z.string().trim().min(1).max(80).optional(),
});

export type BookingAssistantInput = z.infer<typeof bookingAssistantSchema>;

/** Explicit confirm to create a hold from assistant suggestion (D-052). */
export const assistantCreateHoldSchema = z
  .object({
    doctorSlug: z.string().trim().min(1).max(120),
    startsAt: z.string().datetime({ offset: true }),
    practiceLocationId: z.string().min(1).optional(),
    associationId: z.string().min(1).optional(),
    idempotencyKey: z.string().trim().min(8).max(128),
    modality: z.enum(["IN_PERSON", "TELEMEDICINE"]).optional(),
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

export type AssistantCreateHoldInput = z.infer<typeof assistantCreateHoldSchema>;
