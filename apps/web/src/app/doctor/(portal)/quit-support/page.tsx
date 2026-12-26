import { Suspense } from "react";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import { doctorQuitCare, requireRoles } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { PageHeader } from "@/components/ui/page-header";
import { DoctorQuitSupport } from "@/components/quit/doctor-quit-support";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/doctor/quit-support");
  try {
    requireRoles(ctx.roles, ["DOCTOR"]);
  } catch {
    redirect("/forbidden");
  }
  const data = await doctorQuitCare(prisma, ctx.me.user.id).catch(() => null);
  if (!data) redirect("/register/doctor");
  return (
    <div className="flex flex-col gap-5">
      <DoctorQuitSupport initial={data} />
    </div>
  );
}

/** Plan N2: patients trying to quit tobacco. */
export default function DoctorQuitSupportPage() {
  return (
    <>
      <PageHeader
        title="Trying to quit tobacco"
        description="Patients you have seen who have a quit plan: who slipped or went back to using, who has stopped ticking, and how each call went. Start a plan at a visit and add the dependence test."
      />
      <Suspense
        fallback={<div className="h-64 animate-pulse rounded-2xl bg-muted" />}
      >
        <Content />
      </Suspense>
    </>
  );
}
