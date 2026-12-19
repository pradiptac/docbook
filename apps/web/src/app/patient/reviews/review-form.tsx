"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";

type Appt = {
  id: string;
  label: string;
  canReviewDoctor: boolean;
  canReviewClinic: boolean;
  clinicName?: string | null;
};

export function ReviewForm({ appointments }: { appointments: Appt[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [appointmentId, setAppointmentId] = useState(
    appointments[0]?.id ?? "",
  );
  const selected = useMemo(
    () => appointments.find((a) => a.id === appointmentId) ?? null,
    [appointments, appointmentId],
  );
  const [target, setTarget] = useState<"doctor" | "clinic">("doctor");
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");

  if (appointments.length === 0) {
    return (
      <p className="text-muted-foreground">
        No completed visits waiting for a review.
      </p>
    );
  }

  const canDoctor = selected?.canReviewDoctor ?? false;
  const canClinic = selected?.canReviewClinic ?? false;
  const effectiveTarget =
    target === "clinic" && canClinic
      ? "clinic"
      : canDoctor
        ? "doctor"
        : canClinic
          ? "clinic"
          : "doctor";

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (sending || pending) return;
    setError(null);
    setSending(true);
    try {
      const res = await fetch("/api/v1/reviews", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          appointmentId,
          rating,
          comment: comment.trim() || undefined,
          target: effectiveTarget,
        }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as {
          message?: string;
        } | null;
        setError(body?.message ?? "Could not submit review.");
        return;
      }
      setComment("");
      startTransition(() => router.refresh());
    } catch {
      setError("Could not reach the server. Please try again.");
    } finally {
      setSending(false);
    }
  }
  const busy = sending || pending;

  return (
    <form onSubmit={(e) => void submit(e)} className="flex flex-col gap-3">
      <label className="flex flex-col gap-1 text-sm">
        Visit
        <select
          className="uv-input h-10"
          value={appointmentId}
          onChange={(e) => {
            setAppointmentId(e.target.value);
            setTarget("doctor");
          }}
        >
          {appointments.map((a) => (
            <option key={a.id} value={a.id}>
              {a.label}
            </option>
          ))}
        </select>
      </label>
      {canDoctor || canClinic ? (
        <label className="flex flex-col gap-1 text-sm">
          Review for
          <select
            className="uv-input h-10"
            value={effectiveTarget}
            onChange={(e) =>
              setTarget(e.target.value as "doctor" | "clinic")
            }
          >
            {canDoctor ? <option value="doctor">Doctor</option> : null}
            {canClinic ? (
              <option value="clinic">
                Clinic{selected?.clinicName ? `, ${selected.clinicName}` : ""}
              </option>
            ) : null}
          </select>
        </label>
      ) : null}
      <label className="flex flex-col gap-1 text-sm">
        Rating
        <select
          className="uv-input h-10"
          value={rating}
          onChange={(e) => setRating(Number(e.target.value))}
        >
          {[5, 4, 3, 2, 1].map((n) => (
            <option key={n} value={n}>
              {n} star{n === 1 ? "" : "s"}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1 text-sm">
        Comment
        <textarea
          className="uv-input min-h-24 py-2"
          value={comment}
          maxLength={1000}
          onChange={(e) => setComment(e.target.value)}
        />
        <span className="self-end text-xs text-muted-foreground">
          {comment.length}/1000
        </span>
      </label>
      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
      <button
        type="submit"
        className="uv-btn-primary h-10 w-fit disabled:opacity-50"
        disabled={busy || (!canDoctor && !canClinic)}
      >
        {busy ? "Submitting…" : "Submit review"}
      </button>
    </form>
  );
}
