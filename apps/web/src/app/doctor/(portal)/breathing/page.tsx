import { Suspense } from "react";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import { doctorBreatheCare, requireRoles } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { PageHeader } from "@/components/ui/page-header";
import { DoctorBreatheCare } from "@/components/breathe/doctor-breathe-care";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/doctor/breathing");
  try {
    requireRoles(ctx.roles, ["DOCTOR"]);
  } catch {
    redirect("/forbidden");
  }
  const data = await doctorBreatheCare(prisma, ctx.me.user.id).catch(
    () => null,
  );
  if (!data) redirect("/register/doctor");
  return <DoctorBreatheCare initial={data} />;
}

/** Plan O2: patients with asthma or COPD who use a breathing plan. */
export default function DoctorBreathingPage() {
  return (
    <>
      <PageHeader
        title="Breathing patients"
        description="Patients you have seen who use a breathing plan for asthma or COPD: who had a red day, isn't well controlled or needs the reliever often, and how each call went. Make a plan at a visit and review it."
      />
      <Suspense
        fallback={<div className="h-64 animate-pulse rounded-2xl bg-muted" />}
      >
        <Content />
      </Suspense>
    </>
  );
}
