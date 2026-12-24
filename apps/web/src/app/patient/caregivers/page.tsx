import { Suspense } from "react";
import { redirect } from "next/navigation";
import { HeartHandshake } from "lucide-react";
import { prisma } from "@docbook/database";
import { listCaregiverLinks } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { PatientPage as PageShell } from "@/components/layout/patient-page";
import { CaregiversBoard } from "@/components/engagement/caregivers-board";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/patient/caregivers");
  const view = await listCaregiverLinks(prisma, ctx.me.user.id);
  return (
    <div className="flex flex-col gap-4">
      <div className="uv-fade-up flex items-start gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-hue-rose-soft text-hue-rose">
          <HeartHandshake className="size-5" aria-hidden />
        </span>
        <div className="flex flex-col gap-1">
          <h1 className="font-heading text-2xl font-semibold tracking-tight sm:text-3xl">
            Family care
          </h1>
          <p className="text-sm text-muted-foreground">
            Help a parent with their visits and medicines from your own account,
            or let someone help you. It always needs their yes.
          </p>
        </div>
      </div>
      <CaregiversBoard
        helpers={view.helpers}
        caringFor={view.caringFor}
        relations={view.relations}
      />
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
