import * as WebBrowser from "expo-web-browser";
import { api } from "@/lib/api";
import { API_BASE_URL } from "@/lib/config";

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

/**
 * Start or resume appointment checkout.
 * Sandbox (local/CI) auto-captures; Razorpay opens the hosted pay page.
 */
export async function payForAppointment(appointmentId: string): Promise<{
  mode: "sandbox" | "razorpay" | "already_paid";
  paymentId?: string;
}> {
  const checkout = await api.checkoutAppointment({
    appointmentId,
    idempotencyKey: `pay_${appointmentId}_${Date.now()}`,
  });

  if (checkout.payment.status === "PAID") {
    return { mode: "already_paid", paymentId: checkout.payment.id };
  }

  if (checkout.order.provider === "sandbox") {
    await api.simulatePaymentCapture(checkout.payment.id);
    return { mode: "sandbox", paymentId: checkout.payment.id };
  }

  const payUrl = `${API_BASE_URL}/pay/${encodeURIComponent(checkout.payment.id)}`;
  await WebBrowser.openBrowserAsync(payUrl);
  return { mode: "razorpay", paymentId: checkout.payment.id };
}
