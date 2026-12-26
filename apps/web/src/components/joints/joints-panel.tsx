"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Accessibility,
  AlertTriangle,
  Bell,
  Bone,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  Dumbbell,
  Flame,
  Footprints,
  Frown,
  Gift,
  HeartHandshake,
  Info,
  Lightbulb,
  LineChart,
  Lock,
  Meh,
  Minus,
  PersonStanding,
  PhoneCall,
  Printer,
  Smile,
  Stethoscope,
  ThumbsUp,
  TrendingDown,
  TrendingUp,
  UserRound,
  Users,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { JointsView } from "@docbook/business-logic";
import type { MessageKey } from "@docbook/i18n";
import { useLocale, useT } from "@/components/i18n/locale-provider";
import { cn } from "@/lib/utils";

type Band = "mild" | "moderate" | "severe";
type Area = JointsView["areaList"][number]["key"];
type Worse = JointsView["worseList"][number]["key"];
type Stiffness = JointsView["stiffnessList"][number];
type Walk = JointsView["walkList"][number];
type Flag = JointsView["redFlags"][number]["key"];

const k = (s: string) => s as MessageKey;

const BANDS: Band[] = ["mild", "moderate", "severe"];

export const JT_BAND: Record<
  Band,
  {
    soft: string;
    solid: string;
    dot: string;
    fill: string;
    icon: LucideIcon;
  }
> = {
  mild: {
    soft: "bg-hue-mint-soft text-hue-mint",
    solid: "bg-hue-mint text-white",
    dot: "bg-hue-mint",
    fill: "var(--color-hue-mint)",
    icon: Smile,
  },
  moderate: {
    soft: "bg-hue-amber-soft text-hue-amber",
    solid: "bg-hue-amber text-white",
    dot: "bg-hue-amber",
    fill: "var(--color-hue-amber)",
    icon: Meh,
  },
  severe: {
    soft: "bg-hue-rose-soft text-hue-rose",
    solid: "bg-hue-rose text-white",
    dot: "bg-hue-rose",
    fill: "var(--color-hue-rose)",
    icon: Frown,
  },
};

const bandOf = (n: number): Band =>
  n <= 3 ? "mild" : n <= 6 ? "moderate" : "severe";

const AREA: Record<Area, { icon: LucideIcon; tone: string }> = {
  knee: { icon: Bone, tone: "bg-hue-mint-soft text-hue-mint" },
  back: { icon: PersonStanding, tone: "bg-hue-sky-soft text-hue-sky" },
  neck: { icon: UserRound, tone: "bg-hue-lavender-soft text-hue-lavender" },
  shoulder: { icon: Dumbbell, tone: "bg-hue-peach-soft text-hue-peach" },
  hip: { icon: Accessibility, tone: "bg-hue-teal-soft text-hue-teal" },
  ankle: { icon: Footprints, tone: "bg-hue-amber-soft text-hue-amber" },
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
  testId,
}: {
  icon: LucideIcon;
  tone: string;
  title: string;
  hint?: string | null;
  aside?: React.ReactNode;
  children?: React.ReactNode;
  testId?: string;
}) {
  return (
    <section
      aria-label={title}
      data-testid={testId}
      className="flex flex-col gap-4 rounded-3xl border border-border bg-card p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-start gap-3">
        <Tile icon={icon} tone={tone} />
        <div className="min-w-[10rem] flex-1">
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
        "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap",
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

/** Plan R1: Easy joints, a companion for joint and back pain. */
export function JointsPanel({ initial }: { initial: JointsView }) {
  const [v, setV] = useState(initial);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function send(key: string, body: unknown) {
    setBusy(key);
    setError(null);
    try {
      const res = await fetch("/api/v1/me/joints", {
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
      setV(j as JointsView);
      return j as JointsView;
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

  const [editing, setEditing] = useState(false);
  if (!v.plan || !v.plan.active || editing)
    return (
      <div className="flex flex-col gap-4">
        {errorBox}
        <Setup
          v={v}
          busy={busy}
          send={async (key, body) => {
            const r = await send(key, body);
            if (r) setEditing(false);
            return r;
          }}
        />
      </div>
    );

  return (
    <div className="flex flex-col gap-4">
      {errorBox}
      {v.alert ? <AlertCard v={v} /> : null}
      <TodayCard v={v} busy={busy} send={send} />
      {v.showFlare ? <FlareCard v={v} /> : null}
      <ExerciseCard v={v} busy={busy} send={send} />
      <WeekCard v={v} />
      <ChartCard v={v} />
      <TipsCard v={v} />
      <SettingsCard v={v} busy={busy} send={send} />
      <Footer v={v} busy={busy} send={send} onEdit={() => setEditing(true)} />
    </div>
  );
}

type Props = {
  v: JointsView;
  busy: string | null;
  send: (key: string, body: unknown) => Promise<JointsView | null>;
};

function Setup({ v, busy, send }: Props) {
  const t = useT();
  const { locale } = useLocale();
  const [areas, setAreas] = useState<Area[]>(v.plan?.areas ?? []);
  const [worse, setWorse] = useState<Worse[]>(v.plan?.worseWith ?? []);
  const stopped = v.plan && !v.plan.active;
  const toggle = <T,>(xs: T[], x: T) =>
    xs.includes(x) ? xs.filter((y) => y !== x) : [...xs, x];
  return (
    <Card
      icon={Bone}
      tone="bg-hue-mint-soft text-hue-mint"
      title={stopped ? t("engage.jtStopped") : t("engage.jtSetupTitle")}
      hint={t("engage.jtSetupHint")}
    >
      <div className="flex flex-col gap-2">
        <p className="text-sm font-semibold">{t("engage.jtWhere")}</p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {v.areaList.map((a) => {
            const on = areas.includes(a.key);
            const A = AREA[a.key];
            return (
              <button
                key={a.key}
                type="button"
                aria-pressed={on}
                onClick={() => setAreas((xs) => toggle(xs, a.key))}
                className={cn(
                  "flex items-center gap-2 rounded-2xl border p-2.5 text-left transition-colors",
                  on
                    ? "border-primary bg-primary/5 ring-2 ring-primary/20"
                    : "border-border hover:bg-muted",
                )}
              >
                <Tile icon={A.icon} tone={A.tone} />
                <span className="min-w-0 flex-1 text-sm font-semibold">
                  {locale === "hi" ? a.labelHi : a.label}
                </span>
                {on ? (
                  <CheckCircle2
                    className="size-5 shrink-0 text-primary"
                    aria-hidden
                  />
                ) : null}
              </button>
            );
          })}
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <p className="text-sm font-semibold">{t("engage.jtWorse")}</p>
        <div className="flex flex-wrap gap-2">
          {v.worseList.map((w) => (
            <button
              key={w.key}
              type="button"
              aria-pressed={worse.includes(w.key)}
              onClick={() => setWorse((xs) => toggle(xs, w.key))}
              className={chip(
                worse.includes(w.key),
                "border-hue-lavender bg-hue-lavender-soft text-hue-lavender",
              )}
            >
              {locale === "hi" ? w.textHi : w.text}
            </button>
          ))}
        </div>
      </div>
      <button
        type="button"
        disabled={!areas.length || busy === "setup"}
        onClick={() =>
          send("setup", { action: "setup", areas, worseWith: worse })
        }
        className="uv-btn-primary h-11 w-fit rounded-xl px-5 text-sm font-semibold disabled:opacity-50"
      >
        {stopped ? t("engage.jtRestart") : t("engage.jtStart")}
      </button>
    </Card>
  );
}

function AlertCard({ v }: { v: JointsView }) {
  const t = useT();
  const { locale } = useLocale();
  const a = v.alert!;
  const ticked = v.redFlags.filter((f) =>
    v.todayEntry?.warnings.includes(f.key),
  );
  return (
    <section
      aria-label={t(k(`engage.jtA${a}Title`))}
      data-testid="jt-alert"
      className={cn(
        "flex flex-col gap-3 rounded-3xl border p-4 sm:p-5",
        a === "today"
          ? "border-hue-rose/40 bg-hue-rose-soft/50"
          : "border-hue-amber/40 bg-hue-amber-soft/50",
      )}
    >
      <div className="flex flex-wrap items-start gap-3">
        <Tile
          icon={a === "today" ? PhoneCall : Stethoscope}
          tone={
            a === "today" ? "bg-hue-rose text-white" : "bg-hue-amber text-white"
          }
        />
        <div className="min-w-[12rem] flex-1">
          <h2 className="font-heading text-lg font-semibold">
            {t(k(`engage.jtA${a}Title`))}
          </h2>
          <p className="text-sm text-muted-foreground">
            {t(k(`engage.jtA${a}Hint`))}
          </p>
        </div>
        <Link
          href="/search"
          className={cn(
            "inline-flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-white",
            a === "today" ? "bg-hue-rose" : "bg-hue-amber",
          )}
        >
          <Stethoscope className="size-4" aria-hidden />
          {t("engage.jtFindDoctor")}
        </Link>
      </div>
      <ul className="flex flex-wrap gap-2">
        {ticked.map((f) => (
          <li key={f.key}>
            <Pill tone="bg-card text-foreground" icon={Info}>
              {locale === "hi" ? f.textHi : f.text}
            </Pill>
          </li>
        ))}
      </ul>
    </section>
  );
}

function TodayCard(props: Props) {
  const [which, setWhich] = useState<"today" | "yesterday">("today");
  // A fresh form for each day, filled from what was noted for it.
  return <TodayForm key={which} {...props} which={which} setWhich={setWhich} />;
}

function TodayForm({
  v,
  busy,
  send,
  which,
  setWhich,
}: Props & {
  which: "today" | "yesterday";
  setWhich: (w: "today" | "yesterday") => void;
}) {
  const t = useT();
  const { locale } = useLocale();
  const entry = which === "today" ? v.todayEntry : v.yesterdayEntry;
  const day = which === "today" ? v.today : v.yesterday;
  const [pain, setPain] = useState<number | null>(entry?.pain ?? null);
  const [stiffness, setStiffness] = useState<Stiffness | null>(
    entry?.stiffness ?? null,
  );
  const [walk, setWalk] = useState<Walk | null>(entry?.walk ?? null);
  const [flags, setFlags] = useState<Flag[]>(entry?.warnings ?? []);
  const [flare, setFlare] = useState(entry?.flare ?? false);
  const [saved, setSaved] = useState(false);

  async function save() {
    setSaved(false);
    const r = await send("day", {
      action: "day",
      day,
      pain,
      stiffness,
      walk,
      flare,
      warnings: flags,
    });
    if (r) setSaved(true);
  }

  const band = pain != null ? bandOf(pain) : null;
  const B = band ? JT_BAND[band] : null;
  return (
    <Card
      icon={Smile}
      tone="bg-hue-teal-soft text-hue-teal"
      title={t("engage.jtTodayTitle")}
      hint={t("engage.jtTodayHint")}
      aside={
        <div
          className="flex gap-1 rounded-full bg-muted p-1"
          role="radiogroup"
          aria-label={t("engage.jtWhichDay")}
        >
          {(["today", "yesterday"] as const).map((w) => (
            <button
              key={w}
              type="button"
              role="radio"
              aria-checked={which === w}
              onClick={() => setWhich(w)}
              className={cn(
                "rounded-full px-3 py-1 text-xs font-semibold",
                which === w ? "bg-card shadow-sm" : "text-muted-foreground",
              )}
            >
              {t(w === "today" ? "engage.jtToday" : "engage.jtYesterday")}
            </button>
          ))}
        </div>
      }
    >
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-semibold">{t("engage.jtPainScale")}</p>
          {B && band ? (
            <Pill tone={B.soft} icon={B.icon}>
              {`${pain} · ${t(k(`engage.jtBand${band}`))}`}
            </Pill>
          ) : null}
        </div>
        <div
          className="grid grid-cols-6 gap-1.5 sm:grid-cols-11"
          role="radiogroup"
          aria-label={t("engage.jtPainScale")}
        >
          {Array.from({ length: 11 }, (_, n) => {
            const b = bandOf(n);
            const on = pain === n;
            return (
              <button
                key={n}
                type="button"
                role="radio"
                aria-checked={on}
                aria-label={t("engage.jtPainAria", {
                  n,
                  band: t(k(`engage.jtBand${b}`)),
                })}
                onClick={() => setPain(n)}
                className={cn(
                  "h-11 rounded-xl text-sm font-bold tabular-nums transition-all",
                  on
                    ? cn(JT_BAND[b].solid, "ring-2 ring-offset-2 ring-ring/40")
                    : cn(JT_BAND[b].soft, "hover:brightness-95"),
                )}
              >
                {n}
              </button>
            );
          })}
        </div>
        <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
          {BANDS.map((b) => {
            const I = JT_BAND[b].icon;
            return (
              <span key={b} className="flex items-center gap-1">
                <I
                  className={cn("size-3.5", JT_BAND[b].soft.split(" ")[1])}
                  aria-hidden
                />
                {`${b === "mild" ? "0–3" : b === "moderate" ? "4–6" : "7–10"} ${t(k(`engage.jtBand${b}`))}`}
              </span>
            );
          })}
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <p className="text-sm font-semibold">{t("engage.jtStiff")}</p>
          <div className="flex flex-wrap gap-2">
            {v.stiffnessList.map((s) => (
              <button
                key={s}
                type="button"
                aria-pressed={stiffness === s}
                onClick={() => setStiffness(stiffness === s ? null : s)}
                className={chip(
                  stiffness === s,
                  "border-hue-sky bg-hue-sky-soft text-hue-sky",
                )}
              >
                {t(k(`engage.jtStiff${s}`))}
              </button>
            ))}
          </div>
        </div>
        <div className="flex flex-col gap-2">
          <p className="text-sm font-semibold">{t("engage.jtWalkLabel")}</p>
          <div className="flex flex-wrap gap-2">
            {v.walkList.map((w) => (
              <button
                key={w}
                type="button"
                aria-pressed={walk === w}
                onClick={() => setWalk(walk === w ? null : w)}
                className={chip(
                  walk === w,
                  "border-hue-peach bg-hue-peach-soft text-hue-peach",
                )}
              >
                {t(k(`engage.jtWalk${w}`))}
              </button>
            ))}
          </div>
        </div>
      </div>
      <details className="group rounded-2xl bg-muted/50 p-3">
        <summary className="flex cursor-pointer list-none items-center gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-hue-amber-soft text-hue-amber">
            <Stethoscope className="size-4" aria-hidden />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold">
              {t("engage.jtFlags")}
            </span>
            <span className="block text-xs text-muted-foreground">
              {t("engage.jtFlagsHint")}
            </span>
          </span>
          {flags.length ? (
            <Pill tone="bg-hue-amber-soft text-hue-amber">{flags.length}</Pill>
          ) : null}
          <ChevronDown
            className="size-4 shrink-0 transition-transform group-open:rotate-180"
            aria-hidden
          />
        </summary>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {v.redFlags.map((f) => (
            <label
              key={f.key}
              className="flex items-start gap-2 rounded-xl bg-card p-2.5 text-sm"
            >
              <input
                type="checkbox"
                className="mt-0.5 size-4 shrink-0 accent-[var(--color-primary)]"
                checked={flags.includes(f.key)}
                onChange={(e) =>
                  setFlags((xs) =>
                    e.target.checked
                      ? [...xs, f.key]
                      : xs.filter((x) => x !== f.key),
                  )
                }
              />
              {locale === "hi" ? f.textHi : f.text}
            </label>
          ))}
        </div>
      </details>
      <div className="flex items-center gap-3 rounded-2xl bg-muted/50 p-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-hue-peach-soft text-hue-peach">
          <Flame className="size-4" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold">{t("engage.jtFlare")}</p>
          <p className="text-xs text-muted-foreground">
            {t("engage.jtFlareHint")}
          </p>
        </div>
        <Switch
          on={flare}
          label={t("engage.jtFlare")}
          disabled={false}
          onClick={() => setFlare((x) => !x)}
        />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          disabled={pain == null || busy === "day"}
          onClick={save}
          className="uv-btn-primary h-11 rounded-xl px-5 text-sm font-semibold disabled:opacity-50"
        >
          {t("engage.jtSave")}
        </button>
        {saved ? (
          <Pill tone="bg-hue-mint-soft text-hue-mint" icon={CheckCircle2}>
            {t("engage.jtSaved", {
              day: which === "today" ? v.todayLabel : v.yesterdayLabel,
            })}
          </Pill>
        ) : entry?.pain != null ? (
          <span className="text-xs text-muted-foreground">
            {t("engage.jtNotedAlready", {
              day: which === "today" ? v.todayLabel : v.yesterdayLabel,
            })}
          </span>
        ) : null}
      </div>
    </Card>
  );
}

function FlareCard({ v }: { v: JointsView }) {
  const t = useT();
  const { locale } = useLocale();
  return (
    <Card
      icon={Flame}
      tone="bg-hue-peach-soft text-hue-peach"
      title={t("engage.jtFlareTitle")}
      hint={t("engage.jtFlareIntro")}
      testId="jt-flare"
    >
      <ol className="flex flex-col gap-2">
        {v.flareSteps.map((s, i) => (
          <li
            key={s.key}
            className="flex items-start gap-3 rounded-2xl bg-muted/50 p-3 text-sm"
          >
            <span className="grid size-7 shrink-0 place-items-center rounded-full bg-hue-peach-soft text-xs font-bold text-hue-peach">
              {i + 1}
            </span>
            <span className="pt-0.5">
              {locale === "hi" ? s.textHi : s.text}
            </span>
          </li>
        ))}
      </ol>
    </Card>
  );
}

function ExerciseCard({ v, busy, send }: Props) {
  const t = useT();
  const { locale } = useLocale();
  const hi = locale === "hi";
  const done = v.todayEntry?.exercised ?? false;
  return (
    <Card
      icon={Dumbbell}
      tone="bg-hue-sky-soft text-hue-sky"
      title={t("engage.jtExTitle")}
      hint={t("engage.jtExHint")}
      testId="jt-exercises"
      aside={
        done ? (
          <Pill tone="bg-hue-mint-soft text-hue-mint" icon={CheckCircle2}>
            {t("engage.jtExDoneYes")}
          </Pill>
        ) : null
      }
    >
      {v.doctorPlan ? (
        <Link
          href="/patient/exercises"
          className="flex items-center gap-3 rounded-2xl bg-hue-teal-soft/60 p-3 text-sm"
        >
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-hue-teal text-white">
            <Stethoscope className="size-4" aria-hidden />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-semibold text-hue-teal">
              {t("engage.jtDoctorPlan")}
            </span>
            <span className="block text-xs text-muted-foreground">
              {t("engage.jtDoctorPlanHint")}
            </span>
          </span>
        </Link>
      ) : null}
      {v.exercises.map((g) => {
        const A = AREA[g.area];
        return (
          <div key={g.area} className="flex flex-col gap-2">
            <p className="flex items-center gap-2 text-sm font-semibold">
              <span
                className={cn(
                  "grid size-7 place-items-center rounded-lg",
                  A.tone,
                )}
              >
                <A.icon className="size-4" aria-hidden />
              </span>
              {hi ? g.labelHi : g.label}
            </p>
            <ul className="grid gap-2 lg:grid-cols-2">
              {g.items.map((e, i) => (
                <li key={e.key}>
                  <details className="group rounded-2xl bg-muted/50 p-3">
                    <summary className="flex cursor-pointer list-none items-start gap-3">
                      <span
                        className={cn(
                          "grid size-8 shrink-0 place-items-center rounded-xl text-xs font-bold",
                          A.tone,
                        )}
                      >
                        {i + 1}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-semibold">
                          {hi ? e.titleHi : e.title}
                        </span>
                        <span className="block text-xs text-muted-foreground">
                          {hi ? e.doseHi : e.dose}
                        </span>
                      </span>
                      <ChevronDown
                        className="mt-1 size-4 shrink-0 transition-transform group-open:rotate-180"
                        aria-hidden
                      />
                    </summary>
                    <ol className="mt-3 flex list-decimal flex-col gap-1 pl-9 text-sm">
                      {(hi ? e.stepsHi : e.steps).map((s, j) => (
                        <li key={j}>{s}</li>
                      ))}
                    </ol>
                    {(hi ? e.cautionHi : e.caution) ? (
                      <p className="mt-2 flex items-start gap-2 pl-9 text-xs text-hue-amber">
                        <Info
                          className="mt-0.5 size-3.5 shrink-0"
                          aria-hidden
                        />
                        {hi ? e.cautionHi : e.caution}
                      </p>
                    ) : null}
                  </details>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
      <button
        type="button"
        disabled={busy === "exercised"}
        onClick={() => send("exercised", { action: "exercised", done: !done })}
        className={cn(
          "inline-flex h-11 w-fit items-center gap-2 rounded-xl px-5 text-sm font-semibold disabled:opacity-50",
          done
            ? "border border-border bg-background hover:bg-muted"
            : "uv-btn-primary",
        )}
      >
        {done ? (
          t("engage.jtExUndo")
        ) : (
          <>
            <ThumbsUp className="size-4" aria-hidden />
            {t("engage.jtExDone")}
          </>
        )}
      </button>
    </Card>
  );
}

function Stat({
  icon: Icon,
  tone,
  label,
  value,
  sub,
  className,
}: {
  icon: LucideIcon;
  tone: string;
  label: string;
  value: string;
  sub?: string | null;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex items-center gap-2.5 rounded-2xl bg-muted/50 p-2.5 sm:gap-3 sm:p-3",
        className,
      )}
    >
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
        <p className="text-sm font-semibold tabular-nums sm:text-base">
          {value}
        </p>
        {sub ? <p className="text-xs text-muted-foreground">{sub}</p> : null}
      </div>
    </div>
  );
}

const TREND = {
  better: { icon: TrendingDown, tone: "bg-hue-mint-soft text-hue-mint" },
  same: { icon: Minus, tone: "bg-hue-sky-soft text-hue-sky" },
  worse: { icon: TrendingUp, tone: "bg-hue-amber-soft text-hue-amber" },
} as const;

function WeekCard({ v }: { v: JointsView }) {
  const t = useT();
  const w = v.week;
  const tr = w.trend ? TREND[w.trend] : null;
  return (
    <Card
      icon={CalendarDays}
      tone="bg-hue-lavender-soft text-hue-lavender"
      title={t("engage.jtWeekTitle")}
      hint={t("engage.jtWeekHint", { n: w.daysNoted })}
      aside={
        tr && w.trend ? (
          <span data-testid="jt-trend">
            <Pill tone={tr.tone} icon={tr.icon}>
              {t(k(`engage.jtTrend${w.trend}`))}
            </Pill>
          </span>
        ) : null
      }
    >
      <div
        className="grid grid-cols-2 gap-2 lg:grid-cols-3"
        data-testid="jt-week"
      >
        <Stat
          icon={w.avgBand ? JT_BAND[w.avgBand].icon : Smile}
          tone={
            w.avgBand ? JT_BAND[w.avgBand].soft : "bg-muted text-foreground"
          }
          label={t("engage.jtAvgPain")}
          value={
            w.avgPain != null
              ? t("engage.jtOf10", { n: w.avgPain.toFixed(1) })
              : "–"
          }
          sub={w.avgBand ? t(k(`engage.jtBand${w.avgBand}`)) : null}
        />
        <Stat
          icon={Smile}
          tone="bg-hue-mint-soft text-hue-mint"
          label={t("engage.jtBestDay")}
          value={w.best ? w.best.label : "–"}
          sub={w.best ? t("engage.jtPainN", { n: w.best.pain }) : null}
        />
        <Stat
          icon={Frown}
          tone="bg-hue-rose-soft text-hue-rose"
          label={t("engage.jtHardDay")}
          value={w.worst ? w.worst.label : "–"}
          sub={w.worst ? t("engage.jtPainN", { n: w.worst.pain }) : null}
        />
        <Stat
          icon={Dumbbell}
          tone="bg-hue-sky-soft text-hue-sky"
          label={t("engage.jtExDays")}
          value={`${w.exerciseDays}/7`}
        />
        <Stat
          icon={Flame}
          tone="bg-hue-peach-soft text-hue-peach"
          label={t("engage.jtFlareDays")}
          value={String(w.flareDays)}
        />
        <Stat
          icon={tr ? tr.icon : LineChart}
          tone={tr ? tr.tone : "bg-hue-teal-soft text-hue-teal"}
          label={t("engage.jtTrendLabel")}
          className="col-span-2 lg:col-span-1"
          value={w.trend ? t(k(`engage.jtTrend${w.trend}`)) : "–"}
          sub={
            w.prevAvg != null
              ? t("engage.jtLastWeekAvg", { n: w.prevAvg.toFixed(1) })
              : t("engage.jtTrendNone")
          }
        />
      </div>
      <div className="flex flex-col gap-2">
        <p className="text-sm font-semibold">{t("engage.jtLast14")}</p>
        <div className="flex gap-1" data-testid="jt-last14">
          {v.last14.map((d) => (
            <span
              key={d.day}
              title={`${d.label}${d.band ? ` · ${t(k(`engage.jtBand${d.band}`))}` : ""}`}
              className={cn(
                "relative h-7 flex-1 rounded-md",
                d.band
                  ? JT_BAND[d.band].dot
                  : d.state === "before"
                    ? "bg-transparent"
                    : d.state === "open"
                      ? "border border-dashed border-foreground/30"
                      : "bg-foreground/10",
              )}
            >
              {d.exercised ? (
                <i className="absolute bottom-1 left-1/2 size-1.5 -translate-x-1/2 rounded-full bg-white not-italic" />
              ) : null}
            </span>
          ))}
        </div>
        <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
          {BANDS.map((b) => (
            <span key={b} className="flex items-center gap-1.5">
              <span className={cn("size-2.5 rounded-full", JT_BAND[b].dot)} />
              {t(k(`engage.jtBand${b}`))}
            </span>
          ))}
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-full bg-foreground/10" />
            {t("engage.jtLegendNone")}
          </span>
          <span className="flex items-center gap-1.5">
            <span className="grid size-3 place-items-center rounded-sm bg-hue-mint">
              <span className="size-1 rounded-full bg-white" />
            </span>
            {t("engage.jtLegendEx")}
          </span>
        </div>
      </div>
    </Card>
  );
}

function ChartCard({ v }: { v: JointsView }) {
  const t = useT();
  const pts = v.chart.points;
  const W = 600;
  const H = 160;
  const pad = 10;
  const x = (i: number) => pad + (i / 29) * (W - 2 * pad);
  const y = (p: number) => H - pad - (p / 10) * (H - 2 * pad);
  return (
    <Card
      icon={LineChart}
      tone="bg-hue-teal-soft text-hue-teal"
      title={t("engage.jtChartTitle")}
      hint={`${v.chart.fromLabel} – ${v.chart.toLabel}`}
    >
      {!pts.length ? (
        <p className="text-sm text-muted-foreground">
          {t("engage.jtChartEmpty")}
        </p>
      ) : (
        <div className="flex flex-col gap-2">
          <svg
            viewBox={`0 0 ${W} ${H}`}
            role="img"
            aria-label={t("engage.jtChartTitle")}
            className="h-40 w-full"
            preserveAspectRatio="none"
          >
            <rect
              x={0}
              width={W}
              y={y(10)}
              height={y(6.5) - y(10)}
              fill="var(--color-hue-rose)"
              opacity={0.08}
            />
            <rect
              x={0}
              width={W}
              y={y(6.5)}
              height={y(3.5) - y(6.5)}
              fill="var(--color-hue-amber)"
              opacity={0.08}
            />
            <rect
              x={0}
              width={W}
              y={y(3.5)}
              height={y(0) - y(3.5)}
              fill="var(--color-hue-mint)"
              opacity={0.1}
            />
            <polyline
              points={pts.map((p) => `${x(p.index)},${y(p.pain)}`).join(" ")}
              fill="none"
              stroke="var(--color-hue-teal)"
              strokeWidth={2}
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
            {pts.map((p) => (
              <circle
                key={p.day}
                cx={x(p.index)}
                cy={y(p.pain)}
                r={4}
                fill={JT_BAND[bandOf(p.pain)].fill}
              >
                <title>{`${p.label}: ${p.pain}/10`}</title>
              </circle>
            ))}
          </svg>
          <div className="flex justify-between text-xs text-muted-foreground tabular-nums">
            <span>{v.chart.fromLabel}</span>
            <span>{v.chart.toLabel}</span>
          </div>
        </div>
      )}
    </Card>
  );
}

function TipsCard({ v }: { v: JointsView }) {
  const t = useT();
  const { locale } = useLocale();
  if (!v.tips.length) return null;
  return (
    <Card
      icon={Lightbulb}
      tone="bg-hue-amber-soft text-hue-amber"
      title={t("engage.jtTipsTitle")}
    >
      <div className="grid gap-3 lg:grid-cols-2">
        {v.tips.map((g) => {
          const A = AREA[g.area];
          return (
            <div key={g.area} className="flex flex-col gap-2">
              <p className="flex items-center gap-2 text-sm font-semibold">
                <span
                  className={cn(
                    "grid size-7 place-items-center rounded-lg",
                    A.tone,
                  )}
                >
                  <A.icon className="size-4" aria-hidden />
                </span>
                {locale === "hi" ? g.labelHi : g.label}
              </p>
              <ul className="flex flex-col gap-2">
                {g.tips.map((s) => (
                  <li
                    key={s.key}
                    className="flex items-start gap-2 rounded-2xl bg-muted/50 p-3 text-sm"
                  >
                    <CheckCircle2
                      className={cn(
                        "mt-0.5 size-4 shrink-0",
                        A.tone.split(" ")[1],
                      )}
                      aria-hidden
                    />
                    {locale === "hi" ? s.textHi : s.text}
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>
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
      title={t("engage.jtSettingsTitle")}
    >
      <div className="flex flex-wrap items-center gap-3">
        <Tile icon={Dumbbell} tone="bg-hue-sky-soft text-hue-sky" />
        <div className="min-w-[10rem] flex-1">
          <p className="font-semibold">{t("engage.jtExTime")}</p>
          <p className="text-sm text-muted-foreground">
            {t("engage.jtExTimeHint")}
          </p>
        </div>
        <select
          aria-label={t("engage.jtExTime")}
          value={p.exerciseTime ?? ""}
          disabled={busy === "settings"}
          onChange={(e) =>
            send("settings", {
              action: "settings",
              exerciseTime: e.target.value || null,
            })
          }
          className={cn(inputCls, "ml-14 w-32 sm:ml-0")}
        >
          <option value="">{t("engage.jtReminderOff")}</option>
          {REMINDER_TIMES.map((x) => (
            <option key={x} value={x}>
              {x}
            </option>
          ))}
        </select>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Tile icon={HeartHandshake} tone="bg-hue-rose-soft text-hue-rose" />
        <div className="min-w-[10rem] flex-1">
          <p className="font-semibold">{t("engage.jtFamily")}</p>
          <p className="text-sm text-muted-foreground">
            {v.helpers.length
              ? `${t("engage.jtFamilyHint")} · ${v.helpers.map((h) => h.name).join(", ")}`
              : t("engage.jtNoFamily")}
          </p>
        </div>
        <Switch
          on={p.familyAlerts}
          label={t("engage.jtFamily")}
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
        <div className="min-w-[10rem] flex-1">
          <p className="font-semibold">{t("engage.jtShareNums")}</p>
          <p className="text-sm text-muted-foreground">
            {t("engage.jtShareNumsHint")}
          </p>
        </div>
        <Switch
          on={p.shareFamily}
          label={t("engage.jtShareNums")}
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

function Footer({ v, busy, send, onEdit }: Props & { onEdit: () => void }) {
  const t = useT();
  return (
    <div className="flex flex-col gap-2 text-sm text-muted-foreground">
      <Link
        href="/patient/joints/diary"
        className="flex w-fit items-center gap-2 font-medium text-primary hover:underline"
        data-testid="jt-diary-link"
      >
        <Printer className="size-4" aria-hidden />
        {t("engage.jtPrintDiary")}
      </Link>
      <p className="flex items-start gap-2">
        <Gift className="mt-0.5 size-4 shrink-0 text-hue-peach" aria-hidden />
        {t("engage.jtPointsHint")}
      </p>
      <p className="flex items-start gap-2">
        <Lock className="mt-0.5 size-4 shrink-0 text-hue-teal" aria-hidden />
        {t("engage.jtPrivate")}
      </p>
      <p className="flex items-start gap-2">
        <Info className="mt-0.5 size-4 shrink-0 text-hue-sky" aria-hidden />
        {t("engage.jtNotAdvice")}
      </p>
      {v.plan!.reviewLabel || v.plan!.startedBy ? (
        <p
          className="flex flex-wrap items-center gap-x-3 gap-y-1"
          data-testid="jt-review"
        >
          {v.plan!.reviewLabel ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-hue-sky-soft px-2.5 py-0.5 text-xs font-medium whitespace-nowrap text-hue-sky">
              <CalendarDays className="size-3.5 shrink-0" aria-hidden />
              {t("engage.jtReviewOn", { day: v.plan!.reviewLabel })}
            </span>
          ) : null}
          {v.plan!.startedBy ? (
            <span className="inline-flex items-center gap-1.5 text-xs">
              <Stethoscope
                className="size-3.5 shrink-0 text-hue-lavender"
                aria-hidden
              />
              {t("engage.jtStartedBy", { doctor: v.plan!.startedBy })}
            </span>
          ) : null}
        </p>
      ) : null}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
        <span>{t("engage.jtSince", { day: v.plan!.startLabel })}</span>
        <button
          type="button"
          onClick={onEdit}
          className="underline-offset-2 hover:underline"
        >
          {t("engage.jtEdit")}
        </button>
        <button
          type="button"
          disabled={busy === "stop"}
          onClick={() => send("stop", { action: "stop" })}
          className="underline-offset-2 hover:underline"
        >
          {t("engage.jtStop")}
        </button>
      </div>
    </div>
  );
}
