import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  Bone,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Dumbbell,
  Flame,
  Gauge,
  Info,
  Smile,
  Stethoscope,
  TrendingUp,
} from "lucide-react";
import { prisma } from "@docbook/database";
import { jointDiary, requireRoles } from "@docbook/business-logic";
import type { MessageKey } from "@docbook/i18n";
import { getCurrentUserContext } from "@/lib/session";
import { getTranslator } from "@/lib/i18n/server-t";
import { PatientPage as PageShell } from "@/components/layout/patient-page";
import { PrintButton } from "@/components/print/print-button";
import { DataList } from "@/components/ui/data-list/data-list";
import { cn } from "@/lib/utils";

const BAND_TONE = {
  mild: "bg-hue-mint-soft text-hue-mint",
  moderate: "bg-hue-amber-soft text-hue-amber",
  severe: "bg-hue-rose-soft text-hue-rose",
} as const;

function Stat({
  icon: Icon,
  tone,
  label,
  value,
  hint,
}: {
  icon: typeof Bone;
  tone: string;
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <div className="flex items-center gap-2 rounded-2xl bg-muted/40 p-2.5 sm:gap-3 sm:p-3 print:bg-transparent print:p-1">
      <span
        className={cn(
          "grid size-8 shrink-0 place-items-center rounded-xl sm:size-9 print:hidden",
          tone,
        )}
      >
        <Icon className="size-4" aria-hidden />
      </span>
      <div className="min-w-0">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="font-semibold whitespace-nowrap tabular-nums">{value}</p>
        {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
      </div>
    </div>
  );
}

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/patient/joints/diary");
  try {
    requireRoles(ctx.roles, ["PATIENT"]);
  } catch {
    redirect("/forbidden");
  }
  const { t, locale } = await getTranslator();
  const hi = locale === "hi";
  const diary = await jointDiary(prisma, ctx.me.user.id);
  const back = (
    <Link
      href="/patient/joints"
      className="inline-flex w-fit items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground print:hidden"
    >
      <ArrowLeft className="size-4" aria-hidden />
      {t("engage.jtDiaryBack")}
    </Link>
  );
  if (!diary)
    return (
      <div className="flex flex-col gap-4">
        {back}
        <div className="flex items-start gap-3 rounded-3xl border border-border bg-card p-5">
          <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-hue-mint-soft text-hue-mint">
            <Info className="size-5" aria-hidden />
          </span>
          <p className="pt-2 text-sm text-muted-foreground">
            {t("engage.jtDiaryNone")}
          </p>
        </div>
      </div>
    );
  const s = diary.summary;
  const flagText = new Map(
    diary.redFlags.map((f) => [f.key, hi ? f.textHi : f.text]),
  );
  const notes = (d: (typeof diary.days)[number]) => [
    ...(d.flare
      ? [
          {
            key: "flare",
            text: t("engage.jtDiaryFlare"),
            tone: "bg-hue-peach-soft text-hue-peach",
          },
        ]
      : []),
    ...d.warnings.map((w) => ({
      key: w,
      text: flagText.get(w) ?? w,
      tone: "bg-hue-rose-soft text-hue-rose",
    })),
  ];
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
        {back}
        <PrintButton
          label={t("engage.jtDiaryPrint")}
          className="uv-btn-primary h-10 gap-2 rounded-xl px-4 text-sm font-semibold"
        />
      </div>
      <article
        aria-label={t("engage.jtDiaryTitle")}
        data-testid="jt-diary"
        className="flex flex-col gap-5 rounded-3xl border border-border bg-card p-5 sm:p-6 print:rounded-none print:border-0 print:p-0 print:shadow-none"
      >
        <header className="flex items-start gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-hue-mint-soft text-hue-mint">
            <ClipboardList className="size-5" aria-hidden />
          </span>
          <div className="min-w-0">
            <h1 className="text-xl font-semibold">
              {t("engage.jtDiaryTitle")}
            </h1>
            <p className="text-sm text-muted-foreground" data-testid="jt-range">
              {t("engage.jtDiaryFor", {
                name: diary.name ?? "",
                from: diary.fromLabel,
                to: diary.toLabel,
              })}
            </p>
            {diary.reviewLabel || diary.startedBy ? (
              <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                {diary.reviewLabel ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-hue-sky-soft px-2 py-0.5 font-medium text-hue-sky">
                    <CalendarDays className="size-3.5 shrink-0" aria-hidden />
                    {t("engage.jtReviewOn", { day: diary.reviewLabel })}
                  </span>
                ) : null}
                {diary.startedBy ? (
                  <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                    <Stethoscope
                      className="size-3.5 shrink-0 text-hue-lavender"
                      aria-hidden
                    />
                    {t("engage.jtStartedBy", { doctor: diary.startedBy })}
                  </span>
                ) : null}
              </p>
            ) : null}
          </div>
        </header>

        <section
          className="grid grid-cols-2 gap-2 lg:grid-cols-3"
          data-testid="jt-summary"
        >
          <Stat
            icon={CalendarDays}
            tone="bg-hue-teal-soft text-hue-teal"
            label={t("engage.jtDiaryDays")}
            value={`${s.daysNoted}/30`}
          />
          <Stat
            icon={Gauge}
            tone={
              s.avgBand ? BAND_TONE[s.avgBand] : "bg-hue-sky-soft text-hue-sky"
            }
            label={t("engage.jtAvgPain")}
            value={
              s.avgPain == null ? "–" : t("engage.jtOf10", { n: s.avgPain })
            }
            hint={
              s.avgBand
                ? t(`engage.jtBand${s.avgBand}` as MessageKey)
                : undefined
            }
          />
          <Stat
            icon={Smile}
            tone="bg-hue-mint-soft text-hue-mint"
            label={t("engage.jtDiaryMix")}
            value={`${s.easyDays} · ${s.someDays} · ${s.hardDays}`}
          />
          <Stat
            icon={Dumbbell}
            tone="bg-hue-sky-soft text-hue-sky"
            label={t("engage.jtExDays")}
            value={`${s.exerciseDays}/30`}
          />
          <Stat
            icon={Flame}
            tone="bg-hue-peach-soft text-hue-peach"
            label={t("engage.jtFlareDays")}
            value={String(s.flareDays)}
          />
          <Stat
            icon={AlertTriangle}
            tone="bg-hue-rose-soft text-hue-rose"
            label={t("engage.jtDiaryWarnDays")}
            value={String(s.warningDays)}
          />
        </section>

        <section className="flex flex-col gap-1.5 text-sm">
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="inline-flex items-center gap-1.5 font-semibold">
              <Bone className="size-4 text-hue-teal" aria-hidden />
              {t("engage.jtDiaryAreas")}
            </span>
            {diary.areas.map((a) => (
              <span
                key={a.key}
                className="rounded-full bg-hue-teal-soft px-2 py-0.5 text-xs font-medium text-hue-teal"
              >
                {hi ? a.labelHi : a.label}
              </span>
            ))}
          </p>
          {diary.worse.length ? (
            <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="inline-flex items-center gap-1.5 font-semibold">
                <TrendingUp className="size-4 text-hue-amber" aria-hidden />
                {t("engage.jtDiaryWorse")}
              </span>
              {diary.worse.map((w) => (
                <span
                  key={w.key}
                  className="rounded-full bg-hue-amber-soft px-2 py-0.5 text-xs font-medium text-hue-amber"
                >
                  {hi ? w.textHi : w.text}
                </span>
              ))}
            </p>
          ) : null}
        </section>

        {diary.days.length ? (
          <>
          <DataList
            listId="patient-joint-diary"
            label={t("engage.jtDiaryTitle")}
            className="print:hidden"
            columns={[
              { id: "date", header: t("engage.hDate") },
              { id: "pain", header: t("engage.jtDiaryPain") },
              { id: "stiffness", header: t("engage.jtDiaryStiff") },
              { id: "walk", header: t("engage.jtDiaryWalk") },
              { id: "exercises", header: t("engage.jtDiaryEx") },
              { id: "notes", header: t("engage.jtDiaryNotes") },
            ]}
            rows={diary.days.map((d) => {
              const n = notes(d);
              const band = d.band ? t(`engage.jtBand${d.band}` as MessageKey) : null;
              return {
                id: d.day,
                cells: {
                  date: { v: d.label, sort: d.day },
                  pain: {
                    v: d.pain == null ? null : [d.pain, band].filter((x) => x != null).join(" · "),
                    sort: d.pain,
                    node:
                      d.pain == null ? undefined : (
                        <span className="inline-flex flex-wrap items-center gap-1.5">
                          <span className="font-semibold tabular-nums">{d.pain}</span>
                          {d.band ? (
                            <span className={cn("rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap", BAND_TONE[d.band])}>{band}</span>
                          ) : null}
                        </span>
                      ),
                  },
                  stiffness: { v: d.stiffness ? t(`engage.jtStiff${d.stiffness}` as MessageKey) : null },
                  walk: { v: d.walk ? t(`engage.jtWalk${d.walk}` as MessageKey) : null },
                  exercises: {
                    v: t(d.exercised ? "engage.jtDiaryExYes" : "engage.jtDiaryExNo"),
                    node: d.exercised ? (
                      <span className="inline-flex items-center gap-1 text-hue-mint">
                        <CheckCircle2 className="size-3.5 shrink-0" aria-hidden />
                        {t("engage.jtDiaryExYes")}
                      </span>
                    ) : undefined,
                  },
                  notes: {
                    v: n.map((x) => x.text).join("; ") || null,
                    node: n.length ? (
                      <span className="flex flex-wrap gap-1">
                        {n.map((x) => (
                          <span key={x.key} className={cn("rounded-full px-2 py-0.5 text-xs font-medium", x.tone)}>
                            {x.text}
                          </span>
                        ))}
                      </span>
                    ) : undefined,
                  },
                },
              };
            })}
          />
          {/* On paper: every day at once. */}
          <div className="hidden print:block">
            <table className="w-full table-fixed border-collapse text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs text-muted-foreground">
                  <th className="w-24 py-2 pr-2 font-medium sm:w-28" />
                  <th className="py-2 pr-2 font-medium sm:w-36">
                    {t("engage.jtDiaryPain")}
                  </th>
                  <th className="hidden py-2 pr-2 font-medium md:table-cell">
                    {t("engage.jtDiaryStiff")}
                  </th>
                  <th className="hidden py-2 pr-2 font-medium md:table-cell">
                    {t("engage.jtDiaryWalk")}
                  </th>
                  <th className="w-20 py-2 pr-2 font-medium sm:w-28">
                    {t("engage.jtDiaryEx")}
                  </th>
                  <th className="hidden py-2 font-medium sm:table-cell sm:w-1/4">
                    {t("engage.jtDiaryNotes")}
                  </th>
                </tr>
              </thead>
              <tbody data-testid="jt-rows">
                {diary.days.map((d) => {
                  const n = notes(d);
                  return (
                    <tr
                      key={d.day}
                      className="border-t border-border align-top"
                    >
                      <td className="py-1.5 pr-2 font-medium tabular-nums">
                        {d.label}
                      </td>
                      <td className="py-1.5 pr-2">
                        {d.pain == null ? (
                          <span className="text-muted-foreground">–</span>
                        ) : (
                          <span className="inline-flex flex-wrap items-center gap-1.5">
                            <span className="font-semibold tabular-nums">
                              {d.pain}
                            </span>
                            {d.band ? (
                              <span
                                className={cn(
                                  "rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap",
                                  BAND_TONE[d.band],
                                )}
                              >
                                {t(`engage.jtBand${d.band}` as MessageKey)}
                              </span>
                            ) : null}
                          </span>
                        )}
                        {n.length ? (
                          <span className="mt-1 flex flex-col gap-1 sm:hidden">
                            {n.map((x) => (
                              <span
                                key={x.key}
                                className={cn(
                                  "w-fit rounded-full px-2 py-0.5 text-xs font-medium",
                                  x.tone,
                                )}
                              >
                                {x.text}
                              </span>
                            ))}
                          </span>
                        ) : null}
                      </td>
                      <td className="hidden py-1.5 pr-2 md:table-cell">
                        {d.stiffness
                          ? t(`engage.jtStiff${d.stiffness}` as MessageKey)
                          : "–"}
                      </td>
                      <td className="hidden py-1.5 pr-2 md:table-cell">
                        {d.walk
                          ? t(`engage.jtWalk${d.walk}` as MessageKey)
                          : "–"}
                      </td>
                      <td className="py-1.5 pr-2">
                        {d.exercised ? (
                          <span className="inline-flex items-center gap-1 text-hue-mint">
                            <CheckCircle2
                              className="size-3.5 shrink-0"
                              aria-hidden
                            />
                            {t("engage.jtDiaryExYes")}
                          </span>
                        ) : (
                          <span className="text-muted-foreground">
                            {t("engage.jtDiaryExNo")}
                          </span>
                        )}
                      </td>
                      <td className="hidden py-1.5 sm:table-cell">
                        {n.length ? (
                          <span className="flex flex-wrap gap-1">
                            {n.map((x) => (
                              <span
                                key={x.key}
                                className={cn(
                                  "rounded-full px-2 py-0.5 text-xs font-medium",
                                  x.tone,
                                )}
                              >
                                {x.text}
                              </span>
                            ))}
                          </span>
                        ) : (
                          <span className="text-muted-foreground">–</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          </>
        ) : (
          <p className="text-sm text-muted-foreground">
            {t("engage.jtDiaryEmpty")}
          </p>
        )}
        <p className="flex items-start gap-2 text-xs text-muted-foreground">
          <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          {t("engage.jtNotAdvice")}
        </p>
      </article>
    </div>
  );
}

/** Plan R3: a printable 30-day joint pain diary for the doctor. */
export default function JointDiaryPage() {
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
