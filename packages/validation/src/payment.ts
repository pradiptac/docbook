import { z } from "zod";
import { checkoutOffersSchema } from "./offers";

export const appointmentCheckoutSchema = z
  .object({
    appointmentId: z.string().min(1),
    idempotencyKey: z.string().trim().min(8).max(120),
  })
  .extend(checkoutOffersSchema.shape);

export const subscriptionCheckoutSchema = z.object({
  planCode: z.string().trim().min(1).max(80),
  idempotencyKey: z.string().trim().min(8).max(120),
  /** Billed seats for clinic plans (D-053). Defaults to 1. */
  seatQuantity: z.number().int().min(1).max(500).optional(),
  /** Prefer native Razorpay/sandbox recurring when available (default true). */
  recurring: z.boolean().optional(),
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

/* ---------------- Provider payouts ---------------- */

const isoDay = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use a date like 2026-12-01.");

/** Payout period as IST calendar days; `to` is inclusive. */
export const settlementPeriodSchema = z.object({ from: isoDay, to: isoDay });

export const settlementStatusSchema = z.object({
  status: z.enum(["DRAFT", "APPROVED", "PAID", "ON_HOLD"]),
  reference: z.string().trim().max(80).optional().nullable(),
  note: z.string().trim().max(500).optional().nullable(),
});

export const payoutAccountSchema = z.object({
  accountName: z.string().trim().min(2, "Enter the account holder's name.").max(120),
  accountNumber: z.string().trim().max(24).optional().nullable(),
  ifsc: z.string().trim().max(11).optional().nullable(),
  upiId: z.string().trim().max(80).optional().nullable(),
});

export const payoutAccountVerifySchema = z.object({
  payeeKind: z.enum(["DOCTOR", "CLINIC"]),
  payeeId: z.string().min(1).max(64),
});
