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

async function PatientHomeContent() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/patient");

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

  const firstName = ctx.me.user.name.split(/\s+/)[0] ?? ctx.me.user.name;
  const upcoming = (await listPatientAppointments(prisma, ctx.me.user.id))
    .map(toAppointmentDto)
    .filter((a) => a.status === "CONFIRMED" || a.status === "HELD")
    .slice(0, 2);

  return (
    <>
      <div className="uv-fade-up flex flex-col gap-1">
        <p className="text-sm font-medium text-primary">Good to see you</p>
        <h1 className="font-heading text-3xl font-semibold tracking-tight sm:text-4xl">
          {firstName}
        </h1>
        <p className="text-sm text-muted-foreground">
          Book care in a few taps — same trusted Docbook account.
        </p>
      </div>

      <section className="uv-fade-up-delay grid grid-cols-2 gap-3">
        <Link href="/search" className="uv-tile">
          <span className="text-xs font-semibold tracking-wide text-primary uppercase">
            Discover
          </span>
          <span className="font-heading text-lg font-semibold">Find care</span>
          <span className="text-xs text-muted-foreground">
            Doctors & clinics near you
          </span>
        </Link>
        <Link href="/assistant" className="uv-tile">
          <span className="text-xs font-semibold tracking-wide text-primary uppercase">
            Assist
          </span>
          <span className="font-heading text-lg font-semibold">Ask</span>
          <span className="text-xs text-muted-foreground">
            Plain-language booking help
          </span>
        </Link>
        <Link href="/patient/appointments" className="uv-tile">
          <span className="text-xs font-semibold tracking-wide text-primary uppercase">
            Schedule
          </span>
          <span className="font-heading text-lg font-semibold">Visits</span>
          <span className="text-xs text-muted-foreground">
            Upcoming & past bookings
          </span>
        </Link>
        <Link href="/patient/family" className="uv-tile">
          <span className="text-xs font-semibold tracking-wide text-primary uppercase">
            Family
          </span>
          <span className="font-heading text-lg font-semibold">Members</span>
          <span className="text-xs text-muted-foreground">
            Book for dependents
          </span>
        </Link>
        <Link href="/patient/prescriptions" className="uv-tile">
          <span className="text-xs font-semibold tracking-wide text-primary uppercase">
            Care
          </span>
          <span className="font-heading text-lg font-semibold">Rx</span>
          <span className="text-xs text-muted-foreground">
            Your prescriptions
          </span>
        </Link>
        <Link href="/patient/reviews" className="uv-tile">
          <span className="text-xs font-semibold tracking-wide text-primary uppercase">
            Feedback
          </span>
          <span className="font-heading text-lg font-semibold">Reviews</span>
          <span className="text-xs text-muted-foreground">
            Rate completed visits
          </span>
        </Link>
        <Link href="/patient/invoices" className="uv-tile">
          <span className="text-xs font-semibold tracking-wide text-primary uppercase">
            Billing
          </span>
          <span className="font-heading text-lg font-semibold">Invoices</span>
          <span className="text-xs text-muted-foreground">
            Tax invoices &amp; PDFs
          </span>
        </Link>
        <Link href="/patient/waitlist" className="uv-tile">
          <span className="text-xs font-semibold tracking-wide text-primary uppercase">
            Availability
          </span>
          <span className="font-heading text-lg font-semibold">Waitlist</span>
          <span className="text-xs text-muted-foreground">
            Alerts when a slot opens
          </span>
        </Link>
        <Link href="/patient/abha" className="uv-tile">
          <span className="text-xs font-semibold tracking-wide text-primary uppercase">
            ABDM
          </span>
          <span className="font-heading text-lg font-semibold">ABHA</span>
          <span className="text-xs text-muted-foreground">
            Link health ID
          </span>
        </Link>
        <Link href="/patient/account" className="uv-tile">
          <span className="text-xs font-semibold tracking-wide text-primary uppercase">
            You
          </span>
          <span className="font-heading text-lg font-semibold">Account</span>
          <span className="text-xs text-muted-foreground">
            Profile & roles
          </span>
        </Link>
      </section>

      <section className="uv-fade-up-delay-2 flex flex-col gap-3">
        <div className="flex items-end justify-between gap-3">
          <h2 className="font-heading text-xl font-semibold">Next up</h2>
          <Link
            href="/patient/appointments"
            className="text-sm font-medium text-primary"
          >
            See all
          </Link>
        </div>
        {upcoming.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-white/40 px-4 py-6 text-sm text-muted-foreground">
            No upcoming visits.{" "}
            <Link href="/search" className="font-medium text-primary">
              Find a doctor
            </Link>
          </div>
        ) : (
          <ul className="uv-panel overflow-hidden p-1">
            {upcoming.map((a) => (
              <li key={a.id} className="uv-list-row px-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{a.doctor.displayName}</p>
                  <p className="text-sm text-muted-foreground">
                    {formatIst(a.startsAt)} · {a.status}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

export default function PatientHomePage() {
  return (
    <PageShell width="lg" chrome="app">
      <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}>
        <PatientHomeContent />
      </Suspense>
    </PageShell>
  );
}
