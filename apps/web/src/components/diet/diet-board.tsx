"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Award,
  Ban,
  CalendarRange,
  Check,
  Clock,
  GlassWater,
  Info,
  Languages,
  Minus,
  PartyPopper,
  Plus,
  Scale,
  Stethoscope,
  ThumbsUp,
  User,
  UtensilsCrossed,
} from "lucide-react";
import type { MyDietPlanView, MyDietView } from "@docbook/business-logic";
import { HUE_TILE } from "@/lib/hues";
import { cn } from "@/lib/utils";
import { PlatePicture } from "./plate-picture";

const L = {
  en: {
    meals: "Today's meals",
    ate: "Ate this",
    eaten: "Eaten",
    day: (n: number, of: number) => `Day ${n} of ${of}`,
    week: (d: number) => `Logged ${d} day${d === 1 ? "" : "s"} this week`,
    startsOn: (d: string) =>
      `Starts on ${d}. Look through the meals so you can shop for them.`,
    plateQ: "What was on your main plate today?",
    plateHint:
      "Half vegetables, a quarter dal or protein, a quarter roti or rice.",
    balanced: "A balanced plate. Well done.",
    plateShort: { veg: "Veg", protein: "Protein", grain: "Grain" } as Record<
      string,
      string
    >,
    water: "Water",
    glasses: (n: number, t: number) => `${n} of ${t} glasses`,
    addGlass: "One more glass",
    lessGlass: "One glass less",
    glass: (n: number) => `Glass ${n}`,
    avoid: "Keep away from",
    enjoy: "Have more of",
    avoidQ: "Did you keep away from these today?",
    yes: "Yes",
    notToday: "Not today",
    okay: "That's okay. Tomorrow is a new day.",
    weight: "Weight (optional)",
    weightHint: "Weigh at the same time each day, before breakfast.",
    kg: "kg",
    save: "Save",
    saved: "Saved",
    noteQ: "Anything to tell your doctor? (optional)",
    allDone: "All meals and water done for today. Well done.",
    advice: "Your doctor's advice",
    by: (d: string) => `From ${d}`,
    forName: (n: string) => `For ${n}`,
    past: "Earlier plans",
    cert: "Your certificate",
    logged: (n: number, t: number) => `Logged ${n} of ${t} days`,
    status: {
      finished: "Finished",
      done: "Completed",
      stopped: "Stopped",
    } as Record<string, string>,
    hindi: "हिंदी में देखें",
    english: "View in English",
    states: {
      full: "All done",
      partly: "Partly done",
      none: "Not logged",
      off: "Not in plan",
    },
  },
  hi: {
    meals: "आज का खाना",
    ate: "खा लिया",
    eaten: "खा लिया",
    day: (n: number, of: number) => `दिन ${n} / ${of}`,
    week: (d: number) => `इस हफ़्ते ${d} दिन लिखा`,
    startsOn: (d: string) => `${d} से शुरू। सामान ख़रीदने के लिए खाना पहले देख लें।`,
    plateQ: "आज आपकी मुख्य थाली में क्या था?",
    plateHint: "आधी सब्ज़ी, एक चौथाई दाल या प्रोटीन, एक चौथाई रोटी या चावल।",
    balanced: "संतुलित थाली। शाबाश।",
    plateShort: { veg: "सब्ज़ी", protein: "प्रोटीन", grain: "अनाज" } as Record<
      string,
      string
    >,
    water: "पानी",
    glasses: (n: number, t: number) => `${t} में से ${n} गिलास`,
    addGlass: "एक गिलास और",
    lessGlass: "एक गिलास कम",
    glass: (n: number) => `गिलास ${n}`,
    avoid: "इनसे दूर रहें",
    enjoy: "ये ज़्यादा लें",
    avoidQ: "क्या आज आप इनसे दूर रहे?",
    yes: "हाँ",
    notToday: "आज नहीं",
    okay: "कोई बात नहीं। कल फिर कोशिश करें।",
    weight: "वज़न (वैकल्पिक)",
    weightHint: "रोज़ एक ही समय पर, नाश्ते से पहले वज़न लें।",
    kg: "किलो",
    save: "सेव करें",
    saved: "सेव हो गया",
    noteQ: "डॉक्टर को कुछ बताना है? (वैकल्पिक)",
    allDone: "आज का सारा खाना और पानी पूरा। शाबाश।",
    advice: "डॉक्टर की सलाह",
    by: (d: string) => `${d} की ओर से`,
    forName: (n: string) => `${n} के लिए`,
    past: "पिछली योजनाएँ",
    cert: "आपका प्रमाण पत्र",
    logged: (n: number, t: number) => `${t} में से ${n} दिन लिखा`,
    status: {
      finished: "पूरी हुई",
      done: "पूरी हुई",
      stopped: "रोकी गई",
    } as Record<string, string>,
    hindi: "हिंदी में देखें",
    english: "View in English",
    states: {
      full: "सब पूरा",
      partly: "कुछ हुआ",
      none: "नहीं लिखा",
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

const PLATE_HUE: Record<string, string> = {
  veg: HUE_TILE.mint,
  protein: HUE_TILE.peach,
  grain: HUE_TILE.amber,
  curd: HUE_TILE.sky,
  fruit: HUE_TILE.rose,
};

function PlanCard({
  initial,
  plate,
  t,
}: {
  initial: MyDietPlanView;
  plate: MyDietView["plate"];
  t: T;
}) {
  const [p, setP] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState(initial.today.note ?? "");
  const [savedNote, setSavedNote] = useState(false);
  const [weight, setWeight] = useState(
    initial.today.weightKg != null ? String(initial.today.weightKg) : "",
  );
  const [savedWeight, setSavedWeight] = useState(false);
  const canLog = p.running && p.started;
  const td = p.today;
  const allDone =
    p.meals.length > 0 &&
    p.meals.every((m) => td.meals.includes(m.id)) &&
    td.water >= p.waterGlasses;
  const balanced = ["veg", "protein", "grain"].every((g) =>
    td.plate.includes(g),
  );

  async function send(body: Record<string, unknown>) {
    setBusy(true);
    setError(null);
    try {
      const r = await fetch(`/api/v1/me/diet/${p.id}/log`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      const j = await r.json().catch(() => null);
      if (!r.ok) throw new Error(j?.message ?? "Could not save.");
      setP((x) => ({
        ...x,
        today: j.today,
        week: x.week.map((d) =>
          d.day === j.today.day ? { ...d, state: j.state } : d,
        ),
      }));
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  const loggedWeek = p.week.filter(
    (d) => d.state === "full" || d.state === "partly",
  ).length;

  return (
    <section id={p.id} className="flex scroll-mt-24 flex-col gap-4">
      <div className="uv-panel flex flex-col gap-3 p-4">
        <div className="flex items-start gap-3">
          <span
            className={cn(
              "grid size-11 shrink-0 place-items-center rounded-2xl",
              HUE_TILE.peach,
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
              <span
                className={cn(
                  "rounded-full px-2 py-0.5 text-xs font-medium",
                  HUE_TILE.mint,
                )}
              >
                {p.foodTypeLabel}
              </span>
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
                  {t.week(loggedWeek)}
                </span>
              ) : null}
            </div>
          </div>
        </div>
        {p.started ? (
          <ol
            className="grid grid-cols-7 gap-1.5"
            aria-label={t.week(loggedWeek)}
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

      <div className="uv-panel flex flex-col gap-2 p-4">
        <h3 className="flex items-center gap-2 text-sm font-semibold">
          <UtensilsCrossed className="size-4 text-hue-teal" aria-hidden />
          {t.meals}
        </h3>
        <ol className="flex flex-col gap-2">
          {p.meals.map((m) => {
            const done = td.meals.includes(m.id);
            return (
              <li
                key={m.id}
                className={cn(
                  "flex flex-col gap-2 rounded-xl border p-3 sm:flex-row sm:items-center",
                  done
                    ? "border-hue-mint/40 bg-hue-mint-soft/40"
                    : "border-border",
                )}
              >
                <div className="flex min-w-0 flex-1 items-start gap-3">
                  <span
                    className={cn(
                      "inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold tabular-nums",
                      HUE_TILE.sky,
                    )}
                  >
                    <Clock className="size-3" aria-hidden />
                    {m.timeLabel}
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-muted-foreground">
                      {m.slotLabel}
                    </p>
                    <p className="text-sm">{m.text}</p>
                  </div>
                </div>
                {canLog ? (
                  <button
                    type="button"
                    disabled={busy}
                    aria-pressed={done}
                    aria-label={`${done ? t.eaten : t.ate}: ${m.slotLabel}`}
                    onClick={() => send({ mealId: m.id, done: !done })}
                    className={cn(
                      "inline-flex h-9 shrink-0 items-center gap-1.5 self-start rounded-full px-4 text-sm font-medium transition-colors sm:self-center",
                      done ? "bg-hue-mint text-white" : "uv-btn-secondary",
                    )}
                  >
                    <Check className="size-4" aria-hidden />
                    {done ? t.eaten : t.ate}
                  </button>
                ) : null}
              </li>
            );
          })}
        </ol>
      </div>

      {canLog ? (
        <div className="grid gap-4 md:grid-cols-2">
          <div className="uv-panel flex flex-col gap-3 p-4">
            <div>
              <h3 className="text-sm font-semibold">{t.plateQ}</h3>
              <p className="text-xs text-muted-foreground">{t.plateHint}</p>
            </div>
            <PlatePicture
              plate={td.plate}
              labels={t.plateShort}
              className="mx-auto max-w-64"
            />
            <div className="flex flex-wrap gap-1.5">
              {plate.map((g) => {
                const on = td.plate.includes(g.key);
                return (
                  <button
                    key={g.key}
                    type="button"
                    disabled={busy}
                    aria-pressed={on}
                    onClick={() =>
                      send({
                        plate: on
                          ? td.plate.filter((x) => x !== g.key)
                          : [...td.plate, g.key],
                      })
                    }
                    className={cn(
                      "inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-medium transition-colors",
                      on
                        ? PLATE_HUE[g.key] + " ring-1 ring-current"
                        : "bg-muted text-foreground hover:bg-muted/70",
                    )}
                  >
                    {on ? <Check className="size-3" aria-hidden /> : null}
                    {g.label}
                    <span className="opacity-70">· {g.hint}</span>
                  </button>
                );
              })}
            </div>
            {balanced ? (
              <p
                className={cn(
                  "rounded-lg p-2 text-sm font-medium",
                  HUE_TILE.mint,
                )}
              >
                {t.balanced}
              </p>
            ) : null}
          </div>

          <div className="flex flex-col gap-4">
            <div className="uv-panel flex flex-col gap-3 p-4">
              <div className="flex items-center gap-3">
                <span
                  className={cn(
                    "grid size-10 shrink-0 place-items-center rounded-xl",
                    HUE_TILE.sky,
                  )}
                >
                  <GlassWater className="size-5" aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                  <h3 className="text-sm font-semibold">{t.water}</h3>
                  <p
                    className="text-xs tabular-nums text-muted-foreground"
                    aria-live="polite"
                  >
                    {t.glasses(td.water, p.waterGlasses)}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={busy || td.water <= 0}
                  onClick={() => send({ water: td.water - 1 })}
                  className="grid size-9 place-items-center rounded-full bg-muted hover:bg-muted/70"
                  aria-label={t.lessGlass}
                >
                  <Minus className="size-4" aria-hidden />
                </button>
                <button
                  type="button"
                  disabled={busy || td.water >= 30}
                  onClick={() => send({ water: td.water + 1 })}
                  className="grid size-9 place-items-center rounded-full bg-hue-sky text-white"
                  aria-label={t.addGlass}
                >
                  <Plus className="size-4" aria-hidden />
                </button>
              </div>
              <div className="flex flex-wrap gap-1">
                {Array.from(
                  { length: Math.max(p.waterGlasses, td.water) },
                  (_, i) => {
                    const full = i < td.water;
                    return (
                      <button
                        key={i}
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          send({
                            water: full && i === td.water - 1 ? i : i + 1,
                          })
                        }
                        aria-label={t.glass(i + 1)}
                        aria-pressed={full}
                        className={cn(
                          "grid size-8 place-items-center rounded-lg transition-colors",
                          full
                            ? "bg-hue-sky-soft text-hue-sky"
                            : "text-muted-foreground/40 hover:text-hue-sky",
                        )}
                      >
                        <GlassWater className="size-5" aria-hidden />
                      </button>
                    );
                  },
                )}
              </div>
            </div>

            {p.avoid.length || p.enjoy.length ? (
              <div className="uv-panel flex flex-col gap-3 p-4">
                {p.avoid.length ? (
                  <div className="flex flex-col gap-1.5">
                    <p className="flex items-center gap-1.5 text-sm font-semibold text-hue-rose">
                      <Ban className="size-4" aria-hidden />
                      {t.avoid}
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {p.avoid.map((x) => (
                        <span
                          key={x.key}
                          className={cn(
                            "rounded-full px-2.5 py-1 text-xs font-medium",
                            HUE_TILE.rose,
                          )}
                        >
                          {x.label}
                        </span>
                      ))}
                    </div>
                  </div>
                ) : null}
                {p.enjoy.length ? (
                  <div className="flex flex-col gap-1.5">
                    <p className="flex items-center gap-1.5 text-sm font-semibold text-hue-mint">
                      <ThumbsUp className="size-4" aria-hidden />
                      {t.enjoy}
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {p.enjoy.map((x) => (
                        <span
                          key={x.key}
                          className={cn(
                            "rounded-full px-2.5 py-1 text-xs font-medium",
                            HUE_TILE.mint,
                          )}
                        >
                          {x.label}
                        </span>
                      ))}
                    </div>
                  </div>
                ) : null}
                {p.avoid.length ? (
                  <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
                    <p className="text-sm">{t.avoidQ}</p>
                    <div
                      className="flex gap-1.5"
                      role="radiogroup"
                      aria-label={t.avoidQ}
                    >
                      {([true, false] as const).map((v) => {
                        const on = td.avoided === v;
                        return (
                          <button
                            key={String(v)}
                            type="button"
                            role="radio"
                            aria-checked={on}
                            disabled={busy}
                            onClick={() => send({ avoided: on ? null : v })}
                            className={cn(
                              "h-8 rounded-full px-3 text-xs font-medium transition-colors",
                              on
                                ? (v ? HUE_TILE.mint : HUE_TILE.amber) +
                                    " ring-1 ring-current"
                                : "bg-muted hover:bg-muted/70",
                            )}
                          >
                            {v ? t.yes : t.notToday}
                          </button>
                        );
                      })}
                    </div>
                    {td.avoided === false ? (
                      <p className="w-full text-xs text-muted-foreground">
                        {t.okay}
                      </p>
                    ) : null}
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>
      ) : null}

      {canLog ? (
        <div className="uv-panel flex flex-col gap-4 p-4">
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
          <div className="flex flex-wrap items-end gap-2">
            <label className="flex flex-col gap-1 text-xs font-medium">
              <span className="inline-flex items-center gap-1">
                <Scale className="size-3.5 text-hue-peach" aria-hidden />
                {t.weight}
              </span>
              <span className="flex items-center gap-1.5">
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.1"
                  min={20}
                  max={250}
                  className="uv-input h-9 w-24 tabular-nums"
                  value={weight}
                  onChange={(e) => {
                    setWeight(e.target.value);
                    setSavedWeight(false);
                  }}
                />
                <span className="text-sm text-muted-foreground">{t.kg}</span>
              </span>
            </label>
            <button
              type="button"
              disabled={
                busy ||
                weight === (td.weightKg != null ? String(td.weightKg) : "")
              }
              onClick={async () => {
                if (
                  await send({
                    weightKg: weight === "" ? null : Number(weight),
                  })
                )
                  setSavedWeight(true);
              }}
              className="uv-btn-secondary inline-flex h-9 items-center gap-1.5 text-sm"
            >
              {savedWeight ? <Check className="size-4" aria-hidden /> : null}
              {savedWeight ? t.saved : t.save}
            </button>
            <p className="w-full text-xs text-muted-foreground">
              {t.weightHint}
            </p>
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
            disabled={busy || note.trim() === (td.note ?? "")}
            onClick={async () => {
              if (await send({ note })) setSavedNote(true);
            }}
            className="uv-btn-secondary inline-flex h-9 w-fit items-center gap-1.5 text-sm"
          >
            {savedNote ? <Check className="size-4" aria-hidden /> : null}
            {savedNote ? t.saved : t.save}
          </button>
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

/** Plan L2: the patient's diet plans. */
export function DietBoard({
  data: initial,
  empty,
}: {
  data: MyDietView;
  empty: string;
}) {
  const [data, setData] = useState(initial);
  const [loading, setLoading] = useState(false);
  const t = L[data.lang];

  async function switchLang() {
    setLoading(true);
    try {
      const r = await fetch(
        `/api/v1/me/diet?lang=${data.lang === "hi" ? "en" : "hi"}`,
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
            HUE_TILE.peach,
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
          <PlanCard
            key={`${p.id}-${data.lang}`}
            initial={p}
            plate={data.plate}
            t={t}
          />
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
                      {t.logged(p.progress.logged, p.progress.elapsed)}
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
