"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import Script from "next/script";
import { ClientDeskShell } from "@/components/layout/client-desk-shell";
import { usePaymentsAvailable } from "@/components/payments/use-payments-available";
import { StatusBadge } from "@/components/ui/status-badge";
import { useT } from "@/components/i18n/locale-provider";

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  }
}

type PaymentPayload = {
  id: string;
  status: string;
  amountPaise: number;
  currency: string;
  provider: string;
  providerOrderId?: string | null;
  appointmentId?: string | null;
  instantConsultId?: string | null;
  carePlanSubscriptionId?: string | null;
  labBookingId?: string | null;
  reachCampaignId?: string | null;
  secondOpinionId?: string | null;
  /** Medical travel: the trip whose coordination fee this is. */
  tourismCaseId?: string | null;
  providerSubscriptionId?: string | null;
  discountPaise?: number;
  creditPaise?: number;
  couponCode?: string | null;
};

const CARE_PLAN_HREF = "/patient/care-plan?paid=1";

type LoadResult =
  | { kind: "ok"; payment: PaymentPayload }
  | { kind: "unauthenticated" }
  | { kind: "error"; message: string };

async function loadPayment(paymentId: string): Promise<LoadResult> {
  try {
    const res = await fetch(
      `/api/v1/payments/${encodeURIComponent(paymentId)}`,
      { cache: "no-store" },
    );
    if (res.status === 401) return { kind: "unauthenticated" };
    const body = (await res.json().catch(() => null)) as
      | (PaymentPayload & { message?: string })
      | null;
    if (!res.ok || !body) {
      return { kind: "error", message: body?.message ?? "Payment not found." };
    }
    return { kind: "ok", payment: body };
  } catch {
    return {
      kind: "error",
      message: "Could not reach the server. Check your connection and try again.",
    };
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function consultHref(id: string) {
  return `/patient/consults/${encodeURIComponent(id)}`;
}

function confirmedHref(appointmentId: string) {
  return `/book/confirmed?id=${encodeURIComponent(appointmentId)}&paid=1`;
}

/** Lab tests and sponsored views have their own pages after payment. */
function extraHref(p: PaymentPayload): string | null {
  if (p.labBookingId) return `/patient/lab-tests/${encodeURIComponent(p.labBookingId)}?paid=1`;
  if (p.reachCampaignId) return "/doctor/reach?paid=1";
  if (p.secondOpinionId) return `/patient/opinions/${encodeURIComponent(p.secondOpinionId)}?paid=1`;
  if (p.tourismCaseId) return `/patient/medical-tourism/${encodeURIComponent(p.tourismCaseId)}?paid=1`;
  return null;
}

/** A coordination fee paid too late is refunded at once, so it is never seen as PAID; a replaced one is FAILED. */
const feeSettled = (p: PaymentPayload) => Boolean(p.tourismCaseId) && !["CREATED", "PENDING"].includes(p.status);

export function PayPageClient({ brandName }: { brandName: string }) {
  const params = useParams<{ paymentId: string }>();
  const router = useRouter();
  const t = useT();
  const paymentId = params.paymentId;
  const payments = usePaymentsAvailable();
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [payment, setPayment] = useState<PaymentPayload | null>(null);
  const [busy, setBusy] = useState(false);
  const [scriptReady, setScriptReady] = useState(false);
  const [scriptFailed, setScriptFailed] = useState(false);

  // Only the server knows which account made the order.
  const publicKey = payments?.publicKey ?? null;
  const isSandbox = payment?.provider === "sandbox";

  useEffect(() => {
    let alive = true;
    void loadPayment(paymentId).then((result) => {
      if (!alive) return;
      if (result.kind === "unauthenticated") {
        router.replace(`/login?next=${encodeURIComponent(`/pay/${paymentId}`)}`);
        return;
      }
      if (result.kind === "error") {
        setError(result.message);
        return;
      }
      setPayment(result.payment);
    });
    return () => {
      alive = false;
    };
  }, [paymentId, router]);

  /** The webhook confirms the payment; poll a few times before giving up. */
  async function waitForCapture() {
    setMessage("Confirming your payment…");
    for (let attempt = 0; attempt < 8; attempt++) {
      const result = await loadPayment(paymentId);
      if (result.kind === "ok") {
        setPayment(result.payment);
        if (result.payment.status === "PAID" || (feeSettled(result.payment) && result.payment.status !== "FAILED")) {
          const extra = extraHref(result.payment);
          setMessage(
            extra
              ? t("labs.payDone")
              : result.payment.carePlanSubscriptionId
              ? t("offers.payPlanDone")
              : result.payment.instantConsultId
              ? "Payment received. Finding a doctor for you…"
              : "Payment received. Taking you to your booking…",
          );
          if (extra) {
            router.push(extra);
          } else if (result.payment.carePlanSubscriptionId) {
            router.push(CARE_PLAN_HREF);
          } else if (result.payment.instantConsultId) {
            router.push(consultHref(result.payment.instantConsultId));
          } else if (result.payment.appointmentId) {
            router.push(confirmedHref(result.payment.appointmentId));
          } else {
            router.refresh();
          }
          return;
        }
      }
      await sleep(1500);
    }
    setBusy(false);
    setMessage(
      "We're still confirming your payment. This can take a minute — refresh this page shortly.",
    );
  }

  async function openCheckout() {
    if (!payment) return;
    setError(null);
    setMessage(null);
    if (payments && !payments.available) {
      setError(payments.message ?? "Online payments are unavailable.");
      return;
    }
    if (!payment.providerOrderId) {
      setError("This payment is missing its order reference. Please book again.");
      return;
    }

    setBusy(true);
    if (isSandbox) {
      try {
        const cap = await fetch(
          `/api/v1/payments/${encodeURIComponent(paymentId)}/simulate-capture`,
          { method: "POST" },
        );
        if (!cap.ok) {
          const err = (await cap.json().catch(() => null)) as {
            message?: string;
          } | null;
          setError(err?.message ?? "Test payment could not be completed.");
          setBusy(false);
          return;
        }
      } catch {
        setError("Could not reach the server. Please try again.");
        setBusy(false);
        return;
      }
      await waitForCapture();
      return;
    }

    if (!publicKey || !window.Razorpay) {
      setError("The payment window hasn't loaded yet. Please try again in a moment.");
      setBusy(false);
      return;
    }

    // A care plan is a recurring subscription: Razorpay opens it by subscription id.
    const orderRef = payment.providerSubscriptionId
      ? { subscription_id: payment.providerSubscriptionId }
      : { amount: payment.amountPaise, currency: payment.currency, order_id: payment.providerOrderId };
    const rzp = new window.Razorpay({
      key: publicKey,
      ...orderRef,
      name: brandName,
      description: payment.secondOpinionId
        ? "Written second opinion"
        : payment.tourismCaseId
        ? t("tourism.fee.title")
        : payment.labBookingId
        ? t("labs.payLabTitle")
        : payment.reachCampaignId
        ? t("labs.payReachTitle")
        : payment.carePlanSubscriptionId
        ? t("offers.payPlanTitle")
        : payment.instantConsultId
          ? "Online consultation"
          : "Appointment payment",
      handler() {
        void waitForCapture();
      },
      modal: {
        ondismiss() {
          setBusy(false);
        },
      },
    });
    rzp.open();
  }

  const paid = payment != null && (payment.status === "PAID" || feeSettled(payment));
  const paymentsOff = payments != null && !payments.available;
  const checkoutNotReady = !isSandbox && (!scriptReady || !publicKey);

  return (
    <ClientDeskShell>
      <Script
        src="https://checkout.razorpay.com/v1/checkout.js"
        strategy="lazyOnload"
        onReady={() => setScriptReady(true)}
        onError={() => setScriptFailed(true)}
      />
      <div className="mx-auto flex w-full max-w-lg flex-col gap-4 py-10">
        <h1 className="font-heading text-3xl font-semibold tracking-tight">
          {payment?.secondOpinionId
            ? "Pay for second opinion"
            : payment?.tourismCaseId
            ? t("tourism.fee.title")
            : payment?.labBookingId
            ? t("labs.payLabTitle")
            : payment?.reachCampaignId
            ? t("labs.payReachTitle")
            : payment?.carePlanSubscriptionId
            ? t("offers.payPlanTitle")
            : payment?.instantConsultId
              ? "Pay for online consult"
              : "Pay for appointment"}
        </h1>
        {error ? (
          <p className="text-sm text-destructive" role="alert">
            {error}
          </p>
        ) : null}
        {message ? (
          <p className="text-sm text-muted-foreground" role="status">
            {message}
          </p>
        ) : null}
        {payment ? (
          <div className="uv-panel flex flex-col gap-3 p-5">
            <div className="flex items-center justify-between gap-3">
              <p className="text-lg font-medium">
                ₹{(payment.amountPaise / 100).toFixed(2)} {payment.currency}
              </p>
              <StatusBadge status={payment.status} />
            </div>
            {(payment.discountPaise ?? 0) > 0 || (payment.creditPaise ?? 0) > 0 ? (
              <p className="text-xs text-muted-foreground">
                {[
                  (payment.discountPaise ?? 0) > 0
                    ? `${t("offers.discount")}${payment.couponCode ? ` (${payment.couponCode})` : ""}: −₹${((payment.discountPaise ?? 0) / 100).toFixed(2)}`
                    : null,
                  (payment.creditPaise ?? 0) > 0
                    ? `${t("offers.creditUsed")}: −₹${((payment.creditPaise ?? 0) / 100).toFixed(2)}`
                    : null,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            ) : null}
            {paid ? (
              extraHref(payment) ? (
                <Link href={extraHref(payment)!} className="uv-btn-primary h-10 w-fit">
                  {t("labs.payOpen")}
                </Link>
              ) : payment.carePlanSubscriptionId ? (
                <Link href={CARE_PLAN_HREF} className="uv-btn-primary h-10 w-fit">
                  {t("offers.openMyPlan")}
                </Link>
              ) : payment.instantConsultId ? (
                <Link href={consultHref(payment.instantConsultId)} className="uv-btn-primary h-10 w-fit">
                  Open your consult
                </Link>
              ) : payment.appointmentId ? (
                <Link
                  href={confirmedHref(payment.appointmentId)}
                  className="uv-btn-primary h-10 w-fit"
                >
                  View your booking
                </Link>
              ) : (
                <p className="text-sm text-muted-foreground">
                  This payment is complete.
                </p>
              )
            ) : (
              <button
                type="button"
                className="uv-btn-primary h-10 w-fit disabled:opacity-50"
                onClick={() => void openCheckout()}
                disabled={busy || paymentsOff || checkoutNotReady}
                aria-busy={busy}
              >
                {busy
                  ? "Processing…"
                  : checkoutNotReady && !scriptFailed
                    ? "Preparing secure checkout…"
                    : isSandbox
                      ? "Pay now (test mode)"
                      : "Pay now"}
              </button>
            )}
            {!paid && !isSandbox && scriptFailed ? (
              <p className="text-sm text-muted-foreground">
                We couldn&apos;t load the secure payment window. Check your
                connection and refresh the page.
              </p>
            ) : null}
            {paymentsOff ? (
              <p className="text-sm text-muted-foreground">
                {payments?.message}
              </p>
            ) : null}
          </div>
        ) : error ? null : (
          <p className="text-sm text-muted-foreground">Loading…</p>
        )}
      </div>
    </ClientDeskShell>
  );
}
