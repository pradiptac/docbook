import { z } from "zod";
import { optionalPhoneSchema } from "./phone";

function isRealCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const probe = new Date(Date.UTC(y!, m! - 1, d!));
  return (
    probe.getUTCFullYear() === y &&
    probe.getUTCMonth() + 1 === m &&
    probe.getUTCDate() === d
  );
}

const isoDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "date must be YYYY-MM-DD")
  .refine(isRealCalendarDate, "date must be a valid calendar day");

export const availabilityQuerySchema = z.object({
  date: isoDateSchema,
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
    modality: z.enum(["IN_PERSON", "TELEMEDICINE", "HOME_VISIT"]).optional(),
    /** HOME_VISIT only: where the doctor should come, and its 6-digit PIN code. */
    visitAddress: z.string().trim().max(300).optional(),
    visitPincode: z.string().trim().regex(/^[1-9]\d{5}$/, "Enter a 6-digit PIN code.").optional(),
    /** Patient's choice when the doctor/clinic allows online or in-hand. */
    payMode: z.enum(["online", "in_hand"]).optional(),
    /** Booking widget attribution: "embed" plus the host the widget sat on. */
    channel: z.enum(["embed"]).optional(),
    channelRef: z
      .string()
      .trim()
      .toLowerCase()
      .max(253)
      .regex(/^[a-z0-9.-]*$/)
      .optional(),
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
    if (v.modality === "HOME_VISIT") {
      if (!v.visitAddress || v.visitAddress.length < 10) {
        ctx.addIssue({ code: "custom", path: ["visitAddress"], message: "Enter the full address for the home visit." });
      }
      if (!v.visitPincode) {
        ctx.addIssue({ code: "custom", path: ["visitPincode"], message: "Enter the PIN code for the home visit." });
      }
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

export const dayQueueQuerySchema = z.object({
  date: isoDateSchema.optional(),
  branchId: z.string().min(1).optional(),
  practiceLocationId: z.string().min(1).optional(),
});

export const createWalkInSchema = z
  .object({
    doctorProfileId: z.string().min(1),
    associationId: z.string().min(1).optional(),
    practiceLocationId: z.string().min(1).optional(),
    patientUserId: z.string().min(1).optional(),
    patientName: z.string().trim().min(1).max(120).optional(),
    patientEmail: z.string().trim().email().optional(),
    patientPhone: optionalPhoneSchema,
    idempotencyKey: z.string().trim().min(8).max(120),
  })
  .superRefine((v, ctx) => {
    const hasAssoc = Boolean(v.associationId);
    const hasLoc = Boolean(v.practiceLocationId);
    if (hasAssoc === hasLoc) {
      ctx.addIssue({
        code: "custom",
        message: "Provide exactly one of associationId or practiceLocationId.",
      });
    }
    if (!v.patientUserId && !v.patientEmail && !v.patientPhone) {
      ctx.addIssue({
        code: "custom",
        message: "Provide patientUserId, patientEmail, or patientPhone.",
      });
    }
    if (!v.patientUserId && !v.patientName) {
      ctx.addIssue({
        code: "custom",
        message: "patientName is required when creating a desk patient.",
      });
    }
  });

export const queueTransitionSchema = z.object({
  action: z.enum([
    "check_in",
    "start_consult",
    "complete",
    "no_show",
  ]),
});

export type AvailabilityQuery = z.infer<typeof availabilityQuerySchema>;
export type CreateHoldInput = z.infer<typeof createHoldSchema>;
export type CancelAppointmentInput = z.infer<typeof cancelAppointmentSchema>;
export type RescheduleAppointmentInput = z.infer<
  typeof rescheduleAppointmentSchema
>;
export type DayQueueQuery = z.infer<typeof dayQueueQuerySchema>;
export type CreateWalkInInput = z.infer<typeof createWalkInSchema>;

/** Front desk, PA or doctor books a future visit on a patient's behalf. */
export const bookForPatientSchema = z
  .object({
    doctorProfileId: z.string().min(1),
    associationId: z.string().min(1).optional(),
    practiceLocationId: z.string().min(1).optional(),
    startsAt: z.string().datetime({ offset: true }),
    patientUserId: z.string().min(1).optional(),
    patientName: z.string().trim().min(1).max(120).optional(),
    patientEmail: z.string().trim().email().optional(),
    patientPhone: optionalPhoneSchema,
    note: z.string().trim().max(300).optional(),
    idempotencyKey: z.string().trim().min(8).max(120),
  })
  .superRefine((v, ctx) => {
    if (Boolean(v.associationId) === Boolean(v.practiceLocationId)) {
      ctx.addIssue({ code: "custom", message: "Choose one place: a clinic or the doctor's own chamber.", path: ["associationId"] });
    }
    if (!v.patientUserId && !v.patientName) {
      ctx.addIssue({ code: "custom", message: "Enter the patient's name.", path: ["patientName"] });
    }
    if (!v.patientUserId && !v.patientPhone && !v.patientEmail) {
      ctx.addIssue({ code: "custom", message: "Add a phone number or email so the patient gets the booking.", path: ["patientPhone"] });
    }
  });
export type BookForPatientInput = z.infer<typeof bookForPatientSchema>;
export type QueueTransitionInput = z.infer<typeof queueTransitionSchema>;
