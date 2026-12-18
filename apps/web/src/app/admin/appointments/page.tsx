import { Suspense } from "react";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import { listAdminAppointments, requireRoles } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { AdminAppointmentsTable } from "./appointments-table";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/admin/appointments");
  try {
    requireRoles(ctx.roles, ["SUPER_ADMIN"]);
  } catch {
    redirect("/forbidden?reason=admin");
  }

  const appointments = await listAdminAppointments(prisma, { take: 200 });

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
      <section className="uv-fade-up-delay">
        <AdminAppointmentsTable
          rows={appointments.map((a) => ({
            id: a.id,
            status: a.status,
            paymentStatus: a.paymentStatus,
            startsAt: a.startsAt,
            doctorName: a.doctor.displayName ?? a.doctor.slug,
            doctorSlug: a.doctor.slug,
            patientName: a.patient.name,
            patientEmail: a.patient.email,
          }))}
        />
      </section>
    </>
  );
}

export default function AdminAppointmentsPage() {
  return (
    <Suspense
      fallback={
        <p className="min-h-[60vh] text-muted-foreground">
          Loading appointments…
        </p>
      }
    >
      <Content />
    </Suspense>
  );
}
