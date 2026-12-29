import { Suspense } from "react";
import { WaitStatsStrip } from "@/components/visits/wait-stats";
import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import {
  listClinicDayQueue,
  requireRoles,
  todayIstDateString,
  toQueueAppointmentDto,
} from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import {
  clinicPortalGate,
  isMissingClinicBranch,
} from "@/lib/clinic-portal";
import { getTranslator } from "@/lib/i18n/server-t";
import { QueueBoard } from "./queue-board";
import { UnmarkedVisitsPanel } from "@/components/appointments/unmarked-visits-panel";
import { loadUnmarkedVisits } from "@/lib/unmarked-visits";
import { DateField } from "@/components/forms/date-field";
import { BookForPatient, type BookingPlace } from "@/components/appointments/book-for-patient";

async function Content({
  searchParams,
}: {
  searchParams: Promise<{ date?: string; branchId?: string }>;
}) {
  const { t } = await getTranslator();
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/clinic/appointments");

  try {
    requireRoles(ctx.roles, ["CLINIC_OWNER", "CLINIC_STAFF", "SUPER_ADMIN"]);
  } catch {
    redirect("/forbidden");
  }

  const membership = await prisma.clinicMembership.findFirst({
    where: { userId: ctx.me.user.id },
    include: {
      clinic: {
        include: {
          branches: { orderBy: [{ isPrimary: "desc" }, { name: "asc" }] },
        },
      },
    },
    orderBy: { createdAt: "asc" },
  });
  const gate = clinicPortalGate({
    roles: ctx.roles,
    hasClinic: membership != null,
    branchCount: membership?.clinic.branches.length ?? 0,
  });
  if (gate.action === "redirect") redirect(gate.href);
  if (!membership || gate.action === "empty") {
    return (
      <div className="flex flex-col gap-4">
        <h1 className="font-heading text-3xl font-semibold tracking-tight">
          {t("portal.opdQueue")}
        </h1>
        <p className="text-sm text-muted-foreground">
          Add at least one branch with a Google Maps location before running the
          OPD queue.
        </p>
        <Link
          href="/register/clinic"
          className="uv-btn-primary h-11 w-fit touch-manipulation"
        >
          Continue clinic onboarding
        </Link>
        <Link
          href="/clinic"
          className="text-sm underline underline-offset-4"
        >
          {t("portal.backToClinicDashboard")}
        </Link>
      </div>
    );
  }

  const sp = await searchParams;
  const date = sp.date ?? todayIstDateString();
  const branchId = sp.branchId;

  let rows: Awaited<ReturnType<typeof listClinicDayQueue>>;
  try {
    rows = await listClinicDayQueue(prisma, ctx.me.user.id, {
      date,
      branchId,
    });
  } catch (error) {
    if (!isMissingClinicBranch(error)) throw error;
    if (error.code === "CLINIC_NOT_FOUND") {
      const fallback = clinicPortalGate({
        roles: ctx.roles,
        hasClinic: false,
        branchCount: 0,
      });
      if (fallback.action === "redirect") redirect(fallback.href);
      redirect("/forbidden");
    }
    return (
      <div className="flex flex-col gap-4">
        <h1 className="font-heading text-3xl font-semibold tracking-tight">
          {t("portal.opdQueue")}
        </h1>
        <p className="text-sm text-muted-foreground">
          That branch was not found. Choose another branch, or view every
          branch on the queue.
        </p>
        <Link
          href="/clinic/appointments"
          className="uv-btn-primary h-11 w-fit touch-manipulation"
        >
          {t("portal.allBranches")}
        </Link>
        <Link href="/clinic" className="text-sm underline underline-offset-4">
          {t("portal.backToClinicDashboard")}
        </Link>
      </div>
    );
  }
  const initial = rows.map(toQueueAppointmentDto);
  const unmarked = await loadUnmarkedVisits(prisma, { clinicBranch: { clinicId: membership.clinicId } }, { take: 200 });

  const associations = await prisma.clinicDoctorAssociation.findMany({
    where: {
      clinicId: membership.clinicId,
      status: "ACTIVE",
      ...(branchId ? { clinicBranchId: branchId } : {}),
    },
    include: {
      doctor: { select: { id: true, displayName: true, slug: true, verificationStatus: true } },
      branch: { select: { id: true, name: true } },
    },
    orderBy: { createdAt: "asc" },
  });

  const bookingPlaces: BookingPlace[] = associations
    .filter((a) => a.doctor.verificationStatus === "APPROVED")
    .map((a) => ({
      key: a.id,
      label: a.branch.name,
      doctorProfileId: a.doctorProfileId,
      doctorSlug: a.doctor.slug,
      doctorName: a.doctor.displayName ?? a.doctor.slug,
      associationId: a.id,
    }));

  const walkInTargets = associations.map((a) => ({
    kind: "association" as const,
    id: a.id,
    doctorProfileId: a.doctorProfileId,
    label: `${a.doctor.displayName ?? a.doctor.slug}, ${a.branch.name}`,
  }));

  return (
    <div className="flex flex-col gap-8">
      <div className="uv-fade-up flex flex-col gap-2">
        <p className="uv-label">
          {membership.clinic.name}
        </p>
        <h1 className="font-heading text-4xl font-semibold tracking-tight">
          {t("portal.opdQueue")}
        </h1>
        <p className="text-muted-foreground">
          {t("portal.opdQueueSupport")}
        </p>
      </div>

      <WaitStatsStrip scope={{ clinicId: membership.clinicId }} />

      <form className="flex flex-wrap items-end gap-3 text-sm">
        <label className="flex flex-col gap-1">
          {t("portal.dateIst")}
          <DateField name="date" defaultValue={date} aria-label="Date" className="w-44" />
        </label>
        <label className="flex flex-col gap-1">
          {t("portal.branch")}
          <select
            className="uv-input h-10"
            name="branchId"
            defaultValue={branchId ?? ""}
          >
            <option value="">{t("portal.allBranches")}</option>
            {membership.clinic.branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" className="uv-btn-secondary h-10">
          {t("portal.apply")}
        </button>
        <BookForPatient places={bookingPlaces} defaultDate={date} showDoctor />
      </form>

      <UnmarkedVisitsPanel {...unmarked} showDoctor />

      <QueueBoard
        initial={initial}
        date={date}
        walkInTargets={walkInTargets}
        mode="clinic"
        today={todayIstDateString()}
      />

      <div className="flex flex-wrap gap-3">
        {membership.clinic.branches.map((b) => (
          <Link
            key={b.id}
            href={`/lobby/${membership.clinic.slug}/${b.slug}`}
            className="uv-btn-secondary h-10"
            target="_blank"
            rel="noreferrer"
          >
            {t("portal.lobby", { name: b.name })}
          </Link>
        ))}
        <Link href="/clinic" className="uv-btn-ghost h-10 w-fit">
          {t("portal.backToClinicDashboard")}
        </Link>
      </div>
    </div>
  );
}

export default function ClinicAppointmentsPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string; branchId?: string }>;
}) {
  return (
    <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}>
        <Content searchParams={searchParams} />
      </Suspense>
  );
}
