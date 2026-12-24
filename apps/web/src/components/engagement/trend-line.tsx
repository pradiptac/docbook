/** Small trend line with optional dashed target lines (no axes). */
export function TrendLine({
  points,
  lines = [],
  className = "stroke-brand",
  label,
}: {
  points: number[];
  /** Target values drawn as dashed lines, e.g. [130] or [0.4, 4]. */
  lines?: number[];
  className?: string;
  label?: string;
}) {
  if (points.length < 2) return null;
  const w = 160;
  const h = 40;
  const all = [...points, ...lines];
  const lo = Math.min(...all);
  const hi = Math.max(...all);
  const span = hi - lo || 1;
  const y = (v: number) => h - 4 - ((v - lo) / span) * (h - 8);
  const x = (i: number) => (i / (points.length - 1)) * w;
  const d = points
    .map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`)
    .join(" ");
  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      className="h-10 w-full"
      preserveAspectRatio="none"
      role="img"
      aria-label={label ?? "Trend"}
    >
      {lines.map((v) => (
        <line
          key={v}
          x1={0}
          x2={w}
          y1={y(v)}
          y2={y(v)}
          className="stroke-muted-foreground/40"
          strokeDasharray="3 3"
          strokeWidth={1}
        />
      ))}
      <polyline
        points={d}
        fill="none"
        className={className}
        strokeWidth={2}
        strokeLinejoin="round"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
      <circle
        cx={x(points.length - 1)}
        cy={y(points.at(-1)!)}
        r={2.5}
        className={`fill-background ${className}`}
        strokeWidth={2}
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}
