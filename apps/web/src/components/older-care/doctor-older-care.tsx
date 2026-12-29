"use client";

import { useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  ChevronRight,
  Footprints,
  Gauge,
  HeartPulse,
  Phone,
  PhoneCall,
  PhoneOff,
  CalendarCheck,
  MessageSquareText,
  CalendarX,
  Info,
  HandHeart,
} from "lucide-react";
import { KpiTiles } from "./kpi-tiles";
import type { LucideIcon } from "lucide-react";
import type { DoctorOlderCare, OlderFlag } from "@docbook/business-logic";
import { cn } from "@/lib/utils";
import { DataList, type DataListColumn } from "@/components/ui/data-list/data-list";

const COLUMNS: DataListColumn[] = [
  { id: "patient", header: "Patient" },
  { id: "flags", header: "What to look at" },
  { id: "call", header: "Last call" },
  { id: "outcome", header: "Call result" },
  { id: "note", header: "Call note", hiddenByDefault: true },
];

type Row = DoctorOlderCare["flagged"][number];
type Outcome = DoctorOlderCare["outcomes"][number]["key"];

export const FLAG_STYLE: Record<OlderFlag, { icon: LucideIcon; tone: string }> =
  {
    fallSerious: { icon: Footprints, tone: "bg-hue-rose-soft text-hue-rose" },
    fall: { icon: Footprints, tone: "bg-hue-peach-soft text-hue-peach" },
    risk: { icon: Gauge, tone: "bg-hue-amber-soft text-hue-amber" },
    unwell: {
      icon: HeartPulse,
      tone: "bg-hue-lavender-soft text-hue-lavender",
    },
    missed: { icon: CalendarX, tone: "bg-hue-sky-soft text-hue-sky" },
    riskDue: { icon: Info, tone: "bg-muted text-muted-foreground" },
  };

const OUTCOME_STYLE: Record<Outcome, { icon: LucideIcon; tone: string }> = {
  fine: { icon: CheckCircle2, tone: "bg-hue-mint-soft text-hue-mint" },
  needs_visit: { icon: HeartPulse, tone: "bg-hue-amber-soft text-hue-amber" },
  booked: { icon: CalendarCheck, tone: "bg-hue-sky-soft text-hue-sky" },
  no_answer: { icon: PhoneOff, tone: "bg-hue-rose-soft text-hue-rose" },
  message: {
    icon: MessageSquareText,
    tone: "bg-hue-lavender-soft text-hue-lavender",
  },
};

export function FlagChips({ flags }: { flags: Row["flags"] }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {flags.map((f) => {
        const S = FLAG_STYLE[f.key];
        return (
          <span
            key={f.key}
            className={cn(
              "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium",
              S.tone,
            )}
          >
            <S.icon className="size-3.5" aria-hidden />
            {f.text}
          </span>
        );
      })}
    </div>
  );
}

/** Plan M3: older patients who may need a call, with a quick way to note how it went. */
export function DoctorOlderCareList({ initial }: { initial: DoctorOlderCare }) {
  const [v, setV] = useState(initial);
  const [open, setOpen] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(patientUserId: string) {
    if (!outcome) {
      setError("Pick how the call went.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/v1/doctors/me/older-patients", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ patientUserId, outcome, note }),
      });
      const j = await res.json().catch(() => null);
      if (!res.ok)
        throw new Error(
          j?.error?.message ?? "Could not save. Please try again.",
        );
      setV(j as DoctorOlderCare);
      setOpen(null);
      setOutcome(null);
      setNote("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save.");
    } finally {
      setBusy(false);
    }
  }

  const cells = (r: Row) => ({
 patient: { v: r.name },
flags: { v: r.flags.map((f) => f.text).join(", ") || null },
 call: { v: r.lastCall?.dayLabel, sort: r.lastCall?.dayLabel.split("/").reverse().join("-") },
 outcome: { v: r.lastCall?.outcomeLabel },
 note: { v: r.lastCall?.note },
  });
  const row = (r: Row, quiet: boolean) => (
        <div key={r.patientUserId} className="uv-panel flex flex-col gap-3 p-4">
      <div className="flex flex-wrap items-start gap-3">
        <span
          className={cn(
            "grid size-10 shrink-0 place-items-center rounded-xl",
            quiet
              ? "bg-hue-mint-soft text-hue-mint"
              : FLAG_STYLE[r.flags[0]!.key].tone,
          )}
        >
          {quiet ? (
            <CheckCircle2 className="size-5" aria-hidden />
          ) : (
            (() => {
              const I = FLAG_STYLE[r.flags[0]!.key].icon;
              return <I className="size-5" aria-hidden />;
            })()
          )}
        </span>
        <div className="min-w-0 flex-1 max-sm:basis-[70%]">
          <Link
            href={`/doctor/patients/${encodeURIComponent(r.patientKey)}`}
            className="inline-flex items-center gap-1 text-base font-semibold hover:underline"
          >
            {r.name}
            <ChevronRight
              className="size-4 text-muted-foreground"
              aria-hidden
            />
          </Link>
          <div className="mt-1">
            <FlagChips flags={r.flags} />
          </div>
          {r.lastCall ? (
            <p className="mt-2 flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground">
              {(() => {
                const S =
                  OUTCOME_STYLE[r.lastCall.outcome] ?? OUTCOME_STYLE.fine;
                return (
                  <span
                    className={cn(
                      "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium",
                      S.tone,
                    )}
                  >
                    <S.icon className="size-3.5" aria-hidden />
                    {r.lastCall.outcomeLabel}
                  </span>
                );
              })()}
              Called {r.lastCall.dayLabel} by {r.lastCall.byName}
              {r.lastCall.note ? ` · “${r.lastCall.note}”` : ""}
            </p>
          ) : null}
        </div>
        <div className="flex shrink-0 gap-2">
          {r.phone ? (
            <a
              href={`tel:${r.phone.replace(/[^\d+]/g, "")}`}
              className="uv-btn-secondary inline-flex h-9 items-center gap-1.5 px-3 text-sm"
            >
              <Phone className="size-4" aria-hidden />
              Call
            </a>
          ) : null}
          <button
            type="button"
            onClick={() => {
              setOpen(open === r.patientUserId ? null : r.patientUserId);
              setOutcome(null);
              setNote("");
              setError(null);
            }}
            aria-expanded={open === r.patientUserId}
            className="uv-btn-primary inline-flex h-9 items-center gap-1.5 px-3 text-sm"
          >
            <PhoneCall className="size-4" aria-hidden />
            Note a call
          </button>
        </div>
      </div>
      {open === r.patientUserId ? (
        <div className="flex flex-col gap-3 rounded-xl border border-border bg-muted/30 p-3">
          <div
            className="flex flex-wrap gap-2"
            role="group"
            aria-label="How did the call go?"
          >
            {v.outcomes.map((o) => {
              const S = OUTCOME_STYLE[o.key];
              const on = outcome === o.key;
              return (
                <button
                  key={o.key}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setOutcome(o.key)}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm transition-colors",
                    on
                      ? cn("border-transparent font-semibold", S.tone)
                      : "border-border bg-background hover:border-foreground/30",
                  )}
                >
                  <S.icon className="size-4" aria-hidden />
                  {o.label}
                </button>
              );
            })}
          </div>
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={300}
            placeholder="Note (optional)"
            aria-label="Note"
            className="uv-input h-10 text-sm"
          />
          {error ? <p className="text-sm text-hue-rose">{error}</p> : null}
          <button
            type="button"
            disabled={busy}
            onClick={() => save(r.patientUserId)}
            className="uv-btn-primary h-10 self-start px-5 text-sm"
          >
            {busy ? "…" : "Save"}
          </button>
        </div>
      ) : null}
        </div>
  );

  return (
    <div className="flex flex-col gap-5">
      <KpiTiles
        items={[
          {
            icon: HandHeart,
            tone: "bg-hue-mint-soft text-hue-mint",
            value: v.counts.tracked,
            label: `Older patients followed (${v.counts.usingCheckin} use the daily check-in)`,
          },
          {
            icon: Footprints,
            tone: "bg-hue-peach-soft text-hue-peach",
            value: v.counts.falls30,
            label: "Had a fall in 30 days",
          },
          {
            icon: Gauge,
            tone: "bg-hue-amber-soft text-hue-amber",
            value: v.counts.highRisk,
            label: "Higher fall-risk score",
          },
          {
            icon: PhoneCall,
            tone: "bg-hue-sky-soft text-hue-sky",
            value: v.counts.callsMonth,
            label: "Calls noted this month",
          },
        ]}
      />
      {v.counts.callsMonth ? (
        <div className="flex flex-wrap gap-2 text-xs">
          {v.byOutcome
            .filter((o) => o.count)
            .map((o) => {
              const S = OUTCOME_STYLE[o.key];
              return (
                <span
                  key={o.key}
                  className={cn(
                    "inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-medium",
                    S.tone,
                  )}
                >
                  <S.icon className="size-3.5" aria-hidden />
                  {o.label}: {o.count}
                </span>
              );
            })}
        </div>
      ) : null}
      <section aria-labelledby="older-look" className="flex flex-col gap-3">
        <h2 id="older-look" className="text-lg font-semibold">
          To look at ({v.flagged.length})
        </h2>
        {v.flagged.length ? (
          <DataList
            listId="doctor-older-to-look-at"
            label="Older patients to look at"
            columns={COLUMNS}
            cardsClassName="flex flex-col gap-3"
            rows={v.flagged.map((r) => ({ id: r.patientUserId, cells: cells(r), card: row(r, false) }))}
          />
        ) : (
          <p className="flex items-center gap-2 rounded-xl bg-hue-mint-soft px-4 py-3 text-sm font-medium text-hue-mint">
            <CheckCircle2 className="size-4 shrink-0" aria-hidden />
            Nobody needs a call right now.
          </p>
        )}
      </section>
      {v.called.length ? (
        <section aria-labelledby="older-called" className="flex flex-col gap-3">
          <h2 id="older-called" className="text-lg font-semibold">
            Called in the last 7 days ({v.called.length})
          </h2>
          <DataList
            listId="doctor-older-called"
            label="Called in the last 7 days"
            columns={COLUMNS}
            cardsClassName="flex flex-col gap-3"
            rows={v.called.map((r) => ({ id: r.patientUserId, cells: cells(r), card: row(r, true) }))}
          />
        </section>
      ) : null}
    </div>
  );
}
