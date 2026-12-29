import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowLeft,
  CalendarDays,
  ClipboardList,
  Droplet,
  HeartPulse,
  Info,
  Target,
  TestTube,
  TrendingDown,
} from "lucide-react";
import { prisma } from "@docbook/database";
import { requireRoles, sugarLog } from "@docbook/business-logic";
import type { MessageKey } from "@docbook/i18n";
import { getCurrentUserContext } from "@/lib/session";
import { getTranslator } from "@/lib/i18n/server-t";
import { PatientPage as PageShell } from "@/components/layout/patient-page";
import { PrintButton } from "@/components/print/print-button";
import { SG_LEVEL_TONE } from "@/components/sugar/sugar-styles";
import { DataList } from "@/components/ui/data-list/data-list";
import { cn } from "@/lib/utils";

function Stat({
  icon: Icon,
  tone,
  label,
  value,
  hint,
}: {
  icon: typeof Droplet;
  tone: string;
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-muted/40 p-3 print:bg-transparent print:p-1">
      <span
        className={cn(
          "grid size-9 shrink-0 place-items-center rounded-xl print:hidden",
          tone,
        )}
      >
        <Icon className="size-4" aria-hidden />
      </span>
      <div className="min-w-0">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="font-semibold tabular-nums">{value}</p>
        {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
      </div>
    </div>
  );
}

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/patient/sugar/log");
  try {
    requireRoles(ctx.roles, ["PATIENT"]);
  } catch {
    redirect("/forbidden");
  }
  const { t } = await getTranslator();
  const log = await sugarLog(prisma, ctx.me.user.id);
  const back = (
    <Link
      href="/patient/sugar"
      className="inline-flex w-fit items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground print:hidden"
    >
      <ArrowLeft className="size-4" aria-hidden />
      {t("engage.sgLogBack")}
    </Link>
  );
  if (!log)
    return (
      <div className="flex flex-col gap-4">
        {back}
        <div className="flex items-start gap-3 rounded-3xl border border-border bg-card p-5">
          <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-hue-rose-soft text-hue-rose">
            <Info className="size-5" aria-hidden />
          </span>
          <p className="pt-2 text-sm text-muted-foreground">
            {t("engage.sgLogNone")}
          </p>
        </div>
      </div>
    );
  const s = log.summary;
  const hasSugar = log.conditions.includes("diabetes");
  const hasBp = log.conditions.includes("bp");
  const ctxLabel = (c: string | null) =>
    c ? t(`engage.sgX${c}` as MessageKey) : "";
  const pct = (p: number | null, n: number) =>
    p == null
      ? "–"
      : `${p}% · ${t("engage.sgOfReadings", { n: Math.round((p * n) / 100), total: n })}`;
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
        {back}
        <PrintButton
          label={t("engage.sgLogPrint")}
          className="uv-btn-primary h-10 gap-2 rounded-xl px-4 text-sm font-semibold"
        />
      </div>
      <article
        aria-label={t("engage.sgLogTitle")}
        data-testid="sg-log"
        className="flex flex-col gap-5 rounded-3xl border border-border bg-card p-5 sm:p-6 print:rounded-none print:border-0 print:p-0 print:shadow-none"
      >
        <header className="flex items-start gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-hue-rose-soft text-hue-rose">
            <ClipboardList className="size-5" aria-hidden />
          </span>
          <div className="min-w-0">
            <h1 className="text-xl font-semibold">{t("engage.sgLogTitle")}</h1>
            <p className="text-sm text-muted-foreground">
              {t("engage.sgLogFor", {
                name: log.name ?? "",
                from: log.fromLabel,
                to: log.toLabel,
              })}
            </p>
            <p className="mt-1 flex flex-wrap gap-1.5 text-xs">
              {log.conditions.map((c) => (
                <span
                  key={c}
                  className={cn(
                    "rounded-full px-2 py-0.5 font-medium",
                    c === "bp"
                      ? "bg-hue-sky-soft text-hue-sky"
                      : "bg-hue-rose-soft text-hue-rose",
                  )}
                >
                  {t(`engage.sgC${c}` as MessageKey)}
                </span>
              ))}
              {log.lowRisk ? (
                <span className="rounded-full bg-hue-amber-soft px-2 py-0.5 font-medium text-hue-amber">
                  {t("engage.sgLogLowRisk")}
                </span>
              ) : null}
            </p>
          </div>
        </header>

        <section className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          <Stat
            icon={CalendarDays}
            tone="bg-hue-teal-soft text-hue-teal"
            label={t("engage.sgWeekDays")}
            value={`${s.daysLogged}/30`}
            hint={t("engage.sgLogReadings", {
              n: s.readings,
              days: s.daysLogged,
            })}
          />
          {hasSugar ? (
            <>
              <Stat
                icon={Droplet}
                tone="bg-hue-mint-soft text-hue-mint"
                label={t("engage.sgWeekSugarIn")}
                value={pct(s.sugarInPct, s.sugar)}
              />
              <Stat
                icon={Droplet}
                tone="bg-hue-rose-soft text-hue-rose"
                label={t("engage.sgWeekFasting")}
                value={s.fastingAvg == null ? "–" : `${s.fastingAvg} mg/dL`}
              />
              <Stat
                icon={Droplet}
                tone="bg-hue-peach-soft text-hue-peach"
                label={t("engage.sgWeekAfter")}
                value={s.afterMealAvg == null ? "–" : `${s.afterMealAvg} mg/dL`}
              />
              <Stat
                icon={TrendingDown}
                tone="bg-hue-sky-soft text-hue-sky"
                label={t("engage.sgWeekLows")}
                value={String(s.lows)}
              />
            </>
          ) : null}
          {hasBp ? (
            <>
              <Stat
                icon={HeartPulse}
                tone="bg-hue-mint-soft text-hue-mint"
                label={t("engage.sgWeekBpIn")}
                value={pct(s.bpInPct, s.bp)}
              />
              <Stat
                icon={HeartPulse}
                tone="bg-hue-sky-soft text-hue-sky"
                label={t("engage.sgWeekBp")}
                value={s.bpAvg ?? "–"}
              />
            </>
          ) : null}
        </section>

        <section className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
          <span className="inline-flex items-center gap-1.5 font-semibold">
            <Target className="size-4 text-hue-lavender" aria-hidden />
            {t("engage.sgTargets")}
          </span>
          {hasSugar ? (
            <>
              <span>
                {t("engage.sgTargetFasting")} {log.targets.fastingLow}–
                {log.targets.fastingHigh}
              </span>
              <span>
                {t("engage.sgTargetAfter")} {log.targets.afterMealHigh}
              </span>
            </>
          ) : null}
          {hasBp ? (
            <span>
              {t("engage.sgTargetBp")} {log.targets.sysHigh}/
              {log.targets.diaHigh}
            </span>
          ) : null}
          <span className="text-xs text-muted-foreground">
            {log.targetsBy
              ? t("engage.sgTargetsBy", { name: log.targetsBy })
              : t("engage.sgTargetsDefault")}
          </span>
        </section>

        {hasSugar ? (
          <section className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
            <span className="inline-flex items-center gap-1.5 font-semibold">
              <TestTube className="size-4 text-hue-amber" aria-hidden />
              {t("engage.sgLogA1c")}
            </span>
            {log.a1c.length ? (
              log.a1c.map((a) => (
                <span key={a.label} className="tabular-nums">
                  {a.value}% · {a.label}
                </span>
              ))
            ) : (
              <span className="text-muted-foreground">
                {t("engage.sgA1cNone")}
              </span>
            )}
          </section>
        ) : null}

        {log.days.length ? (
          <>
          <DataList
            listId="patient-sugar-log"
            label={t("engage.sgLogTitle")}
            className="print:hidden"
            columns={[
              { id: "date", header: t("engage.hDate") },
              { id: "time", header: t("engage.sgLogTime") },
              { id: "type", header: t("engage.hKind") },
              { id: "reading", header: t("engage.sgLogReading") },
              { id: "context", header: t("engage.vWhen") },
              { id: "level", header: t("table.colResult") },
            ]}
            rows={log.days.flatMap((d) =>
              d.readings.map((r) => ({
                id: r.id,
                cells: {
                  date: { v: d.label, sort: d.day },
                  time: { v: r.time },
                  type: { v: t(r.type === "bp" ? "engage.v_bp" : "engage.v_sugar") },
                  reading: {
                    v: r.type === "bp" ? `${r.value}/${r.value2} mmHg` : `${r.value} mg/dL`,
                    sort: r.value,
                    node: (
                      <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                        {r.type === "bp" ? (
                          <HeartPulse className="size-3.5 shrink-0 text-hue-sky" aria-hidden />
                        ) : (
                          <Droplet className="size-3.5 shrink-0 text-hue-rose" aria-hidden />
                        )}
                        <span className="font-semibold tabular-nums">{r.type === "bp" ? `${r.value}/${r.value2}` : r.value}</span>
                        <span className="text-xs text-muted-foreground">{r.type === "bp" ? "mmHg" : "mg/dL"}</span>
                      </span>
                    ),
                  },
                  context: { v: r.type === "bp" ? null : ctxLabel(r.context) || null },
                  level: {
                    v: t(`engage.sgL${r.level}` as MessageKey),
                    node: (
                      <span className={cn("rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap", SG_LEVEL_TONE[r.level])}>
                        {t(`engage.sgL${r.level}` as MessageKey)}
                      </span>
                    ),
                  },
                },
              })),
            )}
          />
          {/* On paper: every reading, grouped by day. */}
          <div className="hidden print:block">
            <table className="w-full table-fixed border-collapse text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs text-muted-foreground">
                  <th className="w-24 py-2 pr-2 font-medium sm:w-28" />
                  <th className="w-14 py-2 pr-2 font-medium sm:w-16">
                    {t("engage.sgLogTime")}
                  </th>
                  <th className="py-2 pr-2 font-medium">
                    {t("engage.sgLogReading")}
                  </th>
                  <th className="hidden w-32 py-2 font-medium sm:table-cell" />
                </tr>
              </thead>
              <tbody>
                {log.days.map((d) =>
                  d.readings.map((r, i) => (
                    <tr
                      key={r.id}
                      className={cn(
                        "align-top",
                        i === 0 ? "border-t border-border" : "",
                      )}
                    >
                      <td className="py-1.5 pr-2 font-medium tabular-nums">
                        {i === 0 ? d.label : ""}
                      </td>
                      <td className="py-1.5 pr-2 tabular-nums text-muted-foreground">
                        {r.time}
                      </td>
                      <td className="py-1.5 pr-2">
                        <span className="inline-flex flex-wrap items-center gap-x-1.5">
                          {r.type === "bp" ? (
                            <HeartPulse
                              className="size-3.5 shrink-0 text-hue-sky print:hidden"
                              aria-hidden
                            />
                          ) : (
                            <Droplet
                              className="size-3.5 shrink-0 text-hue-rose print:hidden"
                              aria-hidden
                            />
                          )}
                          <span className="font-semibold tabular-nums">
                            {r.type === "bp"
                              ? `${r.value}/${r.value2}`
                              : r.value}
                          </span>
                          <span className="text-xs text-muted-foreground">
                            {r.type === "bp"
                              ? "mmHg"
                              : `mg/dL${r.context ? ` · ${ctxLabel(r.context)}` : ""}`}
                          </span>
                        </span>
                        <span
                          className={cn(
                            "mt-1 block w-fit rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap sm:hidden",
                            SG_LEVEL_TONE[r.level],
                          )}
                        >
                          {t(`engage.sgL${r.level}` as MessageKey)}
                        </span>
                      </td>
                      <td className="hidden py-1.5 sm:table-cell">
                        <span
                          className={cn(
                            "rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap",
                            SG_LEVEL_TONE[r.level],
                          )}
                        >
                          {t(`engage.sgL${r.level}` as MessageKey)}
                        </span>
                      </td>
                    </tr>
                  )),
                )}
              </tbody>
            </table>
          </div>
          </>
        ) : (
          <p className="text-sm text-muted-foreground">
            {t("engage.sgLogEmpty")}
          </p>
        )}
        <p className="flex items-start gap-2 text-xs text-muted-foreground">
          <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          {t("engage.sgNotAdvice")}
        </p>
      </article>
    </div>
  );
}

/** Plan Q3: a printable 30-day sugar and BP log for the doctor. */
export default function SugarLogPage() {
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
