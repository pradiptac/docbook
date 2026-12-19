"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { StatusBadge } from "@/components/ui/status-badge";

export type TelemedicineBookingRow = {
  id: string;
  status: string;
  startsAt: string;
  endsAt: string;
  feePaise: number | null;
  paymentStatus: string | null;
  videoRoomId: string | null;
  videoProvider: string | null;
  videoStartedAt: string | null;
  doctor: { displayName: string | null; slug: string };
  patient: { name: string | null; email: string | null } | null;
  familyMember: { fullName: string } | null;
  practiceLocation: { name: string; city: string } | null;
  clinicBranch: { name: string; city: string } | null;
};

function formatIst(iso: string) {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(new Date(iso));
}

function canJoin(status: string) {
  return (
    status === "CONFIRMED" ||
    status === "CHECKED_IN" ||
    status === "IN_CONSULTATION"
  );
}

/**
 * Shared list of telemedicine booking details with Join video actions.
 * `perspective` controls which counterpart name is emphasized.
 */
export function TelemedicineBookingsPanel({
  perspective,
  rows,
}: {
  perspective: "doctor" | "clinic" | "patient";
  rows: TelemedicineBookingRow[];
}) {
  const router = useRouter();
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function joinVideo(appointmentId: string) {
    setPendingId(appointmentId);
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
      setPendingId(null);
    }
  }

  if (rows.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        No video consult bookings yet.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
      <ul className="flex flex-col gap-4">
        {rows.map((row) => {
          const counterpart =
            perspective === "patient"
              ? (row.doctor.displayName ?? row.doctor.slug)
              : (row.patient?.name ?? "Patient");
          const place =
            row.clinicBranch
              ? `${row.clinicBranch.name}, ${row.clinicBranch.city}`
              : row.practiceLocation
                ? `${row.practiceLocation.name}, ${row.practiceLocation.city}`
                : null;
          const forWhom = row.familyMember?.fullName;

          return (
            <li key={row.id} className="uv-panel flex flex-col gap-3 p-4 sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-heading text-lg font-semibold tracking-tight">
                    {counterpart}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {formatIst(row.startsAt)}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge status={row.status} />
                  <span className="rounded-full bg-[var(--db-brand-soft,#E7F1F0)] px-2 py-0.5 text-xs font-medium text-[var(--db-brand-ink,#0A4F4C)]">
                    Video consult
                  </span>
                </div>
              </div>

              <dl className="grid gap-2 text-sm sm:grid-cols-2">
                {perspective === "clinic" ? (
                  <div>
                    <dt className="text-muted-foreground">Doctor</dt>
                    <dd className="font-medium">
                      {row.doctor.displayName ?? row.doctor.slug}
                    </dd>
                  </div>
                ) : null}
                {forWhom ? (
                  <div>
                    <dt className="text-muted-foreground">For</dt>
                    <dd className="font-medium">{forWhom}</dd>
                  </div>
                ) : null}
                {place ? (
                  <div>
                    <dt className="text-muted-foreground">Billing location</dt>
                    <dd className="font-medium">{place}</dd>
                  </div>
                ) : null}
                {row.feePaise != null ? (
                  <div>
                    <dt className="text-muted-foreground">Fee</dt>
                    <dd className="font-medium">
                      ₹{(row.feePaise / 100).toFixed(0)}
                      {row.paymentStatus ? ` · ${row.paymentStatus}` : ""}
                    </dd>
                  </div>
                ) : null}
                <div>
                  <dt className="text-muted-foreground">Video room</dt>
                  <dd className="font-mono text-xs">
                    {row.videoRoomId
                      ? `${row.videoProvider ?? "room"} · ${row.videoRoomId}`
                      : "Not started"}
                  </dd>
                </div>
                {row.videoStartedAt ? (
                  <div>
                    <dt className="text-muted-foreground">Video started</dt>
                    <dd className="font-medium">
                      {formatIst(row.videoStartedAt)}
                    </dd>
                  </div>
                ) : null}
                <div>
                  <dt className="text-muted-foreground">Appointment ID</dt>
                  <dd className="font-mono text-xs break-all">{row.id}</dd>
                </div>
              </dl>

              {canJoin(row.status) ? (
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    className="uv-btn-primary h-10 px-4"
                    disabled={pendingId === row.id}
                    onClick={() => void joinVideo(row.id)}
                  >
                    {pendingId === row.id ? "Opening…" : "Join video"}
                  </button>
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
