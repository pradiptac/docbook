import { Suspense } from "react";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import { doctorOlderCare, requireRoles } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { PageHeader } from "@/components/ui/page-header";
import { DoctorOlderCareList } from "@/components/older-care/doctor-older-care";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/doctor/older-patients");
  try {
    requireRoles(ctx.roles, ["DOCTOR"]);
  } catch {
    redirect("/forbidden");
  }
  const data = await doctorOlderCare(prisma, ctx.me.user.id).catch(() => null);
  if (!data) redirect("/register/doctor");
  return (
    <div className="flex flex-col gap-5">
      <DoctorOlderCareList initial={data} />
    </div>
  );
}

/** Plan M3: older patients who may need a call. */
export default function DoctorOlderPatientsPage() {
  return (
    <>
      <PageHeader
        title="Older patients to look at"
        description="Patients you have seen who use the daily check-in or the falls tools: recent falls, higher fall-risk scores, days they felt unwell and missed check-ins. Note each call so your team can see it."
      />
      <Suspense
        fallback={<div className="h-64 animate-pulse rounded-2xl bg-muted" />}
      >
        <Content />
      </Suspense>
    </>
  );
}
