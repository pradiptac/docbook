import { Suspense } from "react";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import { listDoctorRefills, requireRoles } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { PageHeader } from "@/components/ui/page-header";
import { RefillInbox } from "./refill-inbox";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/doctor/refills");
  try {
    requireRoles(ctx.roles, ["DOCTOR"]);
  } catch {
    redirect("/register/doctor");
  }
  const rows = await listDoctorRefills(prisma, ctx.me.user.id, 1000).catch(() => null);
  if (!rows) redirect("/register/doctor");
  return <RefillInbox rows={rows} />;
}

export default function DoctorRefillsPage() {
  return (
    <>
      <PageHeader
        title="Refill requests"
        description="Patients asking to continue a medicine you prescribed. Approve with a note, or ask them to book a visit."
      />
      <Suspense fallback={<div className="h-40 animate-pulse rounded-2xl bg-muted" />}>
        <Content />
      </Suspense>
    </>
  );
}
