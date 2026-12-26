import { Suspense } from "react";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import { doctorMindCare, requireRoles } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { PageHeader } from "@/components/ui/page-header";
import { DoctorMindCare } from "@/components/mind/doctor-mind-care";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/doctor/mood-sleep");
  try {
    requireRoles(ctx.roles, ["DOCTOR"]);
  } catch {
    redirect("/forbidden");
  }
  const data = await doctorMindCare(prisma, ctx.me.user.id).catch(() => null);
  if (!data) redirect("/register/doctor");
  return <DoctorMindCare initial={data} />;
}

/** Plan P2: patients using Calm mind who share their mood and sleep. */
export default function DoctorMoodSleepPage() {
  return (
    <>
      <PageHeader
        title="Mood and sleep"
        description="Patients you have seen who use Calm mind and chose to share it with their doctors: high or rising check scores, runs of low days and poor sleep come first. Their notes stay private. Suggest it at a visit and note how each call went."
      />
      <Suspense
        fallback={<div className="h-64 animate-pulse rounded-2xl bg-muted" />}
      >
        <Content />
      </Suspense>
    </>
  );
}
