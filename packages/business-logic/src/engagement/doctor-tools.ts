import type { PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { formatIstClock } from "../utils/date-format";
import { dateOnly, istDateString, istMinuteOfDay } from "./dates";
import { notifyUser } from "./inbox";
import { adherenceOver } from "./medicines";
import { visitsAtRisk } from "./no-show";
import { openWorseCount } from "./outcomes";
import { prepForDay } from "./previsit";

const DAY = 86_400_000;

async function doctorOf(db: PrismaClient, doctorUserId: string) {
  const d = await db.doctorProfile.findUnique({
    where: { userId: doctorUserId },
    select: {
      id: true,
      displayName: true,
      morningBrief: true,
      user: { select: { name: true } },
    },
  });
  if (!d)
    throw new AuthorizationError("NOT_FOUND", "Doctor profile not found.", 404);
  return d;
}

/* ---------------- Quick replies ---------------- */

export const MAX_QUICK_REPLIES = 30;

/** Offered to a doctor who has not saved any replies yet. */
export const STARTER_REPLIES: Array<{ title: string; body: string }> = [
  {
    title: "Keep taking the medicines",
    body: "Hello {patient}, please keep taking the medicines as written on the prescription and finish the full course. Write to me if anything changes.",
  },
  {
    title: "Please book a follow-up",
    body: "Hello {patient}, I would like to see you again to check how you are doing. Please book a follow-up visit at a time that suits you.",
  },
  {
    title: "Share your reports",
    body: "Hello {patient}, please upload your latest reports in Docbook (Health records) so I can look at them before I reply.",
  },
  {
    title: "Report looks normal",
    body: "Hello {patient}, I have seen your report and it looks normal. No change is needed for now.",
  },
  {
    title: "Go to the emergency room",
    body: "{patient}, what you describe needs to be seen today. Please go to the nearest emergency room or call 112 now.",
  },
];

export type QuickReplyDto = {
  id: string;
  title: string;
  body: string;
  uses: number;
};

/** Puts the patient's and the doctor's names into a saved reply. */
export function fillReply(
  body: string,
  names: { patient?: string | null; doctor?: string | null },
): string {
  const first = (names.patient ?? "").trim().split(/\s+/)[0] || "there";
  return body
    .replace(/\{patient\}/g, first)
    .replace(/\{doctor\}/g, (names.doctor ?? "").trim() || "your doctor");
}

function cleanReply(input: { title?: unknown; body?: unknown }) {
  const title = String(input.title ?? "")
    .trim()
    .replace(/\s+/g, " ");
  const body = String(input.body ?? "").trim();
  if (title.length < 2 || title.length > 40)
    throw new AuthorizationError(
      "VALIDATION",
      "Give the reply a short name (2 to 40 letters).",
      400,
    );
  if (body.length < 2 || body.length > 1000)
    throw new AuthorizationError(
      "VALIDATION",
      "The reply must be 2 to 1000 characters.",
      400,
    );
  return { title, body };
}

export async function listQuickReplies(
  db: PrismaClient,
  doctorUserId: string,
): Promise<{
  replies: QuickReplyDto[];
  starters: Array<{ title: string; body: string }>;
}> {
  const d = await doctorOf(db, doctorUserId);
  const rows = await db.doctorQuickReply.findMany({
    where: { doctorProfileId: d.id },
    orderBy: [{ uses: "desc" }, { createdAt: "asc" }],
    take: MAX_QUICK_REPLIES,
    select: { id: true, title: true, body: true, uses: true },
  });
  const saved = new Set(rows.map((r) => r.title.toLowerCase()));
  return {
    replies: rows,
    starters: STARTER_REPLIES.filter((s) => !saved.has(s.title.toLowerCase())),
  };
}

export async function createQuickReply(
  db: PrismaClient,
  doctorUserId: string,
  input: { title?: unknown; body?: unknown },
): Promise<QuickReplyDto> {
  const d = await doctorOf(db, doctorUserId);
  const data = cleanReply(input);
  const count = await db.doctorQuickReply.count({
    where: { doctorProfileId: d.id },
  });
  if (count >= MAX_QUICK_REPLIES)
    throw new AuthorizationError(
      "LIMIT",
      `You can keep up to ${MAX_QUICK_REPLIES} replies. Delete one first.`,
      409,
    );
  return db.doctorQuickReply.create({
    data: { doctorProfileId: d.id, ...data },
    select: { id: true, title: true, body: true, uses: true },
  });
}

async function ownReply(db: PrismaClient, doctorUserId: string, id: string) {
  const d = await doctorOf(db, doctorUserId);
  const row = await db.doctorQuickReply.findFirst({
    where: { id, doctorProfileId: d.id },
    select: { id: true },
  });
  if (!row) throw new AuthorizationError("NOT_FOUND", "Reply not found.", 404);
  return row;
}

export async function updateQuickReply(
  db: PrismaClient,
  doctorUserId: string,
  id: string,
  input: { title?: unknown; body?: unknown },
): Promise<QuickReplyDto> {
  await ownReply(db, doctorUserId, id);
  return db.doctorQuickReply.update({
    where: { id },
    data: cleanReply(input),
    select: { id: true, title: true, body: true, uses: true },
  });
}

export async function deleteQuickReply(
  db: PrismaClient,
  doctorUserId: string,
  id: string,
) {
  await ownReply(db, doctorUserId, id);
  await db.doctorQuickReply.delete({ where: { id } });
  return { ok: true };
}

/** Counts a use so the doctor's most used replies come first. */
export async function recordQuickReplyUse(
  db: PrismaClient,
  doctorUserId: string,
  id: string,
  now = new Date(),
) {
  await ownReply(db, doctorUserId, id);
  await db.doctorQuickReply.update({
    where: { id },
    data: { uses: { increment: 1 }, lastUsedAt: now },
  });
  return { ok: true };
}

/* ---------------- Morning brief ---------------- */

export type MorningBrief = {
  date: string;
  enabled: boolean;
  visits: number;
  video: number;
  newPatients: number;
  firstAt: string | null;
  lastAt: string | null;
  attention: Array<{
    appointmentId: string;
    at: string;
    patient: string;
    reasons: string[];
  }>;
  inbox: Array<{
    key: "worse" | "messages" | "reports" | "refills" | "opinions" | "reviews";
    count: number;
    label: string;
    href: string;
  }>;
};

const ACTIVE = [
  "PENDING_CONFIRMATION",
  "CONFIRMED",
  "CHECKED_IN",
  "IN_CONSULTATION",
  "COMPLETED",
] as const;

/** One look at the day: who is coming, who needs a look first, and what is waiting. */
export async function doctorMorningBrief(
  db: PrismaClient,
  doctorUserId: string,
  now = new Date(),
): Promise<MorningBrief> {
  const d = await doctorOf(db, doctorUserId);
  const date = istDateString(now);
  const from = new Date(`${date}T00:00:00+05:30`);
  const to = new Date(from.getTime() + DAY);

  const [visits, prep, risk, unread, refills, opinions, reviews, worse, reports] =
    await Promise.all([
      db.appointment.findMany({
        where: {
          doctorProfileId: d.id,
          startsAt: { gte: from, lt: to },
          status: { in: [...ACTIVE] },
        },
        orderBy: { startsAt: "asc" },
        take: 80,
        select: {
          id: true,
          startsAt: true,
          modality: true,
          patientUserId: true,
          familyMemberId: true,
        },
      }),
      prepForDay(db, doctorUserId, "today", now).catch(() => ({ briefs: [] })),
      visitsAtRisk(db, { doctorProfileId: d.id }, now, 24).catch(() => []),
      db.visitMessage.count({
        where: {
          fromDoctor: false,
          readAt: null,
          appointment: { doctorProfileId: d.id },
        },
      }),
      db.refillRequest.count({
        where: { doctorProfileId: d.id, status: "REQUESTED" },
      }),
      db.secondOpinion.count({
        where: { doctorProfileId: d.id, status: "OPEN" },
      }),
      db.doctorReview.count({
        where: {
          doctorProfileId: d.id,
          replyText: null,
          hidden: false,
          createdAt: { gte: new Date(now.getTime() - 14 * DAY) },
        },
      }),
      openWorseCount(db, d.id, now),
      db.reportReview.count({ where: { doctorProfileId: d.id, status: "requested" } }),
    ]);

  // First visit with this doctor: no earlier completed visit for the same person.
  let newPatients = 0;
  if (visits.length) {
    const seen = await db.appointment.findMany({
      where: {
        doctorProfileId: d.id,
        status: "COMPLETED",
        startsAt: { lt: from },
        patientUserId: { in: [...new Set(visits.map((v) => v.patientUserId))] },
      },
      select: { patientUserId: true, familyMemberId: true },
      distinct: ["patientUserId", "familyMemberId"],
    });
    const known = new Set(
      seen.map((s) => `${s.patientUserId}:${s.familyMemberId ?? ""}`),
    );
    newPatients = visits.filter(
      (v) => !known.has(`${v.patientUserId}:${v.familyMemberId ?? ""}`),
    ).length;
  }

  const riskBy = new Map(
    risk.filter((r) => r.level === "high").map((r) => [r.appointmentId, r]),
  );
  const attention: MorningBrief["attention"] = [];
  for (const b of prep.briefs) {
    if (b.status === "COMPLETED") continue;
    const reasons = b.points
      .filter((p) => p.tone === "warn")
      .map((p) => p.text);
    if (riskBy.has(b.appointmentId))
      reasons.push("May not come: not confirmed yet");
    if (!reasons.length) continue;
    attention.push({
      appointmentId: b.appointmentId,
      at: b.startsAt,
      patient: b.patient,
      reasons: reasons.slice(0, 2),
    });
  }

  const inbox: MorningBrief["inbox"] = [];
  // Plan D4: patients who said they feel worse after a visit come first.
  if (worse)
    inbox.push({
      key: "worse",
      count: worse,
      label: worse === 1 ? "patient not feeling better" : "patients not feeling better",
      href: "/doctor/outcomes#needs-look",
    });
  if (unread)
    inbox.push({
      key: "messages",
      count: unread,
      label: unread === 1 ? "message to answer" : "messages to answer",
      href: "/doctor/messages",
    });
  // Plan E1: reports patients sent for a look.
  if (reports)
    inbox.push({
      key: "reports",
      count: reports,
      label: reports === 1 ? "report to look at" : "reports to look at",
      href: "/doctor/report-reviews",
    });
  if (refills)
    inbox.push({
      key: "refills",
      count: refills,
      label: refills === 1 ? "refill request" : "refill requests",
      href: "/doctor/refills",
    });
  if (opinions)
    inbox.push({
      key: "opinions",
      count: opinions,
      label:
        opinions === 1 ? "second opinion waiting" : "second opinions waiting",
      href: "/doctor/opinions",
    });
  if (reviews)
    inbox.push({
      key: "reviews",
      count: reviews,
      label:
        reviews === 1
          ? "new review without a reply"
          : "new reviews without a reply",
      href: "/doctor/reviews",
    });

  return {
    date,
    enabled: d.morningBrief,
    visits: visits.length,
    video: visits.filter((v) => v.modality === "TELEMEDICINE").length,
    newPatients,
    firstAt: visits[0]?.startsAt.toISOString() ?? null,
    lastAt: visits.at(-1)?.startsAt.toISOString() ?? null,
    attention: attention.slice(0, 6),
    inbox,
  };
}

export async function setMorningBrief(
  db: PrismaClient,
  doctorUserId: string,
  enabled: boolean,
) {
  const d = await doctorOf(db, doctorUserId);
  await db.doctorProfile.update({
    where: { id: d.id },
    data: { morningBrief: enabled },
  });
  return { enabled };
}

/** "8 visits from 10:00 am · 2 need a look first · 3 messages to answer" */
export function morningBriefLine(b: MorningBrief): {
  title: string;
  body: string;
} {
  const title = `Your day: ${b.visits} visit${b.visits === 1 ? "" : "s"}${b.firstAt ? ` from ${formatIstClock(b.firstAt)}` : ""}`;
  const bits: string[] = [];
  if (b.attention.length) {
    const names = b.attention
      .slice(0, 2)
      .map((a) => a.patient.split(/\s+/)[0])
      .join(", ");
    bits.push(
      `${b.attention.length} need${b.attention.length === 1 ? "s" : ""} a look first (${names})`,
    );
  }
  if (b.newPatients)
    bits.push(`${b.newPatients} new patient${b.newPatients === 1 ? "" : "s"}`);
  for (const i of b.inbox.slice(0, 2)) bits.push(`${i.count} ${i.label}`);
  return {
    title,
    body: bits.length
      ? `${bits.join(" · ")}.`
      : "Nothing needs your attention before you start.",
  };
}

/** Sweep step: between 07:00 and 10:59 IST, one notice per doctor with visits today. */
export async function sendDoctorMorningBriefs(
  db: PrismaClient,
  now = new Date(),
) {
  const minute = istMinuteOfDay(now);
  if (minute < 7 * 60 || minute >= 11 * 60) return { sent: 0 };
  const date = istDateString(now);
  const from = new Date(`${date}T00:00:00+05:30`);
  const to = new Date(from.getTime() + DAY);
  const due = await db.doctorProfile.findMany({
    where: {
      morningBrief: true,
      OR: [{ morningBriefDate: null }, { morningBriefDate: { not: date } }],
      appointments: {
        some: {
          startsAt: { gte: from, lt: to },
          status: { in: ["PENDING_CONFIRMATION", "CONFIRMED"] },
        },
      },
    },
    take: 200,
    select: { id: true, userId: true, morningBriefDate: true },
  });
  let sent = 0;
  for (const d of due) {
    // Claim the day first so two sweeps never send twice.
    const claimed = await db.doctorProfile.updateMany({
      where: { id: d.id, morningBriefDate: d.morningBriefDate },
      data: { morningBriefDate: date },
    });
    if (claimed.count !== 1) continue;
    try {
      const brief = await doctorMorningBrief(db, d.userId, now);
      if (!brief.visits) continue;
      const line = morningBriefLine(brief);
      await notifyUser(
        db,
        {
          userId: d.userId,
          kind: "appointment",
          title: line.title,
          body: line.body,
          href: "/doctor",
        },
        { push: true, now },
      );
      sent += 1;
    } catch {
      /* best effort: one doctor's failure must not stop the rest */
    }
  }
  return { sent };
}

/* ---------------- Patient progress ---------------- */

export type ProgressType = "bp" | "sugar" | "weight" | "pulse" | "spo2";

export type ProgressSeries = {
  type: ProgressType;
  label: string;
  unit: string;
  points: Array<{
    at: string;
    value: number;
    value2: number | null;
    source: "home" | "visit";
  }>;
  first: number | null;
  latest: number | null;
  latest2: number | null;
  change: number | null;
  trend: "better" | "worse" | "steady" | null;
  goal: string | null;
};

export type PatientProgress = {
  since: string | null;
  visits: number;
  series: ProgressSeries[];
  adherence: {
    weeks: Array<{ start: string; pct: number | null }>;
    pct30: number | null;
  } | null;
  feelings: Array<{ at: string; response: string }>;
  diary: {
    shared: boolean;
    weeks: Array<{
      start: string;
      mood: number | null;
      pain: number | null;
      days: number;
    }>;
  } | null;
};

const SERIES: Record<
  ProgressType,
  { label: string; unit: string; step: number; lowerIsBetter: boolean | null }
> = {
  bp: { label: "Blood pressure", unit: "mmHg", step: 5, lowerIsBetter: true },
  sugar: { label: "Blood sugar", unit: "mg/dL", step: 10, lowerIsBetter: true },
  weight: { label: "Weight", unit: "kg", step: 1, lowerIsBetter: null },
  pulse: { label: "Pulse", unit: "/min", step: 8, lowerIsBetter: null },
  spo2: { label: "Oxygen (SpO2)", unit: "%", step: 2, lowerIsBetter: false },
};

/** Reads "124/82", "72 kg" or "98" from a visit note's vitals. */
export function parseVital(
  raw: unknown,
): { value: number; value2: number | null } | null {
  if (raw == null) return null;
  const s = String(raw);
  const bp = s.match(/(\d{2,3})\s*\/\s*(\d{2,3})/);
  if (bp) return { value: Number(bp[1]), value2: Number(bp[2]) };
  const n = s.match(/\d+(?:\.\d+)?/);
  return n ? { value: Number(n[0]), value2: null } : null;
}

/** Better, worse or steady between the first and the latest reading. */
export function trendOf(
  type: ProgressType,
  first: number | null,
  latest: number | null,
  goalTarget: number | null = null,
): ProgressSeries["trend"] {
  if (first == null || latest == null) return null;
  const { step, lowerIsBetter } = SERIES[type];
  const diff = latest - first;
  if (Math.abs(diff) < step) return "steady";
  if (type === "weight") {
    if (goalTarget == null) return null;
    return Math.abs(latest - goalTarget) < Math.abs(first - goalTarget)
      ? "better"
      : "worse";
  }
  if (lowerIsBetter == null) return null;
  return diff < 0 === lowerIsBetter ? "better" : "worse";
}

function weekStartOf(iso: string): string {
  const d = new Date(`${iso}T00:00:00Z`);
  const back = (d.getUTCDay() + 6) % 7;
  return new Date(d.getTime() - back * DAY).toISOString().slice(0, 10);
}

/**
 * How one patient is doing over time, for their doctor: readings from home
 * and from visits, how they take this doctor's medicines week by week, how
 * they felt after visits, and their diary when they share it.
 */
export async function patientProgress(
  db: PrismaClient,
  doctorUserId: string,
  key: string,
  now = new Date(),
): Promise<PatientProgress> {
  const d = await doctorOf(db, doctorUserId);
  const [patientUserId, familyRaw] = key.split(":");
  if (!patientUserId)
    throw new AuthorizationError("NOT_FOUND", "Patient not found.", 404);
  const familyMemberId = familyRaw || null;
  const visits = await db.appointment.findMany({
    where: {
      doctorProfileId: d.id,
      patientUserId,
      familyMemberId,
      status: { notIn: ["HELD", "EXPIRED"] },
    },
    orderBy: { startsAt: "asc" },
    take: 200,
    select: {
      id: true,
      startsAt: true,
      status: true,
      feelingResponse: true,
      feelingAnsweredAt: true,
      visitNote: { select: { vitalsJson: true } },
    },
  });
  if (!visits.length)
    throw new AuthorizationError("NOT_FOUND", "Patient not found.", 404);
  const since = new Date(now.getTime() - 365 * DAY);

  const [readings, goals, reminders] = await Promise.all([
    db.vitalReading.findMany({
      where: {
        ownerUserId: patientUserId,
        familyMemberId,
        type: { in: Object.keys(SERIES) },
        takenAt: { gte: since },
      },
      orderBy: { takenAt: "asc" },
      take: 600,
      select: { type: true, value: true, value2: true, takenAt: true },
    }),
    familyMemberId
      ? Promise.resolve([])
      : db.healthGoal.findMany({
          where: { userId: patientUserId, endedAt: null },
          select: { kind: true, target: true, target2: true },
        }),
    db.medicineReminder.findMany({
      where: {
        userId: patientUserId,
        familyMemberId,
        prescriptionItemId: { not: null },
      },
      select: {
        id: true,
        startDate: true,
        endDate: true,
        times: true,
        active: true,
        prescriptionItemId: true,
      },
    }),
  ]);
  // Only medicines this doctor prescribed.
  const ownItems = reminders.length
    ? await db.prescriptionItem.findMany({
        where: {
          id: { in: reminders.map((r) => r.prescriptionItemId!) },
          prescription: { doctorProfileId: d.id },
        },
        select: { id: true },
      })
    : [];
  const own = new Set(ownItems.map((i) => i.id));
  const mine = reminders.filter((r) => own.has(r.prescriptionItemId!));

  const series: ProgressSeries[] = [];
  for (const type of Object.keys(SERIES) as ProgressType[]) {
    const pts: ProgressSeries["points"] = readings
      .filter((r) => r.type === type)
      .map((r) => ({
        at: r.takenAt.toISOString(),
        value: r.value,
        value2: r.value2,
        source: "home" as const,
      }));
    for (const v of visits) {
      const raw = (v.visitNote?.vitalsJson as Record<string, unknown> | null)?.[
        type
      ];
      const p = parseVital(raw);
      if (p && v.startsAt >= since)
        pts.push({ at: v.startsAt.toISOString(), ...p, source: "visit" });
    }
    if (!pts.length) continue;
    pts.sort((a, b) => a.at.localeCompare(b.at));
    const keep = pts.slice(-40);
    const goal = goals.find((g) => g.kind === type);
    const first = keep[0]!.value;
    const last = keep.at(-1)!;
    series.push({
      type,
      label: SERIES[type].label,
      unit: SERIES[type].unit,
      points: keep,
      first,
      latest: last.value,
      latest2: last.value2,
      change:
        keep.length > 1 ? Math.round((last.value - first) * 10) / 10 : null,
      trend:
        keep.length > 1
          ? trendOf(type, first, last.value, goal?.target ?? null)
          : null,
      goal: goal
        ? type === "bp"
          ? `Patient's goal: under ${goal.target}/${goal.target2 ?? "?"}`
          : `Patient's goal: ${goal.target} ${SERIES[type].unit}`
        : null,
    });
  }

  // Week by week, the last 8 weeks, for medicines this doctor prescribed.
  let adherence: PatientProgress["adherence"] = null;
  if (mine.length) {
    const logs = await db.medicineDoseLog.findMany({
      where: {
        reminderId: { in: mine.map((r) => r.id) },
        date: { gte: dateOnly(istDateString(now, -56)) },
      },
      select: { reminderId: true, date: true, status: true },
    });
    const weeks: Array<{ start: string; pct: number | null }> = [];
    for (let w = 7; w >= 0; w--) {
      const end =
        w === 0
          ? now
          : new Date(`${istDateString(now, -7 * w)}T23:59:00+05:30`);
      weeks.push({
        start: istDateString(end, -6),
        pct: adherenceOver(mine, logs, end, 7).pct,
      });
    }
    const pct30 = adherenceOver(mine, logs, now, 30).pct;
    if (weeks.some((w) => w.pct != null)) adherence = { weeks, pct30 };
  }

  const feelings = visits
    .filter((v) => v.feelingResponse && v.feelingAnsweredAt)
    .slice(-6)
    .map((v) => ({
      at: v.startsAt.toISOString(),
      response: v.feelingResponse!,
    }));

  // Diary: only the account holder's own, and only when they share it.
  let diary: PatientProgress["diary"] = null;
  if (!familyMemberId) {
    const profile = await db.patientProfile.findUnique({
      where: { userId: patientUserId },
      select: { diaryShared: true },
    });
    if (profile?.diaryShared) {
      const rows = await db.healthDiaryEntry.findMany({
        where: {
          userId: patientUserId,
          date: { gte: dateOnly(istDateString(now, -55)) },
        },
        select: { date: true, mood: true, pain: true },
      });
      const byWeek = new Map<string, { mood: number[]; pain: number[] }>();
      for (const r of rows) {
        const k = weekStartOf(r.date.toISOString().slice(0, 10));
        const e = byWeek.get(k) ?? { mood: [], pain: [] };
        e.mood.push(r.mood);
        if (r.pain != null) e.pain.push(r.pain);
        byWeek.set(k, e);
      }
      const avg = (a: number[]) =>
        a.length
          ? Math.round((a.reduce((x, y) => x + y, 0) / a.length) * 10) / 10
          : null;
      const weeks = [];
      for (let w = 7; w >= 0; w--) {
        const k = weekStartOf(istDateString(now, -7 * w));
        const e = byWeek.get(k);
        weeks.push({
          start: k,
          mood: e ? avg(e.mood) : null,
          pain: e ? avg(e.pain) : null,
          days: e?.mood.length ?? 0,
        });
      }
      diary = { shared: true, weeks };
    }
  }

  const done = visits.filter((v) => v.status === "COMPLETED");
  return {
    since: done[0]?.startsAt.toISOString() ?? null,
    visits: done.length,
    series,
    adherence,
    feelings,
    diary,
  };
}
