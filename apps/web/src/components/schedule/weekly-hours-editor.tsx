"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { CopyCheck, Plus, Trash2, TriangleAlert } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { WeeklyScheduleView, type ScheduleSeries, type ScheduleSlot } from "./weekly-schedule-view";

const DAYS = [
  { day: 1, label: "Monday" },
  { day: 2, label: "Tuesday" },
  { day: 3, label: "Wednesday" },
  { day: 4, label: "Thursday" },
  { day: 5, label: "Friday" },
  { day: 6, label: "Saturday" },
  { day: 0, label: "Sunday" },
];

/** Every 15 minutes, shown as 9:30 am; values stay 24-hour HH:MM. */
const TIMES = Array.from({ length: 96 }, (_, i) => {
  const h = Math.floor(i / 4);
  const m = (i % 4) * 15;
  const value = `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
  const label = `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`;
  return { value, label };
});

const SLOT_LENGTHS = [10, 15, 20, 30, 45, 60, 90];

type Range = { start: string; end: string };
type Draft = Record<number, Range[]>;

const toDraft = (slots: ScheduleSlot[]): Draft => {
  const d: Draft = { 0: [], 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] };
  for (const s of slots) d[s.day]?.push({ start: s.start, end: s.end });
  for (const k of Object.keys(d)) d[Number(k)]!.sort((a, b) => a.start.localeCompare(b.start));
  return d;
};
const toSlots = (d: Draft): ScheduleSlot[] =>
  Object.entries(d).flatMap(([day, ranges]) => ranges.map((r) => ({ day: Number(day), ...r })));

function dayProblem(ranges: Range[]): string | null {
  const sorted = [...ranges].sort((a, b) => a.start.localeCompare(b.start));
  for (const r of sorted) if (r.end <= r.start) return "End after the start time.";
  for (let i = 1; i < sorted.length; i++) if (sorted[i]!.start < sorted[i - 1]!.end) return "These hours overlap.";
  return null;
}

const field =
  "h-9 rounded-[10px] border border-border bg-card px-2.5 text-sm tabular-nums text-foreground outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30";

/**
 * The doctor's own chamber hours: open or close each day, one or more time
 * ranges a day, copy Monday to the weekdays, and a live calendar/table preview.
 * Clinic schedules are shown read-only beside them when the doctor has any.
 */
export function WeeklyHoursEditor({
  endpoint,
  initial,
  clinicSeries = [],
  seriesLabel = "Own chamber",
  previewTitle = "Your week",
  slotMinutes,
}: {
  endpoint: string;
  initial: ScheduleSlot[];
  /** Other schedules shown read-only in the preview. */
  clinicSeries?: ScheduleSeries[];
  seriesLabel?: string;
  previewTitle?: string;
  /** When set, a slot length picker is shown and saved as slotDurationMin. */
  slotMinutes?: number;
}) {
  const router = useRouter();
  const [draft, setDraft] = useState<Draft>(() => toDraft(initial));
  const [saved, setSaved] = useState(() => JSON.stringify(toSlots(toDraft(initial))));
  const [pending, setPending] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string; clash?: boolean } | null>(null);

  const [slotLen, setSlotLen] = useState(slotMinutes ?? 0);
  const [savedLen, setSavedLen] = useState(slotMinutes ?? 0);
  const slots = useMemo(() => toSlots(draft), [draft]);
  const dirty = JSON.stringify(slots) !== saved || slotLen !== savedLen;
  const problems = DAYS.map((d) => dayProblem(draft[d.day] ?? []));
  const invalid = problems.some(Boolean) || slots.length === 0;
  const clashes = DAYS.filter((d) =>
    (draft[d.day] ?? []).some((r) =>
      clinicSeries.some((cs) => cs.slots.some((o) => o.day === d.day && r.start < o.end && o.start < r.end)),
    ),
  ).map((d) => d.label.slice(0, 3));

  const setDay = (day: number, ranges: Range[]) => {
    setMsg(null);
    setDraft((d) => ({ ...d, [day]: ranges }));
  };

  async function save() {
    setPending(true);
    setMsg(null);
    try {
      const res = await fetch(endpoint, {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(
          slotMinutes === undefined
            ? { weeklyAvailability: slots }
            : { weeklyAvailability: slots, slotDurationMin: slotLen, isActive: true },
        ),
      });
      const body = (await res.json().catch(() => null)) as { code?: string; message?: string; weeklyAvailability?: ScheduleSlot[] } | null;
      if (!res.ok) {
        setMsg({ ok: false, text: body?.message ?? "Could not save your hours.", clash: body?.code === "HOURS_CLASH" });
        return;
      }
      const next = toDraft(body?.weeklyAvailability ?? slots);
      setDraft(next);
      setSaved(JSON.stringify(toSlots(next)));
      setSavedLen(slotLen);
      setMsg({ ok: true, text: "Hours saved. Patients see the new slots right away." });
      router.refresh();
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex flex-col gap-5">
      {slotMinutes !== undefined ? (
        <label className="flex flex-wrap items-center gap-3 text-sm">
          <span className="font-medium text-foreground">Appointment length</span>
          <select
            className={field}
            value={slotLen}
            onChange={(e) => {
              setMsg(null);
              setSlotLen(Number(e.target.value));
            }}
          >
            {[...new Set([...SLOT_LENGTHS, savedLen])].filter(Boolean).sort((a, b) => a - b).map((m) => (
              <option key={m} value={m}>
                {m} min
              </option>
            ))}
          </select>
          <span className="text-muted-foreground">Patients book in slots of this length.</span>
        </label>
      ) : null}
      <ul className="flex flex-col divide-y divide-border rounded-2xl border border-border bg-card">
        {DAYS.map((d, i) => {
          const ranges = draft[d.day] ?? [];
          const open = ranges.length > 0;
          return (
            <li key={d.day} className="flex flex-col gap-3 px-3 py-3 sm:flex-row sm:items-start sm:px-4">
              <div className="flex w-40 shrink-0 items-center gap-3 pt-1.5">
                <button
                  type="button"
                  role="switch"
                  aria-checked={open}
                  aria-label={`${d.label} ${open ? "open" : "closed"}`}
                  onClick={() => setDay(d.day, open ? [] : [{ start: "10:00", end: "13:00" }])}
                  className={cn(
                    "relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors",
                    open ? "bg-brand" : "bg-foreground/15",
                  )}
                >
                  <span className={cn("inline-block size-4 rounded-full bg-white shadow transition-transform", open ? "translate-x-[18px]" : "translate-x-0.5")} />
                </button>
                <span className={cn("text-sm font-medium", open ? "text-foreground" : "text-muted-foreground")}>{d.label}</span>
              </div>

              <div className="flex min-w-0 flex-1 flex-col gap-2">
                {open ? (
                  ranges.map((r, ri) => (
                    <div key={ri} className="flex items-center gap-1.5 sm:gap-2">
                      <select
                        aria-label={`${d.label} from`}
                        className={cn(field, "min-w-0 flex-1 px-2 text-[13px] sm:flex-none sm:px-2.5 sm:text-sm")}
                        value={r.start}
                        onChange={(e) => setDay(d.day, ranges.map((x, xi) => (xi === ri ? { ...x, start: e.target.value } : x)))}
                      >
                        {TIMES.map((t) => (
                          <option key={t.value} value={t.value}>
                            {t.label}
                          </option>
                        ))}
                      </select>
                      <span className="text-sm text-muted-foreground">
                        <span className="sm:hidden" aria-hidden>–</span>
                        <span className="max-sm:sr-only">to</span>
                      </span>
                      <select
                        aria-label={`${d.label} to`}
                        className={cn(field, "min-w-0 flex-1 px-2 text-[13px] sm:flex-none sm:px-2.5 sm:text-sm")}
                        value={r.end}
                        onChange={(e) => setDay(d.day, ranges.map((x, xi) => (xi === ri ? { ...x, end: e.target.value } : x)))}
                      >
                        {TIMES.map((t) => (
                          <option key={t.value} value={t.value}>
                            {t.label}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        aria-label="Remove these hours"
                        className={buttonVariants({ variant: "ghost", size: "icon", className: "size-8 shrink-0 text-muted-foreground sm:size-9" })}
                        onClick={() => setDay(d.day, ranges.filter((_, xi) => xi !== ri))}
                      >
                        <Trash2 className="size-4" aria-hidden />
                      </button>
                    </div>
                  ))
                ) : (
                  <p className="pt-1.5 text-sm text-muted-foreground">Closed</p>
                )}
                {problems[i] ? <p className="text-xs text-destructive">{problems[i]}</p> : null}
              </div>

              <div className="flex shrink-0 flex-wrap gap-1.5 sm:flex-col sm:items-end">
                {open ? (
                  <button
                    type="button"
                    className={buttonVariants({ variant: "ghost", size: "sm" })}
                    onClick={() => {
                      const last = ranges[ranges.length - 1]!;
                      const idx = TIMES.findIndex((t) => t.value === last.end);
                      const start = TIMES[Math.min(idx + 4, 94)]!.value;
                      const end = TIMES[Math.min(idx + 16, 95)]!.value;
                      setDay(d.day, [...ranges, { start, end }]);
                    }}
                  >
                    <Plus aria-hidden /> Add hours
                  </button>
                ) : null}
                {d.day === 1 && open ? (
                  <button
                    type="button"
                    className={buttonVariants({ variant: "secondary", size: "sm" })}
                    onClick={() => setDraft((x) => ({ ...x, 2: [...ranges], 3: [...ranges], 4: [...ranges], 5: [...ranges] }))}
                  >
                    <CopyCheck aria-hidden /> Copy to Tue–Fri
                  </button>
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>

      {clashes.length && !msg?.clash ? (
        <p role="note" className="rounded-xl bg-hue-amber-soft px-3 py-2 text-sm text-hue-amber">
          Overlaps with {clinicSeries.map((c) => c.label).join(", ")} on {clashes.join(", ")}. A doctor can’t be in two places at once, so change these times before saving.
        </p>
      ) : null}
      {msg?.clash ? (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-hue-amber/30 bg-hue-amber-soft p-3 text-sm"
        >
          <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-background/70 text-hue-amber">
            <TriangleAlert className="size-4" aria-hidden />
          </span>
          <span className="flex flex-col gap-0.5">
            <span className="font-medium text-foreground">Not saved: these hours clash with another place</span>
            <span className="text-muted-foreground">{msg.text}</span>
          </span>
        </div>
      ) : null}
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          className={buttonVariants({ variant: "brand" })}
          disabled={pending || !dirty || invalid}
          onClick={() => void save()}
        >
          {pending ? "Saving…" : "Save hours"}
        </button>
        {slots.length === 0 ? <span className="text-sm text-muted-foreground">Open at least one day.</span> : null}
        {msg && !msg.clash ? (
          <span role="status" className={cn("text-sm", msg.ok ? "text-success" : "text-destructive")}>
            {msg.text}
          </span>
        ) : dirty && !invalid ? (
          <span className="text-sm text-muted-foreground">Unsaved changes</span>
        ) : null}
      </div>

      <section className="flex flex-col gap-3">
        <h3 className="text-sm font-semibold text-foreground">{previewTitle}</h3>
        <WeeklyScheduleView series={[{ id: "own", label: seriesLabel, slots }, ...clinicSeries]} />
      </section>
    </div>
  );
}
