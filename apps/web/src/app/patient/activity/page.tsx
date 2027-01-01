import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { Footprints } from "lucide-react";
import { prisma } from "@docbook/database";
import { activityView, AuthorizationError, getActivityConfig, goalsView } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { getTranslator } from "@/lib/i18n/server-t";
import { PatientPage as PageShell } from "@/components/layout/patient-page";
import { ActivityBoard } from "@/components/engagement/activity-board";

type Props = { searchParams: Promise<{ days?: string; member?: string }> };

async function Content({ searchParams }: Props) {
  const [ctx, q, { t }] = await Promise.all([getCurrentUserContext(), searchParams, getTranslator()]);
  if (!ctx) redirect("/login?next=/patient/activity");
  if (!ctx.roles.includes("PATIENT")) redirect("/forbidden");
  if (!(await getActivityConfig(prisma)).enabled) notFound();
  const userId = ctx.me.user.id;
  const [view, goals] = await Promise.all([
    activityView(prisma, userId, { days: String(q.days ?? ""), member: q.member ? String(q.member) : null }).catch((e) => {
      if (e instanceof AuthorizationError) return null;
      throw e;
    }),
    goalsView(prisma, userId, new Date(), { activity: true }),
  ]);
  if (!view) redirect("/patient/activity");
  return (
    <div className="flex flex-col gap-4">
      <div className="uv-fade-up flex items-start gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-hue-teal-soft text-hue-teal">
          <Footprints className="size-5" aria-hidden />
        </span>
        <div className="flex flex-col gap-1">
          <h1 className="font-heading text-2xl font-semibold tracking-tight sm:text-3xl">{t("activity.title")}</h1>
          <p className="text-sm text-muted-foreground">{t("activity.hint")}</p>
        </div>
      </div>
      <ActivityBoard
        key={`${view.member ?? "me"}-${view.days}`}
        view={view}
        goals={goals.active.filter((g) => g.kind === "steps" || g.kind === "active")}
      />
    </div>
  );
}

export default function Page(props: Props) {
  return (
    <PageShell width="lg" chrome="app">
      <Suspense fallback={<div className="h-48 animate-pulse rounded-2xl bg-muted" />}>
        <Content {...props} />
      </Suspense>
    </PageShell>
  );
}
