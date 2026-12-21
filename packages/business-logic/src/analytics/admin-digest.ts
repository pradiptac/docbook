import { Prisma, type PrismaClient } from "@docbook/database";
import { getEmailProvider, type EmailProvider } from "../notifications/provider";
import { getSystemSetting } from "../settings/service";
import { notifyUser } from "../engagement/inbox";
import { istMinuteOfDay } from "../engagement/dates";
import { change, getAnalyticsReport, rangeFor } from "./traffic";
import { formatDateKey } from "../utils/date-format";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

/** A verification waiting longer than this is flagged. */
export const VERIFY_STALE_HOURS = 72;
/** A support ticket open longer than this is flagged. */
export const TICKET_STALE_HOURS = 48;

export type DigestAlertKey = "zero_searches" | "unbookable" | "verifications" | "tickets" | "failed_payments";

export type DigestAlert = {
  key: DigestAlertKey;
  title: string;
  count: number;
  detail: string | null;
  href: string;
};

export type DigestAlertInput = {
  zeroSearches: { term: string; count: number }[];
  zeroSearchTotal: number;
  zeroSearchPrev: number;
  unbookable: { name: string; slug: string }[];
  unbookableCount: number;
  pendingVerifications: number;
  staleTickets: number;
  failedPayments: number;
};

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** "+12%", "-3%", "no change" or "new" (nothing last week). */
export function fmtChange(pct: number | null): string {
  if (pct === null) return "new";
  if (pct === 0) return "no change";
  return `${pct > 0 ? "+" : ""}${pct}%`;
}

/** Alerts worth an admin's attention; an item with nothing to report is left out. */
export function digestAlerts(i: DigestAlertInput): DigestAlert[] {
  const out: DigestAlert[] = [];
  if (i.zeroSearchTotal > 0) {
    out.push({
      key: "zero_searches",
      title: `${plural(i.zeroSearchTotal, "search", "searches")} found nothing`,
      count: i.zeroSearchTotal,
      detail: [
        i.zeroSearches.length ? `Top: ${i.zeroSearches.map((s) => `${s.term} (${s.count})`).join(", ")}` : null,
        `last week ${i.zeroSearchPrev} (${fmtChange(change(i.zeroSearchTotal, i.zeroSearchPrev))})`,
      ]
        .filter(Boolean)
        .join(" · "),
      href: "/admin/analytics",
    });
  }
  if (i.unbookableCount > 0) {
    out.push({
      key: "unbookable",
      title: `${plural(i.unbookableCount, "approved doctor cannot", "approved doctors cannot")} be booked`,
      count: i.unbookableCount,
      detail: i.unbookable.length ? `No weekly hours or clinic timings: ${i.unbookable.map((d) => d.name).join(", ")}` : null,
      href: "/admin/doctors",
    });
  }
  if (i.pendingVerifications > 0) {
    out.push({
      key: "verifications",
      title: `${plural(i.pendingVerifications, "verification", "verifications")} waiting over ${VERIFY_STALE_HOURS} hours`,
      count: i.pendingVerifications,
      detail: null,
      href: "/admin/verifications",
    });
  }
  if (i.staleTickets > 0) {
    out.push({
      key: "tickets",
      title: `${plural(i.staleTickets, "support ticket", "support tickets")} open over ${TICKET_STALE_HOURS} hours`,
      count: i.staleTickets,
      detail: null,
      href: "/admin/tickets",
    });
  }
  if (i.failedPayments > 0) {
    out.push({
      key: "failed_payments",
      title: `${plural(i.failedPayments, "payment", "payments")} failed this week`,
      count: i.failedPayments,
      detail: null,
      href: "/admin/payments",
    });
  }
  return out;
}

const rupees = (paise: number) => `₹${Math.round(paise / 100).toLocaleString("en-IN")}`;

export type DigestTotals = {
  visitors: number;
  views: number;
  bookings: number;
  revenuePaise: number;
  signups: number;
};
export type DigestChange = Record<"visitors" | "views" | "bookings" | "revenue" | "signups", number | null>;

/** Plain-text email body. */
export function adminDigestText(
  d: { range: { from: string; to: string }; totals: DigestTotals; change: DigestChange; alerts: DigestAlert[] },
  appUrl: string,
): string {
  const base = appUrl.replace(/\/$/, "");
  const lines = [
    `Docbook week ${formatDateKey(d.range.from)} to ${formatDateKey(d.range.to)}`,
    "",
    "The week in numbers (change vs the week before):",
    `- Visitors: ${d.totals.visitors.toLocaleString("en-IN")} (${fmtChange(d.change.visitors)})`,
    `- Page views: ${d.totals.views.toLocaleString("en-IN")} (${fmtChange(d.change.views)})`,
    `- Bookings: ${d.totals.bookings.toLocaleString("en-IN")} (${fmtChange(d.change.bookings)})`,
    `- Revenue: ${rupees(d.totals.revenuePaise)} (${fmtChange(d.change.revenue)})`,
    `- Sign-ups: ${d.totals.signups.toLocaleString("en-IN")} (${fmtChange(d.change.signups)})`,
    "",
  ];
  if (d.alerts.length) {
    lines.push("Needs attention:");
    for (const a of d.alerts) {
      lines.push(`- ${a.title}${a.detail ? `. ${a.detail}` : ""}`);
      lines.push(`  ${base}${a.href}`);
    }
  } else {
    lines.push("Nothing needs attention this week.");
  }
  lines.push("", `Full report: ${base}/admin/analytics`);
  return lines.join("\n");
}

function zeroSearchCounts(rows: { props: Prisma.JsonValue }[]) {
  const terms = new Map<string, number>();
  let total = 0;
  for (const r of rows) {
    const pr = (r.props ?? {}) as { q?: string; results?: number };
    if (pr.results !== 0) continue;
    total += 1;
    const q = (pr.q ?? "").trim().toLowerCase();
    if (q) terms.set(q, (terms.get(q) ?? 0) + 1);
  }
  return {
    total,
    top: [...terms.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([term, count]) => ({ term, count })),
  };
}

function appUrl() {
  return (process.env.NEXT_PUBLIC_APP_URL || process.env.BETTER_AUTH_URL || "").replace(/\/$/, "");
}

/** Approved, non-demo doctors with no weekly hours and no active clinic timings. */
function unbookableWhere(): Prisma.DoctorProfileWhereInput {
  return {
    verificationStatus: "APPROVED",
    isDemo: false,
    weeklyAvailability: { equals: Prisma.AnyNull },
    associations: {
      none: { status: "ACTIVE", schedules: { some: { isActive: true, weeklyAvailability: { not: Prisma.AnyNull } } } },
    },
  };
}

/** Last 7 days for Super Admins: headline numbers, alerts and an email body. */
export async function buildAdminDigest(db: PrismaClient, now = new Date()) {
  const report = await getAnalyticsReport(db, 7, now);
  const { current: r, previous: p } = rangeFor(7, now);
  const weekStart = new Date(now.getTime() - 7 * DAY);
  const [cur, prev, unbookable, unbookableCount, staleDoctors, staleClinics, staleTickets, failedPayments] = await Promise.all([
    db.siteEvent.findMany({ where: { name: "search", day: { gte: r.from, lte: r.to } }, select: { props: true }, take: 20000 }),
    db.siteEvent.findMany({ where: { name: "search", day: { gte: p.from, lte: p.to } }, select: { props: true }, take: 20000 }),
    db.doctorProfile.findMany({
      where: unbookableWhere(),
      select: { slug: true, displayName: true, user: { select: { name: true } } },
      orderBy: { createdAt: "asc" },
      take: 5,
    }),
    db.doctorProfile.count({ where: unbookableWhere() }),
    db.doctorProfile.count({
      where: { verificationStatus: { in: ["PENDING", "UNDER_REVIEW"] }, submittedAt: { lt: new Date(now.getTime() - VERIFY_STALE_HOURS * HOUR) } },
    }),
    db.clinic.count({
      where: { verificationStatus: { in: ["PENDING", "UNDER_REVIEW"] }, submittedAt: { lt: new Date(now.getTime() - VERIFY_STALE_HOURS * HOUR) } },
    }),
    db.supportTicket.count({
      where: { status: { in: ["OPEN", "IN_PROGRESS"] }, createdAt: { lt: new Date(now.getTime() - TICKET_STALE_HOURS * HOUR) } },
    }),
    db.payment.count({ where: { status: "FAILED", createdAt: { gte: weekStart, lte: now } } }),
  ]);
  const z = zeroSearchCounts(cur);
  const zPrev = zeroSearchCounts(prev);
  const totals: DigestTotals = {
    visitors: report.totals.visitors,
    views: report.totals.views,
    bookings: report.totals.bookings,
    revenuePaise: report.totals.revenuePaise,
    signups: report.totals.signups,
  };
  const changeOut: DigestChange = {
    visitors: report.change.visitors,
    views: report.change.views,
    bookings: report.change.bookings,
    revenue: report.change.revenue,
    signups: report.change.signups,
  };
  const alerts = digestAlerts({
    zeroSearches: z.top,
    zeroSearchTotal: z.total,
    zeroSearchPrev: zPrev.total,
    unbookable: unbookable.map((d) => ({ name: d.displayName?.trim() || d.user.name, slug: d.slug })),
    unbookableCount,
    pendingVerifications: staleDoctors + staleClinics,
    staleTickets,
    failedPayments,
  });
  const range = { from: report.range.from, to: report.range.to };
  const digest = { range, totals, change: changeOut, alerts, zeroSearches: z.top };
  return {
    ...digest,
    subject: `Docbook weekly: ${totals.bookings} bookings, ${alerts.length ? plural(alerts.length, "alert", "alerts") : "no alerts"}`,
    text: adminDigestText(digest, appUrl()),
  };
}

export type AdminDigest = Awaited<ReturnType<typeof buildAdminDigest>>;

/** Comma separated extra recipients from settings (only well-formed addresses). */
export function parseDigestRecipients(raw: string | null | undefined): string[] {
  return [
    ...new Set(
      (raw ?? "")
        .split(",")
        .map((x) => x.trim().toLowerCase())
        .filter((x) => /^[^\s@,]+@[^\s@,]+\.[^\s@,]+$/.test(x)),
    ),
  ];
}

/** Monday 08:00–11:00 IST. */
export function isAdminDigestWindow(now: Date): boolean {
  const ist = new Date(now.getTime() + 5.5 * HOUR);
  const minute = istMinuteOfDay(now);
  return ist.getUTCDay() === 1 && minute >= 8 * 60 && minute < 11 * 60;
}

/** Email one admin the current digest now ("Send now to me"). */
export async function sendAdminDigestTo(db: PrismaClient, to: string, now = new Date(), email: EmailProvider = getEmailProvider()) {
  const d = await buildAdminDigest(db, now);
  await email.send({ to, subject: d.subject, text: d.text });
  return { sent: true as const, alerts: d.alerts.length };
}

/**
 * Weekly digest sweep step: Monday 8–11 am IST, to every Super Admin with an
 * email (at most once per 6 days each) plus extra recipients from settings.
 */
export async function sendAdminDigests(db: PrismaClient, now = new Date(), email: EmailProvider = getEmailProvider()) {
  if (!isAdminDigestWindow(now)) return { adminDigests: 0 };
  const on = await getSystemSetting(db, "analytics.weekly_digest");
  if (on.value === "false") return { adminDigests: 0 };

  const admins = await db.userRole.findMany({
    where: { role: "SUPER_ADMIN" },
    select: { userId: true, user: { select: { email: true } } },
  });
  const due: { userId: string; email: string | null }[] = [];
  for (const a of admins) {
    const pref = await db.notificationPreference.findUnique({ where: { userId: a.userId } });
    if (pref?.lastAdminDigestAt && now.getTime() - pref.lastAdminDigestAt.getTime() < 6 * DAY) continue;
    due.push({ userId: a.userId, email: a.user.email?.trim() || null });
  }
  if (!due.length) return { adminDigests: 0 };

  const d = await buildAdminDigest(db, now);
  const sentTo = new Set<string>();
  let sent = 0;
  for (const a of due) {
    await notifyUser(
      db,
      {
        userId: a.userId,
        kind: "summary",
        title: `This week: ${d.totals.bookings} bookings, ${d.totals.visitors} visitors`,
        body: d.alerts.length ? d.alerts.map((x) => x.title).slice(0, 3).join(" · ") : "Nothing needs attention this week",
        href: "/admin/analytics",
      },
      { now, push: false },
    ).catch(() => undefined);
    if (a.email && !sentTo.has(a.email.toLowerCase())) {
      await email.send({ to: a.email, subject: d.subject, text: d.text }).catch(() => null);
      sentTo.add(a.email.toLowerCase());
    }
    await db.notificationPreference.upsert({
      where: { userId: a.userId },
      create: { userId: a.userId, lastAdminDigestAt: now },
      update: { lastAdminDigestAt: now },
    });
    sent += 1;
  }
  // Extra recipients go out with the admins' run, so they share its once-a-week limit.
  const extra = await getSystemSetting(db, "analytics.digest_recipients");
  for (const to of parseDigestRecipients(extra.value)) {
    if (sentTo.has(to)) continue;
    await email.send({ to, subject: d.subject, text: d.text }).catch(() => null);
    sentTo.add(to);
  }
  return { adminDigests: sent };
}
