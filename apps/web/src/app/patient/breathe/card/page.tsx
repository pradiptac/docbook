import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Gauge,
  Info,
  Phone,
  PhoneCall,
  Pill,
  Stethoscope,
  Wind,
  type LucideIcon,
} from "lucide-react";
import { prisma } from "@docbook/database";
import { breatheCard, requireRoles } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { getTranslator } from "@/lib/i18n/server-t";
import { PatientPage as PageShell } from "@/components/layout/patient-page";
import { PrintButton } from "@/components/print/print-button";
import type { MessageKey } from "@docbook/i18n";

const ZONES: {
  key: "green" | "amber" | "red";
  label: "engage.breatheZgreen" | "engage.breatheZamber" | "engage.breatheZred";
  icon: LucideIcon;
  box: string;
  tile: string;
}[] = [
  {
    key: "green",
    label: "engage.breatheZgreen",
    icon: CheckCircle2,
    box: "border-hue-mint/50 bg-hue-mint-soft/40",
    tile: "bg-hue-mint text-white",
  },
  {
    key: "amber",
    label: "engage.breatheZamber",
    icon: AlertTriangle,
    box: "border-hue-amber/50 bg-hue-amber-soft/40",
    tile: "bg-hue-amber text-white",
  },
  {
    key: "red",
    label: "engage.breatheZred",
    icon: PhoneCall,
    box: "border-hue-rose/50 bg-hue-rose-soft/40",
    tile: "bg-hue-rose text-white",
  },
];

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/patient/breathe/card");
  try {
    requireRoles(ctx.roles, ["PATIENT"]);
  } catch {
    redirect("/forbidden");
  }
  const { t, locale } = await getTranslator();
  const card = await breatheCard(prisma, ctx.me.user.id, locale === "hi");
  const back = (
    <Link
      href="/patient/breathe"
      className="inline-flex w-fit items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground print:hidden"
    >
      <ArrowLeft className="size-4" aria-hidden />
      {t("engage.breatheCardBack")}
    </Link>
  );
  if (!card)
    return (
      <div className="flex flex-col gap-4">
        {back}
        <div className="flex items-start gap-3 rounded-3xl border border-border bg-card p-5">
          <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-hue-sky-soft text-hue-sky">
            <Info className="size-5" aria-hidden />
          </span>
          <p className="pt-2 text-sm text-muted-foreground">
            {t("engage.breatheCardNone")}
          </p>
        </div>
      </div>
    );
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
        {back}
        <PrintButton
          label={t("engage.breatheCardPrint")}
          className="uv-btn-primary h-10 gap-2 rounded-xl px-4 text-sm font-semibold"
        />
      </div>
      <article
        aria-label={t("engage.breatheCardTitle")}
        data-testid="breathe-card"
        className="flex flex-col gap-4 rounded-3xl border border-border bg-card p-5 sm:p-6 print:rounded-none print:border-0 print:p-0 print:shadow-none"
      >
        <header className="flex flex-wrap items-start gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-hue-sky-soft text-hue-sky">
            <Wind className="size-5" aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <h1 className="font-heading text-xl font-semibold sm:text-2xl">
              {t("engage.breatheCardTitle")}
            </h1>
            <p className="text-sm text-muted-foreground">
              {[
                card.name
                  ? t("engage.breatheCardFor", { name: card.name })
                  : null,
                t(`engage.breatheC${card.conditionKey}` as MessageKey),
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
          </div>
          <a
            href="tel:108"
            className="inline-flex items-center gap-2 rounded-xl bg-hue-rose px-3 py-2 text-sm font-semibold text-white"
          >
            <PhoneCall className="size-4" aria-hidden />
            108
          </a>
        </header>

        <section className="grid gap-3 sm:grid-cols-3">
          <div className="flex items-start gap-3 rounded-2xl bg-muted/50 p-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-hue-sky-soft text-hue-sky">
              <Wind className="size-4" aria-hidden />
            </span>
            <div className="min-w-0">
              <p className="text-xs text-muted-foreground">
                {t("engage.breatheCardReliever")}
              </p>
              <p className="font-medium">{card.reliever}</p>
              {card.inhalers.length ? (
                <p className="text-xs text-muted-foreground">
                  {card.inhalerKeys
                    .map((k) => t(`engage.breatheI${k}` as MessageKey))
                    .join(", ")}
                </p>
              ) : null}
            </div>
          </div>
          <div className="flex items-start gap-3 rounded-2xl bg-muted/50 p-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-hue-mint-soft text-hue-mint">
              <Pill className="size-4" aria-hidden />
            </span>
            <div className="min-w-0">
              <p className="text-xs text-muted-foreground">
                {t("engage.breatheCardPreventer")}
              </p>
              <p className="font-medium">{card.preventer ?? "–"}</p>
              {card.preventerDose ? (
                <p className="text-xs text-muted-foreground">
                  {card.preventerDose}
                </p>
              ) : null}
            </div>
          </div>
          <div className="flex items-start gap-3 rounded-2xl bg-muted/50 p-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-hue-lavender-soft text-hue-lavender">
              <Stethoscope className="size-4" aria-hidden />
            </span>
            <div className="min-w-0">
              <p className="text-xs text-muted-foreground">
                {t("engage.breatheCardDoctor")}
              </p>
              <p className="font-medium">{card.doctorName ?? "–"}</p>
              {card.doctorPhone ? (
                <a
                  href={`tel:${card.doctorPhone.replace(/[^\d+]/g, "")}`}
                  className="inline-flex items-center gap-1 text-xs text-hue-teal"
                >
                  <Phone className="size-3" aria-hidden />
                  {card.doctorPhone}
                </a>
              ) : null}
              {card.reviewedLabel ? (
                <p className="text-xs text-muted-foreground">
                  {t("engage.breatheCardReviewed", {
                    date: card.reviewedLabel,
                  })}
                </p>
              ) : null}
            </div>
          </div>
        </section>

        <div className="flex flex-col gap-3">
          {ZONES.map((z) => {
            const zone = card[z.key];
            const note = "note" in zone ? zone.note : null;
            return (
              <section
                key={z.key}
                className={`flex flex-col gap-2 rounded-2xl border-2 p-4 break-inside-avoid ${z.box}`}
              >
                <div className="flex flex-wrap items-center gap-3">
                  <span
                    className={`grid size-9 shrink-0 place-items-center rounded-xl ${z.tile}`}
                  >
                    <z.icon className="size-5" aria-hidden />
                  </span>
                  <h2 className="flex-1 text-base font-semibold">
                    {t(z.label)}
                  </h2>
                  {card.peak ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-background px-2.5 py-1 text-xs font-medium tabular-nums">
                      <Gauge className="size-3.5" aria-hidden />
                      {card.peak[z.key]} L/min
                    </span>
                  ) : null}
                </div>
                <p className="text-sm text-muted-foreground">{zone.means}</p>
                <ol className="flex list-decimal flex-col gap-1 pl-5 text-sm">
                  {zone.steps.map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ol>
                {note ? (
                  <p className="rounded-xl bg-background/80 p-2 text-sm">
                    <span className="font-medium">
                      {t("engage.breatheDoctorSays")}:
                    </span>{" "}
                    {note}
                  </p>
                ) : null}
              </section>
            );
          })}
        </div>
        <p className="flex items-start gap-2 text-xs text-muted-foreground">
          <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          {t("engage.breatheCardKeep")}. {t("engage.breatheNotAdvice")}.
        </p>
      </article>
    </div>
  );
}

/** Plan O3: the breathing action plan as a printable card. */
export default function BreatheCardPage() {
  return (
    <PageShell width="lg" chrome="app">
      <Suspense
        fallback={<div className="h-64 animate-pulse rounded-2xl bg-muted" />}
      >
        <Content />
      </Suspense>
    </PageShell>
  );
}
