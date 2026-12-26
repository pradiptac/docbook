"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  CalendarCheck,
  CalendarDays,
  Coins,
  Dumbbell,
  Salad,
  Footprints,
  Lightbulb,
  NotebookPen,
  Pill,
  Sparkles,
  Stethoscope,
  Trophy,
  CircleHelp,
  X,
  type LucideIcon,
} from "lucide-react";
import type { MyWeek, WeekNote, WeekStats } from "@docbook/business-logic";
import type { MessageKey } from "@docbook/i18n";
import { useLocale } from "@/components/i18n/locale-provider";
import { HUE_TILE, type Hue } from "@/lib/hues";
import { formatDateKey, formatIstDateTime } from "@/lib/format-ist";
import { cn } from "@/lib/utils";

type Tile = {
  key: keyof WeekStats;
  label: MessageKey;
  icon: LucideIcon;
  hue: Hue;
  href: string;
};
const TILES: Tile[] = [
  {
    key: "diaryDays",
    label: "engage.wkDiary",
    icon: NotebookPen,
    hue: "lavender",
    href: "/patient/diary",
  },
  {
    key: "dosesTaken",
    label: "engage.wkDoses",
    icon: Pill,
    hue: "teal",
    href: "/patient/medicines",
  },
  {
    key: "challengeDays",
    label: "engage.wkChallenge",
    icon: Footprints,
    hue: "amber",
    href: "/patient/challenges",
  },
  {
    key: "points",
    label: "engage.wkPoints",
    icon: Coins,
    hue: "peach",
    href: "/patient/points",
  },
  {
    key: "tipsRead",
    label: "engage.wkTips",
    icon: Lightbulb,
    hue: "sky",
    href: "/patient",
  },
  {
    key: "checkupsDone",
    label: "engage.wkCheckups",
    icon: CalendarCheck,
    hue: "mint",
    href: "/patient/checkups",
  },
  {
    key: "visits",
    label: "engage.wkVisits",
    icon: Stethoscope,
    hue: "rose",
    href: "/patient/appointments",
  },
];

export function useNoteText() {
  const { t, locale } = useLocale();
  return (n: WeekNote, kind: "W" | "N") =>
    locale === "en"
      ? n.text
      : t(`engage.wk${kind}${n.key}` as MessageKey, {
          count: n.count ?? 0,
          last: n.last ?? 0,
        });
}

/** Plan I4: the full "Your week" view. */
export function WeekView({ data }: { data: MyWeek }) {
  const { t } = useLocale();
  const note = useNoteText();
  const s = data.stats;
  const l = data.last;
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap gap-2" role="tablist">
        {(["this", "last"] as const).map((w) => {
          const on = (w === "this") === data.current;
          return (
            <Link
              key={w}
              href={`/patient/week?which=${w}`}
              role="tab"
              aria-selected={on}
              className={cn(
                "inline-flex h-9 items-center rounded-full border px-4 text-sm transition-colors max-md:min-h-11",
                on
                  ? "border-transparent bg-hue-sky-soft font-medium text-hue-sky"
                  : "hover:bg-muted",
              )}
            >
              {w === "this" ? t("engage.wkThis") : t("engage.wkLast")}
            </Link>
          );
        })}
        <span className="ml-auto self-center text-sm text-muted-foreground">
          <CalendarDays
            className="mr-1 inline size-4 align-[-3px]"
            aria-hidden
          />
          {formatDateKey(data.start)} –{" "}
          {formatDateKey(data.current ? data.through : data.end)}
        </span>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div
          className={cn(
            "uv-panel flex items-start gap-3 p-4",
            data.win && "bg-hue-amber-soft/40",
          )}
        >
          <span
            className={cn(
              "grid size-11 shrink-0 place-items-center rounded-2xl",
              HUE_TILE.amber,
            )}
          >
            <Trophy className="size-5" aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium text-muted-foreground">
              {t("engage.wkWin")}
            </p>
            <p className="font-semibold">
              {data.win ? note(data.win, "W") : t("engage.wkNoWin")}
            </p>
            {data.win?.href ? (
              <Link
                href={data.win.href}
                className="mt-1 inline-flex items-center gap-1 text-sm text-primary hover:underline"
              >
                {t("engage.mOpen")}{" "}
                <ArrowRight className="size-3.5" aria-hidden />
              </Link>
            ) : null}
          </div>
        </div>
        <div className="uv-panel flex items-start gap-3 p-4">
          <span
            className={cn(
              "grid size-11 shrink-0 place-items-center rounded-2xl",
              HUE_TILE.sky,
            )}
          >
            <Sparkles className="size-5" aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium text-muted-foreground">
              {t("engage.wkNext")}
            </p>
            <p className="font-semibold">{note(data.next, "N")}</p>
            {data.next.href ? (
              <Link
                href={data.next.href}
                className="mt-1 inline-flex items-center gap-1 text-sm text-primary hover:underline"
              >
                {t("engage.mOpen")}{" "}
                <ArrowRight className="size-3.5" aria-hidden />
              </Link>
            ) : null}
          </div>
        </div>
      </div>

      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {TILES.map((tile) => {
          const v = Number(s[tile.key]);
          const prev = Number(l[tile.key]);
          const shown =
            tile.key === "dosesTaken"
              ? `${s.dosesTaken}/${s.dosesPlanned}`
              : String(v);
          const up = v > prev;
          const down = v < prev;
          return (
            <li key={tile.key}>
              <Link
                href={tile.href}
                className="uv-panel flex h-full items-start gap-3 p-3 transition-colors hover:bg-muted/50"
              >
                <span
                  className={cn(
                    "grid size-9 shrink-0 place-items-center rounded-xl",
                    HUE_TILE[tile.hue],
                  )}
                >
                  <tile.icon className="size-4" aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-xs text-muted-foreground">
                    {t(tile.label)}
                  </span>
                  <span className="block text-xl font-semibold tabular-nums">
                    {shown}
                  </span>
                  <span className="inline-flex items-center gap-0.5 text-[11px] text-muted-foreground">
                    {up ? (
                      <ArrowUpRight
                        className="size-3 text-hue-mint"
                        aria-hidden
                      />
                    ) : down ? (
                      <ArrowDownRight
                        className="size-3 text-hue-peach"
                        aria-hidden
                      />
                    ) : null}
                    {data.current
                      ? t("engage.wkVs", {
                          count:
                            tile.key === "dosesTaken"
                              ? `${l.dosesTaken}/${l.dosesPlanned}`
                              : prev,
                        })
                      : null}
                  </span>
                </span>
              </Link>
            </li>
          );
        })}
        <li>
          <Link
            href="/patient"
            className="uv-panel flex h-full items-start gap-3 p-3 transition-colors hover:bg-muted/50"
          >
            <span
              className={cn(
                "grid size-9 shrink-0 place-items-center rounded-xl",
                HUE_TILE.lavender,
              )}
            >
              <CircleHelp className="size-4" aria-hidden />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-xs text-muted-foreground">
                {t("engage.wkQuiz")}
              </span>
              <span className="block text-base font-semibold">
                {s.quizAnswered
                  ? t("engage.wkQuizDone")
                  : t("engage.wkQuizNot")}
              </span>
            </span>
          </Link>
        </li>
      </ul>

      {data.nextVisit ? (
        <Link
          href={`/patient/appointments`}
          className="uv-panel flex items-center gap-3 p-4 transition-colors hover:bg-muted/50"
        >
          <span
            className={cn(
              "grid size-10 shrink-0 place-items-center rounded-xl",
              HUE_TILE.rose,
            )}
          >
            <Stethoscope className="size-5" aria-hidden />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-xs text-muted-foreground">
              {t("engage.wkNextVisit")}
            </span>
            <span className="block font-semibold">
              {data.nextVisit.doctor} · {formatIstDateTime(data.nextVisit.at)}
            </span>
          </span>
          <ArrowRight className="size-4 text-muted-foreground" aria-hidden />
        </Link>
      ) : null}

      {data.homePlans.length ? (
        <section
          aria-labelledby="wk-home-plans"
          className="uv-panel flex flex-col gap-3 p-4"
        >
          <h2 id="wk-home-plans" className="text-sm font-semibold">
            {t("engage.wkHomePlans")}
          </h2>
          <ul className="flex flex-col gap-2">
            {data.homePlans.map((p) => {
              const share = p.days ? p.logged / p.days : 0;
              const hue: Hue = p.kind === "exercise" ? "teal" : "peach";
              const Icon = p.kind === "exercise" ? Dumbbell : Salad;
              return (
                <li key={p.id}>
                  <Link
                    href={p.href}
                    className="flex items-center gap-3 rounded-xl bg-muted/40 p-3 transition-colors hover:bg-muted/70"
                  >
                    <span
                      className={cn(
                        "grid size-9 shrink-0 place-items-center rounded-xl",
                        HUE_TILE[hue],
                      )}
                    >
                      <Icon className="size-4" aria-hidden />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">
                        {p.title}
                        {p.forName ? (
                          <span className="font-normal text-muted-foreground">
                            {" "}
                            · {p.forName}
                          </span>
                        ) : null}
                      </span>
                      <span className="mt-1 flex items-center gap-2">
                        <span
                          className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted"
                          aria-hidden
                        >
                          <span
                            className={cn(
                              "block h-full rounded-full",
                              share >= 0.7
                                ? "bg-hue-mint"
                                : share >= 0.4
                                  ? "bg-hue-amber"
                                  : "bg-hue-rose",
                            )}
                            style={{ width: `${Math.round(share * 100)}%` }}
                          />
                        </span>
                        <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                          {t("engage.wkPlanDays", {
                            logged: p.logged,
                            days: p.days,
                          })}
                        </span>
                      </span>
                    </span>
                    <ArrowRight
                      className="size-4 shrink-0 text-muted-foreground"
                      aria-hidden
                    />
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

/** Home card on Sunday and Monday. */
export function WeekCard() {
  const { t } = useLocale();
  const note = useNoteText();
  const [data, setData] = useState<MyWeek | null>(null);
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    let live = true;
    fetch("/api/v1/me/week")
      .then((r) => (r.ok ? r.json() : null))
      .then((j: MyWeek | null) => live && setData(j))
      .catch(() => null);
    return () => {
      live = false;
    };
  }, []);
  if (!data || !data.homeCard || hidden) return null;
  const s = data.stats;
  const close = () => {
    setHidden(true);
    void fetch("/api/v1/me/week/close", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ start: data.start }),
    }).catch(() => null);
  };
  return (
    <section
      aria-label={t("engage.wkTitle")}
      className="uv-panel uv-fade-up flex items-start gap-3 p-4"
    >
      <span
        className={cn(
          "grid size-11 shrink-0 place-items-center rounded-2xl",
          HUE_TILE.sky,
        )}
      >
        <CalendarDays className="size-5" aria-hidden />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <h3 className="font-semibold">
          {t("engage.wkTitle")} · {formatDateKey(data.start)} –{" "}
          {formatDateKey(data.current ? data.through : data.end)}
        </h3>
        <p className="text-sm text-muted-foreground">
          {data.win ? note(data.win, "W") : note(data.next, "N")}
        </p>
        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs">
          <span className={cn("rounded-full px-2.5 py-1", HUE_TILE.lavender)}>
            {t("engage.wkDiary")}: {s.diaryDays}
          </span>
          {s.dosesPlanned ? (
            <span className={cn("rounded-full px-2.5 py-1", HUE_TILE.teal)}>
              {t("engage.wkDoses")}: {s.dosesTaken}/{s.dosesPlanned}
            </span>
          ) : null}
          <span className={cn("rounded-full px-2.5 py-1", HUE_TILE.peach)}>
            {t("engage.wkPoints")}: {s.points}
          </span>
          <Link
            href="/patient/week"
            className="uv-btn-secondary ml-auto h-9 gap-1.5 px-3 text-sm max-md:min-h-11"
          >
            {t("engage.wkOpen")} <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>
      </div>
      <button
        type="button"
        onClick={close}
        aria-label={t("engage.mClose")}
        className="inline-flex size-9 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-muted max-md:size-11"
      >
        <X className="size-4" aria-hidden />
      </button>
    </section>
  );
}
