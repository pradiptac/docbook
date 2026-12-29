import type { PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { notifyUser } from "./inbox";

const DAY = 86_400_000;

async function doctorOf(db: PrismaClient, doctorUserId: string) {
  const d = await db.doctorProfile.findUnique({
    where: { userId: doctorUserId },
    select: {
      id: true,
      showThankYous: true,
      displayName: true,
      user: { select: { name: true } },
    },
  });
  if (!d)
    throw new AuthorizationError("NOT_FOUND", "Doctor profile not found.", 404);
  return d;
}

/** "Asha Rao" → "Asha R." */
export function shortName(name: string | null | undefined): string {
  const parts = (name ?? "").trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "A patient";
  return parts.length > 1
    ? `${parts[0]} ${parts.at(-1)![0]!.toUpperCase()}.`
    : parts[0]!;
}

/* ---------------- Day-3 check-in outcomes ---------------- */

export type OutcomeShares = {
  answered: number;
  better: number;
  same: number;
  worse: number;
  betterPct: number | null;
  samePct: number | null;
  worsePct: number | null;
};

export function outcomeShares(
  rows: Array<{ feelingResponse: string | null }>,
): OutcomeShares {
  const answered = rows.filter((r) => r.feelingResponse);
  const n = answered.length;
  const count = (k: string) =>
    answered.filter((r) => r.feelingResponse === k).length;
  const better = count("better");
  const same = count("same");
  const worse = count("worse");
  const pct = (x: number) => (n ? Math.round((x / n) * 100) : null);
  return {
    answered: n,
    better,
    same,
    worse,
    betterPct: pct(better),
    samePct: pct(same),
    worsePct: pct(worse),
  };
}

/** Below this many answers a percentage says little; the page says so. */
export const OUTCOME_MIN_SAMPLE = 10;

export type NeedsLook = {
  appointmentId: string;
  patient: string;
  patientKey: string;
  visitAt: string;
  answeredAt: string;
  note: string | null;
  seen: boolean;
  followUpBooked: boolean;
};

export type DoctorOutcomes = {
  days: number;
  completed: number;
  asked: number;
  responseRate: number | null;
  overall: OutcomeShares;
  months: Array<{ month: string; answered: number; betterPct: number | null }>;
  byType: Array<{ label: string; shares: OutcomeShares }>;
  needsLook: NeedsLook[];
  minSample: number;
};

const monthKey = (d: Date) =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
  }).format(d);

/**
 * How patients feel three days after a visit with this doctor. Only the
 * doctor sees this: it is never shown on the public profile.
 */
export async function doctorOutcomes(
  db: PrismaClient,
  doctorUserId: string,
  now = new Date(),
  days = 90,
  take = 30,
): Promise<DoctorOutcomes> {
  const d = await doctorOf(db, doctorUserId);
  const since = new Date(now.getTime() - days * DAY);
  const monthsBack = new Date(now.getTime() - 185 * DAY);
  const [rows, recentWorse] = await Promise.all([
    db.appointment.findMany({
      where: {
        doctorProfileId: d.id,
        status: "COMPLETED",
        completedAt: { gte: monthsBack < since ? monthsBack : since },
      },
      select: {
        completedAt: true,
        modality: true,
        feelingCheckSentAt: true,
        feelingResponse: true,
      },
      take: 5000,
    }),
    db.appointment.findMany({
      where: {
        doctorProfileId: d.id,
        feelingResponse: "worse",
        feelingAnsweredAt: { gte: new Date(now.getTime() - 30 * DAY) },
      },
      orderBy: [{ feelingAnsweredAt: "desc" }],
      take,
      select: {
        id: true,
        startsAt: true,
        patientUserId: true,
        familyMemberId: true,
        feelingAnsweredAt: true,
        feelingNote: true,
        feelingSeenAt: true,
        patient: { select: { name: true } },
        familyMember: { select: { fullName: true } },
      },
    }),
  ]);

  const inWindow = rows.filter((r) => r.completedAt && r.completedAt >= since);
  const asked = inWindow.filter((r) => r.feelingCheckSentAt).length;
  const overall = outcomeShares(inWindow);

  const months: DoctorOutcomes["months"] = [];
  for (let i = 5; i >= 0; i--) {
    const ref = new Date(now.getTime());
    ref.setUTCDate(1);
    ref.setUTCMonth(ref.getUTCMonth() - i);
    const key = monthKey(ref);
    const s = outcomeShares(
      rows.filter((r) => r.completedAt && monthKey(r.completedAt) === key),
    );
    months.push({ month: key, answered: s.answered, betterPct: s.betterPct });
  }

  const TYPE_LABEL: Record<string, string> = {
    IN_PERSON: "In the clinic",
    TELEMEDICINE: "Video",
    HOME_VISIT: "Home visit",
  };
  const byType = Object.keys(TYPE_LABEL)
    .map((m) => ({
      label: TYPE_LABEL[m]!,
      shares: outcomeShares(inWindow.filter((r) => r.modality === m)),
    }))
    .filter((t) => t.shares.answered > 0);

  // Did the patient book again after saying they felt worse?
  const later = recentWorse.length
    ? await db.appointment.findMany({
        where: {
          doctorProfileId: d.id,
          patientUserId: {
            in: [...new Set(recentWorse.map((w) => w.patientUserId))],
          },
          status: { notIn: ["CANCELLED", "EXPIRED", "HELD"] },
          createdAt: { gte: new Date(now.getTime() - 31 * DAY) },
        },
        select: { patientUserId: true, familyMemberId: true, createdAt: true },
      })
    : [];
  const needsLook: NeedsLook[] = recentWorse.map((w) => ({
    appointmentId: w.id,
    patient: w.familyMember?.fullName ?? w.patient.name,
    patientKey: w.familyMemberId
      ? `${w.patientUserId}:${w.familyMemberId}`
      : w.patientUserId,
    visitAt: w.startsAt.toISOString(),
    answeredAt: w.feelingAnsweredAt!.toISOString(),
    note: w.feelingNote,
    seen: Boolean(w.feelingSeenAt),
    followUpBooked: later.some(
      (l) =>
        l.patientUserId === w.patientUserId &&
        (l.familyMemberId ?? null) === (w.familyMemberId ?? null) &&
        l.createdAt > w.feelingAnsweredAt!,
    ),
  }));
  // Open ones first.
  needsLook.sort(
    (a, b) =>
      Number(a.seen || a.followUpBooked) - Number(b.seen || b.followUpBooked),
  );

  return {
    days,
    completed: inWindow.length,
    asked,
    responseRate: asked ? Math.round((overall.answered / asked) * 100) : null,
    overall,
    months,
    byType,
    needsLook,
    minSample: OUTCOME_MIN_SAMPLE,
  };
}

/** The doctor has looked at a "worse" answer (or reached out). */
export async function markFeelingSeen(
  db: PrismaClient,
  doctorUserId: string,
  appointmentId: string,
  seen: boolean,
  now = new Date(),
) {
  const d = await doctorOf(db, doctorUserId);
  const res = await db.appointment.updateMany({
    where: {
      id: appointmentId,
      doctorProfileId: d.id,
      feelingResponse: "worse",
    },
    data: { feelingSeenAt: seen ? now : null },
  });
  if (res.count !== 1)
    throw new AuthorizationError("NOT_FOUND", "Visit not found.", 404);
  return { seen };
}

/** For the morning brief: "worse" answers from the last two weeks not yet looked at. */
export async function openWorseCount(
  db: PrismaClient,
  doctorProfileId: string,
  now = new Date(),
): Promise<number> {
  return db.appointment.count({
    where: {
      doctorProfileId,
      feelingResponse: "worse",
      feelingSeenAt: null,
      feelingAnsweredAt: { gte: new Date(now.getTime() - 14 * DAY) },
    },
  });
}

/* ---------------- Thank-you notes ---------------- */

export const THANKS_MIN = 10;
export const THANKS_MAX = 300;

/** Thank-you notes may go public, so they carry no links or contact details. */
export function checkThankYouText(raw: unknown): string {
  const body = String(raw ?? "")
    .replace(/\s+/g, " ")
    .trim();
  if (body.length < THANKS_MIN || body.length > THANKS_MAX)
    throw new AuthorizationError(
      "VALIDATION_ERROR",
      `Write ${THANKS_MIN} to ${THANKS_MAX} characters.`,
      400,
    );
  if (
    /https?:\/\/|www\.|\S+@\S+\.\S+/i.test(body) ||
    /(?:\d[\s-]?){10,}/.test(body)
  )
    throw new AuthorizationError(
      "VALIDATION_ERROR",
      "Please leave out links, emails and phone numbers.",
      400,
    );
  return body;
}

export type ThankYouDto = {
  id: string;
  body: string;
  publicOk: boolean;
  showName: boolean;
  at: string;
};

export async function thankYouForVisit(
  db: PrismaClient,
  userId: string,
  appointmentId: string,
): Promise<ThankYouDto | null> {
  const n = await db.thankYouNote.findFirst({
    where: { appointmentId, patientUserId: userId },
    select: {
      id: true,
      body: true,
      publicOk: true,
      showName: true,
      createdAt: true,
    },
  });
  return n
    ? {
        id: n.id,
        body: n.body,
        publicOk: n.publicOk,
        showName: n.showName,
        at: n.createdAt.toISOString(),
      }
    : null;
}

/** One note per completed visit, from the account that booked it. */
export async function sendThankYou(
  db: PrismaClient,
  userId: string,
  appointmentId: string,
  input: { body?: unknown; publicOk?: unknown; showName?: unknown },
): Promise<ThankYouDto> {
  const body = checkThankYouText(input.body);
  const appt = await db.appointment.findFirst({
    where: { id: appointmentId, patientUserId: userId, status: "COMPLETED" },
    select: {
      id: true,
      doctorProfileId: true,
      doctor: { select: { userId: true } },
      patient: { select: { name: true } },
      thankYouNote: { select: { id: true } },
    },
  });
  if (!appt) throw new AuthorizationError("NOT_FOUND", "Visit not found.", 404);
  if (appt.thankYouNote)
    throw new AuthorizationError(
      "CONFLICT",
      "You have already thanked the doctor for this visit.",
      409,
    );
  const n = await db.thankYouNote.create({
    data: {
      appointmentId: appt.id,
      patientUserId: userId,
      doctorProfileId: appt.doctorProfileId,
      body,
      publicOk: input.publicOk !== false,
      showName: input.showName !== false,
    },
    select: {
      id: true,
      body: true,
      publicOk: true,
      showName: true,
      createdAt: true,
    },
  });
  await notifyUser(db, {
    userId: appt.doctor.userId,
    kind: "review",
    title: `A thank-you note from ${shortName(appt.patient.name)}`,
    body: body.slice(0, 160),
    href: "/doctor/thank-you-notes",
  });
  return {
    id: n.id,
    body: n.body,
    publicOk: n.publicOk,
    showName: n.showName,
    at: n.createdAt.toISOString(),
  };
}

export type DoctorThankYou = {
  id: string;
  from: string;
  body: string;
  at: string;
  visitAt: string;
  publicOk: boolean;
  hidden: boolean;
  isNew: boolean;
};

/** The doctor's wall of notes. Opening it marks them read. */
export async function doctorThankYous(
  db: PrismaClient,
  doctorUserId: string,
  now = new Date(),
  take = 100,
) {
  const d = await doctorOf(db, doctorUserId);
  const rows = await db.thankYouNote.findMany({
    where: { doctorProfileId: d.id },
    orderBy: { createdAt: "desc" },
    take,
    select: {
      id: true,
      body: true,
      publicOk: true,
      hiddenAt: true,
      readAt: true,
      createdAt: true,
      appointment: {
        select: { startsAt: true, patient: { select: { name: true } } },
      },
    },
  });
  const unread = rows.filter((r) => !r.readAt).map((r) => r.id);
  if (unread.length)
    await db.thankYouNote.updateMany({
      where: { id: { in: unread } },
      data: { readAt: now },
    });
  const notes: DoctorThankYou[] = rows.map((r) => ({
    id: r.id,
    from: shortName(r.appointment.patient.name),
    body: r.body,
    at: r.createdAt.toISOString(),
    visitAt: r.appointment.startsAt.toISOString(),
    publicOk: r.publicOk,
    hidden: Boolean(r.hiddenAt),
    isNew: !r.readAt,
  }));
  return {
    enabled: d.showThankYous,
    total: notes.length,
    onProfile: notes.filter((n) => n.publicOk && !n.hidden).length,
    notes,
  };
}

export async function setThankYouHidden(
  db: PrismaClient,
  doctorUserId: string,
  id: string,
  hidden: boolean,
  now = new Date(),
) {
  const d = await doctorOf(db, doctorUserId);
  const res = await db.thankYouNote.updateMany({
    where: { id, doctorProfileId: d.id },
    data: { hiddenAt: hidden ? now : null },
  });
  if (res.count !== 1)
    throw new AuthorizationError("NOT_FOUND", "Note not found.", 404);
  return { hidden };
}

export async function setShowThankYous(
  db: PrismaClient,
  doctorUserId: string,
  enabled: boolean,
) {
  const d = await doctorOf(db, doctorUserId);
  await db.doctorProfile.update({
    where: { id: d.id },
    data: { showThankYous: enabled },
  });
  return { enabled };
}

/** On the public profile: only when the doctor turned it on and the patient agreed. */
export async function publicThankYous(
  db: PrismaClient,
  doctorProfileId: string,
  take = 6,
): Promise<{
  count: number;
  notes: Array<{ id: string; from: string; body: string; at: string }>;
} | null> {
  const d = await db.doctorProfile.findUnique({
    where: { id: doctorProfileId },
    select: { showThankYous: true },
  });
  if (!d?.showThankYous) return null;
  const where = { doctorProfileId, publicOk: true, hiddenAt: null };
  const [count, rows] = await Promise.all([
    db.thankYouNote.count({ where }),
    db.thankYouNote.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take,
      select: {
        id: true,
        body: true,
        showName: true,
        createdAt: true,
        appointment: { select: { patient: { select: { name: true } } } },
      },
    }),
  ]);
  if (!count) return null;
  return {
    count,
    notes: rows.map((r) => ({
      id: r.id,
      from: r.showName ? shortName(r.appointment.patient.name) : "A patient",
      body: r.body,
      at: r.createdAt.toISOString(),
    })),
  };
}
