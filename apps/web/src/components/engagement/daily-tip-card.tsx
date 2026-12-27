"use client";

import { useEffect, useState } from "react";
import {
  Armchair,
  Baby,
  Brain,
  CalendarHeart,
  Check,
  CircleHelp,
  CloudSun,
  Droplets,
  Footprints,
  GlassWater,
  Hand,
  HeartPulse,
  Lightbulb,
  Moon,
  Pill,
  Salad,
  Trophy,
  ThumbsDown,
  ThumbsUp,
  X,
  type LucideIcon,
} from "lucide-react";
import type { DailyTipView, TipTopic } from "@docbook/business-logic";
import Link from "next/link";
import { useLocale } from "@/components/i18n/locale-provider";
import { ReadAloud } from "@/components/accessibility/read-aloud";
import { HUE_TILE, type Hue } from "@/lib/hues";
import { cn } from "@/lib/utils";

/** A calm picture and colour for each tip topic. */
export const TOPIC_ART: Record<TipTopic, { icon: LucideIcon; hue: Hue }> = {
  heart: { icon: HeartPulse, hue: "rose" },
  sugar: { icon: Droplets, hue: "amber" },
  food: { icon: Salad, hue: "mint" },
  water: { icon: GlassWater, hue: "sky" },
  move: { icon: Footprints, hue: "teal" },
  sleep: { icon: Moon, hue: "lavender" },
  mind: { icon: Brain, hue: "lavender" },
  child: { icon: Baby, hue: "sky" },
  pregnancy: { icon: CalendarHeart, hue: "rose" },
  elder: { icon: Armchair, hue: "peach" },
  season: { icon: CloudSun, hue: "amber" },
  medicine: { icon: Pill, hue: "teal" },
  hygiene: { icon: Hand, hue: "mint" },
  general: { icon: Lightbulb, hue: "amber" },
};

type Answer = {
  correct: boolean;
  explanation: string;
  points: number;
  choice: boolean;
};

/** Plan I1: today's tip and this week's quiz on the patient home. */
export function DailyTipCard({ compact = false }: { compact?: boolean }) {
  const { locale, t } = useLocale();
  const [data, setData] = useState<DailyTipView | null>(null);
  const [failed, setFailed] = useState(false);
  const [helpful, setHelpful] = useState<boolean | null>(null);
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let live = true;
    fetch(`/api/v1/me/daily-tip?lang=${locale === "hi" ? "hi" : "en"}`, {
      cache: "no-store",
    })
      .then((r) =>
        r.ok
          ? (r.json() as Promise<DailyTipView>)
          : Promise.reject(new Error(String(r.status))),
      )
      .then((d) => {
        if (!live) return;
        setData(d);
        setHelpful(d.tip?.helpful ?? null);
        const a = d.quiz?.answered;
        setAnswer(a ? { ...a, points: 0 } : null);
      })
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [locale]);

  if (failed) return null;
  if (!data)
    return (
      <div className="h-32 animate-pulse rounded-2xl bg-muted" aria-hidden />
    );
  if (!data.tip && !data.quiz) return null;

  const rate = (v: boolean) => {
    const next = helpful === v ? null : v;
    setHelpful(next);
    void fetch("/api/v1/me/daily-tip/helpful", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ tipId: data.tip!.id, helpful: next }),
    }).catch(() => null);
  };

  const choose = async (choice: boolean) => {
    if (!data.quiz || busy) return;
    setBusy(true);
    try {
      const r = await fetch("/api/v1/me/daily-tip/quiz", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          tipId: data.quiz.id,
          choice,
          lang: data.quiz.lang,
        }),
      });
      if (r.ok) {
        const j = (await r.json()) as {
          correct: boolean;
          explanation: string;
          points: number;
        };
        setAnswer({ ...j, choice });
      }
    } finally {
      setBusy(false);
    }
  };

  const tip = data.tip;
  const quiz = compact ? null : data.quiz;
  const art = tip ? TOPIC_ART[tip.topic] : null;

  return (
    <section
      className={cn("grid grid-cols-1 gap-3", quiz && tip ? "lg:grid-cols-2" : "")}
      aria-label={t("engage.tipTitle")}
    >
      {tip && art ? (
        <div className="uv-panel flex flex-col gap-3 p-4 sm:p-5">
          <div className="flex items-start gap-3">
            <span
              className={cn(
                "grid size-11 shrink-0 place-items-center rounded-2xl",
                HUE_TILE[art.hue],
              )}
            >
              <art.icon className="size-5" aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium text-muted-foreground">
                {t("engage.tipTitle")}
                {tip.from
                  ? ` · ${t("engage.tipFrom", { name: tip.from })}`
                  : ""}
              </p>
              <h2
                lang={tip.lang}
                className={cn(
                  "font-semibold",
                  compact ? "text-lg" : "text-base",
                )}
              >
                {tip.title}
              </h2>
              <p
                lang={tip.lang}
                className={cn(
                  "mt-1 text-muted-foreground",
                  compact ? "text-base" : "text-sm",
                )}
              >
                {tip.body}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <ReadAloud text={[tip.title, tip.body]} lang={tip.lang} />
            <span className="ml-auto flex items-center gap-1">
              <button
                type="button"
                onClick={() => rate(true)}
                aria-pressed={helpful === true}
                className={cn(
                  "inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-sm transition-colors max-md:min-h-11",
                  helpful === true
                    ? "border-transparent bg-hue-mint-soft text-hue-mint"
                    : "hover:bg-muted",
                )}
              >
                <ThumbsUp className="size-4" aria-hidden />
                {t("engage.tipHelpful")}
              </button>
              <button
                type="button"
                onClick={() => rate(false)}
                aria-pressed={helpful === false}
                aria-label={t("engage.tipNotHelpful")}
                className={cn(
                  "inline-flex size-9 items-center justify-center rounded-full border transition-colors max-md:size-11",
                  helpful === false
                    ? "border-transparent bg-muted"
                    : "hover:bg-muted",
                )}
              >
                <ThumbsDown className="size-4" aria-hidden />
              </button>
            </span>
          </div>
          {helpful !== null ? (
            <p className="text-xs text-muted-foreground" role="status">
              {t("engage.tipThanks")}
            </p>
          ) : null}
        </div>
      ) : null}

      {quiz ? (
        <div className="uv-panel flex flex-col gap-3 p-4 sm:p-5">
          <div className="flex items-start gap-3">
            <span
              className={cn(
                "grid size-11 shrink-0 place-items-center rounded-2xl",
                HUE_TILE.lavender,
              )}
            >
              <CircleHelp className="size-5" aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium text-muted-foreground">
                {t("engage.quizTitle")} · {t("engage.quizAsk")}
              </p>
              <h2 lang={quiz.lang} className="text-base font-semibold">
                {quiz.statement}
              </h2>
            </div>
          </div>
          {answer ? (
            <div className="flex flex-col gap-2" role="status">
              <p
                className={cn(
                  "inline-flex w-fit items-center gap-1.5 rounded-full px-3 py-1 text-sm font-medium",
                  answer.correct ? HUE_TILE.mint : HUE_TILE.amber,
                )}
              >
                {answer.correct ? (
                  <Check className="size-4" aria-hidden />
                ) : (
                  <X className="size-4" aria-hidden />
                )}
                {answer.correct ? t("engage.quizRight") : t("engage.quizWrong")}
                {answer.points > 0
                  ? ` · ${t("engage.quizPoints", { count: answer.points })}`
                  : ""}
              </p>
              <p lang={quiz.lang} className="text-sm text-muted-foreground">
                {answer.explanation}
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <ReadAloud
                  text={[quiz.statement, answer.explanation]}
                  lang={quiz.lang}
                />
                <span className="ml-auto text-xs text-muted-foreground">
                  {t("engage.quizNext")}
                </span>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              {[true, false].map((v) => (
                <button
                  key={String(v)}
                  type="button"
                  disabled={busy}
                  onClick={() => void choose(v)}
                  className="uv-btn-secondary h-10 min-w-24 max-md:min-h-11"
                >
                  {v ? t("engage.quizTrue") : t("engage.quizFalse")}
                </button>
              ))}
              {quiz.points > 0 ? (
                <span className="ml-auto text-xs text-muted-foreground">
                  {t("engage.quizPoints", { count: quiz.points })}
                </span>
              ) : null}
            </div>
          )}
        </div>
      ) : null}
      {!compact ? (
        <Link
          href="/patient/challenges"
          className={cn(
            "uv-panel flex items-center gap-3 p-3 transition-colors hover:bg-muted/50",
            quiz && tip && "lg:col-span-2",
          )}
        >
          <span className={cn("grid size-9 shrink-0 place-items-center rounded-xl", HUE_TILE.amber)}>
            <Trophy className="size-4" aria-hidden />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold">{t("engage.chTitle")}</span>
            <span className="block truncate text-xs text-muted-foreground">{t("engage.chHint")}</span>
          </span>
        </Link>
      ) : null}
    </section>
  );
}
