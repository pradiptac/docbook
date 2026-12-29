"use client";

import { useState } from "react";
import Link from "next/link";
import {
  CalendarCheck,
  CheckCircle2,
  ChevronRight,
  CigaretteOff,
  ClipboardList,
  Gauge,
  Phone,
  PhoneCall,
  Plus,
  RotateCcw,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { DoctorQuitCare } from "@docbook/business-logic";
import { KpiTiles } from "@/components/older-care/kpi-tiles";
import { QUIT_OUTCOME_STYLE, STATE_STYLE } from "./quit-styles";
import { cn } from "@/lib/utils";
import { DataList, type DataListColumn } from "@/components/ui/data-list/data-list";

const COLUMNS: DataListColumn[] = [
  { id: "patient", header: "Patient" },
  { id: "state", header: "Status" },
  { id: "products", header: "Uses" },
  { id: "date", header: "Quit date" },
  { id: "free", header: "Free days", align: "right" },
  { id: "slips", header: "Slips (14 days)", align: "right" },
  { id: "dependence", header: "Dependence" },
  { id: "call", header: "Last call" },
  { id: "outcome", header: "Call result" },
  { id: "note", header: "Call note", hiddenByDefault: true },
];

type Row = DoctorQuitCare["needCall"][number];
type Outcome = DoctorQuitCare["outcomes"][number]["key"];

const LEVEL_TONE: Record<string, string> = {
  veryLow: "bg-hue-mint-soft text-hue-mint",
  low: "bg-hue-teal-soft text-hue-teal",
  medium: "bg-hue-amber-soft text-hue-amber",
  high: "bg-hue-peach-soft text-hue-peach",
  veryHigh: "bg-hue-rose-soft text-hue-rose",
};

const REASON_LABEL: Record<string, string> = {
  family: "Family",
  child: "A child at home",
  money: "Save money",
  breath: "Breathe easier",
  heart: "Heart",
  mouth: "Mouth and teeth",
  fitness: "Feel fitter",
  doctor: "Doctor's advice",
};

function addDays(day: string, n: number) {
  const t = new Date(`${day}T00:00:00Z`);
  t.setUTCDate(t.getUTCDate() + n);
  return t.toISOString().slice(0, 10);
}
const dmy = (day: string) => day.split("-").reverse().join("/");

function levelOf(score: number) {
  if (score <= 2) return { key: "veryLow", label: "Very low" };
  if (score <= 4) return { key: "low", label: "Low" };
  if (score === 5) return { key: "medium", label: "Medium" };
  if (score <= 7) return { key: "high", label: "High" };
  return { key: "veryHigh", label: "Very high" };
}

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

/** The six dependence questions as chip groups, with the score so far. */
function DependenceTest({
  questions,
  answers,
  onChange,
}: {
  questions: DoctorQuitCare["questions"];
  answers: Record<string, number>;
  onChange: (a: Record<string, number>) => void;
}) {
  const scorePts: number[][] = [
    [3, 2, 1, 0],
    [1, 0],
    [1, 0],
    [0, 1, 2, 3],
    [1, 0],
    [1, 0],
  ];
  const done = questions.every((q) => answers[q.key] != null);
  const score = questions.reduce(
    (n, q, i) =>
      n + (answers[q.key] != null ? scorePts[i]![answers[q.key]!]! : 0),
    0,
  );
  const lvl = levelOf(score);
  return (
    <div className="flex flex-col gap-3">
      {questions.map((q, qi) => (
        <fieldset key={q.key} className="flex flex-col gap-1.5">
          <legend className="mb-1 text-sm font-medium">
            {qi + 1}. {q.text}
          </legend>
          <div className="flex flex-wrap gap-2">
            {q.options.map((o, i) => {
              const on = answers[q.key] === i;
              return (
                <button
                  key={o}
                  type="button"
                  aria-pressed={on}
                  onClick={() => onChange({ ...answers, [q.key]: i })}
                  className={cn(
                    "rounded-full border px-3 py-1.5 text-sm transition-colors",
                    on
                      ? "border-hue-sky bg-hue-sky-soft font-semibold text-hue-sky ring-2 ring-hue-sky/20"
                      : "border-border bg-background hover:border-foreground/30",
                  )}
                >
                  {o}
                </button>
              );
            })}
          </div>
        </fieldset>
      ))}
      <p className="flex items-center gap-2 text-sm">
        <Gauge className="size-4 text-muted-foreground" aria-hidden />
        {done ? (
          <>
            Dependence score{" "}
            <span className="font-semibold tabular-nums">{score} of 10</span>
            <Pill tone={LEVEL_TONE[lvl.key]!}>{lvl.label}</Pill>
          </>
        ) : (
          <span className="text-muted-foreground">
            Answer all six to see the score
          </span>
        )}
      </p>
    </div>
  );
}

/** Plan N2: patients trying to quit tobacco, starting a plan at a visit, the dependence test and call notes. */
export function DoctorQuitSupport({ initial }: { initial: DoctorQuitCare }) {
  const [v, setV] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [panel, setPanel] = useState<{
    id: string;
    kind: "call" | "dependence";
  } | null>(null);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [note, setNote] = useState("");
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [starting, setStarting] = useState(false);

  async function send(body: Record<string, unknown>) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/v1/doctors/me/quit-support", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      const j = await res.json().catch(() => null);
      if (!res.ok)
        throw new Error(
          j?.error?.message ?? "Could not save. Please try again.",
        );
      setV(j as DoctorQuitCare);
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  function openPanel(id: string, kind: "call" | "dependence") {
    const same = panel?.id === id && panel.kind === kind;
    setPanel(same ? null : { id, kind });
    setOutcome(null);
    setNote("");
    setAnswers({});
    setError(null);
  }

  const cells = (r: Row) => ({
 patient: { v: r.name },
state: { v: r.stateLabel },
products: { v: r.products.join(", ") },
date: { v: r.quitDateLabel, sort: r.quitDateLabel.split("/").reverse().join("-") },
free: { v: r.freeDays },
slips: { v: r.slips14 },
dependence: { v: r.dependence?.label },
 call: { v: r.lastCall?.dayLabel, sort: r.lastCall?.dayLabel.split("/").reverse().join("-") },
 outcome: { v: r.lastCall?.outcomeLabel },
 note: { v: r.lastCall?.note },
  });
  const row = (r: Row) => {
    const S = STATE_STYLE[r.state];
    const open = panel?.id === r.patientUserId ? panel.kind : null;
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
            <p className="text-sm text-muted-foreground">
              {r.products.join(", ")} · {r.perDay} a day · quit date{" "}
              {r.quitDateLabel}
              {r.attempt > 1 ? ` · attempt ${r.attempt}` : ""}
            </p>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              <Pill tone={S.tone} icon={S.icon}>
                {r.stateLabel}
              </Pill>
              {r.state === "notStarted" ? (
                <Pill tone="bg-muted text-muted-foreground">
                  {r.daysToGo} day{r.daysToGo === 1 ? "" : "s"} to go
                </Pill>
              ) : (
                <Pill tone="bg-hue-teal-soft text-hue-teal" icon={TrendingUp}>
                  {r.freeDays} tobacco-free day{r.freeDays === 1 ? "" : "s"}
                </Pill>
              )}
              {r.slips14 ? (
                <Pill tone="bg-hue-amber-soft text-hue-amber" icon={RotateCcw}>
                  {r.slips14} slip{r.slips14 === 1 ? "" : "s"} in 14 days
                </Pill>
              ) : null}
              {r.dependence ? (
                <Pill tone={LEVEL_TONE[r.dependence.level]!} icon={Gauge}>
                  Dependence {r.dependence.score}/10, {r.dependence.label}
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
              {r.stay ? (
                <Pill
                  tone={
                    r.stay.answer === "free"
                      ? "bg-hue-mint-soft text-hue-mint"
                      : r.stay.answer === "slips"
                        ? "bg-hue-amber-soft text-hue-amber"
                        : "bg-hue-rose-soft text-hue-rose"
                  }
                  icon={CalendarCheck}
                >
                  {r.stay.label}
                </Pill>
              ) : null}
            </div>
            {r.lastCall ? (
              <p className="mt-2 flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground">
                {(() => {
                  const O =
                    QUIT_OUTCOME_STYLE[r.lastCall.outcome] ??
                    QUIT_OUTCOME_STYLE.well;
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
              onClick={() => openPanel(r.patientUserId, "dependence")}
              aria-expanded={open === "dependence"}
              className="uv-btn-secondary inline-flex h-9 items-center gap-1.5 px-3 text-sm"
            >
              <Gauge className="size-4" aria-hidden />
              {r.dependence ? "Redo test" : "Dependence test"}
            </button>
            <button
              type="button"
              onClick={() => openPanel(r.patientUserId, "call")}
              aria-expanded={open === "call"}
              className="uv-btn-primary inline-flex h-9 items-center gap-1.5 px-3 text-sm"
            >
              <PhoneCall className="size-4" aria-hidden />
              Note a call
            </button>
          </div>
        </div>
        {open === "call" ? (
          <div className="flex flex-col gap-3 rounded-xl border border-border bg-muted/30 p-3">
            <div
              className="flex flex-wrap gap-2"
              role="group"
              aria-label="How did the call go?"
            >
              {v.outcomes.map((o) => {
                const O = QUIT_OUTCOME_STYLE[o.key];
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
        {open === "dependence" ? (
          <div className="flex flex-col gap-3 rounded-xl border border-border bg-muted/30 p-3">
            <DependenceTest
              questions={v.questions}
              answers={answers}
              onChange={setAnswers}
            />
            {error ? <p className="text-sm text-hue-rose">{error}</p> : null}
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                if (
                  await send({
                    action: "dependence",
                    patientUserId: r.patientUserId,
                    answers,
                  })
                )
                  setPanel(null);
              }}
              className="uv-btn-primary h-10 self-start px-5 text-sm"
            >
              {busy ? "…" : "Save test"}
            </button>
          </div>
        ) : null}
            </div>
    );
  };

  return (
    <div className="flex flex-col gap-5">
      <KpiTiles
        items={[
          {
            icon: CigaretteOff,
            tone: "bg-hue-mint-soft text-hue-mint",
            value: v.counts.trying,
            label: `Trying to quit (${v.counts.startedByYou} started by you)`,
          },
          {
            icon: CheckCircle2,
            tone: "bg-hue-teal-soft text-hue-teal",
            value: v.counts.onTrack,
            label: "On track",
          },
          {
            icon: PhoneCall,
            tone: "bg-hue-amber-soft text-hue-amber",
            value: v.counts.needCall,
            label: `Need a call (${v.counts.callsMonth} call${v.counts.callsMonth === 1 ? "" : "s"} this month)`,
          },
          {
            icon: TrendingUp,
            tone: "bg-hue-sky-soft text-hue-sky",
            value: v.counts.quit30 == null ? "None yet" : `${v.counts.quit30}%`,
            label:
              v.counts.quit30 == null
                ? "Quit rate at 30 days"
                : `Quit at 30 days (of ${v.counts.eligible30})`,
          },
        ]}
      />

      {starting ? (
        <StartPlan
          v={v}
          busy={busy}
          error={error}
          onCancel={() => {
            setStarting(false);
            setError(null);
          }}
          onSave={async (body) => {
            if (await send({ action: "start", ...body })) setStarting(false);
          }}
        />
      ) : (
        <button
          type="button"
          onClick={() => {
            setStarting(true);
            setPanel(null);
            setError(null);
          }}
          className="uv-btn-primary inline-flex h-11 w-fit items-center gap-2 rounded-xl px-5 text-sm font-semibold"
        >
          <Plus className="size-4" aria-hidden />
          Start a quit plan for a patient
        </button>
      )}

      <section aria-labelledby="quit-need" className="flex flex-col gap-3">
        <h2 id="quit-need" className="text-lg font-semibold">
          Need a call ({v.needCall.length})
        </h2>
        {v.needCall.length ? (
          <DataList
            listId="doctor-quit-need-call"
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
        <section aria-labelledby="quit-others" className="flex flex-col gap-3">
          <h2 id="quit-others" className="text-lg font-semibold">
            On track or starting soon ({v.others.length})
          </h2>
          <DataList
            listId="doctor-quit-others"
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

function StartPlan({
  v,
  busy,
  error,
  onSave,
  onCancel,
}: {
  v: DoctorQuitCare;
  busy: boolean;
  error: string | null;
  onSave: (body: Record<string, unknown>) => void;
  onCancel: () => void;
}) {
  const [patient, setPatient] = useState("");
  const [products, setProducts] = useState<string[]>([]);
  const [perDay, setPerDay] = useState("");
  const [cost, setCost] = useState("");
  const [quitDate, setQuitDate] = useState(addDays(v.today, 7));
  const [reasons, setReasons] = useState<string[]>(["doctor"]);
  const [withTest, setWithTest] = useState(true);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const toggle = (l: string[], x: string) =>
    l.includes(x) ? l.filter((y) => y !== x) : [...l, x];
  const dates = Array.from({ length: 31 }, (_, i) => addDays(v.today, i));
  const ready =
    patient && products.length && Number(perDay) >= 1 && cost !== "";
  return (
    <section
      aria-labelledby="quit-start"
      className="uv-panel flex flex-col gap-4 p-4 sm:p-5"
    >
      <div className="flex items-center gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-hue-mint-soft text-hue-mint">
          <ClipboardList className="size-5" aria-hidden />
        </span>
        <div>
          <h2 id="quit-start" className="text-lg font-semibold">
            Start a quit plan
          </h2>
          <p className="text-sm text-muted-foreground">
            The patient gets a note and finds the plan in their app
          </p>
        </div>
      </div>
      <label className="flex flex-col gap-1 text-sm">
        <span className="text-muted-foreground">Patient</span>
        <select
          className="uv-input h-11 text-base"
          value={patient}
          onChange={(e) => setPatient(e.target.value)}
        >
          <option value="">
            {v.startable.length
              ? "Pick a patient seen in the last 90 days"
              : "No recent patients without a plan"}
          </option>
          {v.startable.map((p) => (
            <option key={p.patientUserId} value={p.patientUserId}>
              {p.name} · visit {p.visitLabel}
              {p.hasPlan ? " · stopped plan" : ""}
            </option>
          ))}
        </select>
      </label>
      <fieldset className="flex flex-col gap-1.5">
        <legend className="mb-1 text-sm font-medium">What they use</legend>
        <div className="flex flex-wrap gap-2">
          {v.products.map((p) => {
            const on = products.includes(p.key);
            return (
              <button
                key={p.key}
                type="button"
                aria-pressed={on}
                onClick={() => setProducts(toggle(products, p.key))}
                className={cn(
                  "rounded-full border px-3 py-1.5 text-sm transition-colors",
                  on
                    ? "border-hue-peach bg-hue-peach-soft font-semibold text-hue-peach ring-2 ring-hue-peach/20"
                    : "border-border bg-background hover:border-foreground/30",
                )}
              >
                {p.label}
              </button>
            );
          })}
        </div>
      </fieldset>
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-muted-foreground">How many a day</span>
          <input
            className="uv-input h-11 text-base"
            type="number"
            inputMode="numeric"
            min={1}
            max={200}
            value={perDay}
            onChange={(e) => setPerDay(e.target.value)}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-muted-foreground">Rupees a day</span>
          <input
            className="uv-input h-11 text-base"
            type="number"
            inputMode="numeric"
            min={0}
            max={5000}
            value={cost}
            onChange={(e) => setCost(e.target.value)}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-muted-foreground">Quit date</span>
          <select
            className="uv-input h-11 text-base"
            value={quitDate}
            onChange={(e) => setQuitDate(e.target.value)}
          >
            {dates.map((d) => (
              <option key={d} value={d}>
                {dmy(d)}
              </option>
            ))}
          </select>
        </label>
      </div>
      <fieldset className="flex flex-col gap-1.5">
        <legend className="mb-1 text-sm font-medium">Their reasons</legend>
        <div className="flex flex-wrap gap-2">
          {v.reasons.map((r) => {
            const on = reasons.includes(r);
            return (
              <button
                key={r}
                type="button"
                aria-pressed={on}
                onClick={() => setReasons(toggle(reasons, r))}
                className={cn(
                  "rounded-full border px-3 py-1.5 text-sm transition-colors",
                  on
                    ? "border-hue-lavender bg-hue-lavender-soft font-semibold text-hue-lavender ring-2 ring-hue-lavender/20"
                    : "border-border bg-background hover:border-foreground/30",
                )}
              >
                {REASON_LABEL[r] ?? r}
              </button>
            );
          })}
        </div>
      </fieldset>
      <label className="flex items-center gap-3 text-sm font-medium">
        <input
          type="checkbox"
          className="size-5"
          checked={withTest}
          onChange={(e) => setWithTest(e.target.checked)}
        />
        Add the dependence test now
      </label>
      {withTest ? (
        <div className="rounded-xl border border-border bg-muted/30 p-3">
          <DependenceTest
            questions={v.questions}
            answers={answers}
            onChange={setAnswers}
          />
        </div>
      ) : null}
      {error ? (
        <p role="alert" className="text-sm text-hue-rose">
          {error}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={!ready || busy}
          onClick={() =>
            onSave({
              patientUserId: patient,
              products,
              perDay: Number(perDay),
              costPerDay: Number(cost),
              quitDate,
              reasons,
              ...(withTest ? { answers } : {}),
            })
          }
          className="uv-btn-primary h-11 px-5 text-sm"
        >
          {busy ? "…" : "Start the plan"}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="uv-btn-secondary h-11 px-5 text-sm"
        >
          Cancel
        </button>
      </div>
    </section>
  );
}
