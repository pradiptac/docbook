"use client";

import { useEffect, useState } from "react";

export type PaymentsStatus = {
  available: boolean;
  provider: "razorpay" | "sandbox" | null;
  publicKey: string | null;
  message: string | null;
};

export function usePaymentsAvailable() {
  const [status, setStatus] = useState<PaymentsStatus | null>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch("/api/v1/payments/status");
        const body = (await res.json().catch(() => null)) as PaymentsStatus | null;
        if (!cancelled) {
          setStatus(
            body ?? {
              available: false,
              provider: null,
              publicKey: null,
              message: "Online payments are unavailable.",
            },
          );
        }
      } catch {
        if (!cancelled) {
          setStatus({
            available: false,
            provider: null,
            publicKey: null,
            message: "Online payments are unavailable.",
          });
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return status;
}
