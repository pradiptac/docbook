"use client";

import { useCallback, useEffect, useState } from "react";
import { Flame, FlaskConical, HeartPulse, Pill, Plus, X } from "lucide-react";
import type {
  LabTrend,
  ProgramDto,
  ProgramKind,
  VisitAdherence,
} from "@docbook/business-logic";
import { formatDate, formatDateKey } from "@/lib/format-ist";
import { TrendLine } from "@/components/engagement/trend-line";
import {
  PROGRAM_LOOK,
  STATUS_LOOK,
  targetLines,
} from "@/components/engagement/program-meta";
import { askConfirm } from "@/components/ui/ask";

type Data = {
  adherence: VisitAdherence | null;
  programs: ProgramDto[];
  labs: LabTrend[];
};

const KINDS: Array<{
  kind: ProgramKind;
  label: string;
  fields: Array<{ key: string; label: string; def: number }>;
  every: number;
}> = [
  {
    kind: "diabetes",
    label: "Diabetes care",
    fields: [
      { key: "fastingMax", label: "Fasting up to", def: 130 },
      { key: "afterMealMax", label: "After meals up to", def: 180 },
    ],
    every: 1,
  },
  {
    kind: "hypertension",
    label: "Blood pressure care",
    fields: [
      { key: "sysMax", label: "Upper below", def: 130 },
      { key: "diaMax", label: "Lower below", def: 80 },
    ],
    every: 1,
  },
  {
    kind: "weight",
    label: "Weight plan",
    fields: [{ key: "targetKg", label: "Goal kg", def: 70 }],
    every: 7,
  },
  {
    kind: "thyroid",
    label: "Thyroid care",
    fields: [
      { key: "tshMin", label: "TSH from", def: 0.4 },
      { key: "tshMax", label: "TSH to", def: 4 },
    ],
    every: 42,
  },
  {
    kind: "pregnancy",
    label: "Pregnancy care",
    fields: [
      { key: "sysMax", label: "Upper below", def: 140 },
      { key: "diaMax", label: "Lower below", def: 90 },
    ],
    every: 7,
  },
];

const pctTone = (p: number | null) =>
  p == null
    ? "text-muted-foreground"
    : p >= 80
      ? "text-hue-mint"
      : p >= 50
        ? "text-hue-amber"
        : "text-hue-rose";

/** Consult screen: how the patient is doing at home. */
export function HealthTrackingPanel({
  appointmentId,
  enabled,
}: {
  appointmentId: string;
  enabled: boolean;
}) {
  const [data, setData] = useState<Data | null>(null);
  const [open, setOpen] = useState(false);
  const load = useCallback(async () => {
    const res = await fetch(
      `/api/v1/doctors/me/patient-tracking?appointmentId=${encodeURIComponent(appointmentId)}`,
      { cache: "no-store" },
    );
    if (res.ok) setData(await res.json());
  }, [appointmentId]);
  useEffect(() => {
    const id = setTimeout(() => void load(), 0);
    return () => clearTimeout(id);
  }, [load]);

  async function end(id: string) {
    if (!(await askConfirm("End this programme? Readings stay in the record.", { confirmLabel: "End" })))
      return;
    const res = await fetch(`/api/v1/doctors/me/programs/${id}`, {
      method: "DELETE",
    });
    if (res.ok) await load();
  }

  if (!data)
    return (
      <div className="h-24 animate-pulse rounded-2xl bg-muted print:hidden" />
    );
  const a = data.adherence;

  return (
    <section className="uv-panel flex flex-col gap-4 p-4 print:hidden">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-sm font-semibold">
          <HeartPulse className="size-4 text-hue-rose" aria-hidden />
          At home since the last visit
        </h2>
        {!open ? (
          <button
            type="button"
            className="uv-btn-secondary h-9 text-sm"
            disabled={!enabled}
            onClick={() => setOpen(true)}
          >
            <Plus className="size-4" aria-hidden />
            Start a programme
          </button>
        ) : null}
      </div>

      {open ? (
        <StartForm
          appointmentId={appointmentId}
          onDone={() => {
            setOpen(false);
            void load();
          }}
          onCancel={() => setOpen(false)}
        />
      ) : null}

      <div className="flex flex-col gap-2">
        <h3 className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
          <Pill className="size-3.5 text-hue-peach" aria-hidden />
          Medicines (from reminder taps)
        </h3>
        {a ? (
          <>
            <div className="flex flex-wrap gap-2">
              <span className="rounded-xl bg-muted/50 px-3 py-1.5 text-sm">
                7 days{" "}
                <b className={`tabular-nums ${pctTone(a.pct7)}`}>
                  {a.pct7 ?? "—"}%
                </b>
              </span>
              <span className="rounded-xl bg-muted/50 px-3 py-1.5 text-sm">
                30 days{" "}
                <b className={`tabular-nums ${pctTone(a.pct30)}`}>
                  {a.pct30 ?? "—"}%
                </b>
              </span>
              <span className="inline-flex items-center gap-1 rounded-xl bg-hue-peach-soft px-3 py-1.5 text-sm text-hue-peach">
                <Flame className="size-4" aria-hidden />
                {a.streak} day streak
              </span>
            </div>
            <ul className="flex flex-wrap gap-1.5">
              {a.medicines.map((m) => (
                <li
                  key={m.name}
                  className="rounded-full border border-border px-2.5 py-0.5 text-xs"
                >
                  {m.name}{" "}
                  <span className={`tabular-nums ${pctTone(m.pct30)}`}>
                    {m.pct30 ?? "—"}%
                  </span>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className="text-xs text-muted-foreground">
            No reminders from your prescriptions yet. They start when you sign
            one.
          </p>
        )}
      </div>

      {data.programs.length ? (
        <div className="flex flex-col gap-2">
          {data.programs.map((p) => {
            const look = PROGRAM_LOOK[p.kind];
            const Icon = look.icon;
            const st = STATUS_LOOK[p.status];
            return (
              <div
                key={p.id}
                className="flex flex-col gap-2 rounded-xl border border-border p-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="flex items-center gap-2 text-sm font-medium">
                    <span
                      className={`grid size-7 place-items-center rounded-lg ${look.tile}`}
                    >
                      <Icon className="size-3.5" aria-hidden />
                    </span>
                    {p.label}
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${st.chip}`}
                    >
                      {st.label}
                    </span>
                  </span>
                  <span className="flex items-center gap-2 text-xs text-muted-foreground">
                    {p.doctorName} · since {formatDateKey(p.startDate)}
                    <button
                      type="button"
                      onClick={() => void end(p.id)}
                      className="inline-flex items-center gap-0.5 hover:text-destructive"
                      aria-label={`End ${p.label}`}
                    >
                      <X className="size-3.5" aria-hidden />
                      End
                    </button>
                  </span>
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  {p.metrics.map((m) => (
                    <div key={m.metric} className="flex flex-col gap-1">
                      <span className="flex items-baseline justify-between gap-2 text-xs">
                        <span className="font-medium">
                          {m.label}{" "}
                          <span className="font-normal text-muted-foreground">
                            {m.target}
                          </span>
                        </span>
                        <span
                          className={`tabular-nums ${pctTone(m.inTargetPct)}`}
                        >
                          {m.inTargetPct != null
                            ? `${m.inTargetPct}% on target`
                            : `${m.readings} readings`}
                        </span>
                      </span>
                      <span className="text-xs text-muted-foreground">
                        Last{" "}
                        {m.last
                          ? `${m.last.text} on ${formatDate(m.last.at)}`
                          : "—"}
                      </span>
                      <TrendLine
                        points={m.points}
                        lines={targetLines(m.metric, p.targets)}
                        className={look.stroke}
                        label={`${m.label} trend`}
                      />
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      ) : null}

      {data.labs.length ? (
        <div className="flex flex-col gap-2">
          <h3 className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <FlaskConical className="size-3.5 text-hue-lavender" aria-hidden />
            Lab results the patient entered
          </h3>
          <ul className="flex flex-wrap gap-1.5">
            {data.labs.map((l) => (
              <li
                key={l.test}
                className={`rounded-lg px-2.5 py-1 text-xs ${
                  l.latest.flag === "high"
                    ? "bg-hue-rose-soft text-hue-rose"
                    : l.latest.flag === "low"
                      ? "bg-hue-amber-soft text-hue-amber"
                      : "bg-hue-mint-soft text-hue-mint"
                }`}
                title={`Usual range ${l.range}`}
              >
                <b>{l.label}</b> {l.latest.value} {l.unit}
                {l.change != null && l.change !== 0
                  ? ` (${l.change > 0 ? "+" : ""}${l.change})`
                  : ""}{" "}
                · {formatDateKey(l.latest.date)}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}

function StartForm({
  appointmentId,
  onDone,
  onCancel,
}: {
  appointmentId: string;
  onDone: () => void;
  onCancel: () => void;
}) {
  const [kind, setKind] = useState<ProgramKind>("hypertension");
  const spec = KINDS.find((k) => k.kind === kind)!;
  const [targets, setTargets] = useState<Record<string, string>>({});
  const [every, setEvery] = useState<string>("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/v1/doctors/me/programs", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          appointmentId,
          kind,
          targets,
          logEveryDays: every || spec.every,
          note,
        }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok)
        throw new Error(j.message ?? "Could not start the programme.");
      onDone();
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Could not start the programme.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-border p-3">
      <div className="flex flex-wrap items-end gap-2">
        <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
          Programme
          <select
            className="uv-input h-9 w-auto text-sm"
            value={kind}
            onChange={(e) => {
              setKind(e.target.value as ProgramKind);
              setTargets({});
              setEvery("");
            }}
          >
            {KINDS.map((k) => (
              <option key={k.kind} value={k.kind}>
                {k.label}
              </option>
            ))}
          </select>
        </label>
        {spec.fields.map((f) => (
          <label
            key={f.key}
            className="flex flex-col gap-1 text-xs font-medium text-muted-foreground"
          >
            {f.label}
            <input
              inputMode="decimal"
              className="uv-input h-9 w-24 text-sm"
              value={targets[f.key] ?? String(f.def)}
              onChange={(e) =>
                setTargets((t) => ({ ...t, [f.key]: e.target.value }))
              }
            />
          </label>
        ))}
        <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
          Log
          <select
            className="uv-input h-9 w-auto text-sm"
            value={every || String(spec.every)}
            onChange={(e) => setEvery(e.target.value)}
          >
            {[1, 2, 3, 7, 14, 30, 42, 90].map((d) => (
              <option key={d} value={d}>
                {d === 1
                  ? "Every day"
                  : d === 7
                    ? "Every week"
                    : `Every ${d} days`}
              </option>
            ))}
          </select>
        </label>
      </div>
      <input
        className="uv-input h-9 text-sm"
        maxLength={300}
        value={note}
        onChange={(e) => setNote(e.target.value)}
        placeholder="Note for the patient, e.g. check before breakfast"
        aria-label="Note for the patient"
      />
      {error ? (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      ) : null}
      <div className="flex gap-2">
        <button
          type="button"
          className="uv-btn-primary h-9 text-sm"
          disabled={busy}
          onClick={() => void save()}
        >
          {busy ? "Starting…" : "Start and tell the patient"}
        </button>
        <button
          type="button"
          className="uv-btn-ghost h-9 text-sm"
          onClick={onCancel}
        >
          Cancel
        </button>
      </div>
    </div>
  );
}
