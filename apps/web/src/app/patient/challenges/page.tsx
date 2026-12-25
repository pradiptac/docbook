import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Trophy } from "lucide-react";
import { prisma } from "@docbook/database";
import { myChallenges, requireRoles } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { getTranslator } from "@/lib/i18n/server-t";
import { PatientPage as PageShell } from "@/components/layout/patient-page";
import { ChallengeBoard } from "@/components/engagement/challenge-board";

async function Content({
  searchParams,
}: {
  searchParams: Promise<{ join?: string }>;
}) {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/patient/challenges");
  try {
    requireRoles(ctx.roles, ["PATIENT"]);
  } catch {
    redirect("/forbidden");
  }
  const { t, locale } = await getTranslator();
  const join = ((await searchParams).join ?? "")
    .replace(/[^A-Za-z0-9]/g, "")
    .slice(0, 8)
    .toUpperCase();
  const data = await myChallenges(
    prisma,
    ctx.me.user.id,
    locale === "hi" ? "hi" : "en",
  );
  return (
    <div className="flex flex-col gap-5">
      <div className="uv-fade-up flex items-start gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-hue-amber-soft text-hue-amber">
          <Trophy className="size-5" aria-hidden />
        </span>
        <div className="flex flex-col gap-1">
          <h1 className="font-heading text-2xl font-semibold tracking-tight sm:text-3xl">
            {t("engage.chTitle")}
          </h1>
          <p className="text-sm text-muted-foreground">{t("engage.chHint")}</p>
        </div>
      </div>
      <ChallengeBoard initial={data} joinCode={join} />
    </div>
  );
}

export default function Page({
  searchParams,
}: {
  searchParams: Promise<{ join?: string }>;
}) {
  return (
    <PageShell width="lg" chrome="app">
      <Suspense
        fallback={<div className="h-48 animate-pulse rounded-2xl bg-muted" />}
      >
        <Content searchParams={searchParams} />
      </Suspense>
    </PageShell>
  );
}
