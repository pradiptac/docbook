"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

export function AppointmentActions({
  appointmentId,
  doctorSlug,
  status,
  practiceLocationId,
  associationId,
}: {
  appointmentId: string;
  doctorSlug: string;
  status: string;
  practiceLocationId: string | null;
  associationId: string | null;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const canMutate =
    status === "HELD" ||
    status === "CONFIRMED" ||
    status === "PENDING_CONFIRMATION";

  if (!canMutate) return null;

  async function cancel() {
    setPending(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/v1/appointments/${encodeURIComponent(appointmentId)}/cancel`,
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ reason: "Cancelled by patient" }),
        },
      );
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as {
          message?: string;
        } | null;
        setError(body?.message ?? "Could not cancel.");
        return;
      }
      router.refresh();
    } finally {
      setPending(false);
    }
  }

  const rescheduleHref = `/book/${encodeURIComponent(doctorSlug)}${
    associationId ? `?associationId=${encodeURIComponent(associationId)}` : ""
  }${
    !associationId && practiceLocationId
      ? `?locationId=${encodeURIComponent(practiceLocationId)}`
      : ""
  }`;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className="uv-btn-ghost h-9 text-sm"
          disabled={pending}
          onClick={() => void cancel()}
        >
          {pending ? "Cancelling…" : "Cancel"}
        </button>
        {status === "CONFIRMED" || status === "HELD" ? (
          <Link href={rescheduleHref} className="uv-btn-ghost h-9 text-sm">
            Reschedule
          </Link>
        ) : null}
      </div>
      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
