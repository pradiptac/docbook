"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState, useTransition } from "react";
import {
  PhoneField,
  phoneFieldError,
} from "@/components/forms/phone-field";
import { StatusBadge } from "@/components/ui/status-badge";
import { PatientConfirmedBadge } from "@/components/appointments/patient-confirmed-badge";
import { QueueTable } from "./queue-table";
import { FollowUpPicker } from "@/components/engagement/follow-up-picker";
import Link from "next/link";
import { CheckCircle2, HeartPulse, Stethoscope } from "lucide-react";
import { formatDateKey } from "@/lib/format-ist";
import { ProviderVisitActions } from "@/components/visits/provider-visit-actions";

export type QueueRow = {
  id: string;
  status: string;
  source: string;
  modality?: string;
  visitPincode?: string | null;
  tokenNumber: number | null;
  startsAt: string;
  /** Patient tapped "I'll be there" on the day-before reminder. */
  patientConfirmedAt?: string | null;
  feePaise: number | null;
  patient: { id: string; name: string; email: string; phone: string | null };
  familyMemberId?: string | null;
  doctor: { id: string; displayName: string | null; slug: string };
  clinicBranch: { id: string; name: string } | null;
  practiceLocation: { id: string; name: string } | null;
};

export type WalkInTarget =
  | {
      kind: "association";
      id: string;
      doctorProfileId: string;
      label: string;
    }
  | {
      kind: "location";
      id: string;
      doctorProfileId: string;
      label: string;
    };

const ACTIONS: Record<string, { action: string; label: string }[]> = {
  CONFIRMED: [
    { action: "check_in", label: "Check in" },
    { action: "complete", label: "Complete" },
    { action: "no_show", label: "No-show" },
  ],
  CHECKED_IN: [
    { action: "start_consult", label: "Start consult" },
    { action: "complete", label: "Complete" },
    { action: "no_show", label: "No-show" },
  ],
  IN_CONSULTATION: [{ action: "complete", label: "Complete" }],
};

function formatIst(iso: string) {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(new Date(iso));
}

export function QueueBoard({
  initial,
  date,
  walkInTargets,
  mode,
  followUps,
  today,
}: {
  initial: QueueRow[];
  date: string;
  /** Today in IST; enables Reschedule / Cancel on upcoming visits. */
  today?: string;
  walkInTargets: WalkInTarget[];
  mode: "clinic" | "doctor";
  /** appointmentId → follow-up due date; enables the follow-up control (doctor view). */
  followUps?: Record<string, string>;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const view = searchParams.get("view") === "table" ? "table" : "board";
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  function changed(message: string) {
    setNotice(message);
    startTransition(() => router.refresh());
  }
  const [walkInOpen, setWalkInOpen] = useState(false);
  const [patientName, setPatientName] = useState("");
  const [patientPhone, setPatientPhone] = useState("");
  const [patientEmail, setPatientEmail] = useState("");
  const [targetId, setTargetId] = useState(walkInTargets[0]?.id ?? "");
  const [flashIds, setFlashIds] = useState<Record<string, number>>({});

  useEffect(() => {
    if (Object.keys(flashIds).length === 0) return;
    const timer = window.setTimeout(() => setFlashIds({}), 700);
    return () => window.clearTimeout(timer);
  }, [flashIds]);

  const active = useMemo(
    () =>
      initial.filter((r) =>
        ["CONFIRMED", "CHECKED_IN", "IN_CONSULTATION"].includes(r.status),
      ),
    [initial],
  );
  const done = useMemo(
    () =>
      initial.filter((r) => ["COMPLETED", "NO_SHOW"].includes(r.status)),
    [initial],
  );

  async function runAction(id: string, action: string) {
    setError(null);
    const res = await fetch(
      `/api/v1/appointments/${encodeURIComponent(id)}/queue`,
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action }),
      },
    );
    if (!res.ok) {
      const body = (await res.json().catch(() => null)) as {
        message?: string;
      } | null;
      setError(body?.message ?? "Queue action failed.");
      return;
    }
    setFlashIds((prev) => ({ ...prev, [id]: Date.now() }));
    startTransition(() => router.refresh());
  }

  async function joinVideo(id: string) {
    setError(null);
    const res = await fetch(
      `/api/v1/appointments/${encodeURIComponent(id)}/video/join`,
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
      window.location.assign(body.videoJoinUrl);
      return;
    }
    startTransition(() => router.refresh());
  }

  async function submitWalkIn(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const target = walkInTargets.find((t) => t.id === targetId);
    if (!target) {
      setError("Select a doctor or location.");
      return;
    }
    if (!patientPhone.trim() && !patientEmail.trim()) {
      setError("Provide a phone or email for the patient.");
      return;
    }
    const phoneErr = phoneFieldError(patientPhone);
    if (phoneErr) {
      setError(phoneErr);
      return;
    }

    const payload: Record<string, string> = {
      idempotencyKey: crypto.randomUUID(),
      patientName: patientName.trim(),
      doctorProfileId: target.doctorProfileId,
    };
    if (patientPhone.trim()) payload.patientPhone = patientPhone.trim();
    if (patientEmail.trim()) payload.patientEmail = patientEmail.trim();
    if (target.kind === "association") {
      payload.associationId = target.id;
    } else {
      payload.practiceLocationId = target.id;
    }

    const res = await fetch("/api/v1/appointments/walk-ins", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const body = (await res.json().catch(() => null)) as {
        message?: string;
      } | null;
      setError(body?.message ?? "Walk-in create failed.");
      return;
    }
    setWalkInOpen(false);
    setPatientName("");
    setPatientPhone("");
    setPatientEmail("");
    startTransition(() => router.refresh());
  }

  function renderRow(row: QueueRow) {
    const actions = ACTIONS[row.status] ?? [];
    const flashed = Boolean(flashIds[row.id]);
    const canFollowUp =
      followUps !== undefined &&
      ["CHECKED_IN", "IN_CONSULTATION", "COMPLETED"].includes(row.status);
    return (
      <li
        key={row.id}
        className={`uv-panel flex flex-col gap-2 p-4 text-sm ${flashed ? "db-row-flash" : ""}`}
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <p className="font-heading text-lg font-medium">
              {row.tokenNumber != null ? `#${row.tokenNumber}, ` : ""}
              <Link
                href={`/${mode}/patients/${encodeURIComponent(`${row.patient.id}:${row.familyMemberId ?? ""}`)}`}
                className="underline-offset-4 hover:text-brand hover:underline"
                title="Open patient file"
              >
                {row.patient.name}
              </Link>
              {["CONFIRMED", "CHECKED_IN", "IN_CONSULTATION"].includes(row.status) ? (
                <Link
                  href={`/${mode}/patients/${encodeURIComponent(`${row.patient.id}:${row.familyMemberId ?? ""}`)}#vitals`}
                  className="ml-2 inline-flex h-7 items-center gap-1 rounded-full bg-hue-rose-soft px-2.5 align-middle font-sans text-xs font-medium text-hue-rose hover:opacity-90"
                  title="Record blood pressure, pulse and weight"
                >
                  <HeartPulse className="size-3.5" aria-hidden /> Vitals
                </Link>
              ) : null}
            </p>
            <p className="text-muted-foreground">
              {formatIst(row.startsAt)}
              {mode === "clinic" && row.doctor.displayName
                ? `, ${row.doctor.displayName}`
                : ""}
              {row.clinicBranch
                ? `, ${row.clinicBranch.name}`
                : row.practiceLocation
                  ? `, ${row.practiceLocation.name}`
                  : ""}
              {row.source === "WALK_IN" ? ", Walk-in" : ""}
              {row.modality === "TELEMEDICINE" ? ", Video" : ""}
              {row.modality === "HOME_VISIT" ? `, Home visit${row.visitPincode ? ` (PIN ${row.visitPincode})` : ""}` : ""}
            </p>
          </div>
          <span className={flashed ? "db-status-pulse inline-flex flex-wrap justify-end gap-1.5" : "inline-flex flex-wrap justify-end gap-1.5"}>
            <PatientConfirmedBadge confirmedAt={row.patientConfirmedAt} status={row.status} />
            <StatusBadge status={row.status} />
          </span>
        </div>
        {actions.length > 0 ||
        (row.modality === "TELEMEDICINE" &&
          ["CONFIRMED", "CHECKED_IN", "IN_CONSULTATION"].includes(
            row.status,
          )) ? (
          <div className="flex flex-wrap gap-2 pt-1">
            {row.modality === "TELEMEDICINE" &&
            ["CONFIRMED", "CHECKED_IN", "IN_CONSULTATION"].includes(
              row.status,
            ) ? (
              <button
                type="button"
                className="uv-btn-primary h-8 px-3 text-xs"
                disabled={pending}
                onClick={() => void joinVideo(row.id)}
              >
                Join video
              </button>
            ) : null}
            {actions.map((a) => (
              <button
                key={a.action}
                type="button"
                className="uv-btn-secondary h-8 px-3 text-xs"
                disabled={pending}
                onClick={() => void runAction(row.id, a.action)}
              >
                {a.label}
              </button>
            ))}
            {today ? (
              <ProviderVisitActions
                appointmentId={row.id}
                patientName={row.patient.name}
                startsAt={row.startsAt}
                status={row.status}
                today={today}
                onDone={changed}
              />
            ) : null}
          </div>
        ) : null}
        {canFollowUp ? (
          <div className="flex flex-wrap gap-2">
            {["CONFIRMED", "CHECKED_IN", "IN_CONSULTATION", "COMPLETED"].includes(row.status) ? (
              <Link
                href={`/doctor/consult/${row.id}`}
                className="inline-flex h-8 items-center gap-1.5 rounded-full bg-brand px-3 text-xs font-semibold text-on-brand hover:opacity-90"
              >
                <Stethoscope className="size-3.5" aria-hidden />
                {row.status === "COMPLETED" ? "View consult" : "Open workspace"}
              </Link>
            ) : null}
            <FollowUpPicker appointmentId={row.id} current={followUps?.[row.id] ?? null} />
          </div>
        ) : null}
      </li>
    );
  }

  function setView(next: "board" | "table") {
    const params = new URLSearchParams(searchParams.toString());
    if (next === "board") params.delete("view");
    else params.set("view", "table");
    const qs = params.toString();
    startTransition(() => {
      router.push(qs ? `?${qs}` : "?");
    });
  }

  return (
    <section className="uv-fade-up-delay flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-sm text-muted-foreground">
            Day queue, {formatDateKey(date)} (IST)
          </p>
          <div className="flex rounded-md border border-border p-0.5 text-xs">
            <button
              type="button"
              className={`rounded px-2.5 py-1 ${
                view === "board"
                  ? "bg-foreground/5 font-medium"
                  : "text-muted-foreground"
              }`}
              onClick={() => setView("board")}
            >
              Board
            </button>
            <button
              type="button"
              className={`rounded px-2.5 py-1 ${
                view === "table"
                  ? "bg-foreground/5 font-medium"
                  : "text-muted-foreground"
              }`}
              onClick={() => setView("table")}
            >
              Table
            </button>
          </div>
        </div>
        {walkInTargets.length > 0 ? (
          <button
            type="button"
            className="uv-btn-primary h-10"
            onClick={() => setWalkInOpen((v) => !v)}
          >
            {walkInOpen ? "Close walk-in" : "Add walk-in"}
          </button>
        ) : null}
      </div>

      <div className={`db-collapse ${walkInOpen ? "is-open" : ""}`} data-open={walkInOpen}>
        <div className="db-collapse-inner">
          {walkInOpen ? (
            <form
              onSubmit={(e) => void submitWalkIn(e)}
              className="uv-panel mb-0 flex flex-col gap-3 p-4"
            >
              <label className="flex flex-col gap-1 text-sm">
                {mode === "clinic" ? "Doctor / branch" : "Practice location"}
                <select
                  className="uv-input h-10"
                  value={targetId}
                  onChange={(e) => setTargetId(e.target.value)}
                  required
                >
                  {walkInTargets.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1 text-sm">
                Patient name
                <input
                  className="uv-input h-10"
                  value={patientName}
                  onChange={(e) => setPatientName(e.target.value)}
                  required
                />
              </label>
              <PhoneField
                label="Phone"
                value={patientPhone}
                onChange={setPatientPhone}
                className="uv-input h-10"
                placeholder="9876543210"
                hint="10-digit Indian mobile (starts with 6–9)"
              />
              <label className="flex flex-col gap-1 text-sm">
                Email
                <input
                  className="uv-input h-10"
                  type="email"
                  value={patientEmail}
                  onChange={(e) => setPatientEmail(e.target.value)}
                />
              </label>
              <p className="text-xs text-muted-foreground">
                Provide phone or email. New desk patients are created when neither
                matches an existing account.
              </p>
              <button
                type="submit"
                className="uv-btn-primary h-10 w-fit"
                disabled={pending}
              >
                Check in walk-in
              </button>
            </form>
          ) : null}
        </div>
      </div>

      {error ? <p className="text-sm text-destructive">{error}</p> : null}
      {notice ? (
        <p className="db-pop-in flex items-center gap-2 rounded-xl bg-brand-soft px-3 py-2 text-sm text-brand" role="status">
          <CheckCircle2 className="size-4 shrink-0" aria-hidden /> {notice}
        </p>
      ) : null}

      {view === "table" ? (
        <QueueTable
          rows={initial}
          mode={mode}
          pending={pending}
          onAction={runAction}
          onJoinVideo={joinVideo}
          today={today}
          onChanged={changed}
        />
      ) : (
        <>
          <div className="flex flex-col gap-3">
            <h2 className="font-heading text-xl font-medium">
              Waiting / in progress
            </h2>
            {active.length === 0 ? (
              <p className="text-muted-foreground">
                No active visits for this day.
              </p>
            ) : (
              <ul className="flex flex-col gap-3">{active.map(renderRow)}</ul>
            )}
          </div>

          {done.length > 0 ? (
            <div className="flex flex-col gap-3">
              <h2 className="font-heading text-xl font-medium">Finished</h2>
              <ul className="flex flex-col gap-3">{done.map(renderRow)}</ul>
            </div>
          ) : null}
        </>
      )}
    </section>
  );
}
