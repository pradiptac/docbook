import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Gift } from "lucide-react";
import { prisma } from "@docbook/database";
import { carePointsView } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { PatientPage as PageShell } from "@/components/layout/patient-page";
import { EmptyState } from "@/components/ui/empty-state";
import { CarePointsBoard } from "@/components/engagement/care-points-board";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/patient/points");
  const view = await carePointsView(prisma, ctx.me.user.id, undefined, { take: 1000 });
  return (
    <div className="flex flex-col gap-4">
      <div className="uv-fade-up flex items-start gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-hue-amber-soft text-hue-amber">
          <Gift className="size-5" aria-hidden />
        </span>
        <div className="flex flex-col gap-1">
          <h1 className="font-heading text-2xl font-semibold tracking-tight sm:text-3xl">
            Care points
          </h1>
          <p className="text-sm text-muted-foreground">
            Earn points for looking after your health and turn them into a
            discount on your next visit.
          </p>
        </div>
      </div>
      {view.enabled ? (
        <CarePointsBoard view={view} />
      ) : (
        <EmptyState
          icon={<Gift aria-hidden />}
          title="Care points are not on"
          description="Check back later."
        />
      )}
    </div>
  );
}

export default function PatientPointsPage() {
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
