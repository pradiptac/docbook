import { CalendarHeart, Droplet, Footprints } from "lucide-react";
import type { CycleView, PregnancyView } from "@docbook/business-logic";
import { formatDateKey } from "@/lib/format-ist";
import { PregnancySchedule } from "./pregnancy-board";
import { CycleCalendar, CycleNotes } from "./cycle-board";

const TRIMESTER = [
  "",
  "first trimester",
  "second trimester",
  "third trimester",
];

/** Plan F2: what the family's pregnancy companion and (if shared) her cycle tracker show. */
export function DoctorLifeStage({
  pregnancy,
  cycle,
}: {
  pregnancy: PregnancyView | null;
  cycle: {
    summary: CycleView["summary"];
    logs: Omit<CycleView["logs"][number], "note">[];
  } | null;
}) {
  if (!pregnancy && !cycle) return null;
  return (
    <div className="flex flex-col gap-4">
      {pregnancy ? (
        <section className="flex flex-col gap-3" aria-labelledby="preg-h">
          <div className="uv-panel flex flex-wrap items-center gap-3 p-4">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-hue-rose-soft text-hue-rose">
              <CalendarHeart className="size-5" aria-hidden />
            </span>
            <div className="flex min-w-0 flex-1 flex-col">
              <h2 id="preg-h" className="font-heading text-base font-medium">
                Pregnant · week {pregnancy.week}
                {pregnancy.day ? ` + ${pregnancy.day}` : ""},{" "}
                {TRIMESTER[pregnancy.trimester]}
              </h2>
              <span className="text-xs text-muted-foreground">
                Due {formatDateKey(pregnancy.dueDate)} · last period{" "}
                {formatDateKey(pregnancy.lmpDate)} · {pregnancy.counts.done} of{" "}
                {pregnancy.counts.total} items marked done by the family
              </span>
            </div>
          </div>
          {pregnancy.kicks.length ? (
            <div className="uv-panel flex flex-col gap-2 p-4">
              <h3 className="flex items-center gap-2 text-sm font-medium">
                <Footprints className="size-4 text-hue-peach" aria-hidden />{" "}
                Kick counts
              </h3>
              <ul className="flex flex-wrap gap-2 text-xs">
                {pregnancy.kicks.slice(0, 7).map((k) => (
                  <li
                    key={k.id}
                    className={`rounded-full px-2.5 py-1 tabular-nums ${k.needsDoctor ? "bg-hue-rose-soft text-hue-rose" : "bg-hue-mint-soft text-hue-mint"}`}
                  >
                    {formatDateKey(k.startedAt.slice(0, 10))}: {k.kicks} in{" "}
                    {k.minutes} min
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          <PregnancySchedule p={pregnancy} readOnly />
        </section>
      ) : null}
      {cycle ? (
        <section
          className="uv-panel flex flex-col gap-3 p-4"
          aria-labelledby="cyc-h"
        >
          <div className="flex items-center gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-hue-rose-soft text-hue-rose">
              <Droplet className="size-5" aria-hidden />
            </span>
            <div className="flex flex-col">
              <h2 id="cyc-h" className="font-heading text-base font-medium">
                Cycle (shared by the patient)
              </h2>
              <span className="text-xs text-muted-foreground">
                Average cycle {cycle.summary.cycleDays} days
                {cycle.summary.shortest != null
                  ? ` (${cycle.summary.shortest}–${cycle.summary.longest})`
                  : ""}{" "}
                · period {cycle.summary.periodDays} days
                {cycle.summary.lastStart
                  ? ` · last started ${formatDateKey(cycle.summary.lastStart)}`
                  : ""}
              </span>
            </div>
          </div>
          <CycleNotes notes={cycle.summary.notes} doctor />
          <ul className="flex flex-col divide-y divide-border text-sm">
            {cycle.logs.map((l) => (
              <li key={l.id} className="flex flex-wrap gap-x-3 py-1.5">
                <span className="tabular-nums">
                  {formatDateKey(l.startOn)}
                  {l.endOn ? ` to ${formatDateKey(l.endOn)}` : " · ongoing"}
                </span>
                <span className="text-muted-foreground first-letter:uppercase">
                  {[l.flow, ...l.symptoms].filter(Boolean).join(", ")}
                </span>
              </li>
            ))}
          </ul>
          <CycleCalendar
            view={{
              summary: cycle.summary,
              logs: cycle.logs.map((l) => ({ ...l, note: null })),
            }}
          />
        </section>
      ) : null}
    </div>
  );
}
