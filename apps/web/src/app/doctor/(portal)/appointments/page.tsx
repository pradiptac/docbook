import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import {
  activeRunningLate,
  listDoctorDayQueue,
  listAffectedVisits,
  listDoctorFollowUps,
  requireRoles,
  todayIstDateString,
  toQueueAppointmentDto,
} from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { getTranslator } from "@/lib/i18n/server-t";
import { DoctorDayBar } from "@/components/engagement/doctor-day-bar";
import { AffectedVisitsPanel } from "@/components/visits/affected-visits-panel";
import {
  QueueBoard,
  type WalkInTarget,
} from "@/app/clinic/(portal)/appointments/queue-board";

async function Content({
  searchParams,
}: {
  searchParams: Promise<{ date?: string }>;
}) {
  const { t } = await getTranslator();
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/doctor/appointments");

  try {
    requireRoles(ctx.roles, ["DOCTOR", "SUPER_ADMIN"]);
  } catch {
    redirect("/register/doctor");
  }

  const doctor = await prisma.doctorProfile.findUnique({
    where: { userId: ctx.me.user.id },
    include: {
      locations: { orderBy: [{ isPrimary: "desc" }, { createdAt: "asc" }] },
    },
  });
  if (!doctor) redirect("/register/doctor");

  const sp = await searchParams;
  const date = sp.date ?? todayIstDateString();
  const rows = await listDoctorDayQueue(prisma, ctx.me.user.id, { date });
  const initial = rows.map(toQueueAppointmentDto);
  const followUpRows = await listDoctorFollowUps(prisma, ctx.me.user.id, {
    appointmentIds: initial.map((r) => r.id),
  });
  const followUps = Object.fromEntries(
    followUpRows
      .filter((f) => f.appointmentId && f.status !== "DISMISSED")
      .map((f) => [f.appointmentId as string, f.dueDate]),
  );

  const walkInTargets: WalkInTarget[] = doctor.locations.map((loc) => ({
    kind: "location",
    id: loc.id,
    doctorProfileId: doctor.id,
    label: loc.name,
  }));

  const affected = await listAffectedVisits(prisma, doctor.userId);

  return (
    <div className="flex flex-col gap-8">
      <div className="uv-fade-up flex flex-col gap-2">
        <p className="uv-label">
          {t("portal.schedule")}
        </p>
        <h1 className="font-heading text-4xl font-semibold tracking-tight">
          {t("portal.dayQueue")}
        </h1>
        <p className="text-muted-foreground">
          {t("portal.dayQueueSupport")}
        </p>
      </div>

      <form className="flex flex-wrap items-end gap-3 text-sm">
        <label className="flex flex-col gap-1">
          {t("portal.dateIst")}
          <input
            className="uv-input h-10"
            type="date"
            name="date"
            defaultValue={date}
          />
        </label>
        <button type="submit" className="uv-btn-secondary h-10">
          {t("portal.apply")}
        </button>
      </form>

      <DoctorDayBar runningLate={activeRunningLate(doctor)} />

      <AffectedVisitsPanel visits={affected} />

      <QueueBoard
        initial={initial}
        date={date}
        walkInTargets={walkInTargets}
        mode="doctor"
        today={todayIstDateString()}
        followUps={followUps}
      />

      <Link href="/doctor" className="uv-btn-ghost h-10 w-fit">
        {t("portal.backToDoctorDashboard")}
      </Link>
    </div>
  );
}

export default function DoctorAppointmentsPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string }>;
}) {
  return (
    <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}>
        <Content searchParams={searchParams} />
      </Suspense>
  );
}
