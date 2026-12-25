"use client";

import { useCallback, useState } from "react";
import { CalendarCheck, CalendarClock, HeartPulse } from "lucide-react";
import type {
  ProcedurePlanDoctorView,
  ProcedureTemplate,
} from "@docbook/business-logic";
import { PlanRow, ProcedureEditor, useStatusChange } from "./procedure-editor";

/** Plan J1: the doctor's planned procedures, soonest first, with recent ones below. */
export function DoctorProcedures({
  initial,
  templates,
}: {
  initial: ProcedurePlanDoctorView[];
  templates: ProcedureTemplate[];
}) {
  const [plans, setPlans] = useState(initial);
  const [editing, setEditing] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const replace = useCallback(
    (p: ProcedurePlanDoctorView) =>
      setPlans((l) => l.map((x) => (x.id === p.id ? p : x))),
    [],
  );
  const changeStatus = useStatusChange(replace, setError);
  const inRecovery = (p: ProcedurePlanDoctorView) =>
    p.status !== "cancelled" && !!p.recovery?.active;
  const recovering = plans
    .filter(inRecovery)
    .sort((a, b) => (b.recovery?.warnings ?? 0) - (a.recovery?.warnings ?? 0));
  const upcoming = plans.filter(
    (p) => p.status === "planned" && !inRecovery(p),
  );
  const recent = plans
    .filter((p) => p.status !== "planned" && !inRecovery(p))
    .sort((a, b) => b.scheduledAt.localeCompare(a.scheduledAt));

  const row = (p: ProcedurePlanDoctorView) =>
    editing === p.id ? (
      <ProcedureEditor
        key={p.id}
        templates={templates}
        plan={p}
        onSaved={(n) => {
          replace(n);
          setEditing(null);
        }}
        onClose={() => setEditing(null)}
      />
    ) : (
      <PlanRow
        key={p.id}
        p={p}
        showPatient
        onEdit={() => setEditing(p.id)}
        onStatus={(s) => changeStatus(p, s)}
      />
    );

  return (
    <div className="flex flex-col gap-5">
      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
      {recovering.length ? (
        <section className="uv-panel flex flex-col gap-3 p-4">
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <HeartPulse className="size-4 text-hue-rose" aria-hidden />
            In recovery
          </h2>
          {recovering.map(row)}
        </section>
      ) : null}
      <section className="uv-panel flex flex-col gap-3 p-4">
        <h2 className="flex items-center gap-2 text-sm font-semibold">
          <CalendarClock className="size-4 text-hue-peach" aria-hidden />
          Planned
        </h2>
        {upcoming.length ? (
          upcoming.map(row)
        ) : (
          <p className="text-sm text-muted-foreground">
            Nothing planned. Plan a procedure from the patient&apos;s consult
            screen.
          </p>
        )}
      </section>
      {recent.length ? (
        <section className="uv-panel flex flex-col gap-3 p-4">
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <CalendarCheck className="size-4 text-hue-mint" aria-hidden />
            Done or cancelled in the last 30 days
          </h2>
          {recent.map(row)}
        </section>
      ) : null}
    </div>
  );
}
