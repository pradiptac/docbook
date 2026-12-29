"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Bone,
  CalendarCheck,
  CalendarClock,
  CheckCircle2,
  ChevronRight,
  Dumbbell,
  Flame,
  Gauge,
  Phone,
  PhoneCall,
  Plus,
  Sparkles,
  ThumbsUp,
  TrendingUp,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { DoctorJointCare as Data } from "@docbook/business-logic";
import { KpiTiles } from "@/components/older-care/kpi-tiles";
import {
  JC_BAND,
  JOINT_OUTCOME_STYLE,
  JOINT_STATE_STYLE,
} from "@/components/joints/joint-styles";
import { cn } from "@/lib/utils";
import { DataList, type DataListColumn } from "@/components/ui/data-list/data-list";

const COLUMNS: DataListColumn[] = [
  { id: "patient", header: "Patient" },
  { id: "state", header: "Status" },
  { id: "joints", header: "Joints" },
  { id: "pain", header: "Average pain (0–10)", align: "right" },
  { id: "days", header: "Exercise days", align: "right" },
  { id: "flares", header: "Flare days", align: "right" },
  { id: "warnings", header: "Warning signs" },
  { id: "review", header: "Review" },
  { id: "call", header: "Last call" },
  { id: "outcome", header: "Call result" },
  { id: "note", header: "Call note", hiddenByDefault: true },
];

type Row = Data["needCall"][number];
type Outcome = Data["outcomes"][number]["key"];

function Pill({
  tone,
  icon: Icon,
  wrap,
  children,
}: {
  tone: string;
  icon?: LucideIcon;
  /** Long text (warning signs) may wrap on a phone instead of running off the card. */
  wrap?: boolean;
  children: React.ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium",
        wrap
          ? "max-w-full rounded-xl whitespace-normal sm:rounded-full sm:whitespace-nowrap"
          : "whitespace-nowrap",
        !wrap && "rounded-full",
        tone,
      )}
    >
      {Icon ? <Icon className="size-3.5 shrink-0" aria-hidden /> : null}
      {children}
    </span>
  );
}

const chip = (on: boolean, tone: string) =>
  cn(
    "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm transition-colors",
    on
      ? cn("border-transparent font-semibold", tone)
      : "border-border bg-background hover:border-foreground/30",
  );

const AREA_TONE = [
  "bg-hue-mint-soft text-hue-mint",
  "bg-hue-sky-soft text-hue-sky",
  "bg-hue-lavender-soft text-hue-lavender",
  "bg-hue-peach-soft text-hue-peach",
  "bg-hue-teal-soft text-hue-teal",
  "bg-hue-amber-soft text-hue-amber",
];

/** Plan R2: the doctor's Joints and back list. */
export function DoctorJointCare({ initial }: { initial: Data }) {
  const [v, setV] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [panel, setPanel] = useState<{
    id: string;
    kind: "call" | "review";
  } | null>(null);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [note, setNote] = useState("");
  const [review, setReview] = useState("");
  const [starting, setStarting] = useState(false);
  const [pick, setPick] = useState("");
  const [areas, setAreas] = useState<string[]>([]);
  const [worse, setWorse] = useState<string[]>([]);
  const [startReview, setStartReview] = useState("");
  const [done, setDone] = useState<string | null>(null);

  async function send(body: Record<string, unknown>) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/v1/doctors/me/joints", {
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

  const areaTone = (key: string) =>
    AREA_TONE[
      Math.max(
        0,
        v.areas.findIndex((a) => a.key === key),
      ) % 6
    ]!;

  const cells = (r: Row) => ({
 patient: { v: r.name },
state: { v: r.stateLabel },
joints: { v: r.areaLabels.join(", ") },
pain: { v: r.avgPain },
days: { v: r.exerciseDays },
flares: { v: r.flareDays },
warnings: { v: r.warnings.map((w) => w.label).join(", ") || null },
review: { v: r.reviewLabel, sort: r.reviewDay },
 call: { v: r.lastCall?.dayLabel, sort: r.lastCall?.dayLabel.split("/").reverse().join("-") },
 outcome: { v: r.lastCall?.outcomeLabel },
 note: { v: r.lastCall?.note },
  });
  const row = (r: Row) => {
    const S = JOINT_STATE_STYLE[r.state];
    const B = r.avgBand ? JC_BAND[r.avgBand] : null;
    const openCall = panel?.id === r.patientUserId && panel.kind === "call";
    const openReview = panel?.id === r.patientUserId && panel.kind === "review";
    return (
            <div
        key={r.patientUserId}
        className="uv-panel flex flex-col gap-3 p-4"
        data-testid="jc-row"
      >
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
            <div className="flex flex-wrap items-baseline gap-x-2">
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
              <span className="text-xs text-muted-foreground">
                {r.areaLabels.join(", ")}
              </span>
            </div>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              <Pill tone={S.tone} icon={S.icon}>
                {r.stateLabel}
              </Pill>
              <Pill
                tone={B ? B.tone : "bg-muted text-muted-foreground"}
                icon={B ? B.icon : Gauge}
              >
                {r.avgPain == null
                  ? "No pain noted this week"
                  : `Pain ${r.avgPain}/10 this week · ${r.avgBandLabel}`}
              </Pill>
              <Pill
                tone={
                  r.exerciseDays >= 4
                    ? "bg-hue-mint-soft text-hue-mint"
                    : r.exerciseDays >= 2
                      ? "bg-hue-teal-soft text-hue-teal"
                      : "bg-hue-peach-soft text-hue-peach"
                }
                icon={Dumbbell}
              >
                Exercises {r.exerciseDays}/7 days
              </Pill>
              {r.flareDays ? (
                <Pill tone="bg-hue-amber-soft text-hue-amber" icon={Flame}>
                  {r.flareDays} flare day{r.flareDays === 1 ? "" : "s"}
                </Pill>
              ) : null}
              {r.warnings.map((w) => (
                <Pill
                  key={w.key}
                  tone="bg-hue-rose-soft text-hue-rose"
                  icon={AlertTriangle}
                  wrap
                >
                  {w.label}
                </Pill>
              ))}
              {r.reviewLabel ? (
                <Pill
                  tone={
                    r.reviewDue
                      ? "bg-hue-amber-soft text-hue-amber"
                      : "bg-hue-sky-soft text-hue-sky"
                  }
                  icon={CalendarClock}
                >
                  {r.reviewDue
                    ? `Review due ${r.reviewLabel}`
                    : `Review ${r.reviewLabel}`}
                </Pill>
              ) : null}
              {r.startedByYou ? (
                <Pill
                  tone="bg-hue-lavender-soft text-hue-lavender"
                  icon={Sparkles}
                >
                  Started by you
                </Pill>
              ) : null}
            </div>
            {r.best || r.worst ? (
              <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
                {r.best ? (
                  <span className="inline-flex items-center gap-1.5">
                    <ThumbsUp className="size-3.5 text-hue-mint" aria-hidden />
                    <span className="text-muted-foreground">Best</span>
                    <span className="font-semibold tabular-nums">
                      {r.best.pain}/10
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {r.best.label}
                    </span>
                  </span>
                ) : null}
                {r.worst ? (
                  <span className="inline-flex items-center gap-1.5">
                    <TrendingUp
                      className="size-3.5 text-hue-rose"
                      aria-hidden
                    />
                    <span className="text-muted-foreground">Hardest</span>
                    <span className="font-semibold tabular-nums">
                      {r.worst.pain}/10
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {r.worst.label}
                    </span>
                  </span>
                ) : null}
                {r.prevAvg != null ? (
                  <span className="text-xs text-muted-foreground">
                    Week before {r.prevAvg}/10
                  </span>
                ) : null}
              </p>
            ) : null}
            <div
              className="mt-2 flex flex-wrap items-center gap-2"
              aria-label="Last 14 days"
            >
              <span className="shrink-0 text-xs whitespace-nowrap text-muted-foreground">
                14 days
              </span>
              <span className="flex gap-1" data-testid="jc-dots">
                {r.last14.map((d) => (
                  <span
                    key={d.day}
                    title={`${d.label}: ${d.pain == null ? "not noted" : `pain ${d.pain}/10`}${d.exercised ? ", exercises done" : ""}`}
                    data-band={d.band ?? ""}
                    className={cn(
                      "relative size-3 rounded-full",
                      d.band
                        ? JC_BAND[d.band].dot
                        : "border border-border bg-background",
                      d.exercised && "ring-2 ring-hue-teal/40 ring-offset-1",
                    )}
                  />
                ))}
              </span>
              <span className="text-xs text-muted-foreground">
                ring means exercises done
              </span>
            </div>
            {r.lastCall ? (
              <p className="mt-2 flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground">
                {(() => {
                  const O =
                    JOINT_OUTCOME_STYLE[r.lastCall.outcome] ??
                    JOINT_OUTCOME_STYLE.well;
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
                className="uv-btn-secondary inline-flex h-9 flex-1 items-center justify-center gap-1.5 px-3 text-sm whitespace-nowrap sm:flex-none"
              >
                <Phone className="size-4" aria-hidden />
                Call
              </a>
            ) : null}
            <button
              type="button"
              onClick={() => {
                setPanel(
                  openReview ? null : { id: r.patientUserId, kind: "review" },
                );
                setReview(r.reviewDay && !r.reviewDue ? r.reviewDay : "");
                setError(null);
              }}
              aria-expanded={openReview}
              className="uv-btn-secondary inline-flex h-9 flex-1 items-center justify-center gap-1.5 px-3 text-sm whitespace-nowrap sm:flex-none"
            >
              <CalendarCheck className="size-4" aria-hidden />
              Set review
            </button>
            <button
              type="button"
              onClick={() => {
                setPanel(
                  openCall ? null : { id: r.patientUserId, kind: "call" },
                );
                setOutcome(null);
                setNote("");
                setError(null);
              }}
              aria-expanded={openCall}
              className="uv-btn-primary inline-flex h-9 flex-1 items-center justify-center gap-1.5 px-3 text-sm whitespace-nowrap sm:flex-none"
            >
              <PhoneCall className="size-4" aria-hidden />
              Note a call
            </button>
          </div>
        </div>
        {openReview ? (
          <div className="flex flex-col gap-3 rounded-xl border border-border bg-muted/30 p-3">
            <label className="flex flex-col gap-1 text-sm font-medium sm:max-w-xs">
              Review {r.name} on
              <input
                type="date"
                value={review}
                min={v.reviewMin}
                max={v.reviewMax}
                onChange={(e) => setReview(e.target.value)}
                aria-label="Review date"
                className="uv-input h-10 text-sm"
              />
            </label>
            <p className="text-xs text-muted-foreground">
              The patient is told and gets a reminder the day before. Pick a day
              within 6 months.
            </p>
            {error ? <p className="text-sm text-hue-rose">{error}</p> : null}
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={busy || !review}
                onClick={async () => {
                  if (
                    await send({
                      action: "review",
                      patientUserId: r.patientUserId,
                      reviewDay: review,
                    })
                  )
                    setPanel(null);
                }}
                className="uv-btn-primary h-10 px-5 text-sm"
              >
                {busy ? "…" : "Save review date"}
              </button>
              {r.reviewDay ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    if (
                      await send({
                        action: "review",
                        patientUserId: r.patientUserId,
                        reviewDay: null,
                      })
                    )
                      setPanel(null);
                  }}
                  className="text-sm text-muted-foreground hover:underline"
                >
                  Clear review
                </button>
              ) : null}
            </div>
          </div>
        ) : null}
        {openCall ? (
          <div className="flex flex-col gap-3 rounded-xl border border-border bg-muted/30 p-3">
            <div
              className="flex flex-wrap gap-2"
              role="group"
              aria-label="How did the call go?"
            >
              {v.outcomes.map((o) => {
                const O = JOINT_OUTCOME_STYLE[o.key];
                return (
                  <button
                    key={o.key}
                    type="button"
                    aria-pressed={outcome === o.key}
                    onClick={() => setOutcome(o.key)}
                    className={chip(outcome === o.key, O.tone)}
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
  const avgB = c.avgBand ? JC_BAND[c.avgBand] : null;
  return (
    <div className="flex flex-col gap-5">
      <KpiTiles
        items={[
          {
            icon: Bone,
            tone: "bg-hue-teal-soft text-hue-teal",
            value: c.active,
            label: "Using Easy joints",
          },
          {
            icon: PhoneCall,
            tone: "bg-hue-lavender-soft text-hue-lavender",
            value: c.needCall,
            label: "May need a call",
          },
          {
            icon: CalendarClock,
            tone: "bg-hue-amber-soft text-hue-amber",
            value: c.reviewDue,
            label: "Review due",
          },
          {
            icon: avgB ? avgB.icon : Gauge,
            tone: avgB ? avgB.tone : "bg-hue-sky-soft text-hue-sky",
            value: c.avgPain == null ? "None yet" : `${c.avgPain}/10`,
            label: `Average pain this week (of ${c.judged})`,
          },
        ]}
      />
      <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
        <Pill tone="bg-hue-peach-soft text-hue-peach" icon={PhoneCall}>
          {c.callsMonth} call{c.callsMonth === 1 ? "" : "s"} this month
        </Pill>
        <Pill tone="bg-hue-teal-soft text-hue-teal" icon={Sparkles}>
          {c.startedByYou} started by you
        </Pill>
        <Pill tone="bg-hue-rose-soft text-hue-rose" icon={AlertTriangle}>
          {c.warning} with a warning sign
        </Pill>
        <Pill tone="bg-hue-amber-soft text-hue-amber" icon={TrendingUp}>
          {c.rising} with pain going up
        </Pill>
        <span className="text-xs">
          Pain is the patient&apos;s own 0 to 10 score: 0–3 mild, 4–6 moderate,
          7–10 severe
        </span>
      </p>

      {starting ? (
        <section
          className="uv-panel flex flex-col gap-3 p-4"
          data-testid="jc-start"
        >
          <h2 className="flex items-center gap-2 text-base font-semibold">
            <Bone className="size-4 text-hue-teal" aria-hidden />
            Start Easy joints for a patient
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
                : "No recent patients without Easy joints"}
            </option>
            {v.startable.map((p) => (
              <option key={p.patientUserId} value={p.patientUserId}>
                {p.name} · visit {p.visitLabel}
              </option>
            ))}
          </select>
          <div className="flex flex-col gap-1.5">
            <span className="text-xs text-muted-foreground">
              Joints to work on
            </span>
            <div
              className="flex flex-wrap gap-2"
              role="group"
              aria-label="Joints"
            >
              {v.areas.map((o) => {
                const on = areas.includes(o.key);
                return (
                  <button
                    key={o.key}
                    type="button"
                    aria-pressed={on}
                    onClick={() =>
                      setAreas((x) =>
                        on ? x.filter((y) => y !== o.key) : [...x, o.key],
                      )
                    }
                    className={chip(on, areaTone(o.key))}
                  >
                    <Bone className="size-4" aria-hidden />
                    {o.label}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="flex flex-col gap-1.5">
            <span className="text-xs text-muted-foreground">
              Makes it worse (optional)
            </span>
            <div
              className="flex flex-wrap gap-2"
              role="group"
              aria-label="Makes it worse"
            >
              {v.worse.map((o) => {
                const on = worse.includes(o.key);
                return (
                  <button
                    key={o.key}
                    type="button"
                    aria-pressed={on}
                    onClick={() =>
                      setWorse((x) =>
                        on ? x.filter((y) => y !== o.key) : [...x, o.key],
                      )
                    }
                    className={chip(on, "bg-hue-sky-soft text-hue-sky")}
                  >
                    {o.label}
                  </button>
                );
              })}
            </div>
          </div>
          <label className="flex flex-col gap-1 text-xs text-muted-foreground sm:max-w-xs">
            Review date (optional)
            <input
              type="date"
              value={startReview}
              min={v.reviewMin}
              max={v.reviewMax}
              onChange={(e) => setStartReview(e.target.value)}
              aria-label="Review date"
              className="uv-input h-10 text-sm text-foreground"
            />
          </label>
          <p className="text-xs text-muted-foreground">
            The patient gets a note with a link, a daily set of home exercises
            for these joints and a pain diary. Their notes show here.
          </p>
          {error ? <p className="text-sm text-hue-rose">{error}</p> : null}
          <div className="flex gap-3">
            <button
              type="button"
              disabled={busy || !pick || !areas.length}
              onClick={async () => {
                const name =
                  v.startable.find((p) => p.patientUserId === pick)?.name ??
                  "The patient";
                if (
                  await send({
                    action: "start",
                    patientUserId: pick,
                    areas,
                    worseWith: worse,
                    reviewDay: startReview || null,
                  })
                ) {
                  setStarting(false);
                  setPick("");
                  setAreas([]);
                  setWorse([]);
                  setStartReview("");
                  setDone(name);
                }
              }}
              className="uv-btn-primary h-10 px-5 text-sm"
            >
              {busy ? "…" : "Start"}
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
              setDone(null);
            }}
            className="uv-btn-primary inline-flex h-11 w-fit items-center gap-2 rounded-xl px-5 text-sm font-semibold"
          >
            <Plus className="size-4" aria-hidden />
            Start Easy joints for a patient
          </button>
          {done ? (
            <p className="flex items-center gap-2 text-sm font-medium text-hue-mint">
              <CheckCircle2 className="size-4" aria-hidden />
              {done} has been told
            </p>
          ) : null}
        </div>
      )}

      <section aria-labelledby="jc-need" className="flex flex-col gap-3">
        <h2 id="jc-need" className="text-lg font-semibold">
          May need a call ({v.needCall.length})
        </h2>
        {v.needCall.length ? (
          <DataList
            listId="doctor-joints-need-call"
            label="May need a call"
            columns={COLUMNS}
            cardsClassName="flex flex-col gap-3"
            rows={v.needCall.map((r) => ({ id: r.patientUserId, cells: cells(r), card: row(r) }))}
          />
        ) : (
          <p className="flex items-center gap-2 rounded-xl bg-hue-mint-soft px-4 py-3 text-sm font-medium text-hue-mint">
            <CheckCircle2 className="size-4 shrink-0" aria-hidden />
            Nobody needs a call right now
          </p>
        )}
      </section>
      {v.others.length ? (
        <section aria-labelledby="jc-others" className="flex flex-col gap-3">
          <h2 id="jc-others" className="text-lg font-semibold">
            Other patients using Easy joints ({v.others.length})
          </h2>
          <DataList
            listId="doctor-joints-others"
            label="Other patients"
            columns={COLUMNS}
            cardsClassName="flex flex-col gap-3"
            rows={v.others.map((r) => ({ id: r.patientUserId, cells: cells(r), card: row(r) }))}
          />
        </section>
      ) : null}
    </div>
  );
}
