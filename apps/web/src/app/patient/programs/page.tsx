import { Suspense } from "react";
import { redirect } from "next/navigation";
import { ClipboardList } from "lucide-react";
import { getCurrentUserContext } from "@/lib/session";
import { PatientPage as PageShell } from "@/components/layout/patient-page";
import { ProgramsBoard } from "@/components/engagement/programs-board";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/patient/programs");
  return (
    <div className="flex flex-col gap-4">
      <div className="uv-fade-up flex items-start gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-hue-sky-soft text-hue-sky">
          <ClipboardList className="size-5" aria-hidden />
        </span>
        <div className="flex flex-col gap-1">
          <h1 className="font-heading text-2xl font-semibold tracking-tight sm:text-3xl">
            Health programmes
          </h1>
          <p className="text-sm text-muted-foreground">
            Targets your doctor set. Log readings at home; your doctor sees how
            often they are on target.
          </p>
        </div>
      </div>
      <ProgramsBoard />
    </div>
  );
}

export default function PatientProgramsPage() {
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
