import type { PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { notifyUser } from "./inbox";
import { BUILTIN_HANDOUTS, parseHandout } from "./handout-library";

/**
 * Plan F3: the doctor's leaflets. Built-in leaflets (English and Hindi) plus
 * the doctor's own, attached to a visit as a copy so that later edits don't
 * change what the patient was given. Patients read them on the visit page,
 * switch language and print.
 */

const MAX_BODY = 6000;
const MAX_PER_DOCTOR = 100;

async function doctorProfileId(db: PrismaClient, userId: string) {
  const d = await db.doctorProfile.findUnique({
    where: { userId },
    select: { id: true },
  });
  if (!d) throw new AuthorizationError("FORBIDDEN", "Doctors only.", 403);
  return d.id;
}

function text(raw: unknown, max: number): string {
  return typeof raw === "string" ? raw.trim().slice(0, max) : "";
}

function readHandout(input: Record<string, unknown>) {
  const title = text(input.title, 120);
  const bodyEn = text(input.bodyEn, MAX_BODY);
  if (!title)
    throw new AuthorizationError(
      "VALIDATION_ERROR",
      "Give the leaflet a title.",
      400,
    );
  if (bodyEn.length < 20)
    throw new AuthorizationError(
      "VALIDATION_ERROR",
      "Write at least a few lines of advice.",
      400,
    );
  const tags = Array.isArray(input.tags)
    ? [
        ...new Set(
          input.tags.map((t) => text(t, 40).toLowerCase()).filter(Boolean),
        ),
      ].slice(0, 12)
    : typeof input.tags === "string"
      ? [
          ...new Set(
            input.tags
              .split(",")
              .map((t) => t.trim().toLowerCase().slice(0, 40))
              .filter(Boolean),
          ),
        ].slice(0, 12)
      : [];
  return {
    title,
    titleHi: text(input.titleHi, 120) || null,
    bodyEn,
    bodyHi: text(input.bodyHi, MAX_BODY) || null,
    tags,
  };
}

type Summary = {
  key: string;
  title: string;
  titleHi: string | null;
  tags: string[];
  builtin: boolean;
  uses?: number;
  hasHindi: boolean;
};

/** Built-in leaflets and the doctor's own, without bodies for builtins' list view. */
export async function listDoctorHandouts(db: PrismaClient, userId: string) {
  const id = await doctorProfileId(db, userId);
  const mine = await db.handout.findMany({
    where: { doctorProfileId: id },
    orderBy: [{ uses: "desc" }, { updatedAt: "desc" }],
  });
  return {
    builtins: BUILTIN_HANDOUTS.map((h) => ({ ...h, builtin: true as const })),
    mine: mine.map((h) => ({
      id: h.id,
      key: `custom:${h.id}`,
      title: h.title,
      titleHi: h.titleHi,
      bodyEn: h.bodyEn,
      bodyHi: h.bodyHi,
      tags: h.tags,
      uses: h.uses,
      updatedAt: h.updatedAt.toISOString(),
    })),
  };
}

export async function createHandout(
  db: PrismaClient,
  userId: string,
  input: Record<string, unknown>,
) {
  const id = await doctorProfileId(db, userId);
  const count = await db.handout.count({ where: { doctorProfileId: id } });
  if (count >= MAX_PER_DOCTOR)
    throw new AuthorizationError(
      "LIMIT",
      `You can keep up to ${MAX_PER_DOCTOR} leaflets.`,
      400,
    );
  await db.handout.create({
    data: { doctorProfileId: id, ...readHandout(input) },
  });
  return listDoctorHandouts(db, userId);
}

export async function updateHandout(
  db: PrismaClient,
  userId: string,
  handoutId: string,
  input: Record<string, unknown>,
) {
  const id = await doctorProfileId(db, userId);
  const r = await db.handout.updateMany({
    where: { id: handoutId, doctorProfileId: id },
    data: readHandout(input),
  });
  if (!r.count)
    throw new AuthorizationError("NOT_FOUND", "Leaflet not found.", 404);
  return listDoctorHandouts(db, userId);
}

export async function deleteHandout(
  db: PrismaClient,
  userId: string,
  handoutId: string,
) {
  const id = await doctorProfileId(db, userId);
  const r = await db.handout.deleteMany({
    where: { id: handoutId, doctorProfileId: id },
  });
  if (!r.count)
    throw new AuthorizationError("NOT_FOUND", "Leaflet not found.", 404);
  return listDoctorHandouts(db, userId);
}

/** Leaflets whose tags appear in the diagnosis or complaint text, best match first. */
export function suggestHandouts<T extends { key: string; tags: string[] }>(
  items: T[],
  text: string,
  limit = 3,
): T[] {
  const hay = ` ${text.toLowerCase().replace(/[^a-z0-9\u0900-\u097f]+/g, " ")} `;
  if (!hay.trim()) return [];
  return items
    .map((h) => ({
      h,
      score: h.tags.reduce(
        (s, t) =>
          hay.includes(` ${t} `) || (t.length > 4 && hay.includes(t))
            ? s + 1
            : s,
        0,
      ),
    }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((x) => x.h);
}

async function ownAppointment(
  db: PrismaClient,
  userId: string,
  appointmentId: string,
) {
  const appt = await db.appointment.findFirst({
    where: { id: appointmentId, doctor: { userId } },
    select: {
      id: true,
      patientUserId: true,
      doctor: {
        select: {
          id: true,
          displayName: true,
          user: { select: { name: true } },
        },
      },
      visitNote: { select: { chiefComplaint: true, assessment: true } },
      prescription: { select: { diagnosis: true } },
    },
  });
  if (!appt)
    throw new AuthorizationError("NOT_FOUND", "Appointment not found.", 404);
  return appt;
}

function attachedView(
  rows: {
    id: string;
    handoutKey: string;
    title: string;
    titleHi: string | null;
    bodyHi: string | null;
    readAt: Date | null;
    createdAt: Date;
  }[],
) {
  return rows.map((r) => ({
    id: r.id,
    key: r.handoutKey,
    title: r.title,
    titleHi: r.titleHi,
    hasHindi: !!r.bodyHi,
    readAt: r.readAt?.toISOString() ?? null,
    createdAt: r.createdAt.toISOString(),
  }));
}

/** What is attached to a visit, and suggestions from the diagnosis (or `text`). */
export async function visitHandoutsForDoctor(
  db: PrismaClient,
  userId: string,
  appointmentId: string,
  extraText = "",
) {
  const appt = await ownAppointment(db, userId, appointmentId);
  const [rows, mine] = await Promise.all([
    db.visitHandout.findMany({
      where: { appointmentId },
      orderBy: { createdAt: "asc" },
    }),
    db.handout.findMany({
      where: { doctorProfileId: appt.doctor.id },
      orderBy: [{ uses: "desc" }, { title: "asc" }],
    }),
  ]);
  const catalog: Summary[] = [
    ...mine.map((h) => ({
      key: `custom:${h.id}`,
      title: h.title,
      titleHi: h.titleHi,
      tags: h.tags,
      builtin: false,
      uses: h.uses,
      hasHindi: !!h.bodyHi,
    })),
    ...BUILTIN_HANDOUTS.map((h) => ({
      key: `builtin:${h.key}`,
      title: h.title,
      titleHi: h.titleHi,
      tags: h.tags,
      builtin: true,
      hasHindi: true,
    })),
  ];
  const attachedKeys = new Set(rows.map((r) => r.handoutKey));
  const context = [
    extraText,
    appt.prescription?.diagnosis,
    appt.visitNote?.assessment,
    appt.visitNote?.chiefComplaint,
  ]
    .filter(Boolean)
    .join(" ");
  return {
    attached: attachedView(rows),
    catalog,
    suggested: suggestHandouts(
      catalog.filter((c) => !attachedKeys.has(c.key)),
      context,
    ).map((c) => c.key),
  };
}

export async function attachHandout(
  db: PrismaClient,
  userId: string,
  appointmentId: string,
  key: unknown,
  extraText = "",
  now = new Date(),
) {
  const appt = await ownAppointment(db, userId, appointmentId);
  const k = typeof key === "string" ? key : "";
  let copy: {
    title: string;
    titleHi: string | null;
    bodyEn: string;
    bodyHi: string | null;
  };
  if (k.startsWith("builtin:")) {
    const b = BUILTIN_HANDOUTS.find((h) => `builtin:${h.key}` === k);
    if (!b)
      throw new AuthorizationError("NOT_FOUND", "Leaflet not found.", 404);
    copy = {
      title: b.title,
      titleHi: b.titleHi,
      bodyEn: b.bodyEn,
      bodyHi: b.bodyHi,
    };
  } else if (k.startsWith("custom:")) {
    const h = await db.handout.findFirst({
      where: { id: k.slice(7), doctorProfileId: appt.doctor.id },
    });
    if (!h)
      throw new AuthorizationError("NOT_FOUND", "Leaflet not found.", 404);
    copy = {
      title: h.title,
      titleHi: h.titleHi,
      bodyEn: h.bodyEn,
      bodyHi: h.bodyHi,
    };
    await db.handout.update({
      where: { id: h.id },
      data: { uses: { increment: 1 } },
    });
  } else {
    throw new AuthorizationError("VALIDATION_ERROR", "Choose a leaflet.", 400);
  }
  const existing = await db.visitHandout.findUnique({
    where: { appointmentId_handoutKey: { appointmentId, handoutKey: k } },
  });
  if (existing)
    throw new AuthorizationError(
      "CONFLICT",
      "This leaflet is already given at this visit.",
      409,
    );
  const row = await db.visitHandout.create({
    data: { appointmentId, handoutKey: k, ...copy },
  });
  const doctorName =
    appt.doctor.displayName ?? appt.doctor.user.name ?? "Your doctor";
  await notifyUser(
    db,
    {
      userId: appt.patientUserId,
      kind: "health",
      title: `${doctorName} gave you a leaflet`,
      body: `${copy.title}${copy.titleHi ? ` · ${copy.titleHi}` : ""}. ${copy.bodyHi ? "Read it in English or Hindi" : "Read it"}, and print it if you like.`,
      href: `/patient/handouts/${row.id}`,
    },
    { now },
  );
  return visitHandoutsForDoctor(db, userId, appointmentId, extraText);
}

export async function detachHandout(
  db: PrismaClient,
  userId: string,
  visitHandoutId: string,
) {
  const row = await db.visitHandout.findFirst({
    where: { id: visitHandoutId, appointment: { doctor: { userId } } },
    select: { id: true, appointmentId: true },
  });
  if (!row)
    throw new AuthorizationError("NOT_FOUND", "Leaflet not found.", 404);
  await db.visitHandout.delete({ where: { id: row.id } });
  return visitHandoutsForDoctor(db, userId, row.appointmentId);
}

// ── Patient side ────────────────────────────────────────────────────────────

/** All leaflets given to the account (self and family visits), newest first. */
export async function listPatientHandouts(
  db: PrismaClient,
  userId: string,
  appointmentId?: string,
) {
  const rows = await db.visitHandout.findMany({
    where: {
      appointment: {
        patientUserId: userId,
        ...(appointmentId ? { id: appointmentId } : {}),
      },
    },
    orderBy: { createdAt: "desc" },
    take: 200,
    select: {
      id: true,
      handoutKey: true,
      title: true,
      titleHi: true,
      bodyHi: true,
      readAt: true,
      createdAt: true,
      appointment: {
        select: {
          id: true,
          startsAt: true,
          familyMember: { select: { fullName: true, relationship: true } },
          doctor: {
            select: { displayName: true, user: { select: { name: true } } },
          },
        },
      },
    },
  });
  return {
    handouts: rows.map((r) => ({
      ...attachedView([r])[0]!,
      appointmentId: r.appointment.id,
      visitOn: r.appointment.startsAt.toISOString(),
      doctorName:
        r.appointment.doctor.displayName ??
        r.appointment.doctor.user.name ??
        "Doctor",
      forName:
        r.appointment.familyMember &&
        r.appointment.familyMember.relationship !== "SELF"
          ? r.appointment.familyMember.fullName
          : null,
    })),
  };
}

/** One leaflet with parsed bodies; the first open marks it read. */
export async function getPatientHandout(
  db: PrismaClient,
  userId: string,
  id: string,
  now = new Date(),
) {
  const r = await db.visitHandout.findFirst({
    where: { id, appointment: { patientUserId: userId } },
    include: {
      appointment: {
        select: {
          id: true,
          startsAt: true,
          familyMember: { select: { fullName: true, relationship: true } },
          doctor: {
            select: { displayName: true, user: { select: { name: true } } },
          },
        },
      },
    },
  });
  if (!r) throw new AuthorizationError("NOT_FOUND", "Leaflet not found.", 404);
  if (!r.readAt)
    await db.visitHandout.update({
      where: { id: r.id },
      data: { readAt: now },
    });
  return {
    id: r.id,
    title: r.title,
    titleHi: r.titleHi,
    en: parseHandout(r.bodyEn),
    hi: r.bodyHi ? parseHandout(r.bodyHi) : null,
    appointmentId: r.appointment.id,
    visitOn: r.appointment.startsAt.toISOString(),
    doctorName:
      r.appointment.doctor.displayName ??
      r.appointment.doctor.user.name ??
      "Doctor",
    forName:
      r.appointment.familyMember &&
      r.appointment.familyMember.relationship !== "SELF"
        ? r.appointment.familyMember.fullName
        : null,
  };
}

export type PatientHandout = Awaited<ReturnType<typeof getPatientHandout>>;
export type PatientHandoutList = Awaited<
  ReturnType<typeof listPatientHandouts>
>;
export type DoctorVisitHandouts = Awaited<
  ReturnType<typeof visitHandoutsForDoctor>
>;
export type DoctorHandoutLibrary = Awaited<
  ReturnType<typeof listDoctorHandouts>
>;
