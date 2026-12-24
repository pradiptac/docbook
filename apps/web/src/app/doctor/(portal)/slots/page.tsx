import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CalendarCheck, ShieldCheck } from "lucide-react";
import { prisma } from "@docbook/database";
import { openSlots, requireRoles, visitsAtRisk } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { OpenSlotsList, RiskList } from "@/components/engagement/slots-board";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/doctor/slots");
  try {
    requireRoles(ctx.roles, ["DOCTOR"]);
  } catch {
    redirect("/forbidden");
  }
  const doctor = await prisma.doctorProfile.findUnique({
    where: { userId: ctx.me.user.id },
    select: { id: true },
  });
  if (!doctor) redirect("/register/doctor");
  const scope = { doctorProfileId: doctor.id };
  const [risk, days] = await Promise.all([
    visitsAtRisk(prisma, scope),
    openSlots(prisma, scope),
  ]);
  const watch = risk.filter((r) => r.level !== "low" || !r.confirmed);
  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-3">
        <h2 className="flex items-center gap-2 text-sm font-semibold">
          <span className="grid size-7 place-items-center rounded-lg bg-hue-rose-soft text-hue-rose">
            <ShieldCheck className="size-4" aria-hidden />
          </span>
          Next 48 hours: who might not come
        </h2>
        {watch.length ? (
          <RiskList api="/api/v1/doctors/me" visits={watch} />
        ) : (
          <EmptyState
            icon={<ShieldCheck aria-hidden />}
            title="No visits to watch"
            description="Upcoming visits and their no-show risk appear here."
          />
        )}
      </section>
      <section className="flex flex-col gap-3">
        <h2 className="flex items-center gap-2 text-sm font-semibold">
          <span className="grid size-7 place-items-center rounded-lg bg-hue-sky-soft text-hue-sky">
            <CalendarCheck className="size-4" aria-hidden />
          </span>
          Free slots in the next 3 days
        </h2>
        {days.length ? (
          <OpenSlotsList api="/api/v1/doctors/me" days={days} />
        ) : (
          <EmptyState
            icon={<CalendarCheck aria-hidden />}
            title="No free slots"
            description="Your next 3 days are full, or no schedule is set."
          />
        )}
        <p className="text-xs text-muted-foreground">
          Nobody waiting? Send a recall campaign from the{" "}
          <Link
            href="/doctor/recall"
            className="text-primary underline-offset-2 hover:underline"
          >
            recall list
          </Link>
          .
        </p>
      </section>
    </div>
  );
}

export default function DoctorSlotsPage() {
  return (
    <>
      <PageHeader
        title="Slots & no-shows"
        description="Fill empty slots from the waitlist and ask likely no-shows to confirm. High-risk visits get one automatic reminder a few hours before."
      />
      <Suspense
        fallback={<div className="h-64 animate-pulse rounded-2xl bg-muted" />}
      >
        <Content />
      </Suspense>
    </>
  );
}
