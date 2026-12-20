import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { BadgeCheck, FileText, PenLine, Users } from "lucide-react";
import { prisma } from "@docbook/database";
import { listArticleFormOptions } from "@docbook/business-logic";
import { Breadcrumbs } from "@/components/discovery/breadcrumbs";
import { DiscoveryHero } from "@/components/discovery/discovery-hero";
import { PublicPage } from "@/components/discovery/public-page";
import { getTranslator } from "@/lib/i18n/server-t";
import { loadPlatformBranding } from "@/lib/platform-branding";
import { ProposalForm } from "./proposal-form";

export const metadata: Metadata = {
  title: "Write for our health library",
  description: "Doctors, dietitians and health writers can propose an article for our patient health library. Every article is medically reviewed.",
  alternates: { canonical: "/health/write-for-us" },
};

async function Content() {
  await connection();
  const [{ t }, options, branding] = await Promise.all([
    getTranslator(),
    listArticleFormOptions(prisma).catch(() => ({ specialities: [], concerns: [], doctors: [] })),
    loadPlatformBranding(),
  ]);
  const points = [
    { icon: Users, text: t("articles.pWhy1") },
    { icon: BadgeCheck, text: t("articles.pWhy2") },
    { icon: FileText, text: t("articles.pWhy3") },
  ];
  return (
    <>
      <Breadcrumbs
        items={[
          { name: "Home", path: "/" },
          { name: t("articles.crumb"), path: "/health" },
          { name: t("articles.writeForUs"), path: "/health/write-for-us" },
        ]}
      />
      <DiscoveryHero art="writing"
        eyebrow={
          <>
            <PenLine className="size-3.5" aria-hidden />
            {t("articles.writeForUs")}
          </>
        }
        title={t("articles.pTitle")}
        subtitle={t("articles.pSubtitle", { brand: branding.platformName })}
      />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <ProposalForm specialities={options.specialities} />
        <aside className="flex flex-col gap-3 lg:sticky lg:top-20 lg:self-start">
          {points.map((p, i) => (
            <div key={i} className="flex items-start gap-3 rounded-2xl border border-border bg-card p-4">
              <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand-ink">
                <p.icon className="size-4" aria-hidden />
              </span>
              <p className="text-sm leading-snug text-foreground">{p.text}</p>
            </div>
          ))}
          <p className="rounded-2xl bg-muted/70 p-4 text-[13px] leading-relaxed text-muted-foreground">{t("articles.pDoctors")}</p>
        </aside>
      </div>
    </>
  );
}

export default function WriteForUsPage() {
  return (
    <PublicPage>
      <Suspense fallback={<div className="db-shimmer min-h-[60vh] rounded-3xl" aria-hidden />}>
        <Content />
      </Suspense>
    </PublicPage>
  );
}
