import { Suspense } from "react";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import {
  doctorProcedureBoard,
  doctorProcedures,
  requireRoles,
} from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { PageHeader } from "@/components/ui/page-header";
import { DoctorProcedures } from "@/components/procedures/doctor-procedures";
import {
  ProcedureCalendar,
  ProcedureOutcomesPanel,
} from "@/components/procedures/procedure-overview";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/doctor/procedures");
  try {
    requireRoles(ctx.roles, ["DOCTOR"]);
  } catch {
    redirect("/forbidden");
  }
  const [data, board] = await Promise.all([
    doctorProcedures(prisma, ctx.me.user.id),
    doctorProcedureBoard(prisma, ctx.me.user.id),
  ]);
  return (
    <div className="flex flex-col gap-4">
      <ProcedureCalendar items={board.upcoming} linkPlans />
      <DoctorProcedures initial={data.plans} templates={data.templates} />
      <ProcedureOutcomesPanel o={board.outcomes} />
    </div>
  );
}

export default function DoctorProceduresPage() {
  return (
    <>
      <PageHeader
        title="Procedures"
        description="Your procedure calendar, patients getting ready and recovering at home, and how recovery has gone."
      />
      <Suspense
        fallback={<div className="h-48 animate-pulse rounded-2xl bg-muted" />}
      >
        <Content />
      </Suspense>
    </>
  );
}
