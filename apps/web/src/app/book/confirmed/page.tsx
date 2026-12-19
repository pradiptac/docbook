import { Suspense } from "react";
import Link from "next/link";
import { getTranslator } from "@/lib/i18n/server-t";
import { notFound, redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import {
  getAppointmentForPatient,
  visitChangeInfo,
  requireRoles,
  toAppointmentDto,
} from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { PageShell } from "@/components/layout/page-shell";
import { StatusBadge } from "@/components/ui/status-badge";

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
    redirect("/forbidden");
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
  const row = await getAppointmentForPatient(prisma, ctx.me.user.id, id).catch(
    () => null,
  );
  if (!row) notFound();
  const appointment = toAppointmentDto(row);
  const paymentStatus = appointment.paymentStatus;
  const pendingPayment =
    paymentStatus === "PENDING"
      ? await prisma.payment
          .findFirst({
            where: {
              appointmentId: appointment.id,
              payerUserId: ctx.me.user.id,
              status: { in: ["CREATED", "PENDING"] },
            },
            orderBy: { createdAt: "desc" },
            select: { id: true },
          })
          .catch(() => null)
      : null;
  const awaitingPayment = paymentStatus === "PENDING";

  return (
    <div className="flex flex-col gap-8">
      <div className="uv-fade-up flex flex-col gap-2">
        <p className="uv-label">
          {awaitingPayment ? "Slot held" : "Booking confirmed"}
        </p>
        <h1 className="font-heading text-4xl font-semibold tracking-tight">
          {awaitingPayment ? "Almost there" : "You\u2019re all set"}
        </h1>
        <p className="text-muted-foreground">
          {appointment.doctor.displayName}, {formatIst(appointment.startsAt)}
        </p>
      </div>

      <section className="uv-fade-up-delay uv-panel flex flex-col gap-2 p-6 text-sm">
        <p className="flex items-center gap-2">
          Status: <StatusBadge status={appointment.status} />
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
          <p>
            Fee: ₹{(appointment.feePaise / 100).toFixed(0)}
            {paymentStatus === "PAID"
              ? " \u00b7 Paid online"
              : paymentStatus === "NOT_REQUIRED"
                ? " \u00b7 Pay at the clinic"
                : null}
          </p>
        ) : null}
        {awaitingPayment ? (
          <div className="mt-1 flex flex-wrap items-center gap-3 rounded-lg bg-warning-soft px-3 py-2">
            <span>Payment pending — finish paying to keep this slot.</span>
            {pendingPayment ? (
              <Link
                href={`/pay/${encodeURIComponent(pendingPayment.id)}`}
                className="uv-btn-primary h-9"
              >
                Pay now
              </Link>
            ) : null}
          </div>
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
