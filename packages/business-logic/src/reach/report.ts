import type { PrismaClient } from "@docbook/database";
import { getEmailProvider, type EmailProvider } from "../notifications/provider";
import { channelEnabled, notifyUser } from "../engagement/inbox";
import { appLink } from "../engagement/whatsapp";
import { utcToIstParts } from "../appointments/time";

/** YYYY-MM of the IST month before `now`. */
export function previousIstMonth(now = new Date()): { month: string; start: Date; end: Date } {
  const p = utcToIstParts(now);
  const y = p.month === 1 ? p.year - 1 : p.year;
  const m = p.month === 1 ? 12 : p.month - 1;
  const month = `${y}-${String(m).padStart(2, "0")}`;
  return { month, start: new Date(Date.UTC(y, m - 1, 1)), end: new Date(Date.UTC(p.year, p.month - 1, 1)) };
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
    const doctor = await db.doctorProfile.findUnique({ where: { id }, select: { userId: true, displayName: true, user: { select: { name: true, email: true } } } });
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
    const name = doctor.displayName?.trim() || doctor.user.name;
    const lines = [
      `Hello ${name},`,
      "",
      `Your listing reach for ${month}:`,
      `- Sponsored: ${(sp.impressions ?? 0).toLocaleString("en-IN")} views, ${(sp.clicks ?? 0).toLocaleString("en-IN")} profile visits`,
      `- Featured: ${(ft.impressions ?? 0).toLocaleString("en-IN")} views, ${(ft.clicks ?? 0).toLocaleString("en-IN")} profile visits`,
      ...(campaigns.length ? ["", "Your packages:"] : []),
      ...campaigns.map(
        (c) =>
          `- ${c.package.name}: ${Math.min(c.viewsDelivered, c.viewsPurchased).toLocaleString("en-IN")} of ${c.viewsPurchased.toLocaleString("en-IN")} views delivered${c.status === "COMPLETED" ? " (finished)" : ""}`,
      ),
      "",
      "Views are counted once per person per day, and visits from search robots are left out.",
      `See more: ${appLink("/doctor/reach")}`,
    ];
    if (doctor.user.email && (await channelEnabled(db, doctor.userId, "email", now))) {
      await email.send({ to: doctor.user.email, subject: `Your listing reach for ${month}`, text: lines.join("\n") }).catch(() => null);
    }
    await notifyUser(
      db,
      {
        userId: doctor.userId,
        kind: "summary",
        title: `Listing reach for ${month}`,
        body: `${((sp.impressions ?? 0) + (ft.impressions ?? 0)).toLocaleString("en-IN")} views, ${((sp.clicks ?? 0) + (ft.clicks ?? 0)).toLocaleString("en-IN")} profile visits.`,
        href: "/doctor/reach",
      },
      { now, push: false },
    );
    sent += 1;
  }
  return { reachReports: sent };
}
