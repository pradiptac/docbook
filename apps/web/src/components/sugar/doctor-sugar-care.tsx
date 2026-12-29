"use client";

import { useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  ChevronRight,
  Droplet,
  Footprints,
  HeartPulse,
  Phone,
  PhoneCall,
  Plus,
  Sparkles,
  Target,
  TestTube,
  TrendingDown,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { DoctorSugarCare as Data } from "@docbook/business-logic";
import { KpiTiles } from "@/components/older-care/kpi-tiles";
import {
  SG_LEVEL_DOT,
  SG_LEVEL_LABEL,
  SG_LEVEL_TONE,
  SUGAR_OUTCOME_STYLE,
  SUGAR_STATE_STYLE,
} from "@/components/sugar/sugar-styles";
import { cn } from "@/lib/utils";
import { DataList, type DataListColumn } from "@/components/ui/data-list/data-list";

const COLUMNS: DataListColumn[] = [
  { id: "patient", header: "Patient" },
  { id: "state", header: "Status" },
  { id: "conditions", header: "Conditions" },
  { id: "sugar", header: "Sugar in range (%)", align: "right" },
  { id: "bp", header: "BP in range (%)", align: "right" },
  { id: "lows", header: "Lows (14 days)", align: "right" },
  { id: "a1c", header: "HbA1c (%)", align: "right" },
  { id: "a1cOn", header: "HbA1c date" },
  { id: "foot", header: "Foot concern", hiddenByDefault: true },
  { id: "call", header: "Last call" },
  { id: "outcome", header: "Call result" },
  { id: "note", header: "Call note", hiddenByDefault: true },
];

type Row = Data["needCall"][number];
type Outcome = Data["outcomes"][number]["key"];
type TargetKey = keyof Data["defaults"];

const TARGET_FIELDS: { key: TargetKey; label: string }[] = [
  { key: "fastingLow", label: "Fasting from" },
  { key: "fastingHigh", label: "Fasting up to" },
  { key: "afterMealHigh", label: "After meals up to" },
  { key: "sysHigh", label: "BP top below" },
  { key: "diaHigh", label: "BP bottom below" },
];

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
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap",
        tone,
      )}
    >
      {Icon ? <Icon className="size-3.5" aria-hidden /> : null}
      {children}
    </span>
  );
}

const shareTone = (p: number | null) =>
  p == null
    ? "bg-muted text-muted-foreground"
    : p >= 70
      ? "bg-hue-mint-soft text-hue-mint"
      : p >= 50
        ? "bg-hue-amber-soft text-hue-amber"
        : "bg-hue-rose-soft text-hue-rose";

function TargetInputs({
  values,
  onChange,
  limits,
  show,
}: {
  values: Record<TargetKey, string>;
  onChange: (k: TargetKey, v: string) => void;
  limits: Data["targetLimits"];
  show: { sugar: boolean; bp: boolean };
}) {
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
      {TARGET_FIELDS.filter((f) =>
        f.key.startsWith("fasting") || f.key === "afterMealHigh"
          ? show.sugar
          : show.bp,
      ).map((f) => {
        const [lo, hi] = limits[f.key];
        return (
          <label key={f.key} className="flex flex-col gap-1 text-xs">
            <span className="text-muted-foreground">
              {f.label} ({lo}–{hi})
            </span>
            <input
              type="number"
              inputMode="numeric"
              min={lo}
              max={hi}
              value={values[f.key]}
              onChange={(e) => onChange(f.key, e.target.value)}
              aria-label={`${f.label} (${lo}–${hi})`}
              className="uv-input h-10 text-sm tabular-nums"
            />
          </label>
        );
      })}
    </div>
  );
}

const asText = (t: Record<TargetKey, number>) =>
  Object.fromEntries(
    Object.entries(t).map(([k, v]) => [k, String(v)]),
  ) as Record<TargetKey, string>;

/** Plan Q2: the doctor's Sugar and BP list. */
export function DoctorSugarCare({ initial }: { initial: Data }) {
  const [v, setV] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [panel, setPanel] = useState<{
    id: string;
    kind: "call" | "targets";
  } | null>(null);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [note, setNote] = useState("");
  const [targets, setTargets] = useState(asText(initial.defaults));
  const [starting, setStarting] = useState(false);
  const [pick, setPick] = useState("");
  const [conds, setConds] = useState<string[]>(["diabetes"]);
  const [lowRisk, setLowRisk] = useState(false);
  const [ownTargets, setOwnTargets] = useState(false);
  const [done, setDone] = useState<string | null>(null);

  async function send(body: Record<string, unknown>) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/v1/doctors/me/sugar", {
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

  const numTargets = () =>
    Object.fromEntries(
      Object.entries(targets).map(([k, x]) => [k, x === "" ? null : Number(x)]),
    );

  const cells = (r: Row) => ({
 patient: { v: r.name },
state: { v: r.stateLabel },
conditions: { v: r.conditionLabels.join(", ") },
sugar: { v: r.sugar14.pct },
bp: { v: r.bp14.pct },
lows: { v: r.lows14 },
a1c: { v: r.hba1c?.value },
a1cOn: { v: r.hba1c?.dayLabel, sort: r.hba1c?.dayLabel.split("/").reverse().join("-") },
foot: { v: r.footConcern },
 call: { v: r.lastCall?.dayLabel, sort: r.lastCall?.dayLabel.split("/").reverse().join("-") },
 outcome: { v: r.lastCall?.outcomeLabel },
 note: { v: r.lastCall?.note },
  });
  const row = (r: Row) => {
    const S = SUGAR_STATE_STYLE[r.state];
    const openCall = panel?.id === r.patientUserId && panel.kind === "call";
    const openTargets =
      panel?.id === r.patientUserId && panel.kind === "targets";
    const hasSugar = r.conditions.includes("diabetes");
    const hasBp = r.conditions.includes("bp");
    return (
            <div
        key={r.patientUserId}
        className="uv-panel flex flex-col gap-3 p-4"
        data-testid="sc-row"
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
            <span className="ml-2 text-xs text-muted-foreground">
              {r.conditionLabels.join(" and ")}
              {r.lowRisk ? " · on medicines that can cause lows" : ""}
            </span>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              <Pill tone={S.tone} icon={S.icon}>
                {r.stateLabel}
              </Pill>
              {hasSugar ? (
                <Pill tone={shareTone(r.sugar14.pct)} icon={Droplet}>
                  {r.sugar14.pct == null
                    ? `Sugar: ${r.sugar14.count} reading${r.sugar14.count === 1 ? "" : "s"} in 14 days`
                    : `Sugar ${r.sugar14.pct}% in range · ${r.sugar14.count} readings`}
                </Pill>
              ) : null}
              {hasBp ? (
                <Pill tone={shareTone(r.bp14.pct)} icon={HeartPulse}>
                  {r.bp14.pct == null
                    ? `BP: ${r.bp14.count} reading${r.bp14.count === 1 ? "" : "s"} in 14 days`
                    : `BP ${r.bp14.pct}% in range · ${r.bp14.count} readings`}
                </Pill>
              ) : null}
              {r.lows14 ? (
                <Pill tone="bg-hue-sky-soft text-hue-sky" icon={TrendingDown}>
                  {r.lows14} low{r.lows14 === 1 ? "" : "s"} in 14 days
                </Pill>
              ) : null}
              {r.hba1c ? (
                <Pill
                  tone={
                    r.a1cDue
                      ? "bg-hue-amber-soft text-hue-amber"
                      : "bg-hue-teal-soft text-hue-teal"
                  }
                  icon={TestTube}
                >
                  HbA1c {r.hba1c.value}% ({r.hba1c.dayLabel})
                  {r.a1cDue ? " · due" : ""}
                </Pill>
              ) : hasSugar ? (
                <Pill tone="bg-hue-amber-soft text-hue-amber" icon={TestTube}>
                  No HbA1c recorded
                </Pill>
              ) : null}
              {r.footConcern ? (
                <Pill tone="bg-hue-peach-soft text-hue-peach" icon={Footprints}>
                  Foot concern {r.footConcern}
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
            <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
              {r.lastSugar ? (
                <span className="inline-flex items-center gap-1.5">
                  <Droplet className="size-3.5 text-hue-rose" aria-hidden />
                  <span className="font-semibold tabular-nums">
                    {r.lastSugar.value}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    mg/dL · {r.lastSugar.dayLabel} {r.lastSugar.time}
                  </span>
                  <Pill tone={SG_LEVEL_TONE[r.lastSugar.level]}>
                    {r.lastSugar.levelLabel}
                  </Pill>
                </span>
              ) : null}
              {r.lastBp ? (
                <span className="inline-flex items-center gap-1.5">
                  <HeartPulse className="size-3.5 text-hue-sky" aria-hidden />
                  <span className="font-semibold tabular-nums">
                    {r.lastBp.value}/{r.lastBp.value2}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {r.lastBp.dayLabel} {r.lastBp.time}
                  </span>
                  <Pill tone={SG_LEVEL_TONE[r.lastBp.level]}>
                    {r.lastBp.levelLabel}
                  </Pill>
                </span>
              ) : null}
            </p>
            <div
              className="mt-2 flex flex-wrap items-center gap-2"
              aria-label="Last 14 days"
            >
              <span className="shrink-0 text-xs whitespace-nowrap text-muted-foreground">
                14 days
              </span>
              <span className="flex gap-1">
                {r.last14.map((d) => (
                  <span
                    key={d.day}
                    title={`${d.label}: ${d.level ? SG_LEVEL_LABEL[d.level] : "no reading"}`}
                    className={cn(
                      "size-3 rounded-full",
                      d.level
                        ? SG_LEVEL_DOT[d.level]
                        : "border border-border bg-background",
                    )}
                  />
                ))}
              </span>
              <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                <Target className="size-3" aria-hidden />
                {hasSugar
                  ? `Fasting ${r.targets.fastingLow}–${r.targets.fastingHigh}, after meals ≤${r.targets.afterMealHigh}`
                  : ""}
                {hasSugar && hasBp ? " · " : ""}
                {hasBp ? `BP <${r.targets.sysHigh}/${r.targets.diaHigh}` : ""}
                {r.targetsByYou
                  ? " (set by you)"
                  : r.targetsByDoctor
                    ? " (set by a doctor)"
                    : ""}
              </span>
            </div>
            {r.lastCall ? (
              <p className="mt-2 flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground">
                {(() => {
                  const O =
                    SUGAR_OUTCOME_STYLE[r.lastCall.outcome] ??
                    SUGAR_OUTCOME_STYLE.well;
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
                setPanel(
                  openTargets ? null : { id: r.patientUserId, kind: "targets" },
                );
                setTargets(asText(r.targets));
                setError(null);
              }}
              aria-expanded={openTargets}
              className="uv-btn-secondary inline-flex h-9 items-center gap-1.5 px-3 text-sm"
            >
              <Target className="size-4" aria-hidden />
              Set targets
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
              className="uv-btn-primary inline-flex h-9 items-center gap-1.5 px-3 text-sm"
            >
              <PhoneCall className="size-4" aria-hidden />
              Note a call
            </button>
          </div>
        </div>
        {openTargets ? (
          <div className="flex flex-col gap-3 rounded-xl border border-border bg-muted/30 p-3">
            <p className="text-sm font-medium">Targets for {r.name}</p>
            <TargetInputs
              values={targets}
              onChange={(k, x) => setTargets((t) => ({ ...t, [k]: x }))}
              limits={v.targetLimits}
              show={{ sugar: hasSugar, bp: hasBp }}
            />
            <p className="text-xs text-muted-foreground">
              The patient is told, and their readings show against these
              targets. They can&apos;t change targets a doctor set.
            </p>
            {error ? <p className="text-sm text-hue-rose">{error}</p> : null}
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                if (
                  await send({
                    action: "targets",
                    patientUserId: r.patientUserId,
                    targets: numTargets(),
                  })
                )
                  setPanel(null);
              }}
              className="uv-btn-primary h-10 self-start px-5 text-sm"
            >
              {busy ? "…" : "Save targets"}
            </button>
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
                const O = SUGAR_OUTCOME_STYLE[o.key];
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
            icon: Droplet,
            tone: "bg-hue-rose-soft text-hue-rose",
            value: c.active,
            label: `Using Steady sugar (${c.diabetes} diabetes, ${c.bp} BP)`,
          },
          {
            icon: CheckCircle2,
            tone: "bg-hue-mint-soft text-hue-mint",
            value:
              c.controlledRate == null ? "None yet" : `${c.controlledRate}%`,
            label: `Mostly in range over 14 days (of ${c.judged})`,
          },
          {
            icon: PhoneCall,
            tone: "bg-hue-lavender-soft text-hue-lavender",
            value: c.needCall,
            label: `May need a call (${c.lows} with lows)`,
          },
          {
            icon: TestTube,
            tone: "bg-hue-amber-soft text-hue-amber",
            value: c.a1cDue,
            label: "HbA1c due",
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
        <span className="text-xs">
          Mostly in range means 70% or more of readings in the last 14 days,
          with at least 3 readings
        </span>
      </p>

      {starting ? (
        <section
          className="uv-panel flex flex-col gap-3 p-4"
          data-testid="sc-start"
        >
          <h2 className="flex items-center gap-2 text-base font-semibold">
            <Droplet className="size-4 text-hue-rose" aria-hidden />
            Start Steady sugar for a patient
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
                : "No recent patients without Steady sugar"}
            </option>
            {v.startable.map((p) => (
              <option key={p.patientUserId} value={p.patientUserId}>
                {p.name} · visit {p.visitLabel}
              </option>
            ))}
          </select>
          <div
            className="flex flex-wrap gap-2"
            role="group"
            aria-label="Conditions"
          >
            {v.conditions.map((o) => {
              const on = conds.includes(o.key);
              return (
                <button
                  key={o.key}
                  type="button"
                  aria-pressed={on}
                  onClick={() =>
                    setConds((x) =>
                      on ? x.filter((k) => k !== o.key) : [...x, o.key],
                    )
                  }
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm transition-colors",
                    on
                      ? o.key === "bp"
                        ? "border-transparent bg-hue-sky-soft font-semibold text-hue-sky"
                        : "border-transparent bg-hue-rose-soft font-semibold text-hue-rose"
                      : "border-border bg-background hover:border-foreground/30",
                  )}
                >
                  {o.key === "bp" ? (
                    <HeartPulse className="size-4" aria-hidden />
                  ) : (
                    <Droplet className="size-4" aria-hidden />
                  )}
                  {o.label}
                </button>
              );
            })}
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={lowRisk}
              onChange={(e) => setLowRisk(e.target.checked)}
              className="size-4"
            />
            On insulin or tablets that can cause low sugar
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={ownTargets}
              onChange={(e) => {
                setOwnTargets(e.target.checked);
                setTargets(asText(v.defaults));
              }}
              className="size-4"
            />
            Set this patient&apos;s targets now
          </label>
          {ownTargets ? (
            <TargetInputs
              values={targets}
              onChange={(k, x) => setTargets((t) => ({ ...t, [k]: x }))}
              limits={v.targetLimits}
              show={{
                sugar: conds.includes("diabetes"),
                bp: conds.includes("bp"),
              }}
            />
          ) : null}
          <p className="text-xs text-muted-foreground">
            The patient gets a note with a link. Readings they log show here and
            in their health record.
          </p>
          {error ? <p className="text-sm text-hue-rose">{error}</p> : null}
          <div className="flex gap-3">
            <button
              type="button"
              disabled={busy || !pick || !conds.length}
              onClick={async () => {
                const name =
                  v.startable.find((p) => p.patientUserId === pick)?.name ??
                  "The patient";
                if (
                  await send({
                    action: "start",
                    patientUserId: pick,
                    conditions: conds,
                    lowRisk,
                    targets: ownTargets ? numTargets() : undefined,
                  })
                ) {
                  setStarting(false);
                  setPick("");
                  setOwnTargets(false);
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
            Start Steady sugar for a patient
          </button>
          {done ? (
            <p className="flex items-center gap-2 text-sm font-medium text-hue-mint">
              <CheckCircle2 className="size-4" aria-hidden />
              {done} has been told
            </p>
          ) : null}
        </div>
      )}

      <section aria-labelledby="sc-need" className="flex flex-col gap-3">
        <h2 id="sc-need" className="text-lg font-semibold">
          May need a call ({v.needCall.length})
        </h2>
        {v.needCall.length ? (
          <DataList
            listId="doctor-sugar-need-call"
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
        <section aria-labelledby="sc-others" className="flex flex-col gap-3">
          <h2 id="sc-others" className="text-lg font-semibold">
            Other patients using Steady sugar ({v.others.length})
          </h2>
          <DataList
            listId="doctor-sugar-others"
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
