"use client";

import { Suspense, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Script from "next/script";
import { ClientDeskShell } from "@/components/layout/client-desk-shell";
import { usePaymentsAvailable } from "@/components/payments/use-payments-available";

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
};

export default function PayPage() {
  return (
    <Suspense
      fallback={
        <ClientDeskShell width="sm">
          <p className="text-sm text-muted-foreground">Loading payment…</p>
        </ClientDeskShell>
      }
    >
      <PayPageInner />
    </Suspense>
  );
}

function PayPageInner() {
  const params = useParams<{ paymentId: string }>();
  const router = useRouter();
  const paymentId = params.paymentId;
  const payments = usePaymentsAvailable();
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [payment, setPayment] = useState<PaymentPayload | null>(null);
  const [publicKey, setPublicKey] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const res = await fetch(
        `/api/v1/payments/${encodeURIComponent(paymentId)}`,
      );
      const body = (await res.json().catch(() => null)) as
        (PaymentPayload & { message?: string }) | null;
      if (cancelled) return;
      if (!res.ok) {
        setError(body?.message ?? "Payment not found.");
        return;
      }
      setPayment(body);
      setPublicKey(
        payments?.publicKey ?? process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID ?? null,
      );
    })();
    return () => {
      cancelled = true;
    };
  }, [paymentId, payments?.publicKey]);

  async function openCheckout() {
    setError(null);
    setMessage(null);
    if (payments && !payments.available) {
      setError(payments.message ?? "Online payments are unavailable.");
      return;
    }
    if (!payment?.providerOrderId) {
      setError("Missing provider order id.");
      return;
    }
    if (payment.provider === "sandbox" || !publicKey || !window.Razorpay) {
      const cap = await fetch(
        `/api/v1/payments/${encodeURIComponent(paymentId)}/simulate-capture`,
        { method: "POST" },
      );
      if (!cap.ok) {
        const err = (await cap.json().catch(() => null)) as {
          message?: string;
        } | null;
        setError(err?.message ?? "Sandbox capture failed.");
        return;
      }
      setMessage("Payment captured (sandbox).");
      router.refresh();
      return;
    }

    const rzp = new window.Razorpay({
      key: publicKey,
      amount: payment.amountPaise,
      currency: payment.currency,
      order_id: payment.providerOrderId,
      name: "Docbook",
      description: "Appointment payment",
      handler() {
        setMessage("Payment submitted. Waiting for webhook confirmation…");
      },
    });
    rzp.open();
  }

  return (
    <ClientDeskShell>
      <Script
        src="https://checkout.razorpay.com/v1/checkout.js"
        strategy="lazyOnload"
      />
      <div className="mx-auto flex w-full max-w-lg flex-col gap-4 py-10">
        <h1 className="font-heading text-3xl font-semibold tracking-tight">
          Pay for appointment
        </h1>
        {error ? (
          <p className="text-sm text-destructive" role="alert">
            {error}
          </p>
        ) : null}
        {message ? (
          <p className="text-sm text-muted-foreground">{message}</p>
        ) : null}
        {payment ? (
          <div className="uv-panel flex flex-col gap-3 p-5">
            <p className="text-sm text-muted-foreground">
              Status: {payment.status}, provider {payment.provider}
            </p>
            <p className="text-lg font-medium">
              ₹{(payment.amountPaise / 100).toFixed(2)} {payment.currency}
            </p>
            <button
              type="button"
              className="uv-btn-primary h-10 w-fit disabled:opacity-50"
              onClick={() => void openCheckout()}
              disabled={
                payment.status === "PAID" ||
                (payments != null && !payments.available)
              }
            >
              {payment.status === "PAID" ? "Paid" : "Pay now"}
            </button>
            {payments && !payments.available ? (
              <p className="text-sm text-muted-foreground">
                {payments.message}
              </p>
            ) : null}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">Loading…</p>
        )}
      </div>
    </ClientDeskShell>
  );
}
