import { practiceWeek, weekChange } from "./weekly";
import type { PrismaClient } from "@docbook/database";
import { appLink } from "./whatsapp";
import { getEmailProvider, type EmailProvider } from "../notifications/provider";
import { channelEnabled, notifyUser } from "./inbox";
import { istDateString, istMinuteOfDay } from "./dates";
import { clinicDaySummary, inventoryAlerts } from "./clinic-ops";
import { doctorInsights } from "./insights";
import { formatDateKey, formatIstDate } from "../utils/date-format";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const rupees = (paise: number) => `₹${Math.round(paise / 100).toLocaleString("en-IN")}`;

function appUrl() {
  return (process.env.NEXT_PUBLIC_APP_URL || process.env.BETTER_AUTH_URL || "").replace(/\/$/, "");
}

/** After-visit 0–10 request, 2–48 hours after a completed visit. */
export async function sendFeedbackRequests(db: PrismaClient, now = new Date()) {
  const rows = await db.appointment.findMany({
    where: {
      status: "COMPLETED",
      npsSentAt: null,
      feedback: null,
      startsAt: { gte: new Date(now.getTime() - 48 * HOUR), lte: new Date(now.getTime() - 2 * HOUR) },
    },
    take: 200,
    select: {
      id: true,
      patientUserId: true,
      doctor: { select: { displayName: true, user: { select: { name: true } } } },
      clinicBranch: { select: { clinic: { select: { name: true } } } },
    },
  });
  let sent = 0;
  for (const a of rows) {
    const claimed = await db.appointment.updateMany({ where: { id: a.id, npsSentAt: null }, data: { npsSentAt: now } });
    if (!claimed.count) continue;
    const place = a.clinicBranch?.clinic.name ?? (a.doctor.displayName?.trim() || a.doctor.user.name);
    await notifyUser(
      db,
      {
        userId: a.patientUserId,
        kind: "feedback",
        title: `How was your visit to ${place}?`,
        body: "Two taps: tell us how likely you are to recommend them.",
        href: `/patient/feedback/${a.id}`,
      },
      { now, whatsapp: { template: "feedback_request", params: [place, appLink(`/patient/feedback/${a.id}`)] } },
    );
    sent += 1;
  }
  return { feedbackRequests: sent };
}

/** Low-stock and expiry alerts to clinic owners, once per item until it is restocked or edited. */
export async function sendInventoryAlerts(db: PrismaClient, now = new Date()) {
  const clinics = await db.inventoryItem.findMany({
    where: { alertedAt: null },
    distinct: ["clinicId"],
    select: { clinicId: true },
  });
  let alerts = 0;
  for (const { clinicId } of clinics) {
    const { low, runningOut, expiring } = await inventoryAlerts(db, clinicId, now);
    const fresh = [...low, ...runningOut, ...expiring].filter((i) => !i.alertedAt);
    if (!fresh.length) continue;
    const owners = await db.clinicMembership.findMany({ where: { clinicId, role: "OWNER" }, select: { userId: true } });
    const freshLow = low.filter((i) => !i.alertedAt);
    const freshExp = expiring.filter((i) => !i.alertedAt);
    const freshSoon = runningOut.filter((i) => !i.alertedAt);
    const parts = [
      freshLow.length ? `${freshLow.length} low on stock` : null,
      freshSoon.length ? `${freshSoon.length} running out within 10 days` : null,
      freshExp.length ? `${freshExp.length} expiring within 30 days` : null,
    ].filter(Boolean);
    const names = [...new Set(fresh.map((i) => i.name))].slice(0, 4).join(", ");
    for (const o of owners) {
      await notifyUser(
        db,
        { userId: o.userId, kind: "inventory", title: `Inventory: ${parts.join(", ")}`, body: names, href: "/clinic/inventory#reorder" },
        { now, push: false },
      );
    }
    await db.inventoryItem.updateMany({ where: { id: { in: fresh.map((i) => i.id) } }, data: { alertedAt: now } });
    alerts += 1;
  }
  return { inventoryAlerts: alerts };
}

function summaryText(s: Awaited<ReturnType<typeof clinicDaySummary>>) {
  const lines = [
    `${s.clinic.name}: today at a glance (${formatDateKey(s.date)})`,
    "",
    `Visits completed: ${s.visits} (walk-ins ${s.walkIns})`,
    `No-shows: ${s.noShows} · Cancelled: ${s.cancelled}`,
    `New bookings taken today: ${s.newBookings}`,
    `Online payments: ${rupees(s.revenuePaise)}`,
    s.reviews.count ? `New reviews: ${s.reviews.count} (avg ${s.reviews.avg?.toFixed(1)})` : "New reviews: none",
    s.nps.responses ? `Patient score (NPS): ${s.nps.score} from ${s.nps.responses} responses` : null,
  ].filter((l): l is string => l !== null);
  if (s.branches.length > 1) {
    lines.push("", "By branch:");
    for (const b of s.branches) lines.push(`- ${b.name}: ${b.visits} visits, ${b.noShows} no-shows, ${rupees(b.revenuePaise)}`);
  }
  lines.push("", `Open your dashboard: ${appUrl()}/clinic/insights`);
  return lines.join("\n");
}

/** Owner's closing-time summary, 8–10 pm IST, once a day. */
export async function sendOwnerSummaries(db: PrismaClient, now = new Date(), email: EmailProvider = getEmailProvider()) {
  const minute = istMinuteOfDay(now);
  if (minute < 20 * 60 || minute >= 22 * 60) return { ownerSummaries: 0 };
  const today = istDateString(now);
  const owners = await db.clinicMembership.findMany({
    where: { role: "OWNER", clinic: { isSandbox: false, isDemo: false } },
    select: { userId: true, clinicId: true, user: { select: { email: true } } },
  });
  let sent = 0;
  for (const o of owners) {
    const pref = await db.notificationPreference.findUnique({ where: { userId: o.userId } });
    if (pref && !pref.digestEmail) continue;
    if (pref?.lastClinicDigestAt && istDateString(pref.lastClinicDigestAt) === today) continue;
    const s = await clinicDaySummary(db, o.clinicId, today);
    if (!s.visits && !s.newBookings && !s.noShows) {
      await markDigest(db, o.userId, "clinic", now);
      continue;
    }
    await notifyUser(
      db,
      {
        userId: o.userId,
        kind: "summary",
        title: `Today: ${s.visits} visits, ${rupees(s.revenuePaise)} online`,
        body: `${s.noShows} no-shows · ${s.newBookings} new bookings${s.nps.responses ? ` · NPS ${s.nps.score}` : ""}`,
        href: "/clinic/insights",
      },
      { now, push: false },
    );
    if (o.user.email && (await channelEnabled(db, o.userId, "email", now))) {
      await email.send({ to: o.user.email, subject: `${s.clinic.name}: today's summary`, text: summaryText(s) }).catch(() => null);
    }
    await markDigest(db, o.userId, "clinic", now);
    sent += 1;
  }
  return { ownerSummaries: sent };
}

/** Doctor's weekly practice email, Monday 8–11 am IST. */
export async function sendDoctorWeekly(db: PrismaClient, now = new Date(), email: EmailProvider = getEmailProvider()) {
  const ist = new Date(now.getTime() + 5.5 * HOUR);
  const minute = istMinuteOfDay(now);
  if (ist.getUTCDay() !== 1 || minute < 8 * 60 || minute >= 11 * 60) return { doctorWeekly: 0 };
  const doctors = await db.doctorProfile.findMany({
    where: { verificationStatus: "APPROVED", isDemo: false },
    select: { userId: true, user: { select: { email: true } } },
    take: 2000,
  });
  let sent = 0;
  for (const d of doctors) {
    const pref = await db.notificationPreference.findUnique({ where: { userId: d.userId } });
    if (pref && !pref.digestEmail) continue;
    if (pref?.lastDoctorDigestAt && now.getTime() - pref.lastDoctorDigestAt.getTime() < 6 * DAY) continue;
    const ins = await doctorInsights(db, d.userId, now);
    const c = ins.current;
    const tips = ins.strength.items.filter((i) => !i.done).slice(0, 2);
    const wk = await practiceWeek(db, d.userId, now);
    const seen = wk.stats.find((x) => x.key === "seen")!;
    const fresh = wk.stats.find((x) => x.key === "newPatients")!;
    const todo = wk.attention.reduce((n, a) => n + a.count, 0);
    await notifyUser(
      db,
      {
        userId: d.userId,
        kind: "summary",
        title: `Your week: ${seen.value} patients seen (${weekChange(seen.value, seen.previous)})`,
        body: `${fresh.value} new · ${wk.ahead.booked} booked for the coming week${todo ? ` · ${todo} things need you` : ""}`,
        href: "/doctor/week",
      },
      { now, push: false },
    );
    if (d.user.email && (await channelEnabled(db, d.userId, "email", now))) {
      const text = [
        `Hello ${ins.doctor.name},`,
        "",
        `Your week in practice (${formatIstDate(`${wk.from}T12:00:00+05:30`)} to ${formatIstDate(`${wk.to}T12:00:00+05:30`)}):`,
        ...wk.stats.filter((x) => x.value || x.previous).map((x) => `- ${x.label}: ${x.value} (${weekChange(x.value, x.previous)})`),
        wk.busiest ? `- Busiest day: ${formatIstDate(`${wk.busiest.date}T12:00:00+05:30`)} with ${wk.busiest.seen} patients` : null,
        `- Booked for the coming week: ${wk.ahead.booked}`,
        ...(wk.attention.length ? ["", "Needs you:", ...wk.attention.map((a) => `- ${a.label}: ${a.count}`)] : []),
        "",
        "Last 30 days:",
        `- Online earnings (net): ${rupees(c.netPaise)} · profile views ${ins.views.current}`,
        `- Profile strength: ${ins.strength.score}%`,
        ...tips.map((t) => `- Tip: ${t.label}`),
        "",
        `See your week: ${appUrl()}/doctor/week`,
      ]
        .filter((l): l is string => l !== null)
        .join("\n");
      await email.send({ to: d.user.email, subject: "Your week in practice", text }).catch(() => null);
    }
    await markDigest(db, d.userId, "doctor", now);
    sent += 1;
  }
  return { doctorWeekly: sent };
}

async function markDigest(db: PrismaClient, userId: string, which: "doctor" | "clinic", now: Date) {
  const data = which === "doctor" ? { lastDoctorDigestAt: now } : { lastClinicDigestAt: now };
  await db.notificationPreference.upsert({ where: { userId }, create: { userId, ...data }, update: data });
}

export async function setDigestEmail(db: PrismaClient, userId: string, on: boolean) {
  await db.notificationPreference.upsert({
    where: { userId },
    create: { userId, digestEmail: on },
    update: { digestEmail: on },
  });
  return { digestEmail: on };
}
