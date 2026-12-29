"use client";

import { useCallback, useEffect, useState } from "react";
import { CalendarCheck, CalendarClock, HeartPulse } from "lucide-react";
import type {
  ProcedurePlanDoctorView,
  ProcedureTemplate,
} from "@docbook/business-logic";
import { DataList, type DataListColumn } from "@/components/ui/data-list/data-list";
import { PlanRow, ProcedureEditor, useStatusChange } from "./procedure-editor";

const COLUMNS: DataListColumn[] = [
  { id: "patient", header: "Patient" },
  { id: "procedure", header: "Procedure" },
  { id: "when", header: "When" },
  { id: "place", header: "Place" },
  { id: "cost", header: "Cost" },
  { id: "status", header: "Status" },
  { id: "ready", header: "Steps ticked" },
  { id: "recovery", header: "Recovery" },
  { id: "warnings", header: "Warning signs", align: "right" },
  { id: "actions", header: "Actions", actions: true },
];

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

  // The calendar and notifications link to one plan (#id), which may be on a later page: put it first.
  const [linked, setLinked] = useState("");
  useEffect(() => {
    const read = () => setLinked(window.location.hash.slice(1));
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);
  useEffect(() => {
    if (linked) document.getElementById(linked)?.scrollIntoView();
  }, [linked]);
  const first = (list: ProcedurePlanDoctorView[]) =>
    linked ? [...list.filter((p) => p.id === linked), ...list.filter((p) => p.id !== linked)] : list;

  const planRow = (p: ProcedurePlanDoctorView) => ({
    id: p.id,
    cells: {
      patient: { v: p.forName ? `${p.forName} (account of ${p.patientName})` : p.patientName },
      procedure: { v: p.title },
      when: { v: p.whenLabel, sort: p.scheduledAt },
      place: { v: p.place },
      cost: { v: p.cost, sort: p.costMin },
      status: { v: p.status === "planned" ? (p.sentAt ? "Planned" : "Draft") : p.status === "done" ? "Done" : "Cancelled" },
      ready: { v: p.steps.length ? `${p.checkedCount} of ${p.steps.length}` : null, sort: p.checkedCount },
      recovery: { v: p.recovery?.day ? `Day ${p.recovery.day} of ${p.recovery.days}` : null, sort: p.recovery?.day },
      warnings: { v: p.recovery?.warnings },
      actions: {
        v: null,
        node: p.status === "planned" ? (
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
          <DataList listId="doctor-procedures-recovering" label="In recovery" columns={COLUMNS} rows={first(recovering).map(planRow)} />
        </section>
      ) : null}
      <section className="uv-panel flex flex-col gap-3 p-4">
        <h2 className="flex items-center gap-2 text-sm font-semibold">
          <CalendarClock className="size-4 text-hue-peach" aria-hidden />
          Planned
        </h2>
        {upcoming.length ? (
          <DataList listId="doctor-procedures-planned" label="Planned" columns={COLUMNS} rows={first(upcoming).map(planRow)} />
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
          <DataList listId="doctor-procedures-recent" label="Done or cancelled" columns={COLUMNS} rows={first(recent).map(planRow)} />
        </section>
      ) : null}
    </div>
  );
}
