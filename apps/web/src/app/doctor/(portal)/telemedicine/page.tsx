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
import { TelemedicineBookingsPanel } from "@/components/telemedicine/telemedicine-bookings-panel";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/doctor/telemedicine");

  try {
    requireRoles(ctx.roles, ["DOCTOR", "SUPER_ADMIN"]);
  } catch {
    redirect("/register/doctor");
  }

  const rows = await listDoctorAppointments(prisma, ctx.me.user.id, {
    modality: "TELEMEDICINE",
    take: 1000,
  });
  const bookings = rows.map(toAppointmentDto);

  return (
    <div className="flex flex-col gap-6">
      <div className="uv-fade-up flex flex-col gap-2">
        <p className="uv-label">Practice</p>
        <h1 className="font-heading text-4xl font-semibold tracking-tight">
          Telemedicine
        </h1>
        <p className="max-w-2xl text-muted-foreground">
          Video consult bookings with patient details, room status, and join
          links.
        </p>
      </div>

      <div className="flex flex-wrap gap-3 text-sm">
        <Link
          href="/doctor/appointments"
          className="font-medium text-primary underline-offset-4 hover:underline"
        >
          Day queue
        </Link>
        <Link
          href="/doctor"
          className="font-medium text-primary underline-offset-4 hover:underline"
        >
          Dashboard
        </Link>
      </div>

      <div className="uv-fade-up-delay">
        <TelemedicineBookingsPanel perspective="doctor" rows={bookings} />
      </div>
    </div>
  );
}

export default function DoctorTelemedicinePage() {
  return (
    <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}>
      <Content />
    </Suspense>
  );
}
