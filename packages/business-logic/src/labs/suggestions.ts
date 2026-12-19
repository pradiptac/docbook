import { randomBytes } from "node:crypto";
import type { PrismaClient } from "@docbook/database";
import { labSuggestionSchema } from "@docbook/validation";
import { AuthorizationError } from "../authz/permissions";
import { notifyUser } from "../engagement/inbox";
import { LIVE_TEST_WHERE, parseOrFail } from "./catalogue";

function fail(code: string, message: string, status = 400): never {
  throw new AuthorizationError(code, message, status);
}

/** Visits a doctor can suggest tests from (seen or being seen). */
const SUGGEST_STATUSES = ["CONFIRMED", "CHECKED_IN", "IN_CONSULTATION", "COMPLETED"] as const;

/** One-tap link the patient opens: the cart, filled in. */
export function labSuggestionHref(token: string) {
  return `/lab-tests/cart?suggestion=${encodeURIComponent(token)}`;
}

/** Partner labs and their live tests, for the doctor's picker. */
export async function listLabsForSuggestion(db: PrismaClient) {
  const tests = await db.labTest.findMany({
    where: LIVE_TEST_WHERE,
    select: { id: true, name: true, kind: true, pricePaise: true, clinic: { select: { id: true, name: true } } },
    orderBy: [{ name: "asc" }],
    take: 1000,
  });
  const labs = new Map<string, { id: string; name: string; tests: { id: string; name: string; kind: string; pricePaise: number }[] }>();
  for (const t of tests) {
    const lab = labs.get(t.clinic.id) ?? { id: t.clinic.id, name: t.clinic.name, tests: [] };
    lab.tests.push({ id: t.id, name: t.name, kind: t.kind, pricePaise: t.pricePaise });
    labs.set(t.clinic.id, lab);
  }
  return [...labs.values()].sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * Doctor suggests tests after a visit: the patient gets an inbox item and a
 * push with a one-tap link that opens the cart ready to book.
 */
export async function createLabSuggestion(db: PrismaClient, doctorUserId: string, raw: unknown, now = new Date()) {
  const input = parseOrFail(labSuggestionSchema, raw);
  const doctor = await db.doctorProfile.findUnique({ where: { userId: doctorUserId }, select: { id: true, displayName: true, user: { select: { name: true } } } });
  if (!doctor) fail("DOCTOR_NOT_FOUND", "Doctor profile not found.", 404);
  const visit = await db.appointment.findUnique({
    where: { id: input.appointmentId },
    select: { id: true, doctorProfileId: true, patientUserId: true, familyMemberId: true, status: true },
  });
  if (!visit || visit.doctorProfileId !== doctor.id) fail("NOT_FOUND", "Visit not found.", 404);
  if (!(SUGGEST_STATUSES as readonly string[]).includes(visit.status)) fail("INVALID_STATE", "Suggest tests from a confirmed or completed visit.", 409);
  const ids = [...new Set(input.testIds)];
  const tests = await db.labTest.findMany({ where: { id: { in: ids }, ...LIVE_TEST_WHERE }, select: { id: true, name: true, clinicId: true, clinic: { select: { name: true } } } });
  if (tests.length !== ids.length) fail("TEST_UNAVAILABLE", "One of these tests isn't available any more.", 409);
  if (new Set(tests.map((t) => t.clinicId)).size > 1) fail("MIXED_LABS", "Pick tests from one lab so the patient can book them together.");
  const token = randomBytes(18).toString("base64url");
  const row = await db.labSuggestion.create({
    data: {
      token,
      appointmentId: visit.id,
      doctorProfileId: doctor.id,
      patientUserId: visit.patientUserId,
      familyMemberId: visit.familyMemberId,
      clinicId: tests[0]!.clinicId,
      testIds: ids,
      note: input.note,
    },
  });
  const name = doctor.displayName?.trim() || doctor.user.name;
  await notifyUser(
    db,
    {
      userId: visit.patientUserId,
      kind: "lab",
      title: `${name} suggested lab tests`,
      body: `${tests.map((t) => t.name).join(", ")} at ${tests[0]!.clinic.name}. Tap to book them.`,
      href: labSuggestionHref(token),
    },
    { now },
  );
  await db.auditLog.create({
    data: { actorId: doctorUserId, action: "lab_suggestion.created", entityType: "lab_suggestion", entityId: row.id, metadata: { appointmentId: visit.id, tests: ids.length } },
  });
  return { id: row.id, token, href: labSuggestionHref(token) };
}

/** The doctor's recent suggestions and whether they were booked. */
export async function listDoctorLabSuggestions(db: PrismaClient, doctorUserId: string) {
  const doctor = await db.doctorProfile.findUnique({ where: { userId: doctorUserId }, select: { id: true } });
  if (!doctor) fail("DOCTOR_NOT_FOUND", "Doctor profile not found.", 404);
  const rows = await db.labSuggestion.findMany({
    where: { doctorProfileId: doctor.id },
    orderBy: { createdAt: "desc" },
    take: 50,
    select: { id: true, testIds: true, note: true, bookedAt: true, createdAt: true, patient: { select: { name: true } }, clinic: { select: { name: true } } },
  });
  const names = new Map(
    (await db.labTest.findMany({ where: { id: { in: [...new Set(rows.flatMap((r) => r.testIds))] } }, select: { id: true, name: true } })).map((t) => [t.id, t.name]),
  );
  return rows.map((r) => ({
    id: r.id,
    patient: r.patient.name,
    lab: r.clinic.name,
    tests: r.testIds.map((id) => names.get(id) ?? "Test"),
    note: r.note,
    booked: r.bookedAt != null,
    createdAt: r.createdAt.toISOString(),
  }));
}

/** The patient's view of a suggestion (for the one-tap cart). */
export async function getLabSuggestion(db: PrismaClient, userId: string, token: string) {
  const s = await db.labSuggestion.findUnique({
    where: { token },
    select: {
      id: true,
      patientUserId: true,
      familyMemberId: true,
      testIds: true,
      note: true,
      bookingId: true,
      doctor: { select: { displayName: true, slug: true, user: { select: { name: true } } } },
      clinic: { select: { name: true, slug: true } },
    },
  });
  if (!s || s.patientUserId !== userId) fail("SUGGESTION_NOT_FOUND", "This suggestion isn't for your account.", 404);
  const tests = await db.labTest.findMany({ where: { id: { in: s.testIds }, ...LIVE_TEST_WHERE }, select: { id: true } });
  return {
    token,
    doctorName: s.doctor.displayName?.trim() || s.doctor.user.name,
    lab: s.clinic,
    note: s.note,
    familyMemberId: s.familyMemberId,
    testIds: s.testIds.filter((id) => tests.some((t) => t.id === id)),
    unavailable: s.testIds.length - tests.length,
    bookingId: s.bookingId,
  };
}
