import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { CreditCard, MessageCircle, RefreshCcw, Stethoscope } from "lucide-react";
import { prisma } from "@docbook/database";
import { getMyCarePlan, listFamilyMembers, listInstantConsultOptions, listPatientConsults } from "@docbook/business-logic";
import { Breadcrumbs } from "@/components/discovery/breadcrumbs";
import { DiscoveryHero } from "@/components/discovery/discovery-hero";
import { PublicPage } from "@/components/discovery/public-page";
import { getTranslator } from "@/lib/i18n/server-t";
import { loadPlatformBranding } from "@/lib/platform-branding";
import { getCurrentUserContext } from "@/lib/session";
import { ConsultStart } from "./consult-start";

export async function generateMetadata(): Promise<Metadata> {
  await connection();
  const branding = await loadPlatformBranding();
  const title = "Consult a doctor online now";
  const description = `Chat with a verified doctor in minutes on ${branding.platformName}. Pay once, share photos, get your prescription, with a full refund if no doctor joins in time.`;
  return {
    title,
    description,
    alternates: { canonical: "/consult" },
    openGraph: { title, description, type: "website", url: "/consult" },
  };
}

async function Content({ searchParams }: { searchParams: Promise<{ topic?: string }> }) {
  await connection();
  const sp = await searchParams;
  const [{ t, locale }, options, ctx] = await Promise.all([
    getTranslator(),
    listInstantConsultOptions(prisma),
    getCurrentUserContext().catch(() => null),
  ]);
  const userId = ctx?.me.user.id ?? null;
  const isPatient = Boolean(ctx?.roles.includes("PATIENT"));
  const [family, mine, myPlan] = userId && isPatient
    ? await Promise.all([
        listFamilyMembers(prisma, userId).catch(() => []),
        listPatientConsults(prisma, userId).catch(() => []),
        getMyCarePlan(prisma, userId).catch(() => null),
      ])
    : [[], [], null];
  const sub = myPlan?.subscription ?? null;
  const planSlugs = sub?.plan.specialityIds.length
    ? (await prisma.speciality.findMany({ where: { id: { in: sub.plan.specialityIds } }, select: { slug: true } })).map((x) => x.slug)
    : [];
  const carePlan = sub
    ? {
        name: sub.plan.name,
        monthLeft: sub.usage.monthLeft,
        dayLeft: sub.usage.dayLeft,
        specialitySlugs: planSlugs,
        coveredMemberIds: sub.coveredMemberIds,
      }
    : null;
  const open = mine.find((c) => c.status === "PENDING_PAYMENT" || c.status === "QUEUED" || c.status === "ACTIVE");

  const steps = [
    { icon: CreditCard, text: t("consult.step1") },
    { icon: Stethoscope, text: t("consult.step2", { min: options.acceptTimeoutMin }) },
    { icon: MessageCircle, text: t("consult.step3") },
    { icon: RefreshCcw, text: t("consult.step4") },
  ];

  return (
    <>
      <Breadcrumbs
        items={[
          { name: "Home", path: "/" },
          { name: t("consult.eyebrow"), path: "/consult" },
        ]}
      />
      <DiscoveryHero motion="videoCall" eyebrow={t("consult.eyebrow")} title={t("consult.landingTitle")} subtitle={t("consult.landingSubtitle")}>
        <p className="inline-flex items-center gap-2 text-sm font-medium text-foreground">
          <span className={`size-2 rounded-full ${options.doctorsOnline ? "bg-emerald-500" : "bg-muted-foreground/50"}`} aria-hidden />
          {options.doctorsOnline ? t("consult.doctorsOnline", { n: options.doctorsOnline }) : t("consult.noneOnline")}
        </p>
      </DiscoveryHero>

      <ol className="db-stagger grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
        {steps.map((s, i) => (
          <li key={i} style={{ ["--i" as string]: i }} className="flex items-start gap-3 rounded-2xl border border-border bg-card p-3.5">
            <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand-ink">
              <s.icon className="size-4" aria-hidden />
            </span>
            <span className="text-sm leading-snug">
              <span className="mr-1 font-semibold text-brand">{i + 1}.</span>
              {s.text}
            </span>
          </li>
        ))}
      </ol>

      <ConsultStart
        enabled={options.enabled}
        options={options.options}
        hindi={locale === "hi"}
        signedIn={Boolean(userId)}
        isPatient={isPatient}
        family={family.map((f) => ({ id: f.id, name: f.fullName, relationship: f.relationship }))}
        openConsultId={open?.id ?? null}
        initialTopic={sp.topic ?? null}
        timeoutMin={options.acceptTimeoutMin}
        carePlan={carePlan}
      />

      <p className="rounded-2xl bg-muted px-4 py-3 text-[13px] text-muted-foreground">{t("consult.emergency")}</p>
    </>
  );
}

export default function ConsultLandingPage({ searchParams }: { searchParams: Promise<{ topic?: string }> }) {
  return (
    <PublicPage>
      <Suspense fallback={<div className="db-shimmer min-h-[60vh] rounded-3xl" aria-hidden />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </PublicPage>
  );
}
