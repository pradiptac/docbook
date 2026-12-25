import { Suspense } from "react";
import { redirect } from "next/navigation";
import { CalendarHeart } from "lucide-react";
import { prisma } from "@docbook/database";
import { listPregnancies } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { PatientPage as PageShell } from "@/components/layout/patient-page";
import { PregnancyBoard } from "@/components/life-stage/pregnancy-board";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/patient/pregnancy");
  const data = await listPregnancies(prisma, ctx.me.user.id);
  return (
    <div className="flex flex-col gap-4">
      <div className="uv-fade-up flex items-start gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-hue-rose-soft text-hue-rose">
          <CalendarHeart className="size-5" aria-hidden />
        </span>
        <div className="flex flex-col gap-1">
          <h1 className="font-heading text-2xl font-semibold tracking-tight sm:text-3xl">
            Pregnancy
          </h1>
          <p className="text-sm text-muted-foreground">
            Week by week: what to plan next, a kick counter, and the signs that
            need a doctor today.
          </p>
        </div>
      </div>
      <PregnancyBoard initial={data} />
    </div>
  );
}

export default function PregnancyPage() {
  return (
    <PageShell width="lg" chrome="app">
      <Suspense fallback={<p className="text-muted-foreground">…</p>}>
        <Content />
      </Suspense>
    </PageShell>
  );
}
