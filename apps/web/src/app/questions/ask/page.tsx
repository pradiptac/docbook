import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { ListChecks, Lock, MessageCircleQuestion } from "lucide-react";
import { prisma } from "@docbook/database";
import { getCommunityConfig, listMyQuestions, listQuestionFormOptions } from "@docbook/business-logic";
import { Breadcrumbs } from "@/components/discovery/breadcrumbs";
import { DiscoveryHero } from "@/components/discovery/discovery-hero";
import { PublicPage } from "@/components/discovery/public-page";
import { NotConsultationNotice } from "@/components/community/care-notices";
import { getTranslator } from "@/lib/i18n/server-t";
import { getCurrentUserContext } from "@/lib/session";
import { AskForm } from "./ask-form";

export const metadata: Metadata = {
  title: "Ask a doctor a health question",
  description: "Ask verified doctors a health question for free. Stay anonymous if you like; every question is reviewed first.",
  alternates: { canonical: "/questions/ask" },
};

async function Content({ searchParams }: { searchParams: Promise<{ speciality?: string }> }) {
  await connection();
  const sp = await searchParams;
  const [{ t, locale }, options, ctx, config] = await Promise.all([
    getTranslator(),
    listQuestionFormOptions(prisma),
    getCurrentUserContext().catch(() => null),
    getCommunityConfig(prisma),
  ]);
  const userId = ctx?.me.user.id ?? null;
  const mine = userId ? await listMyQuestions(prisma, userId).catch(() => []) : [];
  const initialSpeciality = options.specialities.find((s) => s.slug === sp.speciality)?.id ?? "";

  return (
    <>
      <Breadcrumbs
        items={[
          { name: "Home", path: "/" },
          { name: t("qa.crumb"), path: "/questions" },
          { name: t("qa.askCta"), path: "/questions/ask" },
        ]}
      />
      <DiscoveryHero art="chat"
        eyebrow={
          <>
            <MessageCircleQuestion className="size-3.5" aria-hidden />
            {t("qa.eyebrow")}
          </>
        }
        title={t("qa.askTitle")}
        subtitle={t("qa.askSubtitle")}
      />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <AskForm
          specialities={options.specialities}
          concerns={options.concerns}
          hindi={locale === "hi"}
          signedIn={Boolean(userId)}
          enabled={config.questionsEnabled}
          initialSpeciality={initialSpeciality}
        />
        <aside className="flex flex-col gap-4">
          <div className="rounded-3xl border border-border bg-card p-5">
            <p className="flex items-center gap-2 text-sm font-semibold">
              <ListChecks className="size-4 text-brand" aria-hidden />
              {t("qa.tipsTitle")}
            </p>
            <ul className="mt-2.5 flex flex-col gap-2 text-[13px] leading-snug text-muted-foreground">
              {(["qa.tip1", "qa.tip2", "qa.tip3"] as const).map((k) => (
                <li key={k} className="flex gap-2">
                  <span aria-hidden className="mt-1.5 size-1.5 shrink-0 rounded-full bg-brand" />
                  {t(k)}
                </li>
              ))}
            </ul>
          </div>
          <div className="flex items-start gap-2.5 rounded-3xl border border-border bg-card p-5 text-[13px] text-muted-foreground">
            <Lock className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden />
            <p>{t("qa.privacyNote")}</p>
          </div>
          {mine.length ? (
            <div className="rounded-3xl border border-border bg-card p-5">
              <p className="text-sm font-semibold">{t("qa.myQuestions")}</p>
              <ul className="mt-2 flex flex-col gap-1.5 text-sm">
                {mine.slice(0, 4).map((m) => (
                  <li key={m.id} className="truncate text-muted-foreground">
                    {m.title}
                  </li>
                ))}
              </ul>
              <Link href="/patient/questions" className="mt-2 inline-block text-sm font-medium text-brand hover:underline">
                {t("qa.seeAll")}
              </Link>
            </div>
          ) : null}
        </aside>
      </div>
      <NotConsultationNotice />
    </>
  );
}

export default function AskQuestionPage({ searchParams }: { searchParams: Promise<{ speciality?: string }> }) {
  return (
    <PublicPage>
      <Suspense fallback={<div className="db-shimmer min-h-[60vh] rounded-3xl" aria-hidden />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </PublicPage>
  );
}
