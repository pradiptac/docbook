"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Clock, Video } from "lucide-react";
import { VisitStatusBadge } from "@/components/visits/visit-status-badge";
import { visitIsOver } from "@/lib/visit-time";
import { useT } from "@/components/i18n/locale-provider";
import { DataList, type DataListColumn, type DataListRow } from "@/components/ui/data-list/data-list";
import { StatusBadge } from "@/components/ui/status-badge";
import { formatDateTime } from "@/lib/format-ist";
import { getStatusMeta } from "@/lib/status";
import { buttonVariants } from "@/components/ui/button";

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
  const t = useT();
  const router = useRouter();
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Read the clock once per mount to split upcoming from past.
  const [now] = useState(() => Date.now());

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
      <p className="rounded-2xl border border-dashed border-border bg-card px-4 py-8 text-center text-sm text-muted-foreground">
        No video consult bookings yet.
      </p>
    );
  }

  const upcoming = rows
    .filter((r) => new Date(r.endsAt).getTime() >= now && !DONE.has(r.status))
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const past = rows.filter((r) => !upcoming.includes(r));

  const statusText = (row: TelemedicineBookingRow) => {
    if (perspective !== "patient") return getStatusMeta(row.status).label;
    if (row.status === "COMPLETED") return t("engage.visitAttended");
    if (row.status === "NO_SHOW") return t("engage.visitMissed");
    const over = visitIsOver(row);
    if (over && canJoin(row.status)) return t("engage.visitNotMarked");
    return getStatusMeta(over && ["PENDING_CONFIRMATION", "HELD"].includes(row.status) ? "EXPIRED" : row.status).label;
  };

  const columns: DataListColumn[] = [
    { id: "when", header: "When" },
    { id: "who", header: perspective === "patient" ? "Doctor" : "Patient" },
    ...(perspective === "clinic" ? [{ id: "doctor", header: "Doctor" }] : []),
    { id: "for", header: "For" },
    { id: "status", header: "Status" },
    { id: "place", header: "Place" },
    { id: "fee", header: "Fee (₹)", align: "right" },
    { id: "payment", header: "Payment" },
    ...(perspective === "patient"
      ? []
      : [
          { id: "room", header: "Room", hiddenByDefault: true },
          { id: "id", header: "ID", hiddenByDefault: true },
        ]),
    { id: "actions", header: "Actions", actions: true },
  ];

  const renderRow = (row: TelemedicineBookingRow): DataListRow => {
    const counterpart =
      perspective === "patient"
        ? (row.doctor.displayName ?? row.doctor.slug)
        : (row.patient?.name ?? "Patient");
    const place = row.clinicBranch
      ? `${row.clinicBranch.name}, ${row.clinicBranch.city}`
      : row.practiceLocation
        ? `${row.practiceLocation.name}, ${row.practiceLocation.city}`
        : null;
    const when = parts(row.startsAt);
    const meta = [
      perspective === "clinic" ? `Dr ${row.doctor.displayName ?? row.doctor.slug}` : null,
      row.familyMember?.fullName ? `For ${row.familyMember.fullName}` : null,
      place,
      row.feePaise != null
        ? `₹${(row.feePaise / 100).toFixed(0)}${row.paymentStatus ? ` · ${paymentLabel(row.paymentStatus)}` : ""}`
        : null,
      row.videoStartedAt ? `Video started ${parts(row.videoStartedAt).time}` : null,
    ].filter(Boolean) as string[];

    const badge =
      perspective === "patient" ? <VisitStatusBadge status={row.status} over={visitIsOver(row)} /> : <StatusBadge status={row.status} />;
    const join =
      canJoin(row.status) && !visitIsOver(row) ? (
        <button
          type="button"
          className={buttonVariants({ variant: "brand", className: "w-full sm:w-auto" })}
          disabled={pendingId === row.id}
          onClick={() => void joinVideo(row.id)}
        >
          <Video aria-hidden />
          {pendingId === row.id ? "Opening…" : "Join video"}
        </button>
      ) : null;

    return {
      id: row.id,
      cells: {
        when: { v: formatDateTime(row.startsAt), sort: row.startsAt },
        who: { v: counterpart, node: <span className="font-medium">{counterpart}</span> },
        doctor: { v: row.doctor.displayName ?? row.doctor.slug },
        for: { v: row.familyMember?.fullName },
        status: { v: statusText(row), node: badge },
        place: { v: place },
        fee: { v: row.feePaise != null ? row.feePaise / 100 : null, node: row.feePaise != null ? `₹${(row.feePaise / 100).toFixed(0)}` : undefined },
        payment: { v: row.paymentStatus ? paymentLabel(row.paymentStatus) : null },
        ...(perspective === "patient"
          ? {}
          : {
              room: { v: row.videoRoomId ? `${row.videoProvider ?? ""} ${row.videoRoomId}`.trim() : null },
              id: { v: row.id },
            }),
        actions: { v: null, node: join },
      },
      card: (
      <div
        className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-4 transition-colors duration-150 hover:border-foreground/15 sm:flex-row sm:items-center sm:p-5"
      >
        <div className="flex min-w-0 flex-1 items-start gap-4">
          <div className="flex w-14 shrink-0 flex-col items-center rounded-xl bg-hue-sky-soft py-2 text-hue-sky">
            <span className="text-[11px] font-medium uppercase leading-4">{when.month}</span>
            <span className="font-heading text-xl font-semibold leading-6 tabular-nums">{when.day}</span>
            <span className="text-[11px] leading-4">{when.weekday}</span>
          </div>
          <div className="flex min-w-0 flex-col gap-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <p className="truncate font-heading text-base font-semibold text-foreground sm:text-lg">
                {counterpart}
              </p>
              {badge}
            </div>
            <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
              <Clock className="size-4 text-hue-teal" aria-hidden />
              <span className="tabular-nums">{when.time}</span>
              <span aria-hidden>·</span>
              <Video className="size-4 text-hue-lavender" aria-hidden />
              Video consult
            </p>
            {meta.length ? (
              <p className="text-[13px] leading-5 text-muted-foreground">{meta.join(" · ")}</p>
            ) : null}
            {perspective !== "patient" ? (
              <p className="font-mono text-[11px] leading-4 text-muted-foreground/80 break-all">
                {row.videoRoomId ? `Room ${row.videoProvider ?? ""} ${row.videoRoomId} · ` : ""}ID {row.id}
              </p>
            ) : null}
          </div>
        </div>
        {join}
      </div>
      ),
    };
  };

  return (
    <div className="flex flex-col gap-6">
      {error ? (
        <p className="rounded-xl bg-destructive-soft px-3 py-2 text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
      {upcoming.length ? (
        <section className="flex flex-col gap-3">
          <h2 className="text-sm font-semibold text-foreground">
            Upcoming <span className="font-normal text-muted-foreground tabular-nums">{upcoming.length}</span>
          </h2>
          <DataList listId={`${perspective}-video-upcoming`} label="Upcoming video visits" columns={columns} rows={upcoming.map(renderRow)} />
        </section>
      ) : null}
      {past.length ? (
        <section className="flex flex-col gap-3">
          <h2 className="text-sm font-semibold text-foreground">
            Past <span className="font-normal text-muted-foreground tabular-nums">{past.length}</span>
          </h2>
          <DataList listId={`${perspective}-video-past`} label="Past video visits" columns={columns} rows={past.map(renderRow)} />
        </section>
      ) : null}
    </div>
  );
}

const DONE = new Set(["COMPLETED", "CANCELLED", "NO_SHOW", "EXPIRED"]);

function parts(iso: string) {
  const d = new Date(iso);
  const f = (o: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", ...o }).format(d);
  return {
    month: f({ month: "short" }),
    day: f({ day: "numeric" }),
    weekday: f({ weekday: "short" }),
    time: f({ hour: "numeric", minute: "2-digit", hour12: true }),
  };
}

function paymentLabel(status: string) {
  if (status === "NOT_REQUIRED") return "Pay the doctor directly";
  const s = status.toLowerCase().replace(/_/g, " ");
  return s.charAt(0).toUpperCase() + s.slice(1);
}
