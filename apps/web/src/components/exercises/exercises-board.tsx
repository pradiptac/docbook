"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Award,
  AlertTriangle,
  CalendarRange,
  Check,
  Info,
  Languages,
  PartyPopper,
  Stethoscope,
  Timer,
  User,
} from "lucide-react";
import type {
  ExerciseItemView,
  MyExercisePlanView,
  MyExercisesView,
} from "@docbook/business-logic";
import { HUE_TILE, type Hue } from "@/lib/hues";
import { cn } from "@/lib/utils";
import { ExercisePicture } from "./exercise-picture";

const L = {
  en: {
    today: "Today's exercises",
    day: (n: number, of: number) => `Day ${n} of ${of}`,
    week: (d: number, t: number) => `This week: ${d} of ${t} days`,
    startsOn: (d: string) =>
      `Starts on ${d}. Read through the exercises so you are ready.`,
    done: "Done",
    markDone: "Mark done",
    hold: (s: number) => `Hold timer ${s} s`,
    holding: (s: number) => `Hold… ${s}`,
    held: "Well held",
    hurt: "This hurt",
    hurtOn: "Marked as hurting",
    painQ: "How is your pain after the exercises?",
    painHint: "0 is no pain, 10 is the worst pain.",
    noteQ: "Anything to tell your doctor? (optional)",
    save: "Save",
    saved: "Saved",
    allDone: "All done for today. Well done.",
    alerted: (d: string) =>
      `${d} has been told, so they can check on you. If the pain is severe, stop and call the clinic.`,
    advice: "Your doctor's advice",
    by: (d: string) => `From ${d}`,
    forName: (n: string) => `For ${n}`,
    past: "Earlier plans",
    cert: "Your certificate",
    followed: (f: number, t: number) => `Followed ${f} of ${t} days`,
    status: {
      finished: "Finished",
      done: "Completed",
      stopped: "Stopped",
    } as Record<string, string>,
    hindi: "हिंदी में देखें",
    english: "View in English",
    caution: "Take care",
    stepsOf: "How to do it",
    states: {
      full: "All done",
      partly: "Partly done",
      none: "Not done",
      off: "Not in plan",
    },
  },
  hi: {
    today: "आज के व्यायाम",
    day: (n: number, of: number) => `दिन ${n} / ${of}`,
    week: (d: number, t: number) => `इस हफ़्ते: ${t} में से ${d} दिन`,
    startsOn: (d: string) => `${d} से शुरू। तैयार रहने के लिए व्यायाम पढ़ लें।`,
    done: "हो गया",
    markDone: "हो गया लगाएँ",
    hold: (s: number) => `रोकने का टाइमर ${s} सेकंड`,
    holding: (s: number) => `रोकें… ${s}`,
    held: "बहुत अच्छा",
    hurt: "इसमें दर्द हुआ",
    hurtOn: "दर्द वाला बताया",
    painQ: "व्यायाम के बाद दर्द कैसा है?",
    painHint: "0 मतलब कोई दर्द नहीं, 10 मतलब सबसे ज़्यादा दर्द।",
    noteQ: "डॉक्टर को कुछ बताना है? (वैकल्पिक)",
    save: "सेव करें",
    saved: "सेव हो गया",
    allDone: "आज के सारे व्यायाम हो गए। शाबाश।",
    alerted: (d: string) =>
      `${d} को बता दिया गया है ताकि वे आपसे बात कर सकें। दर्द बहुत ज़्यादा हो तो रोकें और क्लिनिक को फ़ोन करें।`,
    advice: "डॉक्टर की सलाह",
    by: (d: string) => `${d} की ओर से`,
    forName: (n: string) => `${n} के लिए`,
    past: "पिछली योजनाएँ",
    cert: "आपका प्रमाण पत्र",
    followed: (f: number, t: number) => `${t} में से ${f} दिन किया`,
    status: {
      finished: "पूरी हुई",
      done: "पूरी हुई",
      stopped: "रोकी गई",
    } as Record<string, string>,
    hindi: "हिंदी में देखें",
    english: "View in English",
    caution: "ध्यान दें",
    stepsOf: "कैसे करें",
    states: {
      full: "सब हो गया",
      partly: "कुछ हुआ",
      none: "नहीं हुआ",
      off: "योजना में नहीं",
    },
  },
};

type T = (typeof L)["en"];

const DAY_HUE: Record<string, string> = {
  full: "bg-hue-mint text-white",
  partly: "bg-hue-amber-soft text-hue-amber",
  none: "bg-muted text-muted-foreground",
  off: "border border-dashed border-border text-muted-foreground/60",
};

function painHue(n: number): Hue {
  return n <= 3 ? "mint" : n <= 6 ? "amber" : "rose";
}

function HoldTimer({ seconds, t }: { seconds: number; t: T }) {
  const [left, setLeft] = useState<number | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  useEffect(
    () => () => {
      if (timer.current) clearInterval(timer.current);
    },
    [],
  );
  function start() {
    if (timer.current) clearInterval(timer.current);
    setLeft(seconds);
    timer.current = setInterval(() => {
      setLeft((x) => {
        if (x == null || x <= 1) {
          if (timer.current) clearInterval(timer.current);
          return 0;
        }
        return x - 1;
      });
    }, 1000);
  }
  return (
    <button
      type="button"
      onClick={start}
      className={cn(
        "inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-xs font-medium tabular-nums transition-colors",
        left
          ? HUE_TILE.sky
          : left === 0
            ? HUE_TILE.mint
            : "bg-muted text-foreground hover:bg-muted/70",
      )}
      aria-live="polite"
    >
      <Timer className="size-3.5" aria-hidden />
      {left ? t.holding(left) : left === 0 ? t.held : t.hold(seconds)}
    </button>
  );
}

function ExerciseCard({
  it,
  index,
  done,
  hurt,
  canLog,
  busy,
  t,
  onToggle,
  onHurt,
}: {
  it: ExerciseItemView;
  index: number;
  done: boolean;
  hurt: boolean;
  canLog: boolean;
  busy: boolean;
  t: T;
  onToggle: () => void;
  onHurt: () => void;
}) {
  return (
    <article
      className={cn(
        "flex flex-col gap-3 rounded-2xl border p-3 sm:flex-row sm:p-4",
        done
          ? "border-hue-mint/40 bg-hue-mint-soft/40"
          : "border-border bg-card",
      )}
    >
      <ExercisePicture
        pose={it.pose}
        focus={it.focus}
        className="w-48 shrink-0 self-center sm:w-40 sm:self-start"
        label={it.title}
      />
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={cn(
              "grid size-6 place-items-center rounded-full text-xs font-semibold",
              HUE_TILE.teal,
            )}
          >
            {index + 1}
          </span>
          <h3 className="text-base font-semibold">{it.title}</h3>
          <span
            className={cn(
              "rounded-full px-2 py-0.5 text-xs font-medium",
              HUE_TILE.lavender,
            )}
          >
            {it.areaLabel}
          </span>
        </div>
        <p
          className={cn(
            "w-fit rounded-lg px-2 py-1 text-sm font-medium",
            HUE_TILE.sky,
          )}
        >
          {it.dose}
        </p>
        <div>
          <p className="sr-only">{t.stepsOf}</p>
          <ol className="flex list-decimal flex-col gap-1 ps-5 text-sm">
            {it.steps.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ol>
        </div>
        {it.caution ? (
          <p className="flex items-start gap-1.5 rounded-lg bg-hue-amber-soft p-2 text-xs text-hue-amber">
            <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
            <span>
              <span className="font-semibold">{t.caution}:</span> {it.caution}
            </span>
          </p>
        ) : null}
        {it.note ? (
          <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
            <Stethoscope className="mt-0.5 size-3.5 shrink-0" aria-hidden />
            {it.note}
          </p>
        ) : null}
        {canLog ? (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              onClick={onToggle}
              disabled={busy}
              aria-pressed={done}
              className={cn(
                "inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-sm font-medium transition-colors",
                done ? "bg-hue-mint text-white" : "uv-btn-primary",
              )}
            >
              <Check className="size-4" aria-hidden />
              {done ? t.done : t.markDone}
            </button>
            {it.holdSec ? <HoldTimer seconds={it.holdSec} t={t} /> : null}
            <button
              type="button"
              onClick={onHurt}
              disabled={busy}
              aria-pressed={hurt}
              className={cn(
                "inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-xs font-medium transition-colors",
                hurt ? HUE_TILE.rose : "text-muted-foreground hover:bg-muted",
              )}
            >
              <AlertTriangle className="size-3.5" aria-hidden />
              {hurt ? t.hurtOn : t.hurt}
            </button>
          </div>
        ) : null}
      </div>
    </article>
  );
}

function PlanCard({ initial, t }: { initial: MyExercisePlanView; t: T }) {
  const [p, setP] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState(initial.today.note ?? "");
  const [savedNote, setSavedNote] = useState(false);
  const [alerted, setAlerted] = useState(false);
  const canLog = p.running && p.started;
  const allDone =
    p.items.length > 0 && p.items.every((i) => p.today.done.includes(i.id));

  async function send(body: Record<string, unknown>) {
    setBusy(true);
    setError(null);
    try {
      const r = await fetch(`/api/v1/me/exercises/${p.id}/log`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      const j = await r.json().catch(() => null);
      if (!r.ok) throw new Error(j?.message ?? "Could not save.");
      setP((x) => {
        const today = j.today as MyExercisePlanView["today"];
        const week = x.week.map((d) =>
          d.day === today.day
            ? {
                ...d,
                state:
                  today.done.length >= x.items.length
                    ? ("full" as const)
                    : today.done.length
                      ? ("partly" as const)
                      : ("none" as const),
              }
            : d,
        );
        return { ...x, today, week };
      });
      if (j.alerted) setAlerted(true);
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  const weekDone = p.week.filter(
    (d) => d.state === "full" || d.state === "partly",
  ).length;

  return (
    <section id={p.id} className="flex scroll-mt-24 flex-col gap-4">
      <div className="uv-panel flex flex-col gap-3 p-4">
        <div className="flex items-start gap-3">
          <span
            className={cn(
              "grid size-11 shrink-0 place-items-center rounded-2xl",
              HUE_TILE.mint,
            )}
          >
            <CalendarRange className="size-5" aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="text-lg font-semibold">{p.title}</h2>
            <p className="text-xs text-muted-foreground">
              {t.by(p.doctorName)} · {p.startsLabel} – {p.endsLabel}
            </p>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {p.forName ? (
                <span
                  className={cn(
                    "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium",
                    HUE_TILE.peach,
                  )}
                >
                  <User className="size-3" aria-hidden />
                  {t.forName(p.forName)}
                </span>
              ) : null}
              {p.started ? (
                <span
                  className={cn(
                    "rounded-full px-2 py-0.5 text-xs font-medium tabular-nums",
                    HUE_TILE.teal,
                  )}
                >
                  {t.day(p.dayNumber, p.progress.totalDays)}
                </span>
              ) : null}
              {p.started ? (
                <span
                  className={cn(
                    "rounded-full px-2 py-0.5 text-xs font-medium tabular-nums",
                    HUE_TILE.lavender,
                  )}
                >
                  {t.week(p.progress.week.done, p.daysPerWeek)}
                </span>
              ) : null}
            </div>
          </div>
        </div>
        {p.started ? (
          <ol
            className="grid grid-cols-7 gap-1.5"
            aria-label={t.week(weekDone, p.daysPerWeek)}
          >
            {p.week.map((d) => (
              <li key={d.day} className="flex flex-col items-center gap-1">
                <span className="text-[11px] text-muted-foreground">
                  {d.label}
                </span>
                <span
                  className={cn(
                    "grid size-8 place-items-center rounded-full text-xs font-semibold",
                    DAY_HUE[d.state],
                  )}
                  title={`${d.dateLabel}: ${t.states[d.state]}`}
                >
                  {d.state === "full" ? (
                    <Check className="size-4" aria-hidden />
                  ) : (
                    d.dateLabel.slice(0, 2)
                  )}
                  <span className="sr-only">
                    {d.dateLabel}: {t.states[d.state]}
                  </span>
                </span>
              </li>
            ))}
          </ol>
        ) : (
          <p className={cn("rounded-lg p-2 text-sm", HUE_TILE.sky)}>
            {t.startsOn(p.startsLabel)}
          </p>
        )}
      </div>

      {p.note ? (
        <div className="flex items-start gap-3 rounded-2xl bg-hue-lavender-soft p-4">
          <Stethoscope
            className="mt-0.5 size-5 shrink-0 text-hue-lavender"
            aria-hidden
          />
          <div>
            <p className="text-sm font-semibold text-hue-lavender">
              {t.advice}
            </p>
            <p className="text-sm">{p.note}</p>
          </div>
        </div>
      ) : null}

      <h3 className="text-sm font-semibold text-muted-foreground">{t.today}</h3>
      {p.items.map((it, i) => (
        <ExerciseCard
          key={it.id}
          it={it}
          index={i}
          t={t}
          done={p.today.done.includes(it.id)}
          hurt={p.today.hurt && p.today.hurtItem === it.id}
          canLog={canLog}
          busy={busy}
          onToggle={() =>
            send({ itemId: it.id, done: !p.today.done.includes(it.id) })
          }
          onHurt={() => {
            const on = p.today.hurt && p.today.hurtItem === it.id;
            void send({ hurt: !on, hurtItem: on ? null : it.id });
          }}
        />
      ))}

      {canLog ? (
        <div className="uv-panel flex flex-col gap-3 p-4">
          {allDone ? (
            <p
              className={cn(
                "flex items-center gap-2 rounded-lg p-2 text-sm font-medium",
                HUE_TILE.mint,
              )}
            >
              <PartyPopper className="size-4" aria-hidden />
              {t.allDone}
            </p>
          ) : null}
          <div>
            <p className="text-sm font-semibold">{t.painQ}</p>
            <p className="text-xs text-muted-foreground">{t.painHint}</p>
          </div>
          <div
            className="flex flex-wrap gap-1.5"
            role="radiogroup"
            aria-label={t.painQ}
          >
            {Array.from({ length: 11 }, (_, n) => {
              const on = p.today.pain === n;
              return (
                <button
                  key={n}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  disabled={busy}
                  onClick={() => send({ pain: on ? null : n })}
                  className={cn(
                    "grid size-9 place-items-center rounded-full text-sm font-semibold tabular-nums transition-colors",
                    on
                      ? HUE_TILE[painHue(n)] + " ring-2 ring-current"
                      : "bg-muted text-foreground hover:bg-muted/70",
                  )}
                >
                  {n}
                </button>
              );
            })}
          </div>
          <label className="flex flex-col gap-1 text-xs font-medium">
            {t.noteQ}
            <textarea
              className="uv-input min-h-16 py-2 text-sm"
              maxLength={300}
              value={note}
              onChange={(e) => {
                setNote(e.target.value);
                setSavedNote(false);
              }}
            />
          </label>
          <button
            type="button"
            disabled={busy || note.trim() === (p.today.note ?? "")}
            onClick={async () => {
              if (await send({ note })) setSavedNote(true);
            }}
            className="uv-btn-secondary inline-flex h-9 w-fit items-center gap-1.5 text-sm"
          >
            {savedNote ? <Check className="size-4" aria-hidden /> : null}
            {savedNote ? t.saved : t.save}
          </button>
          {alerted ? (
            <p
              className="flex items-start gap-2 rounded-lg bg-hue-rose-soft p-2 text-sm text-hue-rose"
              role="status"
            >
              <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
              {t.alerted(p.doctorName)}
            </p>
          ) : null}
          {error ? (
            <p className="text-sm text-destructive" role="alert">
              {error}
            </p>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}

/** Plan L1: the patient's home exercise plans. */
export function ExercisesBoard({
  data: initial,
  empty,
}: {
  data: MyExercisesView;
  empty: string;
}) {
  const [data, setData] = useState(initial);
  const [loading, setLoading] = useState(false);
  const t = L[data.lang];

  async function switchLang() {
    setLoading(true);
    try {
      const r = await fetch(
        `/api/v1/me/exercises?lang=${data.lang === "hi" ? "en" : "hi"}`,
      );
      if (r.ok) setData(await r.json());
    } finally {
      setLoading(false);
    }
  }

  if (!data.active.length && !data.past.length)
    return (
      <div className="uv-panel flex items-start gap-3 p-5">
        <span
          className={cn(
            "grid size-10 shrink-0 place-items-center rounded-xl",
            HUE_TILE.mint,
          )}
        >
          <Info className="size-5" aria-hidden />
        </span>
        <p className="text-sm text-muted-foreground">{empty}</p>
      </div>
    );

  return (
    <div className="flex flex-col gap-6">
      <button
        type="button"
        onClick={switchLang}
        disabled={loading}
        lang={data.lang === "hi" ? "en" : "hi"}
        className="inline-flex h-9 w-fit items-center gap-1.5 rounded-full bg-hue-sky-soft px-3 text-sm font-medium text-hue-sky"
      >
        <Languages className="size-4" aria-hidden />
        {data.lang === "hi" ? t.english : t.hindi}
      </button>
      <div lang={data.lang} className="flex flex-col gap-8">
        {data.active.map((p) => (
          <PlanCard key={`${p.id}-${data.lang}`} initial={p} t={t} />
        ))}
      </div>
      {data.past.length ? (
        <section className="uv-panel flex flex-col gap-2 p-4" lang={data.lang}>
          <h2 className="text-sm font-semibold">{t.past}</h2>
          {data.past.map((p) => (
            <div
              key={p.id}
              id={p.id}
              className="flex items-start gap-3 rounded-xl bg-muted/40 p-3"
            >
              <span
                className={cn(
                  "grid size-9 shrink-0 place-items-center rounded-xl",
                  HUE_TILE.lavender,
                )}
              >
                <CalendarRange className="size-4" aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold">{p.title}</p>
                <p className="text-xs text-muted-foreground">
                  {t.by(p.doctorName)} · {p.startsLabel} – {p.endsLabel}
                </p>
                <div className="mt-1 flex flex-wrap gap-1.5 text-xs">
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 font-medium",
                      HUE_TILE[p.status === "stopped" ? "rose" : "mint"],
                    )}
                  >
                    {t.status[p.status] ?? p.status}
                  </span>
                  {p.certificate ? (
                    <Link
                      href={`/patient/plan-certificate/${p.id}`}
                      className="inline-flex items-center gap-1 rounded-full bg-hue-amber-soft px-2 py-0.5 font-medium text-hue-amber hover:underline"
                    >
                      <Award className="size-3" aria-hidden />
                      {t.cert}
                    </Link>
                  ) : null}
                  {p.started ? (
                    <span
                      className={cn(
                        "rounded-full px-2 py-0.5 font-medium tabular-nums",
                        HUE_TILE.sky,
                      )}
                    >
                      {t.followed(
                        p.progress.full,
                        p.progress.target || p.progress.elapsed,
                      )}
                    </span>
                  ) : null}
                </div>
              </div>
            </div>
          ))}
        </section>
      ) : null}
    </div>
  );
}
