import type { PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { istDateString } from "./dates";
import { listDoctorPrograms } from "./programs";
import { recallList } from "./recall";

/**
 * The doctor's week in practice: the last 7 days against the 7 before,
 * a day-by-day count, what needs attention and what's booked ahead.
 */

const DAY = 86400_000;

export type WeekStat = {
  key: string;
  label: string;
  value: number;
  previous: number;
  href?: string;
};
export type WeekAttention = {
  key: string;
  label: string;
  count: number;
  href: string;
};

export type PracticeWeek = {
  doctorName: string;
  from: string;
  to: string;
  stats: WeekStat[];
  daily: Array<{ date: string; seen: number }>;
  busiest: { date: string; seen: number } | null;
  attention: WeekAttention[];
  ahead: { booked: number; days: Array<{ date: string; booked: number }> };
};

export async function practiceWeek(
  db: PrismaClient,
  doctorUserId: string,
  now = new Date(),
): Promise<PracticeWeek> {
  const doc = await db.doctorProfile.findUnique({
    where: { userId: doctorUserId },
    select: { id: true, displayName: true, user: { select: { name: true } } },
  });
  if (!doc)
    throw new AuthorizationError(
      "DOCTOR_NOT_FOUND",
      "Doctor profile not found.",
      404,
    );
  const dpid = doc.id;

  // Seven whole IST days ending yesterday, and the seven before.
  const today = istDateString(now);
  const end = new Date(`${today}T00:00:00+05:30`);
  const start = new Date(end.getTime() - 7 * DAY);
  const prevStart = new Date(start.getTime() - 7 * DAY);
  const aheadEnd = new Date(end.getTime() + 8 * DAY);

  const visits = await db.appointment.findMany({
    where: {
      doctorProfileId: dpid,
      startsAt: { gte: prevStart, lt: aheadEnd },
    },
    select: {
      startsAt: true,
      status: true,
      patientUserId: true,
      familyMemberId: true,
    },
  });
  const inRange = (d: Date, a: Date, b: Date) => d >= a && d < b;
  const key = (v: { patientUserId: string; familyMemberId: string | null }) =>
    `${v.patientUserId}:${v.familyMemberId ?? ""}`;

  async function period(a: Date, b: Date) {
    const vs = visits.filter((v) => inRange(v.startsAt, a, b));
    const seen = vs.filter((v) => v.status === "COMPLETED");
    const keys = [...new Set(seen.map(key))];
    let newPatients = 0;
    for (const k of keys) {
      const [patientUserId, fm] = k.split(":");
      const earlier = await db.appointment.count({
        where: {
          doctorProfileId: dpid,
          patientUserId,
          familyMemberId: fm || null,
          status: "COMPLETED",
          startsAt: { lt: a },
        },
      });
      if (!earlier) newPatients += 1;
    }
    const [rx, certs, refOut, refIn] = await Promise.all([
      db.prescription.count({
        where: { doctorProfileId: dpid, signedAt: { gte: a, lt: b } },
      }),
      db.medicalCertificate.count({
        where: { doctorProfileId: dpid, createdAt: { gte: a, lt: b } },
      }),
      db.doctorReferral.count({
        where: { fromDoctorProfileId: dpid, createdAt: { gte: a, lt: b } },
      }),
      db.doctorReferral.count({
        where: { toDoctorProfileId: dpid, createdAt: { gte: a, lt: b } },
      }),
    ]);
    return {
      seen: seen.length,
      newPatients,
      noShows: vs.filter((v) => v.status === "NO_SHOW").length,
      cancelled: vs.filter((v) => v.status === "CANCELLED").length,
      rx,
      certs,
      refOut,
      refIn,
    };
  }

  const [cur, prev] = [
    await period(start, end),
    await period(prevStart, start),
  ];
  const stat = (
    k: keyof typeof cur,
    label: string,
    href?: string,
  ): WeekStat => ({ key: k, label, value: cur[k], previous: prev[k], href });
  const stats = [
    stat("seen", "Patients seen", "/doctor/patients"),
    stat("newPatients", "New patients", "/doctor/patients"),
    stat("rx", "Prescriptions signed", "/doctor/prescriptions"),
    stat("noShows", "No-shows", "/doctor/appointments"),
    stat("cancelled", "Cancelled", "/doctor/appointments"),
    stat("certs", "Certificates"),
    stat("refOut", "Referrals sent", "/doctor/referrals"),
    stat("refIn", "Referrals received", "/doctor/referrals"),
  ];

  const daily = Array.from({ length: 7 }, (_, i) => {
    const a = new Date(start.getTime() + i * DAY);
    const b = new Date(a.getTime() + DAY);
    return {
      date: istDateString(a),
      seen: visits.filter(
        (v) => v.status === "COMPLETED" && inRange(v.startsAt, a, b),
      ).length,
    };
  });
  const busiest = daily.reduce<{ date: string; seen: number } | null>(
    (m, d) => (d.seen && (!m || d.seen > m.seen) ? d : m),
    null,
  );

  const aheadDays = Array.from({ length: 7 }, (_, i) => {
    const a = new Date(end.getTime() + i * DAY);
    const b = new Date(a.getTime() + DAY);
    return {
      date: istDateString(a),
      booked: visits.filter(
        (v) =>
          ["PENDING_CONFIRMATION", "CONFIRMED", "CHECKED_IN"].includes(
            v.status,
          ) && inRange(v.startsAt, a, b),
      ).length,
    };
  });

  const [programs, recall, refWaiting, unreplied] = await Promise.all([
    listDoctorPrograms(db, doctorUserId, now).catch(() => []),
    recallList(db, { doctorProfileId: dpid }, { now }).catch(() => []),
    db.doctorReferral.count({
      where: { toDoctorProfileId: dpid, status: "sent" },
    }),
    db.doctorReview.count({
      where: { doctorProfileId: dpid, replyText: null, hidden: false },
    }),
  ]);
  const attention: WeekAttention[] = [
    {
      key: "referrals",
      label: "Referrals waiting for your reply",
      count: refWaiting,
      href: "/doctor/referrals",
    },
    {
      key: "off_target",
      label: "Programme patients off target",
      count: programs.filter((p) => p.status === "off_target").length,
      href: "/doctor/programs",
    },
    {
      key: "not_logging",
      label: "Programme patients not logging",
      count: programs.filter((p) => p.status === "not_logging").length,
      href: "/doctor/programs",
    },
    {
      key: "recall",
      label: "Patients to call back",
      count: recall.length,
      href: "/doctor/recall",
    },
    {
      key: "reviews",
      label: "Reviews without a reply",
      count: unreplied,
      href: "/doctor/reviews",
    },
  ].filter((a) => a.count > 0);

  const n = doc.displayName?.trim() || doc.user.name;
  return {
    doctorName: /^dr\.?\s/i.test(n) ? n : `Dr ${n}`,
    from: istDateString(start),
    to: istDateString(new Date(end.getTime() - DAY)),
    stats,
    daily,
    busiest,
    attention,
    ahead: {
      booked: aheadDays.reduce((s, d) => s + d.booked, 0),
      days: aheadDays,
    },
  };
}

/** "+3 vs last week" style change text. */
export function weekChange(value: number, previous: number): string {
  const d = value - previous;
  return d === 0 ? "same as last week" : `${d > 0 ? "+" : ""}${d} vs last week`;
}
