import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import {
  listDoctorAppointments,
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
  if (!ctx) redirect("/login?next=/doctor/appointments");

  try {
    requireRoles(ctx.roles, ["DOCTOR", "SUPER_ADMIN"]);
  } catch {
    redirect("/register/doctor");
  }

  const rows = await listDoctorAppointments(prisma, ctx.me.user.id);
  const appointments = rows.map(toAppointmentDto);

  return (
    <div className="flex flex-col gap-8">
      <div className="uv-fade-up flex flex-col gap-2">
        <p className="text-sm font-medium tracking-wide text-primary uppercase">
          Schedule
        </p>
        <h1 className="font-heading text-4xl font-semibold tracking-tight">
          Appointments
        </h1>
        <p className="text-muted-foreground">
          Holds and confirmed visits for your practice.
        </p>
      </div>

      {appointments.length === 0 ? (
        <p className="uv-fade-up-delay text-muted-foreground">
          No appointments yet.
        </p>
      ) : (
        <ul className="uv-fade-up-delay flex flex-col gap-4">
          {appointments.map((a) => (
            <li key={a.id} className="uv-panel flex flex-col gap-1 p-5">
              <p className="font-heading text-lg font-medium">
                {formatIst(a.startsAt)}
              </p>
              <p className="text-sm text-muted-foreground">
                {a.status}
                {a.feePaise != null
                  ? ` · ₹${(a.feePaise / 100).toFixed(0)}`
                  : ""}
              </p>
              {a.practiceLocation ? (
                <p className="text-sm text-muted-foreground">
                  {a.practiceLocation.name}
                </p>
              ) : a.clinicBranch ? (
                <p className="text-sm text-muted-foreground">
                  {a.clinicBranch.name}
                </p>
              ) : null}
            </li>
          ))}
        </ul>
      )}

      <Link href="/doctor" className="uv-btn-ghost h-10 w-fit">
        Back to dashboard
      </Link>
    </div>
  );
}

export default function DoctorAppointmentsPage() {
  return (
    <PageShell width="lg">
      <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}>
        <Content />
      </Suspense>
    </PageShell>
  );
}
