import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Dumbbell } from "lucide-react";
import { prisma } from "@docbook/database";
import { myExercises, requireRoles } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { getTranslator } from "@/lib/i18n/server-t";
import { PatientPage as PageShell } from "@/components/layout/patient-page";
import { ExercisesBoard } from "@/components/exercises/exercises-board";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/patient/exercises");
  try {
    requireRoles(ctx.roles, ["PATIENT"]);
  } catch {
    redirect("/forbidden");
  }
  const { t, locale } = await getTranslator();
  const data = await myExercises(
    prisma,
    ctx.me.user.id,
    locale === "hi" ? "hi" : "en",
  );
  return (
    <div className="flex flex-col gap-5">
      <div className="uv-fade-up flex items-start gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-hue-mint-soft text-hue-mint">
          <Dumbbell className="size-5" aria-hidden />
        </span>
        <div className="flex flex-col gap-1">
          <h1 className="font-heading text-2xl font-semibold tracking-tight sm:text-3xl">
            {t("engage.exTitle")}
          </h1>
          <p className="text-sm text-muted-foreground">{t("engage.exIntro")}</p>
        </div>
      </div>
      <ExercisesBoard data={data} empty={t("engage.exEmpty")} />
    </div>
  );
}

export default function Page() {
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
