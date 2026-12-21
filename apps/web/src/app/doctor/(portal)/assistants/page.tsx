import { Suspense } from "react";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import { ASSISTANT_PERMISSION_LABEL, ASSISTANT_PERMISSIONS, listDoctorAssistants } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { PageHeader } from "@/components/ui/page-header";
import { AssistantsClient } from "./assistants-client";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/doctor/assistants");
  if (!ctx.roles.includes("DOCTOR")) redirect(ctx.roles.includes("DOCTOR_ASSISTANT") ? "/doctor/appointments" : "/register/doctor");
  const data = await listDoctorAssistants(prisma, ctx.me.user.id).catch(() => null);
  if (!data) redirect("/register/doctor");
  const permissions = ASSISTANT_PERMISSIONS.map((key) => ({ key, ...ASSISTANT_PERMISSION_LABEL[key] }));
  return <AssistantsClient initial={data} permissions={permissions} />;
}

export default function DoctorAssistantsPage() {
  return (
    <>
      <PageHeader
        title="Assistants"
        description="Invite your PA or assistant. They sign in with their own account and help with your queue, bookings and schedule. They never see your clinical notes."
      />
      <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-muted" />}>
        <Content />
      </Suspense>
    </>
  );
}
