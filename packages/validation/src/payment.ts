import { z } from "zod";

export const appointmentCheckoutSchema = z.object({
  appointmentId: z.string().min(1),
  idempotencyKey: z.string().trim().min(8).max(120),
});

export const subscriptionCheckoutSchema = z.object({
  planCode: z.string().trim().min(1).max(80),
  idempotencyKey: z.string().trim().min(8).max(120),
});

export const refundPaymentSchema = z.object({
  amountPaise: z.number().int().positive().optional(),
  reason: z.string().trim().max(500).optional(),
});

export type AppointmentCheckoutInput = z.infer<typeof appointmentCheckoutSchema>;
export type SubscriptionCheckoutInput = z.infer<
  typeof subscriptionCheckoutSchema
>;
export type RefundPaymentInput = z.infer<typeof refundPaymentSchema>;
