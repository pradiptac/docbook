import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  AlarmClockOff,
  CalendarClock,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  UserX,
} from "lucide-react";
import { prisma } from "@docbook/database";
import {
  attendanceDay,
  getMemberClinic,
  myAttendance,
  requireRoles,
} from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { clinicPortalGate } from "@/lib/clinic-portal";
import { PageHeader } from "@/components/ui/page-header";
import { CheckInCard } from "@/components/clinic-ops/check-in-card";
import { formatDateKey, formatIstTime } from "@/lib/format-ist";
import { DataList, type DataListColumn } from "@/components/ui/data-list/data-list";

const COLUMNS: DataListColumn[] = [
  { id: "name", header: "Name" },
  { id: "shift", header: "Shift" },
  { id: "in", header: "In" },
  { id: "out", header: "Out" },
  { id: "worked", header: "Worked (min)", align: "right" },
  { id: "status", header: "Status" },
  { id: "late", header: "Late (min)", align: "right" },
];

type SP = Promise<{ date?: string }>;
const hm = (m: number) =>
  `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
const dur = (m: number) =>
  m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`;

const STATE = {
  on_time: {
    label: "On time",
    cls: "bg-hue-mint-soft text-hue-mint",
    Icon: CheckCircle2,
  },
  late: { label: "Late", cls: "bg-hue-amber-soft text-hue-amber", Icon: Clock },
  absent: {
    label: "Absent",
    cls: "bg-hue-rose-soft text-hue-rose",
    Icon: UserX,
  },
  not_rostered: {
    label: "Not on roster",
    cls: "bg-hue-lavender-soft text-hue-lavender",
    Icon: CalendarClock,
  },
  upcoming: {
    label: "Shift later",
    cls: "bg-hue-sky-soft text-hue-sky",
    Icon: AlarmClockOff,
  },
  off: {
    label: "Off",
    cls: "bg-muted text-muted-foreground",
    Icon: AlarmClockOff,
  },
} as const;

async function Content({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/clinic/attendance");
  try {
    requireRoles(ctx.roles, ["CLINIC_OWNER", "CLINIC_STAFF", "SUPER_ADMIN"]);
  } catch {
    redirect("/forbidden");
  }
  const clinic = await getMemberClinic(prisma, ctx.me.user.id);
  const gate = clinicPortalGate({
    roles: ctx.roles,
    hasClinic: clinic != null,
    branchCount: clinic?.branches.length ?? 0,
  });
  if (gate.action === "redirect") redirect(gate.href);
  const userId = ctx.me.user.id;
  const [mine, day] = await Promise.all([
    myAttendance(prisma, userId),
    attendanceDay(prisma, userId, sp.date).catch(() => null),
  ]);
  return (
    <div className="flex flex-col gap-4">
      <CheckInCard
        shifts={mine.shifts}
        checkInAt={mine.checkInAt}
        checkOutAt={mine.checkOutAt}
      />
      {day ? (
        <section className="flex flex-col gap-3" aria-labelledby="team-day">
          <div className="flex flex-wrap items-center gap-2">
            <h2 id="team-day" className="mr-auto text-base font-semibold">
              Team on {formatDateKey(day.date)}
              {day.date === day.today ? " (today)" : ""}
            </h2>
            <Link
              href={`/clinic/attendance?date=${day.prev}`}
              className="uv-btn-ghost inline-flex h-9 items-center gap-1 px-3 text-sm"
            >
              <ChevronLeft className="size-4" aria-hidden />
              Previous day
            </Link>
            {day.next ? (
              <Link
                href={
                  day.next === day.today
                    ? "/clinic/attendance"
                    : `/clinic/attendance?date=${day.next}`
                }
                className="uv-btn-ghost inline-flex h-9 items-center gap-1 px-3 text-sm"
              >
                Next day
                <ChevronRight className="size-4" aria-hidden />
              </Link>
            ) : null}
          </div>
          <div className="flex flex-wrap gap-2">
            {(
              [
                ["on_time", day.summary.onTime],
                ["late", day.summary.late],
                ["absent", day.summary.absent],
                ["not_rostered", day.summary.notRostered],
                ["upcoming", day.summary.upcoming],
              ] as const
            )
              .filter(([, n]) => n > 0)
              .map(([k, n]) => {
                const s = STATE[k];
                return (
                  <span
                    key={k}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ${s.cls}`}
                  >
                    <s.Icon className="size-3.5" aria-hidden />
                    {s.label} · {n}
                  </span>
                );
              })}
          </div>
          {day.people.length ? (
            <DataList
              listId="clinic-attendance"
              label="Team attendance"
              columns={COLUMNS}
              cardsClassName="flex flex-col gap-2"
              rows={day.people.map((p) => {
                const s = STATE[p.state];
                return {
                  id: p.userId,
                  cells: {
                    name: { v: p.name },
                    shift: { v: p.shifts.map((x) => `${hm(x.startMin)}–${hm(x.endMin)}`).join(", ") || "No shift" },
                    in: { v: p.checkInAt ? formatIstTime(p.checkInAt) : null, sort: p.checkInAt },
                    out: { v: p.checkOutAt ? formatIstTime(p.checkOutAt) : null, sort: p.checkOutAt },
                    worked: { v: p.workedMin || null, node: p.workedMin ? dur(p.workedMin) : undefined },
                    status: { v: s.label },
                    late: { v: p.state === "late" ? p.lateMin : null },
                  },
                  card: (
                    <div className="uv-panel flex flex-wrap items-center gap-3 p-3">
                      <span className={`grid size-9 shrink-0 place-items-center rounded-xl ${s.cls}`}>
                        <s.Icon className="size-4" aria-hidden />
                      </span>
                      <span className="flex min-w-40 flex-1 flex-col">
                        <span className="text-sm font-medium">{p.name}</span>
                        <span className="text-xs text-muted-foreground">
                          {p.shifts.length ? `Shift ${p.shifts.map((x) => `${hm(x.startMin)}–${hm(x.endMin)}`).join(", ")}` : "No shift"}
                        </span>
                      </span>
                      <span className="flex flex-col text-right text-xs tabular-nums text-muted-foreground">
                        <span>
                          {p.checkInAt ? `In ${formatIstTime(p.checkInAt)}` : "Not checked in"}
                          {p.checkOutAt ? ` · out ${formatIstTime(p.checkOutAt)}` : ""}
                        </span>
                        {p.workedMin ? <span>{dur(p.workedMin)} worked</span> : null}
                      </span>
                      <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${s.cls}`}>
                        {s.label}
                        {p.state === "late" ? ` · ${p.lateMin} min` : ""}
                      </span>
                    </div>
                  ),
                };
              })}
            />
          ) : (
            <p className="uv-panel p-4 text-sm text-muted-foreground">
              Nobody was rostered or checked in that day.
            </p>
          )}
          {day.offCount ? (
            <p className="text-xs text-muted-foreground">
              {day.offCount} more off that day.
            </p>
          ) : null}
          <p className="text-xs text-muted-foreground">
            Late means checked in more than 10 minutes after the shift began.
            Shifts come from the{" "}
            <Link
              href="/clinic/roster"
              className="font-medium text-brand hover:underline"
            >
              roster
            </Link>
            .
          </p>
        </section>
      ) : null}
    </div>
  );
}

export default function AttendancePage({ searchParams }: { searchParams: SP }) {
  return (
    <>
      <PageHeader
        title="Attendance"
        description="Check in when you arrive and out when you leave. The owner sees the team against the roster."
      />
      <Suspense
        fallback={<div className="h-48 animate-pulse rounded-2xl bg-muted" />}
      >
        <Content searchParams={searchParams} />
      </Suspense>
    </>
  );
}
