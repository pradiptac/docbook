"use client";

import { useCallback, useState } from "react";
import { Flag, MoonStar, Salad } from "lucide-react";
import type {
  DietLibraryView,
  DietPlanDoctorView,
} from "@docbook/business-logic";
import { HUE_TILE, type Hue } from "@/lib/hues";
import { cn } from "@/lib/utils";
import { DietEditor, DietPlanRow, useDietStatus } from "./diet-editor";

/** Plan L2: all the doctor's diet plans, quiet ones first. */
export function DoctorDiets({
  initial,
  library,
}: {
  initial: DietPlanDoctorView[];
  library: DietLibraryView;
}) {
  const [plans, setPlans] = useState(initial);
  const [editing, setEditing] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const replace = useCallback(
    (p: DietPlanDoctorView) =>
      setPlans((xs) => xs.map((x) => (x.id === p.id ? p : x))),
    [],
  );
  const changeStatus = useDietStatus(replace, setError);
  const running = plans.filter((p) => p.status === "active" && !p.finished);
  const quiet = running.filter((p) => p.quiet);
  const ended = plans.filter((p) => !(p.status === "active" && !p.finished));

  const stats: {
    label: string;
    value: number;
    icon: typeof Salad;
    hue: Hue;
  }[] = [
    { label: "Running", value: running.length, icon: Salad, hue: "mint" },
    {
      label: "Quiet for 3 days",
      value: quiet.length,
      icon: MoonStar,
      hue: "amber",
    },
    {
      label: "Ended or to close",
      value: ended.length,
      icon: Flag,
      hue: "lavender",
    },
  ];

  const row = (p: DietPlanDoctorView) =>
    editing === p.id ? (
      <DietEditor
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
      <DietPlanRow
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
            No plans running. Set a diet plan from a patient&apos;s visit, on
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
