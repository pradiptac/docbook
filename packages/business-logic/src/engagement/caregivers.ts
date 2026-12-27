import type { PrismaClient } from "@docbook/database";
import type { CreateHoldInput } from "@docbook/validation";
import { toE164IndianMobile } from "@docbook/validation";
import { AuthorizationError } from "../authz/permissions";
import { requestPhoneOtp, verifyPhoneOtp } from "../auth/phone-otp";
import { takeRateLimitAsync } from "../security/rate-limit";
import { formatIstDateTime } from "../utils/date-format";
import { istDateString, istMinuteOfDay } from "./dates";
import { notifyUser } from "./inbox";
import { medicineDashboard, type DoseSlot } from "./medicines";
import { plainVisitSummary, type PlainSummary } from "./visit-plain";

/**
 * Plan D2: a grown-up child (or another helper) looks after a parent's care
 * from their own account. Nothing is shared until the parent agrees, with a
 * code sent to their phone or a tap in their own app, and either side can end
 * it at any time.
 */

export const CAREGIVER_RELATIONS = {
  son: "Son",
  daughter: "Daughter",
  spouse: "Husband or wife",
  sibling: "Brother or sister",
  grandchild: "Grandchild",
  relative: "Other relative",
  friend: "Friend or neighbour",
} as const;
export type CaregiverRelation = keyof typeof CAREGIVER_RELATIONS;

const MAX_HELPERS = 5;
const MAX_CARING_FOR = 10;
const OPEN = ["PENDING", "ACTIVE"];

function fail(code: string, message: string, status = 400): never {
  throw new AuthorizationError(code, message, status);
}

function firstName(name: string | null | undefined): string {
  return (name ?? "").trim().split(/\s+/)[0] || "Someone";
}

function cleanPhone(raw: unknown): string {
  const e164 = typeof raw === "string" ? toE164IndianMobile(raw) : null;
  if (!e164) fail("INVALID_PHONE", "Enter their 10-digit mobile number.");
  return e164;
}

async function findPatientByPhone(db: PrismaClient, phone: string) {
  return db.user.findFirst({
    where: { phone, phoneVerifiedAt: { not: null } },
    select: { id: true, name: true },
  });
}

/** Caregiver asks to help. The parent gets a code by SMS and a notice in the app. */
export async function requestCaregiverLink(
  db: PrismaClient,
  caregiverUserId: string,
  input: { phone?: unknown; relation?: unknown },
): Promise<{ sent: true; debugCode?: string }> {
  const relation = String(input.relation ?? "");
  if (!(relation in CAREGIVER_RELATIONS))
    fail("VALIDATION_ERROR", "Choose how you are related.");
  const phone = cleanPhone(input.phone);
  const limit = await takeRateLimitAsync(
    `caregiver:${caregiverUserId}`,
    5,
    60 * 60_000,
  );
  if (!limit.allowed)
    fail("RATE_LIMITED", "Too many requests. Try again in an hour.", 429);

  const me = await db.user.findUniqueOrThrow({
    where: { id: caregiverUserId },
    select: { name: true, phone: true },
  });
  if (me.phone === phone) fail("VALIDATION_ERROR", "That is your own number.");
  const patient = await findPatientByPhone(db, phone);
  // Same answer whether or not the number has an account, so this cannot be
  // used to find out who uses DoctorX.
  if (!patient || patient.id === caregiverUserId) return { sent: true };

  const existing = await db.caregiverLink.findUnique({
    where: {
      caregiverUserId_patientUserId: {
        caregiverUserId,
        patientUserId: patient.id,
      },
    },
  });
  if (existing?.status === "ACTIVE")
    fail("ALREADY_LINKED", "You already help with their care.", 409);
  const [helpers, caring] = await Promise.all([
    db.caregiverLink.count({
      where: { patientUserId: patient.id, status: "ACTIVE" },
    }),
    db.caregiverLink.count({
      where: { caregiverUserId, status: { in: OPEN } },
    }),
  ]);
  if (helpers >= MAX_HELPERS)
    fail("LIMIT", `They already have ${MAX_HELPERS} people helping.`, 409);
  if (caring >= MAX_CARING_FOR && !existing)
    fail("LIMIT", `You can help up to ${MAX_CARING_FOR} people.`, 409);

  const reset = {
    relation,
    status: "PENDING",
    requestedAt: new Date(),
    approvedAt: null,
    endedAt: null,
    endedBy: null,
  };
  await db.caregiverLink.upsert({
    where: {
      caregiverUserId_patientUserId: {
        caregiverUserId,
        patientUserId: patient.id,
      },
    },
    create: { caregiverUserId, patientUserId: patient.id, ...reset },
    update: reset,
  });

  const who = me.name?.trim() || "Someone";
  const otp = await requestPhoneOtp(db, {
    phone,
    purpose: "caregiver",
    body: (code, brand) =>
      `${who} wants to help manage your ${brand} care. If you agree, share this code with them: ${code}. Don't share it otherwise.`,
  });
  await notifyUser(
    db,
    {
      userId: patient.id,
      kind: "health",
      title: `${who} wants to help with your care`,
      body: "Nothing is shared until you agree. Approve or decline on the Family care page.",
      href: "/patient/caregivers",
    },
    { push: true },
  );
  return { sent: true, ...(otp.debugCode ? { debugCode: otp.debugCode } : {}) };
}

async function activate(
  db: PrismaClient,
  linkId: string,
  caregiverName: string | null,
  patientUserId: string,
) {
  await db.caregiverLink.update({
    where: { id: linkId },
    data: { status: "ACTIVE", approvedAt: new Date() },
  });
  await notifyUser(db, {
    userId: patientUserId,
    kind: "health",
    title: `${firstName(caregiverName)} now helps with your care`,
    body: "They can see your visits, medicines and reports, and book visits for you. You can stop this any time on the Family care page.",
    href: "/patient/caregivers",
  });
}

/** Caregiver types the code the parent read out to them. */
export async function confirmCaregiverLink(
  db: PrismaClient,
  caregiverUserId: string,
  input: { phone?: unknown; code?: unknown },
): Promise<{ ok: true; linkId: string }> {
  const phone = cleanPhone(input.phone);
  const code = String(input.code ?? "").trim();
  if (!/^\d{6}$/.test(code))
    fail("VALIDATION_ERROR", "Enter the 6-digit code.");
  const patient = await findPatientByPhone(db, phone);
  const link = patient
    ? await db.caregiverLink.findUnique({
        where: {
          caregiverUserId_patientUserId: {
            caregiverUserId,
            patientUserId: patient.id,
          },
        },
      })
    : null;
  if (!patient || !link || link.status !== "PENDING")
    fail("OTP_INVALID", "Incorrect or expired code.");
  await verifyPhoneOtp(db, { phone, code, purpose: "caregiver" });
  const me = await db.user.findUniqueOrThrow({
    where: { id: caregiverUserId },
    select: { name: true },
  });
  await activate(db, link.id, me.name, patient.id);
  return { ok: true, linkId: link.id };
}

/** Parent approves or declines a request from their own app. */
export async function answerCaregiverRequest(
  db: PrismaClient,
  patientUserId: string,
  linkId: string,
  approve: boolean,
): Promise<{ ok: true }> {
  const link = await db.caregiverLink.findFirst({
    where: { id: linkId, patientUserId, status: "PENDING" },
  });
  if (!link) fail("NOT_FOUND", "Request not found.", 404);
  const [caregiver, me] = await Promise.all([
    db.user.findUniqueOrThrow({
      where: { id: link.caregiverUserId },
      select: { name: true },
    }),
    db.user.findUniqueOrThrow({
      where: { id: patientUserId },
      select: { name: true },
    }),
  ]);
  if (approve) {
    await activate(db, link.id, caregiver.name, patientUserId);
  } else {
    await db.caregiverLink.update({
      where: { id: link.id },
      data: { status: "DECLINED", endedAt: new Date(), endedBy: "patient" },
    });
  }
  await notifyUser(db, {
    userId: link.caregiverUserId,
    kind: "health",
    title: approve
      ? `${firstName(me.name)} said yes`
      : `${firstName(me.name)} declined your request`,
    body: approve
      ? "You can now help with their visits, medicines and reports."
      : "Talk to them first, then ask again if they agree.",
    href: approve ? `/patient/caring/${link.id}` : "/patient/caregivers",
  });
  return { ok: true };
}

/** Either side ends the link. */
export async function endCaregiverLink(
  db: PrismaClient,
  userId: string,
  linkId: string,
): Promise<{ ok: true }> {
  const link = await db.caregiverLink.findFirst({
    where: {
      id: linkId,
      status: { in: OPEN },
      OR: [{ patientUserId: userId }, { caregiverUserId: userId }],
    },
  });
  if (!link) fail("NOT_FOUND", "Not found.", 404);
  const byPatient = link.patientUserId === userId;
  await db.caregiverLink.update({
    where: { id: link.id },
    data: {
      status: "ENDED",
      endedAt: new Date(),
      endedBy: byPatient ? "patient" : "caregiver",
    },
  });
  if (link.status === "ACTIVE") {
    const me = await db.user.findUniqueOrThrow({
      where: { id: userId },
      select: { name: true },
    });
    await notifyUser(db, {
      userId: byPatient ? link.caregiverUserId : link.patientUserId,
      kind: "health",
      title: byPatient
        ? `${firstName(me.name)} stopped sharing their care with you`
        : `${firstName(me.name)} no longer helps with your care`,
      body: byPatient
        ? "You can no longer see their visits or book for them."
        : "They can no longer see your visits, medicines or reports.",
      href: "/patient/caregivers",
    });
  }
  return { ok: true };
}

export async function setCaregiverDoseAlerts(
  db: PrismaClient,
  caregiverUserId: string,
  linkId: string,
  on: boolean,
): Promise<{ ok: true }> {
  const res = await db.caregiverLink.updateMany({
    where: { id: linkId, caregiverUserId, status: { in: OPEN } },
    data: { doseAlerts: on },
  });
  if (res.count !== 1) fail("NOT_FOUND", "Not found.", 404);
  return { ok: true };
}

export type CaregiverLinkDto = {
  id: string;
  name: string;
  relation: string;
  relationLabel: string;
  status: "PENDING" | "ACTIVE";
  since: string;
  doseAlerts: boolean;
};

export async function listCaregiverLinks(
  db: PrismaClient,
  userId: string,
): Promise<{
  helpers: CaregiverLinkDto[];
  caringFor: CaregiverLinkDto[];
  relations: typeof CAREGIVER_RELATIONS;
}> {
  const rows = await db.caregiverLink.findMany({
    where: {
      status: { in: OPEN },
      OR: [{ patientUserId: userId }, { caregiverUserId: userId }],
    },
    orderBy: { requestedAt: "desc" },
    take: 40,
  });
  const ids = [
    ...new Set(rows.flatMap((r) => [r.patientUserId, r.caregiverUserId])),
  ];
  const users = await db.user.findMany({
    where: { id: { in: ids } },
    select: { id: true, name: true },
  });
  const nameOf = new Map(
    users.map((u) => [u.id, u.name?.trim() || "DoctorX user"]),
  );
  const dto = (r: (typeof rows)[number], other: string): CaregiverLinkDto => ({
    id: r.id,
    name: nameOf.get(other) ?? "DoctorX user",
    relation: r.relation,
    relationLabel:
      CAREGIVER_RELATIONS[r.relation as CaregiverRelation] ?? r.relation,
    status: r.status as "PENDING" | "ACTIVE",
    since: (r.approvedAt ?? r.requestedAt).toISOString(),
    doseAlerts: r.doseAlerts,
  });
  return {
    helpers: rows
      .filter((r) => r.patientUserId === userId)
      .map((r) => dto(r, r.caregiverUserId)),
    // A request the parent has not answered yet is shown to the caregiver as waiting.
    caringFor: rows
      .filter((r) => r.caregiverUserId === userId)
      .map((r) => dto(r, r.patientUserId)),
    relations: CAREGIVER_RELATIONS,
  };
}

/** The active link, or 404 — the one gate for everything a caregiver sees or does. */
export async function assertCaregiver(
  db: PrismaClient,
  caregiverUserId: string,
  linkId: string,
) {
  const link = await db.caregiverLink.findFirst({
    where: { id: linkId, caregiverUserId, status: "ACTIVE" },
  });
  if (!link)
    fail("NOT_FOUND", "You don't have access to this person's care.", 404);
  const patient = await db.user.findUniqueOrThrow({
    where: { id: link.patientUserId },
    select: { id: true, name: true },
  });
  return { link, patient };
}

export type CaringView = {
  linkId: string;
  name: string;
  relationLabel: string;
  doseAlerts: boolean;
  /** Plan H1: whether the person sees Simple mode. */
  simpleMode: boolean;
  upcoming: Array<{
    id: string;
    startsAt: string;
    doctor: string;
    doctorSlug: string;
    place: string | null;
    video: boolean;
    status: string;
  }>;
  visits: Array<{
    id: string;
    startsAt: string;
    doctor: string;
    doctorSlug: string;
    summary: PlainSummary;
  }>;
  doses: DoseSlot[];
  adherence7d: number | null;
  medicines: Array<{ name: string; dosage: string | null; times: string[] }>;
  records: Array<{ id: string; title: string; kind: string; date: string }>;
};

const doctorSelect = {
  slug: true,
  displayName: true,
  user: { select: { name: true } },
} as const;
const doctorName = (d: {
  displayName: string | null;
  user: { name: string };
}) => d.displayName?.trim() || d.user.name;

export async function caringView(
  db: PrismaClient,
  caregiverUserId: string,
  linkId: string,
  now = new Date(),
): Promise<CaringView> {
  const { link, patient } = await assertCaregiver(db, caregiverUserId, linkId);
  const pid = patient.id;
  const [upcoming, visits, dash, records] = await Promise.all([
    db.appointment.findMany({
      where: {
        patientUserId: pid,
        familyMemberId: null,
        startsAt: { gte: new Date(now.getTime() - 2 * 3_600_000) },
        status: {
          in: [
            "CONFIRMED",
            "PENDING_CONFIRMATION",
            "CHECKED_IN",
            "IN_CONSULTATION",
          ],
        },
      },
      orderBy: { startsAt: "asc" },
      take: 5,
      include: {
        doctor: { select: doctorSelect },
        clinicBranch: { select: { name: true, city: true } },
        practiceLocation: { select: { name: true, city: true } },
      },
    }),
    db.appointment.findMany({
      where: { patientUserId: pid, familyMemberId: null, status: "COMPLETED" },
      orderBy: { startsAt: "desc" },
      take: 3,
      include: {
        doctor: { select: doctorSelect },
        visitNote: true,
        prescription: { include: { items: { orderBy: { sortOrder: "asc" } } } },
      },
    }),
    medicineDashboard(db, pid, now),
    db.healthRecord.findMany({
      where: { ownerUserId: pid, familyMemberId: null },
      orderBy: { recordDate: "desc" },
      take: 5,
      select: { id: true, title: true, kind: true, recordDate: true },
    }),
  ]);
  const followUps = await db.followUp.findMany({
    where: { appointmentId: { in: visits.map((v) => v.id) }, status: "OPEN" },
    select: { appointmentId: true, dueDate: true, note: true },
  });
  return {
    linkId: link.id,
    name: patient.name?.trim() || "DoctorX user",
    relationLabel:
      CAREGIVER_RELATIONS[link.relation as CaregiverRelation] ?? link.relation,
    doseAlerts: link.doseAlerts,
    simpleMode: (await db.patientProfile.findUnique({ where: { userId: pid }, select: { simpleMode: true } }))?.simpleMode ?? false,
    upcoming: upcoming.map((a) => {
      const place = a.clinicBranch ?? a.practiceLocation;
      return {
        id: a.id,
        startsAt: a.startsAt.toISOString(),
        doctor: doctorName(a.doctor),
        doctorSlug: a.doctor.slug,
        place: place ? `${place.name}, ${place.city}` : null,
        video: a.modality === "TELEMEDICINE",
        status: a.status,
      };
    }),
    visits: visits.map((v) => {
      const f = followUps.find((x) => x.appointmentId === v.id);
      return {
        id: v.id,
        startsAt: v.startsAt.toISOString(),
        doctor: doctorName(v.doctor),
        doctorSlug: v.doctor.slug,
        summary: plainVisitSummary({
          note: v.visitNote,
          items: v.prescription?.items ?? [],
          prescriptionNotes: v.prescription?.notes ?? null,
          followUp: f
            ? { dueDate: f.dueDate.toISOString().slice(0, 10), note: f.note }
            : null,
        }),
      };
    }),
    doses: dash.today,
    adherence7d: dash.adherence7d,
    medicines: dash.reminders
      .filter((r) => r.active)
      .slice(0, 12)
      .map((r) => ({ name: r.medicineName, dosage: r.dosage, times: r.times })),
    records: records.map((r) => ({
      id: r.id,
      title: r.title,
      kind: r.kind,
      date: r.recordDate.toISOString().slice(0, 10),
    })),
  };
}

/** Book a visit for the parent. The fee is paid at the visit; online-only doctors are refused. */
export async function bookForParent(
  db: PrismaClient,
  caregiverUserId: string,
  linkId: string,
  input: CreateHoldInput,
): Promise<{ id: string; startsAt: string }> {
  const { link, patient } = await assertCaregiver(db, caregiverUserId, linkId);
  const { createHold, confirmHold } = await import("../appointments/service");
  const hold = await createHold(db, patient.id, {
    ...input,
    familyMemberId: undefined,
    payMode: "in_hand",
  });
  if (
    hold.status === "HELD" &&
    hold.paymentStatus === "PENDING" &&
    (hold.feePaise ?? 0) > 0
  ) {
    await db.appointment.updateMany({
      where: { id: hold.id, status: "HELD" },
      data: { status: "EXPIRED" },
    });
    fail(
      "CAREGIVER_ONLINE_PAY",
      `This doctor takes the fee online when you book. Ask ${firstName(patient.name)} to book from their phone, or choose another doctor.`,
      409,
    );
  }
  const visit = await confirmHold(db, patient.id, hold.id);
  const me = await db.user.findUniqueOrThrow({
    where: { id: caregiverUserId },
    select: { name: true },
  });
  await db.auditLog.create({
    data: {
      actorId: caregiverUserId,
      action: "caregiver.booked",
      entityType: "appointment",
      entityId: visit.id,
      metadata: { linkId: link.id, patientUserId: patient.id },
    },
  });
  const doctor = await db.doctorProfile.findUnique({
    where: { id: visit.doctorProfileId },
    select: doctorSelect,
  });
  await notifyUser(
    db,
    {
      userId: patient.id,
      kind: "appointment",
      title: `${firstName(me.name)} booked a visit for you`,
      body: `${doctor ? doctorName(doctor) : "Your doctor"}, ${formatIstDateTime(visit.startsAt)}. Pay at the visit.`,
      href: "/patient/appointments",
    },
    { push: true },
  );
  return { id: visit.id, startsAt: visit.startsAt.toISOString() };
}

/** Sweep: once a day, tell caregivers (who asked for it) about doses the parent missed. */
export async function sendCaregiverDoseAlerts(
  db: PrismaClient,
  now = new Date(),
): Promise<{ caregiverDoseAlerts: number }> {
  const minute = istMinuteOfDay(now);
  // Late morning to evening only: nobody wants this at night.
  if (minute < 11 * 60 || minute >= 21 * 60) return { caregiverDoseAlerts: 0 };
  const today = istDateString(now);
  const links = await db.caregiverLink.findMany({
    where: {
      status: "ACTIVE",
      doseAlerts: true,
      OR: [{ lastDoseAlertDate: null }, { lastDoseAlertDate: { not: today } }],
    },
    take: 500,
  });
  let sent = 0;
  const byPatient = new Map<string, DoseSlot[]>();
  for (const link of links) {
    let missed = byPatient.get(link.patientUserId);
    if (!missed) {
      missed = (
        await medicineDashboard(db, link.patientUserId, now)
      ).today.filter((d) => d.status === "missed");
      byPatient.set(link.patientUserId, missed);
    }
    if (missed.length === 0) continue;
    const claimed = await db.caregiverLink.updateMany({
      where: {
        id: link.id,
        OR: [
          { lastDoseAlertDate: null },
          { lastDoseAlertDate: { not: today } },
        ],
      },
      data: { lastDoseAlertDate: today },
    });
    if (claimed.count !== 1) continue;
    const patient = await db.user.findUnique({
      where: { id: link.patientUserId },
      select: { name: true },
    });
    const list = missed
      .slice(0, 3)
      .map((d) => `${d.medicineName} (${d.time})`)
      .join(", ");
    await notifyUser(
      db,
      {
        userId: link.caregiverUserId,
        kind: "reminder",
        title: `${firstName(patient?.name)} may have missed a dose`,
        body: `${list}${missed.length > 3 ? ` and ${missed.length - 3} more` : ""} not marked as taken today. A quick call may help.`,
        href: `/patient/caring/${link.id}`,
      },
      { now, push: true },
    );
    sent += 1;
  }
  return { caregiverDoseAlerts: sent };
}
