import type { PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";

/**
 * Plan E2: the doctor's own patient book: private tags and a note per patient,
 * plus visit-note templates for common complaints.
 */

export const MAX_TAGS_PER_PATIENT = 8;
export const MAX_TAG_LENGTH = 24;
export const MAX_PATIENT_NOTE = 2000;

function fail(code: string, message: string, status: number): never {
  throw new AuthorizationError(code, message, status);
}

/** "  Needs   HINDI " → "needs hindi". Letters (any script), digits, spaces, - and +. */
export function cleanTag(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const t = raw
    .normalize("NFC")
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N} +-]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_TAG_LENGTH)
    .trim();
  return t.length >= 2 ? t : null;
}

/** Clean, de-duplicate and cap a tag list. */
export function cleanTags(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const out: string[] = [];
  for (const r of raw) {
    const t = cleanTag(r);
    if (t && !out.includes(t)) out.push(t);
    if (out.length >= MAX_TAGS_PER_PATIENT) break;
  }
  return out;
}

/** Tags to offer before the doctor has made their own. */
export const SUGGESTED_TAGS = [
  "diabetic",
  "high bp",
  "thyroid",
  "pregnant",
  "elderly",
  "child",
  "asthma",
  "heart",
  "needs hindi",
  "comes with family",
];

async function doctorOf(db: PrismaClient, doctorUserId: string) {
  const d = await db.doctorProfile.findUnique({
    where: { userId: doctorUserId },
    select: { id: true },
  });
  if (!d) fail("DOCTOR_NOT_FOUND", "Doctor profile not found.", 404);
  return d.id;
}

function parseKey(key: string) {
  const [patientUserId, fam] = key.split(":");
  if (!patientUserId) fail("NOT_FOUND", "Patient not found.", 404);
  return {
    patientUserId,
    familyMemberId: fam ? fam : null,
    patientKey: `${patientUserId}:${fam ?? ""}`,
  };
}

/** Only patients with a real booking or visit with this doctor have a page in the book. */
async function assertMyPatient(
  db: PrismaClient,
  doctorProfileId: string,
  key: string,
) {
  const k = parseKey(key);
  const hit = await db.appointment.findFirst({
    where: {
      doctorProfileId,
      patientUserId: k.patientUserId,
      familyMemberId: k.familyMemberId,
      status: { notIn: ["HELD", "EXPIRED"] },
    },
    select: { id: true },
  });
  if (!hit) fail("NOT_FOUND", "Patient not found.", 404);
  return k;
}

/** Every tag the doctor uses, most used first. */
export async function doctorTagCounts(
  db: PrismaClient,
  doctorProfileId: string,
) {
  const rows = await db.doctorPatientNote.findMany({
    where: { doctorProfileId, NOT: { tags: { isEmpty: true } } },
    select: { tags: true },
    take: 5000,
  });
  const counts = new Map<string, number>();
  for (const r of rows)
    for (const t of r.tags) counts.set(t, (counts.get(t) ?? 0) + 1);
  return [...counts.entries()]
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
}

/** Tags by patient key, for the patient list. */
export async function tagsByPatientKey(
  db: PrismaClient,
  doctorProfileId: string,
) {
  const rows = await db.doctorPatientNote.findMany({
    where: { doctorProfileId, NOT: { tags: { isEmpty: true } } },
    select: { patientKey: true, tags: true },
    take: 5000,
  });
  return new Map(rows.map((r) => [r.patientKey, r.tags]));
}

export type PatientBookEntry = {
  tags: string[];
  note: string | null;
  updatedAt: string | null;
  /** Tags the doctor already uses elsewhere (with counts), then a few suggestions. */
  known: { tag: string; count: number }[];
  suggested: string[];
};

export async function getPatientBook(
  db: PrismaClient,
  doctorUserId: string,
  key: string,
): Promise<PatientBookEntry> {
  const doctorProfileId = await doctorOf(db, doctorUserId);
  const k = await assertMyPatient(db, doctorProfileId, key);
  const [row, known] = await Promise.all([
    db.doctorPatientNote.findUnique({
      where: {
        doctorProfileId_patientKey: {
          doctorProfileId,
          patientKey: k.patientKey,
        },
      },
    }),
    doctorTagCounts(db, doctorProfileId),
  ]);
  const used = new Set(known.map((x) => x.tag));
  return {
    tags: row?.tags ?? [],
    note: row?.note ?? null,
    updatedAt: row?.updatedAt.toISOString() ?? null,
    known,
    suggested: SUGGESTED_TAGS.filter((t) => !used.has(t)),
  };
}

export async function savePatientBook(
  db: PrismaClient,
  doctorUserId: string,
  key: string,
  input: { tags?: unknown; note?: unknown },
) {
  const doctorProfileId = await doctorOf(db, doctorUserId);
  const k = await assertMyPatient(db, doctorProfileId, key);
  const data: { tags?: string[]; note?: string | null } = {};
  if (input.tags !== undefined) {
    if (Array.isArray(input.tags) && input.tags.length > MAX_TAGS_PER_PATIENT)
      fail("VALIDATION_ERROR", `Use up to ${MAX_TAGS_PER_PATIENT} tags.`, 400);
    data.tags = cleanTags(input.tags);
  }
  if (input.note !== undefined) {
    const n = typeof input.note === "string" ? input.note.trim() : "";
    if (n.length > MAX_PATIENT_NOTE)
      fail(
        "VALIDATION_ERROR",
        `Keep the note under ${MAX_PATIENT_NOTE} characters.`,
        400,
      );
    data.note = n || null;
  }
  await db.doctorPatientNote.upsert({
    where: {
      doctorProfileId_patientKey: { doctorProfileId, patientKey: k.patientKey },
    },
    create: {
      doctorProfileId,
      patientUserId: k.patientUserId,
      familyMemberId: k.familyMemberId,
      patientKey: k.patientKey,
      tags: data.tags ?? [],
      note: data.note ?? null,
    },
    update: data,
  });
  return getPatientBook(db, doctorUserId, key);
}

/** Account holders whose patient (themselves or family) carries the tag. */
export async function patientUsersWithTag(
  db: PrismaClient,
  doctorProfileId: string,
  tag: string,
) {
  const rows = await db.doctorPatientNote.findMany({
    where: { doctorProfileId, tags: { has: tag } },
    select: { patientUserId: true },
    take: 5000,
  });
  return [...new Set(rows.map((r) => r.patientUserId))];
}

/* ---------------- Visit note templates ---------------- */

export type NoteTemplate = {
  id: string | null;
  title: string;
  chiefComplaint: string | null;
  examination: string | null;
  assessment: string | null;
  plan: string | null;
  uses: number;
};

/** Ready-made templates a doctor can use as they are or add and edit. */
export const STARTER_NOTE_TEMPLATES: Omit<NoteTemplate, "id" | "uses">[] = [
  {
    title: "Fever",
    chiefComplaint: "Fever since __ days, with body ache. No breathlessness.",
    examination: "Temp __ °F. Throat: __. Chest clear. No rash.",
    assessment: "Acute febrile illness, likely viral",
    plan: "Paracetamol as needed, fluids and rest. CBC / dengue test if fever lasts beyond 3 days. Return if breathless, drowsy or bleeding.",
  },
  {
    title: "BP review",
    chiefComplaint:
      "Follow-up for high blood pressure. No headache, chest pain or breathlessness.",
    examination: "BP __/__ mmHg, pulse __/min. No pedal oedema.",
    assessment: "Hypertension, __ controlled",
    plan: "Continue current medicines. Low-salt diet, 30 minutes of walking daily. Home BP log. Review in 4 weeks.",
  },
  {
    title: "Diabetes follow-up",
    chiefComplaint:
      "Follow-up for diabetes. Sugar readings at home: __. No low-sugar episodes.",
    examination: "Weight __ kg. Feet: no ulcers, sensation normal.",
    assessment: "Type 2 diabetes, __ controlled",
    plan: "Continue medicines. HbA1c and kidney tests every 3 months. Diet and walking advice. Yearly eye check.",
  },
  {
    title: "Cough and cold",
    chiefComplaint:
      "Cough and running nose for __ days. No fever / mild fever.",
    examination: "Throat congested. Chest clear on listening. SpO2 __%.",
    assessment: "Upper respiratory tract infection",
    plan: "Steam inhalation, warm fluids, symptom relief. No antibiotics needed now. Return if fever is high or breathing gets hard.",
  },
  {
    title: "Acidity",
    chiefComplaint: "Burning in the upper stomach after meals for __ days.",
    examination: "Abdomen soft, mild upper tenderness. No guarding.",
    assessment: "Acid peptic disease / gastritis",
    plan: "Small, early dinners; avoid spicy and oily food, tea on an empty stomach. Antacid as prescribed. Review in 2 weeks.",
  },
  {
    title: "Back pain",
    chiefComplaint: "Lower back pain for __ days, no leg weakness or numbness.",
    examination:
      "Spine tender at __. Straight leg raise normal. Power and reflexes normal.",
    assessment: "Mechanical low back pain",
    plan: "Pain relief, hot pack, back exercises. Avoid lifting heavy weights. Return if leg weakness or bladder problems.",
  },
];

const clip = (v: unknown, n: number) =>
  typeof v === "string" && v.trim() ? v.trim().slice(0, n) : null;

export async function listNoteTemplates(
  db: PrismaClient,
  doctorUserId: string,
) {
  const doctorProfileId = await doctorOf(db, doctorUserId);
  const rows = await db.visitNoteTemplate.findMany({
    where: { doctorProfileId },
    orderBy: [{ uses: "desc" }, { createdAt: "asc" }],
    take: 40,
  });
  const mine: NoteTemplate[] = rows.map((r) => ({
    id: r.id,
    title: r.title,
    chiefComplaint: r.chiefComplaint,
    examination: r.examination,
    assessment: r.assessment,
    plan: r.plan,
    uses: r.uses,
  }));
  const have = new Set(mine.map((m) => m.title.toLowerCase()));
  return {
    mine,
    starters: STARTER_NOTE_TEMPLATES.filter(
      (s) => !have.has(s.title.toLowerCase()),
    ).map((s) => ({ ...s, id: null, uses: 0 })),
  };
}

export async function createNoteTemplate(
  db: PrismaClient,
  doctorUserId: string,
  input: {
    title?: unknown;
    chiefComplaint?: unknown;
    examination?: unknown;
    assessment?: unknown;
    plan?: unknown;
  },
) {
  const doctorProfileId = await doctorOf(db, doctorUserId);
  const title = clip(input.title, 40);
  if (!title || title.length < 2)
    fail("VALIDATION_ERROR", "Give the template a short name.", 400);
  const fields = {
    chiefComplaint: clip(input.chiefComplaint, 1000),
    examination: clip(input.examination, 1000),
    assessment: clip(input.assessment, 500),
    plan: clip(input.plan, 1500),
  };
  if (!Object.values(fields).some(Boolean))
    fail("VALIDATION_ERROR", "Write at least one part of the note first.", 400);
  const [count, dupe] = await Promise.all([
    db.visitNoteTemplate.count({ where: { doctorProfileId } }),
    db.visitNoteTemplate.findFirst({
      where: { doctorProfileId, title: { equals: title, mode: "insensitive" } },
      select: { id: true },
    }),
  ]);
  if (dupe)
    fail("CONFLICT", "You already have a template with this name.", 409);
  if (count >= 40)
    fail(
      "LIMIT",
      "You can keep up to 40 templates. Delete one to add another.",
      429,
    );
  await db.visitNoteTemplate.create({
    data: { doctorProfileId, title, ...fields },
  });
  return listNoteTemplates(db, doctorUserId);
}

export async function deleteNoteTemplate(
  db: PrismaClient,
  doctorUserId: string,
  id: string,
) {
  const doctorProfileId = await doctorOf(db, doctorUserId);
  const res = await db.visitNoteTemplate.deleteMany({
    where: { id, doctorProfileId },
  });
  if (!res.count) fail("NOT_FOUND", "Template not found.", 404);
  return listNoteTemplates(db, doctorUserId);
}

/** Count a use, so the most used templates come first. */
export async function countNoteTemplateUse(
  db: PrismaClient,
  doctorUserId: string,
  id: string,
) {
  const doctorProfileId = await doctorOf(db, doctorUserId);
  await db.visitNoteTemplate.updateMany({
    where: { id, doctorProfileId },
    data: { uses: { increment: 1 } },
  });
  return { ok: true };
}
