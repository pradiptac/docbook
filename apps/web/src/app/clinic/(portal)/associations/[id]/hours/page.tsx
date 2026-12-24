import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@docbook/database";
import { getOwnedClinic, requireRoles } from "@docbook/business-logic";
import { getCurrentUserContext, isClinicStaffOnly } from "@/lib/session";
import { clinicPortalGate } from "@/lib/clinic-portal";
import { redirectIfClinicPortalBlocked } from "@/lib/clinic-portal-redirect";
import { WeeklyHoursEditor } from "@/components/schedule/weekly-hours-editor";
import { cleanSlots, type ScheduleSeries } from "@/lib/schedule";

type Props = { params: Promise<{ id: string }> };

/** Clinic owner sets when a linked doctor sees patients at this clinic branch. */
async function Content({ params }: Props) {
  const { id } = await params;
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect(`/login?next=/clinic/associations/${encodeURIComponent(id)}/hours`);

  try {
    requireRoles(ctx.roles, ["CLINIC_OWNER", "SUPER_ADMIN"]);
  } catch {
    redirect(isClinicStaffOnly(ctx.roles) ? "/forbidden?reason=clinic-staff" : "/forbidden");
  }

  const clinic = await getOwnedClinic(prisma, ctx.me.user.id);
  redirectIfClinicPortalBlocked(
    clinicPortalGate({ roles: ctx.roles, hasClinic: clinic != null, branchCount: clinic?.branches.length ?? 0 }),
  );
  if (!clinic) redirect("/forbidden");

  const association = await prisma.clinicDoctorAssociation.findFirst({
    where: { id, clinicId: clinic.id },
    select: {
      id: true,
      status: true,
      branch: { select: { name: true } },
      doctor: { select: { displayName: true, slug: true, weeklyAvailability: true } },
      schedules: {
        orderBy: [{ isActive: "desc" }, { updatedAt: "desc" }],
        take: 1,
        select: { weeklyAvailability: true, slotDurationMin: true },
      },
    },
  });
  if (!association) notFound();

  const doctorName = association.doctor.displayName ?? association.doctor.slug;
  const schedule = association.schedules[0];
  const chamber = cleanSlots(association.doctor.weeklyAvailability);
  const others: ScheduleSeries[] = chamber.length
    ? [{ id: "chamber", label: `${doctorName} · own chamber`, slots: chamber }]
    : [];
  const active = association.status === "ACTIVE";

  return (
    <>
      <div className="uv-fade-up flex flex-col gap-2">
        <p className="uv-label">
          {clinic.name} · {association.branch.name}
        </p>
        <h1 className="font-heading text-3xl font-semibold tracking-tight">Hours for {doctorName}</h1>
        <p className="text-muted-foreground">
          When patients can book {doctorName} at {association.branch.name}. Booking here uses these hours; without
          them it falls back to the doctor&apos;s own chamber hours.
        </p>
      </div>
      <Link
        href="/clinic/associations"
        className="inline-flex w-fit items-center gap-1.5 text-sm font-medium text-primary underline-offset-4 hover:underline"
      >
        <ArrowLeft className="size-4" aria-hidden />
        Doctor associations
      </Link>
      <div className="uv-fade-up-delay uv-panel flex flex-col gap-4 p-3 sm:p-6">
        {active ? (
          <>
            {others.length ? (
              <p className="rounded-xl bg-hue-sky-soft px-3 py-2 text-sm text-hue-sky">
                The doctor&apos;s own chamber hours appear in the preview. Hours that overlap them, or the doctor&apos;s
                hours at another clinic, can&apos;t be saved. Only the doctor can change their own hours.
              </p>
            ) : null}
            <WeeklyHoursEditor
              endpoint={`/api/v1/clinics/me/associations/${encodeURIComponent(association.id)}/schedule`}
              initial={cleanSlots(schedule?.weeklyAvailability)}
              clinicSeries={others}
              seriesLabel={association.branch.name}
              previewTitle="Week preview"
              slotMinutes={schedule?.slotDurationMin ?? 30}
            />
          </>
        ) : (
          <p className="text-sm text-muted-foreground">
            Hours can be set once the association is active. It is {association.status.toLowerCase()} now.
          </p>
        )}
      </div>
    </>
  );
}

export default function ClinicDoctorHoursPage(props: Props) {
  return (
    <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}>
      <Content {...props} />
    </Suspense>
  );
}
