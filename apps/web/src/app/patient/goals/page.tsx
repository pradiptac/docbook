import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Target } from "lucide-react";
import { prisma } from "@docbook/database";
import { goalsView } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { PatientPage as PageShell } from "@/components/layout/patient-page";
import { GoalsBoard } from "@/components/engagement/goals-board";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/patient/goals");
  const view = await goalsView(prisma, ctx.me.user.id, new Date(), { activity: true });
  return (
    <div className="flex flex-col gap-4">
      <div className="uv-fade-up flex items-start gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-hue-mint-soft text-hue-mint">
          <Target className="size-5" aria-hidden />
        </span>
        <div className="flex flex-col gap-1">
          <h1 className="font-heading text-2xl font-semibold tracking-tight sm:text-3xl">
            Health goals
          </h1>
          <p className="text-sm text-muted-foreground">
            Set a target, log a little each week and watch the streak grow.
          </p>
        </div>
      </div>
      <GoalsBoard view={view} />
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
