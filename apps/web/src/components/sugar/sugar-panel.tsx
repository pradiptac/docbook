"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  Bell,
  CalendarDays,
  CheckCircle2,
  Droplet,
  Eye,
  Footprints,
  Gift,
  Gauge,
  HeartHandshake,
  HeartPulse,
  Info,
  Lock,
  PhoneCall,
  Printer,
  Users,
  Salad,
  Syringe,
  Target,
  TestTube,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { SugarView } from "@docbook/business-logic";
import type { MessageKey } from "@docbook/i18n";
import { useLocale, useT } from "@/components/i18n/locale-provider";
import { cn } from "@/lib/utils";

type Level = "low" | "in" | "high" | "check";
type Context = SugarView["contexts"][number];
type Condition = SugarView["conditionsList"][number];
type Reading = SugarView["todayReadings"][number];

const k = (s: string) => s as MessageKey;

export const SG_LEVEL: Record<
  Level,
  { pill: string; dot: string; fill: string }
> = {
  in: {
    pill: "bg-hue-mint-soft text-hue-mint",
    dot: "bg-hue-mint",
    fill: "var(--color-hue-mint)",
  },
  high: {
    pill: "bg-hue-amber-soft text-hue-amber",
    dot: "bg-hue-amber",
    fill: "var(--color-hue-amber)",
  },
  low: {
    pill: "bg-hue-sky-soft text-hue-sky",
    dot: "bg-hue-sky",
    fill: "var(--color-hue-sky)",
  },
  check: {
    pill: "bg-hue-rose-soft text-hue-rose",
    dot: "bg-hue-rose",
    fill: "var(--color-hue-rose)",
  },
};

const CONDITION: Record<Condition, { icon: LucideIcon; tone: string }> = {
  diabetes: { icon: Droplet, tone: "bg-hue-rose-soft text-hue-rose" },
  bp: { icon: HeartPulse, tone: "bg-hue-sky-soft text-hue-sky" },
};

/** Reminder choices, every half hour from 06:00 to 22:00. */
const REMINDER_TIMES = Array.from({ length: 33 }, (_, i) => {
  const m = 6 * 60 + i * 30;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
});

function Tile({ icon: Icon, tone }: { icon: LucideIcon; tone: string }) {
  return (
    <span
      className={cn(
        "grid size-11 shrink-0 place-items-center rounded-2xl",
        tone,
      )}
    >
      <Icon className="size-5" aria-hidden />
    </span>
  );
}

function Card({
  icon,
  tone,
  title,
  hint,
  aside,
  children,
  label,
}: {
  icon: LucideIcon;
  tone: string;
  title: string;
  hint?: string | null;
  aside?: React.ReactNode;
  children?: React.ReactNode;
  label?: string;
}) {
  return (
    <section
      aria-label={label ?? title}
      className="flex flex-col gap-4 rounded-3xl border border-border bg-card p-5"
    >
      <div className="flex items-start gap-3">
        <Tile icon={icon} tone={tone} />
        <div className="min-w-0 flex-1">
          <h2 className="font-heading text-lg font-semibold">{title}</h2>
          {hint ? (
            <p className="text-sm text-muted-foreground">{hint}</p>
          ) : null}
        </div>
        {aside}
      </div>
      {children}
    </section>
  );
}

function Pill({
  tone,
  icon: Icon,
  children,
}: {
  tone: string;
  icon?: LucideIcon;
  children: React.ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold",
        tone,
      )}
    >
      {Icon ? <Icon className="size-3.5" aria-hidden /> : null}
      {children}
    </span>
  );
}

function Switch({
  on,
  label,
  disabled,
  onClick,
}: {
  on: boolean;
  label: string;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "relative h-7 w-12 shrink-0 rounded-full transition-colors disabled:opacity-50",
        on ? "bg-primary" : "bg-muted",
      )}
    >
      <span
        className={cn(
          "absolute top-1 left-1 size-5 rounded-full bg-white shadow transition-transform",
          on ? "translate-x-5" : "translate-x-0",
        )}
      />
    </button>
  );
}

const inputCls =
  "h-10 w-full rounded-xl border border-border bg-background px-3 text-sm tabular-nums focus:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const chip = (
  on: boolean,
  tone = "border-primary bg-primary/10 text-primary",
) =>
  cn(
    "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-medium transition-colors",
    on ? tone : "border-border bg-background hover:bg-muted",
  );

function readingText(r: Reading) {
  return r.type === "bp" ? `${r.value}/${r.value2}` : `${r.value}`;
}

/** Plan Q1: Steady sugar, a diabetes and blood pressure companion. */
export function SugarPanel({ initial }: { initial: SugarView }) {
  const [v, setV] = useState(initial);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function send(key: string, body: unknown) {
    setBusy(key);
    setError(null);
    try {
      const res = await fetch("/api/v1/me/sugar", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      const j = await res.json().catch(() => null);
      if (!res.ok)
        throw new Error(
          j?.error?.message ??
            j?.message ??
            "Could not save. Please try again.",
        );
      setV(j as SugarView);
      return j as SugarView;
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Could not save. Please try again.",
      );
      return null;
    } finally {
      setBusy(null);
    }
  }

  const errorBox = error ? (
    <p
      role="alert"
      className="flex items-center gap-2 rounded-2xl bg-hue-rose-soft px-4 py-3 text-sm text-hue-rose"
    >
      <AlertTriangle className="size-4 shrink-0" aria-hidden />
      {error}
    </p>
  ) : null;

  if (!v.plan || !v.plan.active)
    return (
      <div className="flex flex-col gap-4">
        {errorBox}
        <Setup v={v} busy={busy} send={send} />
      </div>
    );

  const diabetes = v.plan.conditions.includes("diabetes");
  return (
    <div className="flex flex-col gap-4">
      {errorBox}
      {v.alert ? <AlertCard v={v} /> : null}
      <LogCard v={v} busy={busy} send={send} />
      <WeekCard v={v} />
      <ChartCard v={v} />
      <TargetsCard v={v} busy={busy} send={send} />
      {diabetes ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <A1cCard v={v} busy={busy} send={send} />
          <div className="flex flex-col gap-4">
            <FootCard v={v} busy={busy} send={send} />
            <EyeCard v={v} busy={busy} send={send} />
          </div>
        </div>
      ) : null}
      <SwapsCard v={v} />
      <SettingsCard v={v} busy={busy} send={send} />
      <Footer v={v} busy={busy} send={send} />
    </div>
  );
}

type Props = {
  v: SugarView;
  busy: string | null;
  send: (key: string, body: unknown) => Promise<SugarView | null>;
};

function Setup({ v, busy, send }: Props) {
  const t = useT();
  const [conds, setConds] = useState<Condition[]>(
    v.plan?.conditions ?? ["diabetes"],
  );
  const [lowRisk, setLowRisk] = useState(v.plan?.lowRisk ?? false);
  const stopped = v.plan && !v.plan.active;
  return (
    <Card
      icon={Droplet}
      tone="bg-hue-rose-soft text-hue-rose"
      title={stopped ? t("engage.sgStopped") : t("engage.sgSetupTitle")}
      hint={t("engage.sgSetupHint")}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        {v.conditionsList.map((c) => {
          const on = conds.includes(c);
          const C = CONDITION[c];
          return (
            <button
              key={c}
              type="button"
              aria-pressed={on}
              onClick={() =>
                setConds((xs) => (on ? xs.filter((x) => x !== c) : [...xs, c]))
              }
              className={cn(
                "flex items-center gap-3 rounded-2xl border p-3 text-left transition-colors",
                on
                  ? "border-primary bg-primary/5 ring-2 ring-primary/20"
                  : "border-border hover:bg-muted",
              )}
            >
              <Tile icon={C.icon} tone={C.tone} />
              <span className="flex-1 font-semibold">
                {t(k(`engage.sgC${c}`))}
              </span>
              {on ? (
                <CheckCircle2 className="size-5 text-primary" aria-hidden />
              ) : null}
            </button>
          );
        })}
      </div>
      {conds.includes("diabetes") ? (
        <label className="flex items-center gap-3 rounded-2xl bg-muted/50 p-3 text-sm">
          <Tile icon={Syringe} tone="bg-hue-lavender-soft text-hue-lavender" />
          <span className="flex-1">{t("engage.sgLowRisk")}</span>
          <input
            type="checkbox"
            className="size-5 accent-[var(--color-primary)]"
            checked={lowRisk}
            onChange={(e) => setLowRisk(e.target.checked)}
          />
        </label>
      ) : null}
      <button
        type="button"
        disabled={!conds.length || busy === "setup"}
        onClick={() =>
          send("setup", { action: "setup", conditions: conds, lowRisk })
        }
        className="uv-btn-primary h-11 w-fit rounded-xl px-5 text-sm font-semibold disabled:opacity-50"
      >
        {stopped ? t("engage.sgRestart") : t("engage.sgStart")}
      </button>
    </Card>
  );
}

function AlertCard({ v }: { v: SugarView }) {
  const t = useT();
  const { locale } = useLocale();
  const a = v.alert!;
  const tone =
    a === "highSugar" || a === "highBp"
      ? "border-hue-rose/40 bg-hue-rose-soft/50"
      : "border-hue-sky/40 bg-hue-sky-soft/50";
  return (
    <section
      aria-label={t(k(`engage.sgA${a}Title`))}
      data-testid="sg-alert"
      className={cn("flex flex-col gap-3 rounded-3xl border p-5", tone)}
    >
      <div className="flex flex-wrap items-start gap-3">
        <Tile
          icon={a === "highSugar" || a === "highBp" ? PhoneCall : Info}
          tone={
            a === "highSugar" || a === "highBp"
              ? "bg-hue-rose text-white"
              : "bg-hue-sky text-white"
          }
        />
        <div className="min-w-[12rem] flex-1">
          <h2 className="font-heading text-lg font-semibold">
            {t(k(`engage.sgA${a}Title`))}
          </h2>
          <p className="text-sm text-muted-foreground">
            {t(k(`engage.sgA${a}Hint`))}
          </p>
        </div>
        {a !== "lowBp" ? (
          <a
            href="tel:108"
            className="inline-flex items-center gap-2 rounded-xl bg-hue-rose px-3 py-2 text-sm font-semibold text-white"
          >
            <PhoneCall className="size-4" aria-hidden />
            {t("engage.sgCall108")}
          </a>
        ) : null}
      </div>
      {a === "lowSugar" ? (
        <ol className="flex flex-col gap-2">
          {v.lowSteps.map((s, i) => (
            <li
              key={s.key}
              className="flex items-start gap-3 rounded-2xl bg-card p-3 text-sm"
            >
              <span className="grid size-7 shrink-0 place-items-center rounded-full bg-hue-sky-soft text-xs font-bold text-hue-sky">
                {i + 1}
              </span>
              <span className="pt-0.5">
                {locale === "hi" ? s.textHi : s.text}
              </span>
            </li>
          ))}
        </ol>
      ) : null}
    </section>
  );
}

function LogCard({ v, busy, send }: Props) {
  const t = useT();
  const conds = v.plan!.conditions;
  const [type, setType] = useState<"sugar" | "bp">(
    conds.includes("diabetes") ? "sugar" : "bp",
  );
  const [context, setContext] = useState<Context>("fasting");
  const [value, setValue] = useState("");
  const [value2, setValue2] = useState("");
  const [saved, setSaved] = useState(false);

  async function save() {
    setSaved(false);
    const body =
      type === "sugar"
        ? { action: "reading", type, value: Number(value), context }
        : {
            action: "reading",
            type,
            value: Number(value),
            value2: Number(value2),
          };
    const r = await send("reading", body);
    if (r) {
      setValue("");
      setValue2("");
      setSaved(true);
    }
  }

  const ready = type === "sugar" ? value !== "" : value !== "" && value2 !== "";
  return (
    <Card
      icon={Activity}
      tone="bg-hue-teal-soft text-hue-teal"
      title={t("engage.sgLog")}
      hint={v.todayLabel}
    >
      <div
        className="flex flex-wrap gap-2"
        role="radiogroup"
        aria-label={t("engage.sgLog")}
      >
        {(["sugar", "bp"] as const).map((x) => (
          <button
            key={x}
            type="button"
            role="radio"
            aria-checked={type === x}
            onClick={() => setType(x)}
            className={chip(type === x)}
          >
            {x === "sugar" ? (
              <Droplet className="size-4 text-hue-rose" aria-hidden />
            ) : (
              <HeartPulse className="size-4 text-hue-sky" aria-hidden />
            )}
            {t(x === "sugar" ? "engage.sgSugar" : "engage.sgBp")}
          </button>
        ))}
      </div>
      {type === "sugar" ? (
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap gap-2">
            {v.contexts.map((c) => (
              <button
                key={c}
                type="button"
                aria-pressed={context === c}
                onClick={() => setContext(c)}
                className={chip(
                  context === c,
                  "border-hue-teal bg-hue-teal-soft text-hue-teal",
                )}
              >
                {t(k(`engage.sgX${c}`))}
              </button>
            ))}
          </div>
          <label className="flex max-w-xs flex-col gap-1 text-sm font-medium">
            {t("engage.sgValue")}
            <input
              inputMode="numeric"
              value={value}
              onChange={(e) => setValue(e.target.value.replace(/[^\d]/g, ""))}
              className={inputCls}
              placeholder="110"
            />
          </label>
        </div>
      ) : (
        <div className="flex max-w-md items-end gap-2">
          <label className="flex flex-1 flex-col gap-1 text-sm font-medium">
            {t("engage.sgSys")}
            <input
              inputMode="numeric"
              value={value}
              onChange={(e) => setValue(e.target.value.replace(/[^\d]/g, ""))}
              className={inputCls}
              placeholder="120"
            />
          </label>
          <span className="pb-2 text-lg text-muted-foreground">/</span>
          <label className="flex flex-1 flex-col gap-1 text-sm font-medium">
            {t("engage.sgDia")}
            <input
              inputMode="numeric"
              value={value2}
              onChange={(e) => setValue2(e.target.value.replace(/[^\d]/g, ""))}
              className={inputCls}
              placeholder="80"
            />
          </label>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          disabled={!ready || busy === "reading"}
          onClick={save}
          className="uv-btn-primary h-10 rounded-xl px-5 text-sm font-semibold disabled:opacity-50"
        >
          {t("engage.sgSave")}
        </button>
        {saved ? (
          <span className="flex items-center gap-1.5 text-sm text-hue-mint">
            <CheckCircle2 className="size-4" aria-hidden />
            {t("engage.sgSaved")}
          </span>
        ) : null}
      </div>
      <div className="flex flex-col gap-2 border-t border-border pt-3">
        <p className="text-sm font-semibold">{t("engage.sgToday")}</p>
        {v.todayReadings.length ? (
          <ul className="flex flex-wrap gap-2" data-testid="sg-today">
            {v.todayReadings.map((r) => (
              <li
                key={r.id}
                className="flex items-center gap-2 rounded-2xl border border-border px-3 py-2 text-sm"
              >
                {r.type === "bp" ? (
                  <HeartPulse className="size-4 text-hue-sky" aria-hidden />
                ) : (
                  <Droplet className="size-4 text-hue-rose" aria-hidden />
                )}
                <span className="font-semibold tabular-nums">
                  {readingText(r)}
                </span>
                <span className="text-xs text-muted-foreground">
                  {r.time}
                  {r.context ? ` · ${t(k(`engage.sgX${r.context}`))}` : ""}
                </span>
                <Pill tone={SG_LEVEL[r.level].pill}>
                  {t(k(`engage.sgL${r.level}`))}
                </Pill>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">
            {t("engage.sgNoneToday")}
          </p>
        )}
      </div>
    </Card>
  );
}

function Stat({
  icon: Icon,
  tone,
  label,
  value,
  sub,
}: {
  icon: LucideIcon;
  tone: string;
  label: string;
  value: string;
  sub?: string | null;
}) {
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-muted/50 p-3">
      <span
        className={cn(
          "grid size-9 shrink-0 place-items-center rounded-xl",
          tone,
        )}
      >
        <Icon className="size-4" aria-hidden />
      </span>
      <div className="min-w-0">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="font-semibold tabular-nums">{value}</p>
        {sub ? <p className="text-xs text-muted-foreground">{sub}</p> : null}
      </div>
    </div>
  );
}

function WeekCard({ v }: { v: SugarView }) {
  const t = useT();
  const w = v.week;
  const conds = v.plan!.conditions;
  return (
    <Card
      icon={CalendarDays}
      tone="bg-hue-lavender-soft text-hue-lavender"
      title={t("engage.sgWeek")}
    >
      <div
        className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3"
        data-testid="sg-week"
      >
        {conds.includes("diabetes") ? (
          <>
            <Stat
              icon={Target}
              tone="bg-hue-mint-soft text-hue-mint"
              label={t("engage.sgWeekSugarIn")}
              value={w.sugar.pct != null ? `${w.sugar.pct}%` : "–"}
              sub={
                w.sugar.count
                  ? t("engage.sgOfReadings", {
                      n: w.sugar.inRange,
                      total: w.sugar.count,
                    })
                  : null
              }
            />
            <Stat
              icon={Droplet}
              tone="bg-hue-rose-soft text-hue-rose"
              label={t("engage.sgWeekFasting")}
              value={
                w.sugar.avgFasting != null ? `${w.sugar.avgFasting} mg/dL` : "–"
              }
            />
            <Stat
              icon={Droplet}
              tone="bg-hue-peach-soft text-hue-peach"
              label={t("engage.sgWeekAfter")}
              value={
                w.sugar.avgAfterMeal != null
                  ? `${w.sugar.avgAfterMeal} mg/dL`
                  : "–"
              }
            />
            <Stat
              icon={Info}
              tone="bg-hue-sky-soft text-hue-sky"
              label={t("engage.sgWeekLows")}
              value={String(w.sugar.lows)}
            />
          </>
        ) : null}
        {conds.includes("bp") ? (
          <>
            <Stat
              icon={Target}
              tone="bg-hue-teal-soft text-hue-teal"
              label={t("engage.sgWeekBpIn")}
              value={w.bp.pct != null ? `${w.bp.pct}%` : "–"}
              sub={
                w.bp.count
                  ? t("engage.sgOfReadings", {
                      n: w.bp.inRange,
                      total: w.bp.count,
                    })
                  : null
              }
            />
            <Stat
              icon={Gauge}
              tone="bg-hue-sky-soft text-hue-sky"
              label={t("engage.sgWeekBp")}
              value={
                w.bp.avgSys != null ? `${w.bp.avgSys}/${w.bp.avgDia}` : "–"
              }
            />
          </>
        ) : null}
        <Stat
          icon={CalendarDays}
          tone="bg-hue-amber-soft text-hue-amber"
          label={t("engage.sgWeekDays")}
          value={`${w.daysLogged}/7`}
        />
      </div>
      <div className="flex flex-col gap-2">
        <p className="text-sm font-semibold">{t("engage.sgLast30")}</p>
        <div className="flex gap-1" data-testid="sg-last30">
          {v.last30.map((d) => {
            const lvl = (d.sugar ?? d.bp) as Level | null;
            const worst =
              d.sugar && d.bp
                ? (["check", "low", "high", "in"] as Level[]).find(
                    (x) => x === d.sugar || x === d.bp,
                  )!
                : lvl;
            return (
              <span
                key={d.day}
                title={`${d.label}${worst ? ` · ${t(k(`engage.sgL${worst}`))}` : ""}`}
                className={cn(
                  "h-6 flex-1 rounded-md",
                  worst
                    ? SG_LEVEL[worst].dot
                    : d.state === "before"
                      ? "bg-transparent"
                      : d.state === "open"
                        ? "border border-dashed border-foreground/30"
                        : "bg-foreground/10",
                )}
              />
            );
          })}
        </div>
        <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
          {(["in", "high", "low", "check"] as Level[]).map((l) => (
            <span key={l} className="flex items-center gap-1.5">
              <span className={cn("size-2.5 rounded-full", SG_LEVEL[l].dot)} />
              {t(k(`engage.sgL${l}`))}
            </span>
          ))}
        </div>
      </div>
    </Card>
  );
}

function Chart({
  points,
  from,
  min,
  max,
  band,
  label,
}: {
  points: { day: string; value: number; level: Level; dayLabel: string }[];
  from: string;
  min: number;
  max: number;
  band: [number, number];
  label: string;
}) {
  const W = 600;
  const H = 150;
  const pad = 8;
  const x = (day: string) => {
    const n =
      (new Date(`${day}T00:00:00Z`).getTime() -
        new Date(`${from}T00:00:00Z`).getTime()) /
      864e5;
    return pad + (n / 29) * (W - 2 * pad);
  };
  const y = (val: number) =>
    H -
    pad -
    ((Math.min(Math.max(val, min), max) - min) / (max - min)) * (H - 2 * pad);
  const sorted = points;
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-label={label}
      className="h-36 w-full"
      preserveAspectRatio="none"
    >
      <rect
        x={0}
        width={W}
        y={y(band[1])}
        height={Math.max(2, y(band[0]) - y(band[1]))}
        fill="var(--color-hue-mint)"
        opacity={0.12}
      />
      {sorted.map((p, i) => (
        <circle
          key={i}
          cx={x(p.day)}
          cy={y(p.value)}
          r={4}
          fill={SG_LEVEL[p.level].fill}
          vectorEffect="non-scaling-stroke"
        >
          <title>{`${p.dayLabel}: ${p.value}`}</title>
        </circle>
      ))}
    </svg>
  );
}

function ChartCard({ v }: { v: SugarView }) {
  const t = useT();
  const conds = v.plan!.conditions;
  const tg = v.plan!.targets;
  const sugar = v.chart.sugar;
  const bp = v.chart.bp;
  const none =
    (!conds.includes("diabetes") || !sugar.length) &&
    (!conds.includes("bp") || !bp.length);
  return (
    <Card
      icon={Activity}
      tone="bg-hue-sky-soft text-hue-sky"
      title={t("engage.sgLast30")}
      hint={`${v.last30[0]!.label} – ${v.todayLabel}`}
    >
      {none ? (
        <p className="text-sm text-muted-foreground">{t("engage.sgNoChart")}</p>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {conds.includes("diabetes") && sugar.length ? (
            <div className="flex flex-col gap-1">
              <p className="flex items-center gap-2 text-sm font-semibold">
                <Droplet className="size-4 text-hue-rose" aria-hidden />
                {t("engage.sgChartSugar")}
              </p>
              <Chart
                points={sugar}
                from={v.chart.from}
                min={40}
                max={350}
                band={[tg.fastingLow, tg.afterMealHigh]}
                label={t("engage.sgChartSugar")}
              />
            </div>
          ) : null}
          {conds.includes("bp") && bp.length ? (
            <div className="flex flex-col gap-1">
              <p className="flex items-center gap-2 text-sm font-semibold">
                <HeartPulse className="size-4 text-hue-sky" aria-hidden />
                {t("engage.sgChartBp")}
              </p>
              <Chart
                points={bp}
                from={v.chart.from}
                min={80}
                max={200}
                band={[BP_BAND_LOW, tg.sysHigh - 1]}
                label={t("engage.sgChartBp")}
              />
            </div>
          ) : null}
          <p className="flex items-center gap-2 text-xs text-muted-foreground lg:col-span-2">
            <span className="h-2.5 w-5 rounded-sm bg-hue-mint/20" />
            {t("engage.sgTargetBand")}
          </p>
        </div>
      )}
    </Card>
  );
}
const BP_BAND_LOW = 90;

function TargetsCard({ v, busy, send }: Props) {
  const t = useT();
  const p = v.plan!;
  const [edit, setEdit] = useState(false);
  const [f, setF] = useState(p.targets);
  const lim = v.targetLimits;
  const conds = p.conditions;
  const LABEL: Record<keyof typeof f, string> = {
    fastingLow: t("engage.sgTargetFasting"),
    fastingHigh: t("engage.sgTargetFasting"),
    afterMealHigh: t("engage.sgTargetAfter"),
    sysHigh: t("engage.sgTargetBp"),
    diaHigh: t("engage.sgTargetBp"),
  };
  const num = (key: keyof typeof f) => (
    <input
      inputMode="numeric"
      aria-label={`${LABEL[key]} (${lim[key][0]}–${lim[key][1]})`}
      value={String(f[key])}
      onChange={(e) =>
        setF((x) => ({
          ...x,
          [key]: Number(e.target.value.replace(/[^\d]/g, "")) || 0,
        }))
      }
      min={lim[key][0]}
      max={lim[key][1]}
      className={cn(inputCls, "w-20")}
    />
  );
  return (
    <Card
      icon={Target}
      tone="bg-hue-mint-soft text-hue-mint"
      title={t("engage.sgTargets")}
      hint={
        p.targetsBy
          ? t("engage.sgTargetsBy", { name: p.targetsBy })
          : t("engage.sgTargetsDefault")
      }
      aside={
        !p.targetsBy && !edit ? (
          <button
            type="button"
            onClick={() => {
              setF(p.targets);
              setEdit(true);
            }}
            className="rounded-xl border border-border px-3 py-1.5 text-sm font-medium hover:bg-muted"
          >
            {t("engage.sgEdit")}
          </button>
        ) : null
      }
    >
      {edit ? (
        <div className="flex flex-col gap-3">
          {conds.includes("diabetes") ? (
            <>
              <label className="flex flex-wrap items-center gap-2 text-sm">
                <span className="w-40 font-medium">
                  {t("engage.sgTargetFasting")}
                </span>
                {num("fastingLow")}–{num("fastingHigh")} mg/dL
              </label>
              <label className="flex flex-wrap items-center gap-2 text-sm">
                <span className="w-40 font-medium">
                  {t("engage.sgTargetAfter")}
                </span>
                {num("afterMealHigh")} mg/dL
              </label>
            </>
          ) : null}
          {conds.includes("bp") ? (
            <label className="flex flex-wrap items-center gap-2 text-sm">
              <span className="w-40 font-medium">{t("engage.sgTargetBp")}</span>
              {num("sysHigh")}/{num("diaHigh")} mmHg
            </label>
          ) : null}
          <div className="flex gap-2">
            <button
              type="button"
              disabled={busy === "targets"}
              onClick={async () => {
                if (await send("targets", { action: "targets", targets: f }))
                  setEdit(false);
              }}
              className="uv-btn-primary h-10 rounded-xl px-4 text-sm font-semibold"
            >
              {t("engage.sgSave")}
            </button>
            <button
              type="button"
              onClick={() => setEdit(false)}
              className="h-10 rounded-xl border border-border px-4 text-sm font-medium hover:bg-muted"
            >
              {t("engage.sgCancel")}
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2" data-testid="sg-targets">
          {conds.includes("diabetes") ? (
            <>
              <Pill tone="bg-hue-rose-soft text-hue-rose" icon={Droplet}>
                {t("engage.sgTargetFasting")} {p.targets.fastingLow}–
                {p.targets.fastingHigh}
              </Pill>
              <Pill tone="bg-hue-peach-soft text-hue-peach" icon={Droplet}>
                {t("engage.sgTargetAfter")} {p.targets.afterMealHigh}
              </Pill>
            </>
          ) : null}
          {conds.includes("bp") ? (
            <Pill tone="bg-hue-sky-soft text-hue-sky" icon={HeartPulse}>
              {t("engage.sgTargetBp")} {p.targets.sysHigh}/{p.targets.diaHigh}
            </Pill>
          ) : null}
        </div>
      )}
    </Card>
  );
}

function A1cCard({ v, busy, send }: Props) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState("");
  const [day, setDay] = useState(v.today);
  const h = v.hba1c;
  return (
    <Card
      icon={TestTube}
      tone="bg-hue-peach-soft text-hue-peach"
      title={t("engage.sgA1c")}
      hint={t("engage.sgA1cHint", { target: v.a1cTarget })}
      label={t("engage.sgA1c")}
    >
      <div className="flex flex-wrap items-center gap-2" data-testid="sg-a1c">
        {h.last ? (
          <span className="text-sm font-medium">
            {t("engage.sgA1cLast", {
              value: h.last.value,
              date: h.last.dayLabel,
            })}
          </span>
        ) : (
          <span className="text-sm text-muted-foreground">
            {t("engage.sgA1cNone")}
          </span>
        )}
        {h.due ? (
          <Pill tone="bg-hue-amber-soft text-hue-amber" icon={Bell}>
            {t("engage.sgA1cDue")}
          </Pill>
        ) : h.dueLabel ? (
          <Pill tone="bg-hue-mint-soft text-hue-mint" icon={CalendarDays}>
            {t("engage.sgA1cNext", { date: h.dueLabel })}
          </Pill>
        ) : null}
      </div>
      {h.history.length > 1 ? (
        <div className="flex flex-wrap gap-2">
          {h.history.map((x, i) => (
            <span
              key={i}
              className="rounded-xl bg-muted/60 px-2.5 py-1 text-xs tabular-nums"
            >
              {x.value} % · {x.dayLabel}
            </span>
          ))}
        </div>
      ) : null}
      {open ? (
        <div className="flex flex-wrap items-end gap-2">
          <label className="flex w-28 flex-col gap-1 text-sm font-medium">
            {t("engage.sgA1cValue")}
            <input
              inputMode="decimal"
              value={value}
              onChange={(e) => setValue(e.target.value.replace(/[^\d.]/g, ""))}
              className={inputCls}
              placeholder="7.2"
            />
          </label>
          <label className="flex flex-col gap-1 text-sm font-medium">
            {t("engage.sgA1cDate")}
            <input
              type="date"
              value={day}
              max={v.today}
              onChange={(e) => setDay(e.target.value)}
              className={inputCls}
            />
          </label>
          <button
            type="button"
            disabled={!value || busy === "hba1c"}
            onClick={async () => {
              if (
                await send("hba1c", {
                  action: "hba1c",
                  value: Number(value),
                  takenOn: day,
                })
              ) {
                setOpen(false);
                setValue("");
              }
            }}
            className="uv-btn-primary h-10 rounded-xl px-4 text-sm font-semibold disabled:opacity-50"
          >
            {t("engage.sgSave")}
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="w-fit rounded-xl border border-border px-3 py-1.5 text-sm font-medium hover:bg-muted"
        >
          {t("engage.sgA1cAdd")}
        </button>
      )}
    </Card>
  );
}

function FootCard({ v, busy, send }: Props) {
  const t = useT();
  const { locale } = useLocale();
  const f = v.foot;
  return (
    <Card
      icon={Footprints}
      tone="bg-hue-amber-soft text-hue-amber"
      title={t("engage.sgFoot")}
      hint={f.lastLabel ? t("engage.sgFootLast", { date: f.lastLabel }) : null}
      aside={
        f.due ? (
          <Pill tone="bg-hue-amber-soft text-hue-amber" icon={Bell}>
            {t("engage.sgFootDue")}
          </Pill>
        ) : f.doneToday ? (
          <Pill tone="bg-hue-mint-soft text-hue-mint" icon={CheckCircle2}>
            {t("engage.sgDone")}
          </Pill>
        ) : null
      }
    >
      <ul className="flex flex-col gap-1.5 text-sm text-muted-foreground">
        {v.footSteps.map((s) => (
          <li key={s.key} className="flex items-start gap-2">
            <CheckCircle2
              className="mt-0.5 size-4 shrink-0 text-hue-amber"
              aria-hidden
            />
            {locale === "hi" ? s.textHi : s.text}
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={busy === "foot"}
          onClick={() => send("foot", { action: "foot", result: "ok" })}
          className={chip(
            f.doneToday && f.lastResult === "ok",
            "border-hue-mint bg-hue-mint-soft text-hue-mint",
          )}
        >
          <CheckCircle2 className="size-4" aria-hidden />
          {t("engage.sgFootOk")}
        </button>
        <button
          type="button"
          disabled={busy === "foot"}
          onClick={() => send("foot", { action: "foot", result: "concern" })}
          className={chip(
            f.doneToday && f.lastResult === "concern",
            "border-hue-rose bg-hue-rose-soft text-hue-rose",
          )}
        >
          <AlertTriangle className="size-4" aria-hidden />
          {t("engage.sgFootConcern")}
        </button>
      </div>
      {f.lastResult === "concern" ? (
        <p className="flex items-center gap-2 text-sm text-hue-rose">
          <Info className="size-4 shrink-0" aria-hidden />
          {t("engage.sgFootConcernHint")}
        </p>
      ) : null}
    </Card>
  );
}

function EyeCard({ v, busy, send }: Props) {
  const t = useT();
  const e = v.eye;
  return (
    <Card
      icon={Eye}
      tone="bg-hue-teal-soft text-hue-teal"
      title={t("engage.sgEye")}
      hint={
        e.lastLabel
          ? t("engage.sgEyeLast", { date: e.lastLabel })
          : t("engage.sgEyeHint")
      }
      aside={
        e.due ? (
          <Pill tone="bg-hue-amber-soft text-hue-amber" icon={Bell}>
            {t("engage.sgEyeDue")}
          </Pill>
        ) : null
      }
    >
      {e.due ? (
        <button
          type="button"
          disabled={busy === "eye"}
          onClick={() => send("eye", { action: "eye" })}
          className="w-fit rounded-xl border border-border px-3 py-1.5 text-sm font-medium hover:bg-muted"
        >
          {t("engage.sgEyeDone")}
        </button>
      ) : null}
    </Card>
  );
}

function SwapsCard({ v }: { v: SugarView }) {
  const t = useT();
  const { locale } = useLocale();
  const tones = [
    "text-hue-mint",
    "text-hue-amber",
    "text-hue-peach",
    "text-hue-rose",
    "text-hue-teal",
    "text-hue-sky",
    "text-hue-lavender",
  ];
  return (
    <Card
      icon={Salad}
      tone="bg-hue-mint-soft text-hue-mint"
      title={t("engage.sgSwaps")}
    >
      <ul className="grid gap-2 sm:grid-cols-2">
        {v.swaps.map((s, i) => (
          <li
            key={s.key}
            className="flex items-start gap-2 rounded-2xl bg-muted/50 p-3 text-sm"
          >
            <Salad
              className={cn("mt-0.5 size-4 shrink-0", tones[i % tones.length])}
              aria-hidden
            />
            {locale === "hi" ? s.textHi : s.text}
          </li>
        ))}
      </ul>
    </Card>
  );
}

function SettingsCard({ v, busy, send }: Props) {
  const t = useT();
  const p = v.plan!;
  return (
    <Card
      icon={Bell}
      tone="bg-hue-amber-soft text-hue-amber"
      title={t("engage.sgSettings")}
    >
      <div className="flex flex-col gap-2">
        <p className="font-semibold">{t("engage.sgReminder")}</p>
        <p className="text-sm text-muted-foreground">
          {t("engage.sgReminderHint")}
        </p>
        <select
          aria-label={t("engage.sgReminder")}
          value={p.reminderTime ?? ""}
          disabled={busy === "settings"}
          onChange={(e) =>
            send("settings", {
              action: "settings",
              reminderTime: e.target.value || null,
            })
          }
          className={cn(inputCls, "w-40")}
        >
          <option value="">{t("engage.sgReminderOff")}</option>
          {REMINDER_TIMES.map((x) => (
            <option key={x} value={x}>
              {x}
            </option>
          ))}
        </select>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Tile icon={HeartHandshake} tone="bg-hue-rose-soft text-hue-rose" />
        <div className="min-w-0 flex-1">
          <p className="font-semibold">{t("engage.sgFamily")}</p>
          <p className="text-sm text-muted-foreground">
            {v.helpers.length
              ? `${t("engage.sgFamilyHint")} · ${v.helpers.map((h) => h.name).join(", ")}`
              : t("engage.sgNoFamily")}
          </p>
        </div>
        <Switch
          on={p.familyAlerts}
          label={t("engage.sgFamily")}
          disabled={
            busy === "settings" || (!v.helpers.length && !p.familyAlerts)
          }
          onClick={() =>
            send("settings", {
              action: "settings",
              familyAlerts: !p.familyAlerts,
            })
          }
        />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Tile icon={Users} tone="bg-hue-lavender-soft text-hue-lavender" />
        <div className="min-w-0 flex-1">
          <p className="font-semibold">{t("engage.sgShareNums")}</p>
          <p className="text-sm text-muted-foreground">
            {t("engage.sgShareNumsHint")}
          </p>
        </div>
        <Switch
          on={p.shareFamily}
          label={t("engage.sgShareNums")}
          disabled={busy === "settings"}
          onClick={() =>
            send("settings", {
              action: "settings",
              shareFamily: !p.shareFamily,
            })
          }
        />
      </div>
    </Card>
  );
}

function Footer({ v, busy, send }: Props) {
  const t = useT();
  return (
    <div className="flex flex-col gap-2 text-sm text-muted-foreground">
      <Link
        href="/patient/health"
        className="flex w-fit items-center gap-2 font-medium text-primary hover:underline"
      >
        <HeartPulse className="size-4" aria-hidden />
        {t("engage.sgRecord")}
      </Link>
      <Link
        href="/patient/sugar/log"
        className="flex w-fit items-center gap-2 font-medium text-primary hover:underline"
      >
        <Printer className="size-4" aria-hidden />
        {t("engage.sgPrintLog")}
      </Link>
      <p className="flex items-center gap-2">
        <Gift className="size-4 text-hue-peach" aria-hidden />
        {t("engage.sgPointsHint")}
      </p>
      <p className="flex items-center gap-2">
        <Lock className="size-4 text-hue-teal" aria-hidden />
        {t("engage.sgPrivate")}
      </p>
      <p className="flex items-center gap-2">
        <Info className="size-4 text-hue-sky" aria-hidden />
        {t("engage.sgNotAdvice")}
      </p>
      <button
        type="button"
        disabled={busy === "stop"}
        onClick={() => send("stop", { action: "stop" })}
        className="w-fit text-xs underline-offset-2 hover:underline"
      >
        {t("engage.sgStop")}
      </button>
      <span className="sr-only">{v.plan?.startLabel}</span>
    </div>
  );
}
