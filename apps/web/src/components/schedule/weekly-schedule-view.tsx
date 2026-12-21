"use client";

import { useState } from "react";
import { CalendarDays, Table2 } from "lucide-react";
import { cn } from "@/lib/utils";

import { toMin, type ScheduleSeries } from "@/lib/schedule";
export type { ScheduleSeries, ScheduleSlot } from "@/lib/schedule";

/** Monday first, as Indian clinics plan the week. */
const DAYS = [
  { day: 1, short: "Mon", long: "Monday" },
  { day: 2, short: "Tue", long: "Tuesday" },
  { day: 3, short: "Wed", long: "Wednesday" },
  { day: 4, short: "Thu", long: "Thursday" },
  { day: 5, short: "Fri", long: "Friday" },
  { day: 6, short: "Sat", long: "Saturday" },
  { day: 0, short: "Sun", long: "Sunday" },
];

/** One colour per series (own practice first, then each clinic). */
const HUES = [
  { block: "bg-hue-teal-soft text-hue-teal ring-hue-teal/30", dot: "bg-hue-teal" },
  { block: "bg-hue-sky-soft text-hue-sky ring-hue-sky/30", dot: "bg-hue-sky" },
  { block: "bg-hue-lavender-soft text-hue-lavender ring-hue-lavender/30", dot: "bg-hue-lavender" },
  { block: "bg-hue-peach-soft text-hue-peach ring-hue-peach/30", dot: "bg-hue-peach" },
  { block: "bg-hue-amber-soft text-hue-amber ring-hue-amber/30", dot: "bg-hue-amber" },
  { block: "bg-hue-rose-soft text-hue-rose ring-hue-rose/30", dot: "bg-hue-rose" },
];

const hours = (min: number) => {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h}h ${m}m` : `${h}h`;
};
const label12 = (t: string) => {
  const mins = toMin(t);
  const h = Math.floor(mins / 60) % 24;
  const m = mins % 60;
  const suffix = h < 12 ? "am" : "pm";
  const h12 = h % 12 || 12;
  return `${h12}${m ? `:${String(m).padStart(2, "0")}` : ""} ${suffix}`;
};

/**
 * Weekly hours as a calendar (day columns on a time axis) or a table,
 * switchable. Several series (own practice, each clinic) get their own colour.
 */
export function WeeklyScheduleView({ series, defaultView = "calendar" }: { series: ScheduleSeries[]; defaultView?: "calendar" | "table" }) {
  const [view, setView] = useState<"calendar" | "table">(defaultView);
  const withSlots = series.filter((s) => s.slots.length > 0);
  if (withSlots.length === 0) {
    return <p className="text-sm text-muted-foreground">No weekly hours set yet.</p>;
  }
  const total = withSlots.reduce((n, s) => n + s.slots.reduce((m, x) => m + toMin(x.end) - toMin(x.start), 0), 0);
  const openDays = new Set(withSlots.flatMap((s) => s.slots.map((x) => x.day))).size;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
          {withSlots.map((s, i) => (
            <span key={s.id} className="inline-flex items-center gap-2 text-muted-foreground">
              <span className={cn("size-2.5 rounded-full", HUES[i % HUES.length]!.dot)} aria-hidden />
              <span className="text-foreground">{s.label}</span>
            </span>
          ))}
          <span className="text-muted-foreground tabular-nums">
            · {openDays} {openDays === 1 ? "day" : "days"} · {hours(total)} a week
          </span>
        </div>
        <div role="tablist" aria-label="Schedule view" className="inline-flex rounded-[10px] bg-foreground/6 p-0.5">
          {(
            [
              { id: "calendar", label: "Calendar", icon: CalendarDays },
              { id: "table", label: "Table", icon: Table2 },
            ] as const
          ).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={view === id}
              onClick={() => setView(id)}
              className={cn(
                "inline-flex h-8 items-center gap-1.5 rounded-[8px] px-3 text-sm transition-colors",
                view === id ? "bg-card font-medium text-foreground shadow-sm ring-1 ring-border" : "text-muted-foreground hover:text-foreground",
              )}
            >
              <Icon className="size-4" aria-hidden />
              {label}
            </button>
          ))}
        </div>
      </div>

      {view === "calendar" ? <CalendarView series={withSlots} /> : <TableView series={withSlots} />}
    </div>
  );
}

function CalendarView({ series }: { series: ScheduleSeries[] }) {
  const all = series.flatMap((s) => s.slots);
  const first = Math.floor(Math.min(...all.map((s) => toMin(s.start))) / 60);
  const last = Math.ceil(Math.max(...all.map((s) => toMin(s.end))) / 60);
  const ROW = 32; // px per hour
  const span = Math.max(1, last - first);
  const ticks = Array.from({ length: span + 1 }, (_, i) => first + i);
  const lanes = series.length;

  return (
    <div className="overflow-x-auto rounded-2xl border border-border bg-card">
      <div className="grid min-w-[600px] grid-cols-[48px_repeat(7,minmax(0,1fr))]">
        <div className="border-b border-border" />
        {DAYS.map((d) => (
          <div key={d.day} className="border-b border-l border-border px-2 py-2 text-center text-xs font-medium text-foreground">
            {d.short}
          </div>
        ))}

        <div className="relative" style={{ height: span * ROW }}>
          {ticks.slice(0, -1).map((h) => (
            <span
              key={h}
              className="absolute right-2 -translate-y-1/2 text-[11px] text-muted-foreground tabular-nums"
              style={{ top: (h - first) * ROW }}
            >
              {h === first ? "" : label12(`${h % 24}:00`)}
            </span>
          ))}
        </div>
        {DAYS.map((d) => (
          <div key={d.day} className="relative border-l border-border" style={{ height: span * ROW }}>
            {ticks.slice(1, -1).map((h) => (
              <div key={h} aria-hidden className="absolute inset-x-0 border-t border-border/60" style={{ top: (h - first) * ROW }} />
            ))}
            {series.map((s, si) =>
              s.slots
                .filter((x) => x.day === d.day)
                .map((x) => {
                  const top = ((toMin(x.start) - first * 60) / 60) * ROW;
                  const height = Math.max(18, ((toMin(x.end) - toMin(x.start)) / 60) * ROW - 2);
                  return (
                    <div
                      key={`${s.id}-${x.start}`}
                      title={`${s.label}: ${d.long} ${x.start}–${x.end}`}
                      className={cn("absolute overflow-hidden rounded-lg px-1.5 py-1 text-[11px] leading-4 ring-1 ring-inset", HUES[si % HUES.length]!.block)}
                      style={{
                        top: top + 1,
                        height,
                        left: `calc(${(si / lanes) * 100}% + 3px)`,
                        width: `calc(${100 / lanes}% - 6px)`,
                      }}
                    >
                      <span className="block font-medium tabular-nums">{x.start}</span>
                      {height > 34 ? <span className="block tabular-nums opacity-80">to {x.end}</span> : null}
                    </div>
                  );
                }),
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function TableView({ series }: { series: ScheduleSeries[] }) {
  return (
    <div className="overflow-x-auto rounded-2xl border border-border bg-card">
      <table className="w-full text-sm">
        <thead className="bg-foreground/[.03] text-left text-xs text-muted-foreground">
          <tr>
            <th className="px-4 py-2.5 font-medium">Day</th>
            {series.map((s, i) => (
              <th key={s.id} className="px-4 py-2.5 font-medium">
                <span className="inline-flex items-center gap-2">
                  <span className={cn("size-2 rounded-full", HUES[i % HUES.length]!.dot)} aria-hidden />
                  {s.label}
                </span>
              </th>
            ))}
            <th className="px-4 py-2.5 text-right font-medium">Hours</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {DAYS.map((d) => {
            const mins = series.reduce(
              (n, s) => n + s.slots.filter((x) => x.day === d.day).reduce((m, x) => m + toMin(x.end) - toMin(x.start), 0),
              0,
            );
            return (
              <tr key={d.day} className={mins ? "" : "text-muted-foreground"}>
                <td className="whitespace-nowrap px-4 py-2.5 font-medium text-foreground">{d.long}</td>
                {series.map((s, i) => {
                  const slots = s.slots.filter((x) => x.day === d.day).sort((a, b) => toMin(a.start) - toMin(b.start));
                  return (
                    <td key={s.id} className="px-4 py-2.5">
                      {slots.length ? (
                        <div className="flex flex-wrap gap-1.5">
                          {slots.map((x) => (
                            <span
                              key={x.start}
                              className={cn("rounded-md px-2 py-0.5 text-xs font-medium tabular-nums ring-1 ring-inset", HUES[i % HUES.length]!.block)}
                            >
                              {x.start}–{x.end}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="text-xs text-muted-foreground">Closed</span>
                      )}
                    </td>
                  );
                })}
                <td className="whitespace-nowrap px-4 py-2.5 text-right tabular-nums">{mins ? hours(mins) : "—"}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
