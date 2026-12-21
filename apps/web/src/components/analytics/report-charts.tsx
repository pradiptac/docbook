import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { HUE_BAR, HUE_TILE, hueAt, type Hue } from "@/lib/hues";

const nf = new Intl.NumberFormat("en-IN");
const fmtDay = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });

/**
 * Visitors (area), page views (line) and bookings (bars) per day, on one
 * calm grid. Pure SVG, so it renders on the server and prints.
 */
export function TrendChart({
  series,
}: {
  series: Array<{ date: string; views: number; visitors: number; bookings: number }>;
}) {
  const W = 760;
  const H = 220;
  const P = { l: 36, r: 12, t: 12, b: 26 };
  const n = Math.max(series.length, 1);
  const max = Math.max(4, ...series.map((d) => Math.max(d.views, d.visitors)));
  const maxB = Math.max(2, ...series.map((d) => d.bookings));
  const x = (i: number) => P.l + (n === 1 ? (W - P.l - P.r) / 2 : (i * (W - P.l - P.r)) / (n - 1));
  const y = (v: number) => P.t + (H - P.t - P.b) * (1 - v / max);
  const yb = (v: number) => (H - P.b) - ((H - P.t - P.b) * 0.45 * v) / maxB;
  const line = (k: "views" | "visitors") => series.map((d, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(d[k]).toFixed(1)}`).join(" ");
  const area = `${line("visitors")} L${x(n - 1).toFixed(1)},${H - P.b} L${x(0).toFixed(1)},${H - P.b} Z`;
  const ticks = [0, 0.5, 1].map((f) => Math.round(max * f));
  const every = Math.max(1, Math.ceil(n / 8));
  const bw = Math.max(2, Math.min(14, ((W - P.l - P.r) / n) * 0.5));
  const totals = series.reduce((a, d) => ({ v: a.v + d.views, u: a.u + d.visitors, b: a.b + d.bookings }), { v: 0, u: 0, b: 0 });
  return (
    <figure className="flex flex-col gap-3">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="h-56 w-full"
        role="img"
        aria-label={`${nf.format(totals.u)} visitors, ${nf.format(totals.v)} page views and ${nf.format(totals.b)} bookings over ${series.length} days`}
      >
        <defs>
          <linearGradient id="trend-fill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="var(--hue-teal)" stopOpacity="0.28" />
            <stop offset="1" stopColor="var(--hue-teal)" stopOpacity="0.02" />
          </linearGradient>
        </defs>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={P.l} x2={W - P.r} y1={y(t)} y2={y(t)} stroke="currentColor" strokeOpacity="0.08" />
            <text x={P.l - 6} y={y(t) + 4} textAnchor="end" className="fill-muted-foreground font-mono text-[10px]">
              {nf.format(t)}
            </text>
          </g>
        ))}
        {series.map((d, i) =>
          d.bookings ? (
            <rect key={`b${d.date}`} x={x(i) - bw / 2} y={yb(d.bookings)} width={bw} height={H - P.b - yb(d.bookings)} rx={2} fill="var(--hue-peach)" fillOpacity="0.75">
              <title>{`${fmtDay(d.date)}: ${d.bookings} bookings`}</title>
            </rect>
          ) : null,
        )}
        <path d={area} fill="url(#trend-fill)" />
        <path d={line("visitors")} fill="none" stroke="var(--hue-teal)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
        <path d={line("views")} fill="none" stroke="var(--hue-sky)" strokeWidth="1.5" strokeDasharray="4 4" strokeLinejoin="round" />
        {series.map((d, i) => (
          <circle key={`p${d.date}`} cx={x(i)} cy={y(d.visitors)} r={n > 40 ? 0 : 2.5} fill="var(--hue-teal)">
            <title>{`${fmtDay(d.date)}: ${d.visitors} visitors, ${d.views} page views, ${d.bookings} bookings`}</title>
          </circle>
        ))}
        {series.map((d, i) =>
          i % every === 0 || i === n - 1 ? (
            <text key={`t${d.date}`} x={x(i)} y={H - 8} textAnchor="middle" className="fill-muted-foreground font-mono text-[10px]">
              {fmtDay(d.date)}
            </text>
          ) : null,
        )}
      </svg>
      <figcaption className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted-foreground">
        <Legend color="var(--hue-teal)">Visitors</Legend>
        <Legend color="var(--hue-sky)" dashed>
          Page views
        </Legend>
        <Legend color="var(--hue-peach)">Bookings</Legend>
      </figcaption>
    </figure>
  );
}

function Legend({ color, dashed, children }: { color: string; dashed?: boolean; children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span aria-hidden className={cn("h-0.5 w-4 rounded-full", dashed && "border-t-2 border-dashed bg-transparent")} style={dashed ? { borderColor: color } : { background: color }} />
      {children}
    </span>
  );
}

/** A ranked list with a thin bar per row: pages, sources, cities. */
export function BarList({
  items,
  hue,
  empty = "Nothing yet",
  format,
  href,
}: {
  items: Array<{ key: string; count: number; note?: string }>;
  hue?: Hue;
  empty?: string;
  format?: (n: number) => string;
  href?: (key: string) => string | null;
}) {
  if (!items.length) return <p className="py-6 text-center text-sm text-muted-foreground">{empty}</p>;
  const max = Math.max(...items.map((i) => i.count), 1);
  const total = items.reduce((a, i) => a + i.count, 0);
  return (
    <ul className="flex flex-col gap-1.5">
      {items.map((it, i) => {
        const h = hue ?? hueAt(i);
        const link = href?.(it.key) ?? null;
        const label = link ? (
          <a href={link} className="truncate hover:underline" target="_blank" rel="noreferrer">
            {it.key}
          </a>
        ) : (
          <span className="truncate">{it.key}</span>
        );
        return (
          <li key={it.key} className="relative flex h-8 items-center justify-between gap-3 overflow-hidden rounded-lg px-2.5 text-sm">
            <span aria-hidden className={cn("absolute inset-y-0 left-0 rounded-lg opacity-15", HUE_BAR[h])} style={{ width: `${Math.max(3, (it.count / max) * 100)}%` }} />
            <span className="relative flex min-w-0 items-center gap-2">
              <span aria-hidden className={cn("size-2 shrink-0 rounded-full", HUE_BAR[h])} />
              {label}
              {it.note ? <span className="shrink-0 text-xs text-muted-foreground">{it.note}</span> : null}
            </span>
            <span className="relative shrink-0 font-mono text-xs tabular-nums text-muted-foreground">
              {format ? format(it.count) : nf.format(it.count)}
              <span className="ml-2 text-foreground/40">{total ? Math.round((it.count / total) * 100) : 0}%</span>
            </span>
          </li>
        );
      })}
    </ul>
  );
}

/** Steps from visitor to booking, each with the share that made it from the step before. */
export function Funnel({ steps }: { steps: Array<{ key: string; count: number }> }) {
  const first = Math.max(steps[0]?.count ?? 0, 1);
  return (
    <ol className="flex flex-col gap-2">
      {steps.map((s, i) => {
        const prev = i ? steps[i - 1]!.count : s.count;
        const rate = i && prev ? Math.round((s.count / prev) * 100) : null;
        const h = hueAt(i);
        return (
          <li key={s.key} className="grid grid-cols-[8.5rem_1fr_4.5rem] items-center gap-3 text-sm">
            <span className="flex items-center gap-2 truncate">
              <span className={cn("inline-flex size-5 items-center justify-center rounded-full text-[11px] font-semibold", HUE_TILE[h])}>{i + 1}</span>
              {s.key}
            </span>
            <span className="h-6 overflow-hidden rounded-md bg-foreground/[.05]">
              <span className={cn("block h-full rounded-md", HUE_BAR[h])} style={{ width: `${Math.max(2, (s.count / first) * 100)}%`, opacity: 0.8 }} />
            </span>
            <span className="text-right font-mono text-xs tabular-nums">
              {nf.format(s.count)}
              {rate !== null ? <span className="block text-muted-foreground">{rate}%</span> : null}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/** Stacked share bar (devices, modality) with a coloured legend. */
export function ShareBar({ items }: { items: Array<{ key: string; count: number }> }) {
  const total = items.reduce((a, i) => a + i.count, 0);
  if (!total) return <p className="py-6 text-center text-sm text-muted-foreground">Nothing yet</p>;
  return (
    <div className="flex flex-col gap-3">
      <div className="flex h-3 overflow-hidden rounded-full bg-foreground/[.05]">
        {items.map((it, i) => (
          <span key={it.key} className={cn("h-full", HUE_BAR[hueAt(i)])} style={{ width: `${(it.count / total) * 100}%` }} title={`${it.key}: ${it.count}`} />
        ))}
      </div>
      <ul className="flex flex-wrap gap-x-4 gap-y-1.5 text-sm">
        {items.map((it, i) => (
          <li key={it.key} className="inline-flex items-center gap-1.5">
            <span aria-hidden className={cn("size-2 rounded-full", HUE_BAR[hueAt(i)])} />
            <span className="capitalize">{it.key.toLowerCase().replace(/_/g, " ")}</span>
            <span className="font-mono text-xs tabular-nums text-muted-foreground">{Math.round((it.count / total) * 100)}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
