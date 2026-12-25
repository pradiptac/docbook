import { Suspense } from "react";
import { redirect } from "next/navigation";
import { CalendarDays } from "lucide-react";
import { prisma } from "@docbook/database";
import { myWeek, requireRoles } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { getTranslator } from "@/lib/i18n/server-t";
import { PatientPage as PageShell } from "@/components/layout/patient-page";
import { WeekView } from "@/components/engagement/week-view";

type SP = Promise<{ which?: string }>;

async function Content({ searchParams }: { searchParams: SP }) {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/patient/week");
  try {
    requireRoles(ctx.roles, ["PATIENT"]);
  } catch {
    redirect("/forbidden");
  }
  const { t } = await getTranslator();
  const w = (await searchParams).which;
  const data = await myWeek(
    prisma,
    ctx.me.user.id,
    w === "this" || w === "last" ? w : "auto",
  );
  return (
    <div className="flex flex-col gap-5">
      <div className="uv-fade-up flex items-start gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-hue-sky-soft text-hue-sky">
          <CalendarDays className="size-5" aria-hidden />
        </span>
        <h1 className="font-heading self-center text-2xl font-semibold tracking-tight sm:text-3xl">
          {t("engage.wkTitle")}
        </h1>
      </div>
      <WeekView data={data} />
    </div>
  );
}

export default function Page({ searchParams }: { searchParams: SP }) {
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
