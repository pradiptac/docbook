import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import {
  listClinicTelemedicineAppointments,
  requireRoles,
  toAppointmentDto,
} from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { TelemedicineBookingsPanel } from "@/components/telemedicine/telemedicine-bookings-panel";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/clinic/telemedicine");

  try {
    requireRoles(ctx.roles, ["CLINIC_OWNER", "CLINIC_STAFF", "SUPER_ADMIN"]);
  } catch {
    redirect("/register/clinic");
  }

  const rows = await listClinicTelemedicineAppointments(
    prisma,
    ctx.me.user.id,
    { take: 1000 },
  );
  const bookings = rows.map(toAppointmentDto);

  return (
    <div className="flex flex-col gap-6">
      <div className="uv-fade-up flex flex-col gap-2">
        <p className="uv-label">Operations</p>
        <h1 className="font-heading text-4xl font-semibold tracking-tight">
          Telemedicine
        </h1>
        <p className="max-w-2xl text-muted-foreground">
          Branch video consult bookings — patient, doctor, fee, and join status.
        </p>
      </div>

      <div className="flex flex-wrap gap-3 text-sm">
        <Link
          href="/clinic/appointments"
          className="font-medium text-primary underline-offset-4 hover:underline"
        >
          OPD queue
        </Link>
        <Link
          href="/clinic"
          className="font-medium text-primary underline-offset-4 hover:underline"
        >
          Dashboard
        </Link>
      </div>

      <div className="uv-fade-up-delay">
        <TelemedicineBookingsPanel perspective="clinic" rows={bookings} />
      </div>
    </div>
  );
}

export default function ClinicTelemedicinePage() {
  return (
    <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}>
      <Content />
    </Suspense>
  );
}
