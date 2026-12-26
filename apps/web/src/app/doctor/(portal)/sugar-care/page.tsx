import { Suspense } from "react";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import { doctorSugarCare, requireRoles } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { PageHeader } from "@/components/ui/page-header";
import { DoctorSugarCare } from "@/components/sugar/doctor-sugar-care";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/doctor/sugar-care");
  try {
    requireRoles(ctx.roles, ["DOCTOR"]);
  } catch {
    redirect("/forbidden");
  }
  const data = await doctorSugarCare(prisma, ctx.me.user.id).catch(() => null);
  if (!data) redirect("/register/doctor");
  return <DoctorSugarCare initial={data} />;
}

/** Plan Q2: patients using Steady sugar. */
export default function DoctorSugarCarePage() {
  return (
    <>
      <PageHeader
        title="Sugar and BP"
        description="Patients you have seen who use Steady sugar: low sugars, very high readings, readings mostly out of range and patients gone quiet come first. Start it for a patient at a visit, set their targets and note how each call went."
      />
      <Suspense
        fallback={<div className="h-64 animate-pulse rounded-2xl bg-muted" />}
      >
        <Content />
      </Suspense>
    </>
  );
}
