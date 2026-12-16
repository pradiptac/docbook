"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

export function AppointmentActions({
  appointmentId,
  doctorSlug,
  status,
  modality,
  practiceLocationId,
  associationId,
}: {
  appointmentId: string;
  doctorSlug: string;
  status: string;
  modality?: string;
  practiceLocationId: string | null;
  associationId: string | null;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const canMutate =
    status === "HELD" ||
    status === "CONFIRMED" ||
    status === "PENDING_CONFIRMATION" ||
    status === "CHECKED_IN" ||
    status === "IN_CONSULTATION";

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

  async function joinVideo() {
    setPending(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/v1/appointments/${encodeURIComponent(appointmentId)}/video/join`,
        { method: "POST" },
      );
      const body = (await res.json().catch(() => null)) as {
        videoJoinUrl?: string;
        message?: string;
      } | null;
      if (!res.ok) {
        setError(body?.message ?? "Could not join video.");
        return;
      }
      if (body?.videoJoinUrl) {
        window.location.href = body.videoJoinUrl;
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

  const canJoinVideo =
    modality === "TELEMEDICINE" &&
    (status === "CONFIRMED" ||
      status === "CHECKED_IN" ||
      status === "IN_CONSULTATION");

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        {canJoinVideo ? (
          <button
            type="button"
            className="uv-btn-primary h-9 text-sm"
            disabled={pending}
            onClick={() => void joinVideo()}
          >
            {pending ? "Opening…" : "Join video"}
          </button>
        ) : null}
        {(status === "HELD" ||
          status === "CONFIRMED" ||
          status === "PENDING_CONFIRMATION") && (
          <button
            type="button"
            className="uv-btn-ghost h-9 text-sm"
            disabled={pending}
            onClick={() => void cancel()}
          >
            {pending && !canJoinVideo ? "Cancelling…" : "Cancel"}
          </button>
        )}
        {status === "CONFIRMED" || status === "HELD" ? (
          <Link href={rescheduleHref} className="uv-btn-ghost h-9 text-sm">
            Reschedule
          </Link>
        ) : null}
      </div>
      {error ? (
        <p className="text-sm text-destructive">{error}</p>
      ) : null}
    </div>
  );
}
