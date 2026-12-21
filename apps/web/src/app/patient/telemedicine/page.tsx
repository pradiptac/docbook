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
import { CalendarDays, FileText, Video } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";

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
    <div className="flex flex-col gap-6 sm:gap-8">
      <div className="uv-fade-up flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex min-w-0 flex-col gap-1 sm:gap-2">
          <h1 className="hidden font-heading text-4xl font-semibold tracking-tight md:block">
            Video visits
          </h1>
          <p className="max-w-2xl text-sm text-muted-foreground sm:text-base">
            Your video consults with doctors: when they are, who with, and a button to join.
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          <Link href="/search?video=1" className={buttonVariants({ variant: "brand" })}>
            <Video aria-hidden />
            Book a video consult
          </Link>
          <Link href="/patient/appointments" className={buttonVariants({ variant: "secondary" })}>
            <CalendarDays aria-hidden />
            All visits
          </Link>
        </div>
      </div>

      {bookings.length === 0 ? (
        <EmptyState
          className="uv-fade-up-delay"
          motion="videoCall"
          title="No video visits yet"
          description="See a doctor from home. Pick a doctor who offers video consults, book a time, and join from this page."
          action={
            <Link href="/search?video=1" className={buttonVariants({ variant: "brand" })}>
              Find a doctor for video
            </Link>
          }
        />
      ) : (
        <div className="uv-fade-up-delay">
          <TelemedicineBookingsPanel perspective="patient" rows={bookings} />
        </div>
      )}

      <section aria-labelledby="how-video-works" className="flex flex-col gap-3">
        <h2 id="how-video-works" className="text-sm font-semibold text-foreground">
          How a video visit works
        </h2>
        <ol className="grid gap-3 sm:grid-cols-3">
          {STEPS.map((step, i) => (
            <li key={step.title} className="flex items-start gap-3 rounded-2xl border border-border bg-card p-4">
              <span className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${step.tile}`}>
                <step.icon className="size-5" aria-hidden />
              </span>
              <div className="flex min-w-0 flex-col gap-0.5">
                <p className="text-sm font-medium text-foreground">
                  <span className="text-muted-foreground tabular-nums">{i + 1}.</span> {step.title}
                </p>
                <p className="text-[13px] leading-5 text-muted-foreground">{step.body}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}

const STEPS = [
  {
    title: "Book a time",
    body: "Choose a doctor who offers video consults and pick a free slot.",
    icon: CalendarDays,
    tile: "bg-hue-sky-soft text-hue-sky",
  },
  {
    title: "Join from here",
    body: "Once the visit is confirmed, a Join video button appears on it.",
    icon: Video,
    tile: "bg-hue-teal-soft text-hue-teal",
  },
  {
    title: "Get your prescription",
    body: "Notes and medicines from the doctor show up under Prescriptions.",
    icon: FileText,
    tile: "bg-hue-lavender-soft text-hue-lavender",
  },
] as const;

export default function PatientTelemedicinePage() {
  return (
    <PageShell width="xl" chrome="app" title="Video visits">
      <Suspense fallback={<div className="db-shimmer min-h-[40vh] rounded-3xl" aria-hidden />}>
        <Content />
      </Suspense>
    </PageShell>
  );
}
