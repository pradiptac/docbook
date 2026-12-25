"use client";

import { useCallback, useEffect, useState } from "react";
import { Dumbbell, Plus } from "lucide-react";
import type {
  ExerciseLibraryView,
  ExercisePlanDoctorView,
} from "@docbook/business-logic";
import { HUE_TILE } from "@/lib/hues";
import { cn } from "@/lib/utils";
import {
  ExerciseEditor,
  ExercisePlanRow,
  useExerciseStatus,
} from "./exercise-editor";

type State = ExerciseLibraryView & {
  plans: ExercisePlanDoctorView[];
  visit: { id: string; patientName: string; canPlan: boolean } | null;
};

/** Plan L1: set home exercises for this patient from the consult screen. */
export function ExercisePanel({
  appointmentId,
  enabled,
}: {
  appointmentId: string;
  enabled: boolean;
}) {
  const [state, setState] = useState<State | null>(null);
  const [editing, setEditing] = useState<"new" | string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled) return;
    fetch(
      `/api/v1/doctors/me/exercises?appointmentId=${encodeURIComponent(appointmentId)}`,
    )
      .then((r) => (r.ok ? r.json() : null))
      .then((j: State | null) => j && setState(j))
      .catch(() => undefined);
  }, [appointmentId, enabled]);

  const replace = useCallback((p: ExercisePlanDoctorView) => {
    setState((s) =>
      s
        ? {
            ...s,
            plans: s.plans.some((x) => x.id === p.id)
              ? s.plans.map((x) => (x.id === p.id ? p : x))
              : [p, ...s.plans],
          }
        : s,
    );
  }, []);
  const changeStatus = useExerciseStatus(replace, setError);

  if (!enabled || !state) return null;
  const editingPlan =
    editing && editing !== "new"
      ? state.plans.find((p) => p.id === editing)
      : undefined;

  return (
    <section
      className="uv-panel flex flex-col gap-3 p-4 print:hidden"
      aria-labelledby="ex-plan-h"
    >
      <div className="flex items-start gap-3">
        <span
          className={cn(
            "grid size-10 shrink-0 place-items-center rounded-xl",
            HUE_TILE.mint,
          )}
        >
          <Dumbbell className="size-5" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <h2 id="ex-plan-h" className="text-sm font-semibold">
            Home exercises
          </h2>
          <p className="text-xs text-muted-foreground">
            Set exercises with pictures and steps for{" "}
            {state.visit?.patientName ?? "the patient"} to follow at home. You
            see how often they do them and how their pain changes.
          </p>
        </div>
        {state.visit?.canPlan && !editing ? (
          <button
            type="button"
            onClick={() => setEditing("new")}
            className="uv-btn-secondary inline-flex h-8 shrink-0 items-center gap-1.5 text-xs"
          >
            <Plus className="size-3.5" aria-hidden />
            Set exercises
          </button>
        ) : null}
      </div>

      {state.plans.map((p) =>
        editing === p.id ? null : (
          <ExercisePlanRow
            key={p.id}
            p={p}
            onEdit={() => setEditing(p.id)}
            onStatus={(s) => changeStatus(p, s)}
          />
        ),
      )}

      {editing ? (
        <ExerciseEditor
          key={editing}
          library={state}
          appointmentId={appointmentId}
          plan={editingPlan}
          onSaved={(p) => {
            replace(p);
            setEditing(null);
          }}
          onClose={() => setEditing(null)}
        />
      ) : null}
      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
    </section>
  );
}
