import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CalendarCheck, Eye, IndianRupee, Star, UserPlus, Users, UserX, ArrowRight, CheckCircle2, Circle } from "lucide-react";
import { prisma } from "@docbook/database";
import { doctorInsights } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { PageHeader } from "@/components/ui/page-header";
import { MiniBars, ScoreRing, StatCard, inr } from "@/components/engagement/stat-card";
import { DigestToggle } from "@/components/engagement/digest-toggle";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/doctor/insights");
  const [data, pref] = await Promise.all([
    doctorInsights(prisma, ctx.me.user.id).catch(() => null),
    prisma.notificationPreference.findUnique({ where: { userId: ctx.me.user.id }, select: { digestEmail: true } }),
  ]);
  if (!data) redirect("/register/doctor");
  const c = data.current;
  const todo = data.strength.items.filter((i) => !i.done).sort((a, b) => b.weight - a.weight);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">Last 30 days, compared with the 30 days before.</p>
        <DigestToggle initial={pref?.digestEmail ?? true} label="Monday summary email" />
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Bookings" value={c.bookings} change={data.change.bookings} icon={CalendarCheck} hint={`${c.seen} seen`} />
        <StatCard label="Patients" value={c.patients} change={data.change.patients} icon={Users} hint={`${c.newPatients} new · ${c.returningPatients} returning`} />
        <StatCard label="Earnings (net)" value={inr(c.netPaise)} change={data.change.netPaise} icon={IndianRupee} />
        <StatCard label="Profile views" value={data.views.current} change={data.change.views} icon={Eye} />
        <StatCard label="No-show rate" value={`${c.noShowRate}%`} icon={UserX} invert hint={`was ${data.previous.noShowRate}%`} />
        <StatCard label="Cancelled" value={c.cancelled} icon={UserPlus} hint={`was ${data.previous.cancelled}`} />
        <StatCard
          label="Rating"
          value={(data.rating.overall ?? data.rating.recentAvg)?.toFixed(1) ?? "—"}
          icon={Star}
          hint={`${Math.max(data.rating.count, data.rating.recentCount)} reviews${data.rating.recentCount ? ` · ${data.rating.recentCount} this month` : ""}`}
        />
        <Link href="/doctor/reviews" className="uv-panel flex flex-col justify-between gap-1.5 p-4 transition-colors hover:border-brand">
          <span className="text-xs font-medium text-muted-foreground">Reviews waiting for a reply</span>
          <span className="text-2xl font-semibold tabular-nums">{data.rating.unreplied}</span>
          <span className="inline-flex items-center gap-1 text-xs text-brand">
            Reply now <ArrowRight className="size-3" aria-hidden />
          </span>
        </Link>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <section className="uv-panel flex flex-col gap-3 p-4">
          <h2 className="text-sm font-semibold">Visits per day</h2>
          <MiniBars data={data.daily.map((d) => ({ date: d.date, value: d.count }))} label="Last 4 weeks" />
        </section>

        <section className="uv-panel flex flex-col gap-3 p-4">
          <div className="flex items-center gap-4">
            <ScoreRing value={data.strength.score} />
            <div className="flex flex-col gap-0.5">
              <h2 className="text-sm font-semibold">Profile strength</h2>
              <p className="text-xs text-muted-foreground">
                {todo.length ? "Complete profiles get more bookings." : "Your profile is complete. Nice work."}
              </p>
            </div>
          </div>
          <ul className="flex flex-col gap-1">
            {[...todo, ...data.strength.items.filter((i) => i.done)].slice(0, 6).map((i) => (
              <li key={i.key}>
                <Link
                  href={i.href}
                  className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-muted"
                >
                  {i.done ? (
                    <CheckCircle2 className="size-4 text-brand" aria-hidden />
                  ) : (
                    <Circle className="size-4 text-muted-foreground" aria-hidden />
                  )}
                  <span className={i.done ? "text-muted-foreground line-through" : ""}>{i.label}</span>
                  {!i.done ? <span className="ml-auto text-xs text-brand">+{i.weight}</span> : null}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}

export default function DoctorInsightsPage() {
  return (
    <>
      <PageHeader title="Insights" description="How your practice is doing, and what would help most." />
      <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-muted" />}>
        <Content />
      </Suspense>
    </>
  );
}
