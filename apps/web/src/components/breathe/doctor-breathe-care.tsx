"use client";

import { useState } from "react";
import Link from "next/link";
import {
  CalendarClock,
  CheckCircle2,
  ChevronRight,
  ClipboardCheck,
  ClipboardList,
  Gauge,
  Moon,
  Phone,
  PhoneCall,
  Pill as PillIcon,
  Plus,
  Sparkles,
  Stethoscope,
  Wind,
  type LucideIcon,
} from "lucide-react";
import type { DoctorBreatheCare as Data } from "@docbook/business-logic";
import { KpiTiles } from "@/components/older-care/kpi-tiles";
import { BREATHE_OUTCOME_STYLE, BREATHE_STATE_STYLE } from "./breathe-styles";
import { cn } from "@/lib/utils";
import { DataList, type DataListColumn } from "@/components/ui/data-list/data-list";

const COLUMNS: DataListColumn[] = [
  { id: "patient", header: "Patient" },
  { id: "state", header: "Status" },
  { id: "condition", header: "Condition" },
  { id: "control", header: "Control" },
  { id: "green", header: "Green days", align: "right" },
  { id: "amber", header: "Amber days", align: "right" },
  { id: "red", header: "Red days", align: "right" },
  { id: "reliever", header: "Reliever", hiddenByDefault: true },
  { id: "preventer", header: "Preventer", hiddenByDefault: true },
  { id: "reviewed", header: "Reviewed" },
  { id: "call", header: "Last call" },
  { id: "outcome", header: "Call result" },
  { id: "note", header: "Call note", hiddenByDefault: true },
];

type Row = Data["needCall"][number];
type Outcome = Data["outcomes"][number]["key"];

const ZONE_DOT: Record<string, string> = {
  green: "bg-hue-mint",
  amber: "bg-hue-amber",
  red: "bg-hue-rose",
};

const CONTROL_TONE: Record<string, string> = {
  well: "bg-hue-mint-soft text-hue-mint",
  partly: "bg-hue-amber-soft text-hue-amber",
  poor: "bg-hue-rose-soft text-hue-rose",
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

function Chips({
  items,
  value,
  onToggle,
  tone,
  label,
}: {
  items: { key: string; label: string }[];
  value: string[];
  onToggle: (k: string) => void;
  tone: string;
  label: string;
}) {
  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="mb-1 text-sm font-medium">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {items.map((o) => {
          const on = value.includes(o.key);
          return (
            <button
              key={o.key}
              type="button"
              aria-pressed={on}
              onClick={() => onToggle(o.key)}
              className={cn(
                "rounded-full border px-3 py-1.5 text-sm transition-colors",
                on
                  ? cn("border-transparent font-semibold ring-2", tone)
                  : "border-border bg-background hover:border-foreground/30",
              )}
            >
              {o.label}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

/** The doctor's part of the plan: preventer, best peak flow and their notes. */
function PlanFields({
  v,
  f,
  set,
}: {
  v: Data;
  f: Record<string, string>;
  set: (k: string, val: string) => void;
}) {
  const input = (k: string, label: string, props: object = {}) => (
    <label className="flex flex-col gap-1 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <input
        className="uv-input h-11 text-base"
        value={f[k] ?? ""}
        onChange={(e) => set(k, e.target.value)}
        {...props}
      />
    </label>
  );
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2">
        {input("preventer", "Preventer", {
          list: "db-preventers",
          maxLength: 80,
        })}
        {input("preventerDose", "Preventer dose", {
          placeholder: "2 puffs morning and night",
          maxLength: 80,
        })}
        {input("bestPeakFlow", "Best peak flow (L/min)", {
          type: "number",
          inputMode: "numeric",
          min: 50,
          max: 900,
        })}
        {input("doctorPhone", "Phone for amber days", {
          inputMode: "tel",
          maxLength: 20,
        })}
      </div>
      <datalist id="db-preventers">
        {v.preventers.map((p) => (
          <option key={p} value={p} />
        ))}
      </datalist>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-sm">
          <span className="flex items-center gap-1.5 text-muted-foreground">
            <span className="size-2 rounded-full bg-hue-amber" />
            Your note for amber days
          </span>
          <textarea
            className="uv-input min-h-20 py-2 text-base"
            maxLength={300}
            value={f.amberNote ?? ""}
            onChange={(e) => set("amberNote", e.target.value)}
            placeholder="Take 2 to 4 puffs of the reliever, and double the preventer for 7 days"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="flex items-center gap-1.5 text-muted-foreground">
            <span className="size-2 rounded-full bg-hue-rose" />
            Your note for red days
          </span>
          <textarea
            className="uv-input min-h-20 py-2 text-base"
            maxLength={300}
            value={f.redNote ?? ""}
            onChange={(e) => set("redNote", e.target.value)}
            placeholder="Take 6 puffs through the spacer and go to the nearest hospital"
          />
        </label>
      </div>
    </>
  );
}

const fieldsOf = (r: Row): Record<string, string> => ({
  preventer: r.preventer ?? "",
  preventerDose: r.preventerDose ?? "",
  bestPeakFlow: r.bestPeakFlow != null ? String(r.bestPeakFlow) : "",
  doctorPhone: r.doctorPhone ?? "",
  amberNote: r.amberNote ?? "",
  redNote: r.redNote ?? "",
});

/** Plan O2: patients with a breathing plan, making a plan at a visit, reviewing it and call notes. */
export function DoctorBreatheCare({ initial }: { initial: Data }) {
  const [v, setV] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [panel, setPanel] = useState<{
    id: string;
    kind: "call" | "review";
  } | null>(null);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [note, setNote] = useState("");
  const [fields, setFields] = useState<Record<string, string>>({});
  const [starting, setStarting] = useState(false);

  async function send(body: Record<string, unknown>) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/v1/doctors/me/breathing", {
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

  function openPanel(r: Row, kind: "call" | "review") {
    const same = panel?.id === r.patientUserId && panel.kind === kind;
    setPanel(same ? null : { id: r.patientUserId, kind });
    setOutcome(null);
    setNote("");
    setFields(fieldsOf(r));
    setError(null);
  }

  const cells = (r: Row) => ({
 patient: { v: r.name },
state: { v: r.stateLabel },
condition: { v: r.conditionLabel },
control: { v: r.control?.label },
green: { v: r.week.green },
amber: { v: r.week.amber },
red: { v: r.week.red },
reliever: { v: r.reliever },
preventer: { v: r.preventer },
reviewed: { v: r.reviewedLabel },
 call: { v: r.lastCall?.dayLabel, sort: r.lastCall?.dayLabel.split("/").reverse().join("-") },
 outcome: { v: r.lastCall?.outcomeLabel },
 note: { v: r.lastCall?.note },
  });
  const row = (r: Row) => {
    const S = BREATHE_STATE_STYLE[r.state];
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
              {r.conditionLabel} · {r.reliever}
              {r.preventer ? ` · ${r.preventer}` : " · no preventer"}
              {r.bestPeakFlow ? ` · best peak flow ${r.bestPeakFlow}` : ""}
            </p>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              <Pill tone={S.tone} icon={S.icon}>
                {r.stateLabel}
                {r.state === "red" && r.lastRedLabel
                  ? ` (${r.lastRedLabel})`
                  : ""}
              </Pill>
              <Pill tone="bg-hue-sky-soft text-hue-sky" icon={Wind}>
                Reliever on {r.week.relieverDays} of 7 days
              </Pill>
              {r.week.nights ? (
                <Pill tone="bg-hue-lavender-soft text-hue-lavender" icon={Moon}>
                  Woke {r.week.nights} night{r.week.nights === 1 ? "" : "s"}
                </Pill>
              ) : null}
              {r.control ? (
                <Pill tone={CONTROL_TONE[r.control.level]!} icon={Gauge}>
                  {r.control.label} ({r.control.dayLabel})
                </Pill>
              ) : (
                <Pill tone="bg-muted text-muted-foreground" icon={Gauge}>
                  No monthly check yet
                </Pill>
              )}
              {r.techniqueMissed ? (
                <Pill tone="bg-hue-peach-soft text-hue-peach" icon={PillIcon}>
                  {r.techniqueMissed} inhaler step
                  {r.techniqueMissed === 1 ? "" : "s"} to work on
                </Pill>
              ) : null}
              {r.reviewDue ? (
                <Pill
                  tone="bg-hue-amber-soft text-hue-amber"
                  icon={CalendarClock}
                >
                  Plan review due
                </Pill>
              ) : r.reviewedLabel ? (
                <Pill tone="bg-hue-teal-soft text-hue-teal" icon={Stethoscope}>
                  Reviewed {r.reviewedLabel}
                </Pill>
              ) : null}
              {r.startedByYou ? (
                <Pill
                  tone="bg-hue-lavender-soft text-hue-lavender"
                  icon={Sparkles}
                >
                  Made by you
                </Pill>
              ) : null}
            </div>
            <div
              className="mt-2 flex items-center gap-2"
              aria-label={`Last 14 days: ${r.week.green} green, ${r.week.amber} amber, ${r.week.red} red in the last 7`}
            >
              <span className="shrink-0 text-xs whitespace-nowrap text-muted-foreground">
                14 days
              </span>
              <span className="flex gap-1">
                {r.last14.map((d) => (
                  <span
                    key={d.day}
                    title={d.label}
                    className={cn(
                      "size-3 rounded-full",
                      d.zone
                        ? ZONE_DOT[d.zone]
                        : "border border-border bg-background",
                    )}
                  />
                ))}
              </span>
              {r.topTriggers.length ? (
                <span className="truncate text-xs text-muted-foreground">
                  · {r.topTriggers.map((t) => t.label).join(", ")}
                </span>
              ) : null}
            </div>
            {r.lastCall ? (
              <p className="mt-2 flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground">
                {(() => {
                  const O =
                    BREATHE_OUTCOME_STYLE[r.lastCall.outcome] ??
                    BREATHE_OUTCOME_STYLE.well;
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
              onClick={() => openPanel(r, "review")}
              aria-expanded={open === "review"}
              className="uv-btn-secondary inline-flex h-9 items-center gap-1.5 px-3 text-sm"
            >
              <ClipboardCheck className="size-4" aria-hidden />
              Review plan
            </button>
            <button
              type="button"
              onClick={() => openPanel(r, "call")}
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
                const O = BREATHE_OUTCOME_STYLE[o.key];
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
        {open === "review" ? (
          <div className="flex flex-col gap-3 rounded-xl border border-border bg-muted/30 p-3">
            <PlanFields
              v={v}
              f={fields}
              set={(k, val) => setFields((f) => ({ ...f, [k]: val }))}
            />
            {error ? <p className="text-sm text-hue-rose">{error}</p> : null}
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                if (
                  await send({
                    action: "review",
                    patientUserId: r.patientUserId,
                    ...fields,
                  })
                )
                  setPanel(null);
              }}
              className="uv-btn-primary h-10 self-start px-5 text-sm"
            >
              {busy ? "…" : "Save review"}
            </button>
            <p className="text-xs text-muted-foreground">
              The patient gets a note that you reviewed their plan
            </p>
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
            icon: Wind,
            tone: "bg-hue-sky-soft text-hue-sky",
            value: c.active,
            label: `With a breathing plan (${c.startedByYou} made by you)`,
          },
          {
            icon: CheckCircle2,
            tone: "bg-hue-mint-soft text-hue-mint",
            value: c.steady,
            label: "Steady",
          },
          {
            icon: PhoneCall,
            tone: "bg-hue-rose-soft text-hue-rose",
            value: c.needCall,
            label: `Need a call (${c.redWeek} red day${c.redWeek === 1 ? "" : "s"} this week)`,
          },
          {
            icon: Gauge,
            tone: "bg-hue-teal-soft text-hue-teal",
            value:
              c.wellControlled == null ? "None yet" : `${c.wellControlled}%`,
            label:
              c.wellControlled == null
                ? "Well controlled"
                : `Well controlled (of ${c.checked} checked)`,
          },
        ]}
      />
      {c.reviewDue || c.callsMonth ? (
        <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          {c.reviewDue ? (
            <Pill tone="bg-hue-amber-soft text-hue-amber" icon={CalendarClock}>
              {c.reviewDue} plan{c.reviewDue === 1 ? "" : "s"} due for review
            </Pill>
          ) : null}
          <Pill tone="bg-hue-lavender-soft text-hue-lavender" icon={PhoneCall}>
            {c.callsMonth} call{c.callsMonth === 1 ? "" : "s"} this month
          </Pill>
        </p>
      ) : null}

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
          Make a breathing plan for a patient
        </button>
      )}

      <section aria-labelledby="br-need" className="flex flex-col gap-3">
        <h2 id="br-need" className="text-lg font-semibold">
          Need a call ({v.needCall.length})
        </h2>
        {v.needCall.length ? (
          <DataList
            listId="doctor-breathing-need-call"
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
        <section aria-labelledby="br-others" className="flex flex-col gap-3">
          <h2 id="br-others" className="text-lg font-semibold">
            Other patients with a plan ({v.others.length})
          </h2>
          <DataList
            listId="doctor-breathing-others"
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
  v: Data;
  busy: boolean;
  error: string | null;
  onSave: (body: Record<string, unknown>) => void;
  onCancel: () => void;
}) {
  const [patient, setPatient] = useState("");
  const [condition, setCondition] = useState("asthma");
  const [reliever, setReliever] = useState(v.relievers[0] ?? "");
  const [inhalers, setInhalers] = useState<string[]>(["mdi"]);
  const [triggers, setTriggers] = useState<string[]>([]);
  const [f, setF] = useState<Record<string, string>>({});
  const toggle = (l: string[], x: string) =>
    l.includes(x) ? l.filter((y) => y !== x) : [...l, x];
  const ready = patient && reliever.trim() && inhalers.length;
  return (
    <section
      aria-labelledby="br-start"
      className="uv-panel flex flex-col gap-4 p-4 sm:p-5"
    >
      <div className="flex items-center gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-hue-sky-soft text-hue-sky">
          <ClipboardList className="size-5" aria-hidden />
        </span>
        <div>
          <h2 id="br-start" className="text-lg font-semibold">
            Make a breathing plan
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
            </option>
          ))}
        </select>
      </label>
      <fieldset className="flex flex-col gap-1.5">
        <legend className="mb-1 text-sm font-medium">Condition</legend>
        <div className="flex flex-wrap gap-2">
          {v.conditions.map((o) => {
            const on = condition === o.key;
            return (
              <button
                key={o.key}
                type="button"
                aria-pressed={on}
                onClick={() => setCondition(o.key)}
                className={cn(
                  "rounded-full border px-3 py-1.5 text-sm transition-colors",
                  on
                    ? "border-hue-sky bg-hue-sky-soft font-semibold text-hue-sky ring-2 ring-hue-sky/20"
                    : "border-border bg-background hover:border-foreground/30",
                )}
              >
                {o.label}
              </button>
            );
          })}
        </div>
      </fieldset>
      <label className="flex flex-col gap-1 text-sm">
        <span className="text-muted-foreground">Reliever</span>
        <input
          className="uv-input h-11 text-base"
          list="db-relievers"
          maxLength={80}
          value={reliever}
          onChange={(e) => setReliever(e.target.value)}
        />
        <datalist id="db-relievers">
          {v.relievers.map((p) => (
            <option key={p} value={p} />
          ))}
        </datalist>
      </label>
      <Chips
        label="Inhaler"
        items={v.inhalers}
        value={inhalers}
        onToggle={(k) => setInhalers(toggle(inhalers, k))}
        tone="bg-hue-lavender-soft text-hue-lavender ring-hue-lavender/20"
      />
      <PlanFields v={v} f={f} set={(k, val) => setF({ ...f, [k]: val })} />
      <Chips
        label="Known triggers"
        items={v.triggers}
        value={triggers}
        onToggle={(k) => setTriggers(toggle(triggers, k))}
        tone="bg-hue-peach-soft text-hue-peach ring-hue-peach/20"
      />
      {error ? <p className="text-sm text-hue-rose">{error}</p> : null}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={busy || !ready}
          onClick={() =>
            onSave({
              patientUserId: patient,
              condition,
              reliever,
              inhalers,
              triggers,
              ...f,
            })
          }
          className="uv-btn-primary h-11 px-5 text-sm font-semibold disabled:opacity-50"
        >
          {busy ? "…" : "Make the plan"}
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
