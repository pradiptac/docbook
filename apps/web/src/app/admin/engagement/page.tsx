import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowDownRight,
  ArrowUpRight,
  CalendarCheck,
  CircleHelp,
  Footprints,
  Lightbulb,
  NotebookPen,
  Pill,
  Trophy,
  Users,
  type LucideIcon,
} from "lucide-react";
import { prisma } from "@docbook/database";
import {
  CHALLENGE_TEMPLATES,
  engagementReport,
  requireRoles,
  type EngagementReport,
} from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { HUE_TILE, type Hue } from "@/lib/hues";
import { formatDateKey } from "@/lib/format-ist";
import { cn } from "@/lib/utils";

type Week = EngagementReport["weeks"][number];
const KPIS: { key: keyof Week; label: string; icon: LucideIcon; hue: Hue }[] = [
  { key: "active", label: "Engaged patients", icon: Users, hue: "teal" },
  { key: "tipReaders", label: "Read a daily tip", icon: Lightbulb, hue: "sky" },
  {
    key: "quizAnswers",
    label: "Quiz answers",
    icon: CircleHelp,
    hue: "lavender",
  },
  {
    key: "challengePeople",
    label: "Did a challenge",
    icon: Footprints,
    hue: "amber",
  },
  {
    key: "challengeFinishes",
    label: "Challenges finished",
    icon: Trophy,
    hue: "peach",
  },
  {
    key: "diaryPeople",
    label: "Wrote in the diary",
    icon: NotebookPen,
    hue: "rose",
  },
  { key: "dosePeople", label: "Ticked a dose", icon: Pill, hue: "mint" },
  {
    key: "checkups",
    label: "Check-ups ticked",
    icon: CalendarCheck,
    hue: "sky",
  },
];
const COLS: { key: keyof Week; label: string }[] = [
  { key: "active", label: "Engaged" },
  { key: "tipReaders", label: "Tip readers" },
  { key: "helpful", label: "Helpful" },
  { key: "quizAnswers", label: "Quiz" },
  { key: "challengePeople", label: "Challenge people" },
  { key: "challengeJoins", label: "Joins" },
  { key: "challengeFinishes", label: "Finished" },
  { key: "diaryPeople", label: "Diary" },
  { key: "dosePeople", label: "Doses" },
  { key: "checkups", label: "Check-ups" },
  { key: "weekNotices", label: "Week notices" },
  { key: "momentsClosed", label: "Cards closed" },
  { key: "points", label: "Points given" },
];

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/admin/engagement");
  try {
    requireRoles(ctx.roles, ["SUPER_ADMIN"]);
  } catch {
    redirect("/forbidden?reason=admin");
  }
  const r = await engagementReport(prisma);
  const max = Math.max(1, ...r.weeks.map((w) => w.active));
  const title = (k: string) =>
    CHALLENGE_TEMPLATES.find((t) => t.key === k)?.title ?? k;
  return (
    <>
      <div className="uv-fade-up flex flex-col gap-2">
        <p className="uv-label">Super Admin · Engagement</p>
        <h1 className="font-heading text-4xl font-semibold tracking-tight">
          Patient engagement
        </h1>
        <p className="max-w-2xl text-muted-foreground">
          How patients use daily tips, the weekly quiz, challenges, the diary,
          medicine ticks and check-ups, week by week (Monday to Sunday, India
          time). &ldquo;Engaged&rdquo; counts each patient once a week if they
          did any of these. The care points shown are from the quiz, challenges,
          birthdays and the diary.
        </p>
      </div>

      <ul className="uv-fade-up-delay mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {KPIS.map((k) => {
          const v = Number(r.current[k.key]);
          const p = r.previous ? Number(r.previous[k.key]) : 0;
          return (
            <li key={k.key} className="uv-panel flex items-start gap-3 p-4">
              <span
                className={cn(
                  "grid size-10 shrink-0 place-items-center rounded-xl",
                  HUE_TILE[k.hue],
                )}
              >
                <k.icon className="size-5" aria-hidden />
              </span>
              <div className="min-w-0">
                <p className="text-xs text-muted-foreground">{k.label}</p>
                <p className="text-2xl font-semibold tabular-nums">{v}</p>
                <p className="inline-flex items-center gap-0.5 text-xs text-muted-foreground">
                  {v > p ? (
                    <ArrowUpRight
                      className="size-3 text-hue-mint"
                      aria-hidden
                    />
                  ) : v < p ? (
                    <ArrowDownRight
                      className="size-3 text-hue-peach"
                      aria-hidden
                    />
                  ) : null}
                  {p} last week
                </p>
              </div>
            </li>
          );
        })}
      </ul>

      <section className="uv-panel mt-6 p-4 sm:p-5">
        <h2 className="font-semibold">Engaged patients by week</h2>
        <div
          className="mt-4 flex h-36 items-end gap-2"
          role="img"
          aria-label="Engaged patients by week"
        >
          {r.weeks.map((w, i) => (
            <div
              key={w.week}
              className="flex flex-1 flex-col items-center gap-1"
            >
              <span className="text-xs tabular-nums text-muted-foreground">
                {w.active}
              </span>
              <div
                className={cn(
                  "w-full rounded-t-md",
                  i === r.weeks.length - 1 ? "bg-hue-teal" : "bg-hue-teal/35",
                )}
                style={{ height: `${Math.max(4, (w.active / max) * 100)}px` }}
              />
              <span className="text-[11px] text-muted-foreground">
                {formatDateKey(w.week).slice(0, 5)}
              </span>
            </div>
          ))}
        </div>
      </section>

      <section className="uv-panel mt-6 overflow-x-auto p-0">
        <table className="w-full min-w-[900px] text-sm">
          <thead>
            <tr className="border-b text-left text-xs text-muted-foreground">
              <th className="px-4 py-3 font-medium">Week from</th>
              {COLS.map((c) => (
                <th key={c.key} className="px-3 py-3 text-right font-medium">
                  {c.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {[...r.weeks].reverse().map((w) => (
              <tr key={w.week} className="border-b last:border-0">
                <td className="px-4 py-2.5 tabular-nums">
                  {formatDateKey(w.week)}
                </td>
                {COLS.map((c) => (
                  <td
                    key={c.key}
                    className="px-3 py-2.5 text-right tabular-nums"
                  >
                    {Number(w[c.key])}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <section className="uv-panel p-4 sm:p-5">
          <h2 className="font-semibold">Challenges started (8 weeks)</h2>
          {r.challenges.length ? (
            <ul className="mt-3 flex flex-col gap-2 text-sm">
              {r.challenges.map((c) => (
                <li key={c.key} className="flex items-center gap-3">
                  <span
                    className={cn(
                      "grid size-8 shrink-0 place-items-center rounded-lg",
                      HUE_TILE.amber,
                    )}
                  >
                    <Footprints className="size-4" aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1 truncate">
                    {title(c.key)}
                  </span>
                  <span className="text-xs tabular-nums text-muted-foreground">
                    {c.started} started · {c.members} people · {c.finished}{" "}
                    finished
                    {c.clinic ? ` · ${c.clinic} by doctors or clinics` : ""}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-sm text-muted-foreground">
              No challenges yet.
            </p>
          )}
        </section>
        <section className="uv-panel p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-semibold">Most shown tips</h2>
            <Link
              href="/admin/tips"
              className="text-sm text-primary hover:underline"
            >
              Manage tips
            </Link>
          </div>
          {r.tips.length ? (
            <ul className="mt-3 flex flex-col gap-2 text-sm">
              {r.tips.map((t) => (
                <li key={t.id} className="flex items-center gap-3">
                  <span
                    className={cn(
                      "grid size-8 shrink-0 place-items-center rounded-lg",
                      HUE_TILE.sky,
                    )}
                  >
                    <Lightbulb className="size-4" aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1 truncate">{t.title}</span>
                  <span className="text-xs tabular-nums text-muted-foreground">
                    {t.shown} shown · {t.helpful} helpful
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-sm text-muted-foreground">
              No tips shown yet.
            </p>
          )}
        </section>
      </div>
    </>
  );
}

export default function AdminEngagementPage() {
  return (
    <Suspense
      fallback={<div className="h-48 animate-pulse rounded-2xl bg-muted" />}
    >
      <Content />
    </Suspense>
  );
}
