import { Suspense } from "react";
import { redirect } from "next/navigation";
import type {
  AppointmentPaymentStatus,
  AppointmentStatus,
} from "@docbook/database";
import { prisma } from "@docbook/database";
import {
  listAdminAppointments,
  requireRoles,
  type AdminAppointmentView,
} from "@docbook/business-logic";
import { exportAllForAdmin } from "@/lib/export-all";
import { getCurrentUserContext } from "@/lib/session";
import { AdminAppointmentsTable } from "./appointments-table";

const VIEWS = new Set<AdminAppointmentView>([
  "upcoming",
  "completed",
  "cancelled",
  "noshow",
]);

const STATUSES = new Set<AppointmentStatus>([
  "HELD",
  "PENDING_CONFIRMATION",
  "CONFIRMED",
  "CHECKED_IN",
  "IN_CONSULTATION",
  "CANCELLED",
  "EXPIRED",
  "COMPLETED",
  "NO_SHOW",
]);

const PAYMENTS = new Set<AppointmentPaymentStatus>([
  "NOT_REQUIRED",
  "PENDING",
  "PAID",
  "FAILED",
  "REFUND_PENDING",
  "PARTIALLY_REFUNDED",
  "REFUNDED",
]);

function parseDate(value: string | undefined): Date | undefined {
  if (!value) return undefined;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? undefined : d;
}

const toRow = (a: Awaited<ReturnType<typeof listAdminAppointments>>["appointments"][number]) => ({
            id: a.id,
            status: a.status,
            paymentStatus: a.paymentStatus,
            startsAt: a.startsAt,
            doctorName: a.doctor.displayName ?? a.doctor.slug,
            doctorSlug: a.doctor.slug,
            patientName: a.patient.name,
            patientEmail: a.patient.email,
          });

async function Content({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/admin/appointments");
  try {
    requireRoles(ctx.roles, ["SUPER_ADMIN"]);
  } catch {
    redirect("/forbidden?reason=admin");
  }

  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q : undefined;
  const doctorId = typeof sp.doctorId === "string" ? sp.doctorId : undefined;
  const clinicId = typeof sp.clinicId === "string" ? sp.clinicId : undefined;
  const branchId = typeof sp.branchId === "string" ? sp.branchId : undefined;
  const statusParam = typeof sp.status === "string" ? sp.status : undefined;
  const status =
    statusParam && STATUSES.has(statusParam as AppointmentStatus)
      ? (statusParam as AppointmentStatus)
      : undefined;
  const viewParam = typeof sp.view === "string" ? sp.view : undefined;
  const view =
    viewParam && VIEWS.has(viewParam as AdminAppointmentView)
      ? (viewParam as AdminAppointmentView)
      : undefined;
  const paymentParam = typeof sp.payment === "string" ? sp.payment : undefined;
  const payment =
    paymentParam && PAYMENTS.has(paymentParam as AppointmentPaymentStatus)
      ? (paymentParam as AppointmentPaymentStatus)
      : undefined;
  const from = parseDate(typeof sp.from === "string" ? sp.from : undefined);
  const to = parseDate(typeof sp.to === "string" ? sp.to : undefined);
  const sortParam = typeof sp.sort === "string" ? sp.sort : undefined;
  const sort =
    sortParam === "startsAt" ||
    sortParam === "createdAt" ||
    sortParam === "status"
      ? sortParam
      : undefined;
  const dirParam = typeof sp.dir === "string" ? sp.dir : undefined;
  const dir = dirParam === "asc" || dirParam === "desc" ? dirParam : undefined;
  const pageRaw = Number(typeof sp.page === "string" ? sp.page : "1");
  const pageSizeRaw = Number(
    typeof sp.pageSize === "string" ? sp.pageSize : "25",
  );
  const page = Number.isFinite(pageRaw) && pageRaw > 0 ? pageRaw : 1;
  const pageSize = [10, 25, 50, 100].includes(pageSizeRaw) ? pageSizeRaw : 25;

  const filters = { q, doctorId, clinicId, branchId, status, view, payment, from, to, sort, dir } satisfies Omit<NonNullable<Parameters<typeof listAdminAppointments>[1]>, "take" | "skip">;
  const [result, doctor] = await Promise.all([
    listAdminAppointments(prisma, { ...filters, take: pageSize, skip: (page - 1) * pageSize }),
    doctorId
      ? prisma.doctorProfile.findUnique({
          where: { id: doctorId },
          select: { id: true, displayName: true, slug: true },
        })
      : Promise.resolve(null),
  ]);

  const exportAll = async () => {
    "use server";
    return exportAllForAdmin(async (take, skip) => (await listAdminAppointments(prisma, { ...filters, take, skip })).appointments.map(toRow));
  };

  return (
    <>
      <div className="uv-fade-up flex flex-col gap-2">
        <p className="uv-label">Super Admin</p>
        <h1 className="font-heading text-4xl font-semibold tracking-tight">
          Appointments
        </h1>
        <p className="text-muted-foreground">
          Recent bookings across doctors for support lookup.
        </p>
      </div>
      {doctor ? (
        <div className="uv-fade-up rounded-[12px] border border-border bg-[var(--db-brand-soft)] px-4 py-3 text-sm text-[var(--db-brand-ink)]">
          Filtered by doctor{" "}
          <span className="font-medium">
            {doctor.displayName ?? doctor.slug}
          </span>
          <span className="text-muted-foreground"> /{doctor.slug}</span>
        </div>
      ) : null}
      <section className="uv-fade-up-delay">
        <AdminAppointmentsTable
          rows={result.appointments.map(toRow)}
          exportAll={exportAll}
          total={result.total}
          page={page}
          pageSize={pageSize}
          doctorId={doctorId}
          viewCounts={result.viewCounts}
        />
      </section>
    </>
  );
}

export default function AdminAppointmentsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <Suspense
      fallback={
        <p className="min-h-[60vh] text-muted-foreground">
          Loading appointments…
        </p>
      }
    >
      <Content searchParams={searchParams} />
    </Suspense>
  );
}
