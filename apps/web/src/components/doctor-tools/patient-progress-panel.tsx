import {
  Activity,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Frown,
  Meh,
  NotebookPen,
  Pill,
  Smile,
  TrendingUp,
} from "lucide-react";
import type { PatientProgress, ProgressSeries } from "@docbook/business-logic";

const ddmm = (iso: string) => {
  const d = new Date(iso);
  const p = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(d);
  return p;
};
const ddmmShort = (iso: string) =>
  ddmm(iso.length === 10 ? `${iso}T06:30:00Z` : iso).slice(0, 5);

// Colour says better or worse; the arrow says which way the number moved.
const TREND = {
  better: { tone: "bg-hue-mint-soft text-hue-mint", label: "Better" },
  worse: { tone: "bg-hue-rose-soft text-hue-rose", label: "Worse" },
  steady: { tone: "bg-muted text-muted-foreground", label: "Steady" },
} as const;

const SERIES_TONE: Record<
  ProgressSeries["type"],
  { stroke: string; soft: string; text: string }
> = {
  bp: {
    stroke: "var(--color-hue-rose, #e11d48)",
    soft: "bg-hue-rose-soft",
    text: "text-hue-rose",
  },
  sugar: {
    stroke: "var(--color-hue-amber, #d97706)",
    soft: "bg-hue-amber-soft",
    text: "text-hue-amber",
  },
  weight: {
    stroke: "var(--color-hue-sky, #0284c7)",
    soft: "bg-hue-sky-soft",
    text: "text-hue-sky",
  },
  pulse: {
    stroke: "var(--color-hue-lavender, #7c3aed)",
    soft: "bg-hue-lavender-soft",
    text: "text-hue-lavender",
  },
  spo2: {
    stroke: "var(--color-hue-teal, #0d9488)",
    soft: "bg-hue-teal-soft",
    text: "text-hue-teal",
  },
};

/** A small line over time; visit readings are drawn as rings, home readings as dots. */
function Spark({ s }: { s: ProgressSeries }) {
  const W = 240;
  const H = 64;
  const pad = 6;
  const vals = s.points.flatMap((p) =>
    p.value2 != null ? [p.value, p.value2] : [p.value],
  );
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const span = max - min || 1;
  const t0 = new Date(s.points[0]!.at).getTime();
  const t1 = new Date(s.points.at(-1)!.at).getTime();
  const x = (at: string) =>
    t1 === t0
      ? W / 2
      : pad + ((new Date(at).getTime() - t0) / (t1 - t0)) * (W - pad * 2);
  const y = (v: number) => H - pad - ((v - min) / span) * (H - pad * 2);
  const line = (pick: (p: ProgressSeries["points"][number]) => number | null) =>
    s.points
      .filter((p) => pick(p) != null)
      .map(
        (p, i) =>
          `${i ? "L" : "M"}${x(p.at).toFixed(1)},${y(pick(p)!).toFixed(1)}`,
      )
      .join(" ");
  const tone = SERIES_TONE[s.type].stroke;
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="h-16 w-full"
      role="img"
      aria-label={`${s.label} over time`}
    >
      <line
        x1={pad}
        x2={W - pad}
        y1={H - pad}
        y2={H - pad}
        className="stroke-border"
        strokeWidth={1}
      />
      <line
        x1={pad}
        x2={W - pad}
        y1={pad}
        y2={pad}
        className="stroke-border"
        strokeDasharray="2 4"
        strokeWidth={1}
      />
      {s.points.length > 1 ? (
        <path
          d={line((p) => p.value)}
          fill="none"
          stroke={tone}
          strokeWidth={2}
          strokeLinejoin="round"
        />
      ) : null}
      {s.type === "bp" && s.points.length > 1 ? (
        <path
          d={line((p) => p.value2)}
          fill="none"
          stroke={tone}
          strokeOpacity={0.45}
          strokeWidth={1.5}
          strokeDasharray="4 3"
        />
      ) : null}
      {s.points.map((p, i) =>
        p.source === "visit" ? (
          <circle
            key={i}
            cx={x(p.at)}
            cy={y(p.value)}
            r={3.5}
            fill="var(--color-card, #fff)"
            stroke={tone}
            strokeWidth={2}
          />
        ) : (
          <circle key={i} cx={x(p.at)} cy={y(p.value)} r={2.5} fill={tone} />
        ),
      )}
    </svg>
  );
}

function TrendArrow({
  change,
  trend,
}: {
  change: number | null;
  trend: keyof typeof TREND;
}) {
  if (trend === "steady" || !change)
    return <ArrowRight className="size-3.5" aria-hidden />;
  return change > 0 ? (
    <ArrowUpRight className="size-3.5" aria-hidden />
  ) : (
    <ArrowDownRight className="size-3.5" aria-hidden />
  );
}

function SeriesCard({ s }: { s: ProgressSeries }) {
  const t = s.trend ? TREND[s.trend] : null;
  const tone = SERIES_TONE[s.type];
  const latest =
    s.latest == null
      ? "–"
      : s.type === "bp"
        ? `${s.latest}/${s.latest2 ?? "?"}`
        : String(s.latest);
  return (
    <li className="flex flex-col gap-2 rounded-xl border border-border p-3">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <span
            className={`grid size-8 place-items-center rounded-lg ${tone.soft} ${tone.text}`}
          >
            <Activity className="size-4" aria-hidden />
          </span>
          <div>
            <p className="text-xs text-muted-foreground">{s.label}</p>
            <p className="text-lg font-semibold tabular-nums leading-tight">
              {latest}{" "}
              <span className="text-xs font-normal text-muted-foreground">
                {s.unit}
              </span>
            </p>
          </div>
        </div>
        {t ? (
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${t.tone}`}
          >
            <TrendArrow change={s.change} trend={s.trend!} />
            {t.label}
          </span>
        ) : null}
      </div>
      <Spark s={s} />
      <p className="text-xs text-muted-foreground">
        {s.points.length} reading{s.points.length === 1 ? "" : "s"} since{" "}
        {ddmm(s.points[0]!.at)}
        {s.change != null && s.change !== 0
          ? ` · ${s.change > 0 ? "+" : ""}${s.change} ${s.unit}`
          : ""}
      </p>
      {s.goal ? <p className="text-xs font-medium">{s.goal}</p> : null}
    </li>
  );
}

const barTone = (pct: number | null) =>
  pct == null
    ? "bg-muted"
    : pct >= 80
      ? "bg-hue-mint"
      : pct >= 50
        ? "bg-hue-amber"
        : "bg-hue-rose";

const FEEL = {
  better: {
    icon: Smile,
    tone: "bg-hue-mint-soft text-hue-mint",
    label: "Better",
  },
  same: { icon: Meh, tone: "bg-hue-amber-soft text-hue-amber", label: "Same" },
  worse: {
    icon: Frown,
    tone: "bg-hue-rose-soft text-hue-rose",
    label: "Worse",
  },
} as const;

/** The doctor's view of how a patient is doing between visits. */
export function PatientProgressPanel({
  progress,
}: {
  progress: PatientProgress;
}) {
  const empty =
    !progress.series.length &&
    !progress.adherence &&
    !progress.feelings.length &&
    !progress.diary;
  return (
    <section
      className="uv-panel flex flex-col gap-4 p-4 sm:p-5"
      aria-labelledby="progress-h"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg bg-hue-mint-soft text-hue-mint">
            <TrendingUp className="size-4" aria-hidden />
          </span>
          <div>
            <h2 id="progress-h" className="font-semibold">
              Progress
            </h2>
            <p className="text-xs text-muted-foreground">
              {progress.since
                ? `Your patient since ${ddmm(progress.since)} · ${progress.visits} visit${progress.visits === 1 ? "" : "s"}`
                : "No completed visit yet"}
            </p>
          </div>
        </div>
        {progress.series.length ? (
          <p className="flex items-center gap-3 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1">
              <span
                className="size-2 rounded-full bg-foreground/70"
                aria-hidden
              />{" "}
              Home reading
            </span>
            <span className="inline-flex items-center gap-1">
              <span
                className="size-2.5 rounded-full border-2 border-foreground/70"
                aria-hidden
              />{" "}
              At a visit
            </span>
          </p>
        ) : null}
      </div>

      {empty ? (
        <p className="text-sm text-muted-foreground">
          Nothing to show yet. Readings, medicine taps and diary entries appear
          here as the patient logs them.
        </p>
      ) : null}

      {progress.series.length ? (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {progress.series.map((s) => (
            <SeriesCard key={s.type} s={s} />
          ))}
        </ul>
      ) : null}

      {progress.adherence || progress.diary || progress.feelings.length ? (
        <div className="grid gap-3 lg:grid-cols-3">
          {progress.adherence ? (
            <div className="flex flex-col gap-2 rounded-xl border border-border p-3">
              <p className="inline-flex items-center gap-2 text-sm font-semibold">
                <Pill className="size-4 text-hue-peach" aria-hidden />
                Your medicines, taken
                {progress.adherence.pct30 != null ? (
                  <span className="font-normal text-muted-foreground">
                    · {progress.adherence.pct30}% in 30 days
                  </span>
                ) : null}
              </p>
              <div
                className="flex h-24 items-end gap-1.5"
                role="img"
                aria-label="Doses taken each week, last 8 weeks"
              >
                {progress.adherence.weeks.map((w) => (
                  <div
                    key={w.start}
                    className="flex flex-1 flex-col items-center gap-1"
                  >
                    <span className="text-[10px] tabular-nums text-muted-foreground">
                      {w.pct == null ? "" : `${w.pct}`}
                    </span>
                    <span
                      className={`w-full rounded-t ${barTone(w.pct)}`}
                      style={{
                        height: `${Math.max(4, ((w.pct ?? 0) / 100) * 64)}px`,
                      }}
                    />
                  </div>
                ))}
              </div>
              <p className="flex justify-between text-[10px] text-muted-foreground">
                <span>{ddmmShort(progress.adherence.weeks[0]!.start)}</span>
                <span>This week</span>
              </p>
            </div>
          ) : null}

          {progress.diary ? (
            <div className="flex flex-col gap-2 rounded-xl border border-border p-3">
              <p className="inline-flex items-center gap-2 text-sm font-semibold">
                <NotebookPen className="size-4 text-hue-lavender" aria-hidden />
                Diary, mood by week
              </p>
              <div
                className="flex h-24 items-end gap-1.5"
                role="img"
                aria-label="Average mood each week, 1 to 5"
              >
                {progress.diary.weeks.map((w) => (
                  <div
                    key={w.start}
                    className="flex flex-1 flex-col items-center gap-1"
                    title={w.days ? `${w.days} day(s) logged` : "Not logged"}
                  >
                    <span className="text-[10px] tabular-nums text-muted-foreground">
                      {w.mood ?? ""}
                    </span>
                    <span
                      className={`w-full rounded-t ${w.mood == null ? "bg-muted" : w.mood <= 2 ? "bg-hue-rose" : w.mood < 4 ? "bg-hue-amber" : "bg-hue-lavender"}`}
                      style={{
                        height: `${Math.max(4, ((w.mood ?? 0) / 5) * 64)}px`,
                      }}
                    />
                  </div>
                ))}
              </div>
              <p className="text-[10px] text-muted-foreground">
                Pain this week:{" "}
                {progress.diary.weeks.at(-1)?.pain != null
                  ? `${progress.diary.weeks.at(-1)!.pain}/10`
                  : "not logged"}
              </p>
            </div>
          ) : null}

          {progress.feelings.length ? (
            <div className="flex flex-col gap-2 rounded-xl border border-border p-3">
              <p className="inline-flex items-center gap-2 text-sm font-semibold">
                <Smile className="size-4 text-hue-mint" aria-hidden />
                How they felt after visits
              </p>
              <ul className="flex flex-col gap-1.5">
                {progress.feelings
                  .slice()
                  .reverse()
                  .map((f) => {
                    const m =
                      FEEL[f.response as keyof typeof FEEL] ?? FEEL.same;
                    return (
                      <li
                        key={f.at}
                        className="flex items-center gap-2 text-sm"
                      >
                        <span
                          className={`grid size-7 place-items-center rounded-lg ${m.tone}`}
                        >
                          <m.icon className="size-4" aria-hidden />
                        </span>
                        <span className="font-medium">{m.label}</span>
                        <span className="text-xs text-muted-foreground">
                          after the visit on {ddmm(f.at)}
                        </span>
                      </li>
                    );
                  })}
              </ul>
            </div>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
