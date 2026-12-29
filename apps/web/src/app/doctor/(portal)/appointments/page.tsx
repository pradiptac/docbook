import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import {
  activeRunningLate,
  listDoctorDayQueue,
  listAffectedVisits,
  listDoctorFollowUps,
  istDayRange,
  listVisitIntakeForDay,
  todayIstDateString,
  toQueueAppointmentDto,
} from "@docbook/business-logic";
import { IntakePanel } from "@/components/prescriptions/intake-panel";
import { requireActingDoctorPage } from "@/lib/acting-doctor";
import { DateField } from "@/components/forms/date-field";
import { BookForPatient, type BookingPlace } from "@/components/appointments/book-for-patient";
import { getTranslator } from "@/lib/i18n/server-t";
import { DoctorDayBar } from "@/components/engagement/doctor-day-bar";
import { WaitStatsStrip } from "@/components/visits/wait-stats";
import { UnmarkedVisitsPanel } from "@/components/appointments/unmarked-visits-panel";
import { loadUnmarkedVisits } from "@/lib/unmarked-visits";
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
  // Assistants reach this page with the day queue or vitals permission.
  const acting = await requireActingDoctorPage("/doctor/appointments");
  const assistant = acting.as === "assistant";
  const canQueue = !assistant || acting.permissions.includes("queue");
  const canIntake = assistant && acting.permissions.includes("intake");
  if (!canQueue && !canIntake && !acting.permissions.includes("booking")) {
    redirect(acting.permissions.includes("patients") ? "/doctor/patients" : "/doctor/schedule-exceptions");
  }
  const canBook = !assistant || acting.permissions.includes("booking");

  const doctor = await prisma.doctorProfile.findUnique({
    where: { id: acting.doctorProfileId },
    include: {
      locations: { orderBy: [{ isPrimary: "desc" }, { createdAt: "asc" }] },
      associations: {
        where: { status: "ACTIVE" },
        select: { id: true, clinic: { select: { name: true } }, branch: { select: { name: true } } },
      },
    },
  });
  if (!doctor) redirect("/register/doctor");

  const sp = await searchParams;
  const date = sp.date ?? todayIstDateString();
  const rows = canQueue ? await listDoctorDayQueue(prisma, acting.doctorUserId, { date }) : [];
  const dayRange = istDayRange(date);
  const intakeVisits = canIntake
    ? await listVisitIntakeForDay(prisma, acting.doctorProfileId, dayRange.start, dayRange.end)
    : [];
  const initial = rows.map(toQueueAppointmentDto);
  const followUpRows = await listDoctorFollowUps(prisma, acting.doctorUserId, {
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

  const unmarked = canQueue ? await loadUnmarkedVisits(prisma, { doctorProfileId: doctor.id }, { take: 200 }) : { rows: [], total: 0 };

  const affected = await listAffectedVisits(prisma, doctor.userId);

  const bookingPlaces: BookingPlace[] = [
    ...doctor.locations.map((loc) => ({
      key: `loc:${loc.id}`,
      label: loc.name,
      doctorProfileId: doctor.id,
      doctorSlug: doctor.slug,
      doctorName: doctor.displayName ?? acting.doctorName,
      practiceLocationId: loc.id,
    })),
    ...doctor.associations.map((a) => ({
      key: `assoc:${a.id}`,
      label: `${a.clinic.name} · ${a.branch.name}`,
      doctorProfileId: doctor.id,
      doctorSlug: doctor.slug,
      doctorName: doctor.displayName ?? acting.doctorName,
      associationId: a.id,
    })),
  ];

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

      {assistant ? (
        <p className="rounded-xl bg-hue-sky-soft px-4 py-3 text-sm text-hue-sky">
          You are working as {acting.doctorName}&apos;s assistant.
        </p>
      ) : null}

      <form className="flex flex-wrap items-end gap-3 text-sm">
        <label className="flex flex-col gap-1">
          {t("portal.dateIst")}
          <DateField name="date" defaultValue={date} aria-label="Date" className="w-44" />
        </label>
        <button type="submit" className="uv-btn-secondary h-10">
          {t("portal.apply")}
        </button>
        {canBook && bookingPlaces.length > 0 ? (
          <BookForPatient places={bookingPlaces} defaultDate={date} />
        ) : null}
      </form>

      {assistant ? null : <DoctorDayBar runningLate={activeRunningLate(doctor)} />}

      <WaitStatsStrip scope={{ doctorProfileId: doctor.id }} />

      <AffectedVisitsPanel visits={affected} />

      <UnmarkedVisitsPanel {...unmarked} />

      {canIntake ? <IntakePanel key={date} initial={intakeVisits} /> : null}

      {canQueue ? (
        <QueueBoard
          initial={initial}
          date={date}
          walkInTargets={walkInTargets}
          mode="doctor"
          today={canBook ? todayIstDateString() : undefined}
          followUps={assistant ? undefined : followUps}
        />
      ) : null}

      {assistant ? null : (
        <Link href="/doctor" className="uv-btn-ghost h-10 w-fit">
          {t("portal.backToDoctorDashboard")}
        </Link>
      )}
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
