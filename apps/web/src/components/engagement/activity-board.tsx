"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Activity,
  Bike,
  CalendarCheck,
  CalendarPlus,
  Dumbbell,
  Footprints,
  HeartPulse,
  Info,
  Music,
  PersonStanding,
  Smartphone,
  Stethoscope,
  Plus,
  Target,
  Timer,
  Trash2,
  TrendingUp,
  Volleyball,
  Waves,
  type LucideIcon,
} from "lucide-react";
import type { ActivityView, GoalDto } from "@docbook/business-logic";
import type { MessageKey } from "@docbook/i18n";
import { useT } from "@/components/i18n/locale-provider";
import { DateField } from "@/components/forms/date-field";
import { askConfirm } from "@/components/ui/ask";
import { DataList } from "@/components/ui/data-list/data-list";
import { formatDate, formatDateKey, formatDateTime } from "@/lib/format-ist";
import { DayChart } from "./day-chart";
import { GoalCard } from "./goals-board";

const BUILT_IN: Record<string, { key: MessageKey; icon: LucideIcon; tone: string }> = {
  walk: { key: "activity.w_walk", icon: Footprints, tone: "bg-hue-teal-soft text-hue-teal" },
  run: { key: "activity.w_run", icon: TrendingUp, tone: "bg-hue-peach-soft text-hue-peach" },
  cycle: { key: "activity.w_cycle", icon: Bike, tone: "bg-hue-sky-soft text-hue-sky" },
  yoga: { key: "activity.w_yoga", icon: PersonStanding, tone: "bg-hue-lavender-soft text-hue-lavender" },
  gym: { key: "activity.w_gym", icon: Dumbbell, tone: "bg-hue-amber-soft text-hue-amber" },
  swim: { key: "activity.w_swim", icon: Waves, tone: "bg-hue-sky-soft text-hue-sky" },
  dance: { key: "activity.w_dance", icon: Music, tone: "bg-hue-rose-soft text-hue-rose" },
  sport: { key: "activity.w_sport", icon: Volleyball, tone: "bg-hue-mint-soft text-hue-mint" },
  workout: { key: "activity.workout", icon: Activity, tone: "bg-hue-peach-soft text-hue-peach" },
};
const EFFORT: MessageKey[] = ["activity.easy", "activity.medium", "activity.hard"];
const READING: Record<string, { key: MessageKey; unit: string; tone: string }> = {
  bp: { key: "engage.v_bp", unit: "mmHg", tone: "text-hue-rose" },
  sugar: { key: "engage.v_sugar", unit: "mg/dL", tone: "text-hue-amber" },
  weight: { key: "engage.v_weight", unit: "kg", tone: "text-hue-sky" },
  pulse: { key: "engage.v_pulse", unit: "bpm", tone: "text-hue-lavender" },
  heart: { key: "activity.heart", unit: "bpm", tone: "text-hue-rose" },
  resting: { key: "activity.resting", unit: "bpm", tone: "text-hue-peach" },
  sleep: { key: "activity.sleep", unit: "h", tone: "text-hue-lavender" },
};
const num = (n: number) => n.toLocaleString("en-IN");
const label = "flex min-w-0 flex-col gap-1 text-xs font-medium text-muted-foreground";

async function send(url: string, method: string, body?: unknown): Promise<{ ok: boolean; message?: string }> {
  const res = await fetch(url, {
    method,
    ...(body ? { headers: { "content-type": "application/json" }, body: JSON.stringify(body) } : {}),
  }).catch(() => null);
  return { ok: Boolean(res?.ok), message: res && !res.ok ? (await res.json().catch(() => null))?.message : undefined };
}

function Heading({ icon: Icon, tone, title, aside }: { icon: LucideIcon; tone: string; title: string; aside?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${tone}`}>
        <Icon className="size-5" aria-hidden />
      </span>
      <h2 className="mr-auto text-sm font-semibold">{title}</h2>
      {aside}
    </div>
  );
}

const chip = (on: boolean) =>
  `min-h-9 rounded-full px-3.5 text-sm font-medium transition-colors ${on ? "bg-primary text-primary-foreground" : "bg-muted text-foreground hover:bg-muted/70"}`;

/** Steps, workouts, goals and charts for one person. */
export function ActivityBoard({ view, goals }: { view: ActivityView; goals: GoalDto[] }) {
  const t = useT();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ at: "day" | "workout" | "goal" | "list" | "phone" | "share"; text: string; ok: boolean } | null>(null);
  const [day, setDay] = useState(() => dayForm(view, view.today));
  const [w, setW] = useState({ date: view.today, kind: view.workoutTypes[0] ?? "", minutes: "30", effort: "2" });
  const [list, setList] = useState<"days" | "workouts">("days");
  const kinds = Object.keys(READING).filter((k) => view.readings.some((r) => r.type === k));
  const [reading, setReading] = useState(kinds[0] ?? "");

  const workout = (k: string) => {
    const b = BUILT_IN[k.toLowerCase()];
    return b ? { ...b, name: t(b.key) } : { icon: Activity, tone: "bg-muted text-muted-foreground", name: k };
  };
  const open = (days: number, who: string | null) => {
    const q = new URLSearchParams({ days: String(days), ...(who ? { member: who } : {}) });
    start(() => router.push(`/patient/activity?${q}`, { scroll: false }));
  };

  async function run(at: NonNullable<typeof msg>["at"], work: () => ReturnType<typeof send>) {
    setBusy(true);
    setMsg(null);
    const r = await work();
    setBusy(false);
    setMsg({ at, ok: r.ok, text: r.ok ? t("activity.saved") : (r.message ?? t("activity.failed")) });
    if (r.ok) start(() => router.refresh());
  }
  const note = (at: NonNullable<typeof msg>["at"]) => (
    <p role="status" className={`text-sm ${msg?.ok ? "text-hue-mint" : "text-destructive"}`} hidden={msg?.at !== at}>
      {msg?.at === at ? msg.text : ""}
    </p>
  );
  const member = view.member ?? undefined;
  const stopPhone = async (deleteData: boolean) => {
    if (!(await askConfirm(t(deleteData ? "activity.phoneDeleteAsk" : "activity.phoneStopAsk"), { destructive: true }))) return;
    await run("phone", () => send(`/api/v1/me/activity/phone${deleteData ? "?data=1" : ""}`, "DELETE"));
  };
  const startTarget = async (list: ReturnType<typeof targetsOf>) => {
    let res = await send("/api/v1/me/goals", "POST", list[0]);
    if (res.ok && list[1]) res = await send("/api/v1/me/goals", "POST", list[1]);
    return res;
  };
  const dropTarget = async (id: string) => {
    if (!(await askConfirm(t("activity.targetRemoveAsk"), { destructive: true }))) return;
    await run("goal", () => send(`/api/v1/me/activity/doctors?doctor=${encodeURIComponent(id)}`, "DELETE"));
  };
  const removeDay = async (date: string) => {
    if (!(await askConfirm(t("activity.removeAsk"), { destructive: true }))) return;
    const q = new URLSearchParams({ date, ...(member ? { member } : {}) });
    await run("list", () => send(`/api/v1/me/activity?${q}`, "DELETE"));
  };
  const removeWorkout = async (id: string) => {
    if (!(await askConfirm(t("activity.removeAsk"), { destructive: true }))) return;
    await run("list", () => send(`/api/v1/me/activity/sessions/${id}`, "DELETE"));
  };

  const days = view.points.map((p) => p.date);
  const s = view.summary;
  const change = s.avgSteps != null && view.before.avgSteps ? Math.round((s.avgSteps / view.before.avgSteps - 1) * 100) : null;
  const stats = [
    { icon: Footprints, tone: "bg-hue-teal-soft text-hue-teal", name: t("activity.stepsToday"), value: view.todayPoint.steps },
    {
      icon: TrendingUp,
      tone: "bg-hue-sky-soft text-hue-sky",
      name: t("activity.avgSteps"),
      value: s.avgSteps,
      sub: change == null ? null : t("activity.compared", { change: `${change > 0 ? "+" : ""}${change}%`, n: view.days }),
    },
    { icon: Timer, tone: "bg-hue-peach-soft text-hue-peach", name: t("activity.activeMinutes"), value: s.totalMinutes },
    {
      icon: CalendarCheck,
      tone: "bg-hue-lavender-soft text-hue-lavender",
      name: t("activity.activeDays"),
      value: s.activeDays,
      sub: t("activity.ofDays", { n: view.days }),
    },
  ];
  // A doctor's target takes the place of our own suggestion.
  const fromDoctor = new Set((view.doctors ?? []).flatMap((d) => (d.target ? targetsOf(d.target).map((g) => g.kind) : [])));
  const stepGoal = view.member ? undefined : goals.find((g) => g.kind === "steps");
  const suggestions = view.suggested
    ? (["steps", "active"] as const)
        .filter((k) => !goals.some((g) => g.kind === k) && !fromDoctor.has(k))
        .map((k) => ({ kind: k, target: view.suggested![k] }))
    : [];
  const dayRows = view.points.filter((p) => p.steps != null || p.distanceKm != null || p.calories != null).reverse();
  const r = READING[reading];
  const readingOf = (pick: (x: ActivityView["readings"][number]) => number | null) =>
    days.map((d) => {
      const v = view.readings
        .filter((x) => x.type === reading && x.date === d)
        .map(pick)
        .filter((x): x is number => x != null);
      return v.length ? Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 10) / 10 : null;
    });
  const del = (onClick: () => void) => (
    <button
      type="button"
      onClick={onClick}
      disabled={busy}
      aria-label={t("activity.remove")}
      className="grid size-8 place-items-center rounded-full text-muted-foreground hover:text-destructive"
    >
      <Trash2 className="size-4" aria-hidden />
    </button>
  );

  return (
    <div className="flex flex-col gap-4" aria-busy={pending}>
      <div className="flex flex-wrap items-center gap-2">
        {([7, 30, 90] as const).map((n) => (
          <button
            key={n}
            type="button"
            aria-pressed={view.days === n}
            onClick={() => open(n, view.member)}
            className={chip(view.days === n)}
          >
            {t("activity.lastDays", { n })}
          </button>
        ))}
        {view.people.length ? (
          <label className="ml-auto flex items-center gap-2 text-sm text-muted-foreground">
            {t("activity.forWhom")}
            <select value={view.member ?? ""} onChange={(e) => open(view.days, e.target.value)} className="uv-input h-9 w-auto">
              <option value="">{t("activity.me")}</option>
              {view.people.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
        ) : null}
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map((x) => (
          <div key={x.name} className="uv-panel flex items-start gap-3 p-3.5">
            <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${x.tone}`}>
              <x.icon className="size-5" aria-hidden />
            </span>
            <div className="min-w-0">
              <p className="text-xs text-muted-foreground">{x.name}</p>
              <p className="text-xl font-semibold tabular-nums">{x.value == null ? "–" : num(x.value)}</p>
              {x.sub ? <p className="text-xs text-muted-foreground">{x.sub}</p> : null}
            </div>
          </div>
        ))}
      </div>

      {view.restingUp ? (
        <p role="status" className="uv-panel flex items-center gap-3 p-4 text-sm">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-hue-amber-soft text-hue-amber">
            <HeartPulse className="size-5" aria-hidden />
          </span>
          {t("activity.restingUp")}
        </p>
      ) : null}

      {view.phone ? <PhonePanel phone={view.phone} busy={busy} onStop={stopPhone} note={note("phone")} /> : null}

      <div className="grid gap-3 lg:grid-cols-2">
        <form
          className="uv-panel flex flex-col gap-3 p-4"
          onSubmit={(e) => {
            e.preventDefault();
            void run("day", () => send("/api/v1/me/activity", "PUT", { ...day, member }));
          }}
        >
          <Heading icon={CalendarPlus} tone="bg-hue-teal-soft text-hue-teal" title={t("activity.addDay")} />
          <div className="grid grid-cols-2 gap-3">
            <div className={label}>
              <span aria-hidden>{t("activity.date")}</span>
              <DateField
                required
                aria-label={t("activity.date")}
                min={view.firstDay}
                max={view.today}
                value={day.date}
                onChange={(date) => setDay(dayForm(view, date))}
              />
            </div>
            {(["steps", "distanceKm", "calories"] as const).map((k) => (
              <label key={k} className={label}>
                {t(k === "steps" ? "activity.steps" : k === "distanceKm" ? "activity.distance" : "activity.calories")}
                <input
                  type="number"
                  min={0}
                  step={k === "distanceKm" ? "any" : 1}
                  inputMode={k === "distanceKm" ? "decimal" : "numeric"}
                  value={day[k]}
                  onChange={(e) => setDay({ ...day, [k]: e.target.value })}
                  className="uv-input"
                />
              </label>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button type="submit" disabled={busy || !(day.steps || day.distanceKm || day.calories)} className="uv-btn-primary h-10 px-5">
              {t("activity.save")}
            </button>
            {note("day")}
          </div>
        </form>

        <form
          className="uv-panel flex flex-col gap-3 p-4"
          onSubmit={(e) => {
            e.preventDefault();
            void run("workout", () =>
              send("/api/v1/me/activity/sessions", "POST", { ...w, minutes: Number(w.minutes), effort: Number(w.effort), member }),
            );
          }}
        >
          <Heading icon={Dumbbell} tone="bg-hue-peach-soft text-hue-peach" title={t("activity.addWorkout")} />
          <div className="grid grid-cols-2 gap-3">
            <label className={label}>
              {t("activity.workout")}
              <select value={w.kind} onChange={(e) => setW({ ...w, kind: e.target.value })} className="uv-input">
                {view.workoutTypes.map((k) => (
                  <option key={k} value={k}>
                    {workout(k).name}
                  </option>
                ))}
              </select>
            </label>
            <label className={label}>
              {t("activity.minutes")}
              <input
                type="number"
                min={1}
                max={600}
                required
                inputMode="numeric"
                value={w.minutes}
                onChange={(e) => setW({ ...w, minutes: e.target.value })}
                className="uv-input"
              />
            </label>
            <label className={label}>
              {t("activity.effort")}
              <select value={w.effort} onChange={(e) => setW({ ...w, effort: e.target.value })} className="uv-input">
                {EFFORT.map((k, i) => (
                  <option key={k} value={i + 1}>
                    {t(k)}
                  </option>
                ))}
              </select>
            </label>
            <div className={label}>
              <span aria-hidden>{t("activity.date")}</span>
              <DateField
                required
                aria-label={t("activity.date")}
                min={view.firstDay}
                max={view.today}
                value={w.date}
                onChange={(date) => setW({ ...w, date })}
              />
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={busy || !w.kind || !w.minutes}
              className="uv-btn-primary inline-flex h-10 items-center gap-2 px-5"
            >
              <Plus className="size-4" aria-hidden />
              {t("activity.save")}
            </button>
            {note("workout")}
          </div>
        </form>
      </div>

      <div className="grid gap-3 lg:grid-cols-2">
        <section className="uv-panel flex flex-col gap-3 p-4">
          <Heading icon={Footprints} tone="bg-hue-teal-soft text-hue-teal" title={t("activity.steps")} />
          {s.stepDays ? (
            <DayChart
              kind="columns"
              days={days}
              label={`${t("activity.avgSteps")}: ${num(s.avgSteps ?? 0)}`}
              unit={t("activity.steps").toLowerCase()}
              series={[{ label: t("activity.steps"), className: "text-hue-teal", values: view.points.map((p) => p.steps) }]}
              target={stepGoal?.target}
              targetLabel={stepGoal ? t("activity.goalLine", { n: num(stepGoal.target) }) : undefined}
            />
          ) : (
            <p className="text-sm text-muted-foreground">{t("activity.noDays")}</p>
          )}
        </section>
        <section className="uv-panel flex flex-col gap-3 p-4">
          <Heading icon={Timer} tone="bg-hue-peach-soft text-hue-peach" title={t("activity.activeMinutes")} />
          {s.totalMinutes ? (
            <DayChart
              kind="columns"
              days={days}
              label={`${t("activity.activeMinutes")}: ${num(s.totalMinutes)}`}
              unit={t("activity.minutes").toLowerCase()}
              series={[{ label: t("activity.activeMinutes"), className: "text-hue-peach", values: view.points.map((p) => p.minutes) }]}
            />
          ) : (
            <p className="text-sm text-muted-foreground">{t("activity.noWorkouts")}</p>
          )}
        </section>
        <section className="uv-panel flex flex-col gap-3 p-4 lg:col-span-2">
          <Heading
            icon={HeartPulse}
            tone="bg-hue-rose-soft text-hue-rose"
            title={t("activity.readings")}
            aside={
              kinds.length > 1 ? (
                <div className="flex flex-wrap gap-2">
                  {kinds.map((k) => (
                    <button
                      key={k}
                      type="button"
                      aria-pressed={k === reading}
                      onClick={() => setReading(k)}
                      className={chip(k === reading)}
                    >
                      {t(READING[k]!.key)}
                    </button>
                  ))}
                </div>
              ) : kinds.length ? (
                <span className="text-sm text-muted-foreground">{t(READING[kinds[0]!]!.key)}</span>
              ) : null
            }
          />
          {r ? (
            <DayChart
              kind="lines"
              days={days}
              label={t(r.key)}
              unit={r.unit}
              series={
                reading === "bp" || reading === "heart"
                  ? [
                      {
                        label: t(reading === "bp" ? "activity.bpTop" : "activity.highest"),
                        className: "text-hue-rose",
                        values: readingOf((x) => x.value),
                      },
                      {
                        label: t(reading === "bp" ? "activity.bpBottom" : "activity.lowest"),
                        className: "text-hue-sky",
                        values: readingOf((x) => x.value2),
                      },
                    ]
                  : [{ label: t(r.key), className: r.tone, values: readingOf((x) => x.value) }]
              }
            />
          ) : (
            <p className="text-sm text-muted-foreground">{t("activity.noReadings")}</p>
          )}
        </section>
      </div>

      {view.member ? null : (
        <section className="flex flex-col gap-3">
          <Heading
            icon={Target}
            tone="bg-hue-mint-soft text-hue-mint"
            title={t("activity.goals")}
            aside={
              <Link href="/patient/goals" className="text-sm font-medium text-primary hover:underline">
                {t("activity.allGoals")}
              </Link>
            }
          />
          <ul className="grid gap-3 md:grid-cols-2">
            {goals.map((g) => (
              <GoalCard key={g.id} g={g} />
            ))}
            {(view.doctors ?? []).flatMap((d) =>
              d.target
                ? [
                    <li key={d.id} className="uv-panel flex items-start gap-3 p-4">
                      <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-hue-sky-soft text-hue-sky">
                        <Stethoscope className="size-5" aria-hidden />
                      </span>
                      <div className="flex min-w-0 flex-1 flex-col items-start gap-2">
                        <div>
                          <p className="text-xs text-muted-foreground">
                            {t("activity.targetFrom", { name: d.name })} · {formatDate(d.target.setAt)}
                          </p>
                          {targetsOf(d.target).map((g) => (
                            <p key={g.kind} className="font-semibold">
                              {t(g.kind === "steps" ? "activity.goalSteps" : "activity.goalActive", { n: num(g.target) })}
                            </p>
                          ))}
                          {d.target.note ? <p className="text-sm">{d.target.note}</p> : null}
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {targetsOf(d.target).some((g) => !goals.some((x) => x.kind === g.kind)) ? (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                void run("goal", () =>
                                  startTarget(targetsOf(d.target!).filter((g) => !goals.some((x) => x.kind === g.kind))),
                                )
                              }
                              className="uv-btn-ghost h-9 px-4 text-sm"
                            >
                              {t("activity.startGoal")}
                            </button>
                          ) : null}
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void dropTarget(d.id)}
                            className="uv-btn-ghost h-9 px-4 text-sm"
                          >
                            {t("activity.targetRemove")}
                          </button>
                        </div>
                      </div>
                    </li>,
                  ]
                : [],
            )}
            {suggestions.map((g) => (
              <li key={g.kind} className="uv-panel flex items-start gap-3 p-4">
                <span
                  className={`grid size-11 shrink-0 place-items-center rounded-2xl ${g.kind === "steps" ? "bg-hue-teal-soft text-hue-teal" : "bg-hue-peach-soft text-hue-peach"}`}
                >
                  {g.kind === "steps" ? <Footprints className="size-5" aria-hidden /> : <Timer className="size-5" aria-hidden />}
                </span>
                <div className="flex min-w-0 flex-1 flex-col items-start gap-2">
                  <div>
                    <p className="font-semibold">
                      {t(g.kind === "steps" ? "activity.goalSteps" : "activity.goalActive", { n: num(g.target) })}
                    </p>
                    <p className="text-xs text-muted-foreground">{t("activity.goalWhy")}</p>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void run("goal", () => send("/api/v1/me/goals", "POST", g))}
                    className="uv-btn-ghost h-9 px-4 text-sm"
                  >
                    {t("activity.startGoal")}
                  </button>
                </div>
              </li>
            ))}
          </ul>
          {note("goal")}
        </section>
      )}

      {view.doctors ? (
        <section className="uv-panel flex flex-col gap-3 p-4">
          <Heading icon={Stethoscope} tone="bg-hue-sky-soft text-hue-sky" title={t("activity.share")} />
          <p className="text-sm text-muted-foreground">{t("activity.shareIntro")}</p>
          {view.doctors.length ? (
            <ul className="grid gap-x-6 sm:grid-cols-2">
              {view.doctors.map((d) => (
                <li key={d.id} className="flex items-center justify-between gap-3 border-t border-border py-3">
                  <span className="min-w-0 truncate text-sm font-medium">{d.name}</span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={d.sharing}
                    aria-label={d.name}
                    disabled={busy}
                    onClick={() =>
                      void run("share", () => send("/api/v1/me/activity/doctors", "PUT", { doctorId: d.id, share: !d.sharing }))
                    }
                    className={`relative h-6 w-10 shrink-0 rounded-full transition-colors ${d.sharing ? "bg-brand" : "bg-foreground/15"}`}
                  >
                    <span
                      className={`absolute top-0.5 size-5 rounded-full bg-white shadow-sm transition-[left] ${d.sharing ? "left-[18px]" : "left-0.5"}`}
                    />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm">{t("activity.shareNone")}</p>
          )}
          {note("share")}
        </section>
      ) : null}

      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {(["days", "workouts"] as const).map((k) => (
            <button key={k} type="button" aria-pressed={list === k} onClick={() => setList(k)} className={chip(list === k)}>
              {t(k === "days" ? "activity.daysList" : "activity.workoutsList")}
            </button>
          ))}
          {note("list")}
        </div>
        {list === "days" ? (
          <DataList
            listId="patient-activity-days"
            label={t("activity.daysList")}
            empty={<p className="uv-panel p-4 text-sm text-muted-foreground">{t("activity.noDays")}</p>}
            columns={[
              { id: "date", header: t("activity.date") },
              { id: "steps", header: t("activity.steps"), align: "right" },
              { id: "km", header: t("activity.distance"), align: "right" },
              { id: "kcal", header: t("activity.calories"), align: "right" },
              { id: "minutes", header: t("activity.activeMinutes"), align: "right" },
              { id: "actions", header: t("table.colActions"), actions: true },
            ]}
            rows={dayRows.map((p) => ({
              id: p.date,
              cells: {
                date: {
                  v: formatDateKey(p.date),
                  sort: p.date,
                  node: p.fromPhone ? <FromPhone text={formatDateKey(p.date)} /> : undefined,
                },
                steps: { v: p.steps, node: p.steps == null ? undefined : num(p.steps) },
                km: { v: p.distanceKm },
                kcal: { v: p.calories, node: p.calories == null ? undefined : num(p.calories) },
                minutes: { v: p.minutes },
                // The next sync would bring a phone day back, so it is removed by disconnecting.
                actions: { v: null, node: p.fromPhone && view.phone?.link ? undefined : del(() => void removeDay(p.date)) },
              },
            }))}
          />
        ) : (
          <DataList
            listId="patient-activity-workouts"
            label={t("activity.workoutsList")}
            empty={<p className="uv-panel p-4 text-sm text-muted-foreground">{t("activity.noWorkouts")}</p>}
            columns={[
              { id: "date", header: t("activity.date") },
              { id: "kind", header: t("activity.workout") },
              { id: "minutes", header: t("activity.minutes"), align: "right" },
              { id: "effort", header: t("activity.effort") },
              { id: "actions", header: t("table.colActions"), actions: true },
            ]}
            rows={view.sessions.map((x) => {
              const k = workout(x.kind);
              return {
                id: x.id,
                cells: {
                  date: { v: formatDateKey(x.date), sort: x.date },
                  kind: {
                    v: k.name,
                    node: (
                      <span className="inline-flex items-center gap-2">
                        <span className={`grid size-7 place-items-center rounded-lg ${k.tone}`}>
                          <k.icon className="size-4" aria-hidden />
                        </span>
                        {k.name}
                        {x.fromPhone ? <FromPhone /> : null}
                      </span>
                    ),
                  },
                  minutes: { v: x.minutes },
                  effort: { v: x.effort ? t(EFFORT[x.effort - 1] ?? EFFORT[1]!) : null, sort: x.effort },
                  actions: { v: null, node: del(() => void removeWorkout(x.id)) },
                },
              };
            })}
          />
        )}
      </section>

      <p className="flex items-start gap-2 text-xs text-muted-foreground">
        <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
        {t("activity.note")}
      </p>
    </div>
  );
}

/** A doctor's target as one or two goals. */
function targetsOf(x: { steps: number | null; active: number | null }) {
  return [
    ...(x.steps == null ? [] : [{ kind: "steps" as const, target: x.steps }]),
    ...(x.active == null ? [] : [{ kind: "active" as const, target: x.active }]),
  ];
}

/** Says that a row was counted by the phone, not typed. */
function FromPhone({ text }: { text?: string }) {
  const t = useT();
  return (
    <span className="inline-flex items-center gap-1.5">
      {text}
      <span title={t("activity.fromPhone")} className="grid size-6 place-items-center rounded-md bg-hue-sky-soft text-hue-sky">
        <Smartphone className="size-3.5" aria-hidden />
        <span className="sr-only">{t("activity.fromPhone")}</span>
      </span>
    </span>
  );
}

/** Phone sync as seen from the website: the phone itself connects in the app; stopping and deleting work here too. */
function PhonePanel({
  phone,
  busy,
  onStop,
  note,
}: {
  phone: NonNullable<ActivityView["phone"]>;
  busy: boolean;
  onStop: (deleteData: boolean) => void;
  note: React.ReactNode;
}) {
  const t = useT();
  if (!phone.enabled && !phone.link && !phone.hasData) return null;
  return (
    <section className="uv-panel flex flex-wrap items-center gap-3 p-4">
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-hue-sky-soft text-hue-sky">
        <Smartphone className="size-5" aria-hidden />
      </span>
      <div className="min-w-0 flex-1 basis-60">
        <h2 className="text-sm font-semibold">{t("activity.phone")}</h2>
        <p className="text-sm text-muted-foreground">
          {phone.link
            ? phone.link.lastSyncAt
              ? t("activity.phoneUpdated", { when: formatDateTime(phone.link.lastSyncAt) })
              : t("activity.phoneNotYet")
            : phone.enabled
              ? `${t("activity.phoneIntro")} ${t("activity.phoneOpenApp")}`
              : null}
        </p>
        {note}
      </div>
      <div className="flex flex-wrap gap-2">
        {phone.link ? (
          <button type="button" disabled={busy} onClick={() => onStop(false)} className="uv-btn-ghost h-9 px-4 text-sm">
            {t("activity.phoneStop")}
          </button>
        ) : null}
        {phone.hasData ? (
          <button type="button" disabled={busy} onClick={() => onStop(true)} className="uv-btn-ghost h-9 px-4 text-sm text-destructive">
            {t("activity.phoneDelete")}
          </button>
        ) : null}
      </div>
    </section>
  );
}

/** The day form holds what is already saved for that day, so saving again corrects it. */
function dayForm(view: ActivityView, date: string) {
  const p = view.saved.find((x) => x.date === date);
  return { date, steps: text(p?.steps), distanceKm: text(p?.distanceKm), calories: text(p?.calories) };
}
const text = (n: number | null | undefined) => (n == null ? "" : String(n));
