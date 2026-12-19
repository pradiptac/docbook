"use client";

import { useEffect, useMemo, useState } from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

export type SlotPickerLabels = {
  loading: string;
  none: string;
  error: string;
  morning: string;
  afternoon: string;
  evening: string;
};

const DAYS = 14;

function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

function dayLabel(iso: string, locale: string) {
  const d = new Date(`${iso}T00:00:00+05:30`);
  return {
    wd: d.toLocaleDateString(locale, { weekday: "short", timeZone: "Asia/Kolkata" }),
    day: d.toLocaleDateString(locale, { day: "numeric", timeZone: "Asia/Kolkata" }),
    mon: d.toLocaleDateString(locale, { month: "short", timeZone: "Asia/Kolkata" }),
  };
}

function timeLabel(iso: string, locale: string) {
  return new Date(iso).toLocaleTimeString(locale, { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });
}

function istHour(iso: string): number {
  return new Date(new Date(iso).getTime() + 5.5 * 3_600_000).getUTCHours();
}

/**
 * Date strip (next 14 days) and the free slots for moving one visit, grouped
 * into morning / afternoon / evening. Slots come from the visit's own doctor
 * and place, so the choice can never be somewhere else.
 */
export function SlotPicker({
  appointmentId,
  today,
  initialDate,
  value,
  onChange,
  labels,
  locale = "en-IN",
}: {
  appointmentId: string;
  /** Today in IST (YYYY-MM-DD), from the server. */
  today: string;
  initialDate?: string;
  value: string | null;
  onChange: (startsAt: string | null) => void;
  labels: SlotPickerLabels;
  locale?: string;
}) {
  const dates = useMemo(() => Array.from({ length: DAYS }, (_, i) => addDays(today, i)), [today]);
  const [date, setDate] = useState(initialDate && dates.includes(initialDate) ? initialDate : dates[0]);
  const [state, setState] = useState<{ date: string; slots: string[] | null; failed: boolean }>({
    date: "",
    slots: null,
    failed: false,
  });

  useEffect(() => {
    let live = true;
    fetch(`/api/v1/appointments/${encodeURIComponent(appointmentId)}/change-slots?date=${date}`)
      .then(async (r) => {
        const j = (await r.json().catch(() => null)) as { slots?: { startsAt: string }[] } | null;
        if (!live) return;
        setState({ date, slots: r.ok ? (j?.slots ?? []).map((s) => s.startsAt) : [], failed: !r.ok });
      })
      .catch(() => live && setState({ date, slots: [], failed: true }));
    return () => {
      live = false;
    };
  }, [appointmentId, date]);

  const loading = state.date !== date;
  const groups = useMemo(() => {
    const g: { key: keyof SlotPickerLabels; slots: string[] }[] = [
      { key: "morning", slots: [] },
      { key: "afternoon", slots: [] },
      { key: "evening", slots: [] },
    ];
    for (const s of state.slots ?? []) {
      const h = istHour(s);
      g[h < 12 ? 0 : h < 17 ? 1 : 2].slots.push(s);
    }
    return g.filter((x) => x.slots.length);
  }, [state.slots]);

  return (
    <div className="flex flex-col gap-3">
      <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1" role="listbox" aria-label="Date">
        {dates.map((d) => {
          const l = dayLabel(d, locale);
          const on = d === date;
          return (
            <button
              key={d}
              type="button"
              role="option"
              aria-selected={on}
              onClick={() => {
                setDate(d);
                onChange(null);
              }}
              className={cn(
                "flex w-14 shrink-0 flex-col items-center rounded-xl border px-1 py-1.5 text-xs transition",
                on ? "border-brand bg-brand text-on-brand" : "border-border bg-background hover:border-brand/50",
              )}
            >
              <span className={cn(on ? "text-on-brand/80" : "text-muted-foreground")}>{l.wd}</span>
              <span className="text-base font-semibold leading-tight">{l.day}</span>
              <span className={cn(on ? "text-on-brand/80" : "text-muted-foreground")}>{l.mon}</span>
            </button>
          );
        })}
      </div>

      <div className="min-h-24">
        {loading ? (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" aria-hidden /> {labels.loading}
          </p>
        ) : state.failed ? (
          <p className="text-sm text-destructive">{labels.error}</p>
        ) : groups.length === 0 ? (
          <p className="rounded-xl border border-dashed px-3 py-4 text-center text-sm text-muted-foreground">{labels.none}</p>
        ) : (
          <div className="flex flex-col gap-2.5">
            {groups.map((g) => (
              <div key={g.key}>
                <p className="mb-1 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">{labels[g.key]}</p>
                <div className="flex flex-wrap gap-1.5">
                  {g.slots.map((s) => (
                    <button
                      key={s}
                      type="button"
                      aria-pressed={value === s}
                      onClick={() => onChange(s)}
                      className={cn(
                        "h-8 rounded-full border px-3 text-xs font-medium transition",
                        value === s ? "border-brand bg-brand text-on-brand" : "border-border hover:border-brand hover:text-brand",
                      )}
                    >
                      {timeLabel(s, locale)}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
