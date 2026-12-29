import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, BedDouble, Info, Moon } from "lucide-react";
import { prisma } from "@docbook/database";
import { mindSleepDiary, requireRoles } from "@docbook/business-logic";
import type { MessageKey } from "@docbook/i18n";
import { getCurrentUserContext } from "@/lib/session";
import { getTranslator } from "@/lib/i18n/server-t";
import { PatientPage as PageShell } from "@/components/layout/patient-page";
import { PrintButton } from "@/components/print/print-button";
import { DataList } from "@/components/ui/data-list/data-list";
import { cn } from "@/lib/utils";

const MOOD_DOT: Record<number, string> = {
  1: "bg-hue-lavender",
  2: "bg-hue-sky",
  3: "bg-hue-amber",
  4: "bg-hue-teal",
  5: "bg-hue-mint",
};
const WEEK_TONE = [
  "bg-hue-lavender-soft text-hue-lavender",
  "bg-hue-sky-soft text-hue-sky",
  "bg-hue-teal-soft text-hue-teal",
  "bg-hue-mint-soft text-hue-mint",
];

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/patient/mind/diary");
  try {
    requireRoles(ctx.roles, ["PATIENT"]);
  } catch {
    redirect("/forbidden");
  }
  const { t } = await getTranslator();
  const diary = await mindSleepDiary(prisma, ctx.me.user.id);
  const hours = (m: number) =>
    t("engage.mindHours", { h: Math.floor(m / 60), m: m % 60 });
  const back = (
    <Link
      href="/patient/mind"
      className="inline-flex w-fit items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground print:hidden"
    >
      <ArrowLeft className="size-4" aria-hidden />
      {t("engage.mindDiaryBack")}
    </Link>
  );
  if (!diary)
    return (
      <div className="flex flex-col gap-4">
        {back}
        <div className="flex items-start gap-3 rounded-3xl border border-border bg-card p-5">
          <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-hue-lavender-soft text-hue-lavender">
            <Info className="size-5" aria-hidden />
          </span>
          <p className="pt-2 text-sm text-muted-foreground">
            {t("engage.mindDiaryNone")}
          </p>
        </div>
      </div>
    );
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
        {back}
        <PrintButton
          label={t("engage.mindPrintDiary")}
          className="uv-btn-primary h-10 gap-2 rounded-xl px-4 text-sm font-semibold"
        />
      </div>
      <article
        aria-label={t("engage.mindDiaryTitle")}
        data-testid="mind-diary"
        className="flex flex-col gap-4 rounded-3xl border border-border bg-card p-5 sm:p-6 print:rounded-none print:border-0 print:p-0 print:shadow-none"
      >
        <header className="flex items-start gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-hue-lavender-soft text-hue-lavender">
            <Moon className="size-5" aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <h1 className="font-heading text-xl font-semibold sm:text-2xl">
              {t("engage.mindDiaryTitle")}
            </h1>
            <p className="text-sm text-muted-foreground">
              {[
                diary.name
                  ? t("engage.mindDiaryFor", { name: diary.name })
                  : null,
                t("engage.mindDiaryRange", {
                  from: diary.fromLabel,
                  to: diary.toLabel,
                }),
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
          </div>
        </header>
        {diary.weeks.map((w, i) => (
          <section
            key={w.fromLabel}
            className="flex flex-col gap-2 break-inside-avoid"
          >
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={cn(
                  "grid size-8 shrink-0 place-items-center rounded-xl",
                  WEEK_TONE[i % WEEK_TONE.length],
                )}
              >
                <BedDouble className="size-4" aria-hidden />
              </span>
              <h2 className="text-sm font-semibold">
                {t("engage.mindDiaryWeek", {
                  from: w.fromLabel,
                  to: w.toLabel,
                })}
              </h2>
              {w.sleepAvg != null ? (
                <span className="text-xs text-muted-foreground">
                  ·{" "}
                  {t("engage.mindDiaryAvg", {
                    time: hours(w.sleepAvg),
                    count: w.nights,
                  })}
                </span>
              ) : null}
            </div>
            {/* On paper only; the screen has one list of all days below. */}
            <div className="hidden print:block">
              <table className="w-full min-w-[480px] text-sm">
                <thead>
                  <tr className="border-b border-border text-left text-xs text-muted-foreground">
                    <th className="w-[22%] py-1.5 pr-2 font-medium">
                      {t("engage.mindDiaryDate")}
                    </th>
                    <th className="w-[14%] py-1.5 pr-2 font-medium">
                      {t("engage.mindBed")}
                    </th>
                    <th className="w-[14%] py-1.5 pr-2 font-medium">
                      {t("engage.mindWake")}
                    </th>
                    <th className="w-[18%] py-1.5 pr-2 font-medium">
                      {t("engage.mindDiaryHours")}
                    </th>
                    <th className="w-[14%] py-1.5 pr-2 font-medium">
                      {t("engage.mindDiaryRested")}
                    </th>
                    <th className="py-1.5 font-medium">
                      {t("engage.mindDiaryMood")}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {w.rows.map((r) => (
                    <tr
                      key={r.day}
                      className="border-b border-border/60 last:border-0"
                    >
                      <td className="py-1.5 pr-2 tabular-nums">{r.label}</td>
                      <td className="py-1.5 pr-2 tabular-nums">
                        {r.bedtime ?? ""}
                      </td>
                      <td className="py-1.5 pr-2 tabular-nums">
                        {r.wakeTime ?? ""}
                      </td>
                      <td className="py-1.5 pr-2 tabular-nums">
                        {r.sleepMinutes != null ? hours(r.sleepMinutes) : ""}
                      </td>
                      <td className="py-1.5 pr-2">
                        {r.rested
                          ? t(`engage.mindR${r.rested}` as MessageKey)
                          : ""}
                      </td>
                      <td className="py-1.5">
                        {r.mood ? (
                          <span className="inline-flex items-center gap-1.5">
                            <span
                              className={cn(
                                "size-2.5 rounded-full",
                                MOOD_DOT[r.mood],
                              )}
                            />
                            {t(`engage.mindM${r.mood}` as MessageKey)}
                          </span>
                        ) : (
                          ""
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ))}
        <DataList
          listId="patient-sleep-diary"
          label={t("engage.mindDiaryTitle")}
          className="print:hidden"
          columns={[
            { id: "date", header: t("engage.mindDiaryDate") },
            { id: "bed", header: t("engage.mindBed") },
            { id: "wake", header: t("engage.mindWake") },
            { id: "sleep", header: t("engage.mindDiaryHours") },
            { id: "rested", header: t("engage.mindDiaryRested") },
            { id: "mood", header: t("engage.mindDiaryMood") },
          ]}
          rows={diary.weeks.flatMap((w) =>
            w.rows.map((r) => ({
              id: r.day,
              cells: {
                date: { v: r.label, sort: r.day },
                bed: { v: r.bedtime },
                wake: { v: r.wakeTime },
                sleep: { v: r.sleepMinutes != null ? hours(r.sleepMinutes) : null, sort: r.sleepMinutes },
                rested: { v: r.rested ? t(`engage.mindR${r.rested}` as MessageKey) : null },
                mood: {
                  v: r.mood ? t(`engage.mindM${r.mood}` as MessageKey) : null,
                  sort: r.mood,
                  node: r.mood ? (
                    <span className="inline-flex items-center gap-1.5">
                      <span className={cn("size-2.5 rounded-full", MOOD_DOT[r.mood])} />
                      {t(`engage.mindM${r.mood}` as MessageKey)}
                    </span>
                  ) : undefined,
                },
              },
            })),
          )}
        />
        <p className="flex items-start gap-2 text-xs text-muted-foreground">
          <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          {t("engage.mindDiaryTip")}
        </p>
      </article>
    </div>
  );
}

/** Plan P3: a printable sleep diary for the last 4 weeks. */
export default function MindDiaryPage() {
  return (
    <PageShell width="lg" chrome="app">
      <Suspense
        fallback={<div className="h-48 animate-pulse rounded-2xl bg-muted" />}
      >
        <Content />
      </Suspense>
    </PageShell>
  );
}
