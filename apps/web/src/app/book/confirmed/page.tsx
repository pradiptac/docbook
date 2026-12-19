import { Suspense } from "react";
import Link from "next/link";
import { getTranslator } from "@/lib/i18n/server-t";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import {
  getAppointmentForPatient,
  visitChangeInfo,
  requireRoles,
  toAppointmentDto,
} from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { PageShell } from "@/components/layout/page-shell";

function formatIst(iso: string) {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    weekday: "long",
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(new Date(iso));
}

async function Content({
  searchParams,
}: {
  searchParams: Promise<{ id?: string }>;
}) {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/patient/appointments");

  try {
    requireRoles(ctx.roles, [
      "PATIENT",
      "DOCTOR",
      "CLINIC_OWNER",
      "CLINIC_STAFF",
      "SUPER_ADMIN",
    ]);
  } catch {
    redirect("/login");
  }

  const { id } = await searchParams;
  if (!id) redirect("/patient/appointments");

  const { t, locale: uiLocale } = await getTranslator();
  const locale = uiLocale === "en" ? "en-IN" : uiLocale;
  const change = await visitChangeInfo(prisma, ctx.me.user.id, id).catch(() => null);
  const fullUntil = change?.options.fullRefundUntil
    ? new Date(change.options.fullRefundUntil).toLocaleString(locale, {
        weekday: "short",
        day: "numeric",
        month: "short",
        hour: "numeric",
        minute: "2-digit",
        timeZone: "Asia/Kolkata",
      })
    : null;
  const appointment = toAppointmentDto(
    await getAppointmentForPatient(prisma, ctx.me.user.id, id),
  );

  return (
    <div className="flex flex-col gap-8">
      <div className="uv-fade-up flex flex-col gap-2">
        <p className="uv-label">
          Booking confirmed
        </p>
        <h1 className="font-heading text-4xl font-semibold tracking-tight">
          You&apos;re all set
        </h1>
        <p className="text-muted-foreground">
          {appointment.doctor.displayName}, {formatIst(appointment.startsAt)}
        </p>
      </div>

      <section className="uv-fade-up-delay uv-panel flex flex-col gap-2 p-6 text-sm">
        <p>
          Status: <strong>{appointment.status}</strong>
        </p>
        {appointment.familyMember ? (
          <p>Patient: {appointment.familyMember.fullName}</p>
        ) : null}
        {appointment.practiceLocation ? (
          <p>
            {appointment.practiceLocation.name},{" "}
            {appointment.practiceLocation.city}
          </p>
        ) : null}
        {appointment.clinicBranch ? (
          <p>
            {appointment.clinicBranch.name}, {appointment.clinicBranch.city}
          </p>
        ) : null}
        {change && change.policy.patientCanCancel && fullUntil && change.options.paidPaise > 0 ? (
          <p className="text-sm text-muted-foreground">{t("engage.vcFreeUntil", { when: fullUntil })}</p>
        ) : null}
        {appointment.feePaise != null ? (
          <p>Fee: ₹{(appointment.feePaise / 100).toFixed(0)} (pay at clinic)</p>
        ) : null}
      </section>

      <div className="uv-fade-up-delay-2 flex flex-wrap gap-3">
        <Link href="/patient/appointments" className="uv-btn-primary h-10">
          View appointments
        </Link>
        <Link href="/search" className="uv-btn-ghost h-10">
          Find more care
        </Link>
      </div>
    </div>
  );
}

export default function BookingConfirmedPage({
  searchParams,
}: {
  searchParams: Promise<{ id?: string }>;
}) {
  return (
    <PageShell width="lg" chrome="app" title="Confirmed">
      <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}>
        <Content searchParams={searchParams} />
      </Suspense>
    </PageShell>
  );
}
