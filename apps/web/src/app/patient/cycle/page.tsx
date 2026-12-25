import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Droplet } from "lucide-react";
import { prisma } from "@docbook/database";
import { getCycle } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { PatientPage as PageShell } from "@/components/layout/patient-page";
import { CycleBoard } from "@/components/life-stage/cycle-board";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/patient/cycle");
  const view = await getCycle(prisma, ctx.me.user.id);
  return (
    <div className="flex flex-col gap-4">
      <div className="uv-fade-up flex items-start gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-hue-rose-soft text-hue-rose">
          <Droplet className="size-5" aria-hidden />
        </span>
        <div className="flex flex-col gap-1">
          <h1 className="font-heading text-2xl font-semibold tracking-tight sm:text-3xl">
            Period tracker
          </h1>
          <p className="text-sm text-muted-foreground">
            Log your periods and see when the next one is likely. Private unless
            you choose to share.
          </p>
        </div>
      </div>
      <CycleBoard initial={view} />
    </div>
  );
}

export default function CyclePage() {
  return (
    <PageShell width="lg" chrome="app">
      <Suspense fallback={<p className="text-muted-foreground">…</p>}>
        <Content />
      </Suspense>
    </PageShell>
  );
}
