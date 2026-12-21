import type { PrismaClient } from "@docbook/database";
import { appLink } from "./whatsapp";
import { AuthorizationError } from "../authz/permissions";
import { dateOnly, istDateString } from "./dates";
import { notifyUser } from "./inbox";

const DAY = 86_400_000;
const SEEN = ["CHECKED_IN", "IN_CONSULTATION", "COMPLETED"] as const;
const BOOKED = ["CONFIRMED", "CHECKED_IN", "IN_CONSULTATION", "COMPLETED", "NO_SHOW", "CANCELLED"] as const;

async function doctorFor(db: PrismaClient, userId: string) {
  const d = await db.doctorProfile.findUnique({
    where: { userId },
    select: {
      id: true,
      slug: true,
      displayName: true,
      bio: true,
      photoObjectKey: true,
      consultationFeePaise: true,
      weeklyAvailability: true,
      languages: true,
      verificationStatus: true,
      offersTelemedicine: true,
      averageRating: true,
      reviewCount: true,
      registrationNumber: true,
      user: { select: { name: true } },
      _count: { select: { specialities: true, qualifications: true, locations: true, associations: true } },
    },
  });
  if (!d) throw new AuthorizationError("DOCTOR_NOT_FOUND", "Doctor profile not found.", 404);
  return d;
}

/* ---------------- Profile views ---------------- */

/** Count one public profile view (called from a beacon on the public page). */
export async function recordProfileView(db: PrismaClient, kind: "doctor" | "clinic", slug: string, now = new Date()) {
  const row =
    kind === "doctor"
      ? await db.doctorProfile.findUnique({ where: { slug }, select: { id: true } })
      : await db.clinic.findUnique({ where: { slug }, select: { id: true } });
  if (!row) return { ok: false as const };
  const day = dateOnly(istDateString(now));
  await db.profileViewDay.upsert({
    where: { kind_profileId_day: { kind, profileId: row.id, day } },
    create: { kind, profileId: row.id, day, views: 1 },
    update: { views: { increment: 1 } },
  });
  return { ok: true as const };
}

async function viewsBetween(db: PrismaClient, kind: string, profileId: string, from: Date, to: Date) {
  const agg = await db.profileViewDay.aggregate({
    where: { kind, profileId, day: { gte: dateOnly(istDateString(from)), lt: dateOnly(istDateString(to)) } },
    _sum: { views: true },
  });
  return agg._sum.views ?? 0;
}

/* ---------------- Profile strength ---------------- */

export type StrengthItem = { key: string; label: string; done: boolean; weight: number; href: string };

export function scoreProfile(items: StrengthItem[]) {
  const total = items.reduce((s, i) => s + i.weight, 0);
  const got = items.filter((i) => i.done).reduce((s, i) => s + i.weight, 0);
  return total ? Math.round((got / total) * 100) : 0;
}

type DoctorStrengthInput = {
  photoObjectKey: string | null;
  bio: string | null;
  consultationFeePaise: number | null;
  weeklyAvailability: unknown;
  languages: string[];
  verificationStatus: string;
  _count: { specialities: number; qualifications: number; locations: number; associations: number };
};

/** The doctor's profile checklist (pure: built from an already loaded profile). */
export function doctorStrengthItems(d: DoctorStrengthInput, unrepliedReviews: number): StrengthItem[] {
  return [
    { key: "photo", label: "Add a profile photo", done: Boolean(d.photoObjectKey), weight: 15, href: "/doctor/settings" },
    { key: "bio", label: "Write a short bio (2–3 lines)", done: (d.bio?.trim().length ?? 0) >= 80, weight: 10, href: "/doctor/settings" },
    { key: "speciality", label: "Add your speciality", done: d._count.specialities > 0, weight: 10, href: "/doctor/settings" },
    { key: "qualification", label: "Add qualifications", done: d._count.qualifications > 0, weight: 10, href: "/doctor/settings" },
    { key: "fee", label: "Set your consultation fee", done: d.consultationFeePaise != null, weight: 10, href: "/doctor/settings" },
    {
      key: "where",
      label: "Add where you practise",
      done: d._count.locations + d._count.associations > 0,
      weight: 15,
      href: "/doctor/settings",
    },
    { key: "hours", label: "Set your weekly hours", done: Boolean(d.weeklyAvailability), weight: 10, href: "/doctor/settings" },
    { key: "languages", label: "List the languages you speak", done: d.languages.length > 0, weight: 5, href: "/doctor/settings" },
    { key: "verified", label: "Get your registration verified", done: d.verificationStatus === "APPROVED", weight: 10, href: "/doctor/settings" },
    { key: "replies", label: "Reply to your reviews", done: unrepliedReviews === 0, weight: 5, href: "/doctor/reviews" },
  ];
}

/** Profile strength for one doctor profile: score 0–100 and the checklist. */
export async function doctorStrength(db: PrismaClient, doctorProfileId: string) {
  const [d, unreplied] = await Promise.all([
    db.doctorProfile.findUnique({
      where: { id: doctorProfileId },
      select: {
        photoObjectKey: true,
        bio: true,
        consultationFeePaise: true,
        weeklyAvailability: true,
        languages: true,
        verificationStatus: true,
        _count: { select: { specialities: true, qualifications: true, locations: true, associations: true } },
      },
    }),
    db.doctorReview.count({ where: { doctorProfileId, replyText: null, hidden: false } }),
  ]);
  if (!d) throw new AuthorizationError("DOCTOR_NOT_FOUND", "Doctor profile not found.", 404);
  const items = doctorStrengthItems(d, unreplied);
  return { score: scoreProfile(items), items };
}

/* ---------------- Doctor insights (D5) ---------------- */

type Period = { from: Date; to: Date };

async function periodStats(db: PrismaClient, doctorProfileId: string, p: Period) {
  const rows = await db.appointment.findMany({
    where: { doctorProfileId, startsAt: { gte: p.from, lt: p.to }, status: { in: [...BOOKED] } },
    select: { patientUserId: true, familyMemberId: true, status: true },
  });
  const seen = rows.filter((r) => (SEEN as readonly string[]).includes(r.status));
  const keys = [...new Set(seen.map((r) => `${r.patientUserId}:${r.familyMemberId ?? ""}`))];
  // Returning = had a completed visit with this doctor before the period.
  let returning = 0;
  if (keys.length) {
    const prior = await db.appointment.findMany({
      where: {
        doctorProfileId,
        startsAt: { lt: p.from },
        status: "COMPLETED",
        patientUserId: { in: [...new Set(seen.map((r) => r.patientUserId))] },
      },
      select: { patientUserId: true, familyMemberId: true },
      distinct: ["patientUserId", "familyMemberId"],
    });
    const priorKeys = new Set(prior.map((r) => `${r.patientUserId}:${r.familyMemberId ?? ""}`));
    returning = keys.filter((k) => priorKeys.has(k)).length;
  }
  const noShows = rows.filter((r) => r.status === "NO_SHOW").length;
  const due = rows.filter((r) => r.status !== "CANCELLED").length;
  const earnings = await earningsBetween(db, doctorProfileId, p);
  return {
    bookings: rows.length,
    seen: seen.length,
    patients: keys.length,
    newPatients: keys.length - returning,
    returningPatients: returning,
    noShowRate: due ? Math.round((noShows / due) * 100) : 0,
    cancelled: rows.filter((r) => r.status === "CANCELLED").length,
    netPaise: earnings.netPaise,
  };
}

async function earningsBetween(db: PrismaClient, doctorProfileId: string, p: Period) {
  const pays = await db.payment.findMany({
    where: {
      purpose: "APPOINTMENT",
      status: { in: ["PAID", "PARTIALLY_REFUNDED", "REFUNDED", "REFUND_PENDING"] },
      paidAt: { gte: p.from, lt: p.to },
      appointment: { doctorProfileId },
    },
    select: {
      amountPaise: true,
      platformFeePaise: true,
      discountPaise: true,
      creditPaise: true,
      status: true,
      refunds: { where: { status: "PROCESSED" }, select: { amountPaise: true } },
    },
  });
  let gross = 0;
  let fees = 0;
  let refunds = 0;
  for (const p2 of pays) {
    // Coupons and referral credit are funded by the platform: the doctor's
    // takings count the list price unless the visit was refunded in full.
    const fullyRefunded = p2.status === "REFUNDED" || p2.status === "REFUND_PENDING";
    gross += p2.amountPaise + (fullyRefunded ? 0 : p2.discountPaise + p2.creditPaise);
    fees += p2.platformFeePaise;
    refunds += p2.refunds.reduce((s, r) => s + r.amountPaise, 0);
  }
  return { grossPaise: gross, feesPaise: fees, refundsPaise: refunds, netPaise: gross - fees - refunds, count: pays.length };
}

function pctChange(now: number, before: number): number | null {
  if (!before) return now ? null : 0;
  return Math.round(((now - before) / before) * 100);
}

export async function doctorInsights(db: PrismaClient, userId: string, now = new Date()) {
  const d = await doctorFor(db, userId);
  const cur = { from: new Date(now.getTime() - 30 * DAY), to: now };
  const prev = { from: new Date(now.getTime() - 60 * DAY), to: cur.from };
  const [a, b, viewsNow, viewsBefore, recentReviews, unreplied, daily] = await Promise.all([
    periodStats(db, d.id, cur),
    periodStats(db, d.id, prev),
    viewsBetween(db, "doctor", d.id, cur.from, new Date(now.getTime() + DAY)),
    viewsBetween(db, "doctor", d.id, prev.from, cur.from),
    db.doctorReview.aggregate({
      where: { doctorProfileId: d.id, createdAt: { gte: cur.from }, hidden: false },
      _avg: { rating: true },
      _count: true,
    }),
    db.doctorReview.count({ where: { doctorProfileId: d.id, replyText: null, hidden: false } }),
    db.appointment.findMany({
      where: { doctorProfileId: d.id, startsAt: { gte: new Date(now.getTime() - 28 * DAY), lt: now }, status: { in: [...SEEN] } },
      select: { startsAt: true },
    }),
  ]);
  // Visits per day for the last 4 weeks (IST days).
  const days: { date: string; count: number }[] = [];
  for (let i = 27; i >= 0; i--) days.push({ date: istDateString(new Date(now.getTime() - i * DAY)), count: 0 });
  const idx = new Map(days.map((x, i) => [x.date, i]));
  for (const r of daily) {
    const k = idx.get(istDateString(r.startsAt));
    if (k !== undefined) days[k]!.count += 1;
  }

  const strengthItems = doctorStrengthItems(d, unreplied);

  return {
    doctor: { slug: d.slug, name: d.displayName?.trim() || d.user.name },
    current: a,
    previous: b,
    change: {
      bookings: pctChange(a.bookings, b.bookings),
      patients: pctChange(a.patients, b.patients),
      netPaise: pctChange(a.netPaise, b.netPaise),
      views: pctChange(viewsNow, viewsBefore),
    },
    views: { current: viewsNow, previous: viewsBefore },
    rating: {
      overall: d.averageRating,
      count: d.reviewCount,
      recentAvg: recentReviews._avg?.rating ?? null,
      recentCount: typeof recentReviews._count === "number" ? recentReviews._count : 0,
      unreplied,
    },
    daily: days,
    strength: { score: scoreProfile(strengthItems), items: strengthItems },
  };
}

/* ---------------- Earnings (D8) ---------------- */

/** Longest span the earnings page breaks into months. */
export const EARNINGS_MAX_MONTHS = 24;

/**
 * Earnings by IST month. With `range` (instants; `to` exclusive) the months
 * run from the month of `from` to the month of `to`, the first and last
 * clipped to the range, and payments are only those in the range. Without
 * it, the last `months` whole months.
 */
export async function doctorEarnings(
  db: PrismaClient,
  userId: string,
  months = 6,
  now = new Date(),
  range?: { from: Date; to: Date },
) {
  const d = await doctorFor(db, userId);
  const out: { month: string; grossPaise: number; feesPaise: number; refundsPaise: number; netPaise: number; count: number }[] = [];
  const IST = 5.5 * 3600_000;
  let firstY: number, firstM: number, count: number;
  if (range) {
    const a = new Date(range.from.getTime() + IST);
    const b = new Date(range.to.getTime() - 1 + IST);
    firstY = a.getUTCFullYear();
    firstM = a.getUTCMonth();
    const span = (b.getUTCFullYear() - firstY) * 12 + (b.getUTCMonth() - firstM) + 1;
    count = Math.max(1, Math.min(EARNINGS_MAX_MONTHS, span));
  } else {
    const ist = new Date(now.getTime() + IST);
    firstY = ist.getUTCFullYear();
    firstM = ist.getUTCMonth() - (months - 1);
    count = months;
  }
  for (let i = 0; i < count; i++) {
    const m = firstM + i;
    let start = new Date(Date.UTC(firstY, m, 1) - IST);
    let end = new Date(Date.UTC(firstY, m + 1, 1) - IST);
    if (range) {
      if (start < range.from) start = range.from;
      if (end > range.to) end = range.to;
    }
    const e = await earningsBetween(db, d.id, { from: start, to: end });
    const label = new Date(Date.UTC(firstY, m, 1)).toISOString().slice(0, 7);
    out.push({ month: label, ...e });
  }
  const inRange = range
    ? {
        OR: [
          { paidAt: { gte: range.from, lt: range.to } },
          { paidAt: null, createdAt: { gte: range.from, lt: range.to } },
        ],
      }
    : {};
  const payments = await db.payment.findMany({
    where: { purpose: "APPOINTMENT", appointment: { doctorProfileId: d.id }, status: { not: "CREATED" }, ...inRange },
    orderBy: { createdAt: "desc" },
    take: range ? 1000 : 100,
    select: {
      id: true,
      amountPaise: true,
      platformFeePaise: true,
      status: true,
      paidAt: true,
      createdAt: true,
      provider: true,
      refunds: { select: { amountPaise: true, status: true } },
      appointment: {
        select: {
          id: true,
          startsAt: true,
          patient: { select: { name: true } },
          familyMember: { select: { fullName: true } },
        },
      },
      invoice: { select: { id: true, invoiceNumber: true } },
    },
  });
  return {
    months: out,
    totals: out.reduce(
      (s, m) => ({
        grossPaise: s.grossPaise + m.grossPaise,
        feesPaise: s.feesPaise + m.feesPaise,
        refundsPaise: s.refundsPaise + m.refundsPaise,
        netPaise: s.netPaise + m.netPaise,
        count: s.count + m.count,
      }),
      { grossPaise: 0, feesPaise: 0, refundsPaise: 0, netPaise: 0, count: 0 },
    ),
    payments: payments.map((p) => ({
      id: p.id,
      at: (p.paidAt ?? p.createdAt).toISOString(),
      status: p.status,
      provider: p.provider,
      amountPaise: p.amountPaise,
      feePaise: p.platformFeePaise,
      refundedPaise: p.refunds.filter((r) => r.status === "PROCESSED").reduce((s, r) => s + r.amountPaise, 0),
      patient: p.appointment?.familyMember?.fullName ?? p.appointment?.patient.name ?? "—",
      visitAt: p.appointment?.startsAt.toISOString() ?? null,
      invoiceId: p.invoice?.id ?? null,
      invoiceNumber: p.invoice?.invoiceNumber ?? null,
    })),
  };
}

/* ---------------- My patients (D4) ---------------- */

export type MyPatient = {
  key: string;
  patientUserId: string;
  familyMemberId: string | null;
  name: string;
  phone: string | null;
  visits: number;
  lastVisit: string;
  followUpDue: string | null;
  state: "due" | "overdue" | "lapsed" | "active";
  lastRecallAt: string | null;
  /** False while a reminder sent in the last 14 days is still fresh. */
  canRecall: boolean;
};

export async function listMyPatients(
  db: PrismaClient,
  userId: string,
  options: { q?: string; filter?: "all" | "due" | "overdue" | "lapsed" } = {},
  now = new Date(),
): Promise<{ patients: MyPatient[]; counts: Record<string, number> }> {
  const d = await doctorFor(db, userId);
  const rows = await db.appointment.findMany({
    where: { doctorProfileId: d.id, status: "COMPLETED" },
    orderBy: { startsAt: "desc" },
    take: 5000,
    select: {
      patientUserId: true,
      familyMemberId: true,
      startsAt: true,
      patient: { select: { name: true, phone: true } },
      familyMember: { select: { fullName: true } },
    },
  });
  const map = new Map<string, MyPatient>();
  for (const r of rows) {
    const key = `${r.patientUserId}:${r.familyMemberId ?? ""}`;
    const cur = map.get(key);
    if (cur) {
      cur.visits += 1;
      continue;
    }
    map.set(key, {
      key,
      patientUserId: r.patientUserId,
      familyMemberId: r.familyMemberId,
      name: r.familyMember?.fullName ?? r.patient.name,
      phone: r.patient.phone,
      visits: 1,
      lastVisit: r.startsAt.toISOString(),
      followUpDue: null,
      state: "active",
      lastRecallAt: null,
      canRecall: true,
    });
  }
  const [followUps, upcoming, recalls] = await Promise.all([
    db.followUp.findMany({
      where: { doctorProfileId: d.id, status: "OPEN" },
      select: { patientUserId: true, familyMemberId: true, dueDate: true },
    }),
    db.appointment.findMany({
      where: { doctorProfileId: d.id, startsAt: { gte: now }, status: { in: ["CONFIRMED", "HELD", "CHECKED_IN"] } },
      select: { patientUserId: true, familyMemberId: true },
    }),
    db.inAppNotification.findMany({
      where: { kind: "recall", href: { contains: `/book/${d.slug}` }, createdAt: { gte: new Date(now.getTime() - 180 * DAY) } },
      orderBy: { createdAt: "desc" },
      select: { userId: true, createdAt: true },
    }),
  ]);
  const booked = new Set(upcoming.map((u) => `${u.patientUserId}:${u.familyMemberId ?? ""}`));
  const today = istDateString(now);
  for (const f of followUps) {
    const p = map.get(`${f.patientUserId}:${f.familyMemberId ?? ""}`);
    if (!p) continue;
    const due = f.dueDate.toISOString().slice(0, 10);
    if (!p.followUpDue || due < p.followUpDue) p.followUpDue = due;
  }
  for (const p of map.values()) {
    const recall = recalls.find((r) => r.userId === p.patientUserId);
    p.lastRecallAt = recall?.createdAt.toISOString() ?? null;
    p.canRecall = !recall || now.getTime() - recall.createdAt.getTime() >= 14 * DAY;
    if (booked.has(p.key)) p.state = "active";
    else if (p.followUpDue && p.followUpDue < today) p.state = "overdue";
    else if (p.followUpDue) p.state = "due";
    else if (now.getTime() - new Date(p.lastVisit).getTime() > 180 * DAY) p.state = "lapsed";
  }
  let list = [...map.values()];
  const counts = {
    all: list.length,
    due: list.filter((p) => p.state === "due").length,
    overdue: list.filter((p) => p.state === "overdue").length,
    lapsed: list.filter((p) => p.state === "lapsed").length,
  };
  const q = options.q?.trim().toLowerCase();
  if (q) list = list.filter((p) => p.name.toLowerCase().includes(q) || (p.phone ?? "").includes(q));
  if (options.filter && options.filter !== "all") list = list.filter((p) => p.state === options.filter);
  list.sort((x, y) => {
    const rank = { overdue: 0, due: 1, lapsed: 2, active: 3 } as const;
    return rank[x.state] - rank[y.state] || y.lastVisit.localeCompare(x.lastVisit);
  });
  return { patients: list.slice(0, 500), counts };
}

/** "Time for your check-up" nudge to a past patient. At most once per 14 days per patient. */
export async function sendRecall(
  db: PrismaClient,
  userId: string,
  input: { patientUserId: string; familyMemberId?: string | null; message?: string | null },
  now = new Date(),
) {
  const d = await doctorFor(db, userId);
  const seen = await db.appointment.findFirst({
    where: {
      doctorProfileId: d.id,
      patientUserId: input.patientUserId,
      familyMemberId: input.familyMemberId ?? null,
      status: "COMPLETED",
    },
    select: { id: true, familyMember: { select: { fullName: true } }, patient: { select: { name: true } } },
  });
  if (!seen) throw new AuthorizationError("NOT_FOUND", "Patient not found.", 404);
  const recent = await db.inAppNotification.findFirst({
    where: {
      userId: input.patientUserId,
      kind: "recall",
      href: { contains: `/book/${d.slug}` },
      createdAt: { gte: new Date(now.getTime() - 14 * DAY) },
    },
  });
  if (recent) throw new AuthorizationError("RATE_LIMITED", "A reminder was sent in the last 2 weeks.", 429);
  const name = d.displayName?.trim() || d.user.name;
  const who = seen.familyMember?.fullName;
  const note = input.message?.trim().slice(0, 240);
  await notifyUser(
    db,
    {
      userId: input.patientUserId,
      kind: "recall",
      title: `${name} suggests a check-up${who ? ` for ${who}` : ""}`,
      body: note || "It's been a while since your last visit. Book a time that suits you.",
      href: `/book/${d.slug}`,
    },
    { now, whatsapp: { template: "follow_up", params: [name, note || "It's time for your check-up.", appLink(`/book/${d.slug}`)] } },
  );
  return { ok: true as const };
}

export type DoctorInsights = Awaited<ReturnType<typeof doctorInsights>>;
export type DoctorEarnings = Awaited<ReturnType<typeof doctorEarnings>>;
