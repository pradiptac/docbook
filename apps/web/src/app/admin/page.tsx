import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import {
  getAdminOverview,
  getQueueOverview,
  requireRoles,
} from "@docbook/business-logic";
import {
  Activity,
  AlertTriangle,
  BadgeCheck,
  Building2,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  ClipboardCheck,
  CreditCard,
  LifeBuoy,
  Repeat,
  ServerCrash,
  Stethoscope,
  Users,
} from "lucide-react";
import { getCurrentUserContext } from "@/lib/session";
import { PageHeader } from "@/components/ui/page-header";
import { hueAt } from "@/lib/hues";
import { KpiCard } from "@/components/ui/kpi-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { greetingFor, todayLongLabel } from "@/lib/greeting";
import { loadPlatformBranding } from "@/lib/platform-branding";

type Attention = {
  label: string;
  detail: string;
  count: number;
  href: string;
  icon: typeof AlertTriangle;
};

async function countFailedJobs(): Promise<number | null> {
  try {
    // An unreachable Redis must not hold up the admin home.
    const overview = await Promise.race([
      getQueueOverview(),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 2000)),
    ]);
    if (!overview) return null;
    const { enabled, queues } = overview;
    if (!enabled) return null;
    return queues.reduce((sum, q) => sum + (q.counts?.failed ?? 0), 0);
  } catch {
    return null;
  }
}

function humanizeAction(action: string): string {
  const text = action.replace(/[._:]+/g, " ").trim();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function timeAgo(date: Date): string {
  const minutes = Math.round((Date.now() - date.getTime()) / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  return `${Math.round(hours / 24)} d ago`;
}

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/admin");

  try {
    requireRoles(ctx.roles, ["SUPER_ADMIN"]);
  } catch {
    redirect("/forbidden?reason=admin");
  }

  const [overview, openTickets, failedJobs, recent] = await Promise.all([
    getAdminOverview(prisma),
    prisma.supportTicket.count({
      where: { status: { in: ["OPEN", "IN_PROGRESS"] } },
    }),
    countFailedJobs(),
    prisma.auditLog.findMany({
      orderBy: { createdAt: "desc" },
      take: 6,
      select: {
        id: true,
        action: true,
        entityType: true,
        createdAt: true,
        actor: { select: { name: true } },
      },
    }),
  ]);
  const branding = await loadPlatformBranding();
  const greeting = greetingFor(ctx.me.user.name, [branding.platformName]);

  const cards = [
    {
      label: "Pending doctors",
      value: overview.pendingDoctors,
      href: "/admin/verifications",
      icon: <ClipboardCheck />,
    },
    {
      label: "Pending clinics",
      value: overview.pendingClinics,
      href: "/admin/verifications",
      icon: <ClipboardCheck />,
    },
    {
      label: "Approved doctors",
      value: overview.approvedDoctors,
      href: "/admin/doctors",
      icon: <Stethoscope />,
    },
    {
      label: "Approved clinics",
      value: overview.approvedClinics,
      href: "/admin/clinics",
      icon: <Building2 />,
    },
    {
      label: "Active subscriptions",
      value: overview.activeSubscriptions,
      href: "/admin/subscriptions",
      icon: <Repeat />,
    },
    {
      label: "Users",
      value: overview.users,
      href: "/admin/users",
      icon: <Users />,
    },
    {
      label: "Payments today",
      value: overview.paymentsToday,
      href: "/admin/payments",
      icon: <CreditCard />,
    },
    {
      label: "Appointments today",
      value: overview.appointmentsToday,
      href: "/admin/appointments",
      icon: <CalendarDays />,
    },
  ];

  const pendingReviews = overview.pendingDoctors + overview.pendingClinics;
  const attention: Attention[] = [
    {
      label: "Profiles awaiting verification",
      detail: `${overview.pendingDoctors} doctors · ${overview.pendingClinics} clinics`,
      count: pendingReviews,
      href: "/admin/verifications",
      icon: BadgeCheck,
    },
    {
      label: "Open support tickets",
      detail: "Open or in progress",
      count: openTickets,
      href: "/admin/tickets",
      icon: LifeBuoy,
    },
    ...(failedJobs === null
      ? []
      : [
          {
            label: "Failed background jobs",
            detail: "Webhooks, email retries, hold expiry",
            count: failedJobs,
            href: "/admin/jobs",
            icon: ServerCrash,
          },
        ]),
  ];
  const needsAction = attention.filter((a) => a.count > 0);

  return (
    <>
      <PageHeader
        className="uv-fade-up"
        title={greeting}
        description={`${branding.platformName} overview · ${todayLongLabel()}`}
        actions={
          <Link href="/admin/verifications" className="uv-btn-primary h-10">
            Verifications
          </Link>
        }
      />
      <section className="uv-fade-up-delay grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        {cards.map((card, i) => (
          <Link key={card.label} href={card.href} className="block">
            <KpiCard
              label={card.label}
              value={card.value}
              icon={card.icon}
              tone={hueAt(i)}
              className="h-full transition-colors hover:bg-foreground/[.04]"
            />
          </Link>
        ))}
      </section>

      <section className="uv-fade-up-delay-2 mt-6 grid gap-4 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <AlertTriangle className="size-4 text-muted-foreground" aria-hidden />
              Needs attention
            </CardTitle>
            {needsAction.length === 0 ? (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-success">
                <CheckCircle2 className="size-3.5" aria-hidden /> All clear
              </span>
            ) : null}
          </CardHeader>
          <CardContent className="pb-3">
            <ul className="divide-y divide-border">
              {attention.map((item) => (
                <li key={item.label}>
                  <Link
                    href={item.href}
                    className="group -mx-2 flex items-center gap-3 rounded-lg px-2 py-3 transition-colors hover:bg-foreground/[.04]"
                  >
                    <span
                      className={
                        item.count > 0
                          ? "inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand-ink"
                          : "inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground"
                      }
                    >
                      <item.icon className="size-4" aria-hidden />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium text-foreground">
                        {item.label}
                      </span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {item.detail}
                      </span>
                    </span>
                    <span
                      className={
                        item.count > 0
                          ? "rounded-full bg-brand-soft px-2.5 py-0.5 text-sm font-semibold tabular-nums text-brand-ink"
                          : "px-2.5 text-sm tabular-nums text-muted-foreground"
                      }
                    >
                      {item.count}
                    </span>
                    <ChevronRight
                      className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5"
                      aria-hidden
                    />
                  </Link>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <Activity className="size-4 text-muted-foreground" aria-hidden />
              Recent activity
            </CardTitle>
            <Link
              href="/admin/audit"
              className="text-xs font-medium text-muted-foreground hover:text-foreground hover:underline"
            >
              Audit log
            </Link>
          </CardHeader>
          <CardContent className="pb-4">
            {recent.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                No activity recorded yet.
              </p>
            ) : (
              <ol className="relative ml-1.5 border-l border-border">
                {recent.map((entry) => (
                  <li key={entry.id} className="relative pb-3 pl-4 last:pb-0">
                    <span
                      aria-hidden
                      className="absolute -left-[4.5px] top-1.5 size-2 rounded-full bg-foreground/40"
                    />
                    <p className="truncate text-sm text-foreground">
                      {humanizeAction(entry.action)}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {entry.actor?.name ?? "System"} · {entry.entityType} ·{" "}
                      <time dateTime={entry.createdAt.toISOString()}>
                        {timeAgo(entry.createdAt)}
                      </time>
                    </p>
                  </li>
                ))}
              </ol>
            )}
          </CardContent>
        </Card>
      </section>
    </>
  );
}

export default function AdminPage() {
  return (
    <Suspense
        fallback={<p className="text-muted-foreground">Loading admin…</p>}
      >
        <Content />
      </Suspense>
  );
}
