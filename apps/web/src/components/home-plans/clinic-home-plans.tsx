"use client";

import { useState } from "react";
import {
  CalendarRange,
  CheckCheck,
  Dumbbell,
  Flag,
  MoonStar,
  Salad,
  Stethoscope,
  TrendingUp,
  type LucideIcon,
} from "lucide-react";
import type {
  ClinicHomePlanRow,
  ClinicHomePlansView,
} from "@docbook/business-logic";
import { HUE_TILE, type Hue } from "@/lib/hues";
import { cn } from "@/lib/utils";
import { DataList, type DataListColumn } from "@/components/ui/data-list/data-list";

const DOCTOR_COLUMNS: DataListColumn[] = [
  { id: "name", header: "Doctor" },
  { id: "running", header: "Running", align: "right" },
  { id: "exercise", header: "Exercise", align: "right" },
  { id: "diet", header: "Diet", align: "right" },
  { id: "quiet", header: "Quiet", align: "right" },
  { id: "adherence", header: "Days logged (%)", align: "right" },
];

const PLAN_COLUMNS: DataListColumn[] = [
  { id: "patient", header: "Patient" },
  { id: "plan", header: "Plan" },
  { id: "kind", header: "Type" },
  { id: "doctor", header: "Doctor" },
  { id: "status", header: "Status" },
  { id: "starts", header: "Starts" },
  { id: "ends", header: "Ends" },
  { id: "logged", header: "Logged" },
  { id: "last", header: "Last log" },
  { id: "quiet", header: "Quiet" },
  { id: "adherence", header: "Days logged (%)", align: "right" },
];

type Filter = "all" | "quiet" | "exercise" | "diet" | "ended";

const FILTERS: { key: Filter; label: string }[] = [
  { key: "all", label: "All" },
  { key: "quiet", label: "Quiet" },
  { key: "exercise", label: "Exercise" },
  { key: "diet", label: "Diet" },
  { key: "ended", label: "Ended" },
];

const STATUS: Record<ClinicHomePlanRow["status"], { label: string; hue: Hue }> =
  {
    active: { label: "Running", hue: "mint" },
    upcoming: { label: "Starts soon", hue: "sky" },
    finished: { label: "Finished", hue: "lavender" },
    done: { label: "Completed", hue: "lavender" },
    stopped: { label: "Stopped", hue: "rose" },
  };

function barTone(n: number | null) {
  if (n == null) return "bg-muted-foreground/30";
  return n >= 70 ? "bg-hue-mint" : n >= 40 ? "bg-hue-amber" : "bg-hue-rose";
}

function Stat({
  icon: Icon,
  hue,
  value,
  label,
}: {
  icon: LucideIcon;
  hue: Hue;
  value: string | number;
  label: string;
}) {
  return (
    <div className="uv-panel flex items-center gap-3 p-4">
      <span
        className={cn(
          "grid size-10 shrink-0 place-items-center rounded-xl",
          HUE_TILE[hue],
        )}
      >
        <Icon className="size-5" aria-hidden />
      </span>
      <span className="min-w-0">
        <span className="block text-xl font-semibold tabular-nums">
          {value}
        </span>
        <span className="block text-xs text-muted-foreground">{label}</span>
      </span>
    </div>
  );
}

function Adherence({ value }: { value: number | null }) {
  return (
    <span className="flex items-center gap-2">
      <span
        className="h-1.5 w-16 overflow-hidden rounded-full bg-muted"
        aria-hidden
      >
        <span
          className={cn("block h-full rounded-full", barTone(value))}
          style={{ width: `${value ?? 0}%` }}
        />
      </span>
      <span className="text-xs tabular-nums text-muted-foreground">
        {value == null ? "–" : `${value}%`}
      </span>
    </span>
  );
}

export function ClinicHomePlans({ data }: { data: ClinicHomePlansView }) {
  const [filter, setFilter] = useState<Filter>("all");
  const t = data.totals;
  const shown = data.plans.filter((p) =>
    filter === "all"
      ? true
      : filter === "quiet"
        ? p.quiet
        : filter === "ended"
          ? p.status === "finished" ||
            p.status === "done" ||
            p.status === "stopped"
          : p.kind === filter,
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat
          icon={CalendarRange}
          hue="teal"
          value={t.running}
          label={`Running now (${t.exercise} exercise, ${t.diet} diet)`}
        />
        <Stat
          icon={TrendingUp}
          hue="mint"
          value={t.adherence == null ? "–" : `${t.adherence}%`}
          label="Days logged, on average"
        />
        <Stat
          icon={MoonStar}
          hue="amber"
          value={t.quiet}
          label="Quiet for 3 days"
        />
        <Stat
          icon={Flag}
          hue="lavender"
          value={t.finished}
          label="Finished in the last 60 days"
        />
      </div>

      {data.byDoctor.length ? (
        <section
          aria-labelledby="hp-doctors"
          className="uv-panel flex flex-col gap-2 p-4"
        >
          <h2 id="hp-doctors" className="text-sm font-semibold">
            By doctor
          </h2>
          <DataList
            listId="clinic-home-plans-by-doctor"
            label="Home plans by doctor"
            columns={DOCTOR_COLUMNS}
            cardsClassName="flex flex-col gap-2"
            rows={data.byDoctor.map((d) => ({
              id: d.doctorProfileId,
              cells: {
                name: { v: d.name },
                running: { v: d.running },
                exercise: { v: d.exercise },
                diet: { v: d.diet },
                quiet: { v: d.quiet },
                adherence: { v: d.adherence, node: <Adherence value={d.adherence} /> },
              },
              card: (
                <div className="flex flex-wrap items-center gap-3 rounded-xl bg-muted/40 p-3">
                  <span className={cn("grid size-9 shrink-0 place-items-center rounded-xl", HUE_TILE.sky)}>
                    <Stethoscope className="size-4" aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold">{d.name}</span>
                    <span className="block text-xs text-muted-foreground">
                      {d.running} running · {d.exercise} exercise · {d.diet} diet
                    </span>
                  </span>
                  {d.quiet ? (
                    <span className={cn("rounded-full px-2 py-0.5 text-xs font-medium", HUE_TILE.amber)}>{d.quiet} quiet</span>
                  ) : null}
                  <Adherence value={d.adherence} />
                </div>
              ),
            }))}
          />
        </section>
      ) : null}

      <section
        aria-labelledby="hp-plans"
        className="uv-panel flex flex-col gap-3 p-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="hp-plans" className="text-sm font-semibold">
            Plans
          </h2>
          <div
            role="radiogroup"
            aria-label="Show"
            className="flex flex-wrap gap-1.5"
          >
            {FILTERS.map((f) => (
              <button
                key={f.key}
                type="button"
                role="radio"
                aria-checked={filter === f.key}
                onClick={() => setFilter(f.key)}
                className={cn(
                  "rounded-full px-3 py-1 text-xs font-medium transition-colors",
                  filter === f.key
                    ? "bg-foreground text-background"
                    : "bg-muted text-muted-foreground hover:bg-muted/70",
                )}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>
        {shown.length ? (
          <DataList
            listId="clinic-home-plans"
            label="Home plans"
            columns={PLAN_COLUMNS}
            cardsClassName="flex flex-col gap-2"
            rows={shown.map((p) => {
              const Icon = p.kind === "exercise" ? Dumbbell : Salad;
              const s = STATUS[p.status];
              return {
                id: p.id,
                cells: {
                  patient: { v: p.patient },
                  plan: { v: p.title },
                  kind: { v: p.kind === "exercise" ? "Exercise" : "Diet" },
                  doctor: { v: p.doctor },
                  status: { v: s.label },
                  starts: { v: p.startsLabel, sort: p.startsLabel.split("/").reverse().join("-") },
                  ends: { v: p.endsLabel, sort: p.endsLabel.split("/").reverse().join("-") },
                  logged: { v: p.dayNumber ? `${p.logged} of ${Math.min(p.dayNumber, p.totalDays)} days` : null, sort: p.logged },
                  last: { v: p.lastLogLabel, sort: p.lastLogLabel?.split("/").reverse().join("-") },
                  quiet: { v: p.quiet ? "Nothing logged for 3 days" : null },
                  adherence: { v: p.adherence, node: <Adherence value={p.adherence} /> },
                },
                card: (
                  <div className="flex flex-wrap items-start gap-3 rounded-xl bg-muted/40 p-3 sm:flex-nowrap">
                    <span
                      className={cn(
                        "grid size-9 shrink-0 place-items-center rounded-xl",
                        HUE_TILE[p.kind === "exercise" ? "teal" : "peach"],
                      )}
                    >
                      <Icon className="size-4" aria-hidden />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold">{p.patient}</span>
                      <span className="block text-xs text-muted-foreground">
                        {p.title} · {p.doctor} · {p.startsLabel} – {p.endsLabel}
                      </span>
                      <span className="mt-1.5 flex flex-wrap gap-1.5 text-xs">
                        <span className={cn("rounded-full px-2 py-0.5 font-medium", HUE_TILE[s.hue])}>{s.label}</span>
                        {p.dayNumber ? (
                          <span className={cn("rounded-full px-2 py-0.5 font-medium tabular-nums", HUE_TILE.sky)}>
                            Logged {p.logged} of {Math.min(p.dayNumber, p.totalDays)} days
                          </span>
                        ) : null}
                        {p.quiet ? (
                          <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-medium", HUE_TILE.amber)}>
                            <MoonStar className="size-3" aria-hidden />
                            Nothing logged for 3 days
                          </span>
                        ) : null}
                        {p.lastLogLabel ? (
                          <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-medium", HUE_TILE.lavender)}>
                            <CheckCheck className="size-3" aria-hidden />
                            Last log {p.lastLogLabel}
                          </span>
                        ) : null}
                      </span>
                    </span>
                    <span className="w-full pl-12 sm:w-auto sm:pl-0">
                      <Adherence value={p.adherence} />
                    </span>
                  </div>
                ),
              };
            })}
          />
        ) : (
          <p className="rounded-xl bg-muted/40 p-4 text-sm text-muted-foreground">
            {data.plans.length
              ? "No plans match this filter."
              : "No home plans yet. Doctors set exercise and diet plans from the consult screen."}
          </p>
        )}
      </section>
    </div>
  );
}
