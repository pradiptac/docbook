import { Suspense } from "react";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import { listAdminAppointments, requireRoles } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { PageShell } from "@/components/layout/page-shell";
import { AdminNav } from "../admin-nav";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/admin/appointments");
  try {
    requireRoles(ctx.roles, ["SUPER_ADMIN"]);
  } catch {
    redirect("/login?next=/admin/appointments");
  }

  const appointments = await listAdminAppointments(prisma);

  return (
    <>
      <div className="uv-fade-up flex flex-col gap-2">
        <p className="text-sm font-medium tracking-wide text-primary uppercase">
          Super Admin
        </p>
        <h1 className="font-heading text-4xl font-semibold tracking-tight">
          Appointments
        </h1>
        <p className="text-muted-foreground">
          Recent bookings across doctors for support lookup.
        </p>
      </div>
      <AdminNav current="/admin/appointments" />
      <section className="uv-fade-up-delay flex flex-col gap-2">
        {appointments.length === 0 ? (
          <p className="text-sm text-muted-foreground">No appointments yet.</p>
        ) : (
          appointments.map((a) => (
            <article key={a.id} className="uv-panel p-4 text-sm">
              <p className="font-medium">
                {a.doctor.displayName} · {a.status}
              </p>
              <p className="text-muted-foreground">
                Patient: {a.patient.name} &lt;{a.patient.email}&gt;
                {" · "}
                {new Date(a.startsAt).toLocaleString("en-IN")}
                {" · payment "}
                {a.paymentStatus}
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
    <PageShell>
      <Suspense
        fallback={
          <p className="text-muted-foreground">Loading appointments…</p>
        }
      >
        <Content />
      </Suspense>
    </PageShell>
  );
}
