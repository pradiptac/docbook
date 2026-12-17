"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { usePaymentsAvailable } from "@/components/payments/use-payments-available";

export function SubscriptionCheckoutButton({
  planCode,
  label,
}: {
  planCode: string;
  label: string;
}) {
  const router = useRouter();
  const payments = usePaymentsAvailable();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function checkout() {
    if (payments && !payments.available) {
      setError(payments.message ?? "Online payments are unavailable.");
      return;
    }
    setPending(true);
    setError(null);
    setMessage(null);
    try {
      const res = await fetch("/api/v1/payments/subscriptions/checkout", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          planCode,
          idempotencyKey: crypto.randomUUID(),
        }),
      });
      const body = (await res.json().catch(() => null)) as {
        message?: string;
        payment?: { id: string };
        order?: { provider: string };
      } | null;
      if (!res.ok) {
        setError(body?.message ?? "Checkout failed.");
        return;
      }

      // Sandbox: simulate capture locally. Live Razorpay would open Checkout.js.
      if (body?.order?.provider === "sandbox" && body.payment?.id) {
        const cap = await fetch(
          `/api/v1/payments/${encodeURIComponent(body.payment.id)}/simulate-capture`,
          { method: "POST" },
        );
        if (!cap.ok) {
          const err = (await cap.json().catch(() => null)) as {
            message?: string;
          } | null;
          setError(err?.message ?? "Sandbox capture failed.");
          return;
        }
        setMessage("Payment captured (sandbox). Plan activated.");
        router.refresh();
        return;
      }

      setMessage(
        "Order created. Complete payment with Razorpay Checkout using the returned order id.",
      );
    } finally {
      setPending(false);
    }
  }

  const unavailable = payments != null && !payments.available;

  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        className="uv-btn-primary h-10 w-fit disabled:opacity-50"
        disabled={pending || unavailable || payments == null}
        onClick={() => void checkout()}
      >
        {pending ? "Processing…" : label}
      </button>
      {unavailable ? (
        <p className="text-sm text-muted-foreground" role="status">
          {payments.message ?? "Online payments are unavailable."}
        </p>
      ) : null}
      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
      {message ? (
        <p className="text-sm text-muted-foreground">{message}</p>
      ) : null}
    </div>
  );
}
