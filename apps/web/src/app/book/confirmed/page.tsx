import type { Metadata } from "next";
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
import { MedicalMotion } from "@/components/illustrations/medical-motion";
import { StatusBadge } from "@/components/ui/status-badge";
import { CalendarCheck, Clock3 } from "lucide-react";

export const metadata: Metadata = { title: "Booking confirmed", robots: { index: false, follow: false } };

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

  const place = appointment.practiceLocation
    ? `${appointment.practiceLocation.name}, ${appointment.practiceLocation.city}`
    : appointment.clinicBranch
      ? `${appointment.clinicBranch.name}, ${appointment.clinicBranch.city}`
      : null;

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-5">
      <div className="uv-fade-up flex items-start gap-4">
        <span
          aria-hidden
          className={
            awaitingPayment
              ? "inline-flex size-12 shrink-0 items-center justify-center rounded-full bg-info-soft text-info"
              : "inline-flex size-12 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand-ink"
          }
        >
          {awaitingPayment ? <Clock3 className="size-6" /> : <CalendarCheck className="size-6" />}
        </span>
        <div className="flex min-w-0 flex-col gap-1">
          <p className="text-xs font-medium text-muted-foreground">
            {awaitingPayment ? "Slot held" : "Booking confirmed"}
          </p>
          <h1 className="font-heading text-2xl font-semibold tracking-tight sm:text-3xl">
            {awaitingPayment ? "Almost there" : "You\u2019re all set"}
          </h1>
          <p className="text-sm text-muted-foreground">
            {appointment.doctor.displayName}, {formatIst(appointment.startsAt)}
          </p>
        </div>
        <MedicalMotion name="calendarBook" className="ml-auto hidden w-36 shrink-0 sm:block" />
      </div>

      <section className="uv-fade-up-delay uv-panel flex flex-col p-0 text-sm">
        <dl className="divide-y divide-border">
          <div className="flex items-center justify-between gap-3 px-4 py-3">
            <dt className="text-muted-foreground">Status</dt>
            <dd>
              <StatusBadge status={appointment.status} />
            </dd>
          </div>
          {appointment.familyMember ? (
            <div className="flex items-center justify-between gap-3 px-4 py-3">
              <dt className="text-muted-foreground">Patient</dt>
              <dd className="text-right font-medium">{appointment.familyMember.fullName}</dd>
            </div>
          ) : null}
          {place ? (
            <div className="flex items-center justify-between gap-3 px-4 py-3">
              <dt className="text-muted-foreground">Where</dt>
              <dd className="text-right font-medium">{place}</dd>
            </div>
          ) : null}
          {appointment.feePaise != null ? (
            <div className="flex items-center justify-between gap-3 px-4 py-3">
              <dt className="text-muted-foreground">Fee</dt>
              <dd className="text-right font-medium">
                ₹{(appointment.feePaise / 100).toFixed(0)}
                {paymentStatus === "PAID"
                  ? " \u00b7 Paid online"
                  : paymentStatus === "NOT_REQUIRED"
                    ? " \u00b7 Pay at the clinic"
                    : null}
              </dd>
            </div>
          ) : null}
        </dl>
        {change && change.policy.patientCanCancel && fullUntil && change.options.paidPaise > 0 ? (
          <p className="border-t border-border px-4 py-3 text-muted-foreground">
            {t("engage.vcFreeUntil", { when: fullUntil })}
          </p>
        ) : null}
        {awaitingPayment ? (
          <div className="m-3 mt-0 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-warning-soft px-3 py-2.5 text-warning">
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

      <div className="uv-fade-up-delay-2 flex flex-wrap gap-2">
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
