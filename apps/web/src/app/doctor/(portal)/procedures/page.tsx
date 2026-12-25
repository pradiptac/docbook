import { Suspense } from "react";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import { doctorProcedures, requireRoles } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { PageHeader } from "@/components/ui/page-header";
import { DoctorProcedures } from "@/components/procedures/doctor-procedures";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/doctor/procedures");
  try {
    requireRoles(ctx.roles, ["DOCTOR"]);
  } catch {
    redirect("/forbidden");
  }
  const data = await doctorProcedures(prisma, ctx.me.user.id);
  return <DoctorProcedures initial={data.plans} templates={data.templates} />;
}

export default function DoctorProceduresPage() {
  return (
    <>
      <PageHeader
        title="Procedures"
        description="Procedures you have planned, with how far each patient has got with getting ready and whether they have read the information sheet."
      />
      <Suspense
        fallback={<div className="h-48 animate-pulse rounded-2xl bg-muted" />}
      >
        <Content />
      </Suspense>
    </>
  );
}
