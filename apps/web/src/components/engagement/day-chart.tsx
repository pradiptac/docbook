"use client";

import { useState } from "react";
import { formatDateKey } from "@/lib/format-ist";

export type DayChartSeries = { label: string; className: string; values: (number | null)[] };

/** A round top for the axis: 1, 2, 2.5 or 5 times a power of ten. */
export function niceTop(max: number): number {
  if (max <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(max));
  return [1, 2, 2.5, 5, 10].map((m) => m * p).find((v) => v >= max)!;
}

const num = (n: number) => n.toLocaleString("en-IN", { maximumFractionDigits: 1 });

/**
 * One measure over days, as columns or as lines. Columns start at zero; lines
 * fit their own range. Point at the plot, or focus it and use the arrow keys, to read a day.
 */
export function DayChart({
  days,
  series,
  kind,
  label,
  unit,
  target,
  targetLabel,
}: {
  days: string[];
  series: DayChartSeries[];
  kind: "columns" | "lines";
  /** Names the chart for screen readers. */
  label: string;
  unit: string;
  target?: number;
  targetLabel?: string;
}) {
  const [at, setAt] = useState<number | null>(null);
  const all = series.flatMap((s) => s.values).filter((v): v is number => v != null);
  let lo = 0;
  let hi = niceTop(Math.max(...all, target ?? 0, 0));
  let steps = 2;
  if (kind === "lines" && all.length) {
    const min = Math.min(...all);
    const max = Math.max(...all);
    const step = niceTop((max - min) / 2 || Math.max(max * 0.05, 1));
    lo = Math.max(0, Math.floor(min / step) * step);
    steps = Math.max(1, Math.ceil((max - lo) / step));
    hi = lo + step * steps;
  }
  const y = (v: number) => ((v - lo) / (hi - lo)) * 100;
  const x = (i: number) => ((i + 0.5) / days.length) * 100;
  const ticks = Array.from({ length: steps + 1 }, (_, i) => hi - ((hi - lo) * i) / steps);
  const marks = days.length <= 7 ? days.map((_, i) => i) : [0, Math.floor((days.length - 1) / 2), days.length - 1];
  const move = (by: number) => setAt((i) => Math.min(days.length - 1, Math.max(0, (i ?? days.length - 1) + by)));

  return (
    <figure className="flex flex-col gap-2">
      {series.length > 1 ? (
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
          {series.map((s) => (
            <span key={s.label} className={`inline-flex items-center gap-1.5 ${s.className}`}>
              <span className="h-0.5 w-4 rounded-full bg-current" aria-hidden />
              <span className="text-muted-foreground">{s.label}</span>
            </span>
          ))}
        </div>
      ) : null}
      <div className="flex gap-2">
        <div className="relative h-36 w-10 shrink-0 text-right text-[11px] tabular-nums text-muted-foreground" aria-hidden>
          {ticks.map((v, i) => (
            <span key={v} className="absolute right-0 -translate-y-1/2" style={{ top: `${(i / steps) * 100}%` }}>
              {num(v)}
            </span>
          ))}
        </div>
        <div
          role="img"
          aria-label={label}
          tabIndex={0}
          className="relative h-36 min-w-0 flex-1 rounded-sm outline-offset-4"
          onPointerMove={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            setAt(Math.min(days.length - 1, Math.max(0, Math.floor(((e.clientX - r.left) / r.width) * days.length))));
          }}
          onPointerLeave={() => setAt(null)}
          onBlur={() => setAt(null)}
          onKeyDown={(e) => {
            if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
            e.preventDefault();
            move(e.key === "ArrowLeft" ? -1 : 1);
          }}
        >
          {ticks.map((v, i) => (
            <span key={v} className="absolute inset-x-0 border-t border-border" style={{ top: `${(i / steps) * 100}%` }} aria-hidden />
          ))}
          {at != null ? (
            <span
              className={`absolute inset-y-0 ${kind === "columns" ? "-translate-x-1/2 rounded bg-muted/70" : "border-l border-muted-foreground/50"}`}
              style={{ left: `${x(at)}%`, width: kind === "columns" ? `${100 / days.length}%` : undefined }}
              aria-hidden
            />
          ) : null}
          {kind === "columns"
            ? series[0]!.values.map((v, i) =>
                v ? (
                  <span
                    key={days[i]}
                    className={`absolute bottom-0 max-w-6 -translate-x-1/2 rounded-t bg-current ${series[0]!.className}`}
                    style={{ left: `${x(i)}%`, width: `calc(${100 / days.length}% - 2px)`, height: `${Math.max(1, y(v))}%` }}
                    aria-hidden
                  />
                ) : null,
              )
            : series.map((s) => {
                const pts = s.values.flatMap((v, i) => (v == null ? [] : [{ i, v }]));
                return (
                  <div key={s.label} className={`absolute inset-0 ${s.className}`} aria-hidden>
                    <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible">
                      <polyline
                        points={pts.map((p) => `${x(p.i)},${100 - y(p.v)}`).join(" ")}
                        fill="none"
                        stroke="currentColor"
                        strokeWidth={2}
                        strokeLinejoin="round"
                        strokeLinecap="round"
                        vectorEffect="non-scaling-stroke"
                      />
                    </svg>
                    {pts
                      .filter((p, n) => pts.length <= 14 || n === pts.length - 1 || p.i === at)
                      .map((p) => (
                        <span
                          key={p.i}
                          className="absolute size-2.5 -translate-x-1/2 translate-y-1/2 rounded-full bg-current ring-2 ring-card"
                          style={{ left: `${x(p.i)}%`, bottom: `${y(p.v)}%` }}
                        />
                      ))}
                  </div>
                );
              })}
          {target && target <= hi ? (
            <span className="absolute inset-x-0 border-t-[1.5px] border-dashed border-muted-foreground" style={{ bottom: `${y(target)}%` }} aria-hidden>
              <span className="absolute right-0 bottom-0.5 rounded bg-card/90 px-1 text-[11px] text-muted-foreground">{targetLabel}</span>
            </span>
          ) : null}
          {at != null ? (
            <div
              className="pointer-events-none absolute top-0 z-10 w-max max-w-44 rounded-lg border border-border bg-popover px-2.5 py-1.5 text-xs text-popover-foreground shadow-md"
              style={x(at) > 55 ? { right: `${100 - x(at) + 3}%` } : { left: `${x(at) + 3}%` }}
            >
              <p className="text-muted-foreground">{formatDateKey(days[at]!)}</p>
              {series.map((s) => (
                <p key={s.label} className="font-semibold tabular-nums">
                  {s.values[at] == null ? "–" : `${num(s.values[at]!)} ${unit}`}
                  {series.length > 1 ? <span className="font-normal text-muted-foreground"> {s.label}</span> : null}
                </p>
              ))}
            </div>
          ) : null}
        </div>
      </div>
      <div className="relative ml-12 h-4 text-[11px] tabular-nums text-muted-foreground" aria-hidden>
        {marks.map((i, n) => (
          <span
            key={i}
            className={`absolute ${days.length > 7 && n === 0 ? "" : days.length > 7 && n === marks.length - 1 ? "-translate-x-full" : "-translate-x-1/2"}`}
            style={{ left: days.length > 7 && n === 0 ? 0 : days.length > 7 && n === marks.length - 1 ? "100%" : `${x(i)}%` }}
          >
            {formatDateKey(days[i]!).slice(0, 5)}
          </span>
        ))}
      </div>
      <p className="sr-only" aria-live="polite">
        {at != null ? `${formatDateKey(days[at]!)}: ${series.map((s) => (s.values[at] == null ? "–" : `${series.length > 1 ? `${s.label} ` : ""}${num(s.values[at]!)} ${unit}`)).join(", ")}` : ""}
      </p>
    </figure>
  );
}
