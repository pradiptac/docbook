import type { LucideIcon } from "lucide-react";
import { TrendingDown, TrendingUp } from "lucide-react";
import { HUE_TILE, hueFor, type Hue } from "@/lib/hues";
import { cn } from "@/lib/utils";
import { formatDateKey } from "@/lib/format-ist";

/** Compact KPI card with an optional change vs the previous period. */
export function StatCard({
  label,
  value,
  hint,
  change,
  icon: Icon,
  tone,
  invert = false,
}: {
  /** Colour of the icon tile. */
  tone?: Hue;
  label: string;
  value: string | number;
  hint?: string;
  change?: number | null;
  icon?: LucideIcon;
  /** Lower is better (e.g. no-show rate). */
  invert?: boolean;
}) {
  const good = change == null ? null : invert ? change <= 0 : change >= 0;
  return (
    <div className="uv-panel flex items-center gap-3 p-4">
      {Icon ? (
        <span className={cn("inline-flex size-11 shrink-0 items-center justify-center rounded-xl", HUE_TILE[tone ?? hueFor(label)])}>
          <Icon className="size-5" aria-hidden />
        </span>
      ) : null}
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="text-xs font-medium text-muted-foreground">{label}</span>
        <span className="text-2xl font-semibold tabular-nums tracking-tight">{value}</span>
        {change != null || hint ? (
          <span className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
            {change != null ? (
              <span
                className={`inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 font-medium ${
                  good ? "bg-brand-soft text-brand" : "bg-warning-soft text-warning"
                }`}
              >
                {change >= 0 ? <TrendingUp className="size-3" aria-hidden /> : <TrendingDown className="size-3" aria-hidden />}
                {change > 0 ? "+" : ""}
                {change}%
              </span>
            ) : null}
            {hint}
          </span>
        ) : null}
      </div>
    </div>
  );
}

/** Small column chart (no axes) for daily counts. */
export function MiniBars({
  data,
  label,
  format = (n: number) => String(n),
}: {
  data: { date: string; value: number }[];
  label: string;
  format?: (n: number) => string;
}) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <figure className="flex flex-col gap-2">
      <div className="flex h-24 items-end gap-[3px]" role="img" aria-label={label}>
        {data.map((d) => (
          <div key={d.date} className="group relative flex h-full flex-1 items-end">
            <div
              className="w-full rounded-t-[3px] bg-brand/80 transition-colors group-hover:bg-brand"
              style={{ height: `${Math.max(d.value ? 6 : 2, (d.value / max) * 100)}%`, opacity: d.value ? 1 : 0.25 }}
            />
            <span className="pointer-events-none absolute -top-7 left-1/2 z-10 hidden -translate-x-1/2 whitespace-nowrap rounded-md bg-foreground px-1.5 py-0.5 text-[10px] text-background group-hover:block">
              {formatDateKey(d.date)} · {format(d.value)}
            </span>
          </div>
        ))}
      </div>
      <figcaption className="flex justify-between text-[10px] text-muted-foreground">
        <span>{dayMonth(data[0]?.date)}</span>
        <span>{label}</span>
        <span>{dayMonth(data.at(-1)?.date)}</span>
      </figcaption>
    </figure>
  );
}

/** "2026-12-24" → "24/12" */
function dayMonth(iso: string | undefined) {
  return iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}` : "";
}

/** Circular score (0–100). */
export function ScoreRing({ value, size = 88 }: { value: number; size?: number }) {
  const r = 34;
  const c = 2 * Math.PI * r;
  return (
    <span className="relative grid place-items-center" style={{ width: size, height: size }}>
      <svg viewBox="0 0 80 80" className="absolute inset-0 -rotate-90" aria-hidden>
        <circle cx="40" cy="40" r={r} fill="none" strokeWidth="8" className="stroke-muted" />
        <circle
          cx="40"
          cy="40"
          r={r}
          fill="none"
          strokeWidth="8"
          strokeLinecap="round"
          className="stroke-brand"
          strokeDasharray={c}
          strokeDashoffset={c - (c * value) / 100}
        />
      </svg>
      <span className="text-lg font-semibold tabular-nums">{value}%</span>
    </span>
  );
}

export const inr = (paise: number) => `₹${Math.round(paise / 100).toLocaleString("en-IN")}`;
