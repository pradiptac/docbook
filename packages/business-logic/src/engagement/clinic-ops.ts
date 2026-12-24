import { reorderFor } from "../clinics/inventory";
import { visitsAtRisk } from "./no-show";
import type { PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { assertClinicPermission } from "../clinics/permissions";
import { getMemberClinic, requireOwnedClinic } from "../clinics/service";
import { transitionQueueAppointment } from "../appointments/queue";
import { istDateString, istDayRange } from "./dates";
import { notifyUser } from "./inbox";
import { onDutyToday } from "./roster";
import { activeBreak, type BreakState } from "./breaks";

const DAY = 86_400_000;

function clinicScope(clinicId: string) {
  return { OR: [{ clinicBranch: { clinicId } }, { association: { clinicId } }] };
}

async function memberClinic(db: PrismaClient, userId: string) {
  const clinic = await getMemberClinic(db, userId);
  if (!clinic) throw new AuthorizationError("CLINIC_NOT_FOUND", "Clinic not found.", 404);
  return clinic;
}

/* ---------------- Front-desk command centre (C1) ---------------- */

export async function frontDeskBoard(db: PrismaClient, userId: string, now = new Date()) {
  const clinic = await memberClinic(db, userId);
  const { start, end } = istDayRange(istDateString(now));
  const rows = await db.appointment.findMany({
    where: {
      ...clinicScope(clinic.id),
      startsAt: { gte: start, lt: end },
      status: { in: ["CONFIRMED", "CHECKED_IN", "IN_CONSULTATION", "COMPLETED", "NO_SHOW"] },
    },
    orderBy: [{ tokenNumber: "asc" }, { startsAt: "asc" }],
    select: {
      id: true,
      status: true,
      tokenNumber: true,
      startsAt: true,
      source: true,
      patientConfirmedAt: true,
      patient: { select: { name: true, phone: true } },
      familyMember: { select: { fullName: true } },
      clinicBranch: { select: { id: true, name: true } },
      intake: { select: { id: true } },
      doctor: {
        select: {
          id: true,
          slug: true,
          displayName: true,
          runningLateMin: true,
          runningLateUntil: true,
          breakStartedAt: true,
          breakUntil: true,
          breakReason: true,
          appointmentDurationMin: true,
          user: { select: { name: true } },
        },
      },
    },
  });
  const byDoctor = new Map<
    string,
    {
      doctor: { id: string; slug: string; name: string; runningLateMin: number | null; onBreak: BreakState | null };
      current: (typeof rows)[number] | null;
      waiting: (typeof rows)[number][];
      booked: (typeof rows)[number][];
      done: number;
      noShow: number;
    }
  >();
  for (const r of rows) {
    let g = byDoctor.get(r.doctor.id);
    if (!g) {
      const late =
        r.doctor.runningLateMin && r.doctor.runningLateUntil && r.doctor.runningLateUntil > now ? r.doctor.runningLateMin : null;
      g = {
        doctor: {
          id: r.doctor.id,
          slug: r.doctor.slug,
          name: r.doctor.displayName?.trim() || r.doctor.user.name,
          runningLateMin: late,
          onBreak: activeBreak(r.doctor, now),
        },
        current: null,
        waiting: [],
        booked: [],
        done: 0,
        noShow: 0,
      };
      byDoctor.set(r.doctor.id, g);
    }
    if (r.status === "IN_CONSULTATION") g.current = r;
    else if (r.status === "CHECKED_IN") g.waiting.push(r);
    else if (r.status === "CONFIRMED") g.booked.push(r);
    else if (r.status === "COMPLETED") g.done += 1;
    else if (r.status === "NO_SHOW") g.noShow += 1;
  }
  // No-show risk for visits still to come today (front desk can call ahead).
  const risk = new Map(
    (await visitsAtRisk(db, { clinicId: clinic.id }, now, Math.max(1, Math.ceil((end.getTime() - now.getTime()) / 3600_000))).catch(() => []))
      .filter((v) => v.level !== "low")
      .map((v) => [v.appointmentId, { level: v.level, why: v.reasons.join(" · ") }]),
  );
  const row = (r: (typeof rows)[number]) => ({
    id: r.id,
    status: r.status,
    token: r.tokenNumber,
    startsAt: r.startsAt.toISOString(),
    name: r.familyMember?.fullName ?? r.patient.name,
    phone: r.patient.phone,
    walkIn: r.source === "WALK_IN",
    checkedInForm: Boolean(r.intake),
    patientConfirmed: r.status === "CONFIRMED" && r.patientConfirmedAt != null,
    branch: r.clinicBranch?.name ?? null,
    late: r.status === "CONFIRMED" && r.startsAt.getTime() < now.getTime() - 15 * 60_000,
    risk: risk.get(r.id) ?? null,
  });
  const doctors = [...byDoctor.values()]
    .map((g) => ({
      doctor: g.doctor,
      current: g.current ? row(g.current) : null,
      waiting: g.waiting.map(row),
      booked: g.booked.map(row),
      done: g.done,
      noShow: g.noShow,
      // Rough wait for the last person in the waiting line.
      waitMin: g.waiting.length * Math.min(g.current ? 15 : 10, 20) + (g.doctor.runningLateMin ?? 0),
    }))
    .sort((a, b) => a.doctor.name.localeCompare(b.doctor.name));
  const totals = {
    waiting: doctors.reduce((s, d) => s + d.waiting.length, 0),
    inConsult: doctors.filter((d) => d.current).length,
    booked: doctors.reduce((s, d) => s + d.booked.length, 0),
    done: doctors.reduce((s, d) => s + d.done, 0),
    noShow: doctors.reduce((s, d) => s + d.noShow, 0),
  };
  const lobby = clinic.branches.filter((b) => b.isActive).map((b) => ({ name: b.name, href: `/lobby/${clinic.slug}/${b.slug}` }));
  const onDuty = await onDutyToday(db, clinic.id, now).catch(() => []);
  return { clinic: { name: clinic.name, slug: clinic.slug }, doctors, totals, lobby, onDuty, at: now.toISOString() };
}

/**
 * Call the next token for a doctor: finish whoever is in the room, start the
 * next checked-in patient (the lobby screen updates) and tell the one after
 * that they're up next.
 */
export async function callNextToken(db: PrismaClient, userId: string, doctorProfileId: string, now = new Date()) {
  const clinic = await memberClinic(db, userId);
  await assertClinicPermission(db, userId, clinic.id, "queue:manage");
  const { start, end } = istDayRange(istDateString(now));
  const today = await db.appointment.findMany({
    where: {
      ...clinicScope(clinic.id),
      doctorProfileId,
      startsAt: { gte: start, lt: end },
      status: { in: ["CHECKED_IN", "IN_CONSULTATION"] },
    },
    orderBy: [{ tokenNumber: "asc" }, { startsAt: "asc" }],
    select: { id: true, status: true, patientUserId: true, tokenNumber: true },
  });
  const current = today.find((a) => a.status === "IN_CONSULTATION");
  const waiting = today.filter((a) => a.status === "CHECKED_IN");
  if (waiting.length) {
    const doc = await db.doctorProfile.findUnique({
      where: { id: doctorProfileId },
      select: { displayName: true, breakStartedAt: true, breakUntil: true, breakReason: true, user: { select: { name: true } } },
    });
    const brk = doc ? activeBreak(doc, now) : null;
    if (brk) {
      const name = doc!.displayName?.trim() || doc!.user.name;
      const back = brk.until
        ? ` until about ${new Date(brk.until).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" })}`
        : "";
      throw new AuthorizationError(
        "DOCTOR_ON_BREAK",
        `${name} is on a short break${back}. Calling resumes when they're back; tap "Back now" if they have returned.`,
        409,
      );
    }
  }
  if (!waiting.length) {
    if (!current) throw new AuthorizationError("QUEUE_EMPTY", "Nobody is waiting for this doctor.", 409);
    // Last patient of the line: just finish the visit.
    await transitionQueueAppointment(db, userId, current.id, "complete");
    return { called: null, token: null, notifiedNext: false, finished: current.id };
  }
  if (current) await transitionQueueAppointment(db, userId, current.id, "complete");
  const next = waiting[0]!;
  await transitionQueueAppointment(db, userId, next.id, "start_consult");
  await notifyUser(
    db,
    {
      userId: next.patientUserId,
      kind: "appointment",
      title: next.tokenNumber != null ? `Token ${next.tokenNumber}: please go in` : "Please go in now",
      body: "The doctor is ready to see you.",
      href: `/patient/check-in/${next.id}`,
    },
    {
      now,
      whatsapp: {
        template: "visit_call",
        params: [next.tokenNumber != null ? `Token ${next.tokenNumber}` : "Your turn", "Please go in now"],
      },
    },
  );
  const upNext = waiting[1];
  if (upNext) {
    await notifyUser(
      db,
      {
        userId: upNext.patientUserId,
        kind: "appointment",
        title: "You're next",
        body: "Please stay close to the consultation room.",
        href: `/patient/check-in/${upNext.id}`,
      },
      { now },
    );
  }
  return { called: next.id, token: next.tokenNumber, notifiedNext: Boolean(upNext), finished: current?.id ?? null };
}

/* ---------------- Owner's daily summary (C5) ---------------- */

export async function clinicDaySummary(db: PrismaClient, clinicId: string, date: string) {
  const { start, end } = istDayRange(date);
  const clinic = await db.clinic.findUnique({
    where: { id: clinicId },
    select: { id: true, name: true, slug: true, branches: { select: { id: true, name: true } } },
  });
  if (!clinic) throw new AuthorizationError("CLINIC_NOT_FOUND", "Clinic not found.", 404);
  const [appts, payments, reviews, feedback, newBookings] = await Promise.all([
    db.appointment.findMany({
      where: { ...clinicScope(clinic.id), startsAt: { gte: start, lt: end } },
      select: { status: true, clinicBranchId: true, doctorProfileId: true, source: true },
    }),
    db.payment.findMany({
      where: {
        purpose: "APPOINTMENT",
        paidAt: { gte: start, lt: end },
        status: { in: ["PAID", "PARTIALLY_REFUNDED"] },
        appointment: clinicScope(clinic.id),
      },
      select: { amountPaise: true, appointment: { select: { clinicBranchId: true } } },
    }),
    db.clinicReview.aggregate({
      where: { clinicId: clinic.id, createdAt: { gte: start, lt: end } },
      _avg: { rating: true },
      _count: true,
    }),
    db.visitFeedback.findMany({
      where: { clinicId: clinic.id, createdAt: { gte: start, lt: end } },
      select: { score: true },
    }),
    db.appointment.count({ where: { ...clinicScope(clinic.id), createdAt: { gte: start, lt: end } } }),
  ]);
  const count = (s: string) => appts.filter((a) => a.status === s).length;
  const branches = clinic.branches.map((b) => {
    const mine = appts.filter((a) => a.clinicBranchId === b.id);
    return {
      id: b.id,
      name: b.name,
      visits: mine.filter((a) => a.status === "COMPLETED").length,
      noShows: mine.filter((a) => a.status === "NO_SHOW").length,
      revenuePaise: payments.filter((p) => p.appointment?.clinicBranchId === b.id).reduce((s, p) => s + p.amountPaise, 0),
    };
  });
  return {
    clinic: { name: clinic.name, slug: clinic.slug },
    date,
    visits: count("COMPLETED"),
    walkIns: appts.filter((a) => a.source === "WALK_IN").length,
    noShows: count("NO_SHOW"),
    cancelled: count("CANCELLED"),
    stillOpen: appts.filter((a) => ["CONFIRMED", "CHECKED_IN", "IN_CONSULTATION"].includes(a.status)).length,
    newBookings,
    revenuePaise: payments.reduce((s, p) => s + p.amountPaise, 0),
    reviews: {
      count: typeof reviews._count === "number" ? reviews._count : 0,
      avg: reviews._avg?.rating ?? null,
    },
    nps: npsOf(feedback.map((f) => f.score)),
    branches,
  };
}

/** Owner view: today, plus the last 7 days for the trend strip. */
export async function clinicInsights(db: PrismaClient, userId: string, now = new Date()) {
  const clinic = await requireOwnedClinic(db, userId);
  const today = istDateString(now);
  const week = await Promise.all(
    Array.from({ length: 7 }, (_, i) => istDateString(new Date(now.getTime() - (6 - i) * DAY))).map((d) =>
      clinicDaySummary(db, clinic.id, d),
    ),
  );
  const pref = await db.notificationPreference.findUnique({ where: { userId }, select: { digestEmail: true } });
  return {
    today: week[6]!,
    week: week.map((w) => ({ date: w.date, visits: w.visits, revenuePaise: w.revenuePaise, noShows: w.noShows })),
    digestEmail: pref?.digestEmail ?? true,
    todayDate: today,
  };
}

/* ---------------- Feedback (C7) ---------------- */

/** Net promoter score: % promoters (9–10) minus % detractors (0–6). */
export function npsOf(scores: number[]): { score: number | null; responses: number; promoters: number; detractors: number } {
  if (!scores.length) return { score: null, responses: 0, promoters: 0, detractors: 0 };
  const promoters = scores.filter((s) => s >= 9).length;
  const detractors = scores.filter((s) => s <= 6).length;
  return {
    score: Math.round(((promoters - detractors) / scores.length) * 100),
    responses: scores.length,
    promoters,
    detractors,
  };
}

async function appointmentClinicId(db: PrismaClient, appointmentId: string) {
  const a = await db.appointment.findUnique({
    where: { id: appointmentId },
    select: { clinicBranch: { select: { clinicId: true } }, association: { select: { clinicId: true } } },
  });
  return a?.clinicBranch?.clinicId ?? a?.association?.clinicId ?? null;
}

export async function getFeedbackRequest(db: PrismaClient, userId: string, appointmentId: string) {
  const a = await db.appointment.findFirst({
    where: { id: appointmentId, patientUserId: userId, status: "COMPLETED" },
    select: {
      id: true,
      startsAt: true,
      feedback: { select: { score: true, comment: true } },
      doctor: { select: { displayName: true, user: { select: { name: true } } } },
      clinicBranch: { select: { clinic: { select: { name: true } } } },
      association: { select: { clinic: { select: { name: true } } } },
    },
  });
  if (!a) throw new AuthorizationError("NOT_FOUND", "Visit not found.", 404);
  return {
    appointmentId: a.id,
    startsAt: a.startsAt.toISOString(),
    doctorName: a.doctor.displayName?.trim() || a.doctor.user.name,
    clinicName: a.clinicBranch?.clinic.name ?? a.association?.clinic.name ?? null,
    answer: a.feedback,
  };
}

export async function submitFeedback(
  db: PrismaClient,
  userId: string,
  appointmentId: string,
  input: { score: number; comment?: string | null },
  now = new Date(),
) {
  const score = Math.round(Number(input.score));
  if (!Number.isFinite(score) || score < 0 || score > 10) {
    throw new AuthorizationError("VALIDATION_ERROR", "Choose a score from 0 to 10.", 400);
  }
  const a = await db.appointment.findFirst({
    where: { id: appointmentId, patientUserId: userId, status: "COMPLETED" },
    select: {
      id: true,
      doctorProfileId: true,
      feedback: { select: { id: true } },
      doctor: { select: { userId: true } },
      patient: { select: { name: true, phone: true } },
      familyMember: { select: { fullName: true } },
    },
  });
  if (!a) throw new AuthorizationError("NOT_FOUND", "Visit not found.", 404);
  const clinicId = await appointmentClinicId(db, a.id);
  const comment = input.comment?.trim().slice(0, 1000) || null;
  await db.visitFeedback.upsert({
    where: { appointmentId: a.id },
    create: { appointmentId: a.id, patientUserId: userId, doctorProfileId: a.doctorProfileId, clinicId, score, comment },
    update: { score, comment },
  });
  if (!a.feedback && score <= 6) {
    // Low score: tell whoever runs the place so they can call the patient.
    const owners = clinicId
      ? (await db.clinicMembership.findMany({ where: { clinicId, role: "OWNER" }, select: { userId: true } })).map((m) => m.userId)
      : [a.doctor.userId];
    const who = a.familyMember?.fullName ?? a.patient.name;
    for (const ownerId of owners) {
      await notifyUser(
        db,
        {
          userId: ownerId,
          kind: "feedback",
          title: `${who} rated their visit ${score}/10`,
          body: comment ? `“${comment.slice(0, 140)}”` : "A quick call can turn this around.",
          href: clinicId ? "/clinic/feedback" : "/doctor/feedback",
        },
        { now },
      );
    }
  }
  if (!a.feedback && score >= 9) await askForReview(db, userId, a.id, now);
  return { ok: true as const };
}

/**
 * A happy patient (9 or 10) is asked once to leave a public review, unless
 * they already reviewed this visit. Most happy patients never think to.
 */
async function askForReview(db: PrismaClient, userId: string, appointmentId: string, now: Date) {
  const reviewed = await db.doctorReview.findUnique({ where: { appointmentId }, select: { id: true } });
  if (reviewed) return;
  const marked = await db.visitFeedback.updateMany({ where: { appointmentId, reviewAskedAt: null }, data: { reviewAskedAt: now } });
  if (!marked.count) return;
  const a = await db.appointment.findUnique({
    where: { id: appointmentId },
    select: { doctor: { select: { displayName: true, user: { select: { name: true } } } } },
  });
  const doctor = (a?.doctor.displayName ?? a?.doctor.user.name ?? "your doctor").replace(/^Dr\.?\s*/i, "");
  await notifyUser(
    db,
    {
      userId,
      kind: "review",
      title: "Glad your visit went well",
      body: `Would you share a short review of Dr ${doctor}? It helps other patients choose.`,
      href: "/patient/reviews",
    },
    { now },
  );
}

export async function listFeedback(
  db: PrismaClient,
  userId: string,
  scope: "clinic" | "doctor",
  options: { filter?: "all" | "low" | "open" } = {},
) {
  let where: { clinicId?: string; doctorProfileId?: string };
  if (scope === "clinic") {
    const clinic = await requireOwnedClinic(db, userId);
    where = { clinicId: clinic.id };
  } else {
    const d = await db.doctorProfile.findUnique({ where: { userId }, select: { id: true } });
    if (!d) throw new AuthorizationError("DOCTOR_NOT_FOUND", "Doctor profile not found.", 404);
    where = { doctorProfileId: d.id };
  }
  const since = new Date(Date.now() - 90 * DAY);
  const all = await db.visitFeedback.findMany({
    where: { ...where, createdAt: { gte: since } },
    orderBy: { createdAt: "desc" },
    take: 500,
    include: {
      appointment: {
        select: {
          startsAt: true,
          patient: { select: { name: true, phone: true } },
          familyMember: { select: { fullName: true } },
          doctor: { select: { displayName: true, user: { select: { name: true } } } },
        },
      },
    },
  });
  const items = all
    .filter((f) => (options.filter === "low" ? f.score <= 6 : options.filter === "open" ? f.score <= 6 && !f.handledAt : true))
    .map((f) => ({
      id: f.id,
      score: f.score,
      comment: f.comment,
      createdAt: f.createdAt.toISOString(),
      visitAt: f.appointment.startsAt.toISOString(),
      patient: f.appointment.familyMember?.fullName ?? f.appointment.patient.name,
      // Contact details only where follow-up is needed.
      phone: f.score <= 6 ? f.appointment.patient.phone : null,
      doctor: f.appointment.doctor.displayName?.trim() || f.appointment.doctor.user.name,
      handledAt: f.handledAt?.toISOString() ?? null,
      handledNote: f.handledNote,
    }));
  const asked = all.filter((f) => f.reviewAskedAt);
  const reviewedAfterAsk = asked.length
    ? await db.doctorReview.count({ where: { appointmentId: { in: asked.map((f) => f.appointmentId) } } })
    : 0;
  return {
    nps: npsOf(all.map((f) => f.score)),
    open: all.filter((f) => f.score <= 6 && !f.handledAt).length,
    reviewAsks: { asked: asked.length, reviewed: reviewedAfterAsk },
    items,
  };
}

export async function markFeedbackHandled(
  db: PrismaClient,
  userId: string,
  scope: "clinic" | "doctor",
  id: string,
  note: string | null,
) {
  let owner: { clinicId: string } | { doctorProfileId: string };
  if (scope === "clinic") {
    owner = { clinicId: (await requireOwnedClinic(db, userId)).id };
  } else {
    const d = await db.doctorProfile.findUnique({ where: { userId }, select: { id: true } });
    if (!d) throw new AuthorizationError("DOCTOR_NOT_FOUND", "Doctor profile not found.", 404);
    owner = { doctorProfileId: d.id };
  }
  const res = await db.visitFeedback.updateMany({
    where: { id, ...owner },
    data: { handledAt: new Date(), handledNote: note?.trim().slice(0, 500) || null },
  });
  if (!res.count) throw new AuthorizationError("NOT_FOUND", "Feedback not found.", 404);
  return { ok: true as const };
}

/* ---------------- Inventory alerts (C4) ---------------- */

export async function inventoryAlerts(db: PrismaClient, clinicId: string, now = new Date()) {
  const items = await db.inventoryItem.findMany({ where: { clinicId }, orderBy: { name: "asc" } });
  const soon = now.getTime() + 30 * DAY;
  const used = await db.inventoryMovement.groupBy({
    by: ["itemId"],
    where: { clinicId, reason: "used", createdAt: { gte: new Date(now.getTime() - 30 * DAY) } },
    _sum: { delta: true },
    _min: { createdAt: true },
  });
  const usedBy = new Map(used.map((u) => [u.itemId, u]));
  const low = items.filter((i) => i.quantityOnHand <= i.reorderLevel);
  return {
    low,
    // Above the reorder level but used fast enough to run out within 10 days.
    runningOut: items.filter((i) => {
      if (i.quantityOnHand <= i.reorderLevel) return false;
      const u = usedBy.get(i.id);
      if (!u) return false;
      const plan = reorderFor(i, -(u._sum.delta ?? 0), Math.ceil((now.getTime() - (u._min.createdAt ?? now).getTime()) / DAY) || 30);
      return plan?.daysLeft != null && plan.daysLeft <= 10;
    }),
    expiring: items.filter((i) => i.expiryDate && i.expiryDate.getTime() <= soon && i.quantityOnHand > 0),
  };
}

export type FrontDeskBoard = Awaited<ReturnType<typeof frontDeskBoard>>;
export type ClinicInsights = Awaited<ReturnType<typeof clinicInsights>>;
