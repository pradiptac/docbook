import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import {
  listPatientAppointments,
  requireRoles,
  toAppointmentDto,
} from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { PageShell } from "@/components/layout/page-shell";

function formatIst(iso: string) {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(new Date(iso));
}

async function Content() {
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

  const rows = await listPatientAppointments(prisma, ctx.me.user.id);
  const appointments = rows.map(toAppointmentDto);

  return (
    <div className="flex flex-col gap-8">
      <div className="uv-fade-up flex flex-col gap-2">
        <p className="text-sm font-medium tracking-wide text-primary uppercase">
          Your bookings
        </p>
        <h1 className="font-heading text-4xl font-semibold tracking-tight">
          Appointments
        </h1>
        <p className="text-muted-foreground">
          Holds expire in five minutes if not confirmed.
        </p>
      </div>

      {appointments.length === 0 ? (
        <p className="uv-fade-up-delay text-muted-foreground">
          No appointments yet.{" "}
          <Link href="/" className="text-primary underline-offset-4 hover:underline">
            Find a doctor
          </Link>
          .
        </p>
      ) : (
        <ul className="uv-fade-up-delay flex flex-col gap-4">
          {appointments.map((a) => (
            <li key={a.id} className="uv-panel flex flex-col gap-1 p-5">
              <p className="font-heading text-lg font-medium">
                {a.doctor.displayName}
              </p>
              <p className="text-sm text-muted-foreground">
                {formatIst(a.startsAt)} · {a.status}
                {a.feePaise != null
                  ? ` · ₹${(a.feePaise / 100).toFixed(0)}`
                  : ""}
              </p>
              {a.practiceLocation ? (
                <p className="text-sm text-muted-foreground">
                  {a.practiceLocation.name}, {a.practiceLocation.city}
                </p>
              ) : null}
            </li>
          ))}
        </ul>
      )}

      <Link href="/patient" className="uv-btn-ghost h-10 w-fit">
        Back to patient home
      </Link>
    </div>
  );
}

export default function PatientAppointmentsPage() {
  return (
    <PageShell width="lg">
      <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}>
        <Content />
      </Suspense>
    </PageShell>
  );
}
