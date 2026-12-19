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
import { PatientPage as PageShell } from "@/components/layout/patient-page";
import { TelemedicineBookingsPanel } from "@/components/telemedicine/telemedicine-bookings-panel";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/patient/telemedicine");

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

  const rows = await listPatientAppointments(prisma, ctx.me.user.id, {
    modality: "TELEMEDICINE",
    take: 100,
  });
  const bookings = rows.map(toAppointmentDto);

  return (
    <div className="flex flex-col gap-5 sm:gap-8">
      <div className="uv-fade-up flex flex-col gap-1 sm:gap-2">
        <h1 className="hidden font-heading text-4xl font-semibold tracking-tight md:block">
          Telemedicine
        </h1>
        <p className="text-sm text-muted-foreground sm:text-base">
          Your video consult bookings — schedule, doctor, and join details.
        </p>
      </div>

      <div className="flex flex-wrap gap-3 text-sm">
        <Link
          href="/patient/appointments"
          className="font-medium text-primary underline-offset-4 hover:underline"
        >
          All visits
        </Link>
        <Link
          href="/search"
          className="font-medium text-primary underline-offset-4 hover:underline"
        >
          Book a consult
        </Link>
      </div>

      <div className="uv-fade-up-delay">
        <TelemedicineBookingsPanel perspective="patient" rows={bookings} />
      </div>
    </div>
  );
}

export default function PatientTelemedicinePage() {
  return (
    <div className="flex min-h-full flex-1 flex-col bg-[#F6F7F8]">
      <PageShell width="xl" chrome="app">
        <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}>
          <Content />
        </Suspense>
      </PageShell>
    </div>
  );
}
