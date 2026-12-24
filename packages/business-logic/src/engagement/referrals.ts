import type { Prisma, PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { formatIstDate } from "../utils/date-format";
import { istMinuteOfDay } from "./dates";
import { notifyUser } from "./inbox";

/**
 * Doctor-to-doctor referrals. A doctor refers the patient of a visit to
 * another doctor on the platform with a reason; the receiving doctor sees the
 * reason and, if shared, the visit summary; the patient gets a link to book.
 * A later booking with that doctor moves the referral to booked, then seen.
 */

export const REFERRAL_URGENCY = ["routine", "soon", "urgent"] as const;
export type ReferralUrgency = (typeof REFERRAL_URGENCY)[number];
export type ReferralStatus =
  "sent" | "accepted" | "declined" | "booked" | "seen" | "cancelled";

const DAY = 86400_000;
/** Days before an unbooked referral earns the patient one reminder. */
const NUDGE_AFTER: Record<ReferralUrgency, number> = {
  urgent: 1,
  soon: 3,
  routine: 7,
};
const OPEN: ReferralStatus[] = ["sent", "accepted"];

const docName = (d: { displayName: string | null; user: { name: string } }) => {
  const n = d.displayName?.trim() || d.user.name;
  return /^dr\.?\s/i.test(n) ? n : `Dr ${n}`;
};

export type ReferralDoctorOption = {
  id: string;
  name: string;
  slug: string;
  specialities: string[];
};

/** Approved doctors to refer to, by name or speciality. */
export async function searchReferralDoctors(
  db: PrismaClient,
  doctorUserId: string,
  q: string,
): Promise<ReferralDoctorOption[]> {
  const term = q.trim().slice(0, 60);
  if (term.length < 2) return [];
  const rows = await db.doctorProfile.findMany({
    where: {
      verificationStatus: "APPROVED",
      isDemo: false,
      userId: { not: doctorUserId },
      OR: [
        { displayName: { contains: term, mode: "insensitive" } },
        { user: { name: { contains: term, mode: "insensitive" } } },
        {
          specialities: {
            some: {
              speciality: { name: { contains: term, mode: "insensitive" } },
            },
          },
        },
      ],
    },
    select: {
      id: true,
      slug: true,
      displayName: true,
      user: { select: { name: true } },
      specialities: { select: { speciality: { select: { name: true } } } },
    },
    orderBy: { updatedAt: "desc" },
    take: 10,
  });
  return rows.map((d) => ({
    id: d.id,
    name: docName(d),
    slug: d.slug,
    specialities: d.specialities.map((s) => s.speciality.name),
  }));
}

function bad(message: string): never {
  throw new AuthorizationError("VALIDATION_ERROR", message, 400);
}

/** Refer the patient of one of your visits to another doctor. */
export async function createReferral(
  db: PrismaClient,
  doctorUserId: string,
  input: {
    appointmentId?: unknown;
    toDoctorProfileId?: unknown;
    reason?: unknown;
    note?: unknown;
    urgency?: unknown;
    shareSummary?: unknown;
  },
  now = new Date(),
) {
  const appointmentId = String(input.appointmentId ?? "");
  const appt = await db.appointment.findFirst({
    where: { id: appointmentId, doctor: { userId: doctorUserId } },
    select: {
      id: true,
      status: true,
      doctorProfileId: true,
      patientUserId: true,
      familyMemberId: true,
      patient: { select: { name: true } },
      familyMember: { select: { fullName: true } },
      doctor: {
        select: { displayName: true, user: { select: { name: true } } },
      },
    },
  });
  if (!appt) throw new AuthorizationError("NOT_FOUND", "Visit not found.", 404);
  if (!["CHECKED_IN", "IN_CONSULTATION", "COMPLETED"].includes(appt.status)) {
    bad("Refer from a visit that has started.");
  }
  const reason =
    typeof input.reason === "string" ? input.reason.trim().slice(0, 300) : "";
  if (reason.length < 3) bad("Say why you are referring.");
  const note =
    typeof input.note === "string"
      ? input.note.trim().slice(0, 1000) || null
      : null;
  const urgency = (REFERRAL_URGENCY as readonly string[]).includes(
    String(input.urgency),
  )
    ? (input.urgency as ReferralUrgency)
    : "routine";
  const to = await db.doctorProfile.findFirst({
    where: {
      id: String(input.toDoctorProfileId ?? ""),
      verificationStatus: "APPROVED",
      isDemo: false,
    },
    select: {
      id: true,
      userId: true,
      slug: true,
      displayName: true,
      user: { select: { name: true } },
    },
  });
  if (!to) bad("Choose a doctor to refer to.");
  if (to.id === appt.doctorProfileId)
    bad("You can't refer a patient to yourself.");
  const dup = await db.doctorReferral.findFirst({
    where: {
      appointmentId: appt.id,
      toDoctorProfileId: to.id,
      status: { in: OPEN },
    },
    select: { id: true },
  });
  if (dup)
    throw new AuthorizationError(
      "CONFLICT",
      `This patient is already referred to ${docName(to)} from this visit.`,
      409,
    );

  const row = await db.doctorReferral.create({
    data: {
      fromDoctorProfileId: appt.doctorProfileId,
      toDoctorProfileId: to.id,
      patientUserId: appt.patientUserId,
      familyMemberId: appt.familyMemberId,
      appointmentId: appt.id,
      reason,
      note,
      urgency,
      shareSummary: input.shareSummary !== false,
    },
  });
  const fromName = docName(appt.doctor);
  const patientName = appt.familyMember?.fullName ?? appt.patient.name;
  await notifyUser(
    db,
    {
      userId: appt.patientUserId,
      kind: "appointment",
      title: `${fromName} referred ${appt.familyMember ? patientName : "you"} to ${docName(to)}`,
      body: `${reason}. Book a visit when you can.`,
      href: "/patient/referrals",
    },
    { now },
  );
  await notifyUser(
    db,
    {
      userId: to.userId,
      kind: "consult",
      title: `New referral from ${fromName}${urgency === "routine" ? "" : ` (${urgency})`}`,
      body: `${patientName}: ${reason}`,
      href: "/doctor/referrals",
    },
    { now },
  );
  return { id: row.id, status: row.status as ReferralStatus };
}

type Row = Awaited<ReturnType<typeof loadRows>>[number];

async function loadRows(
  db: PrismaClient,
  where: Prisma.DoctorReferralWhereInput,
) {
  return db.doctorReferral.findMany({
    where,
    orderBy: { createdAt: "desc" },
    take: 200,
    include: {
      fromDoctor: {
        select: {
          id: true,
          slug: true,
          displayName: true,
          user: { select: { name: true } },
        },
      },
      toDoctor: {
        select: {
          id: true,
          slug: true,
          displayName: true,
          user: { select: { name: true } },
          specialities: { select: { speciality: { select: { name: true } } } },
        },
      },
    },
  });
}

/** Move open referrals to booked / seen when the patient booked the doctor they were sent to. */
async function syncBookings(db: PrismaClient, rows: Row[]) {
  const open = rows.filter((r) =>
    ["sent", "accepted", "booked"].includes(r.status),
  );
  for (const r of open) {
    const visit = await db.appointment.findFirst({
      where: {
        doctorProfileId: r.toDoctorProfileId,
        patientUserId: r.patientUserId,
        familyMemberId: r.familyMemberId,
        createdAt: { gte: r.createdAt },
        status: { notIn: ["CANCELLED", "EXPIRED", "HELD"] },
      },
      orderBy: { startsAt: "asc" },
      select: { id: true, status: true },
    });
    if (!visit) continue;
    const status: ReferralStatus =
      visit.status === "COMPLETED" ? "seen" : "booked";
    if (status === r.status && visit.id === r.bookedAppointmentId) continue;
    await db.doctorReferral.update({
      where: { id: r.id },
      data: { status, bookedAppointmentId: visit.id },
    });
    r.status = status;
    r.bookedAppointmentId = visit.id;
  }
}

async function names(db: PrismaClient, rows: Row[]) {
  const userIds = [...new Set(rows.map((r) => r.patientUserId))];
  const memberIds = [
    ...new Set(
      rows.map((r) => r.familyMemberId).filter((x): x is string => !!x),
    ),
  ];
  const visitIds = [
    ...new Set(
      rows.map((r) => r.bookedAppointmentId).filter((x): x is string => !!x),
    ),
  ];
  const [users, members, visits] = await Promise.all([
    db.user.findMany({
      where: { id: { in: userIds } },
      select: { id: true, name: true },
    }),
    db.patientFamilyMember.findMany({
      where: { id: { in: memberIds } },
      select: { id: true, fullName: true },
    }),
    db.appointment.findMany({
      where: { id: { in: visitIds } },
      select: { id: true, startsAt: true },
    }),
  ]);
  const u = new Map(users.map((x) => [x.id, x.name]));
  const m = new Map(members.map((x) => [x.id, x.fullName]));
  const v = new Map(visits.map((x) => [x.id, x.startsAt]));
  return (r: Row) => ({
    patient:
      (r.familyMemberId && m.get(r.familyMemberId)) ||
      u.get(r.patientUserId) ||
      "Patient",
    bookedFor: r.bookedAppointmentId
      ? (v.get(r.bookedAppointmentId)?.toISOString() ?? null)
      : null,
  });
}

export type ReferralVisitSummary = {
  date: string;
  complaints: string | null;
  diagnosis: string | null;
  medicines: string[];
  tests: string | null;
  vitals: string | null;
};

/** What the referring doctor found, for the receiving doctor (only when shared). */
async function visitSummaries(
  db: PrismaClient,
  rows: Row[],
): Promise<Map<string, ReferralVisitSummary>> {
  const ids = rows.filter((r) => r.shareSummary).map((r) => r.appointmentId);
  if (!ids.length) return new Map();
  const visits = await db.appointment.findMany({
    where: { id: { in: ids } },
    select: {
      id: true,
      startsAt: true,
      intake: { select: { symptoms: true } },
      visitNote: {
        select: { chiefComplaint: true, assessment: true, vitalsJson: true },
      },
      prescription: {
        select: {
          complaints: true,
          diagnosis: true,
          testsAdvised: true,
          items: {
            orderBy: { sortOrder: "asc" },
            select: {
              medicineName: true,
              dosage: true,
              frequency: true,
              duration: true,
            },
          },
        },
      },
    },
  });
  return new Map(
    visits.map((v) => {
      const vit =
        (v.visitNote?.vitalsJson as Record<string, string> | null) ?? {};
      const vitText = Object.entries(vit)
        .filter(([, x]) => String(x ?? "").trim())
        .map(([k, x]) => `${k.toUpperCase()} ${x}`)
        .join(" · ");
      return [
        v.id,
        {
          date: v.startsAt.toISOString(),
          complaints:
            v.prescription?.complaints ||
            v.visitNote?.chiefComplaint ||
            v.intake?.symptoms ||
            null,
          diagnosis:
            v.prescription?.diagnosis || v.visitNote?.assessment || null,
          medicines: (v.prescription?.items ?? []).map((i) =>
            [i.medicineName, i.dosage, i.frequency, i.duration]
              .filter(Boolean)
              .join(" "),
          ),
          tests: v.prescription?.testsAdvised || null,
          vitals: vitText || null,
        },
      ];
    }),
  );
}

export type DoctorReferralDto = {
  id: string;
  direction: "in" | "out";
  patient: string;
  otherDoctor: string;
  otherSlug: string;
  otherSpecialities: string[];
  reason: string;
  note: string | null;
  urgency: ReferralUrgency;
  status: ReferralStatus;
  replyNote: string | null;
  createdAt: string;
  bookedFor: string | null;
  bookedAppointmentId: string | null;
  fromAppointmentId: string;
  summary: ReferralVisitSummary | null;
};

/** The doctor's referrals: received (open first) and sent. */
export async function listDoctorReferrals(
  db: PrismaClient,
  doctorUserId: string,
) {
  const doc = await db.doctorProfile.findUnique({
    where: { userId: doctorUserId },
    select: { id: true },
  });
  if (!doc)
    throw new AuthorizationError(
      "DOCTOR_NOT_FOUND",
      "Doctor profile not found.",
      404,
    );
  const rows = await loadRows(db, {
    OR: [{ fromDoctorProfileId: doc.id }, { toDoctorProfileId: doc.id }],
  });
  await syncBookings(db, rows);
  const [who, summaries] = await Promise.all([
    names(db, rows),
    visitSummaries(
      db,
      rows.filter((r) => r.toDoctorProfileId === doc.id),
    ),
  ]);
  const dto = (r: Row): DoctorReferralDto => {
    const incoming = r.toDoctorProfileId === doc.id;
    const other = incoming ? r.fromDoctor : r.toDoctor;
    return {
      id: r.id,
      direction: incoming ? "in" : "out",
      ...who(r),
      otherDoctor: docName(other),
      otherSlug: other.slug,
      otherSpecialities: incoming
        ? []
        : r.toDoctor.specialities.map((s) => s.speciality.name),
      reason: r.reason,
      note: r.note,
      urgency: r.urgency as ReferralUrgency,
      status: r.status as ReferralStatus,
      replyNote: r.replyNote,
      createdAt: r.createdAt.toISOString(),
      bookedAppointmentId: incoming ? r.bookedAppointmentId : null,
      fromAppointmentId: r.appointmentId,
      summary: incoming ? (summaries.get(r.appointmentId) ?? null) : null,
    };
  };
  const rank = (s: string) =>
    s === "sent" ? 0 : s === "accepted" ? 1 : s === "booked" ? 2 : 3;
  const incoming = rows
    .filter((r) => r.toDoctorProfileId === doc.id && r.status !== "cancelled")
    .map(dto);
  incoming.sort(
    (a, b) =>
      rank(a.status) - rank(b.status) || b.createdAt.localeCompare(a.createdAt),
  );
  return {
    incoming,
    outgoing: rows.filter((r) => r.fromDoctorProfileId === doc.id).map(dto),
    waiting: incoming.filter((r) => r.status === "sent").length,
  };
}

/** Receiving doctor accepts or declines, with an optional reply to the referring doctor. */
export async function respondReferral(
  db: PrismaClient,
  doctorUserId: string,
  id: string,
  input: { action?: unknown; note?: unknown },
  now = new Date(),
) {
  const r = await db.doctorReferral.findFirst({
    where: { id, toDoctor: { userId: doctorUserId } },
    include: {
      fromDoctor: { select: { userId: true } },
      toDoctor: {
        select: { displayName: true, user: { select: { name: true } } },
      },
    },
  });
  if (!r) throw new AuthorizationError("NOT_FOUND", "Referral not found.", 404);
  const action = String(input.action ?? "");
  if (action !== "accept" && action !== "decline") bad("Accept or decline.");
  if (!["sent", "accepted"].includes(r.status)) bad("This referral is closed.");
  const replyNote =
    typeof input.note === "string"
      ? input.note.trim().slice(0, 500) || null
      : null;
  if (action === "decline" && !replyNote)
    bad("Add a short note for the referring doctor.");
  const status: ReferralStatus = action === "accept" ? "accepted" : "declined";
  await db.doctorReferral.update({
    where: { id },
    data: { status, replyNote, respondedAt: now },
  });
  const me = docName(r.toDoctor);
  await notifyUser(
    db,
    {
      userId: r.fromDoctor.userId,
      kind: "consult",
      title: `${me} ${status === "accepted" ? "accepted" : "declined"} your referral`,
      body: replyNote ?? r.reason,
      href: "/doctor/referrals",
    },
    { now },
  );
  if (status === "declined") {
    await notifyUser(
      db,
      {
        userId: r.patientUserId,
        kind: "appointment",
        title: `${me} can't take this referral`,
        body: "Please ask your doctor for another referral.",
        href: "/patient/referrals",
      },
      { now },
    );
  }
  return { id, status };
}

/** The referring doctor withdraws a referral that hasn't been booked. */
export async function cancelReferral(
  db: PrismaClient,
  doctorUserId: string,
  id: string,
) {
  const r = await db.doctorReferral.findFirst({
    where: { id, fromDoctor: { userId: doctorUserId } },
  });
  if (!r) throw new AuthorizationError("NOT_FOUND", "Referral not found.", 404);
  if (!OPEN.includes(r.status as ReferralStatus))
    bad("Only an open referral can be withdrawn.");
  await db.doctorReferral.update({
    where: { id },
    data: { status: "cancelled" },
  });
  return { id, status: "cancelled" as const };
}

export type PatientReferralDto = {
  id: string;
  patient: string;
  fromDoctor: string;
  toDoctor: string;
  toSlug: string;
  toSpecialities: string[];
  reason: string;
  urgency: ReferralUrgency;
  status: ReferralStatus;
  createdAt: string;
  bookedFor: string | null;
};

/** Referrals for the patient and their family. Withdrawn ones are hidden. */
export async function listPatientReferrals(
  db: PrismaClient,
  userId: string,
): Promise<PatientReferralDto[]> {
  const rows = await loadRows(db, {
    patientUserId: userId,
    status: { not: "cancelled" },
  });
  await syncBookings(db, rows);
  const who = await names(db, rows);
  return rows.map((r) => ({
    id: r.id,
    ...who(r),
    fromDoctor: docName(r.fromDoctor),
    toDoctor: docName(r.toDoctor),
    toSlug: r.toDoctor.slug,
    toSpecialities: r.toDoctor.specialities.map((s) => s.speciality.name),
    reason: r.reason,
    urgency: r.urgency as ReferralUrgency,
    status: r.status as ReferralStatus,
    createdAt: r.createdAt.toISOString(),
  }));
}

/** Referral made into this visit (for the receiving doctor's pre-visit brief). */
export async function referralIntoVisit(
  db: PrismaClient,
  appointmentId: string,
  doctorProfileId: string,
) {
  const r = await db.doctorReferral.findFirst({
    where: {
      bookedAppointmentId: appointmentId,
      toDoctorProfileId: doctorProfileId,
    },
    include: {
      fromDoctor: {
        select: { displayName: true, user: { select: { name: true } } },
      },
    },
  });
  return r
    ? {
        from: docName(r.fromDoctor),
        reason: r.reason,
        urgency: r.urgency as ReferralUrgency,
        at: r.createdAt,
      }
    : null;
}

/** Sweep: one reminder to book, when an open referral is still unbooked after a few days (after 9 am IST). */
export async function sendReferralNudges(db: PrismaClient, now = new Date()) {
  if (istMinuteOfDay(now) < 9 * 60) return { referralNudges: 0 };
  const rows = await loadRows(db, {
    status: { in: OPEN },
    patientNudgedAt: null,
    createdAt: { lte: new Date(now.getTime() - DAY) },
  });
  await syncBookings(db, rows);
  let sent = 0;
  for (const r of rows) {
    if (!OPEN.includes(r.status as ReferralStatus)) continue;
    const wait = NUDGE_AFTER[(r.urgency as ReferralUrgency) ?? "routine"] ?? 7;
    if (now.getTime() - r.createdAt.getTime() < wait * DAY) continue;
    await notifyUser(
      db,
      {
        userId: r.patientUserId,
        kind: "appointment",
        title: `Book your visit with ${docName(r.toDoctor)}`,
        body: `${docName(r.fromDoctor)} referred you on ${formatIstDate(r.createdAt)}: ${r.reason}`,
        href: "/patient/referrals",
      },
      { now },
    );
    await db.doctorReferral.update({
      where: { id: r.id },
      data: { patientNudgedAt: now },
    });
    sent += 1;
  }
  return { referralNudges: sent };
}
