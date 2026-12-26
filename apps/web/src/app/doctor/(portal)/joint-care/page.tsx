import { Suspense } from "react";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import { doctorJointCare, requireRoles } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { PageHeader } from "@/components/ui/page-header";
import { DoctorJointCare } from "@/components/joints/doctor-joint-care";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/doctor/joint-care");
  try {
    requireRoles(ctx.roles, ["DOCTOR"]);
  } catch {
    redirect("/forbidden");
  }
  const data = await doctorJointCare(prisma, ctx.me.user.id).catch(() => null);
  if (!data) redirect("/register/doctor");
  return <DoctorJointCare initial={data} />;
}

/** Plan R2: patients using Easy joints. */
export default function DoctorJointCarePage() {
  return (
    <>
      <PageHeader
        title="Joints and back"
        description="Patients you have seen who use Easy joints: warning signs, pain going up, few exercise days and patients gone quiet come first. Start it for a patient at a visit, set a review date and note how each call went."
      />
      <Suspense
        fallback={<div className="h-64 animate-pulse rounded-2xl bg-muted" />}
      >
        <Content />
      </Suspense>
    </>
  );
}
