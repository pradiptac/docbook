"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, Dumbbell, Flag } from "lucide-react";
import type {
  ExerciseLibraryView,
  ExercisePlanDoctorView,
} from "@docbook/business-logic";
import { HUE_TILE, type Hue } from "@/lib/hues";
import { cn } from "@/lib/utils";
import {
  ExerciseEditor,
  ExercisePlanRow,
  statusOf,
  useExerciseStatus,
} from "./exercise-editor";
import { DataList, type DataListColumn } from "@/components/ui/data-list/data-list";

const COLUMNS: DataListColumn[] = [
  { id: "patient", header: "Patient" },
  { id: "plan", header: "Plan" },
  { id: "status", header: "Status" },
  { id: "starts", header: "Starts" },
  { id: "ends", header: "Ends" },
  { id: "logged", header: "Logged" },
  { id: "alert", header: "Needs a look" },
  { id: "actions", header: "Actions", actions: true },
];

/** Plan L1: all the doctor's home exercise plans, alerts first. */
export function DoctorExercises({
  initial,
  library,
}: {
  initial: ExercisePlanDoctorView[];
  library: ExerciseLibraryView;
}) {
  const [plans, setPlans] = useState(initial);
  const [editing, setEditing] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const replace = useCallback(
    (p: ExercisePlanDoctorView) =>
      setPlans((xs) => xs.map((x) => (x.id === p.id ? p : x))),
    [],
  );
  // A notification links to one plan (#id), which may be on a later page: put it first.
  useEffect(() => {
    const id = window.location.hash.slice(1);
    if (!id) return;
    // The hash is only known in the browser, after the first paint.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPlans((xs) => [...xs.filter((x) => x.id === id), ...xs.filter((x) => x.id !== id)]);
    requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView());
  }, []);
  const changeStatus = useExerciseStatus(replace, setError);
  const running = plans.filter((p) => p.status === "active" && !p.finished);
  const alerts = running.filter((p) => p.alert);
  const ended = plans.filter((p) => !(p.status === "active" && !p.finished));

  const stats: {
    label: string;
    value: number;
    icon: typeof Dumbbell;
    hue: Hue;
  }[] = [
    { label: "Running", value: running.length, icon: Dumbbell, hue: "mint" },
    {
      label: "Need a look",
      value: alerts.length,
      icon: AlertTriangle,
      hue: "rose",
    },
    {
      label: "Ended or to close",
      value: ended.length,
      icon: Flag,
      hue: "lavender",
    },
  ];

  const row = (p: ExercisePlanDoctorView) =>
    editing === p.id ? (
      <ExerciseEditor
        key={p.id}
        library={library}
        plan={p}
        onSaved={(x) => {
          replace(x);
          setEditing(null);
        }}
        onClose={() => setEditing(null)}
      />
    ) : (
      <ExercisePlanRow
        key={p.id}
        p={p}
        showPatient
        onEdit={() => setEditing(p.id)}
        onStatus={(s) => changeStatus(p, s)}
      />
    );

  const planRow = (p: ExercisePlanDoctorView) => ({
    id: p.id,
    cells: {
      patient: { v: p.forName ? `${p.forName} (account of ${p.patientName})` : p.patientName },
      plan: { v: p.title },
      status: { v: statusOf(p)[0] },
      starts: { v: p.startsLabel, sort: p.startsOn },
      ends: { v: p.endsLabel, sort: p.endsOn },
      logged: { v: p.sentAt && p.progress.elapsed > 0 ? `${p.progress.full + p.progress.partly} of ${p.progress.elapsed} days` : null, sort: p.progress.elapsed },
      alert: { v: p.alert?.label },
      actions: {
        v: null,
        node: p.status === "active" ? (
          <button type="button" className="uv-btn-ghost h-8 px-2.5 text-xs" onClick={() => setEditing(p.id)}>
            Edit
          </button>
        ) : undefined,
      },
    },
    card: row(p),
    detail: editing === p.id ? row(p) : undefined,
  });

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-3 sm:grid-cols-3">
        {stats.map((s) => (
          <div key={s.label} className="uv-panel flex items-center gap-3 p-4">
            <span
              className={cn(
                "grid size-10 shrink-0 place-items-center rounded-xl",
                HUE_TILE[s.hue],
              )}
            >
              <s.icon className="size-5" aria-hidden />
            </span>
            <div>
              <p className="text-2xl font-semibold tabular-nums">{s.value}</p>
              <p className="text-xs text-muted-foreground">{s.label}</p>
            </div>
          </div>
        ))}
      </div>
      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
      <section className="uv-panel flex flex-col gap-3 p-4">
        <h2 className="text-sm font-semibold">Running now</h2>
        {running.length ? (
          <DataList listId="doctor-exercises-running" label="Running now" columns={COLUMNS} rows={running.map(planRow)} />
        ) : (
          <p className="text-sm text-muted-foreground">
            No plans running. Set home exercises from a patient&apos;s visit, on
            the consult screen.
          </p>
        )}
      </section>
      {ended.length ? (
        <section className="uv-panel flex flex-col gap-3 p-4">
          <h2 className="text-sm font-semibold">Ended or due to close</h2>
          <DataList listId="doctor-exercises-ended" label="Ended or due to close" columns={COLUMNS} rows={ended.map(planRow)} />
        </section>
      ) : null}
    </div>
  );
}
