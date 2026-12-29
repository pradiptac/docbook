import { Suspense } from "react";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import { hostEvents, requireRoles } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { PageHeader } from "@/components/ui/page-header";
import { EventsManager } from "@/components/events/events-manager";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/doctor/events");
  try {
    requireRoles(ctx.roles, ["DOCTOR"]);
  } catch {
    redirect("/forbidden");
  }
  const data = await hostEvents(prisma, ctx.me.user.id, "doctor", undefined, 1000);
  return (
    <EventsManager
      apiBase="/api/v1/doctors/me/events"
      approved={data.host.approved}
      initialUpcoming={data.upcoming}
      past={data.past}
      kinds={data.kinds}
      topics={data.topics}
      branches={data.branches}
    />
  );
}

export default function DoctorEventsPage() {
  return (
    <>
      <PageHeader
        title="Camps and classes"
        description="Run a health camp, a talk or a class series. Patients book places online and get reminders; you see who is coming."
      />
      <Suspense
        fallback={<div className="h-48 animate-pulse rounded-2xl bg-muted" />}
      >
        <Content />
      </Suspense>
    </>
  );
}
