"use client";

import { useCallback, useState } from "react";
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
  useExerciseStatus,
} from "./exercise-editor";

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
          running.map(row)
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
          {ended.map(row)}
        </section>
      ) : null}
    </div>
  );
}
