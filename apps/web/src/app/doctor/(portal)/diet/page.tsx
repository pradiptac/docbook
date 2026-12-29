import { Suspense } from "react";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import { doctorDiets, requireRoles } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { PageHeader } from "@/components/ui/page-header";
import { DoctorDiets } from "@/components/diet/doctor-diets";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/doctor/diet");
  try {
    requireRoles(ctx.roles, ["DOCTOR"]);
  } catch {
    redirect("/forbidden");
  }
  const { plans, slots, foodTypes, tips, templates } = await doctorDiets(
    prisma,
    ctx.me.user.id, {}, undefined, 1000,
  );
  return (
    <DoctorDiets
      initial={plans}
      library={{ slots, foodTypes, tips, templates }}
    />
  );
}

export default function DoctorDietPage() {
  return (
    <>
      <PageHeader
        title="Diet plans"
        description="Diet plans you have set, how well patients follow their meals and water, weight changes, and anyone who has gone quiet."
      />
      <Suspense
        fallback={<div className="h-48 animate-pulse rounded-2xl bg-muted" />}
      >
        <Content />
      </Suspense>
    </>
  );
}
