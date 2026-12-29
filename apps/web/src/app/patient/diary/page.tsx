import { Suspense } from "react";
import { redirect } from "next/navigation";
import { NotebookPen } from "lucide-react";
import { prisma } from "@docbook/database";
import { diaryView } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { PatientPage as PageShell } from "@/components/layout/patient-page";
import { DiaryBoard } from "@/components/engagement/diary-board";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/patient/diary");
  const view = await diaryView(prisma, ctx.me.user.id, undefined, { entries: 90 });
  return (
    <div className="flex flex-col gap-4">
      <div className="uv-fade-up flex items-start gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-hue-teal-soft text-hue-teal">
          <NotebookPen className="size-5" aria-hidden />
        </span>
        <div className="flex flex-col gap-1">
          <h1 className="font-heading text-2xl font-semibold tracking-tight sm:text-3xl">
            Health diary
          </h1>
          <p className="text-sm text-muted-foreground">
            A quick note on how you feel each day. Spot patterns, and help your
            doctor see the days between visits.
          </p>
        </div>
      </div>
      <DiaryBoard view={view} />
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
