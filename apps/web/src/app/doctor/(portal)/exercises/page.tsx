import { Suspense } from "react";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import { doctorExercises, requireRoles } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { PageHeader } from "@/components/ui/page-header";
import { DoctorExercises } from "@/components/exercises/doctor-exercises";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/doctor/exercises");
  try {
    requireRoles(ctx.roles, ["DOCTOR"]);
  } catch {
    redirect("/forbidden");
  }
  const { plans, areas, exercises, templates } = await doctorExercises(
    prisma,
    ctx.me.user.id, {}, undefined, 1000,
  );
  return (
    <DoctorExercises
      initial={plans}
      library={{ areas, exercises, templates }}
    />
  );
}

export default function DoctorExercisesPage() {
  return (
    <>
      <PageHeader
        title="Home exercises"
        description="Exercise plans you have set, how often patients do them, how their pain is changing, and anyone who needs a look."
      />
      <Suspense
        fallback={<div className="h-48 animate-pulse rounded-2xl bg-muted" />}
      >
        <Content />
      </Suspense>
    </>
  );
}
