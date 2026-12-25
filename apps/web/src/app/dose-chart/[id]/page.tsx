import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import {
  ArrowLeft,
  Moon,
  Sun,
  Sunrise,
  Sunset,
  type LucideIcon,
} from "lucide-react";
import { prisma } from "@docbook/database";
import {
  DOSE_SLOTS,
  doseChartFrom,
  loadPrescriptionForViewer,
  type DoseChartRow,
  type DoseSlotKey,
} from "@docbook/business-logic";
import { rxTimingText } from "@docbook/validation";
import { getCurrentUserContext } from "@/lib/session";
import { getTranslator } from "@/lib/i18n/server-t";
import { formatDate } from "@/lib/format-ist";
import { cn } from "@/lib/utils";
import { HUE_TILE, type Hue } from "@/lib/hues";
import { DoseFormArt } from "@/components/prescriptions/dose-form-art";
import { ReadAloud } from "@/components/accessibility/read-aloud";
import { PrintButton } from "./print-button";

export const metadata: Metadata = {
  title: "Dose chart",
  robots: { index: false, follow: false },
};

const SLOT_META: Record<
  DoseSlotKey,
  {
    icon: LucideIcon;
    hue: Hue;
    key:
      | "engage.dcMorning"
      | "engage.dcAfternoon"
      | "engage.dcEvening"
      | "engage.dcNight";
  }
> = {
  morning: { icon: Sunrise, hue: "amber", key: "engage.dcMorning" },
  afternoon: { icon: Sun, hue: "peach", key: "engage.dcAfternoon" },
  evening: { icon: Sunset, hue: "lavender", key: "engage.dcEvening" },
  night: { icon: Moon, hue: "sky", key: "engage.dcNight" },
};

type Props = { params: Promise<{ id: string }> };

/** Plan H2: a picture dose chart to print or read aloud, for the patient, their doctor and the clinic. */
export default function DoseChartPage(props: Props) {
  return (
    <Suspense fallback={null}>
      <Content {...props} />
    </Suspense>
  );
}

async function Content({ params }: Props) {
  const { id } = await params;
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect(`/login?next=/dose-chart/${id}`);
  const { t, locale } = await getTranslator();
  const viewer = {
    userId: ctx.me.user.id,
    isAdmin: ctx.roles.includes("SUPER_ADMIN"),
  };
  const loaded = await loadPrescriptionForViewer(prisma, viewer, id).catch(
    () => null,
  );
  if (!loaded) notFound();
  const chart = doseChartFrom(loaded.snapshot);
  const meta = await prisma.prescription.findUnique({
    where: { id },
    select: {
      appointmentId: true,
      patientUserId: true,
      doctor: { select: { userId: true } },
    },
  });
  const backHref =
    meta?.patientUserId === ctx.me.user.id
      ? `/patient/visit/${meta.appointmentId}`
      : meta?.doctor.userId === ctx.me.user.id
        ? "/doctor/prescriptions"
        : ctx.roles.some((r) => r === "CLINIC_OWNER" || r === "CLINIC_STAFF")
          ? "/clinic/appointments"
          : "/";

  const daysText = (r: DoseChartRow) =>
    r.days
      ? t("engage.dcDays", { count: r.days })
      : r.whenNeeded
        ? null
        : t("engage.dcOngoing");
  const spoken = [
    t("engage.dcTitle"),
    ...chart.rows.map((r) => {
      const when = r.whenNeeded
        ? t("engage.dcWhenNeeded")
        : r.weekly
          ? t("engage.dcWeekly")
          : (r.unread ??
            DOSE_SLOTS.filter((s) => r.amounts[s])
              .map((s) => `${t(SLOT_META[s].key)} ${r.amounts[s]}`)
              .join(", "));
      return (
        [
          r.name,
          when,
          rxTimingText(r.timing, locale),
          daysText(r),
          r.instructions,
        ]
          .filter(Boolean)
          .join(". ") + "."
      );
    }),
  ];
  const tickRows = chart.rows.flatMap((r) =>
    r.whenNeeded || r.weekly || r.unread
      ? []
      : DOSE_SLOTS.filter((s) => r.amounts[s]).map((s) => ({
          row: r,
          slot: s,
        })),
  );

  return (
    <main className="mx-auto flex w-full max-w-4xl flex-col gap-5 px-4 py-6 sm:px-6 print:max-w-none print:gap-3 print:p-0">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link
          href={backHref}
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" aria-hidden /> {t("engage.dcBack")}
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <ReadAloud text={spoken} lang={locale} label={t("engage.raMeds")} />
          <PrintButton label={t("engage.dcPrint")} />
        </div>
      </div>

      <header className="flex flex-col gap-1 border-b border-border pb-3">
        <h1 className="font-heading text-3xl font-semibold tracking-tight print:text-2xl">
          {t("engage.dcTitle")}
        </h1>
        <p className="text-lg font-medium">{chart.patientName}</p>
        <p className="text-sm text-muted-foreground">
          {t("engage.dcFrom", {
            doctor: chart.doctorName,
            date: formatDate(chart.visitDate),
          })}
          {chart.rxNumber ? ` · ${chart.rxNumber}` : ""}
        </p>
      </header>

      <ul className="flex flex-col gap-3">
        {chart.rows.map((r, i) => (
          <li
            key={`${r.name}-${i}`}
            className="break-inside-avoid rounded-2xl border-2 border-border p-3 sm:p-4"
          >
            <div className="flex items-start gap-3">
              <DoseFormArt
                form={r.form}
                className="size-12 shrink-0 sm:size-14"
              />
              <div className="min-w-0 flex-1">
                <p className="text-lg font-semibold leading-tight">{r.name}</p>
                <p className="text-sm text-muted-foreground">
                  {[
                    r.strength,
                    r.generic && r.generic !== r.name ? r.generic : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
                <p className="mt-1 flex flex-wrap gap-1.5 text-sm">
                  {rxTimingText(r.timing, locale) ? (
                    <span
                      lang={locale}
                      className={cn(
                        "rounded-full px-2.5 py-0.5 font-medium",
                        HUE_TILE.teal,
                      )}
                    >
                      {rxTimingText(r.timing, locale)}
                    </span>
                  ) : null}
                  {daysText(r) ? (
                    <span
                      className={cn(
                        "rounded-full px-2.5 py-0.5 font-medium",
                        HUE_TILE.lavender,
                      )}
                    >
                      {daysText(r)}
                    </span>
                  ) : null}
                </p>
              </div>
            </div>
            {r.whenNeeded || r.weekly || r.unread ? (
              <p
                className={cn(
                  "mt-3 rounded-xl px-3 py-2 text-base font-medium",
                  HUE_TILE.amber,
                )}
              >
                {r.whenNeeded
                  ? t("engage.dcWhenNeeded")
                  : r.weekly
                    ? t("engage.dcWeekly")
                    : r.unread}
              </p>
            ) : (
              <ul className="mt-3 grid grid-cols-4 gap-2">
                {DOSE_SLOTS.map((s) => {
                  const m = SLOT_META[s];
                  const amt = r.amounts[s];
                  return (
                    <li
                      key={s}
                      className={cn(
                        "flex flex-col items-center gap-1 rounded-xl border px-1 py-2 text-center",
                        amt
                          ? "border-transparent " + HUE_TILE[m.hue]
                          : "border-dashed border-border text-muted-foreground/60",
                      )}
                    >
                      <m.icon className="size-5" aria-hidden />
                      <span className="text-[11px] leading-none sm:text-xs">
                        {t(m.key)}
                      </span>
                      <span
                        className={cn(
                          "text-lg font-semibold leading-none tabular-nums",
                          amt ? "" : "opacity-60",
                        )}
                      >
                        {amt ?? "–"}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
            {r.instructions ? (
              <p className="mt-2 text-sm text-foreground/80">
                {r.instructions}
              </p>
            ) : null}
          </li>
        ))}
      </ul>

      {tickRows.length ? (
        <section className="flex flex-col gap-2 break-inside-avoid">
          <p className="text-sm font-medium">{t("engage.dcTick")}</p>
          <div className="overflow-x-auto rounded-xl border border-border">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="bg-muted/50">
                  <th
                    scope="col"
                    className="sticky left-0 bg-muted/50 px-2 py-1.5 text-left font-medium"
                  />
                  {Array.from({ length: chart.gridDays }, (_, d) => (
                    <th
                      key={d}
                      scope="col"
                      className="min-w-8 px-1 py-1.5 text-center font-medium tabular-nums"
                    >
                      {d + 1}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {tickRows.map(({ row, slot }, i) => {
                  const m = SLOT_META[slot];
                  return (
                    <tr
                      key={`${row.name}-${slot}-${i}`}
                      className="border-t border-border"
                    >
                      <th
                        scope="row"
                        className="sticky left-0 bg-background px-2 py-1.5 text-left font-normal"
                      >
                        <span className="flex items-center gap-2 whitespace-nowrap">
                          <span
                            className={cn(
                              "grid size-6 shrink-0 place-items-center rounded-md",
                              HUE_TILE[m.hue],
                            )}
                          >
                            <m.icon className="size-3.5" aria-hidden />
                          </span>
                          <span className="max-w-40 truncate font-medium">
                            {row.name}
                          </span>
                          <span className="text-muted-foreground">
                            {row.amounts[slot]}
                          </span>
                        </span>
                      </th>
                      {Array.from({ length: chart.gridDays }, (_, d) => (
                        <td key={d} className="px-1 py-1.5 text-center">
                          {row.days == null || d < row.days ? (
                            <span
                              className="inline-block size-5 rounded border-2 border-border align-middle"
                              aria-hidden
                            />
                          ) : (
                            <span
                              className="text-muted-foreground/40"
                              aria-hidden
                            >
                              ·
                            </span>
                          )}
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}
    </main>
  );
}
