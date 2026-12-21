import Link from "next/link";
import { CalendarClock, House, Stethoscope, Video, type LucideIcon } from "lucide-react";
import { StatusBadge } from "@/components/ui/status-badge";
import { fmtTime } from "@/lib/status";
import type { UpcomingDay } from "@/lib/upcoming-bookings";

const MODALITY_LOOK: Record<string, { label: string; icon: LucideIcon; tone: string }> = {
  TELEMEDICINE: { label: "Video", icon: Video, tone: "bg-hue-sky-soft text-hue-sky" },
  HOME_VISIT: { label: "Home visit", icon: House, tone: "bg-hue-peach-soft text-hue-peach" },
  IN_PERSON: { label: "In clinic", icon: Stethoscope, tone: "bg-hue-teal-soft text-hue-teal" },
};

/** The week ahead on a dashboard: bookings after today, one card per day. */
export function UpcomingBookingsPanel({
  data,
  href,
  showDoctor = false,
  patientBase,
  className = "",
}: {
  data: { days: UpcomingDay[]; total: number; shown: number };
  /** Where "All appointments" goes. */
  href: string;
  /** Clinic view: name the doctor on each booking. */
  showDoctor?: boolean;
  /** Patient file route, e.g. "/doctor/patients": each row links to the patient. */
  patientBase?: string;
  className?: string;
}) {
  return (
    <section className={`uv-panel flex flex-col gap-3 p-4 sm:p-5 ${className}`} aria-labelledby="upcoming-heading">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-hue-lavender-soft text-hue-lavender">
            <CalendarClock className="size-5" aria-hidden />
          </span>
          <div className="min-w-0">
            <h2 id="upcoming-heading" className="text-base font-semibold">Upcoming bookings</h2>
            <p className="text-sm text-muted-foreground">
              {data.total === 0 ? "Nothing booked for the next 7 days yet" : `${data.total} in the next 7 days`}
            </p>
          </div>
        </div>
        <Link href={href} className="text-sm font-medium text-brand">
          All appointments
        </Link>
      </div>
      {data.days.length === 0 ? (
        <p className="rounded-xl bg-muted/60 px-3 py-2.5 text-sm text-muted-foreground">
          New bookings after today will show here, so you can plan the week ahead.
        </p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-[repeat(auto-fill,minmax(22rem,1fr))]">
          {data.days.map((day) => (
            <div key={day.key} className="flex flex-col gap-1.5 rounded-xl border border-border p-3">
              <p className="flex items-center justify-between gap-2 text-sm font-semibold">
                {day.label}
                <span className="rounded-full bg-hue-lavender-soft px-2 text-xs font-medium tabular-nums text-hue-lavender">
                  {day.rows.length}
                </span>
              </p>
              <ul className="flex flex-col divide-y divide-border">
                {day.rows.map((a) => {
                  const look = MODALITY_LOOK[a.modality] ?? MODALITY_LOOK.IN_PERSON!;
                  const Icon = look.icon;
                  const who = a.familyMember?.fullName ?? a.patient?.name ?? "Patient";
                  const place = a.clinicBranch
                    ? `${a.clinicBranch.clinic.name} · ${a.clinicBranch.name}`
                    : (a.practiceLocation?.name ?? look.label);
                  const doctor = a.doctor.displayName ?? a.doctor.slug;
                  return (
                    <li key={a.id} className="flex items-center gap-2.5 py-2">
                      <span className={`inline-flex size-8 shrink-0 items-center justify-center rounded-lg ${look.tone}`} title={look.label}>
                        <Icon className="size-4" aria-hidden />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="flex min-w-0 gap-1 text-sm font-medium">
                          <span className="shrink-0 tabular-nums">{fmtTime(a.startsAt.toISOString())} ·</span>{" "}
                          {patientBase ? (
                            <Link
                              href={`${patientBase}/${encodeURIComponent(`${a.patientUserId}:${a.familyMemberId ?? ""}`)}`}
                              className="truncate underline-offset-2 hover:text-brand hover:underline"
                            >
                              {who}
                            </Link>
                          ) : (
                            <span className="truncate">{who}</span>
                          )}
                        </p>
                        <p className="truncate text-xs text-muted-foreground">
                          {showDoctor ? `${doctor} · ${look.label}` : place}
                        </p>
                      </div>
                      <StatusBadge status={a.status} className="max-sm:hidden" />
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      )}
      {data.total > data.shown ? (
        <Link href={href} className="text-sm font-medium text-brand">
          See {data.total - data.shown} more
        </Link>
      ) : null}
    </section>
  );
}
