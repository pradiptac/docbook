"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  FileText,
  Stethoscope,
  UserRound,
  X,
} from "lucide-react";
import type { DoctorReferralDto } from "@docbook/business-logic";
import { formatDate } from "@/lib/format-ist";
import { EmptyState } from "@/components/ui/empty-state";
import { REF_STATUS, URGENCY } from "@/components/engagement/referral-status";
import { DataList, type DataListColumn } from "@/components/ui/data-list/data-list";
import { askConfirm } from "@/components/ui/ask";

const COLUMNS: DataListColumn[] = [
  { id: "patient", header: "Patient" },
  { id: "doctor", header: "Other doctor" },
  { id: "speciality", header: "Speciality" },
  { id: "reason", header: "Reason" },
  { id: "urgency", header: "How soon" },
  { id: "status", header: "Status" },
  { id: "date", header: "Referred on" },
  { id: "visit", header: "Visit on" },
  { id: "note", header: "Note", hiddenByDefault: true },
  { id: "reply", header: "Reply", hiddenByDefault: true },
  { id: "actions", header: "Visit", actions: true },
];

type Data = {
  incoming: DoctorReferralDto[];
  outgoing: DoctorReferralDto[];
  waiting: number;
};

/** Doctor's referrals page: received (reply to them) and sent. */
export function ReferralsBoard({ initial }: { initial: Data }) {
  const [data, setData] = useState(initial);
  const [tab, setTab] = useState<"in" | "out">(
    initial.incoming.length || !initial.outgoing.length ? "in" : "out",
  );

  async function reload() {
    const r = await fetch("/api/v1/doctors/me/referrals", {
      cache: "no-store",
    });
    if (r.ok) setData(await r.json());
  }

  const rows = tab === "in" ? data.incoming : data.outgoing;
  return (
    <div className="flex flex-col gap-4">
      <div
        role="tablist"
        className="inline-flex w-fit gap-1 rounded-xl bg-muted p-1"
      >
        {(
          [
            [
              "in",
              `Received${data.waiting ? ` (${data.waiting} new)` : ""}`,
              ArrowDownLeft,
            ],
            ["out", "Sent", ArrowUpRight],
          ] as const
        ).map(([k, label, Icon]) => (
          <button
            key={k}
            role="tab"
            aria-selected={tab === k}
            type="button"
            onClick={() => setTab(k)}
            className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-sm font-medium transition-colors ${
              tab === k
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Icon className="size-4" aria-hidden />
            {label}
          </button>
        ))}
      </div>
      {rows.length ? (
        <DataList
          listId={tab === "in" ? "doctor-referrals-received" : "doctor-referrals-sent"}
          label={tab === "in" ? "Referrals received" : "Referrals sent"}
          columns={COLUMNS}
          cardsClassName="flex flex-col gap-3"
          rows={rows.map((r) => ({
            id: r.id,
            cells: {
              patient: { v: r.patient },
              doctor: { v: r.otherDoctor },
              speciality: { v: r.otherSpecialities.join(", ") || null },
              reason: { v: r.reason },
              urgency: { v: URGENCY[r.urgency].label },
              status: { v: REF_STATUS[r.status].label },
              date: { v: formatDate(r.createdAt), sort: r.createdAt },
              visit: { v: r.bookedFor ? formatDate(r.bookedFor) : null, sort: r.bookedFor },
              note: { v: r.note },
              reply: { v: r.replyNote },
              actions: {
                v: null,
                node:
                  r.direction === "out" ? (
                    <Link href={`/doctor/consult/${r.fromAppointmentId}`} className="uv-btn-ghost h-9 text-sm">
                      Your visit
                    </Link>
                  ) : r.bookedAppointmentId ? (
                    <Link href={`/doctor/consult/${r.bookedAppointmentId}`} className="uv-btn-ghost h-9 text-sm">
                      Open visit
                    </Link>
                  ) : undefined,
              },
            },
            card: <ReferralCard r={r} onChange={reload} />,
          }))}
          key={tab}
        />
      ) : (
        <EmptyState
          icon={
            tab === "in" ? (
              <ArrowDownLeft aria-hidden />
            ) : (
              <ArrowUpRight aria-hidden />
            )
          }
          title={
            tab === "in"
              ? "No referrals received yet"
              : "You haven't referred anyone yet"
          }
          description="Refer a patient from the consult screen; the other doctor sees why, and the patient gets a link to book."
        />
      )}
    </div>
  );
}

function ReferralCard({
  r,
  onChange,
}: {
  r: DoctorReferralDto;
  onChange: () => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const [declining, setDeclining] = useState(false);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function act(action: "accept" | "decline") {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/v1/doctors/me/referrals/${r.id}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action, note }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j.message ?? "Could not save.");
      await onChange();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save.");
    } finally {
      setBusy(false);
    }
  }
  async function withdraw() {
    if (!(await askConfirm("Withdraw this referral?", { confirmLabel: "Withdraw", destructive: true }))) return;
    const res = await fetch(`/api/v1/doctors/me/referrals/${r.id}`, {
      method: "DELETE",
    });
    if (res.ok) await onChange();
  }

  const st = REF_STATUS[r.status];
  const ur = URGENCY[r.urgency];
  return (
        <div className="uv-panel flex flex-col gap-3 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <span
            className={`grid size-10 shrink-0 place-items-center rounded-xl ${r.direction === "in" ? "bg-hue-sky-soft text-hue-sky" : "bg-hue-teal-soft text-hue-teal"}`}
          >
            {r.direction === "in" ? (
              <ArrowDownLeft className="size-5" aria-hidden />
            ) : (
              <ArrowUpRight className="size-5" aria-hidden />
            )}
          </span>
          <div className="flex min-w-0 flex-col gap-0.5">
            <span className="flex flex-wrap items-center gap-1.5 text-sm font-semibold">
              <UserRound
                className="size-3.5 text-muted-foreground"
                aria-hidden
              />
              {r.patient}
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${st.chip}`}
              >
                {st.label}
              </span>
              {r.urgency !== "routine" ? (
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${ur.chip}`}
                >
                  {ur.label}
                </span>
              ) : null}
            </span>
            <span className="flex flex-wrap items-center gap-1 text-xs text-muted-foreground">
              <Stethoscope className="size-3.5" aria-hidden />
              {r.direction === "in"
                ? `From ${r.otherDoctor}`
                : `To ${r.otherDoctor}`}
              {r.otherSpecialities.length
                ? ` · ${r.otherSpecialities.join(", ")}`
                : ""}{" "}
              · {formatDate(r.createdAt)}
              {r.bookedFor ? ` · visit on ${formatDate(r.bookedFor)}` : ""}
            </span>
          </div>
        </div>
        {r.direction === "in" && r.bookedAppointmentId ? (
          <Link
            href={`/doctor/consult/${r.bookedAppointmentId}`}
            className="uv-btn-ghost h-9 text-sm"
          >
            Open visit
          </Link>
        ) : null}
        {r.direction === "out" ? (
          <Link
            href={`/doctor/consult/${r.fromAppointmentId}`}
            className="uv-btn-ghost h-9 text-sm"
          >
            Your visit
          </Link>
        ) : null}
      </div>

      <p className="text-sm">
        <span className="text-muted-foreground">Reason: </span>
        {r.reason}
      </p>
      {r.note ? (
        <p className="rounded-lg bg-muted/50 px-3 py-2 text-sm">{r.note}</p>
      ) : null}
      {r.replyNote ? (
        <p className="text-sm">
          <span className="text-muted-foreground">
            {r.direction === "in" ? "Your reply: " : "Reply: "}
          </span>
          {r.replyNote}
        </p>
      ) : null}

      {r.summary ? (
        <details className="rounded-xl border border-border px-3 py-2 text-sm">
          <summary className="flex cursor-pointer items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <FileText className="size-3.5 text-hue-lavender" aria-hidden />
            Visit summary from {formatDate(r.summary.date)}
          </summary>
          <dl className="mt-2 grid gap-1.5 sm:grid-cols-[8rem_1fr]">
            {(
              [
                ["Complaints", r.summary.complaints],
                ["Diagnosis", r.summary.diagnosis],
                ["Vitals", r.summary.vitals],
                ["Medicines", r.summary.medicines.join("; ") || null],
                ["Tests advised", r.summary.tests],
              ] as const
            )
              .filter(([, v]) => v)
              .map(([k, v]) => (
                <div key={k} className="contents">
                  <dt className="text-xs text-muted-foreground">{k}</dt>
                  <dd className="whitespace-pre-line">{v}</dd>
                </div>
              ))}
          </dl>
        </details>
      ) : null}

      {r.direction === "in" &&
      (r.status === "sent" || r.status === "accepted") ? (
        <div className="flex flex-col gap-2 border-t border-border pt-3">
          {declining ? (
            <input
              className="uv-input h-9 text-sm"
              maxLength={500}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Why you can't take it, e.g. not seeing new patients this month"
              aria-label="Note for the referring doctor"
              autoFocus
            />
          ) : r.status === "sent" ? (
            <input
              className="uv-input h-9 text-sm"
              maxLength={500}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Reply to the referring doctor (optional)"
              aria-label="Reply to the referring doctor"
            />
          ) : null}
          {error ? (
            <p role="alert" className="text-xs text-destructive">
              {error}
            </p>
          ) : null}
          <div className="flex flex-wrap gap-2">
            {declining ? (
              <>
                <button
                  type="button"
                  className="uv-btn-secondary h-9 text-sm"
                  disabled={busy}
                  onClick={() => void act("decline")}
                >
                  Send and decline
                </button>
                <button
                  type="button"
                  className="uv-btn-ghost h-9 text-sm"
                  onClick={() => setDeclining(false)}
                >
                  Back
                </button>
              </>
            ) : (
              <>
                {r.status === "sent" ? (
                  <button
                    type="button"
                    className="uv-btn-primary h-9 text-sm"
                    disabled={busy}
                    onClick={() => void act("accept")}
                  >
                    <Check className="size-4" aria-hidden />
                    Accept
                  </button>
                ) : null}
                <button
                  type="button"
                  className="uv-btn-ghost h-9 text-sm"
                  disabled={busy}
                  onClick={() => setDeclining(true)}
                >
                  <X className="size-4" aria-hidden />
                  Decline
                </button>
              </>
            )}
          </div>
        </div>
      ) : null}
      {r.direction === "out" &&
      (r.status === "sent" || r.status === "accepted") ? (
        <button
          type="button"
          className="w-fit text-xs text-muted-foreground hover:text-destructive"
          onClick={() => void withdraw()}
        >
          Withdraw referral
        </button>
      ) : null}
        </div>
  );
}
