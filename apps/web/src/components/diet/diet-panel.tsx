"use client";

import { useCallback, useEffect, useState } from "react";
import { Salad, Plus } from "lucide-react";
import type {
  DietLibraryView,
  DietPlanDoctorView,
} from "@docbook/business-logic";
import { HUE_TILE } from "@/lib/hues";
import { cn } from "@/lib/utils";
import { DietEditor, DietPlanRow, useDietStatus } from "./diet-editor";

type State = DietLibraryView & {
  plans: DietPlanDoctorView[];
  visit: { id: string; patientName: string; canPlan: boolean } | null;
};

/** Plan L2: set a diet plan for this patient from the consult screen. */
export function DietPanel({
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
      `/api/v1/doctors/me/diet?appointmentId=${encodeURIComponent(appointmentId)}`,
    )
      .then((r) => (r.ok ? r.json() : null))
      .then((j: State | null) => j && setState(j))
      .catch(() => undefined);
  }, [appointmentId, enabled]);

  const replace = useCallback((p: DietPlanDoctorView) => {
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
  const changeStatus = useDietStatus(replace, setError);

  if (!enabled || !state) return null;
  const editingPlan =
    editing && editing !== "new"
      ? state.plans.find((p) => p.id === editing)
      : undefined;

  return (
    <section
      className="uv-panel flex flex-col gap-3 p-4 print:hidden"
      aria-labelledby="diet-plan-h"
    >
      <div className="flex items-start gap-3">
        <span
          className={cn(
            "grid size-10 shrink-0 place-items-center rounded-xl",
            HUE_TILE.peach,
          )}
        >
          <Salad className="size-5" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <h2 id="diet-plan-h" className="text-sm font-semibold">
            Diet plan
          </h2>
          <p className="text-xs text-muted-foreground">
            Plan meals for {state.visit?.patientName ?? "the patient"} from an
            Indian template, with foods to keep away from and a water target.
            You see how well they follow it, and their weight if they note it.
          </p>
        </div>
        {state.visit?.canPlan && !editing ? (
          <button
            type="button"
            onClick={() => setEditing("new")}
            className="uv-btn-secondary inline-flex h-8 shrink-0 items-center gap-1.5 text-xs"
          >
            <Plus className="size-3.5" aria-hidden />
            Set a diet plan
          </button>
        ) : null}
      </div>

      {state.plans.map((p) =>
        editing === p.id ? null : (
          <DietPlanRow
            key={p.id}
            p={p}
            onEdit={() => setEditing(p.id)}
            onStatus={(s) => changeStatus(p, s)}
          />
        ),
      )}

      {editing ? (
        <DietEditor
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
