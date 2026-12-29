"use client";

import { useState } from "react";
import Link from "next/link";
import {
  BellRing,
  CalendarClock,
  Check,
  FileText,
  Frown,
  Phone,
  Pill,
  Stethoscope,
  UserRound,
} from "lucide-react";
import type { RecallReason, RecallRow } from "@docbook/business-logic";
import { formatDate } from "@/lib/format-ist";
import { DataList, type DataListColumn } from "@/components/ui/data-list/data-list";

const COLUMNS: DataListColumn[] = [
  { id: "patient", header: "Patient" },
  { id: "reasons", header: "Reason" },
  { id: "detail", header: "Details" },
  { id: "doctor", header: "Doctor" },
  { id: "last", header: "Last visit" },
  { id: "reminded", header: "Reminded" },
  { id: "actions", header: "Actions", actions: true },
];

const REASON: Record<
  RecallReason,
  { label: string; icon: typeof Frown; chip: string; tile: string }
> = {
  feeling_worse: {
    label: "Not feeling better",
    icon: Frown,
    chip: "bg-hue-rose-soft text-hue-rose",
    tile: "bg-hue-rose-soft text-hue-rose",
  },
  follow_up: {
    label: "Follow-up overdue",
    icon: CalendarClock,
    chip: "bg-hue-sky-soft text-hue-sky",
    tile: "bg-hue-sky-soft text-hue-sky",
  },
  medicines_ending: {
    label: "Medicines running out",
    icon: Pill,
    chip: "bg-hue-amber-soft text-hue-amber",
    tile: "bg-hue-amber-soft text-hue-amber",
  },
};

const WEEK = 7 * 86400_000;

/** Patients to bring back, with a one-tap reminder. */
export function RecallList({
  rows,
  endpoint,
  showDoctor = false,
  openVisitBase,
}: {
  rows: RecallRow[];
  endpoint: string;
  showDoctor?: boolean;
  /** e.g. "/doctor/consult/" — omitted for viewers who cannot open the visit. */
  openVisitBase?: string;
}) {
  const [sent, setSent] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<Record<string, string>>({});

  async function remind(id: string) {
    setBusy(id);
    setError((e) => ({ ...e, [id]: "" }));
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ appointmentId: id }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j.message ?? "Could not send the reminder.");
      setSent((s) => ({ ...s, [id]: j.sentAt ?? new Date().toISOString() }));
    } catch (e) {
      setError((s) => ({
        ...s,
        [id]: e instanceof Error ? e.message : "Could not send the reminder.",
      }));
    } finally {
      setBusy(null);
    }
  }

  const buttons = (r: RecallRow, recent: boolean) => (
    <div className="flex shrink-0 flex-wrap gap-2 sm:justify-end">
      {recent ? (
        <span className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-hue-mint-soft px-3 text-sm font-medium text-hue-mint">
          <Check className="size-4" aria-hidden />
          Reminded
        </span>
      ) : (
        <button
          type="button"
          onClick={() => remind(r.appointmentId)}
          disabled={busy === r.appointmentId}
          className="uv-btn-primary h-9 text-sm"
        >
          <BellRing className="size-4" aria-hidden />
          {busy === r.appointmentId ? "Sending…" : "Send reminder"}
        </button>
      )}
      {r.phone ? (
        <a
          href={`tel:${r.phone}`}
          className="uv-btn-secondary h-9 text-sm"
          aria-label={`Call ${r.patientName}`}
        >
          <Phone className="size-4 text-hue-teal" aria-hidden />
          Call
        </a>
      ) : null}
      {openVisitBase ? (
        <Link
          href={`${openVisitBase}${r.appointmentId}`}
          className="uv-btn-ghost h-9 text-sm"
        >
          <FileText className="size-4" aria-hidden />
          Visit
        </Link>
      ) : null}
    </div>
  );

  return (
    <DataList
      listId={showDoctor ? "clinic-recall" : "doctor-recall"}
      label="Patients to bring back"
      columns={COLUMNS.filter((c) => showDoctor || c.id !== "doctor")}
      cardsClassName="flex flex-col gap-2.5"
      rows={rows.map((r) => {
        const top = REASON[r.reasons[0]!.reason];
        const Icon = top.icon;
        const remindedAt = sent[r.appointmentId] ?? r.remindedAt;
        const recent = remindedAt ? Date.now() - new Date(remindedAt).getTime() < WEEK : false;
        return {
          id: r.appointmentId,
          cells: {
            patient: { v: r.patientName },
            reasons: { v: r.reasons.map((x) => REASON[x.reason].label).join(", ") },
            detail: { v: r.reasons.map((x) => x.detail).join(". ") },
            doctor: { v: r.doctorName },
            last: { v: formatDate(r.lastVisitAt), sort: new Date(r.lastVisitAt).getTime() },
            reminded: { v: remindedAt ? formatDate(remindedAt) : null, sort: remindedAt ? new Date(remindedAt).getTime() : null },
            actions: { v: null, node: buttons(r, recent) },
          },
          card: (
            <div className="uv-panel flex flex-col gap-3 p-3.5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 items-start gap-3">
                <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${top.tile}`}>
                  <Icon className="size-[18px]" aria-hidden />
                </span>
                <div className="flex min-w-0 flex-col gap-1">
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-medium">
                    <UserRound className="size-3.5 text-muted-foreground" aria-hidden />
                    {r.patientName}
                    {r.reasons.map((x) => (
                      <span key={x.reason} className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${REASON[x.reason].chip}`}>
                        {REASON[x.reason].label}
                      </span>
                    ))}
                  </span>
                  {r.reasons.map((x) => (
                    <span key={x.reason} className="text-xs text-muted-foreground">
                      {x.detail}
                    </span>
                  ))}
                  <span className="flex items-start gap-1.5 text-xs text-muted-foreground">
                    <Stethoscope className="mt-px size-3.5 shrink-0" aria-hidden />
                    <span>
                      {showDoctor ? `${r.doctorName} · ` : ""}Last visit {formatDate(r.lastVisitAt)}
                      {remindedAt ? <> · Reminded {formatDate(remindedAt)}</> : null}
                    </span>
                  </span>
                  {error[r.appointmentId] ? (
                    <span role="alert" className="text-xs text-destructive">
                      {error[r.appointmentId]}
                    </span>
                  ) : null}
                </div>
              </div>
              {buttons(r, recent)}
            </div>
          ),
        };
      })}
    />
  );
}

/** Reason filter chips (links), with counts. */
export function RecallFilter({
  base,
  current,
  counts,
}: {
  base: string;
  current: string | null;
  counts: Record<RecallReason | "all", number>;
}) {
  const items: Array<{ key: RecallReason | null; label: string; n: number }> = [
    { key: null, label: "All", n: counts.all },
    {
      key: "feeling_worse",
      label: REASON.feeling_worse.label,
      n: counts.feeling_worse,
    },
    { key: "follow_up", label: REASON.follow_up.label, n: counts.follow_up },
    {
      key: "medicines_ending",
      label: REASON.medicines_ending.label,
      n: counts.medicines_ending,
    },
  ];
  return (
    <nav className="flex flex-wrap gap-1.5" aria-label="Filter by reason">
      {items.map((i) => {
        const on = (i.key ?? null) === current;
        const Icon = i.key ? REASON[i.key].icon : BellRing;
        return (
          <Link
            key={i.label}
            href={i.key ? `${base}?reason=${i.key}` : base}
            aria-current={on ? "page" : undefined}
            className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-medium ${
              on
                ? "border-brand bg-brand-soft text-brand"
                : "border-border text-muted-foreground hover:text-foreground"
            }`}
          >
            <Icon className="size-3.5" aria-hidden />
            {i.label}
            <span className="tabular-nums opacity-80">{i.n}</span>
          </Link>
        );
      })}
    </nav>
  );
}
