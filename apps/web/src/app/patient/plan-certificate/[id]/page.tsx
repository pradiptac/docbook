import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowLeft,
  Award,
  Dumbbell,
  Info,
  Salad,
  Sparkles,
} from "lucide-react";
import { prisma } from "@docbook/database";
import { planCertificate, requireRoles } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { PatientPage as PageShell } from "@/components/layout/patient-page";
import { PrintButton } from "@/components/print/print-button";

async function Content({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await getCurrentUserContext();
  if (!ctx)
    redirect(`/login?next=/patient/plan-certificate/${encodeURIComponent(id)}`);
  try {
    requireRoles(ctx.roles, ["PATIENT"]);
  } catch {
    redirect("/forbidden");
  }
  let cert: Awaited<ReturnType<typeof planCertificate>> | null = null;
  let problem = "This certificate isn't ready yet.";
  try {
    cert = await planCertificate(prisma, ctx.me.user.id, id);
  } catch (e) {
    problem = (e as Error).message || problem;
  }
  const backHref =
    cert?.kind === "diet" ? "/patient/diet" : "/patient/exercises";
  const back = (
    <Link
      href={backHref}
      className="inline-flex w-fit items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground print:hidden"
    >
      <ArrowLeft className="size-4" aria-hidden />
      {cert?.kind === "diet" ? "My diet plan" : "My exercises"}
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
            {problem} A certificate is ready once a plan is finished and at
            least half of its days were logged.
          </p>
        </div>
      </div>
    );
  const KindIcon = cert.kind === "diet" ? Salad : Dumbbell;
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
        {back}
        <PrintButton
          label="Print or save as PDF"
          className="uv-btn-primary h-10 gap-2 rounded-xl px-4 text-sm font-semibold"
        />
      </div>
      <article
        aria-label={`Certificate for ${cert.patientName}`}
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
          <p className="inline-flex items-center gap-1.5 text-sm font-medium tracking-wide text-hue-mint">
            <KindIcon className="size-4" aria-hidden />
            Certificate of keeping it up
          </p>
          <p className="text-sm text-muted-foreground">This is to say that</p>
          <h1 className="font-heading text-3xl font-semibold tracking-tight sm:text-4xl">
            {cert.patientName}
          </h1>
          <p className="max-w-lg text-base text-foreground/85">
            kept up the {cert.kindLabel.toLowerCase()}{" "}
            <span className="font-semibold text-foreground">{cert.title}</span>,
            logging {cert.logged} of {cert.days} days between {cert.startsLabel}{" "}
            and {cert.endsLabel}.
          </p>
          {cert.highlights.length ? (
            <ul className="flex flex-wrap justify-center gap-2">
              {cert.highlights.map((h) => (
                <li
                  key={h}
                  className="inline-flex items-center gap-1.5 rounded-full bg-hue-mint-soft px-3 py-1 text-xs font-medium text-hue-mint"
                >
                  <Sparkles className="size-3.5" aria-hidden />
                  {h}
                </li>
              ))}
            </ul>
          ) : null}
          <div className="mt-4 flex flex-col items-center gap-1">
            <span className="font-heading text-lg font-semibold">
              {cert.doctorName}
            </span>
            <span className="text-xs text-muted-foreground">
              Plan set by your doctor
            </span>
          </div>
          <p className="mt-2 font-mono text-xs text-muted-foreground">
            Issued {cert.issuedLabel} · Docbook
          </p>
        </div>
      </article>
    </div>
  );
}

export default function PlanCertificatePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <PageShell width="lg" chrome="app">
      <Suspense
        fallback={<div className="h-64 animate-pulse rounded-2xl bg-muted" />}
      >
        <Content params={params} />
      </Suspense>
    </PageShell>
  );
}
