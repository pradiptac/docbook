import { formatDateKey } from "@/lib/format-ist";

export type GrowthCurve = { p: number; points: [number, number][] };
export type GrowthChartPoint = {
  on: string;
  months: number;
  value: number;
  percentile: number;
  source: string;
};

const W = 640;
const H = 300;
const PAD = { top: 14, right: 40, bottom: 34, left: 44 };

/** 3 → "3rd", 5.9 → "6th". */
export function ordinal(n: number) {
  const r = Math.round(n);
  const t = r % 100;
  const suffix =
    t >= 11 && t <= 13
      ? "th"
      : r % 10 === 1
        ? "st"
        : r % 10 === 2
          ? "nd"
          : r % 10 === 3
            ? "rd"
            : "th";
  return `${r}${suffix}`;
}

function niceStep(range: number) {
  const raw = range / 6;
  const pow = Math.pow(10, Math.floor(Math.log10(raw)));
  const n = raw / pow;
  return (n < 1.5 ? 1 : n < 3 ? 2 : n < 7 ? 5 : 10) * pow;
}

function ageTick(m: number) {
  if (m === 0) return "Birth";
  if (m < 24) return `${m}m`;
  return `${m / 12}y`;
}

/**
 * WHO percentile chart: shaded bands between the 3rd–97th and 15th–85th
 * lines, the median drawn darker, and the child's readings on top. Readings
 * from a doctor are drawn as squares.
 */
export function GrowthChart({
  curves,
  points,
  window,
  unit,
  label,
}: {
  curves: GrowthCurve[];
  points: GrowthChartPoint[];
  window: [number, number];
  unit: string;
  label: string;
}) {
  const [from, to] = window;
  const inWindow = points.filter(
    (p) => p.months >= from - 0.5 && p.months <= to + 0.5,
  );
  const all = curves
    .flatMap((c) => c.points.map((p) => p[1]))
    .concat(inWindow.map((p) => p.value));
  const step = niceStep(Math.max(...all) - Math.min(...all));
  const yMin = Math.floor(Math.min(...all) / step) * step;
  const yMax = Math.ceil(Math.max(...all) / step) * step;
  const x = (m: number) =>
    PAD.left + ((m - from) / (to - from)) * (W - PAD.left - PAD.right);
  const y = (v: number) =>
    PAD.top + (1 - (v - yMin) / (yMax - yMin)) * (H - PAD.top - PAD.bottom);
  const line = (pts: [number, number][]) =>
    pts
      .map(
        ([m, v], i) => `${i ? "L" : "M"}${x(m).toFixed(1)},${y(v).toFixed(1)}`,
      )
      .join("");
  const band = (lo: GrowthCurve, hi: GrowthCurve) =>
    `${line(hi.points)}L${[...lo.points]
      .reverse()
      .map(([m, v]) => `${x(m).toFixed(1)},${y(v).toFixed(1)}`)
      .join("L")}Z`;
  const byP = new Map(curves.map((c) => [c.p, c]));
  const xStep = to - from <= 24 ? 3 : to - from <= 60 ? 12 : 24;
  const xTicks: number[] = [];
  for (let m = from; m <= to; m += xStep) xTicks.push(m);
  const yTicks: number[] = [];
  for (let v = yMin; v <= yMax + 1e-9; v += step)
    yTicks.push(Math.round(v * 100) / 100);
  const child = inWindow.map((p) => [p.months, p.value] as [number, number]);

  return (
    <figure className="flex flex-col gap-2">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={`${label} chart against WHO growth curves`}
        className="h-auto w-full"
      >
        {yTicks.map((v) => (
          <g key={`y${v}`}>
            <line
              x1={PAD.left}
              x2={W - PAD.right}
              y1={y(v)}
              y2={y(v)}
              className="stroke-border"
              strokeWidth={1}
            />
            <text
              x={PAD.left - 6}
              y={y(v) + 4}
              textAnchor="end"
              className="fill-muted-foreground text-[11px] tabular-nums"
            >
              {v}
            </text>
          </g>
        ))}
        {xTicks.map((m) => (
          <text
            key={`x${m}`}
            x={x(m)}
            y={H - 12}
            textAnchor="middle"
            className="fill-muted-foreground text-[11px]"
          >
            {ageTick(m)}
          </text>
        ))}
        {byP.get(3) && byP.get(97) ? (
          <path
            d={band(byP.get(3)!, byP.get(97)!)}
            className="fill-hue-teal-soft"
            opacity={0.55}
          />
        ) : null}
        {byP.get(15) && byP.get(85) ? (
          <path
            d={band(byP.get(15)!, byP.get(85)!)}
            className="fill-hue-teal-soft"
          />
        ) : null}
        {curves.map((c) => (
          <g key={c.p}>
            <path
              d={line(c.points)}
              fill="none"
              className={c.p === 50 ? "stroke-hue-teal" : "stroke-hue-teal/50"}
              strokeWidth={c.p === 50 ? 1.75 : 1}
              strokeDasharray={c.p === 3 || c.p === 97 ? "4 3" : undefined}
            />
            <text
              x={W - PAD.right + 4}
              y={y(c.points[c.points.length - 1]![1]) + 4}
              className="fill-muted-foreground text-[10px] tabular-nums"
            >
              {ordinal(c.p)}
            </text>
          </g>
        ))}
        {child.length > 1 ? (
          <path
            d={line(child)}
            fill="none"
            className="stroke-hue-peach"
            strokeWidth={2}
          />
        ) : null}
        {inWindow.map((p) =>
          p.source === "doctor" ? (
            <rect
              key={`${p.on}-${p.value}`}
              x={x(p.months) - 4.5}
              y={y(p.value) - 4.5}
              width={9}
              height={9}
              rx={2}
              className="fill-hue-lavender stroke-background"
              strokeWidth={1.5}
            >
              <title>{`${formatDateKey(p.on)}: ${p.value} ${unit} (about ${ordinal(p.percentile)} percentile), from the doctor`}</title>
            </rect>
          ) : (
            <circle
              key={`${p.on}-${p.value}`}
              cx={x(p.months)}
              cy={y(p.value)}
              r={5}
              className="fill-hue-peach stroke-background"
              strokeWidth={1.5}
            >
              <title>{`${formatDateKey(p.on)}: ${p.value} ${unit} (about ${ordinal(p.percentile)} percentile)`}</title>
            </circle>
          ),
        )}
      </svg>
      <figcaption className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-0.5 w-4 rounded bg-hue-teal" aria-hidden /> WHO
          middle line (50th)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="size-3 rounded-sm bg-hue-teal-soft" aria-hidden />{" "}
          Usual range (3rd–97th)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2.5 rounded-full bg-hue-peach" aria-hidden />{" "}
          Home reading
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm bg-hue-lavender" aria-hidden />{" "}
          Doctor reading
        </span>
      </figcaption>
    </figure>
  );
}
