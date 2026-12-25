import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { SearchX } from "lucide-react";
import { prisma } from "@docbook/database";
import {
  campDesk,
  getOwnedClinic,
  requireRoles,
} from "@docbook/business-logic";
import { getCurrentUserContext, isClinicStaffOnly } from "@/lib/session";
import { clinicPortalGate } from "@/lib/clinic-portal";
import { redirectIfClinicPortalBlocked } from "@/lib/clinic-portal-redirect";
import { PageHeader } from "@/components/ui/page-header";
import { CampDesk } from "@/components/events/camp-desk";

async function Content({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await getCurrentUserContext();
  if (!ctx)
    redirect(`/login?next=/clinic/events/${encodeURIComponent(id)}/desk`);
  try {
    requireRoles(ctx.roles, ["CLINIC_OWNER", "SUPER_ADMIN"]);
  } catch {
    redirect(
      isClinicStaffOnly(ctx.roles)
        ? "/forbidden?reason=clinic-staff"
        : "/forbidden",
    );
  }
  const clinic = await getOwnedClinic(prisma, ctx.me.user.id);
  redirectIfClinicPortalBlocked(
    clinicPortalGate({
      roles: ctx.roles,
      hasClinic: clinic != null,
      branchCount: clinic?.branches.length ?? 0,
    }),
  );
  if (!clinic) redirect("/forbidden");
  const desk = await campDesk(prisma, ctx.me.user.id, "clinic", id).catch(
    () => null,
  );
  if (!desk)
    return (
      <div className="flex items-start gap-3 rounded-3xl border border-border bg-card p-5">
        <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-hue-sky-soft text-hue-sky">
          <SearchX className="size-5" aria-hidden />
        </span>
        <div className="flex flex-col gap-1">
          <h2 className="font-semibold text-foreground">Event not found</h2>
          <p className="text-sm text-muted-foreground">
            It may have been removed, or it belongs to someone else.
          </p>
          <Link
            href="/clinic/events"
            className="text-sm font-medium text-brand hover:underline"
          >
            Back to your events
          </Link>
        </div>
      </div>
    );
  return (
    <CampDesk
      apiBase={`/api/v1/clinics/me/events/${encodeURIComponent(id)}`}
      backHref="/clinic/events"
      initial={desk}
    />
  );
}

export default function ClinicCampDeskPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <>
      <PageHeader
        title="Camp desk"
        description="Check people in, add walk-ins and note their readings."
      />
      <Suspense
        fallback={<div className="h-48 animate-pulse rounded-2xl bg-muted" />}
      >
        <Content params={params} />
      </Suspense>
    </>
  );
}
