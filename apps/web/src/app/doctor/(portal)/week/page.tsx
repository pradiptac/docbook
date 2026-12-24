import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowUpRight,
  CalendarClock,
  CalendarX,
  ChevronRight,
  FileSignature,
  FileText,
  UserPlus,
  UserRoundX,
  Users,
} from "lucide-react";
import { prisma } from "@docbook/database";
import {
  practiceWeek,
  requireRoles,
  weekChange,
} from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { PageHeader } from "@/components/ui/page-header";
import { StatCard } from "@/components/engagement/stat-card";
import { formatDateKey } from "@/lib/format-ist";
import type { Hue } from "@/lib/hues";

const LOOK: Record<string, { icon: typeof Users; tone: Hue }> = {
  seen: { icon: Users, tone: "teal" },
  newPatients: { icon: UserPlus, tone: "mint" },
  rx: { icon: FileSignature, tone: "sky" },
  noShows: { icon: UserRoundX, tone: "amber" },
  cancelled: { icon: CalendarX, tone: "rose" },
  certs: { icon: FileText, tone: "lavender" },
  refOut: { icon: ArrowUpRight, tone: "peach" },
  refIn: { icon: ArrowDownLeft, tone: "sky" },
};

const WD = (iso: string) =>
  new Intl.DateTimeFormat("en-IN", {
    weekday: "short",
    timeZone: "UTC",
  }).format(new Date(`${iso}T00:00:00Z`));

function DayBars({
  days,
  tone,
}: {
  days: Array<{ date: string; n: number }>;
  tone: string;
}) {
  const max = Math.max(1, ...days.map((d) => d.n));
  return (
    <div className="grid grid-cols-7 items-end gap-1.5">
      {days.map((d) => (
        <div key={d.date} className="flex flex-col items-center gap-1">
          <span className="text-xs font-medium tabular-nums">{d.n}</span>
          <div className="flex h-24 w-full items-end">
            <div
              className={`w-full rounded-t-md ${tone}`}
              style={{
                height: `${Math.max(d.n ? 8 : 3, (d.n / max) * 100)}%`,
                opacity: d.n ? 1 : 0.3,
              }}
            />
          </div>
          <span className="text-[11px] text-muted-foreground">
            {WD(d.date)}
          </span>
          <span className="text-[10px] text-muted-foreground tabular-nums">
            {d.date.slice(8, 10)}/{d.date.slice(5, 7)}
          </span>
        </div>
      ))}
    </div>
  );
}

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/doctor/week");
  try {
    requireRoles(ctx.roles, ["DOCTOR"]);
  } catch {
    redirect("/forbidden");
  }
  const w = await practiceWeek(prisma, ctx.me.user.id);
  const shown = w.stats.filter(
    (s) =>
      ["seen", "newPatients", "rx", "noShows"].includes(s.key) ||
      s.value ||
      s.previous,
  );
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted-foreground">
        {formatDateKey(w.from)} to {formatDateKey(w.to)}, compared with the 7
        days before.
      </p>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {shown.map((s) => {
          const look = LOOK[s.key]!;
          const card = (
            <StatCard
              label={s.label}
              value={s.value}
              hint={weekChange(s.value, s.previous)}
              icon={look.icon}
              tone={look.tone}
            />
          );
          return s.href ? (
            <Link
              key={s.key}
              href={s.href}
              className="rounded-2xl transition-shadow hover:shadow-md"
            >
              {card}
            </Link>
          ) : (
            <div key={s.key}>{card}</div>
          );
        })}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="uv-panel flex flex-col gap-3 p-4">
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <Users className="size-4 text-hue-teal" aria-hidden />
            Patients seen each day
          </h2>
          <DayBars
            days={w.daily.map((d) => ({ date: d.date, n: d.seen }))}
            tone="bg-hue-teal"
          />
          {w.busiest ? (
            <p className="text-xs text-muted-foreground">
              Busiest: {formatDateKey(w.busiest.date)} with {w.busiest.seen}{" "}
              patients
            </p>
          ) : null}
        </section>
        <section className="uv-panel flex flex-col gap-3 p-4">
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <CalendarClock className="size-4 text-hue-sky" aria-hidden />
            Booked for the coming week · {w.ahead.booked}
          </h2>
          <DayBars
            days={w.ahead.days.map((d) => ({ date: d.date, n: d.booked }))}
            tone="bg-hue-sky"
          />
          <Link
            href="/doctor/prep?day=tomorrow"
            className="w-fit text-xs font-medium text-brand hover:underline"
          >
            Prepare for tomorrow
          </Link>
        </section>
      </div>

      <section className="uv-panel flex flex-col gap-3 p-4">
        <h2 className="flex items-center gap-2 text-sm font-semibold">
          <AlertCircle className="size-4 text-hue-amber" aria-hidden />
          Needs you
        </h2>
        {w.attention.length ? (
          <ul className="grid gap-2 sm:grid-cols-2">
            {w.attention.map((a) => (
              <li key={a.key}>
                <Link
                  href={a.href}
                  className="flex items-center gap-3 rounded-xl border border-border px-3 py-2.5 transition-colors hover:border-brand"
                >
                  <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-hue-amber-soft text-sm font-semibold tabular-nums text-hue-amber">
                    {a.count}
                  </span>
                  <span className="flex-1 text-sm">{a.label}</span>
                  <ChevronRight
                    className="size-4 text-muted-foreground"
                    aria-hidden
                  />
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">
            Nothing waiting. Nice work.
          </p>
        )}
      </section>
    </div>
  );
}

export default function DoctorWeekPage() {
  return (
    <>
      <PageHeader
        title="Your week"
        description="The last 7 days in your practice, what needs you, and what's booked ahead. Also sent every Monday morning."
      />
      <Suspense
        fallback={<div className="h-64 animate-pulse rounded-2xl bg-muted" />}
      >
        <Content />
      </Suspense>
    </>
  );
}
