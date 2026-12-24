import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CalendarCheck, Clock } from "lucide-react";
import { prisma } from "@docbook/database";
import { prepForDay, requireRoles, visitsAtRisk } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { StatusBadge } from "@/components/ui/status-badge";
import { formatDateKey } from "@/lib/format-ist";
import { BriefPoints } from "@/components/engagement/visit-brief";

const time = (iso: string) =>
  new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(new Date(iso));

async function Content({ day }: { day: "today" | "tomorrow" }) {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/doctor/prep");
  try {
    requireRoles(ctx.roles, ["DOCTOR"]);
  } catch {
    redirect("/forbidden");
  }
  const { date, briefs } = await prepForDay(prisma, ctx.me.user.id, day);
  const doctor = await prisma.doctorProfile.findUnique({ where: { userId: ctx.me.user.id }, select: { id: true } });
  const risk = new Map(
    doctor
      ? (await visitsAtRisk(prisma, { doctorProfileId: doctor.id }, new Date(), 48).catch(() => []))
          .filter((v) => v.level !== "low")
          .map((v) => [v.appointmentId, v])
      : [],
  );
  const warn = briefs.filter((b) =>
    b.points.some((p) => p.tone === "warn"),
  ).length;
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          className="inline-flex gap-1 rounded-xl bg-muted p-1"
        >
          {(["today", "tomorrow"] as const).map((d) => (
            <Link
              key={d}
              role="tab"
              aria-selected={day === d}
              href={`/doctor/prep${d === "tomorrow" ? "?day=tomorrow" : ""}`}
              className={`inline-flex h-9 items-center rounded-lg px-3 text-sm font-medium capitalize ${
                day === d
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {d}
            </Link>
          ))}
        </div>
        <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
          <CalendarCheck className="size-4 text-hue-teal" aria-hidden />
          {formatDateKey(date)} · {briefs.length} visits
          {warn ? ` · ${warn} with something to check` : ""}
        </span>
      </div>
      {briefs.length ? (
        <ol className="flex flex-col gap-3">
          {briefs.map((b) => (
            <li
              key={b.appointmentId}
              id={b.appointmentId}
              className="uv-panel flex scroll-mt-24 flex-col gap-3 p-4 target:ring-2 target:ring-hue-amber"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-lg bg-hue-sky-soft px-2 py-1 text-xs font-semibold tabular-nums text-hue-sky">
                    <Clock className="size-3.5" aria-hidden />
                    {time(b.startsAt)}
                  </span>
                  <span className="font-semibold">{b.patient}</span>
                  <span className="text-xs text-muted-foreground">
                    {b.headline}
                  </span>
                  <StatusBadge status={b.status} />
                  {risk.get(b.appointmentId) ? (
                    <Link
                      href="/doctor/slots"
                      title={risk.get(b.appointmentId)!.reasons.join(" · ")}
                      className={`rounded-full px-2 py-0.5 text-xs font-medium ${risk.get(b.appointmentId)!.level === "high" ? "bg-hue-rose-soft text-hue-rose" : "bg-hue-amber-soft text-hue-amber"}`}
                    >
                      {risk.get(b.appointmentId)!.level === "high" ? "May not come" : "Unsure to come"}
                    </Link>
                  ) : null}
                </span>
                <Link
                  href={`/doctor/consult/${b.appointmentId}`}
                  className="uv-btn-ghost h-9 text-sm"
                >
                  Open
                </Link>
              </div>
              <BriefPoints points={b.points} />
            </li>
          ))}
        </ol>
      ) : (
        <EmptyState
          icon={<CalendarCheck aria-hidden />}
          title={`No visits ${day}`}
          description="Booked visits show up here with a short brief for each patient."
        />
      )}
    </div>
  );
}

export default async function DoctorPrepPage({
  searchParams,
}: {
  searchParams: Promise<{ day?: string }>;
}) {
  const day = (await searchParams).day === "tomorrow" ? "tomorrow" : "today";
  return (
    <>
      <PageHeader
        title="Prepare for the day"
        description="A short brief for each patient: history, check-in answers, allergies, medicines, readings and new reports."
      />
      <Suspense
        fallback={<div className="h-64 animate-pulse rounded-2xl bg-muted" />}
      >
        <Content day={day} />
      </Suspense>
    </>
  );
}
