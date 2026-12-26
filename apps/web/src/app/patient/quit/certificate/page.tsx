import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowLeft,
  Award,
  CigaretteOff,
  HeartPulse,
  Info,
  Wallet,
} from "lucide-react";
import { prisma } from "@docbook/database";
import { quitCertificate, requireRoles } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { getTranslator } from "@/lib/i18n/server-t";
import { PatientPage as PageShell } from "@/components/layout/patient-page";
import { PrintButton } from "@/components/print/print-button";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/patient/quit/certificate");
  try {
    requireRoles(ctx.roles, ["PATIENT"]);
  } catch {
    redirect("/forbidden");
  }
  const { t } = await getTranslator();
  const cert = await quitCertificate(prisma, ctx.me.user.id);
  const back = (
    <Link
      href="/patient/quit"
      className="inline-flex w-fit items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground print:hidden"
    >
      <ArrowLeft className="size-4" aria-hidden />
      {t("engage.quitCertBack")}
    </Link>
  );
  if (!cert)
    return (
      <div className="flex flex-col gap-4">
        {back}
        <div className="flex items-start gap-3 rounded-3xl border border-border bg-card p-5">
          <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-hue-sky-soft text-hue-sky">
            <Info className="size-5" aria-hidden />
          </span>
          <p className="pt-2 text-sm text-muted-foreground">
            Your certificate is ready once you reach 90 days tobacco-free.
          </p>
        </div>
      </div>
    );
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
        {back}
        <PrintButton
          label={t("engage.quitCertPrint")}
          className="uv-btn-primary h-10 gap-2 rounded-xl px-4 text-sm font-semibold"
        />
      </div>
      <article
        aria-label={t("engage.quitCertTitle")}
        data-testid="quit-certificate"
        className="relative overflow-hidden rounded-3xl border-2 border-hue-mint/30 bg-card p-8 text-center sm:p-12 print:border-hue-mint print:shadow-none"
      >
        <div
          className="pointer-events-none absolute inset-3 rounded-2xl border border-hue-mint/20"
          aria-hidden
        />
        <div className="relative flex flex-col items-center gap-4">
          <span className="grid size-16 place-items-center rounded-full bg-hue-amber-soft text-hue-amber">
            <Award className="size-8" aria-hidden />
          </span>
          <p className="inline-flex items-center gap-1.5 text-sm font-medium text-hue-mint">
            <CigaretteOff className="size-4" aria-hidden />
            {t("engage.quitCertTitle")}
          </p>
          <h1 className="font-heading text-3xl font-semibold tracking-tight sm:text-4xl">
            {t("engage.quitCertHeading")}
          </h1>
          <p className="max-w-lg text-base text-foreground/85">
            {t("engage.quitCertBody", {
              name: cert.name,
              from: cert.fromLabel,
              to: cert.reachedLabel,
            })}
          </p>
          <ul className="flex flex-wrap justify-center gap-2">
            {cert.productLabels.map((p) => (
              <li
                key={p}
                className="inline-flex items-center gap-1.5 rounded-full bg-hue-mint-soft px-3 py-1 text-xs font-medium text-hue-mint"
              >
                <CigaretteOff className="size-3.5" aria-hidden />
                {p}
              </li>
            ))}
            {cert.moneyLabel ? (
              <li className="inline-flex items-center gap-1.5 rounded-full bg-hue-amber-soft px-3 py-1 text-xs font-medium text-hue-amber">
                <Wallet className="size-3.5" aria-hidden />
                {t("engage.quitCertSaved", { money: cert.moneyLabel })}
              </li>
            ) : null}
          </ul>
          <p className="inline-flex max-w-md items-start gap-2 text-left text-sm text-muted-foreground">
            <HeartPulse
              className="mt-0.5 size-4 shrink-0 text-hue-rose"
              aria-hidden
            />
            {t("engage.quitCertNote")}
          </p>
          {cert.doctorName ? (
            <p className="mt-2 font-heading text-lg font-semibold">
              {t("engage.quitCertSupport", { doctor: cert.doctorName })}
            </p>
          ) : null}
          <p className="mt-2 font-mono text-xs text-muted-foreground">
            {t("engage.quitCertBy", { date: cert.issuedLabel })} · Docbook
          </p>
        </div>
      </article>
    </div>
  );
}

/** Plan N3: a printable certificate at 90 days tobacco-free. */
export default function QuitCertificatePage() {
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
