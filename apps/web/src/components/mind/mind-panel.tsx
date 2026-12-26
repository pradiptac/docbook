"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Annoyed,
  BedDouble,
  Bell,
  Briefcase,
  CalendarDays,
  ClipboardCheck,
  Coins,
  Frown,
  Gift,
  GraduationCap,
  HeartHandshake,
  HeartPulse,
  Home,
  Laugh,
  Leaf,
  Lightbulb,
  Lock,
  Meh,
  Moon,
  PhoneCall,
  Printer,
  Smile,
  Sparkles,
  Stethoscope,
  Sun,
  User,
  Users,
  Wind,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { MindView } from "@docbook/business-logic";
import type { MessageKey } from "@docbook/i18n";
import { useLocale, useT } from "@/components/i18n/locale-provider";
import { cn } from "@/lib/utils";

type Mood = MindView["moods"][number];
type Tag = MindView["tags"][number];
type Rested = MindView["rested"][number];
type Level = "fine" | "mood" | "worry" | "both";

const k = (s: string) => s as MessageKey;

export const MOOD: Record<
  Mood,
  { icon: LucideIcon; on: string; dot: string; tile: string }
> = {
  1: {
    icon: Frown,
    on: "border-hue-lavender bg-hue-lavender-soft text-hue-lavender ring-2 ring-hue-lavender/30",
    dot: "bg-hue-lavender",
    tile: "bg-hue-lavender-soft text-hue-lavender",
  },
  2: {
    icon: Annoyed,
    on: "border-hue-sky bg-hue-sky-soft text-hue-sky ring-2 ring-hue-sky/30",
    dot: "bg-hue-sky",
    tile: "bg-hue-sky-soft text-hue-sky",
  },
  3: {
    icon: Meh,
    on: "border-hue-amber bg-hue-amber-soft text-hue-amber ring-2 ring-hue-amber/30",
    dot: "bg-hue-amber",
    tile: "bg-hue-amber-soft text-hue-amber",
  },
  4: {
    icon: Smile,
    on: "border-hue-teal bg-hue-teal-soft text-hue-teal ring-2 ring-hue-teal/30",
    dot: "bg-hue-teal",
    tile: "bg-hue-teal-soft text-hue-teal",
  },
  5: {
    icon: Laugh,
    on: "border-hue-mint bg-hue-mint-soft text-hue-mint ring-2 ring-hue-mint/30",
    dot: "bg-hue-mint",
    tile: "bg-hue-mint-soft text-hue-mint",
  },
};

const TAG: Record<Tag, { icon: LucideIcon; tone: string }> = {
  work: { icon: Briefcase, tone: "bg-hue-sky-soft text-hue-sky" },
  family: { icon: Home, tone: "bg-hue-peach-soft text-hue-peach" },
  health: { icon: HeartPulse, tone: "bg-hue-rose-soft text-hue-rose" },
  money: { icon: Coins, tone: "bg-hue-amber-soft text-hue-amber" },
  sleep: { icon: Moon, tone: "bg-hue-lavender-soft text-hue-lavender" },
  study: { icon: GraduationCap, tone: "bg-hue-teal-soft text-hue-teal" },
  friends: { icon: Users, tone: "bg-hue-mint-soft text-hue-mint" },
  lonely: { icon: User, tone: "bg-hue-sky-soft text-hue-sky" },
};

const RESTED_TONE: Record<Rested, string> = {
  tired:
    "border-hue-lavender bg-hue-lavender-soft text-hue-lavender ring-2 ring-hue-lavender/30",
  okay: "border-hue-amber bg-hue-amber-soft text-hue-amber ring-2 ring-hue-amber/30",
  fresh:
    "border-hue-mint bg-hue-mint-soft text-hue-mint ring-2 ring-hue-mint/30",
};

const LEVEL_TONE: Record<Level, string> = {
  fine: "bg-hue-mint-soft text-hue-mint",
  mood: "bg-hue-lavender-soft text-hue-lavender",
  worry: "bg-hue-sky-soft text-hue-sky",
  both: "bg-hue-lavender-soft text-hue-lavender",
};

/** Reminder choices, every half hour from 06:00 to 23:00. */
const REMINDER_TIMES = Array.from({ length: 35 }, (_, i) => {
  const m = 6 * 60 + i * 30;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
});

function hours(t: ReturnType<typeof useT>, mins: number) {
  return t("engage.mindHours", { h: Math.floor(mins / 60), m: mins % 60 });
}

/** Plan P1: Calm mind, a mood and sleep companion. */
export function MindPanel({ initial }: { initial: MindView }) {
  const [v, setV] = useState(initial);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function send(key: string, body: unknown) {
    setBusy(key);
    setError(null);
    try {
      const res = await fetch("/api/v1/me/mind", {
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
      setV(j as MindView);
      return j as MindView;
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Could not save. Please try again.",
      );
      return null;
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      {error ? (
        <p
          role="alert"
          className="rounded-xl bg-hue-rose-soft px-4 py-2 text-sm text-hue-rose"
        >
          {error}
        </p>
      ) : null}
      {v.help ? <HelpCard v={v} /> : null}
      <TodayCard
        v={v}
        busy={busy === "day"}
        onSave={(body) => send("day", { action: "day", ...body })}
      />
      <div className="grid gap-4 lg:grid-cols-2">
        <WeekCard v={v} />
        <Last30 v={v} />
      </div>
      <CheckCard
        v={v}
        busy={busy === "check"}
        onSave={(answers) => send("check", { action: "check", answers })}
      />
      <ToolsCard v={v} />
      <SettingsCard
        v={v}
        busy={busy === "settings"}
        onSave={(body) => send("settings", { action: "settings", ...body })}
      />
      <Footer v={v} />
    </div>
  );
}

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

function Head({
  icon,
  tone,
  title,
  hint,
  right,
}: {
  icon: LucideIcon;
  tone: string;
  title: string;
  hint?: string;
  right?: React.ReactNode;
}) {
  return (
    <div className="flex items-center gap-3">
      <Tile icon={icon} tone={tone} />
      <div className="min-w-0 flex-1">
        <h2 className="text-lg font-semibold">{title}</h2>
        {hint ? <p className="text-sm text-muted-foreground">{hint}</p> : null}
      </div>
      {right}
    </div>
  );
}

function Chip({
  on,
  onClick,
  children,
  tone = "border-primary bg-primary/10 text-primary ring-2 ring-primary/20",
}: {
  on: boolean;
  onClick: () => void;
  children: React.ReactNode;
  tone?: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={cn(
        "inline-flex items-center gap-2 rounded-full border px-3.5 py-2 text-sm transition-colors",
        on
          ? cn("font-semibold", tone)
          : "border-border bg-background hover:border-primary/60",
      )}
    >
      {children}
    </button>
  );
}

function toggle<T>(list: T[], x: T) {
  return list.includes(x) ? list.filter((y) => y !== x) : [...list, x];
}

function HelpCard({ v }: { v: MindView }) {
  const t = useT();
  return (
    <section
      data-testid="mind-help"
      className="uv-panel flex flex-col gap-3 border-hue-lavender/40 bg-hue-lavender-soft/40 p-4 sm:p-5"
    >
      <Head
        icon={HeartHandshake}
        tone="bg-hue-lavender-soft text-hue-lavender"
        title={t("engage.mindHelpTitle")}
        hint={t(k(`engage.mindHelp${v.help}`))}
      />
      <p className="text-sm">{t("engage.mindHelpLine")}</p>
      <div className="flex flex-wrap gap-2">
        <a
          href={`tel:${v.helpline.tel}`}
          className="uv-btn-primary inline-flex h-10 items-center gap-2 px-4 text-sm"
        >
          <PhoneCall className="size-4" aria-hidden />
          {t("engage.mindCallLine", { number: v.helpline.number })}
        </a>
        <Link
          href="/doctors"
          className="inline-flex h-10 items-center gap-2 rounded-xl border border-border bg-background px-4 text-sm font-medium hover:border-primary/60"
        >
          <Stethoscope className="size-4" aria-hidden />
          {t("engage.mindBook")}
        </Link>
      </div>
    </section>
  );
}

type DayBody = {
  day: string;
  mood: Mood;
  tags: Tag[];
  note: string;
  bedtime: string;
  wakeTime: string;
  rested: Rested | "";
};

function TodayCard({
  v,
  busy,
  onSave,
}: {
  v: MindView;
  busy: boolean;
  onSave: (b: DayBody) => Promise<MindView | null>;
}) {
  const t = useT();
  const d = v.todayDay;
  const [open, setOpen] = useState(!d);
  const [forDay, setForDay] = useState(v.today);
  const [mood, setMood] = useState<Mood | null>(d?.mood ?? null);
  const [tags, setTags] = useState<Tag[]>(d?.tags ?? []);
  const [note, setNote] = useState(d?.note ?? "");
  const [bed, setBed] = useState(d?.bedtime ?? "");
  const [wake, setWake] = useState(d?.wakeTime ?? "");
  const [rested, setRested] = useState<Rested | "">(d?.rested ?? "");
  const yesterday = forDay !== v.today;

  function startFor(day: string) {
    const isToday = day === v.today;
    const src = isToday ? v.todayDay : null;
    setForDay(day);
    setMood(src?.mood ?? null);
    setTags(src?.tags ?? []);
    setNote(src?.note ?? "");
    setBed(src?.bedtime ?? "");
    setWake(src?.wakeTime ?? "");
    setRested(src?.rested ?? "");
    setOpen(true);
  }

  if (!open && d) {
    const m = MOOD[d.mood];
    return (
      <section className="uv-panel flex flex-col gap-3 p-4 sm:p-5">
        <div className="flex items-center gap-3">
          <Tile icon={m.icon} tone={m.tile} />
          <div className="min-w-0 flex-1">
            <p className="font-semibold">{t(k(`engage.mindM${d.mood}`))}</p>
            <p className="text-sm text-muted-foreground">
              {t("engage.mindSaved")}
            </p>
          </div>
          <button
            type="button"
            className="text-sm font-medium text-primary hover:underline"
            onClick={() => startFor(v.today)}
          >
            {t("engage.mindChange")}
          </button>
        </div>
        {d.tags.length || d.sleepMinutes != null ? (
          <div className="flex flex-wrap gap-2">
            {d.tags.map((tag) => {
              const x = TAG[tag];
              return (
                <span
                  key={tag}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium",
                    x.tone,
                  )}
                >
                  <x.icon className="size-3.5" aria-hidden />
                  {t(k(`engage.mindT${tag}`))}
                </span>
              );
            })}
            {d.sleepMinutes != null ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-hue-lavender-soft px-3 py-1 text-xs font-medium text-hue-lavender">
                <BedDouble className="size-3.5" aria-hidden />
                {t("engage.mindSlept", { time: hours(t, d.sleepMinutes) })}
                {d.rested ? ` · ${t(k(`engage.mindR${d.rested}`))}` : ""}
              </span>
            ) : null}
          </div>
        ) : null}
        {d.note ? (
          <p className="text-sm text-muted-foreground">{d.note}</p>
        ) : null}
        {v.yesterdayOpen ? (
          <YesterdayLine onClick={() => startFor(v.yesterday)} />
        ) : null}
      </section>
    );
  }

  return (
    <section
      className="uv-panel flex flex-col gap-4 p-4 sm:p-5"
      data-testid="mind-today"
    >
      <Head
        icon={Sun}
        tone="bg-hue-amber-soft text-hue-amber"
        title={yesterday ? t("engage.mindForYesterday") : t("engage.mindToday")}
        hint={yesterday ? v.yesterdayLabel : v.todayLabel}
      />
      <div
        className="grid grid-cols-5 gap-2"
        role="group"
        aria-label={t("engage.mindToday")}
      >
        {v.moods.map((n) => {
          const m = MOOD[n];
          const on = mood === n;
          return (
            <button
              key={n}
              type="button"
              aria-pressed={on}
              onClick={() => setMood(n)}
              className={cn(
                "flex flex-col items-center gap-1.5 rounded-2xl border px-1 py-3 text-xs transition-colors sm:text-sm",
                on
                  ? cn("font-semibold", m.on)
                  : "border-border bg-background hover:border-primary/60",
              )}
            >
              <m.icon className="size-7" aria-hidden />
              {t(k(`engage.mindM${n}`))}
            </button>
          );
        })}
      </div>
      <div className="flex flex-col gap-2">
        <p className="text-sm font-medium">{t("engage.mindTagsLabel")}</p>
        <div className="flex flex-wrap gap-2">
          {v.tags.map((tag) => {
            const x = TAG[tag];
            return (
              <Chip
                key={tag}
                on={tags.includes(tag)}
                onClick={() => setTags(toggle(tags, tag))}
                tone={cn(x.tone, "border-transparent ring-2 ring-current/20")}
              >
                <x.icon className="size-4" aria-hidden />
                {t(k(`engage.mindT${tag}`))}
              </Chip>
            );
          })}
        </div>
      </div>
      <label className="flex flex-col gap-1.5 text-sm font-medium">
        {t("engage.mindNote")}
        <input
          className="uv-input h-10"
          maxLength={300}
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </label>
      <div className="flex flex-col gap-2 rounded-2xl bg-hue-lavender-soft/40 p-3">
        <p className="flex items-center gap-2 text-sm font-medium">
          <Moon className="size-4 text-hue-lavender" aria-hidden />
          {t("engage.mindSleep")}
        </p>
        <div className="grid grid-cols-2 gap-2">
          <label className="flex flex-col gap-1 text-xs text-muted-foreground">
            {t("engage.mindBed")}
            <input
              type="time"
              className="uv-input h-10 text-sm text-foreground"
              value={bed}
              onChange={(e) => setBed(e.target.value)}
              aria-label={t("engage.mindBed")}
            />
          </label>
          <label className="flex flex-col gap-1 text-xs text-muted-foreground">
            {t("engage.mindWake")}
            <input
              type="time"
              className="uv-input h-10 text-sm text-foreground"
              value={wake}
              onChange={(e) => setWake(e.target.value)}
              aria-label={t("engage.mindWake")}
            />
          </label>
        </div>
        <p className="text-xs text-muted-foreground">
          {t("engage.mindRestedLabel")}
        </p>
        <div className="flex flex-wrap gap-2">
          {v.rested.map((r) => (
            <Chip
              key={r}
              on={rested === r}
              onClick={() => setRested(rested === r ? "" : r)}
              tone={RESTED_TONE[r]}
            >
              {t(k(`engage.mindR${r}`))}
            </Chip>
          ))}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          className="uv-btn-primary h-10 px-5 text-sm"
          disabled={!mood || busy}
          onClick={async () => {
            if (!mood) return;
            const r = await onSave({
              day: forDay,
              mood,
              tags,
              note,
              bedtime: bed,
              wakeTime: wake,
              rested,
            });
            if (r) {
              setOpen(false);
              setForDay(r.today);
            }
          }}
        >
          {t("engage.mindSave")}
        </button>
        {d || yesterday ? (
          <button
            type="button"
            className="text-sm text-muted-foreground hover:underline"
            onClick={() => {
              if (d) setOpen(false);
              else startFor(v.today);
            }}
          >
            {t("engage.mindCancel")}
          </button>
        ) : null}
        {!d && !yesterday && v.yesterdayOpen ? (
          <button
            type="button"
            className="ml-auto text-sm font-medium text-primary hover:underline"
            onClick={() => startFor(v.yesterday)}
          >
            {t("engage.mindYesterdayAdd")}
          </button>
        ) : null}
      </div>
    </section>
  );
}

function YesterdayLine({ onClick }: { onClick: () => void }) {
  const t = useT();
  return (
    <div className="flex items-center gap-2 rounded-xl bg-hue-sky-soft/60 px-3 py-2 text-sm">
      <CalendarDays className="size-4 text-hue-sky" aria-hidden />
      <span className="flex-1">{t("engage.mindYesterday")}</span>
      <button
        type="button"
        className="font-medium text-primary hover:underline"
        onClick={onClick}
      >
        {t("engage.mindYesterdayAdd")}
      </button>
    </div>
  );
}

function Stat({
  icon: Icon,
  tone,
  label,
  value,
}: {
  icon: LucideIcon;
  tone: string;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-border bg-background p-3">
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
      </div>
    </div>
  );
}

function WeekCard({ v }: { v: MindView }) {
  const t = useT();
  const w = v.week;
  const moodKey =
    w.avgMood == null
      ? null
      : (Math.min(5, Math.max(1, Math.round(w.avgMood))) as Mood);
  return (
    <section
      className="uv-panel flex flex-col gap-3 p-4 sm:p-5"
      data-testid="mind-week"
    >
      <Head
        icon={CalendarDays}
        tone="bg-hue-sky-soft text-hue-sky"
        title={t("engage.mindWeek")}
      />
      <div className="grid grid-cols-2 gap-2">
        <Stat
          icon={moodKey ? MOOD[moodKey].icon : Meh}
          tone={moodKey ? MOOD[moodKey].tile : "bg-muted text-muted-foreground"}
          label={t("engage.mindWeekMood")}
          value={
            moodKey ? `${t(k(`engage.mindM${moodKey}`))} · ${w.avgMood}` : "–"
          }
        />
        <Stat
          icon={Annoyed}
          tone="bg-hue-lavender-soft text-hue-lavender"
          label={t("engage.mindWeekLow")}
          value={`${w.lowDays}/${w.logged}`}
        />
        <Stat
          icon={BedDouble}
          tone="bg-hue-teal-soft text-hue-teal"
          label={t("engage.mindWeekSleep")}
          value={w.sleepAvg != null ? hours(t, w.sleepAvg) : "–"}
        />
        <Stat
          icon={Moon}
          tone={
            w.regular === false
              ? "bg-hue-amber-soft text-hue-amber"
              : "bg-hue-mint-soft text-hue-mint"
          }
          label={t("engage.mindWeekBed")}
          value={
            w.regular == null
              ? "–"
              : w.regular
                ? t("engage.mindRegularYes")
                : t("engage.mindRegularNo")
          }
        />
      </div>
      {v.topTags.length ? (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="text-muted-foreground">
            {t("engage.mindTopTags")}:
          </span>
          {v.topTags.map((x) => {
            const tg = TAG[x.key];
            return (
              <span
                key={x.key}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium",
                  tg.tone,
                )}
              >
                <tg.icon className="size-3.5" aria-hidden />
                {t(k(`engage.mindT${x.key}`))} · {x.count}
              </span>
            );
          })}
        </div>
      ) : null}
    </section>
  );
}

function Last30({ v }: { v: MindView }) {
  const t = useT();
  return (
    <section
      className="uv-panel flex flex-col gap-3 p-4 sm:p-5"
      data-testid="mind-last30"
    >
      <Head
        icon={Sparkles}
        tone="bg-hue-mint-soft text-hue-mint"
        title={t("engage.mindLast30")}
      />
      <div className="grid grid-cols-10 gap-1.5">
        {v.last30.map((d) => (
          <span
            key={d.day}
            title={`${d.label}: ${d.mood ? t(k(`engage.mindM${d.mood}`)) : t("engage.mindNotNoted")}`}
            className={cn(
              "aspect-square rounded-lg",
              d.mood
                ? MOOD[d.mood].dot
                : d.state === "open"
                  ? "border-2 border-dashed border-foreground/25"
                  : d.state === "before"
                    ? "bg-foreground/[0.04]"
                    : "bg-foreground/10",
            )}
          />
        ))}
      </div>
      <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
        {v.moods.map((n) => (
          <span key={n} className="inline-flex items-center gap-1.5">
            <span className={cn("size-2.5 rounded-full", MOOD[n].dot)} />
            {t(k(`engage.mindM${n}`))}
          </span>
        ))}
      </div>
    </section>
  );
}

function CheckCard({
  v,
  busy,
  onSave,
}: {
  v: MindView;
  busy: boolean;
  onSave: (a: Record<string, number>) => Promise<MindView | null>;
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const last = v.lastCheck;
  const showForm = open || (!last && v.checkDue);
  return (
    <section
      className="uv-panel flex flex-col gap-4 p-4 sm:p-5"
      data-testid="mind-check"
    >
      <Head
        icon={ClipboardCheck}
        tone="bg-hue-teal-soft text-hue-teal"
        title={t("engage.mindCheck")}
        hint={
          last
            ? t("engage.mindCheckLast", { date: last.dayLabel })
            : v.checkDue
              ? t("engage.mindCheckDue")
              : undefined
        }
      />
      {last && !open ? (
        <div className="flex flex-col gap-3">
          <div
            className={cn(
              "flex items-start gap-3 rounded-2xl p-3",
              LEVEL_TONE[last.level],
            )}
          >
            <Leaf className="mt-0.5 size-5 shrink-0" aria-hidden />
            <div className="min-w-0 text-sm">
              <p className="font-semibold">
                {t(k(`engage.mindL${last.level}`))}
              </p>
              <p className="text-foreground/80">
                {last.level === "fine"
                  ? t("engage.mindLfineHint")
                  : t("engage.mindLvisitHint")}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {last.level !== "fine" ? (
              <Link
                href="/doctors"
                className="uv-btn-primary inline-flex h-10 items-center gap-2 px-4 text-sm"
              >
                <Stethoscope className="size-4" aria-hidden />
                {t("engage.mindBook")}
              </Link>
            ) : null}
            <button
              type="button"
              className={cn(
                "inline-flex h-10 items-center rounded-xl border border-border px-4 text-sm font-medium hover:border-primary/60",
                v.checkDue && "border-hue-teal text-hue-teal",
              )}
              onClick={() => {
                setAnswers({});
                setOpen(true);
              }}
            >
              {v.checkDue
                ? t("engage.mindCheckDue")
                : t("engage.mindCheckAgain")}
            </button>
          </div>
        </div>
      ) : null}
      {showForm ? (
        <div className="flex flex-col gap-4">
          <p className="text-sm text-muted-foreground">
            {t("engage.mindCheckHint")}
          </p>
          {v.checkQs.map((q, i) => (
            <div key={q} className="flex flex-col gap-2">
              <p className="text-sm font-medium">
                {i + 1}. {t(k(`engage.mindQ${q}`))}
              </p>
              <div className="flex flex-wrap gap-2">
                {[0, 1, 2, 3].map((a) => (
                  <Chip
                    key={a}
                    on={answers[q] === a}
                    onClick={() => setAnswers({ ...answers, [q]: a })}
                    tone="border-hue-teal bg-hue-teal-soft text-hue-teal ring-2 ring-hue-teal/30"
                  >
                    {t(k(`engage.mindA${a}`))}
                  </Chip>
                ))}
              </div>
            </div>
          ))}
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              className="uv-btn-primary h-10 px-5 text-sm"
              disabled={busy || v.checkQs.some((q) => answers[q] == null)}
              onClick={async () => {
                const r = await onSave(answers);
                if (r) setOpen(false);
              }}
            >
              {t("engage.mindCheckSave")}
            </button>
            {last ? (
              <button
                type="button"
                className="text-sm text-muted-foreground hover:underline"
                onClick={() => setOpen(false)}
              >
                {t("engage.mindCancel")}
              </button>
            ) : null}
          </div>
        </div>
      ) : null}
      {!last && !showForm ? (
        <button
          type="button"
          className="self-start rounded-xl border border-border px-4 py-2 text-sm font-medium hover:border-primary/60"
          onClick={() => setOpen(true)}
        >
          {t("engage.mindCheckSave")}
        </button>
      ) : null}
    </section>
  );
}

function ToolsCard({ v }: { v: MindView }) {
  const t = useT();
  const [tab, setTab] = useState<"breath" | "ground" | "tips">("breath");
  const tabs = [
    {
      key: "breath" as const,
      icon: Wind,
      label: t("engage.mindBreath"),
      tone: "bg-hue-sky-soft text-hue-sky",
    },
    {
      key: "ground" as const,
      icon: Leaf,
      label: t("engage.mindGround"),
      tone: "bg-hue-mint-soft text-hue-mint",
    },
    {
      key: "tips" as const,
      icon: Lightbulb,
      label: t("engage.mindTips"),
      tone: "bg-hue-amber-soft text-hue-amber",
    },
  ];
  return (
    <section
      className="uv-panel flex flex-col gap-4 p-4 sm:p-5"
      data-testid="mind-tools"
    >
      <Head
        icon={Sparkles}
        tone="bg-hue-peach-soft text-hue-peach"
        title={t("engage.mindTools")}
      />
      <div className="flex flex-wrap gap-2" role="tablist">
        {tabs.map((x) => (
          <button
            key={x.key}
            type="button"
            role="tab"
            aria-selected={tab === x.key}
            onClick={() => setTab(x.key)}
            className={cn(
              "inline-flex items-center gap-2 rounded-full border px-3.5 py-2 text-sm transition-colors",
              tab === x.key
                ? cn("border-transparent font-semibold", x.tone)
                : "border-border bg-background hover:border-primary/60",
            )}
          >
            <x.icon className="size-4" aria-hidden />
            {x.label}
          </button>
        ))}
      </div>
      {tab === "breath" ? <BreathTimer v={v} /> : null}
      {tab === "ground" ? <Grounding v={v} /> : null}
      {tab === "tips" ? <SleepTips v={v} /> : null}
    </section>
  );
}

function BreathTimer({ v }: { v: MindView }) {
  const t = useT();
  const [pattern, setPattern] = useState<string>(v.breathing[0]!.key);
  const [running, setRunning] = useState(false);
  const [step, setStep] = useState(0);
  const [left, setLeft] = useState(0);
  const [rounds, setRounds] = useState(0);
  const p = v.breathing.find((b) => b.key === pattern) ?? v.breathing[0]!;
  const phase = p.phases[step]!;
  const ref = useRef({ step: 0, left: 0 });

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      const c = ref.current;
      if (c.left > 1) {
        c.left -= 1;
      } else {
        const next = (c.step + 1) % p.phases.length;
        if (next === 0) setRounds((r) => r + 1);
        c.step = next;
        c.left = p.phases[next]!.secs;
        setStep(next);
      }
      setLeft(c.left);
    }, 1000);
    return () => clearInterval(id);
  }, [running, p]);

  const label =
    phase.phase === "in"
      ? t("engage.mindIn")
      : phase.phase === "out"
        ? t("engage.mindOut")
        : t("engage.mindHold");
  const scale = !running
    ? "scale-75"
    : phase.phase === "in"
      ? "scale-100"
      : phase.phase === "out"
        ? "scale-75"
        : step === 1
          ? "scale-100"
          : "scale-75";

  return (
    <div className="flex flex-col items-center gap-4" data-testid="mind-breath">
      <div className="flex flex-wrap justify-center gap-2">
        {v.breathing.map((b) => (
          <Chip
            key={b.key}
            on={pattern === b.key}
            onClick={() => {
              setRunning(false);
              setRounds(0);
              setStep(0);
              setPattern(b.key);
            }}
            tone="border-hue-sky bg-hue-sky-soft text-hue-sky ring-2 ring-hue-sky/30"
          >
            {t(k(`engage.mindB${b.key}`))}
          </Chip>
        ))}
      </div>
      <div className="grid size-48 place-items-center">
        <div
          className={cn(
            "grid size-48 place-items-center rounded-full bg-hue-sky-soft ring-8 ring-hue-sky/15 transition-transform ease-in-out motion-reduce:transition-none",
            scale,
          )}
          style={{ transitionDuration: `${phase.secs * 1000}ms` }}
        >
          <div className="text-center text-hue-sky">
            <p className="text-lg font-semibold" aria-live="polite">
              {running ? label : p.phases.map((x) => x.secs).join("-")}
            </p>
            {running ? (
              <p className="text-3xl font-semibold tabular-nums">{left}</p>
            ) : null}
          </div>
        </div>
      </div>
      <div className="flex items-center gap-3">
        <button
          type="button"
          className="uv-btn-primary h-10 px-5 text-sm"
          onClick={() => {
            if (!running) {
              ref.current = { step: 0, left: p.phases[0]!.secs };
              setStep(0);
              setLeft(p.phases[0]!.secs);
              setRounds(0);
            }
            setRunning(!running);
          }}
        >
          {running ? t("engage.mindStop") : t("engage.mindStart")}
        </button>
        {rounds ? (
          <span className="text-sm text-muted-foreground tabular-nums">
            {t("engage.mindRounds", { count: rounds })}
          </span>
        ) : null}
      </div>
    </div>
  );
}

const GROUND_TONES = [
  "bg-hue-sky-soft text-hue-sky",
  "bg-hue-mint-soft text-hue-mint",
  "bg-hue-lavender-soft text-hue-lavender",
  "bg-hue-peach-soft text-hue-peach",
  "bg-hue-amber-soft text-hue-amber",
];

function Grounding({ v }: { v: MindView }) {
  const t = useT();
  const { locale } = useLocale();
  const [i, setI] = useState(0);
  const done = i >= v.grounding.length;
  return (
    <div className="flex flex-col gap-3" data-testid="mind-ground">
      <p className="text-sm text-muted-foreground">
        {t("engage.mindGroundHint")}
      </p>
      <ol className="flex flex-col gap-2">
        {v.grounding.map((g, n) => (
          <li
            key={g.count}
            className={cn(
              "flex items-center gap-3 rounded-2xl border p-3 transition-opacity",
              n === i
                ? "border-primary/40 bg-background"
                : "border-transparent",
              n > i && "opacity-50",
            )}
          >
            <span
              className={cn(
                "grid size-9 shrink-0 place-items-center rounded-xl text-base font-semibold",
                GROUND_TONES[n % GROUND_TONES.length],
              )}
            >
              {g.count}
            </span>
            <span className="text-sm">
              {locale === "hi" ? g.textHi : g.text}
            </span>
          </li>
        ))}
      </ol>
      {done ? (
        <div className="flex items-center gap-3">
          <p className="flex-1 text-sm font-semibold text-hue-mint">
            {t("engage.mindDone")}
          </p>
          <button
            type="button"
            className="text-sm font-medium text-primary hover:underline"
            onClick={() => setI(0)}
          >
            {t("engage.mindAgain")}
          </button>
        </div>
      ) : (
        <button
          type="button"
          className="uv-btn-primary h-10 self-start px-5 text-sm"
          onClick={() => setI(i + 1)}
        >
          {t("engage.mindNext")}
        </button>
      )}
    </div>
  );
}

function SleepTips({ v }: { v: MindView }) {
  const { locale } = useLocale();
  const tones = [
    "text-hue-lavender",
    "text-hue-sky",
    "text-hue-amber",
    "text-hue-teal",
    "text-hue-peach",
    "text-hue-mint",
  ];
  return (
    <ul className="grid gap-2 sm:grid-cols-2" data-testid="mind-tips">
      {v.sleepTips.map((tip, i) => (
        <li
          key={i}
          className="flex items-start gap-3 rounded-2xl border border-border bg-background p-3 text-sm"
        >
          <Moon
            className={cn("mt-0.5 size-4 shrink-0", tones[i % tones.length])}
            aria-hidden
          />
          {locale === "hi" ? tip.textHi : tip.text}
        </li>
      ))}
    </ul>
  );
}

function SettingsCard({
  v,
  busy,
  onSave,
}: {
  v: MindView;
  busy: boolean;
  onSave: (b: {
    reminderTime?: string | null;
    familyAlerts?: boolean;
    shareDoctors?: boolean;
    shareFamily?: boolean;
  }) => Promise<MindView | null>;
}) {
  const t = useT();
  const s = v.settings;
  return (
    <section
      className="uv-panel flex flex-col gap-4 p-4 sm:p-5"
      data-testid="mind-settings"
    >
      <div className="flex flex-wrap items-center gap-3">
        <Tile icon={Bell} tone="bg-hue-amber-soft text-hue-amber" />
        <div className="min-w-0 flex-1">
          <p className="font-semibold">{t("engage.mindReminder")}</p>
          <p className="text-sm text-muted-foreground">
            {t("engage.mindReminderHint")}
          </p>
        </div>
        <select
          className="uv-input h-10 w-32"
          aria-label={t("engage.mindReminder")}
          disabled={busy}
          value={s.reminderTime ?? ""}
          onChange={(e) => onSave({ reminderTime: e.target.value || null })}
        >
          <option value="">{t("engage.mindReminderOff")}</option>
          {REMINDER_TIMES.map((x) => (
            <option key={x} value={x}>
              {x}
            </option>
          ))}
        </select>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Tile icon={Stethoscope} tone="bg-hue-sky-soft text-hue-sky" />
        <div className="min-w-0 flex-1">
          <p className="font-semibold">{t("engage.mindShare")}</p>
          <p className="text-sm text-muted-foreground">
            {t("engage.mindShareHint")}
          </p>
        </div>
        <Switch
          on={s.shareDoctors}
          label={t("engage.mindShare")}
          disabled={busy}
          onClick={() => onSave({ shareDoctors: !s.shareDoctors })}
        />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Tile icon={Users} tone="bg-hue-peach-soft text-hue-peach" />
        <div className="min-w-0 flex-1">
          <p className="font-semibold">{t("engage.mindFamily")}</p>
          <p className="text-sm text-muted-foreground">
            {t("engage.mindFamilyHint")}
            {v.helpers.length
              ? ` · ${v.helpers.map((h) => h.name).join(", ")}`
              : ""}
          </p>
        </div>
        <Switch
          on={s.familyAlerts}
          label={t("engage.mindFamily")}
          disabled={busy}
          onClick={() => onSave({ familyAlerts: !s.familyAlerts })}
        />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Tile icon={HeartHandshake} tone="bg-hue-rose-soft text-hue-rose" />
        <div className="min-w-0 flex-1">
          <p className="font-semibold">{t("engage.mindShareFamily")}</p>
          <p className="text-sm text-muted-foreground">
            {t("engage.mindShareFamilyHint")}
          </p>
        </div>
        <Switch
          on={s.shareFamily}
          label={t("engage.mindShareFamily")}
          disabled={busy}
          onClick={() => onSave({ shareFamily: !s.shareFamily })}
        />
      </div>
    </section>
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
        "relative h-7 w-12 shrink-0 rounded-full transition-colors",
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

function Footer({ v }: { v: MindView }) {
  const t = useT();
  return (
    <div className="flex flex-col gap-2 text-sm text-muted-foreground">
      <Link
        href="/patient/mind/diary"
        className="flex w-fit items-center gap-2 font-medium text-primary hover:underline"
      >
        <Printer className="size-4" aria-hidden />
        {t("engage.mindPrintDiary")}
      </Link>
      <p className="flex items-center gap-2">
        <Gift className="size-4 text-hue-peach" aria-hidden />
        {t("engage.mindPointsHint")}
      </p>
      <p className="flex items-center gap-2">
        <PhoneCall className="size-4 text-hue-lavender" aria-hidden />
        <a href={`tel:${v.helpline.tel}`} className="hover:underline">
          {t("engage.mindHelpAlways", { number: v.helpline.number })}
        </a>
      </p>
      <p className="flex items-center gap-2">
        <Lock className="size-4 text-hue-teal" aria-hidden />
        {t("engage.mindPrivate")}
      </p>
      <p className="flex items-center gap-2">
        <Stethoscope className="size-4 text-hue-sky" aria-hidden />
        {t("engage.mindNotAdvice")}
      </p>
    </div>
  );
}
