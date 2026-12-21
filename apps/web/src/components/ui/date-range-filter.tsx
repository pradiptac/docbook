"use client";

import { useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { CalendarRange } from "lucide-react";
import { RANGE_PRESETS, type RangePreset } from "@/lib/date-range";
import { buttonVariants } from "@/components/ui/button";

const field =
  "h-9 rounded-[10px] border border-border bg-card px-3 text-sm text-foreground outline-none transition-colors focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30";

/**
 * Preset dropdown plus From/To dates. Writes `range`, `from` and `to` to the
 * URL so the server page re-renders for the chosen period.
 */
export function DateRangeFilter({
  preset,
  fromDay,
  toDay,
  maxDay,
}: {
  preset: RangePreset;
  fromDay: string;
  toDay: string;
  /** Latest day that can be picked (today, IST). */
  maxDay: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [mode, setMode] = useState<RangePreset>(preset);
  const [from, setFrom] = useState(fromDay);
  const [to, setTo] = useState(toDay);

  function go(next: Record<string, string | null>) {
    const q = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(next)) {
      if (v == null) q.delete(k);
      else q.set(k, v);
    }
    router.push(`${pathname}?${q.toString()}`, { scroll: false });
  }

  return (
    <form
      className="flex flex-wrap items-end gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        go({ range: "custom", from, to });
      }}
    >
      <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <CalendarRange className="size-3.5 text-hue-sky" aria-hidden />
          Period
        </span>
        <select
          className={field}
          value={mode}
          onChange={(e) => {
            const v = e.target.value as RangePreset;
            setMode(v);
            if (v !== "custom") go({ range: v, from: null, to: null });
          }}
        >
          {RANGE_PRESETS.map((p) => (
            <option key={p.value} value={p.value}>
              {p.label}
            </option>
          ))}
        </select>
      </label>
      {mode === "custom" ? (
        <>
          <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
            From
            <input
              type="date"
              required
              className={field}
              value={from}
              max={to || maxDay}
              onChange={(e) => setFrom(e.target.value)}
            />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
            To
            <input
              type="date"
              required
              className={field}
              value={to}
              min={from}
              max={maxDay}
              onChange={(e) => setTo(e.target.value)}
            />
          </label>
          <button type="submit" className={buttonVariants({ variant: "brand", size: "sm", className: "h-9" })}>
            Apply
          </button>
        </>
      ) : null}
    </form>
  );
}
