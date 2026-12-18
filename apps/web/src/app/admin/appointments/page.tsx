import { Suspense } from "react";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import { listAdminAppointments, requireRoles } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { AppShell } from "@/components/layout/app-shell";
import { StatusBadge } from "@/components/ui/status-badge";
import { fmtDateTime, getStatusMeta } from "@/lib/status";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/admin/appointments");
  try {
    requireRoles(ctx.roles, ["SUPER_ADMIN"]);
  } catch {
    redirect("/forbidden?reason=admin");
  }

  const appointments = await listAdminAppointments(prisma);

  return (
    <>
      <div className="uv-fade-up flex flex-col gap-2">
        <p className="uv-label">
          Super Admin
        </p>
        <h1 className="font-heading text-4xl font-semibold tracking-tight">
          Appointments
        </h1>
        <p className="text-muted-foreground">
          Recent bookings across doctors for support lookup.
        </p>
      </div>
      <section className="uv-fade-up-delay flex flex-col gap-2">
        {appointments.length === 0 ? (
          <p className="text-sm text-muted-foreground">No appointments yet.</p>
        ) : (
          appointments.map((a) => (
            <article
              key={a.id}
              className="uv-panel flex flex-col gap-2 p-4 text-sm"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-medium">
                  {a.doctor.displayName} · {fmtDateTime(a.startsAt)}
                </p>
                <div className="flex flex-wrap items-center gap-1.5">
                  <StatusBadge status={a.status} />
                  <StatusBadge
                    status={a.paymentStatus}
                    label={`Payment: ${getStatusMeta(a.paymentStatus).label}`}
                  />
                </div>
              </div>
              <p className="text-muted-foreground">
                Patient: {a.patient.name} &lt;{a.patient.email}&gt;
              </p>
            </article>
          ))
        )}
      </section>
    </>
  );
}

export default function AdminAppointmentsPage() {
  return (
    <AppShell area="admin">
      <Suspense
        fallback={
          <p className="text-muted-foreground">Loading appointments…</p>
        }
      >
        <Content />
      </Suspense>
    </AppShell>
  );
}
