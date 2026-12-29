"use client";

import { useState } from "react";
import Link from "next/link";
import {
  BedDouble,
  CheckCircle2,
  ChevronRight,
  ClipboardCheck,
  Hourglass,
  Leaf,
  Lock,
  Phone,
  PhoneCall,
  Plus,
  Sparkles,
  Tag,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { DoctorMindCare as Data } from "@docbook/business-logic";
import { KpiTiles } from "@/components/older-care/kpi-tiles";
import {
  MIND_OUTCOME_STYLE,
  MIND_STATE_STYLE,
  MOOD_DOT,
  MOOD_LABEL,
  hoursLabel,
} from "@/components/mind/mind-styles";
import { cn } from "@/lib/utils";
import { DataList, type DataListColumn } from "@/components/ui/data-list/data-list";

const WAITING_COLUMNS: DataListColumn[] = [
  { id: "patient", header: "Patient" },
  { id: "suggested", header: "Suggested on" },
];

const COLUMNS: DataListColumn[] = [
  { id: "patient", header: "Patient" },
  { id: "state", header: "Status" },
  { id: "logged", header: "Days logged this week", align: "right" },
  { id: "low", header: "Low days", align: "right" },
  { id: "sleep", header: "Average sleep (hours)", align: "right" },
  { id: "tags", header: "Often noted" },
  { id: "call", header: "Last call" },
  { id: "outcome", header: "Call result" },
  { id: "note", header: "Call note", hiddenByDefault: true },
];

type Row = Data["needCall"][number];
type Outcome = Data["outcomes"][number]["key"];

const LEVEL_TONE: Record<string, string> = {
  fine: "bg-hue-mint-soft text-hue-mint",
  mood: "bg-hue-lavender-soft text-hue-lavender",
  worry: "bg-hue-sky-soft text-hue-sky",
  both: "bg-hue-lavender-soft text-hue-lavender",
};

function Pill({
  tone,
  icon: Icon,
  children,
}: {
  tone: string;
  icon?: LucideIcon;
  children: React.ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium",
        tone,
      )}
    >
      {Icon ? <Icon className="size-3.5" aria-hidden /> : null}
      {children}
    </span>
  );
}

/** Plan P2: patients using Calm mind who share it with their doctors. */
export function DoctorMindCare({ initial }: { initial: Data }) {
  const [v, setV] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [panel, setPanel] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [note, setNote] = useState("");
  const [starting, setStarting] = useState(false);
  const [pick, setPick] = useState("");
  const [started, setStarted] = useState<string | null>(null);

  async function send(body: Record<string, unknown>) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/v1/doctors/me/mind", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      const j = await res.json().catch(() => null);
      if (!res.ok)
        throw new Error(
          j?.error?.message ?? "Could not save. Please try again.",
        );
      setV(j as Data);
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  const cells = (r: Row) => ({
 patient: { v: r.name },
state: { v: r.stateLabel },
logged: { v: r.week.logged },
low: { v: r.week.lowDays },
sleep: { v: r.week.sleepAvg },
tags: { v: r.topTags.map((t) => t.label).join(", ") || null },
 call: { v: r.lastCall?.dayLabel, sort: r.lastCall?.dayLabel.split("/").reverse().join("-") },
 outcome: { v: r.lastCall?.outcomeLabel },
 note: { v: r.lastCall?.note },
  });
  const row = (r: Row) => {
    const S = MIND_STATE_STYLE[r.state];
    const open = panel === r.patientUserId;
    const lc = r.lastCheck;
    const pc = r.prevCheck;
    return (
            <div key={r.patientUserId} className="uv-panel flex flex-col gap-3 p-4">
        <div className="flex flex-wrap items-start gap-3">
          <span
            className={cn(
              "grid size-10 shrink-0 place-items-center rounded-xl",
              S.tone,
            )}
          >
            <S.icon className="size-5" aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <Link
              href={`/doctor/patients/${encodeURIComponent(`${r.patientUserId}:`)}`}
              className="inline-flex items-center gap-1 text-base font-semibold hover:underline"
            >
              {r.name}
              <ChevronRight
                className="size-4 text-muted-foreground"
                aria-hidden
              />
            </Link>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              <Pill tone={S.tone} icon={S.icon}>
                {r.stateLabel}
              </Pill>
              {lc ? (
                <Pill tone={LEVEL_TONE[lc.level]!} icon={ClipboardCheck}>
                  Check {lc.total}/12 · mood {lc.phqScore}, worry {lc.gadScore}{" "}
                  ({lc.dayLabel}){pc ? ` · was ${pc.total}` : ""}
                </Pill>
              ) : (
                <Pill
                  tone="bg-muted text-muted-foreground"
                  icon={ClipboardCheck}
                >
                  No two-week check yet
                </Pill>
              )}
              <Pill tone="bg-hue-sky-soft text-hue-sky" icon={Leaf}>
                {r.week.lowDays} low of {r.week.logged} noted days
              </Pill>
              {r.week.sleepAvg != null ? (
                <Pill tone="bg-hue-amber-soft text-hue-amber" icon={BedDouble}>
                  Sleep {hoursLabel(r.week.sleepAvg)}
                  {r.week.regular === false ? " · irregular" : ""}
                </Pill>
              ) : null}
              {r.startedByYou ? (
                <Pill tone="bg-hue-teal-soft text-hue-teal" icon={Sparkles}>
                  Suggested by you
                </Pill>
              ) : null}
            </div>
            <div
              className="mt-2 flex flex-wrap items-center gap-2"
              aria-label={`Last 14 days: ${r.week.lowDays} low days in the last 7`}
            >
              <span className="shrink-0 text-xs whitespace-nowrap text-muted-foreground">
                14 days
              </span>
              <span className="flex gap-1">
                {r.last14.map((d) => (
                  <span
                    key={d.day}
                    title={`${d.label}: ${d.mood ? MOOD_LABEL[d.mood] : "not noted"}`}
                    className={cn(
                      "size-3 rounded-full",
                      d.mood
                        ? MOOD_DOT[d.mood]
                        : "border border-border bg-background",
                    )}
                  />
                ))}
              </span>
              {r.topTags.length ? (
                <span className="inline-flex items-center gap-1 truncate text-xs text-muted-foreground">
                  <Tag className="size-3" aria-hidden />
                  {r.topTags.map((t) => t.label).join(", ")}
                </span>
              ) : null}
            </div>
            {r.lastCall ? (
              <p className="mt-2 flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground">
                {(() => {
                  const O =
                    MIND_OUTCOME_STYLE[r.lastCall.outcome] ??
                    MIND_OUTCOME_STYLE.well;
                  return (
                    <Pill tone={O.tone} icon={O.icon}>
                      {r.lastCall.outcomeLabel}
                    </Pill>
                  );
                })()}
                Called {r.lastCall.dayLabel} by {r.lastCall.byName}
                {r.lastCall.note ? ` · “${r.lastCall.note}”` : ""}
              </p>
            ) : null}
          </div>
          <div className="flex w-full flex-wrap gap-2 sm:w-auto sm:shrink-0">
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
                setPanel(open ? null : r.patientUserId);
                setOutcome(null);
                setNote("");
                setError(null);
              }}
              aria-expanded={open}
              className="uv-btn-primary inline-flex h-9 items-center gap-1.5 px-3 text-sm"
            >
              <PhoneCall className="size-4" aria-hidden />
              Note a call
            </button>
          </div>
        </div>
        {open ? (
          <div className="flex flex-col gap-3 rounded-xl border border-border bg-muted/30 p-3">
            <div
              className="flex flex-wrap gap-2"
              role="group"
              aria-label="How did the call go?"
            >
              {v.outcomes.map((o) => {
                const O = MIND_OUTCOME_STYLE[o.key];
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
                        ? cn("border-transparent font-semibold", O.tone)
                        : "border-border bg-background hover:border-foreground/30",
                    )}
                  >
                    <O.icon className="size-4" aria-hidden />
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
              onClick={async () => {
                if (!outcome) {
                  setError("Pick how the call went.");
                  return;
                }
                if (
                  await send({
                    action: "call",
                    patientUserId: r.patientUserId,
                    outcome,
                    note,
                  })
                )
                  setPanel(null);
              }}
              className="uv-btn-primary h-10 self-start px-5 text-sm"
            >
              {busy ? "…" : "Save"}
            </button>
          </div>
        ) : null}
            </div>
    );
  };

  const c = v.counts;
  return (
    <div className="flex flex-col gap-5">
      <KpiTiles
        items={[
          {
            icon: Leaf,
            tone: "bg-hue-mint-soft text-hue-mint",
            value: c.sharing,
            label: `Sharing with you (${c.notSharing} not sharing)`,
          },
          {
            icon: CheckCircle2,
            tone: "bg-hue-teal-soft text-hue-teal",
            value: c.steady,
            label: "Steady",
          },
          {
            icon: PhoneCall,
            tone: "bg-hue-lavender-soft text-hue-lavender",
            value: c.needCall,
            label: `May need a call (${c.checkHigh} high check score)`,
          },
          {
            icon: ClipboardCheck,
            tone: "bg-hue-sky-soft text-hue-sky",
            value: c.settledRate == null ? "None yet" : `${c.settledRate}%`,
            label: "Settled at their last check",
          },
        ]}
      />
      <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
        <Pill tone="bg-hue-peach-soft text-hue-peach" icon={PhoneCall}>
          {c.callsMonth} call{c.callsMonth === 1 ? "" : "s"} this month
        </Pill>
        <Pill tone="bg-hue-teal-soft text-hue-teal" icon={Sparkles}>
          {c.startedByYou} suggested by you
        </Pill>
        <span className="inline-flex items-center gap-1.5 text-xs">
          <Lock className="size-3.5" aria-hidden />
          You see moods, sleep and check scores only for patients who share
          them, never their notes
        </span>
      </p>

      {starting ? (
        <section className="uv-panel flex flex-col gap-3 p-4">
          <h2 className="flex items-center gap-2 text-base font-semibold">
            <Leaf className="size-4 text-hue-mint" aria-hidden />
            Suggest Calm mind to a patient
          </h2>
          <select
            value={pick}
            onChange={(e) => setPick(e.target.value)}
            aria-label="Patient"
            className="uv-input h-10 text-sm"
          >
            <option value="">
              {v.startable.length
                ? "Pick a patient seen in the last 90 days"
                : "No recent patients without Calm mind"}
            </option>
            {v.startable.map((p) => (
              <option key={p.patientUserId} value={p.patientUserId}>
                {p.name} · visit {p.visitLabel}
              </option>
            ))}
          </select>
          <p className="text-xs text-muted-foreground">
            The patient gets a note with a link. They choose whether to share
            their mood and sleep with you.
          </p>
          {error ? <p className="text-sm text-hue-rose">{error}</p> : null}
          <div className="flex gap-3">
            <button
              type="button"
              disabled={busy || !pick}
              onClick={async () => {
                const name =
                  v.startable.find((p) => p.patientUserId === pick)?.name ??
                  "The patient";
                if (await send({ action: "start", patientUserId: pick })) {
                  setStarting(false);
                  setPick("");
                  setStarted(name);
                }
              }}
              className="uv-btn-primary h-10 px-5 text-sm"
            >
              {busy ? "…" : "Suggest"}
            </button>
            <button
              type="button"
              onClick={() => {
                setStarting(false);
                setError(null);
              }}
              className="text-sm text-muted-foreground hover:underline"
            >
              Cancel
            </button>
          </div>
        </section>
      ) : (
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => {
              setStarting(true);
              setPanel(null);
              setError(null);
              setStarted(null);
            }}
            className="uv-btn-primary inline-flex h-11 w-fit items-center gap-2 rounded-xl px-5 text-sm font-semibold"
          >
            <Plus className="size-4" aria-hidden />
            Suggest Calm mind to a patient
          </button>
          {started ? (
            <p className="flex items-center gap-2 text-sm font-medium text-hue-mint">
              <CheckCircle2 className="size-4" aria-hidden />
              {started} has been told
            </p>
          ) : null}
        </div>
      )}

      <section aria-labelledby="mc-need" className="flex flex-col gap-3">
        <h2 id="mc-need" className="text-lg font-semibold">
          May need a call ({v.needCall.length})
        </h2>
        {v.needCall.length ? (
          <DataList
            listId="doctor-mind-need-call"
            label="May need a call"
            columns={COLUMNS}
            cardsClassName="flex flex-col gap-3"
            rows={v.needCall.map((r) => ({ id: r.patientUserId, cells: cells(r), card: row(r) }))}
          />
        ) : (
          <p className="flex items-center gap-2 rounded-xl bg-hue-mint-soft px-4 py-3 text-sm font-medium text-hue-mint">
            <CheckCircle2 className="size-4 shrink-0" aria-hidden />
            Nobody needs a call right now.
          </p>
        )}
      </section>
      {v.others.length ? (
        <section aria-labelledby="mc-others" className="flex flex-col gap-3">
          <h2 id="mc-others" className="text-lg font-semibold">
            Other patients sharing with you ({v.others.length})
          </h2>
          <DataList
            listId="doctor-mind-others"
            label="Other patients sharing with you"
            columns={COLUMNS}
            cardsClassName="flex flex-col gap-3"
            rows={v.others.map((r) => ({ id: r.patientUserId, cells: cells(r), card: row(r) }))}
          />
        </section>
      ) : null}
      {v.notSharing.length ? (
        <section aria-labelledby="mc-wait" className="flex flex-col gap-3">
          <h2 id="mc-wait" className="text-lg font-semibold">
            Suggested, not sharing ({v.notSharing.length})
          </h2>
          <DataList
            listId="doctor-mind-not-sharing"
            label="Suggested, not sharing"
            columns={WAITING_COLUMNS}
            cardsClassName="flex flex-col gap-2"
            rows={v.notSharing.map((p) => ({
              id: p.patientUserId,
              cells: {
                patient: { v: p.name },
                suggested: { v: p.startedLabel, sort: p.startedLabel.split("/").reverse().join("-") },
              },
              card: (
                <div className="uv-panel flex items-center gap-3 p-3">
                  <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-hue-amber-soft text-hue-amber">
                    <Hourglass className="size-4" aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="font-semibold">{p.name}</span>
                    <span className="block text-xs text-muted-foreground">
                      Suggested {p.startedLabel}. Details show once they choose to share
                    </span>
                  </span>
                </div>
              ),
            }))}
          />
        </section>
      ) : null}
    </div>
  );
}
