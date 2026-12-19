import type { CheckoutOffers } from "@docbook/api-client";
import { api } from "@/lib/api";

const UNPAID = new Set(["PENDING", "FAILED"]);

export function appointmentNeedsPayment(
  paymentStatus: string | null | undefined,
  feePaise: number | null | undefined,
): boolean {
  if (!feePaise || feePaise <= 0) return false;
  if (!paymentStatus) return false;
  return UNPAID.has(paymentStatus);
}

export function paymentLabel(paymentStatus: string | null | undefined): string {
  switch (paymentStatus) {
    case "PAID":
      return "Paid";
    case "PENDING":
      return "Payment pending";
    case "FAILED":
      return "Payment failed";
    case "NOT_REQUIRED":
      return "No payment due";
    case "REFUND_PENDING":
      return "Refund pending";
    case "PARTIALLY_REFUNDED":
      return "Partially refunded";
    case "REFUNDED":
      return "Refunded";
    default:
      return paymentStatus ?? "Unknown";
  }
}

/** Same key as the web app, so web and mobile retries share one checkout. */
export function appointmentPaymentKey(appointmentId: string) {
  return `appt-${appointmentId}`;
}

/** A held, unpaid visit: the slot is kept for 15 minutes once checkout starts. */
export function isAwaitingPayment(row: {
  status: string;
  paymentStatus?: string | null;
  feePaise?: number | null;
}) {
  return (
    row.status === "HELD" && appointmentNeedsPayment(row.paymentStatus, row.feePaise)
  );
}

/**
 * Start or resume appointment checkout.
 * - sandbox (local/CI): captured here, nothing to open.
 * - razorpay: caller opens the signed-in in-app pay screen (`/pay/<id>`).
 */
export async function startAppointmentPayment(
  appointmentId: string,
  /** Coupon code and/or referral credit picked at checkout. */
  offers: CheckoutOffers = {},
): Promise<{
  mode: "sandbox" | "razorpay" | "already_paid";
  paymentId: string;
}> {
  const checkout = await api.checkoutAppointment({
    appointmentId,
    idempotencyKey: appointmentPaymentKey(appointmentId),
    ...(offers.couponCode ? { couponCode: offers.couponCode } : {}),
    ...(offers.useCredit ? { useCredit: true } : {}),
  });

  if (checkout.payment.status === "PAID") {
    return { mode: "already_paid", paymentId: checkout.payment.id };
  }

  if (checkout.order.provider === "sandbox") {
    await api.simulatePaymentCapture(checkout.payment.id);
    return { mode: "sandbox", paymentId: checkout.payment.id };
  }

  return { mode: "razorpay", paymentId: checkout.payment.id };
}

/** Route of the in-app pay screen (signed-in WebView of the web pay page). */
export function payScreenHref(paymentId: string) {
  return `/pay/${encodeURIComponent(paymentId)}` as const;
}
