import type { PrismaClient } from "@docbook/database";
import { getEmailProvider, type EmailProvider } from "../notifications/provider";
import { channelEnabled, notifyUser } from "../engagement/inbox";
import { appLink } from "../engagement/whatsapp";
import { utcToIstParts } from "../appointments/time";
import { LOCALE_LABELS } from "@docbook/i18n";
import { serverTranslator, userLocale } from "../users/locale";

/** YYYY-MM of the IST month before `now`. */
export function previousIstMonth(now = new Date()): { month: string; start: Date; end: Date } {
  const p = utcToIstParts(now);
  const y = p.month === 1 ? p.year - 1 : p.year;
  const m = p.month === 1 ? 12 : p.month - 1;
  const month = `${y}-${String(m).padStart(2, "0")}`;
  return { month, start: new Date(Date.UTC(y, m - 1, 1)), end: new Date(Date.UTC(p.year, p.month - 1, 1)) };
}

export type ReachReportFigures = {
  name: string;
  /** YYYY-MM */
  month: string;
  sponsored: { impressions: number; clicks: number };
  featured: { impressions: number; clicks: number };
  campaigns: Array<{ name: string; delivered: number; purchased: number; finished: boolean }>;
  link: string;
};

/** "2026-11" as a month name in the locale ("November 2026", "नवंबर 2026"). */
function monthLabel(month: string, bcp47: string): string {
  const [y, m] = month.split("-").map(Number);
  if (!y || !m) return month;
  try {
    return new Date(Date.UTC(y, m - 1, 15)).toLocaleDateString(bcp47, { month: "long", year: "numeric", timeZone: "UTC" });
  } catch {
    return month;
  }
}

/** The monthly report email and inbox note, in the doctor's language. */
export function reachReportText(f: ReachReportFigures, preferredLocale: string | null | undefined) {
  const locale = userLocale(preferredLocale);
  const tr = serverTranslator(locale);
  // Indian digit grouping with Latin digits in every language.
  const n = (v: number) => v.toLocaleString("en-IN");
  const month = monthLabel(f.month, LOCALE_LABELS[locale].bcp47);
  const subject = tr("server.reachSubject", { month });
  const lines = [
    tr("server.reachHello", { name: f.name }),
    "",
    `${subject}:`,
    `- ${tr("server.reachSponsored", { views: n(f.sponsored.impressions), visits: n(f.sponsored.clicks) })}`,
    `- ${tr("server.reachFeatured", { views: n(f.featured.impressions), visits: n(f.featured.clicks) })}`,
    ...(f.campaigns.length ? ["", tr("server.reachPackages")] : []),
    ...f.campaigns.map(
      (c) =>
        `- ${tr(c.finished ? "server.reachPackageDone" : "server.reachPackage", {
          name: c.name,
          delivered: n(c.delivered),
          purchased: n(c.purchased),
        })}`,
    ),
    "",
    tr("server.reachNote"),
    tr("server.reachMore", { url: f.link }),
  ];
  return {
    subject,
    text: lines.join("\n"),
    inboxTitle: tr("server.reachInboxTitle", { month }),
    inboxBody: tr("server.reachInboxBody", {
      views: n(f.sponsored.impressions + f.featured.impressions),
      visits: n(f.sponsored.clicks + f.featured.clicks),
    }),
  };
}

/**
 * On the 1st of each month (IST, from 9 am) every doctor who had featured or
 * sponsored reach last month gets one report by email (and an inbox note).
 */
export async function sendMonthlyReachReports(db: PrismaClient, now = new Date(), email: EmailProvider = getEmailProvider()) {
  const p = utcToIstParts(now);
  if (p.day !== 1 || p.minuteOfDay < 9 * 60) return { reachReports: 0 };
  const { month, start, end } = previousIstMonth(now);
  const stats = await db.listingStatDay.groupBy({
    by: ["doctorProfileId", "placement"],
    where: { day: { gte: start, lt: end } },
    _sum: { impressions: true, clicks: true },
  });
  const doctors = [...new Set(stats.map((s) => s.doctorProfileId))];
  let sent = 0;
  for (const id of doctors.slice(0, 2000)) {
    const done = await db.reachReportLog.findUnique({ where: { doctorProfileId_month: { doctorProfileId: id, month } } });
    if (done) continue;
    const doctor = await db.doctorProfile.findUnique({ where: { id }, select: { userId: true, displayName: true, user: { select: { name: true, email: true, preferredLocale: true } } } });
    if (!doctor) continue;
    // Claim first so two workers never send the same report.
    try {
      await db.reachReportLog.create({ data: { doctorProfileId: id, month } });
    } catch {
      continue;
    }
    const mine = stats.filter((s) => s.doctorProfileId === id);
    const pick = (placement: string) => mine.find((s) => s.placement === placement)?._sum ?? { impressions: 0, clicks: 0 };
    const sp = pick("sponsored");
    const ft = pick("featured");
    const campaigns = await db.reachCampaign.findMany({
      where: { doctorProfileId: id, status: { in: ["ACTIVE", "COMPLETED"] } },
      select: { viewsPurchased: true, viewsDelivered: true, status: true, package: { select: { name: true } } },
      orderBy: { createdAt: "desc" },
      take: 5,
    });
    const report = reachReportText(
      {
        name: doctor.displayName?.trim() || doctor.user.name,
        month,
        sponsored: { impressions: sp.impressions ?? 0, clicks: sp.clicks ?? 0 },
        featured: { impressions: ft.impressions ?? 0, clicks: ft.clicks ?? 0 },
        campaigns: campaigns.map((c) => ({
          name: c.package.name,
          delivered: Math.min(c.viewsDelivered, c.viewsPurchased),
          purchased: c.viewsPurchased,
          finished: c.status === "COMPLETED",
        })),
        link: appLink("/doctor/reach"),
      },
      doctor.user.preferredLocale,
    );
    if (doctor.user.email && (await channelEnabled(db, doctor.userId, "email", now))) {
      await email.send({ to: doctor.user.email, subject: report.subject, text: report.text }).catch(() => null);
    }
    await notifyUser(
      db,
      {
        userId: doctor.userId,
        kind: "summary",
        title: report.inboxTitle,
        body: report.inboxBody,
        href: "/doctor/reach",
      },
      { now, push: false },
    );
    sent += 1;
  }
  return { reachReports: sent };
}
